import http from 'node:http';
import { mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const SHOTS = fileURLToPath(new URL('./screenshots/', import.meta.url));
mkdirSync(SHOTS, { recursive: true });

// 아이패드 미니(8.3인치)의 화면 크기(pt).
export const PORTRAIT = { width: 744, height: 1133 };
export const LANDSCAPE = { width: 1133, height: 744 };

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

// GitHub Pages의 프로젝트 주소(/<저장소이름>/)처럼 하위 경로에서 저장소를 내보낸다.
// maxAge를 주면 GitHub Pages처럼 Cache-Control: max-age를 붙이고, override로 파일 내용을 바꿔 내보낼 수 있다.
export function startServer(rootDir = ROOT, prefix = '/app/', { maxAge } = {}) {
  const overrides = new Map();
  const server = http.createServer(async (request, response) => {
    try {
      const path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      if (!path.startsWith(prefix)) throw new Error('outside the app');
      const relative = path.slice(prefix.length) || 'index.html';
      const file = join(rootDir, normalize(relative.endsWith('/') ? `${relative}index.html` : relative));
      if (!file.startsWith(rootDir)) throw new Error('outside the root');
      const body = overrides.has(relative) ? overrides.get(relative) : await readFile(file);
      const headers = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' };
      if (maxAge !== undefined) headers['cache-control'] = `max-age=${maxAge}`;
      response.writeHead(200, headers);
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end('not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        url: `http://127.0.0.1:${port}${prefix}`,
        override: (relative, content) => overrides.set(relative, content),
        close: () => new Promise((done) => {
          server.closeAllConnections();
          server.close(() => done());
        }),
      });
    });
  });
}

export function launchBrowser() {
  return chromium.launch({
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-background-networking', '--disable-component-update', '--disable-sync'],
  });
}

// 저장 데이터를 넣고 시각을 고정한 채 앱을 연다. 오늘은 기본으로 2027-01-27(1월의 다섯째 주)이다.
export async function openApp(browser, url, { viewport, state, time = '2027-01-27T10:00:00+09:00' }) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 2, hasTouch: true, timezoneId: 'Asia/Seoul', locale: 'ko-KR', serviceWorkers: 'block',
  });
  if (state) await context.addInitScript((json) => localStorage.setItem('ifood.v1', json), JSON.stringify(state));
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date(time));
  await page.goto(url);
  await page.waitForSelector('#calendar .week');
  return { page, context };
}
