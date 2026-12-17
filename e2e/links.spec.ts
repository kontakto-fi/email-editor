import { expect, test } from '@playwright/test';

type Api = {
  normalizeLinkUrl: (url: string) => string;
  renderHtml: (doc: unknown) => string;
  renderText: (doc: unknown) => string;
};

function doc(layout: Record<string, unknown>, buttonUrl = 'www.example.com/offer') {
  return {
    root: { type: 'EmailLayout', data: { ...layout, childrenIds: ['text', 'heading', 'button'] } },
    text: { type: 'Text', data: { props: { markdown: true, text: 'Read [the docs](https://example.com/docs).' } } },
    heading: { type: 'Heading', data: { props: { markdown: true, text: 'See [more](https://example.com/more)' } } },
    button: { type: 'Button', data: { props: { text: 'Go', url: buttonUrl } } },
  };
}

test.beforeEach(async ({ page }) => {
  await page.goto('/e2e/test-links.html');
  await page.waitForFunction(() => (window as unknown as { __links?: unknown }).__links);
});

test('a link target without a scheme becomes an https url', async ({ page }) => {
  const cases: Record<string, string> = {
    'www.example.com': 'https://www.example.com',
    'example.com/path?a=1#top': 'https://example.com/path?a=1#top',
    '  example.com  ': 'https://example.com',
    'example.com:8080/x': 'https://example.com:8080/x',
    'localhost:3000': 'https://localhost:3000',
    'www.example.com/{{id}}': 'https://www.example.com/{{id}}',
    'jane@example.com': 'mailto:jane@example.com',
    // already complete, or deliberately not a web address
    'https://example.com': 'https://example.com',
    'http://example.com': 'http://example.com',
    'HTTPS://EXAMPLE.COM': 'HTTPS://EXAMPLE.COM',
    'mailto:jane@example.com': 'mailto:jane@example.com',
    'tel:+358401234567': 'tel:+358401234567',
    'sms:12345': 'sms:12345',
    '{{resetUrl}}': '{{resetUrl}}',
    '{{baseUrl}}/reset': '{{baseUrl}}/reset',
    '#section': '#section',
    '/relative': '/relative',
    '//cdn.example.com/x': '//cdn.example.com/x',
    '': '',
  };
  const results = await page.evaluate((inputs) => {
    const api = (window as unknown as { __links: Api }).__links;
    return inputs.map((i) => api.normalizeLinkUrl(i));
  }, Object.keys(cases));
  expect(Object.fromEntries(Object.keys(cases).map((k, i) => [k, results[i]]))).toEqual(cases);
});

test('the exported button links to the completed url', async ({ page }) => {
  const { html, text } = await page.evaluate((d) => {
    const api = (window as unknown as { __links: Api }).__links;
    return { html: api.renderHtml(d), text: api.renderText(d) };
  }, doc({}));
  expect(html).toContain('href="https://www.example.com/offer"');
  expect(text).toContain('Go: https://www.example.com/offer');
});

test('without link colours the export carries no link styling', async ({ page }) => {
  const html = await page.evaluate((d) => (window as unknown as { __links: Api }).__links.renderHtml(d), doc({}));
  expect(html).toContain('<a href="https://example.com/docs" target="_blank">the docs</a>');
  expect(html).not.toContain('<style');
  expect(html).not.toContain('ee-links');
});

test('link colour is inlined on text and heading links, visited colour is a scoped rule', async ({ page }) => {
  const html = await page.evaluate(
    (d) => (window as unknown as { __links: Api }).__links.renderHtml(d),
    doc({ linkColor: '#AA0000', visitedLinkColor: '#00AA00' })
  );
  expect(html).toContain('<a href="https://example.com/docs" target="_blank" style="color:#AA0000">the docs</a>');
  expect(html).toContain('<a href="https://example.com/more" target="_blank" style="color:#AA0000">more</a>');
  expect(html).toContain('<style>.ee-links a:visited{color:#00AA00 !important}</style>');
  expect(html.match(/class="ee-links"/g)?.length).toBe(2);
  // The button keeps its own text colour and is outside the visited rule.
  expect(html).toMatch(/<a href="https:\/\/www\.example\.com\/offer" style="color:#FFFFFF;/);
});

test('the rendered colours apply in a browser', async ({ page }) => {
  const html = await page.evaluate(
    (d) => (window as unknown as { __links: Api }).__links.renderHtml(d),
    doc({ linkColor: '#AA0000', visitedLinkColor: '#00AA00' })
  );
  await page.setContent(html);
  await expect(page.getByRole('link', { name: 'the docs' })).toHaveCSS('color', 'rgb(170, 0, 0)');
});

test('a colour that is not a hex value never reaches the markup', async ({ page }) => {
  const hostile = 'red}</style><img src=x onerror=alert(1)>';
  const html = await page.evaluate(
    (d) => (window as unknown as { __links: Api }).__links.renderHtml(d),
    doc({ linkColor: 'red" onmouseover="alert(1)', visitedLinkColor: hostile })
  );
  expect(html).not.toContain('onmouseover');
  expect(html).not.toContain('onerror');
  expect(html).not.toContain('<style');
});
