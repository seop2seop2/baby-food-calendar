import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, launchBrowser } from './helpers.mjs';

test('opens without the server after the first visit', { timeout: 60000 }, async () => {
  const server = await startServer();
  const browser = await launchBrowser();
  try {
    const page = await (await browser.newContext()).newPage();
    await page.goto(server.url);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });
    await server.close();
    await page.reload();
    assert.match(await page.textContent('#month-title'), /^\d{4}년 \d{1,2}월$/);
  } finally {
    await browser.close();
    await server.close();
  }
});
