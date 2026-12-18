/* Service worker: оболочка кэшируется сразу, модуль распознавания (vendor/) кэшируется при первом использовании. */
const VERSION = 'gym-v22';
const VENDOR = 'gym-vendor'; /* тяжёлые файлы (распознавание, сканер) живут между версиями и не качаются заново */
const SHELL = ['./', 'index.html', 'style.css', 'data.js', 'inbody.js', 'core.js', 'train.js', 'body.js', 'food.js', 'dish.js', 'calendar.js', 'progress.js', 'week.js', 'forecast.js', 'home.js', 'more.js', 'ui.js', 'manifest.json',
  'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(VERSION).then((c) => Promise.allSettled(SHELL.map((u) => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (ev) => {
  ev.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== VENDOR).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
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
      if (res.ok) { const copy = res.clone(); caches.open(VENDOR).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  // оболочка: сначала сеть (в обход кэша браузера), если связи нет или она медленная (3.5 с), то из кэша
  ev.respondWith((async () => {
    const c = await caches.open(VERSION), hit = await c.match(req, { ignoreSearch: true });
    try {
      const res = await Promise.race([fetch(req, { cache: 'no-cache' }), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 3500))]);
      if (res.ok) { c.put(req, res.clone()); return res; }
      return hit || res;
    } catch (x) { return hit || Response.error(); }
  })());
});
