/* Service worker: оболочка кэшируется сразу, модуль распознавания (vendor/) кэшируется при первом использовании. */
const VERSION = 'gym-v15';
const SHELL = ['./', 'index.html', 'style.css', 'data.js', 'inbody.js', 'core.js', 'train.js', 'body.js', 'food.js', 'calendar.js', 'progress.js', 'week.js', 'home.js', 'more.js', 'ui.js', 'manifest.json',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const isVendor = /tesseract|worker\.min|traineddata|zxing/.test(url.pathname);
  if (isVendor) {
    // большие файлы: сначала кэш
    ev.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  // оболочка: быстро из кэша и тихо обновляем
  ev.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => {
    const net = fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
