/* Offline mode (K11-E). Only used when Kingdom Projects is opened from a web address, never from the desktop file.
   On install it keeps every file index.html loads, so the games work with no signal. Everything comes from that store, so
   the page and its files always match. A new version (a new sw.js) fills a new store in the background and is used the
   next time the app is opened.
   VERSION must match KP.VERSION's stage (tools/k11e-test.mjs checks it): a new one throws the old store away. */
const VERSION = 'K11-T';
// Refresh the cached input and game scripts together, even on the same release stage.
const STORE = 'kp-' + VERSION + '-touch1';
const EXTRA = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'vendor/three.min.js', 'vendor/cannon.min.js'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(STORE);
    const page = await (await fetch('index.html', { cache: 'no-store' })).text();
    // Ignore the example game script in the registration comment. One missing file rejects addAll.
    const markup = page.replace(/<!--[\s\S]*?-->/g, '');
    const files = [...markup.matchAll(/(?:src|href)="([^"#?:]+\.(?:js|css|png|webmanifest))"/g)].map((m) => m[1]);
    const all = [...new Set(EXTRA.concat(files))];
    // every file or none: a half-kept copy must never replace a whole one (the install is tried again next time)
    await c.addAll(all.map((f) => new Request(f, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('kp-') && k !== STORE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const page = req.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(req.url).pathname);
  e.respondWith((async () => {
    const c = await caches.open(STORE);
    const kept = page ? (await c.match('index.html')) : await c.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then((r) => { if (r.ok && r.type === 'basic') c.put(req, r.clone()); return r; }).catch(() => null);
    if (kept) { e.waitUntil(fresh); return kept; }
    return (await fresh) || Response.error();
  })());
});
