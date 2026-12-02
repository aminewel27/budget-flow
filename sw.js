// Budget Flow — funzionamento offline e aggiornamenti.
// L'app viene sempre chiesta alla rete (ricontrollando se è cambiata), così ricevi subito le nuove versioni;
// senza rete si usa la copia salvata. Il motore di lettura scontrini e i caratteri restano in cache.
const APP = 'bf-app-v4', CDN = 'bf-cdn-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== APP && k !== CDN).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    if (url.pathname.endsWith('/version.json')) return;            // sempre dalla rete
    e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {  // "no-cache": ricontrolla sempre la versione
      if (res.ok) { const copy = res.clone(); caches.open(APP).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  } else if (['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(url.hostname)) {
    e.respondWith(caches.open(CDN).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
  }
  // api.github.com (sincronizzazione) non passa mai dalla cache
});
