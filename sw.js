// Keeps the app available offline. The app's own code is refreshed when online; big data files are kept once fetched.
const APP = 'jr-app-2', DATA = 'jr-data-1';
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(['./', 'index.html', 'dict.js', 'store.js', 'ocr.js', 'import.js', 'app.js', 'manifest.webmanifest', 'icon-192.png'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('jr-') && n !== APP && n !== DATA).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const big = /(\.gz|\.min\.js|\.wasm\.js|cmaps\.json)$/.test(u.pathname), save = async r => { if (r.ok) (await caches.open(big ? DATA : APP)).put(e.request, r.clone()); return r };
  e.respondWith(big ? caches.match(e.request).then(m => m || fetch(e.request).then(save)) : fetch(e.request).then(save).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || Response.error())));
});
