import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launchBrowser, openApp, PORTRAIT, LANDSCAPE, SHOTS } from './helpers.mjs';

let server;
let browser;

before(async () => {
  server = await startServer();
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

const state = {
  version: 1,
  months: { '2027-01': { meals: 2, slots: 5 } },
  days: { '2027-01-27': { '1-1': { name: '애호박', amount: 5, unit: 'g' } } },
};
const ITEM = '.slot-item[data-date="2027-01-27"][data-meal="1"][data-slot="1"]';

for (const [name, viewport] of [['portrait', PORTRAIT], ['landscape', LANDSCAPE]]) {
  test(`the amount popup shows all of its controls (${name})`, async () => {
    const { page, context } = await openApp(browser, server.url, { viewport, state });
    try {
      await page.click(ITEM);
      await page.screenshot({ path: `${SHOTS}popup-${name}.png` });
      const m = await page.evaluate(() => {
        const dialog = document.getElementById('item-dialog');
        const box = dialog.getBoundingClientRect();
        const ids = ['item-title', 'item-name', 'item-amount', 'item-unit', 'item-delete', 'item-close'];
        const outside = ids.filter((id) => {
          const r = document.getElementById(id).getBoundingClientRect();
          return !(r.width > 0 && r.left >= box.left - 0.5 && r.right <= box.right + 0.5);
        });
        return { open: dialog.open, scrollWidth: dialog.scrollWidth, clientWidth: dialog.clientWidth, outside };
      });
      assert.equal(m.open, true);
      assert.ok(m.scrollWidth <= m.clientWidth, `dialog content is ${m.scrollWidth}px wide in a ${m.clientWidth}px box`);
      assert.deepEqual(m.outside, [], 'controls cut off at the dialog edge');
    } finally {
      await context.close();
    }
  });
}

test('opening the popup does not put the caret in a text field', async () => {
  const { page, context } = await openApp(browser, server.url, { viewport: PORTRAIT, state });
  try {
    await page.click(ITEM);
    const focused = await page.evaluate(() => document.activeElement?.tagName);
    assert.ok(!['INPUT', 'SELECT', 'TEXTAREA'].includes(focused), `focus went to ${focused}`);
  } finally {
    await context.close();
  }
});
