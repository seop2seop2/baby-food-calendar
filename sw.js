// 오프라인용 서비스 워커. 앱 파일을 캐시해 두고 캐시를 먼저 쓴다.
// 앱 파일을 고쳐 다시 올릴 때는 CACHE 값을 올려야(ifood-v2 등) 기기에 새 버전이 반영된다.
// 같은 github.io 계정의 다른 프로젝트 페이지와 캐시 저장소를 함께 쓰므로, 'ifood-'로 시작하는 캐시만 다룬다.

const CACHE = "ifood-v1";
const ASSETS = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/main.js",
  "./js/app.js",
  "./js/dates.js",
  "./js/store.js",
  "./js/layout.js",
  "./js/calendar.js",
  "./js/popup.js",
  "./js/backup.js",
  "./manifest.webmanifest",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener('install', (event) => {
  // 브라우저의 HTTP 캐시(GitHub Pages는 max-age=600)를 거치지 않고 새로 받아 담는다.
  const fresh = ASSETS.map((url) => new Request(url, { cache: 'reload' }));
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(fresh))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith('ifood-') && key !== CACHE).map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(request, { ignoreSearch: true }).then(
      (cached) => cached || fetch(request).catch((error) => {
        if (request.mode === 'navigate') return cache.match('./index.html');
        throw error;
      }),
    )),
  );
});
