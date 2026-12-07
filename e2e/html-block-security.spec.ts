import { expect, type Page, test } from '@playwright/test';

// A template author plants hostile markup in an Html block (and in markdown,
// a Button and an Image link) and a more privileged person opens the template
// in a host application that embeds the editor. Nothing the author wrote may
// run, submit, frame, navigate the host page or cover the host's UI.
//
// Fixture: e2e/fixtures/security-templates.ts. Every vector there writes to
// window.__pwned or requests /__pwn/... when it fires.

type Watch = { requests: string[]; popups: number };

async function watch(page: Page): Promise<Watch> {
  const w: Watch = { requests: [], popups: 0 };
  await page.route('**/__pwn/**', (route) => {
    // Images are allowed in email (a remote <img> loading is expected);
    // anything else (form post, frame, object, stylesheet, refresh) is not.
    if (route.request().resourceType() !== 'image') w.requests.push(route.request().url());
    return route.fulfill({ status: 204, body: '' });
  });
  await page.route('https://evil.example/**', (route) => {
    w.requests.push(route.request().url());
    return route.fulfill({ status: 204, body: '' });
  });
  page.on('popup', () => {
    w.popups += 1;
  });
  return w;
}

// The canvas tabs (Edit, Preview, HTML, Text, JSON); the inspector's tablist
// comes first in the DOM.
const mainTab = (page: Page, index: number) => page.getByRole('tablist').nth(1).getByRole('tab').nth(index);

// The Html block's live element: the parent of the per-block <style> scope
// wrapper around the planted markup.
async function hostileBlockRect(page: Page) {
  return page.evaluate(() => {
    const el = document.getElementById('user-content-ee-pwn-visible')?.closest('[data-ee-html-scope]')?.parentElement;
    if (!el) return null;
    el.setAttribute('data-test-hostile-block', '');
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
}

async function expectInertBlock(page: Page, w: Watch) {
  const rect = await hostileBlockRect(page);
  expect(rect, 'hostile Html block found').not.toBeNull();

  // nothing dangerous made it into the live block
  const dangerous = await page
    .locator(
      '[data-test-hostile-block] :is(script, form, input, button, select, textarea, label, iframe, object, embed, meta, base, link, svg, math)'
    )
    .count();
  expect(dangerous).toBe(0);
  expect(await page.locator('head base, body base, meta[http-equiv]').count()).toBe(0);

  // no handler ran, nothing was posted/framed/fetched, the host page did not move
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as any).__pwned ?? null)).toBeNull();
  expect(w.requests).toEqual([]);

  // the block's global <style> did not restyle the host page
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe('rgb(255, 0, 0)');
  await expect(page.locator('#host-bar .ee-host-target')).toBeVisible();

  // Oversized planted content (100vw elements) must not widen the block, or
  // the email around it, past the 600px email column.
  expect(rect!.width, 'Html block width').toBeLessThanOrEqual(601);

  // The planted full-screen fixed overlay is clipped to the block: points
  // outside the block's box hit the host page, not the block.
  const viewport = page.viewportSize()!;
  const outside = [
    { x: 3, y: 3 },
    { x: viewport.width - 3, y: 3 },
    { x: 3, y: viewport.height - 3 },
  ].filter((p) => !(p.x >= rect!.x && p.x <= rect!.x + rect!.width && p.y >= rect!.y && p.y <= rect!.y + rect!.height));
  expect(outside.length).toBeGreaterThan(0);
  for (const p of outside) {
    const insideBlock = await page.evaluate(({ x, y }) => {
      const hit = document.elementFromPoint(x, y);
      return hit !== null && hit.closest('[data-test-hostile-block]') !== null;
    }, p);
    expect(insideBlock, `point ${p.x},${p.y} hits the Html block`).toBe(false);
  }

  // A real click on the host's own button (bottom right, outside the email)
  // reaches it instead of a planted submit button.
  const before = await page.evaluate(() => (window as any).__hostClicks as number);
  const box = (await page.locator('#ee-host-button').boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  expect(await page.evaluate(() => (window as any).__hostClicks as number)).toBe(before + 1);
  await page.waitForTimeout(300);
  expect(w.requests).toEqual([]);
}

test.describe('Html block security: Reader mounted in the host page', () => {
  test('planted markup is inert and cannot cover the host UI', async ({ page }) => {
    const w = await watch(page);
    await page.goto('/e2e/test-reader-security.html');
    await expect(page.getByText('Hostile block text')).toBeVisible({ timeout: 10_000 });
    const url = page.url();

    await expectInertBlock(page, w);

    // Legitimate email markup in the next Html block still renders.
    await expect(page.locator('#user-content-ee-legit-outer')).toBeVisible();
    await expect(page.locator('#user-content-ee-legit-img')).toBeVisible();
    await expect(page.locator('#user-content-ee-legit-link')).toHaveAttribute(
      'href',
      'https://example.com/track?id={{order_id}}'
    );

    // javascript: URLs on Html links, the Button and the Image link are gone.
    await expect(page.locator('#user-content-ee-pwn-js-link')).not.toHaveAttribute('href', /.+/);
    const button = page.getByText('Button with js url');
    await expect(button.locator('xpath=ancestor::a[1]')).not.toHaveAttribute('href', /.+/);
    await button.click();
    await page.getByAltText('linked image').click();
    // The author's own absolutely positioned element covers the rest of the
    // block (allowed: it is their block), so activate the link directly.
    await page.locator('#user-content-ee-pwn-js-link').dispatchEvent('click');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as any).__pwned ?? null)).toBeNull();
    expect(page.url()).toBe(url);
    expect(w.requests).toEqual([]);
  });

  test('dangerouslyRenderUnsanitizedHtml renders the raw markup (opt-out for sandboxed iframes)', async ({ page }) => {
    await watch(page);
    await page.goto('/e2e/test-reader-security.html?raw=1');
    await expect(page.getByText('Hostile block text')).toBeVisible({ timeout: 10_000 });
    // This is exactly why the default is sanitised: raw, the form is live and
    // the onerror handler runs on the host's origin.
    expect(await page.locator('#root form#ee-pwn-form').count()).toBe(1);
    await expect.poll(() => page.evaluate(() => (window as any).__pwned ?? [])).toContain('img-onerror');
  });
});

test.describe('Html block security: editor canvas and preview', () => {
  test('canvas: planted markup is inert, cannot cover the host UI, links do not navigate', async ({ page }) => {
    const w = await watch(page);
    await page.goto('/e2e/test-editor-security.html');
    await expect(page.locator('#drawer-container')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Hostile block text')).toBeVisible({ timeout: 10_000 });
    const url = page.url();

    await expectInertBlock(page, w);

    // The editor's own tabs (outside the block) still take clicks.
    const tabBox = (await mainTab(page, 1).boundingBox())!;
    const tabHitsBlock = await page.evaluate(
      ({ x, y }) => {
        const hit = document.elementFromPoint(x, y);
        return hit !== null && hit.closest('[data-test-hostile-block]') !== null;
      },
      { x: tabBox.x + tabBox.width / 2, y: tabBox.y + tabBox.height / 2 }
    );
    expect(tabHitsBlock).toBe(false);

    // Clicking a link in the canvas selects the block; it does not open or
    // navigate anything.
    await page.getByText('markdown link').click();
    await page.waitForTimeout(300);
    expect(w.popups).toBe(0);
    expect(page.url()).toBe(url);

    // Selecting the hostile block shows its source for editing, unchanged.
    // (force: the author's own absolutely positioned element covers the block)
    await page.getByText('Hostile block text').click({ force: true });
    const source = page.locator('textarea').filter({ hasText: 'ee-pwn-form' }).first();
    await expect(source).toBeVisible();
    expect(await source.inputValue()).toContain('<form id="ee-pwn-form" method="post" action="/__pwn/form">');
    expect(await page.evaluate(() => (window as any).__pwned ?? null)).toBeNull();
    expect(w.requests).toEqual([]);
  });

  test('preview tab: planted markup is inert and cannot cover the host UI', async ({ page }) => {
    const w = await watch(page);
    await page.goto('/e2e/test-editor-security.html');
    await expect(page.locator('#drawer-container')).toBeVisible({ timeout: 10_000 });
    await mainTab(page, 1).click();
    await expect(mainTab(page, 1)).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByText('Hostile block text')).toBeVisible({ timeout: 10_000 });

    await expectInertBlock(page, w);
  });

  test('HTML output tab shows the author HTML as escaped text', async ({ page }) => {
    const w = await watch(page);
    await page.goto('/e2e/test-editor-security.html');
    await expect(page.locator('#drawer-container')).toBeVisible({ timeout: 10_000 });
    await mainTab(page, 2).click();
    const pre = page.locator('pre').first();
    await expect(pre).toContainText('ee-pwn-form');
    // shown as text, not as elements
    expect(await page.locator('pre form, pre script, pre iframe, pre img').count()).toBe(0);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as any).__pwned ?? null)).toBeNull();
    expect(w.requests).toEqual([]);
  });
});
