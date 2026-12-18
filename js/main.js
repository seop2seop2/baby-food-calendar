// 브라우저 진입점.
import { initApp } from './app.js';

initApp({ window, document, storage: window.localStorage, now: new Date() });

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
// 저장 공간이 부족할 때도 식단이 지워지지 않도록 요청한다(지원하지 않으면 무시).
navigator.storage?.persist?.()?.catch?.(() => {});
