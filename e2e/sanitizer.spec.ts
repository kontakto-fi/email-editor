import { expect, type Page, test } from '@playwright/test';

import { HOSTILE_HTML, LEGIT_EMAIL_HTML } from './fixtures/security-templates';

// Unit tests for the display sanitiser. DOMPurify needs a real DOM, so they
// run in the browser through e2e/test-sanitizer.html.

type Api = {
  sanitizeHtmlForDisplay: (html: string, opts?: { styleBlocks?: 'scope' | 'drop' }) => string;
  sanitizeUrlForDisplay: (url: string) => string | undefined;
  renderMarkdownString: (md: string) => string;
  highlightHtml: (html: string) => Promise<string>;
};

async function open(page: Page) {
  await page.route('**/__pwn/**', (route) => route.fulfill({ status: 204, body: '' }));
  await page.goto('/e2e/test-sanitizer.html');
  await page.waitForFunction(() => (window as any).__ee);
}

function sanitize(page: Page, html: string, styleBlocks: 'scope' | 'drop' = 'scope') {
  return page.evaluate(
    ([h, s]) => ((window as any).__ee as Api).sanitizeHtmlForDisplay(h, { styleBlocks: s as 'scope' | 'drop' }),
    [html, styleBlocks] as const
  );
}

test.describe('display sanitiser', () => {
  test.beforeEach(async ({ page }) => open(page));

  const removed: Array<[string, string, RegExp]> = [
    ['script', '<p>a</p><script>alert(1)</script>', /<script/i],
    ['event handler', '<img src="x.png" onerror="alert(1)">', /onerror/i],
    ['inline handler on any tag', '<div onclick="alert(1)" onmouseover="x()">t</div>', /on(click|mouseover)/i],
    ['form', '<form action="/admin" method="post"><p>x</p></form>', /<form|action=/i],
    ['input', '<input name="a" value="b">', /<input/i],
    ['button', '<button type="submit">Go</button>', /<button/i],
    ['select', '<select><option>1</option></select>', /<select|<option/i],
    ['textarea', '<textarea>x</textarea>', /<textarea/i],
    ['label for', '<label for="host-input">l</label>', /<label|for=/i],
    ['iframe', '<iframe src="https://evil.example"></iframe>', /<iframe/i],
    ['iframe srcdoc', '<iframe srcdoc="<script>alert(1)</script>"></iframe>', /iframe|srcdoc/i],
    ['frame', '<frameset><frame src="x"></frameset>', /<frame/i],
    ['object', '<object data="x.swf"></object>', /<object/i],
    ['embed', '<embed src="x.swf">', /<embed/i],
    ['applet', '<applet code="x"></applet>', /<applet/i],
    ['meta refresh', '<meta http-equiv="refresh" content="0;url=/x"><p>t</p>', /<meta/i],
    ['base', '<base href="https://evil.example/"><p>t</p>', /<base/i],
    ['link stylesheet', '<link rel="stylesheet" href="/x.css"><p>t</p>', /<link/i],
    ['svg with handler', '<svg onload="alert(1)"><circle r="1"/></svg>', /<svg|onload/i],
    ['svg script', '<svg><script>alert(1)</script></svg>', /<svg|<script/i],
    ['math', '<math><mi xlink:href="javascript:alert(1)">x</mi></math>', /<math|javascript/i],
    ['javascript: href', '<a href="javascript:alert(1)">x</a>', /javascript:/i],
    ['javascript: href with whitespace/entities', '<a href="jav&#x09;ascript:alert(1)">x</a>', /javascript|ascript:/i],
    ['data: href', '<a href="data:text/html,<script>alert(1)</script>">x</a>', /data:text/i],
    ['javascript: background', '<table background="javascript:alert(1)"><tr><td>x</td></tr></table>', /javascript/i],
    ['details ontoggle', '<details open ontoggle="alert(1)"><summary>s</summary></details>', /ontoggle/i],
    ['video/audio', '<video src="x.mp4" autoplay></video><audio src="x.mp3"></audio>', /<video|<audio/i],
  ];

  for (const [name, input, forbidden] of removed) {
    test(`removes ${name}`, async ({ page }) => {
      const out = await sanitize(page, input);
      expect(out).not.toMatch(forbidden);
    });
  }

  test('strips position: fixed and sticky from inline styles, keeps the rest', async ({ page }) => {
    const out = await sanitize(
      page,
      '<div style="position:fixed;inset:0;z-index:9999;color:red">a</div><div style="position:sticky;top:0">b</div>'
    );
    expect(out).not.toMatch(/fixed|sticky/);
    expect(out).toContain('color: red');
    expect(out).toContain('z-index: 9999');
  });

  test('links open in a new browsing context without an opener', async ({ page }) => {
    const out = await sanitize(
      page,
      '<a href="https://example.com/">a</a><a href="https://example.com/" target="_self">b</a>'
    );
    const anchors = (out.match(/<a [^>]*>/g) ?? []).map((a) => a);
    expect(anchors).toHaveLength(2);
    for (const a of anchors) {
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
    }
  });

  test('target on non-links is dropped', async ({ page }) => {
    expect(await sanitize(page, '<div target="_top">x</div>')).toBe('<div>x</div>');
  });

  test('ids and names are namespaced so they cannot clobber host globals', async ({ page }) => {
    const out = await sanitize(page, '<div id="root">x</div><img name="cookie" src="a.png">');
    expect(out).toContain('id="user-content-root"');
    expect(out).not.toContain('name="cookie"');
  });

  test('<style> is dropped when styleBlocks is "drop"', async ({ page }) => {
    expect(await sanitize(page, '<style>p{color:red}</style><p>x</p>', 'drop')).toBe('<p>x</p>');
  });

  test('<style> rules are scoped to the block', async ({ page }) => {
    const out = await sanitize(
      page,
      `<style>
        @import url("/__pwn/import.css");
        @font-face { font-family: X; src: url("/__pwn/font.woff"); }
        @keyframes spin { to { transform: rotate(360deg); } }
        body { margin: 0; background: red; }
        html body .x, :root .y { color: blue; }
        .overlay { position: fixed; top: 0; left: 0; width: 100vw; }
        .ee-host-target, button { display: none !important; }
        @media (max-width: 600px) { .col { width: 100% !important; } }
        p::after { content: "\\3c /style>\\3c img src=x onerror=alert(1)>"; }
        body.dark .z { color: red; }
      </style><p class="x">t</p>`
    );
    const style = out.match(/<style>([\s\S]*)<\/style>/)?.[1] ?? '';
    const scopeAttr = out.match(/data-ee-html-scope="(s\d+)"/)?.[1];
    expect(scopeAttr).toBeTruthy();
    const scope = `[data-ee-html-scope="${scopeAttr}"]`;
    expect(style).not.toMatch(/@import|@font-face|@keyframes|__pwn/);
    expect(style).not.toMatch(/fixed/);
    expect(style).not.toMatch(/<\/style/i);
    // Every selector starts with the block scope.
    const selectors = style
      .replace(/@media[^{]+\{/g, '')
      .split('}')
      .map((r) => r.split('{')[0].trim())
      .filter(Boolean);
    expect(selectors.length).toBeGreaterThan(4);
    for (const list of selectors) {
      for (const sel of list.split(',')) {
        expect(sel.trim().startsWith(scope)).toBe(true);
      }
    }
    expect(style).toContain('@media (max-width: 600px)');
    expect(style).toContain(`${scope} .x, ${scope} .y`);
    expect(style).toContain(`${scope}.dark .z`);
    // No extra <style> or <img> escaped the stylesheet.
    expect(out.match(/<style>/g)).toHaveLength(1);
    expect(out).not.toMatch(/<img/);
  });

  test('scoped <style> applies inside the block but not to the host page', async ({ page }) => {
    const result = await page.evaluate((html) => {
      const api = (window as any).__ee as Api;
      const box = document.createElement('div');
      box.innerHTML = api.sanitizeHtmlForDisplay(html, { styleBlocks: 'scope' });
      document.body.appendChild(box);
      const inner = box.querySelector('p.x') as HTMLElement;
      const hostTarget = document.querySelector('.ee-host-target') as HTMLElement;
      const hostButton = document.getElementById('ee-host-button') as HTMLElement;
      return {
        inner: getComputedStyle(inner).color,
        hostTarget: getComputedStyle(hostTarget).display,
        hostButton: getComputedStyle(hostButton).display,
        body: getComputedStyle(document.body).backgroundColor,
      };
    }, '<style>p.x { color: rgb(0, 128, 0); } .ee-host-target, button { display: none !important; } body { background: rgb(255, 0, 0); }</style><p class="x">t</p>');
    expect(result.inner).toBe('rgb(0, 128, 0)');
    expect(result.hostTarget).not.toBe('none');
    expect(result.hostButton).not.toBe('none');
    expect(result.body).not.toBe('rgb(255, 0, 0)');
  });

  test('legitimate email markup survives', async ({ page }) => {
    const out = await sanitize(page, LEGIT_EMAIL_HTML);
    // nested tables with Outlook / presentational attributes
    expect(out.match(/<table/g)).toHaveLength(2);
    for (const attr of [
      'role="presentation"',
      'width="100%"',
      'cellpadding="0"',
      'cellspacing="0"',
      'border="0"',
      'bgcolor="#f2f5f7"',
      'align="center"',
      'valign="top"',
      'cellpadding="8"',
      'class="inner"',
    ]) {
      expect(out, attr).toContain(attr);
    }
    // inline styles, including mso-* properties browsers drop, stay as text
    expect(out).toContain('border-collapse:collapse');
    expect(out).toContain('max-width:560px');
    // images: remote and data: image sources
    expect(out).toContain('src="https://placehold.co/80x80.png"');
    expect(out).toContain('src="data:image/png;base64,');
    expect(out).toContain('alt="Logo"');
    // links, including template variables and mailto
    expect(out).toContain('href="https://example.com/track?id={{order_id}}"');
    expect(out).toContain('href="{{unsubscribe_url}}"');
    expect(out).toContain('href="mailto:help@example.com"');
    // text formatting
    for (const tag of ['<h2', '<p', '<strong>', '<em>', '<span', '<ul>', '<li>', '<center>', '<font']) {
      expect(out, tag).toContain(tag);
    }
    expect(out).toContain('Hello {{first_name}}');
  });

  test('the full hostile fixture leaves only inert markup', async ({ page }) => {
    const out = await sanitize(page, HOSTILE_HTML);
    expect(out).not.toMatch(
      /<(script|form|input|button|select|textarea|label|iframe|object|embed|meta|base|link|svg|math)\b/i
    );
    expect(out).not.toMatch(/\son\w+=/i);
    expect(out).not.toMatch(/javascript:|data:text/i);
    expect(out).not.toMatch(/position:\s*fixed/i);
    expect(out).toContain('Hostile block text');
  });

  test('URL check for Button / Image links', async ({ page }) => {
    const results = await page.evaluate(() => {
      const api = (window as any).__ee as Api;
      return [
        'https://example.com/',
        'http://example.com/',
        'mailto:a@example.com',
        'tel:+358401234567',
        '/relative/path',
        '#anchor',
        '{{cta_url}}',
        'javascript:alert(1)',
        ' JavaScript:alert(1)',
        'data:text/html,<script>alert(1)</script>',
        'vbscript:msgbox(1)',
      ].map((u) => [u, api.sanitizeUrlForDisplay(u) ?? null]);
    });
    const ok = Object.fromEntries(results);
    expect(ok['https://example.com/']).toBe('https://example.com/');
    expect(ok['http://example.com/']).toBe('http://example.com/');
    expect(ok['mailto:a@example.com']).toBe('mailto:a@example.com');
    expect(ok['tel:+358401234567']).toBe('tel:+358401234567');
    expect(ok['/relative/path']).toBe('/relative/path');
    expect(ok['#anchor']).toBe('#anchor');
    expect(ok['{{cta_url}}']).toBe('{{cta_url}}');
    expect(ok['javascript:alert(1)']).toBeNull();
    expect(ok[' JavaScript:alert(1)']).toBeNull();
    expect(ok['data:text/html,<script>alert(1)</script>']).toBeNull();
    expect(ok['vbscript:msgbox(1)']).toBeNull();
  });

  test('Text block markdown: existing sanitiser already drops form/script/handlers; display pass adds the rest', async ({
    page,
  }) => {
    const [exported, displayed] = await page.evaluate(() => {
      const api = (window as any).__ee as Api;
      const md = [
        '[x](https://example.com/)',
        '<div style="position:fixed;inset:0">o</div>',
        '<form action="/a"><button>b</button></form><img src="a.png" onerror="alert(1)">',
      ].join('\n');
      const html = api.renderMarkdownString(md);
      return [html, api.sanitizeHtmlForDisplay(html)];
    });
    // the markdown sanitiser (part of the export path) is unchanged
    expect(exported).not.toMatch(/<form|<button|onerror/i);
    expect(exported).toContain('position:fixed');
    expect(exported).toContain('target="_blank"');
    // the display pass removes the overlay positioning and adds rel
    expect(displayed).not.toMatch(/fixed/);
    expect(displayed).toContain('rel="noopener noreferrer"');
  });

  test('HTML code panel escapes the generated markup', async ({ page }) => {
    const highlighted = await page.evaluate(() =>
      ((window as any).__ee as Api).highlightHtml(
        '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>'
      )
    );
    expect(highlighted).not.toMatch(/<img|<script/i);
    expect(highlighted).toContain('&lt;');
  });

  test('sanitiser does not run any planted code', async ({ page }) => {
    await page.evaluate((html) => {
      const api = (window as any).__ee as Api;
      const box = document.createElement('div');
      box.innerHTML = api.sanitizeHtmlForDisplay(html, { styleBlocks: 'scope' });
      document.body.appendChild(box);
    }, HOSTILE_HTML);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as any).__pwned ?? null)).toBeNull();
  });
});
