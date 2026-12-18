import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launchBrowser, openApp, PORTRAIT, LANDSCAPE } from './helpers.mjs';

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

test('the page lets people pinch to zoom', async () => {
  const { page, context } = await openApp(browser, server.url, { viewport: PORTRAIT });
  try {
    const content = await page.getAttribute('meta[name="viewport"]', 'content');
    assert.doesNotMatch(content, /maximum-scale|user-scalable\s*=\s*no/);
  } finally {
    await context.close();
  }
});

// iOS 사파리는 글자가 16px보다 작은 입력칸에 초점이 가면 화면을 저절로 확대한다.
test('empty slots use 16px text so iOS does not zoom in on its own', async () => {
  const cases = [[PORTRAIT, { meals: 2, slots: 5 }], [LANDSCAPE, { meals: 3, slots: 7 }]];
  for (const [viewport, settings] of cases) {
    const state = { version: 1, months: { '2027-01': settings }, days: {} };
    const { page, context } = await openApp(browser, server.url, { viewport, state });
    try {
      const size = await page.evaluate(
        () => parseFloat(getComputedStyle(document.querySelector('.slot-input')).fontSize),
      );
      assert.ok(size >= 16, `${JSON.stringify(settings)}: ${size}px`);
    } finally {
      await context.close();
    }
  }
});
