/* Service worker: precache di app e banco domande, poi stale-while-revalidate (offline-first). */
const VERSION = 'quizmkt-v5';
const ASSETS = [
  './', './index.html', './styles.css', './app.js', './config.json', './manifest.json',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png',
  '../banco/pack1.json', '../banco/pack2.json', '../banco/pack3.json', '../banco/pack4.json', '../banco/pack5.json',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    // Rete per prima (così vedi sempre la versione nuova), cache se offline o connessione lenta (>3 s)
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req, { cache: 'no-cache' }).then(res => {
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) {
      const winner = await Promise.race([network, new Promise(r => setTimeout(() => r(null), 3000))]);
      if (!winner) e.waitUntil(network);
      return winner || cached;
    }
    const res = await network;
    return res || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
  }));
});
