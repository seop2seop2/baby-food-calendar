import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { startServer, launchBrowser, ROOT } from './helpers.mjs';

const waitForWorker = (page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, { timeout: 15000 });

test('opens without the server after the first visit', { timeout: 60000 }, async () => {
  const server = await startServer();
  const browser = await launchBrowser();
  try {
    const page = await (await browser.newContext()).newPage();
    await page.goto(server.url);
    await waitForWorker(page);
    await server.close();
    await page.reload();
    assert.match(await page.textContent('#month-title'), /^\d{4}년 \d{1,2}월$/);
  } finally {
    await browser.close();
    await server.close();
  }
});

// github.io의 한 계정 아래 프로젝트 페이지들은 같은 출처(origin)를 쓰므로 캐시 저장소를 함께 쓴다.
test("activation leaves other apps' caches on the same origin alone", { timeout: 60000 }, async () => {
  const server = await startServer();
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext();
    await context.addInitScript(() => { caches.open('other-app-v1'); });
    const page = await context.newPage();
    await page.goto(server.url);
    await waitForWorker(page);
    assert.equal(await page.evaluate(() => caches.has('other-app-v1')), true);
  } finally {
    await browser.close();
    await server.close();
  }
});

// GitHub Pages는 max-age=600을 붙인다. 새 버전 설치가 브라우저 캐시의 옛 파일을 담아 두면 안 된다.
test('an update caches fresh files even while the browser cache holds old ones', { timeout: 60000 }, async () => {
  const server = await startServer(ROOT, '/app/', { maxAge: 600 });
  const browser = await launchBrowser();
  try {
    const page = await (await browser.newContext()).newPage();
    await page.goto(server.url);
    await waitForWorker(page);
    // 지금의 CACHE 이름 뒤에 '-next'를 붙여 '새 버전'을 흉내 낸다.
    const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
    const current = sw.match(/const CACHE = "([^"]+)";/)[1];
    const next = `${current}-next`;
    server.override('css/app.css', `${readFileSync(join(ROOT, 'css/app.css'), 'utf8')}\n/* updated */\n`);
    server.override('sw.js', sw.replace(`"${current}"`, `"${next}"`));
    const cached = await page.evaluate(async (name) => {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration.update();
      for (let i = 0; i < 100; i++) {
        if (await caches.has(name)) {
          const response = await (await caches.open(name)).match('css/app.css');
          if (response) return response.text();
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      return null;
    }, next);
    assert.ok(cached !== null, 'the new version was cached');
    assert.ok(cached.includes('/* updated */'), 'the new cache holds the updated stylesheet');
  } finally {
    await browser.close();
    await server.close();
  }
});
