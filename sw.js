// Budget Flow — funzionamento offline e aggiornamenti.
// L'app viene sempre chiesta alla rete (ricontrollando se è cambiata), così ricevi subito le nuove versioni;
// senza rete si usa la copia salvata. Il motore di lettura scontrini e i caratteri restano in cache.
const APP = 'bf-app-v5', CDN = 'bf-cdn-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== APP && k !== CDN && k !== 'bf-share' && k !== 'bf-rem').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // "Condividi" → Budget Flow (Android): il file viene parcheggiato e l'app lo legge all'apertura
  if (req.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData(), c = await caches.open('bf-share');
        for (const k of await c.keys()) await c.delete(k);
        let i = 0;
        for (const f of fd.getAll('file')) if (f && typeof f === 'object' && f.size)
          await c.put(new Request('./__share/' + (i++)), new Response(f, { headers: { 'content-type': f.type || 'application/octet-stream', 'x-name': encodeURIComponent(f.name || 'file') } }));
        const text = [fd.get('title'), fd.get('text'), fd.get('url')].filter(Boolean).join(' ').trim();
        if (text) await c.put(new Request('./__share/text'), new Response(text));
      } catch (err) {}
      return Response.redirect('./?do=share', 303);
    })());
    return;
  }
  if (req.method !== 'GET') return;
  if (url.origin === location.origin) {
    if (url.pathname.endsWith('/version.json')) return;            // sempre dalla rete
    // Con segnale debole la rete può non rispondere per molti secondi: dopo 3 s si apre la copia salvata
    // (la richiesta continua in sottofondo e aggiorna la copia per la prossima apertura)
    const net = fetch(req, { cache: 'no-cache' }).then(res => {  // "no-cache": ricontrolla sempre la versione
      if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(APP).then(c => c.put(req, copy))); }
      return res;
    });
    const cached = () => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'));
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fallback = () => cached().then(r => { if (!done && r) { done = true; resolve(r); } return r; });
      const t = setTimeout(fallback, 3000);
      net.then(res => { clearTimeout(t); if (!done) { done = true; resolve(res); } })
        .catch(() => { clearTimeout(t); fallback().then(r => { if (!done) { done = true; resolve(r || Response.error()); } }); });
    }));
    e.waitUntil(net.catch(() => {}));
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

// Promemoria serale (Android, app installata): il browser sveglia il service worker ogni tanto;
// se è passata l'ora scelta e oggi non c'è nessun movimento, compare la notifica (senza importi).
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
async function remCheck() {
  const c = await caches.open('bf-rem'), r = await c.match('./__rem');
  if (!r) return;
  const s = await r.json(), d = new Date(), t = ymd(d);
  if (!s.on || d.getHours() < s.h || s.last === t || s.shown === t) return;
  const wins = await clients.matchAll({ type: 'window' });
  if (wins.some(w => w.visibilityState === 'visible')) return;
  await self.registration.showNotification('Hai speso qualcosa oggi?', { body: 'Tocca per segnarlo in Budget Flow', tag: 'bf-rem', icon: 'icon-192.png', data: { url: './?do=add' } });
  s.shown = t;
  await c.put('./__rem', new Response(JSON.stringify(s)));
}
self.addEventListener('periodicsync', e => { if (e.tag === 'bf-rem') e.waitUntil(remCheck().catch(() => {})); });
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const ws = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of ws) if ('focus' in w) { await w.focus(); w.postMessage({ type: 'bf-add' }); return; }
    await clients.openWindow(new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href);
  })());
});
