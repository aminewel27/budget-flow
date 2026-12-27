// Budget Flow — funzionamento offline e aggiornamenti.
// L'app si apre subito dalla copia salvata sul dispositivo, senza aspettare la rete; intanto la versione nuova,
// se c'è, si scarica in sottofondo (l'app mostra «Nuova versione disponibile · Aggiorna ora», o la usi alla prossima apertura).
// Il codice dell'app (app.js?v=VERSIONE) si salva sempre insieme alla pagina della stessa versione: così il browser
// lo tiene già compilato e, anche senza rete, pagina e codice sono sempre della stessa versione.
// Gli altri file si chiedono alla rete, con la copia salvata se manca il segnale. Il motore di lettura scontrini e i caratteri restano in cache.
const APP = 'bf-app-v7', CDN = 'bf-cdn-v2';   // v2: la libreria del QR si scarica di nuovo con il controllo di integrità
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(APP).then(c => c.addAll(SHELL.filter(f => f !== './' && f !== 'index.html')))
    .then(() => refreshPage(new URL(self.registration.scope), true)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== APP && k !== CDN && k !== 'bf-share' && k !== 'bf-rem').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// la pagina si salva sempre senza "?…" (?do=add, ?do=share…), così c'è una sola copia da tenere aggiornata
const appKey = url => url.origin + url.pathname;
const appJs = html => { const m = /<script src="(app\.js\?v=[^"]+)"/.exec(html); return m && m[1]; };
// R6: st.ok = la pagina scaricata è stata salvata intera (pagina + codice); lo usa «Aggiorna ora» (un oggetto per chiamata:
// due aggiornamenti contemporanei, es. apertura + «Aggiorna ora», non si confondono)
async function refreshPage(url, strict, st = {}) {
  const res = await fetch(appKey(url), { cache: 'no-cache' });   // "no-cache": se non è cambiata la risposta è minima
  if (!res.ok) { if (strict) throw new Error('pagina non disponibile'); return res; }
  const c = await caches.open(APP), html = await res.clone().text(), js = appJs(html);
  // solo la pagina vera dell'app: una pagina di accesso al Wi-Fi o un errore del server non deve mai prendere il suo posto
  if (!(js || html.includes('APP_VERSION=')) || res.redirected || !/text\/html/.test(res.headers.get('content-type') || '')) { if (strict) throw new Error('pagina non valida'); return res; }
  const dir = url.origin + url.pathname.replace(/index\.html$/, '');
  if (js) {                                                       // prima il codice, poi la pagina che lo usa
    const jsUrl = new URL(js, appKey(url)).href;
    if (!(await c.match(jsUrl))) {
      const jr = await fetch(jsUrl, { cache: 'no-cache' });
      if (!jr.ok) { if (strict) throw new Error('codice non disponibile'); return res; }   // la pagina vecchia resta, coerente col suo codice
      await c.put(jsUrl, jr);
    }
    // via le versioni vecchie, ma non il codice della pagina salvata finora: una pagina vecchia che si sta aprendo proprio ora
    // (copia salvata, mentre qui si scarica la nuova) deve trovare il SUO codice, non quello nuovo (sul server ?v= non conta)
    const prev = await c.match(dir + 'index.html'), prevJs = prev && appJs(await prev.text()), keep = prevJs && new URL(prevJs, appKey(url)).href;
    for (const k of await c.keys()) if (/\/app\.js\?v=/.test(k.url) && k.url !== jsUrl && k.url !== keep) await c.delete(k);
  }
  const mk = () => new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
  await c.put(dir, mk()); await c.put(dir + 'index.html', mk());
  st.ok = true;
  return res;
}
// «Aggiorna ora»: scarica la pagina nuova prima di ricaricare
self.addEventListener('message', e => {
  if (e.data !== 'refresh-app') return;
  const url = new URL(self.registration.scope);
  const st = {};
  e.waitUntil(refreshPage(url, false, st).then(() => e.ports[0] && e.ports[0].postMessage(st.ok ? 'ok' : 'err'), () => e.ports[0] && e.ports[0].postMessage('err')));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  // "Condividi" → Budget Flow (Android): il file viene parcheggiato e l'app lo legge all'apertura
  if (req.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share-target')) {
    // solo dal sistema (menu Condividi) o dall'app stessa: un sito estraneo non può infilare file nell'app
    if (req.headers.get('Sec-Fetch-Site') === 'cross-site') { e.respondWith(Response.redirect(new URL('./', location).href, 303)); return; }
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
    // il codice dell'app: ogni versione ha il suo indirizzo, quindi la copia salvata è sempre quella giusta
    if (/\/app\.js$/.test(url.pathname) && url.searchParams.has('v')) {
      e.respondWith(caches.open(APP).then(async c => {
        const hit = await c.match(req.url);
        if (hit) return hit;
        const res = await fetch(req.url, { cache: 'no-cache' });
        if (res.ok) e.waitUntil(c.put(req.url, res.clone()));
        return res;
      }));
      return;
    }
    // la pagina dell'app: subito dalla copia salvata, aggiornata in sottofondo
    if (req.mode === 'navigate' || /\/(index\.html)?$/.test(url.pathname)) {
      const hit = caches.match(appKey(url), { ignoreSearch: true }).then(r => r || caches.match('index.html'));
      const fresh = refreshPage(url);
      e.waitUntil(fresh.catch(() => {}));
      e.respondWith(hit.then(r => r || fresh));
      return;
    }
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
      // jsdelivr: si salva solo una risposta leggibile (controllata con l'integrità); i font possono essere opachi
      if (res.ok || (res.type === 'opaque' && url.hostname !== 'cdn.jsdelivr.net')) c.put(req, res.clone());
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
