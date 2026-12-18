// 오프라인용 서비스 워커. 앱 파일을 캐시해 두고 캐시를 먼저 쓴다.
// 앱 파일을 고쳐 다시 올릴 때는 CACHE 값을 올려야(ifood-v2 등) 기기에 새 버전이 반영된다.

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
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => cached || fetch(request).catch((error) => {
      if (request.mode === 'navigate') return caches.match('./index.html');
      throw error;
    })),
  );
});
