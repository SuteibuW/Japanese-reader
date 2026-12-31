// Keeps the app available offline. The app's own code is refreshed when online; big data files are kept once fetched.
const APP = 'jr-app-6', DATA = 'jr-data-1', OLD = /tesseract|jpn|worker\.min\.js$/;
self.addEventListener('install', e => e.waitUntil(caches.open(APP).then(c => c.addAll(['./', 'index.html', 'dict.js', 'store.js', 'speech.js', 'voice-worker.js', 'cards.js', 'ocr.js', 'ocr-worker.js', 'import.js', 'app.js', 'manifest.webmanifest', 'icon-192.png'].map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('jr-') && n !== APP && n !== DATA) await caches.delete(n);
  const c = await caches.open(DATA); for (const r of await c.keys()) if (OLD.test(r.url) && !/pdf\.worker/.test(r.url)) await c.delete(r);
  await self.clients.claim();
})()));
// These two headers let the page reader use several processor cores
const fit = r => { if (!r || !r.ok || r.type === 'opaque') return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'credentialless'); h.set('Cross-Origin-Resource-Policy', 'same-origin'); return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h }) };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const big = /(\.gz|\.min\.js|\.wasm|\.mjs|\.onnx|cmaps\.json|ndl-chars\.json)$/.test(u.pathname), save = async r => { if (r.status === 200) (await caches.open(big ? DATA : APP)).put(e.request, r.clone()).catch(() => { }); return r };
  e.respondWith((big ? caches.match(e.request).then(m => m || fetch(e.request).then(save)) : fetch(e.request, { cache: 'no-cache' }).then(save).catch(() => caches.match(e.request, { ignoreSearch: true }).then(m => m || Response.error()))).then(fit));
});
