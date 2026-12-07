import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { expect, test } from '@playwright/test';

// The exported HTML (renderToStaticMarkup) is what gets sent. It must stay the
// author's HTML: display sanitising must never leak into it. The files in
// fixtures/export-snapshots/ were recorded before the display sanitiser
// existed, so any byte difference here is a regression. Re-record only for an
// intended export change: UPDATE_EXPORT_SNAPSHOTS=1 npx playwright test export-snapshot
const SNAPSHOT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'export-snapshots');

test('renderToStaticMarkup output is unchanged for samples and security fixtures', async ({ page }) => {
  let pwnRequests = 0;
  await page.route('**/__pwn/**', (route) => {
    pwnRequests += 1;
    return route.fulfill({ status: 204, body: '' });
  });
  await page.goto('/e2e/test-export-snapshot.html');
  const exports = (await page.waitForFunction(() => (window as any).__exports).then((h) => h.jsonValue())) as Record<
    string,
    string
  >;
  const names = Object.keys(exports).sort();
  expect(names.length).toBe(11);
  for (const name of names) {
    const file = path.join(SNAPSHOT_DIR, `${name}.html`);
    if (process.env.UPDATE_EXPORT_SNAPSHOTS) {
      fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
      fs.writeFileSync(file, exports[name]);
      continue;
    }
    expect(exports[name], name).toBe(fs.readFileSync(file, 'utf8'));
  }
  // Rendering to a string must not touch the network for the hostile markup.
  expect(pwnRequests).toBe(0);
});
