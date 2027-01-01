// R6 · App installata, senza rete, aggiornamenti, telefono e accessibilità (solo dati inventati, nessuna rete esterna:
// l'app è servita da un server locale dev/tests/pwa_srv.js su 127.0.0.1, i siti esterni sono bloccati).
//  1) service worker: installazione, avvio senza rete, tutte le schede, spesa aggiunta offline che resta e si sincronizza al ritorno della rete
//  2) aggiornamento: pagina vecchia sempre col SUO codice (anche mentre si scarica la nuova), «Aggiorna ora», cache vecchie eliminate,
//     service worker nuovo che prende il posto del vecchio senza perdere niente
//  3) aggiornamento interrotto a metà (codice nuovo che non arriva): si resta interi sulla versione di prima, con un messaggio
//  4) due schede con versioni diverse: i dati della versione nuova non si perdono nella vecchia
//  5) motori esterni (jsDelivr) assenti: messaggio chiaro; manifest (icone, start_url, scope, share_target, scorciatoie)
//  6) tasto Indietro di Android: chiude la finestra aperta (prima dalla Home usciva dall'app), non lascia passi «morti»
//  7) telefono piccolo 360×640, testo grande, orizzontale, iPhone: niente fuori schermo, finestre scorrevoli fino all'ultimo pulsante
//  8) tocchi doppi veloci: una sola spesa / un solo obiettivo
//  9) accessibilità: finestre con nome, fuoco dentro la finestra e di ritorno, schermata del PIN col fuoco e le cifre lette
// Uso: node dev/tests/t_r6_pwa.js   (APP=/percorso/index.html per un'altra copia)
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path');
const {start,bump}=require('./pwa_srv');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),ROOT=path.dirname(APP);
let bad=0;const ok=(c,m,x='')=>{console.log((c?'OK   ':'FAIL ')+m+(x?'  '+x:''));if(!c)bad++};
const ready=(p,t=20000)=>p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden,null,{timeout:t});
const FIRST={tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,instSnooze:Date.now()+9e9};
async function ctx(b,dev='Pixel 7',extra={}){
  const c=await b.newContext({...(typeof dev==='string'?devices[dev]:dev),serviceWorkers:'allow',...extra});
  await c.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());   // nessuna rete esterna (font, jsDelivr, GitHub)
  await c.addInitScript(f=>{try{if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify(f))}catch{}},FIRST);   // about:blank non ha localStorage
  return c;
}
async function page(c,url){const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  if(url){await p.goto(url);await ready(p);await p.evaluate(()=>navigator.serviceWorker&&navigator.serviceWorker.ready);await p.waitForTimeout(500)}return p}
const cacheList=p=>p.evaluate(async()=>{const o={};for(const k of await caches.keys())o[k]=(await(await caches.open(k)).keys()).map(r=>r.url.replace(/^.*?\/app\//,''));return o});
const ver=p=>p.evaluate(()=>({code:typeof APP_VERSION!=='undefined'?APP_VERSION:'',page:(/v=([^"&]+)/.exec(document.querySelector('script[src^="app.js"]')?.getAttribute('src')||'')||[])[1]}));
const tostr=p=>p.evaluate(()=>[...document.querySelectorAll('#toast,.toast')].map(t=>t.textContent).join(' | '));

(async()=>{
const b=await chromium.launch();
// ================= 1) installazione e uso senza rete =================
{const S=await start(ROOT),c=await ctx(b),p=await page(c,S.url);
  const cs=await cacheList(p),app=Object.keys(cs).find(k=>/^bf-app/.test(k));
  ok(await p.evaluate(()=>!!navigator.serviceWorker.controller)&&app&&['','index.html','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'].every(f=>cs[app].includes(f))&&cs[app].some(f=>/^app\.js\?v=/.test(f)),
    '1a) service worker attivo subito (clients.claim) e copia salvata completa: pagina, codice, manifest, icone',JSON.stringify(cs[app]));
  S.down=true;await c.setOffline(true);
  const t0=Date.now();await p.reload();let up=true;await ready(p,10000).catch(()=>up=false);
  ok(up,`1b) senza rete l'app si apre dalla copia salvata (${Date.now()-t0} ms)`);
  const tabs=await p.evaluate(()=>{const bad=[];for(const t of['dash','mov','cal','dom','graf','anno','budget','dati']){try{show(t);render();if(!document.querySelector('#'+t+'.tab.active'))bad.push(t)}catch(e){bad.push(t+': '+e.message)}}show('dash');return bad});
  ok(!tabs.length&&!p.errs.length,'1c) senza rete tutte le schede si aprono, nessun errore',tabs.join(',')+p.errs.join(','));
  // scorciatoie dell'icona e indirizzi con «?…» senza rete
  for(const q of['?view=oggi','?do=add']){await p.goto(S.url+q);let ok2=true;await ready(p,10000).catch(()=>ok2=false);ok(ok2,`1d) senza rete si apre anche la scorciatoia ${q}`)}
  await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());if(addIsOpen())closeAdd(true);show('dash')});
  await p.evaluate(()=>{state.expenses=[];state.incomes=[];idxValid=false;save()});
  await p.evaluate(()=>openAdd());await p.waitForTimeout(400);await p.fill('#aAmount','12,34');await p.click('#btnAdd');await p.waitForTimeout(400);
  await p.evaluate(()=>flushSave());
  await p.reload();await ready(p,10000);
  ok(await p.evaluate(()=>state.expenses.filter(e=>e.amount===12.34).length)===1,'1e) spesa aggiunta senza rete: c\'è ancora dopo aver riaperto l\'app senza rete');
  // ritorno della rete: parte la sincronizzazione (GitHub finto: si guarda solo che venga chiamata)
  await p.evaluate(()=>{window.__sync=0;syncNow=()=>{window.__sync++}});
  S.down=false;await c.setOffline(false);await p.waitForTimeout(300);
  ok(await p.evaluate(()=>window.__sync)>=1,'1f) al ritorno della rete la sincronizzazione riparte da sola (evento «online»)');
  await c.close();S.server.close()}

// ================= 2) aggiornamento =================
{let mixed=0,runs=4;
  for(let i=0;i<runs;i++){const S=await start(ROOT),c=await ctx(b),p=await page(c,S.url);const v0=(await ver(p)).code;
    bump(S,'2099.1.'+(i+1));                       // sul server c'è la versione nuova (come su GitHub Pages: ?v= non cambia il file servito)
    await p.reload();await ready(p);const v=await ver(p);if(v.code!==v.page)mixed++;
    if(i===0){await p.waitForTimeout(3600);       // il controllo di version.json parte 3 s dopo l'avvio
      const shown=await p.evaluate(()=>!$('updBanner').hidden&&/Nuova versione 2099\.1\.1/.test($('updText').textContent));
      ok(shown,'2b) compare «Nuova versione disponibile» con le novità',shown?'':'(la pagina vecchia ha già il codice nuovo: vedi 2a)');
      if(shown){const nav=p.waitForEvent('load',{timeout:15000});await p.click('#updNow');await nav}else await p.reload();await ready(p);
      const v2=await ver(p);ok(v2.code==='2099.1.1'&&v2.page==='2099.1.1'&&await p.evaluate(()=>$('updBanner').hidden),'2c) «Aggiorna ora» → app nuova (pagina e codice), avviso sparito',JSON.stringify(v2));
      // service worker nuovo (sw.js cambiato): prende il posto del vecchio e cancella le cache vecchie, l'app continua a funzionare
      await p.evaluate(async()=>{await (await caches.open('bf-app-v1')).put('/vecchio',new Response('x'));await (await caches.open('bf-cdn-v1')).put('/vecchio',new Response('x'))});
      S.over['/sw.js']=fs.readFileSync(path.join(ROOT,'sw.js'),'utf8')+'\n// nuova versione del service worker (prova)\n';
      await p.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()});
      for(let t=0;t<40;t++){const k=await p.evaluate(()=>caches.keys());if(!k.includes('bf-app-v1')&&!k.includes('bf-cdn-v1'))break;await p.waitForTimeout(250)}
      const ks=Object.keys(await cacheList(p));
      ok(!ks.includes('bf-app-v1')&&!ks.includes('bf-cdn-v1'),'2d) service worker nuovo attivo: cache vecchie eliminate',ks.join(','));
      const cs=(await cacheList(p))[ks.find(k=>/^bf-app/.test(k))]||[];
      ok(cs.filter(f=>/^app\.js\?v=/.test(f)).length<=2&&cs.includes('app.js?v=2099.1.1'),'2e) in cache al massimo il codice della versione attuale e di quella prima',cs.filter(f=>/app\.js/.test(f)).join(','));
      S.down=true;await c.setOffline(true);await p.reload();let up=true;await ready(p,10000).catch(()=>up=false);
      ok(up&&(await ver(p)).code==='2099.1.1','2f) dopo l\'aggiornamento senza rete si apre la versione nuova');}
    await c.close();S.server.close()}
  ok(!mixed,`2a) pagina vecchia dalla copia salvata mentre si scarica la nuova: codice sempre della stessa versione della pagina (${runs-mixed}/${runs})`);}

// ================= 3) aggiornamento interrotto =================
{const S=await start(ROOT),c=await ctx(b),p=await page(c,S.url);const v0=(await ver(p)).code;
  await p.evaluate(()=>{state.expenses=[{id:'k1',date:'2026-12-01',amount:5,category:'Extra',note:'prova',u:now()}];idxValid=false;save()});
  bump(S,'2099.2.1');S.fail.add('/app.js');          // la pagina nuova arriva, il codice nuovo no (rete caduta a metà)
  await p.evaluate(()=>checkUpdate());await p.waitForTimeout(300);
  let reloaded=false;p.once('load',()=>reloaded=true);
  await p.evaluate(()=>applyUpdate());await p.waitForTimeout(800);
  const t=await tostr(p);
  ok(!reloaded&&/non completato/i.test(t),'3a) «Aggiorna ora» con il codice nuovo che non arriva: resta aperta la versione di prima con un messaggio chiaro',t.slice(0,140));
  await p.reload();await ready(p);const v=await ver(p);
  ok(v.code===v0&&v.page===v0&&await p.evaluate(()=>state.expenses.some(e=>e.id==='k1')),'3b) riaprendo: versione di prima intera (pagina = codice), dati presenti',JSON.stringify(v));
  S.fail.delete('/app.js');await p.reload();await ready(p);await p.reload();await ready(p);
  ok((await ver(p)).code==='2099.2.1'&&(await ver(p)).page==='2099.2.1','3c) tornata la rete: alla riapertura c\'è la versione nuova completa');
  await c.close();S.server.close()}

// ================= 4) due schede con versioni diverse =================
{const S=await start(ROOT),c=await ctx(b),A=await page(c,S.url);
  bump(S,'2099.3.1');const B=await page(c);await B.goto(S.url);await ready(B);await B.reload();await ready(B);
  const va=await ver(A),vb=await ver(B);
  await B.evaluate(()=>{state.expenses.push({id:'fut1',date:'2026-12-02',amount:9,category:'Extra',note:'nuova',u:now(),campoFuturo:{x:1}});state.sezioneFutura={y:2};idxValid=false;save();return flushSave()});
  await A.waitForTimeout(800);
  await A.evaluate(()=>{state.expenses.push({id:'old1',date:'2026-12-03',amount:4,category:'Extra',note:'vecchia',u:now()});idxValid=false;save();return flushSave()});
  await B.waitForTimeout(800);
  const r=await B.evaluate(async()=>{const o=await idb.kv.get('state');const f=o.expenses.find(e=>e.id==='fut1');return{f:!!f&&!!f.campoFuturo,sez:!!o.sezioneFutura,old:o.expenses.some(e=>e.id==='old1'),mem:state.expenses.some(e=>e.id==='old1')}});
  ok(va.code!==vb.code&&r.f&&r.sez&&r.old&&r.mem,`4) scheda vecchia (${va.code}) e nuova (${vb.code}) aperte insieme: la vecchia salva senza cancellare campi e sezioni della nuova, la nuova vede la spesa della vecchia`,JSON.stringify(r));
  await c.close();S.server.close()}

// ================= 5) motori esterni assenti e manifest =================
{const S=await start(ROOT),c=await ctx(b),p=await page(c,S.url);
  const m=await p.evaluate(async()=>{try{await loadScript(QR_URL);return'caricato?'}catch(e){return e.message}});
  ok(/online/i.test(m),'5a) generatore del QR (jsDelivr) non raggiungibile: messaggio chiaro, app ferma su nulla',m);
  const ms=await p.evaluate(async()=>{try{await loadTess?.();return'ok'}catch(e){return e.message||String(e)}}).catch(()=>'');
  const mf=JSON.parse(fs.readFileSync(path.join(ROOT,'manifest.webmanifest'),'utf8'));
  const png=f=>{const d=fs.readFileSync(path.join(ROOT,f));return d.readUInt32BE(16)+'x'+d.readUInt32BE(20)};
  ok(mf.start_url==='./'&&mf.scope==='./'&&mf.display==='standalone'&&mf.lang==='it','5b) manifest: start_url e scope «./» (funziona in qualsiasi cartella di GitHub Pages), schermo intero');
  ok(mf.icons.every(i=>fs.existsSync(path.join(ROOT,i.src))&&png(i.src)===i.sizes)&&mf.icons.some(i=>i.purpose==='maskable')&&mf.icons.some(i=>i.sizes==='192x192')&&mf.icons.some(i=>i.sizes==='512x512'),'5c) manifest: icone presenti con le misure dichiarate (192, 512, maskable)',mf.icons.map(i=>i.src+' '+png(i.src)).join(', '));
  ok((mf.shortcuts||[]).every(s=>/^\.\/\?/.test(s.url))&&mf.share_target&&mf.share_target.action==='./share-target'&&mf.share_target.method==='POST'&&/function|share-target/.test(fs.readFileSync(path.join(ROOT,'sw.js'),'utf8')),'5d) manifest: scorciatoie dentro lo scope, «Condividi» (share_target) gestito dal service worker');
  // «Condividi» da un sito estraneo: rifiutato; dall'app: file parcheggiato e app aperta con ?do=share
  const sh=await p.evaluate(async()=>{const fd=new FormData();fd.append('file',new File(['data;importo\n01/12/2026;3,50'],'prova.csv',{type:'text/csv'}));
    const r=await fetch('share-target',{method:'POST',body:fd,redirect:'manual'});const k=await(await caches.open('bf-share')).keys();return{st:r.type,n:k.length}});
  ok(sh.n>=1,'5e) file condiviso con l\'app: parcheggiato dal service worker per l\'apertura',JSON.stringify(sh));
  await c.close();S.server.close()}

// ================= 6) tasto Indietro =================
{const c=await ctx(b),p=await page(c);await p.goto('about:blank');await p.goto('file://'+APP);await ready(p);await p.waitForTimeout(900);
  await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});await p.waitForTimeout(100);
  const st=()=>p.evaluate(()=>({h:location.hash,dlg:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),tab:curTab,sheet:addIsOpen()})).catch(()=>({uscito:p.url()}));
  const back=async()=>{await p.goBack({timeout:3000}).catch(()=>{});await p.waitForTimeout(250)};
  await p.evaluate(()=>openEdit(state.expenses[0].id));await p.fill('#eNote','sto scrivendo');await back();let s=await st();
  ok(!s.uscito&&!s.dlg.length&&s.tab==='dash','6a) Home + finestra «Modifica spesa» aperta + Indietro → si chiude la finestra, l\'app resta aperta (prima: usciva dall\'app)',JSON.stringify(s));
  await back();s=await st();ok(!!s.uscito,'6b) Indietro di nuovo dalla Home → esce dall\'app come prima (nessun passo in più)',JSON.stringify(s));
  if(s.uscito){await p.goForward();await ready(p);await p.waitForTimeout(300)}
  await p.evaluate(()=>{show('mov');openEdit(state.expenses[0].id)});await back();s=await st();
  ok(!s.dlg.length&&s.tab==='mov','6c) Movimenti + finestra + Indietro → si chiude la finestra e si resta in Movimenti (prima: tornava alla Home con la finestra ancora aperta)',JSON.stringify(s));
  await p.evaluate(()=>openEdit(state.expenses[0].id));await p.click('#btnCancel').catch(()=>p.evaluate(()=>closeModal()));await p.waitForTimeout(150);await back();s=await st();
  ok(s.tab==='dash'&&!s.dlg.length,'6d) finestra chiusa col suo pulsante, poi Indietro → Home (nessun tocco «a vuoto»)',JSON.stringify(s));
  await p.evaluate(()=>{show('budget');$('btnNewGoal').click()});await p.waitForTimeout(150);
  await p.evaluate(()=>{$('goalDlg').close();$('accDlg').showModal()});await p.waitForTimeout(150);await back();s=await st();
  ok(!s.dlg.length&&s.tab==='budget','6e) una finestra che ne apre subito un\'altra: Indietro chiude quella aperta e resta nella scheda',JSON.stringify(s));
  await back();s=await st();ok(s.tab==='dash','6f) …e Indietro dopo porta alla Home (nessun passo morto)',JSON.stringify(s));
  await p.evaluate(()=>{show('dati');$('styleDlg').showModal();$('bkDlg').showModal()});await back();s=await st();
  ok(s.dlg.join()==='styleDlg','6g) due finestre una sopra l\'altra: Indietro chiude solo quella sopra',JSON.stringify(s));
  await back();s=await st();ok(!s.dlg.length&&s.tab==='dati','6h) …poi l\'altra, e si resta nella scheda',JSON.stringify(s));
  await p.evaluate(()=>{show('dash');openAdd()});await p.waitForTimeout(400);await p.fill('#aAmount','9');
  await back();s=await st();ok(!s.sheet&&s.tab==='dash'&&await p.inputValue('#aAmount')==='9','6i) pannello «+» + Indietro → si chiude (come prima), l\'importo scritto resta',JSON.stringify(s));
  await p.evaluate(()=>{window.__td=0;$('tourDlg').addEventListener('cancel',()=>window.__td++,{once:true});$('tourDlg').showModal()});await back();
  ok(await p.evaluate(()=>!$('tourDlg').open&&window.__td===1),'6j) Indietro si comporta come Esc (la finestra riceve «cancel»: la guida si segna come vista)');
  await p.evaluate(()=>{$('styleDlg').addEventListener('cancel',ev=>ev.preventDefault(),{once:true});$('styleDlg').showModal()});await back();s=await st();
  ok(s.dlg.join()==='styleDlg','6k) una finestra che rifiuta Esc resta aperta anche con Indietro',JSON.stringify(s));
  await p.evaluate(()=>$('styleDlg').close());await p.waitForTimeout(100);
  ok(!p.errs.length,'6l) nessun errore',p.errs.join(' | '));
  await c.close()}

// ================= 7) telefoni, orientamento, testo grande =================
{const DEV=[['360×640',{...devices['Galaxy S9+'],viewport:{width:360,height:640},screen:{width:360,height:640}},'1'],['360×640 testo molto grande',{...devices['Galaxy S9+'],viewport:{width:360,height:640},screen:{width:360,height:640}},'1.3'],
    ['Pixel 7 orizzontale',devices['Pixel 7 landscape'],'1'],['iPhone 13',devices['iPhone 13'],'1'],['iPhone 13 scuro',devices['iPhone 13'],'1.3',true]];
  for(const[nm,dev,scale,dark]of DEV){const c=await b.newContext({...dev,reducedMotion:'reduce',colorScheme:dark?'dark':'light'});
    await c.addInitScript(f=>localStorage.setItem('budget_flow_local_v1',JSON.stringify(f)),{...FIRST,scale});
    const p=await page(c);await p.goto('file://'+APP);await ready(p);await p.waitForTimeout(900);
    const r=await p.evaluate(()=>{const out={wide:[],dlg:[]};document.querySelectorAll('dialog[open]').forEach(d=>d.close());
      for(const t of['dash','mov','cal','dom','graf','anno','budget','dati']){show(t);render();if(document.documentElement.scrollWidth>innerWidth+1)out.wide.push(t)}
      for(const d of document.querySelectorAll('dialog')){if(d.id==='tourDlg')continue;try{d.showModal()}catch{continue}
        const bt=[...d.querySelectorAll('button')].filter(x=>x.offsetParent);const last=bt[bt.length-1];
        if(last){last.scrollIntoView({block:'nearest'});const q=last.getBoundingClientRect();if(q.bottom>innerHeight+1||q.top<-1||q.right>innerWidth+1||q.left<-1)out.dlg.push(d.id)}
        d.close()}
      return out});
    ok(!r.wide.length&&!r.dlg.length&&!p.errs.length,`7) ${nm}: nessuna scheda più larga dello schermo, ogni finestra scorre fino all'ultimo pulsante`,JSON.stringify(r));
    await c.close()}}

// ================= 8) tocchi doppi =================
{const c=await ctx(b),p=await page(c);await p.goto('file://'+APP);await ready(p);await p.waitForTimeout(900);
  await p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());state.expenses=[{id:'z1',date:'2026-11-01',amount:1,category:'Extra',note:'',u:now()}];state.goals=[];idxValid=false;save();show('dash')});
  const n=()=>p.evaluate(()=>({e:state.expenses.length,g:state.goals.length}));
  await p.evaluate(()=>openAdd());await p.waitForTimeout(400);await p.fill('#aAmount','7');let a=await n();await p.dblclick('#btnAdd');await p.waitForTimeout(500);
  const d1=(await n()).e-a.e;
  await p.evaluate(()=>openAdd());await p.waitForTimeout(400);await p.fill('#aAmount','8');a=await n();await p.press('#aAmount','Enter');await p.press('#aAmount','Enter');await p.waitForTimeout(500);
  const d2=(await n()).e-a.e;
  await p.evaluate(()=>{if(addIsOpen())closeAdd(true);show('budget');$('btnNewGoal').click()});await p.waitForTimeout(200);await p.fill('#gName','Bici');await p.fill('#gTarget','300');a=await n();await p.dblclick('#goalSave');await p.waitForTimeout(300);
  const d3=(await n()).g-a.g;
  ok(d1===1&&d2===1&&d3===1,'8) doppio tocco su «Aggiungi», Invio due volte, doppio tocco su «Salva» dell\'obiettivo: una sola voce',JSON.stringify({d1,d2,d3}));
  await c.close()}

// ================= 9) accessibilità =================
{const c=await ctx(b,'Pixel 7',{reducedMotion:'reduce'}),p=await page(c);await p.goto('file://'+APP);await ready(p);await p.waitForTimeout(900);
  await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  const nm=await p.evaluate(()=>[...document.querySelectorAll('dialog')].filter(d=>{const l=d.getAttribute('aria-labelledby');return!(d.getAttribute('aria-label')||l&&document.getElementById(l)&&d.contains(document.getElementById(l)))}).map(d=>d.id));   // il titolo di alcune finestre si scrive all'apertura
  ok(!nm.length,'9a) ogni finestra ha un nome per il lettore di schermo',nm.join(','));
  const f=await p.evaluate(()=>{const out=[];for(const id of['pairDlg','bkDlg','bkInDlg','renewDlg','tokDlg','linkDlg','mpDlg']){const d=$(id);d.showModal();if(!d.contains(document.activeElement))out.push(id);d.close()}return out});
  ok(!f.length,'9b) aprendo le finestre nuove (codice, backup protetto, Cambia token, Rinnova, QR, selettore del mese) il fuoco è dentro',f.join(','));
  await p.evaluate(()=>show('dash'));await p.click('#mpHome');await p.waitForTimeout(200);
  const mp=await p.evaluate(()=>({open:$('mpDlg').open,lab:document.activeElement.getAttribute('aria-label')||''}));await p.keyboard.press('Escape');await p.waitForTimeout(100);
  ok(mp.open&&mp.lab.includes(String(new Date().getFullYear()))&&await p.evaluate(()=>document.activeElement.id==='mpHome'),'9c) selettore del mese: fuoco sul mese mostrato (con nome per esteso), Esc riporta il fuoco sul pulsante del mese',mp.lab.slice(0,60));
  await p.evaluate(()=>{$('fab').focus();openLock('set1')});await p.waitForTimeout(100);
  const lk=await p.evaluate(()=>({inLock:$('lockScr').contains(document.activeElement)}));
  await p.keyboard.press('1');await p.keyboard.press('2');
  const sr=await p.evaluate(()=>{const s=$('lockSr');return s?{t:s.textContent,live:s.getAttribute('aria-live')}:null});
  ok(lk.inLock,'9d) schermata del PIN: il fuoco entra nella schermata (prima restava su un pulsante dietro, bloccato)');
  ok(sr&&/2 cifre/.test(sr.t)&&sr.live,'9e) schermata del PIN: il lettore di schermo sente quante cifre hai scritto (i pallini sono solo grafici)',JSON.stringify(sr));
  await p.evaluate(()=>closeLock());
  await c.close()}

await b.close();
console.log(bad?`\nFALLITI: ${bad}`:'\nTUTTO OK');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
