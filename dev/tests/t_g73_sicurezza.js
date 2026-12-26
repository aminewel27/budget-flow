// Giudice 73 · verifica di sicurezza «da attaccante» dopo l'unione S1 + S2 + S3 (solo dati, token e passphrase INVENTATI;
// GitHub simulato con Playwright route, nessuna chiamata di rete reale).
//  1) QR «Collega il telefono»: foto dello schermo nei vari momenti (decodificate davvero con jsQR se disponibile), link copiato,
//     tentativi a caso sul codice, QR + codice senza passphrase, token dopo «Cambia token» + revoca
//  2) PIN attivo + link di collegamento: il pacchetto esce subito dall'indirizzo, la finestra aspetta lo sblocco, poi il collegamento funziona
//  3) telefono sbloccato ma app bloccata: pagina, campi, finestre, indirizzi (e cosa resta leggibile nello storage: solo segnalato)
//  4) backup protetto: nessun dato in chiaro, password sbagliata, file manomesso, versione futura, file malevolo, backup vecchio in chiaro
//  5) Gist alterato: token.enc rovinato o cifrato con un'altra chiave, budget.enc manomesso, versione vecchia rimessa (rollback)
//  6) compatibilità: dati + PIN della versione vecchia (panel72/old o OLD=...) → nuova; app vuota senza errori
//  7) motori esterni VERI con la CSP (tesseract.js 6.0.1 + core 6.0.0 + dati ita, pdfjs-dist 4.10.38, qrcode-generator 1.4.4):
//     servono i file di `npm pack` in NPM_ENGINES (cartella con le sottocartelle <pacchetto>-<versione>/package). Se mancano: saltato con avviso.
// Uso: node dev/tests/t_g73_sicurezza.js   [NPM_ENGINES=/cartella] [OLD=/copia/vecchia]
const {chromium,devices}=require('playwright');
const fs=require('fs'),path=require('path'),os=require('os'),crypto=require('crypto');
const ROOT=path.resolve(__dirname,'../..');
const OLD=process.env.OLD||path.resolve(ROOT,'../old');
const NPM=process.env.NPM_ENGINES||path.resolve(ROOT,'../../npmdl');
const ORIGIN='https://bf.test';
let bad=0,warn=[];const ok=(c,n,x='')=>{console.log((c?'OK   ':'FAIL ')+n+(x?'  '+String(x).replace(/\s+/g,' ').slice(0,300):''));if(!c)bad++};
const note=t=>{console.log('NOTA '+t);warn.push(t)};
const T1='ghp_FINTOgiudiceUno0000000000000000000001',T2='ghp_FINTOgiudiceDue0000000000000000000002';
const PASS='girasole-tavolo-vento-31',SECRET='Spesa segreta GIUDICE73',AMT=73.19,AMT_TXT='73,19';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'g73-'));

// ---------- motori dal pacchetto npm (facoltativi) ----------
const ENG=[[/^\/npm\/tesseract\.js@v?6\.0\.1\/dist\/(.+)$/,'tesseract.js-6.0.1/package/dist/'],[/^\/npm\/tesseract\.js-core@v?6\.0\.0\/(.+)$/,'tesseract.js-core-6.0.0/package/'],
  [/^\/npm\/@tesseract\.js-data\/ita\/(4\.0\.0(?:_best_int)?\/.+)$/,'tesseract.js-data-ita-1.0.0/package/'],[/^\/npm\/pdfjs-dist@4\.10\.38\/build\/(.+)$/,'pdfjs-dist-4.10.38/package/build/'],
  [/^\/npm\/qrcode-generator@1\.4\.4\/(.+)$/,'qrcode-generator-1.4.4/package/']];
const NEED=['tesseract.js-6.0.1/package/dist/tesseract.esm.min.js','tesseract.js-6.0.1/package/dist/worker.min.js','tesseract.js-core-6.0.0/package/tesseract-core-simd-lstm.wasm.js',
  'tesseract.js-data-ita-1.0.0/package/4.0.0_best_int/ita.traineddata.gz','pdfjs-dist-4.10.38/package/build/pdf.min.mjs','pdfjs-dist-4.10.38/package/build/pdf.worker.min.mjs','qrcode-generator-1.4.4/package/qrcode.js'];
const haveEng=NEED.every(f=>fs.existsSync(path.join(NPM,f)));
let jsQR=null,PNG=null;try{jsQR=require(path.join(NPM,'jsqr-1.4.0/package/dist/jsQR.js'));PNG=require(path.join(NPM,'pngjs-7.0.0/package')).PNG}catch{}
const CT={'.js':'application/javascript','.mjs':'application/javascript','.wasm':'application/wasm','.gz':'application/octet-stream'};
// senza i file npm: generatore QR finto (solo per far andare avanti i passi) e motori assenti
const QR_STUB=()=>{if(window.__realQr)return;window.qrcode=()=>({addData(d){window.__qrd=d},make(){},createSvgTag(){return '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200"/></svg>'}})};

// ---------- GitHub simulato ----------
const GH={valid:new Set([T1,T2]),gists:new Map(),seq:0,log:[]};
const ghJson=(route,status,body)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:body===undefined?'':JSON.stringify(body)});
async function ghRoute(route,dev){
  const req=route.request(),u=new URL(req.url()),m=req.method(),auth=(req.headers().authorization||'').replace(/^Bearer /,'');
  GH.log.push({dev,m,p:u.pathname,auth});
  if(m==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
  if(auth&&!GH.valid.has(auth))return ghJson(route,401,{message:'Bad credentials'});
  const view=g=>({id:g.id,description:g.description,public:false,files:Object.fromEntries(Object.entries(g.files).map(([k,v])=>[k,{filename:k,content:v,truncated:false}]))});
  if(u.pathname==='/user'){if(!auth)return ghJson(route,401,{});return ghJson(route,200,{login:'utente-finto'})}
  if(u.pathname==='/gists'&&m==='GET'){if(!auth)return ghJson(route,401,{});return ghJson(route,200,[...GH.gists.values()].map(g=>({id:g.id,description:g.description})))}
  if(u.pathname==='/gists'&&m==='POST'){if(!auth)return ghJson(route,401,{});const b=JSON.parse(req.postData());const id='g'+(++GH.seq).toString(16).padStart(8,'0');
    const g={id,description:b.description,files:{}};for(const[k,v]of Object.entries(b.files||{}))g.files[k]=v.content;GH.gists.set(id,g);return ghJson(route,201,view(g))}
  const mm=u.pathname.match(/^\/gists\/(\w+)$/);
  if(mm){const g=GH.gists.get(mm[1]);if(!g)return ghJson(route,404,{message:'Not Found'});
    if(m==='GET')return ghJson(route,200,view(g));
    if(!auth)return ghJson(route,401,{});
    if(m==='PATCH'){const b=JSON.parse(req.postData());for(const[k,v]of Object.entries(b.files||{})){if(v===null)delete g.files[k];else g.files[k]=v.content}return ghJson(route,200,view(g))}
    if(m==='DELETE'){GH.gists.delete(g.id);return route.fulfill({status:204,headers:{'access-control-allow-origin':'*'}})}}
  return ghJson(route,404,{message:'Not Found'});
}
const dialogs=[];
async function device(b,dir,{phone=false,name,storageState,engines=haveEng}={}){
  const c=await b.newContext({...(phone?devices['Pixel 7']:{viewport:{width:1280,height:860}}),serviceWorkers:'block',acceptDownloads:true,...(storageState?{storageState}:{})});
  c.cdn=[];
  await c.route('**/*',async route=>{const u=new URL(route.request().url());
    if(u.origin===ORIGIN){const f=path.join(dir,decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
      if(fs.existsSync(f)&&fs.statSync(f).isFile())return route.fulfill({status:200,body:fs.readFileSync(f),contentType:{'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'}[path.extname(f)]||'application/octet-stream'});
      return route.fulfill({status:404,body:''})}
    if(u.host==='api.github.com')return ghRoute(route,name);
    if(u.host==='cdn.jsdelivr.net'&&engines){for(const[re,d]of ENG){const m=u.pathname.match(re);if(m){const f=path.join(NPM,d,m[1]);if(fs.existsSync(f)){c.cdn.push(u.pathname);
      return route.fulfill({status:200,body:fs.readFileSync(f),headers:{'access-control-allow-origin':'*','content-type':CT[path.extname(f)]||'application/octet-stream'}})}}}
      c.cdn.push('ASSENTE '+u.pathname);return route.fulfill({status:404,headers:{'access-control-allow-origin':'*'},body:''})}
    if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return route.fulfill({status:200,contentType:u.pathname.startsWith('/css')?'text/css':'font/woff2',headers:{'access-control-allow-origin':'*'},body:''});
    return route.abort()});
  if(engines)await c.addInitScript(()=>{window.__realQr=1});
  await c.addInitScript(QR_STUB);
  await c.addInitScript(()=>{window.__csp=[];window.__x=n=>(window.__xss=window.__xss||[]).push(n);
    document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.effectiveDirective+' '+(e.blockedURI||'')));
    if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,syncSnooze:Date.now()+9e9}))});
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  p.on('dialog',d=>{dialogs.push({dev:name,type:d.type(),msg:d.message()});d.accept()});
  return p;
}
const ready=p=>p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden,null,{timeout:30000});
async function go(p,hash=''){await p.goto(ORIGIN+'/index.html'+hash);await ready(p);await p.waitForTimeout(300)}
const lockReady=p=>p.waitForFunction(()=>typeof LK!=='undefined'&&LK.locked&&!document.getElementById('lockScr').hidden,null,{timeout:20000});
const waitSync=p=>p.waitForFunction(()=>sync&&!syncSt.busy,null,{timeout:30000});
const typePin=async(p,pin)=>{for(const d of pin)await p.locator(`#lockPad button[data-k="${d}"]`).click()};
const setPin=(p,pin)=>p.evaluate(async pin=>{const salt=b64e(crypto.getRandomValues(new Uint8Array(16)));local.lock={hash:await pinHash(pin,salt),salt,len:pin.length,fails:0,until:0,timeout:1};saveLocal();renderSecurity()},pin);
// tutto ciò che sta nella pagina fuori dalla schermata del PIN (testo, HTML, valori dei campi)
const pageDump=p=>p.evaluate(()=>{let h='',v=[];for(const el of document.body.children){if(el.id==='lockScr'||el.tagName==='SCRIPT'||el.tagName==='STYLE')continue;h+=el.outerHTML+' '+el.textContent;
  for(const i of el.querySelectorAll?.('input,textarea')||[])if(i.value)v.push(i.value)}return{h,v:v.join(' | '),url:location.href,dlg:[...document.querySelectorAll('dialog[open]')].map(d=>d.id)}});
const csp=p=>p.evaluate(()=>window.__csp.slice());
function decodeShot(buf){if(!jsQR)return null;const png=PNG.sync.read(buf);const r=jsQR(new Uint8ClampedArray(png.data),png.width,png.height);return r?r.data:''}
const b64u=s=>Buffer.from(s).toString('base64').replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
const leaks=(txt,secrets)=>secrets.filter(Boolean).flatMap(s=>[s,Buffer.from(s).toString('base64').replace(/=+$/,''),b64u(s),encodeURIComponent(s)]).filter(x=>txt.includes(x));

(async()=>{
const b=await chromium.launch();
try{
if(!haveEng)note(`motori npm non trovati in ${NPM}: punti con OCR/PDF/QR veri SALTATI (scarica con «npm pack» tesseract.js@6.0.1 tesseract.js-core@6.0.0 @tesseract.js-data/ita@1.0.0 pdfjs-dist@4.10.38 qrcode-generator@1.4.4 ed estrai ogni .tgz in <nome>-<versione>/)`);
if(!jsQR)note('jsQR/pngjs non trovati: le foto del QR non vengono decodificate (si usa il contenuto del QR letto dalla pagina)');

// ===== 1) QR «Collega il telefono» visto da un attaccante =====
const A=await device(b,ROOT,{name:'A'});await go(A);
await A.evaluate(([s,a])=>{state.expenses.push({id:'g73s',date:'2026-12-12',amount:a,category:'Altro',note:s,u:now()});save();show('dati')},[SECRET,AMT]);
await A.fill('#syncToken',T1);await A.fill('#syncPass',PASS);await A.click('#btnConnect');await waitSync(A);
ok(await A.evaluate(()=>!!sync&&!syncSt.error),'1) dispositivo A collegato (GitHub simulato)');
const gid=await A.evaluate(()=>({g:sync.gistId,p:sync.pdfGistId}));
await A.evaluate(()=>$('syncCard').scrollIntoView());await A.click('#btnLinkDev');
await A.waitForFunction(()=>$('linkQr').querySelector('svg')||/Impossibile/.test($('linkQr').textContent),null,{timeout:20000});
const LINK=await A.evaluate(()=>pairCur.link);
// foto 1: QR sfocato (come lo vede chi guarda di sfuggita)
const shot1=await A.screenshot();const d1=decodeShot(shot1);
// foto 2: QR tenuto premuto
const qb=await (await A.$('#linkQrBox')).boundingBox();await A.mouse.move(qb.x+qb.width/2,qb.y+qb.height/2);await A.mouse.down();await A.waitForTimeout(250);
const shot2=await A.screenshot();const d2=decodeShot(shot2);await A.mouse.up();
fs.writeFileSync(path.join(tmp,'foto2.png'),shot2);
if(jsQR){ok(!d1,'1) foto del QR sfocato: nessun QR leggibile',String(d1).slice(0,40));
  ok(d2===LINK,'1) foto del QR tenuto premuto: si legge il link (decodificato davvero dalla foto)',String(d2).slice(0,50))}
const qrTxt=d2||LINK;
const s1=await pageDump(A);
ok(!leaks(qrTxt,[T1,PASS,gid.g,gid.p,'utente-finto']).length,'1) il contenuto del QR non ha token, passphrase, Gist né account (nemmeno in base64)',qrTxt.slice(0,60));
await A.click('#linkNext');await A.waitForTimeout(150);
const shot3=await A.screenshot();const d3=decodeShot(shot3);const CODE=await A.evaluate(()=>$('linkCode').textContent);
if(jsQR)ok(!d3,'1) foto della schermata del codice: nessun QR');
ok(!s1.h.includes(CODE)&&!s1.h.includes(CODE.replace(/-/g,''))&&!leaks(s1.h,[T1,PASS]).length,'1) mentre c\'è il QR, il codice di collegamento non è sullo schermo né nella pagina');
ok(/^[2-9A-HJ-NP-Z]{4}(-[2-9A-HJ-NP-Z]{4}){2}$/.test(CODE)&&!qrTxt.includes(CODE.replace(/-/g,'')),'1) codice di 12 caratteri, mai dentro il QR',CODE);
await A.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:ORIGIN});
await A.click('#linkCopy');await A.waitForTimeout(150);const clip=await A.evaluate(()=>navigator.clipboard.readText().catch(()=>''));
ok(clip===LINK&&!leaks(clip,[T1,PASS,CODE.replace(/-/g,'')]).length,'1) link copiato = stesso pacchetto cifrato, senza codice né token');
await A.click('#linkClose');
// attaccante con la sola foto del QR (o il link copiato): telefono B
GH.log.length=0;
const B=await device(b,ROOT,{phone:true,name:'B-attaccante'});await go(B,'#/c/'+qrTxt.split('#/c/')[1]);
{const s=await pageDump(B);
  ok(s.dlg.includes('pairDlg')&&!s.url.includes(qrTxt.split('#/c/')[1])&&!s.h.includes(SECRET)&&!GH.log.some(l=>l.dev==='B-attaccante'),'1) solo QR: chiede codice e passphrase, il pacchetto esce dall\'indirizzo, nessuna spesa, nessuna richiesta a GitHub',JSON.stringify({dlg:s.dlg,url:s.url.slice(-30)}))}
// 30 codici a caso (come farebbe un programma): tutti rifiutati
{const r=await B.evaluate(async([blob])=>{let hit=0;const t=performance.now();for(let i=0;i<30;i++){try{await openPair(blob,pairCode());hit++}catch{}}return{hit,ms:(performance.now()-t)/30}},[qrTxt.split('#/c/')[1]]);
  ok(r.hit===0,'1) 30 codici a caso sul pacchetto del QR: nessuno lo apre',`${Math.round(r.ms)} ms a tentativo nel browser`);
  const t=Date.now();crypto.pbkdf2Sync('X',crypto.randomBytes(16),600000,32,'sha256');const ms=Date.now()-t;
  note(`costo di un tentativo (PBKDF2 600.000) in Node su questo computer: ${ms} ms → 32^12 codici ≈ ${(Math.pow(32,12)/2*ms/1000/3.15e7).toExponential(1)} anni-CPU in media`)}
// attaccante con QR + codice (foto in due momenti) ma senza passphrase
await B.fill('#pairCode',CODE);await B.fill('#pairPass','tentativo-sbagliato-1');await B.click('#pairGo');
await B.waitForFunction(()=>!$('pairGo').disabled&&/Passphrase|non riuscito|annullato/i.test($('pairMsg').textContent),null,{timeout:20000}).catch(()=>{});
{const s=await pageDump(B);const ls=await B.evaluate(()=>JSON.stringify(localStorage));
  ok(!s.h.includes(SECRET)&&!s.h.includes(AMT_TXT)&&await B.evaluate(()=>!sync)&&!ls.includes(T1),'1) QR + codice senza passphrase: nessuna spesa, nessun collegamento, il token non resta salvato sul telefono dell\'attaccante',await B.evaluate(()=>$('pairMsg').textContent))}
note('QR + codice (presi entrambi) danno il token GitHub a chi li decifra fuori dall\'app: con il token si leggono solo dati CIFRATI (serve la passphrase) ma si possono cancellare i Gist → rimedio «Cambia token» + revoca');
// «Cambia token» su A e revoca del vecchio: il token preso dal QR non serve più
await A.evaluate(()=>{$('syncCard').scrollIntoView();$('syncCard').querySelector('details.syncSec')?.setAttribute('open','')});
await A.click('#btnTokChange');await A.fill('#tokNew',T2);await A.click('#tokSave');await A.waitForFunction(()=>!$('tokDone').hidden,null,{timeout:20000});
GH.valid.delete(T1);await A.click('#tokClose');
{const r=await B.evaluate(async([blob,code])=>{const p=await openPair(blob,code);try{await gh('/user',{token:p.t});return 'ok'}catch(e){return e.code||e.message}},[qrTxt.split('#/c/')[1],CODE.replace(/-/g,'')]);
  ok(r===401,'1) dopo «Cambia token» + revoca, il token dentro il vecchio QR (anche col codice) è rifiutato da GitHub',r)}
ok(!(await csp(A)).length&&!(await csp(B)).length,'1) nessuna violazione CSP nei percorsi QR / codice / cambia token',JSON.stringify([...(await csp(A)),...(await csp(B))]));
await B.context().close();

// ===== 2) PIN attivo + link di collegamento =====
await A.click('#btnLinkDev');await A.waitForFunction(()=>pairCur&&pairCur.link);const L2=await A.evaluate(()=>pairCur.link);await A.click('#linkNext');const C2=await A.evaluate(()=>$('linkCode').textContent);await A.click('#linkClose');
const P=await device(b,ROOT,{phone:true,name:'P-pin'});await go(P);await setPin(P,'2580');
await P.goto('about:blank');await P.goto(ORIGIN+'/index.html#/c/'+L2.split('#/c/')[1]);await lockReady(P);await P.waitForTimeout(600);
{const s=await pageDump(P);ok(!s.url.includes('/c/')&&!s.dlg.length,'2) avvio con PIN e link: il pacchetto esce subito dall\'indirizzo, nessuna finestra sopra il PIN',s.url+' '+s.dlg)}
await typePin(P,'2580');await P.waitForFunction(()=>!LK.locked&&$('pairDlg').open,null,{timeout:10000}).catch(()=>{});
ok(await P.evaluate(()=>$('pairDlg').open),'2) dopo lo sblocco si apre «Collega questo dispositivo»');
await P.fill('#pairCode',C2);await P.fill('#pairPass',PASS);await P.click('#pairGo');
  await P.waitForFunction(()=>!!sync||$('pickDlg').open,null,{timeout:30000}).catch(()=>{});if(await P.evaluate(()=>$('pickDlg').open))await P.click('#pickBtns button.primary');   // dati di esempio sul telefono: «Unisci»
  await P.waitForFunction(()=>!!sync,null,{timeout:30000}).catch(()=>{});await waitSync(P).catch(()=>{});
ok(await P.evaluate(s=>!!sync&&state.expenses.some(e=>e.note===s),SECRET),'2) collegamento riuscito con il PIN attivo (dopo lo sblocco), spese arrivate');
// link arrivato mentre l'app è già aperta e bloccata (hashchange)
await A.click('#btnLinkDev');await A.waitForFunction(()=>pairCur&&pairCur.link);const L3=await A.evaluate(()=>pairCur.link);await A.click('#linkClose');
const Q=await device(b,ROOT,{phone:true,name:'Q-pin'});await go(Q);await setPin(Q,'1470');await Q.evaluate(()=>$('lockNow').click());await lockReady(Q);
await Q.evaluate(h=>{location.hash=h},'#/c/'+L3.split('#/c/')[1]);await Q.waitForTimeout(400);
{const s=await pageDump(Q);ok(!s.url.includes('/c/')&&!s.dlg.length,'2) link aperto con l\'app già bloccata: esce subito dall\'indirizzo e aspetta',s.url)}
await typePin(Q,'1470');await Q.waitForTimeout(500);
ok(await Q.evaluate(()=>$('pairDlg').open&&!LK.locked),'2) … e dopo lo sblocco chiede codice e passphrase');
// bloccando mentre si scrive il codice: finestra chiusa e campi svuotati
await Q.fill('#pairCode','ABCD');await Q.evaluate(()=>$('lockNow').click());await lockReady(Q);await Q.waitForTimeout(300);
const qx=await Q.evaluate(()=>({open:$('pairDlg').open,v:$('pairCode').value,pin:!!pairIn,lk:LK.locked}));
ok(!qx.open&&!qx.v&&!qx.pin,'2) bloccando durante il collegamento: finestra chiusa, codice e pacchetto dimenticati',JSON.stringify(qx));
await Q.context().close();await P.context().close();

// ===== 3) telefono sbloccato ma app bloccata =====
await setPin(A,'3691');
await A.evaluate(()=>{show('dati');$('syncToken').value='ghp_scritto_a_meta'});
await A.evaluate(()=>$('lockNow').click());await lockReady(A);await A.waitForTimeout(300);
await A.evaluate(()=>{try{openLinkDialog()}catch{}try{$('renewDlg').showModal()}catch{}try{$('bkDlg').showModal()}catch{}location.hash='#/mov'});await A.waitForTimeout(500);
{const s=await pageDump(A);
  ok(!s.h.includes(SECRET)&&!s.h.includes(AMT_TXT)&&!/ghp_|73[.,]19|girasole/.test(s.v)&&!s.dlg.length&&!leaks(s.h,[T1,T2,PASS]).length,'3) app bloccata: nella pagina nessuna spesa/importo/token/passphrase, nessun campo pieno, finestre (QR, rinnova, backup) in attesa',JSON.stringify({dlg:s.dlg,v:s.v.slice(0,40)}));
  const st=await A.evaluate(()=>JSON.stringify(localStorage));
  note(`app bloccata: localStorage leggibile con gli strumenti del browser (token GitHub presente: ${st.includes(T2)}) e IndexedDB con le spese in chiaro → NON protetto (cifratura a riposo rimandata, DUBBIO 1 di S1)`)}
await typePin(A,'3691');await A.waitForTimeout(600);
ok(await A.evaluate(()=>!LK.locked&&$('syncToken').value==='ghp_scritto_a_meta'),'3) sblocco: campi rimessi come prima');
await A.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();local.lock=null;saveLocal();linkForget()});

// ===== 4) backup protetto =====
const dl=async(p,fn)=>{const [d]=await Promise.all([p.waitForEvent('download'),p.evaluate(fn)]);const f=path.join(tmp,d.suggestedFilename());await d.saveAs(f);return f};
const fBk=await dl(A,()=>downloadJson(false,'password-prova-73'));
const bkTxt=fs.readFileSync(fBk,'utf8'),bk=JSON.parse(bkTxt);
ok(bk.format==='budget-flow-backup-protetto'&&!bkTxt.includes(SECRET)&&!bkTxt.includes(String(AMT))&&!leaks(bkTxt,[T1,T2,PASS]).length,'4) backup protetto: nessuna spesa, importo, token o passphrase leggibili nel file',path.basename(fBk));
const imp=async(p,file,pass)=>{const al=[];const h=d=>al.push(d.message());p.on('dialog',h);await p.setInputFiles('#importFile',file);
  if(pass!==undefined){await p.waitForFunction(()=>$('bkInDlg').open,null,{timeout:5000}).catch(()=>{});if(pass===null)await p.click('#bkInCancel');else{await p.fill('#bkInPass',pass);await p.click('#bkInGo')}}
  await p.waitForTimeout(1500);p.off('dialog',h);return{al,msg:await p.evaluate(()=>$('bkInMsg').textContent),open:await p.evaluate(()=>$('bkInDlg').open)}};
const n0=await A.evaluate(()=>state.expenses.length);
await A.evaluate(()=>{state.expenses.push({id:'dopo',date:'2026-12-13',amount:1,category:'Altro',note:'dopo il backup',u:now()});save()});
{const r=await imp(A,fBk,'password-sbagliata');ok(r.open&&/sbagliata/i.test(r.msg)&&await A.evaluate(()=>state.expenses.some(e=>e.id==='dopo')),'4) password sbagliata: rifiutata, la finestra resta, dati invariati',r.msg);await A.click('#bkInCancel');await A.waitForTimeout(300)}
{const t=JSON.parse(bkTxt);t.kdf.iter=100000;const f=path.join(tmp,'manomesso.json');fs.writeFileSync(f,JSON.stringify(t));const r=await imp(A,f,'password-prova-73');
  ok(/sbagliata|modificato/i.test(r.msg)&&await A.evaluate(()=>state.expenses.some(e=>e.id==='dopo')),'4) intestazione manomessa (meno giri): non si apre anche con la password giusta',r.msg);await A.click('#bkInCancel');await A.waitForTimeout(300)}
{const t=JSON.parse(bkTxt);const u=Buffer.from(t.data,'base64');u[u.length-5]^=1;t.data=u.toString('base64');const f=path.join(tmp,'bit.json');fs.writeFileSync(f,JSON.stringify(t));const r=await imp(A,f,'password-prova-73');
  ok(/sbagliata|modificato/i.test(r.msg),'4) un solo bit cambiato nel contenuto: non si apre',r.msg);await A.click('#bkInCancel');await A.waitForTimeout(300)}
{const t=JSON.parse(bkTxt);t.data='%%%non-base64%%%';const f=path.join(tmp,'rotto.json');fs.writeFileSync(f,JSON.stringify(t));const al=[];const h=d=>al.push(d.message());A.on('dialog',h);await A.setInputFiles('#importFile',f);await A.waitForTimeout(600);
  if(await A.evaluate(()=>$('bkInDlg').open)){await A.fill('#bkInPass','password-prova-73');await A.click('#bkInGo');await A.waitForTimeout(1200)}
  A.off('dialog',h);const m=await A.evaluate(()=>$('bkInMsg').textContent);if(await A.evaluate(()=>$('bkInDlg').open))await A.click('#bkInCancel');
  ok(!A.errs.length&&await A.evaluate(()=>state.expenses.some(e=>e.id==='dopo')),'4) backup protetto rovinato: messaggio, nessun errore della pagina, dati invariati',(al.join('|')+' '+m).slice(0,120))}
{const r=await imp(A,fBk,null);ok(await A.evaluate(()=>state.expenses.some(e=>e.id==='dopo')),'4) Annulla: dati invariati')}
// file malevolo cifrato con una password nota (attaccante che convince a importarlo): nessun codice eseguito, nessun inquinamento
{const evil=await A.evaluate(async()=>bkEncrypt(JSON.stringify({schema:1,expenses:[{id:'e1',date:'2026-12-01',amount:5,category:'<img src=x onerror=__x(1)>',note:'"><svg onload=__x(2)>',u:1}],incomes:[],cats:['<img src=x onerror=__x(3)>'],__proto__:{polluted:1},constructor:{prototype:{polluted:2}}}),'password-attaccante'));
  const f=path.join(tmp,'evil_protetto.json');fs.writeFileSync(f,evil);const r=await imp(A,f,'password-attaccante');await A.waitForTimeout(500);
  await A.evaluate(()=>{show('mov');render()});await A.waitForTimeout(300);
  const x=await A.evaluate(()=>({xss:(window.__xss||[]).length,pol:({}).polluted,n:state.expenses.length}));
  ok(x.xss===0&&x.pol===undefined,'4) backup protetto malevolo importato: nessun codice eseguito, nessun inquinamento degli oggetti',JSON.stringify(x))}
// password giusta: ripristino completo
{const r=await imp(A,fBk,'password-prova-73');const x=await A.evaluate(s=>({sec:state.expenses.some(e=>e.note===s),dopo:state.expenses.some(e=>e.id==='dopo'),n:state.expenses.length}),SECRET);
  ok(x.sec&&!x.dopo&&x.n===n0,'4) password giusta: dati del backup ripristinati',JSON.stringify(x))}
// backup in chiaro di una versione vecchia: si importa come prima
{const f=path.join(tmp,'vecchio_in_chiaro.json');fs.writeFileSync(f,JSON.stringify({schema:1,expenses:[{id:'v1',date:'2025-05-05',amount:9.5,category:'Altro',note:'backup vecchio',u:1}],incomes:[]}));
  await imp(A,f);ok(await A.evaluate(()=>state.expenses.some(e=>e.note==='backup vecchio')),'4) backup vecchio in chiaro: si ripristina senza password, come prima')}
ok(!(await csp(A)).length,'4) nessuna violazione CSP in backup protetto / ripristino',JSON.stringify(await csp(A)));
await A.context().close();

// ===== 5) Gist alterato (GitHub simulato manomesso da chi ha il token) =====
GH.gists.clear();GH.valid.add(T1);
const G=await device(b,ROOT,{name:'G'});await go(G);
await G.evaluate(s=>{state.expenses=[{id:'k1',date:'2026-12-01',amount:11,category:'Altro',note:s,u:now()}];save();show('dati')},SECRET);
await G.fill('#syncToken',T1);await G.fill('#syncPass',PASS);await G.click('#btnConnect');await waitSync(G);
const gG=await G.evaluate(()=>sync.gistId);const snap=JSON.parse(JSON.stringify(GH.gists.get(gG).files));
// token.enc spazzatura e token.enc cifrato con un'altra chiave: ignorati, il token non cambia
for(const[label,val]of[['spazzatura','BF2:AAAA'],['altra chiave',await G.evaluate(async()=>encrypt(JSON.stringify({t:'ghp_ATTACCANTE00000000000000000000000000',at:Date.now()+9e9}),b64(crypto.getRandomValues(new Uint8Array(32)))))]]){
  GH.gists.get(gG).files['token.enc']=val;await G.evaluate(()=>syncNow());await waitSync(G);
  ok(await G.evaluate(t=>sync.token===t&&!syncSt.error,T1),`5) token.enc alterato (${label}): ignorato, il token resta quello giusto`)}
// budget.enc manomesso
{const k=Object.keys(GH.gists.get(gG).files).find(f=>/^budget\.enc/.test(f));const v=GH.gists.get(gG).files[k];GH.gists.get(gG).files[k]=v.slice(0,40)+(v[40]==='A'?'B':'A')+v.slice(41);
  await G.evaluate(()=>{state.expenses.push({id:'k2',date:'2026-12-02',amount:12,category:'Altro',note:'nuova',u:now()});save()});await G.waitForTimeout(200);await G.evaluate(()=>syncNow());await waitSync(G);
  const r=await G.evaluate(s=>({err:syncSt.error,mine:state.expenses.some(e=>e.note===s)&&state.expenses.some(e=>e.id==='k2')}),SECRET);
  ok(!!r.err&&r.mine,'5) budget.enc manomesso: errore chiaro, nessuna scrittura sopra, dati del dispositivo intatti',r.err.slice(0,80))}
// versione vecchia rimessa (rollback): l'unione tiene il dato più recente
{GH.gists.get(gG).files=JSON.parse(JSON.stringify(snap));await G.evaluate(()=>{syncSt.error='';syncSt.fails=0;sync.etag=null});await G.evaluate(()=>syncNow());await waitSync(G);
  const r=await G.evaluate(()=>({err:syncSt.error,k2:state.expenses.some(e=>e.id==='k2')}));
  const back=await G.evaluate(async t=>{const j=JSON.parse(await decrypt(readChunks(t,'budget.enc')));return j.expenses.some(e=>e.id==='k2')},Object.fromEntries(Object.entries(GH.gists.get(gG).files).map(([k,v])=>[k,{content:v}])));
  ok(!r.err&&r.k2&&back,'5) Gist riportato a una versione vecchia: il dispositivo tiene la spesa nuova e la rimette nel cloud',JSON.stringify(r))}
ok(!G.errs.length,'5) nessun errore della pagina',G.errs.join('|'));
await G.context().close();

// ===== 6) compatibilità: versione vecchia (dati + PIN) → nuova; app vuota =====
if(fs.existsSync(path.join(OLD,'app.js'))&&path.resolve(OLD)!==ROOT){
  const O=await device(b,OLD,{phone:true,name:'vecchia',engines:false});await go(O);
  await O.evaluate(s=>{state.expenses.push({id:'o1',date:'2026-12-05',amount:21.5,category:'Altro',note:s,u:now()});save()},'dalla versione vecchia');await O.waitForTimeout(400);
  await setPin(O,'1593');const st=await O.context().storageState({indexedDB:true});await O.context().close();
  const N=await device(b,ROOT,{phone:true,name:'nuova',storageState:st});await N.goto(ORIGIN+'/index.html');await lockReady(N);await N.waitForTimeout(500);
  {const s=await pageDump(N);ok(!s.h.includes('dalla versione vecchia'),'6) dati della versione vecchia con PIN: la nuova parte bloccata e senza dati nella pagina')}
  await typePin(N,'1593');await ready(N);await N.waitForTimeout(400);
  ok(await N.evaluate(()=>!LK.locked&&state.expenses.some(e=>e.note==='dalla versione vecchia')),'6) PIN della versione vecchia valido, dati presenti dopo lo sblocco');
  ok(!N.errs.length&&!(await csp(N)).length,'6) nessun errore né violazione CSP',N.errs.join('|')+JSON.stringify(await csp(N)));await N.context().close();
}else note('versione vecchia non trovata: punto 6 (vecchia → nuova) saltato');
{const E=await device(b,ROOT,{phone:true,name:'vuota'});await E.addInitScript(()=>{localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1}))});await go(E);
  await E.evaluate(()=>{for(const e of state.expenses)tombstone(e.id);state.expenses=[];idxValid=false;save();for(const t of['dash','mov','graf','budget','dati'])show(t)});await E.waitForTimeout(400);
  ok(!E.errs.length&&!(await csp(E)).length,'6) app vuota: tutte le schede senza errori né violazioni CSP',E.errs.join('|'));await E.context().close()}

// ===== 7) motori esterni veri con la CSP attiva =====
if(haveEng){
  const M=await device(b,ROOT,{name:'motori'});await go(M);
  const qr=await M.evaluate(async()=>{await openShareApp();for(let i=0;i<60&&!$('shareQr').querySelector('svg');i++)await new Promise(r=>setTimeout(r,100));const s=$('shareQr').querySelector('svg');$('shareDlg').close();return s?s.outerHTML.length:0});
  ok(qr>1000,'7) QR vero (qrcode-generator 1.4.4 con integrità SRI) creato con la CSP',qr+' caratteri di SVG');
  const pdfB=(()=>{const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',null,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    const st='BT /F1 14 Tf 50 780 Td 18 TL (Fornitore inventato) Tj T* (Totale da pagare 48,27 euro) Tj T* (Scadenza 15/01/2027) Tj ET';objs[3]=`<< /Length ${st.length} >>\nstream\n${st}\nendstream`;
    let out='%PDF-1.4\n';const off=[];objs.forEach((o,i)=>{off.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});const x=out.length;
    out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;return Buffer.from(out,'latin1').toString('base64')})();
  const pt=await M.evaluate(async b=>{try{const t=await pdfText(Uint8Array.from(atob(b),c=>c.charCodeAt(0)));return{t,bill:parseBill(t)}}catch(e){return{t:'ERR '+e.message}}},pdfB);
  ok(/Totale da pagare 48,27/.test(pt.t)&&pt.bill?.amount===48.27,'7) pdf.js vero (pdfjs-dist 4.10.38, worker vero) legge la bolletta con la CSP',JSON.stringify(pt.t).slice(0,80));
  const t0=Date.now();
  const ocr=await M.evaluate(async()=>{const c=document.createElement('canvas');c.width=900;c.height=320;const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,900,320);g.fillStyle='#000';g.font='bold 54px sans-serif';
    g.fillText('MARKET INVENTATO',30,90);g.fillText('TOTALE EURO 23,45',30,200);g.fillText('12/12/2026',30,290);
    try{const r=await ocrLocal(c.toDataURL('image/png'));const d=await ocrRun(c,6);return{a:r.text||'',b:d.text||'',p:parseReceiptText(r.text||'')}}catch(e){return{a:'ERR '+(e.message||e)}}});
  ok(/TOTALE/.test(ocr.a)&&/23,45/.test(ocr.a)&&ocr.p?.total===23.45&&/TOTALE/.test(ocr.b),'7) lettura scontrino VERA (tesseract.js 6.0.1 + core WebAssembly + dati ita) con la CSP, senza unsafe-eval',`${JSON.stringify(ocr.a).slice(0,60)} · ${Date.now()-t0} ms`);
  const cdn=M.context().cdn;
  ok(!cdn.some(u=>u.startsWith('ASSENTE')),'7) tutti i file chiesti a cdn.jsdelivr.net sono quelli delle versioni previste',cdn.filter(u=>u.startsWith('ASSENTE')).join(' '));
  ok(!(await csp(M)).length,'7) nessuna violazione CSP con i motori veri',JSON.stringify(await csp(M)));
  // la CSP non permette altri pacchetti di cdn.jsdelivr.net (un'iniezione non può caricare codice da lì)
  const neg=await M.evaluate(async()=>{window.__csp.length=0;const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/angular@1.8.3/angular.min.js';document.head.append(s);
    let f='';try{await fetch('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js');f='permesso'}catch{f='bloccato'}
    await new Promise(r=>setTimeout(r,300));return{v:window.__csp.slice(),f}});
  ok(neg.v.some(v=>/^script-src(-elem)? https:\/\/cdn\.jsdelivr\.net\/npm\/angular/.test(v))&&neg.f==='bloccato','7) CSP: un altro pacchetto di cdn.jsdelivr.net è bloccato, e fetch verso il CDN fuori dalla cartella dei dati è bloccato',JSON.stringify(neg));
  await M.context().close();
}

const errDlg=dialogs.filter(d=>/errore|exception|undefined is not/i.test(d.msg));
ok(!errDlg.length,'nessun messaggio di errore inatteso',JSON.stringify(errDlg).slice(0,200));
}catch(err){console.log('FAIL eccezione: '+(err.stack||err));bad++}
finally{await b.close();fs.rmSync(tmp,{recursive:true,force:true})}
if(warn.length)console.log(`\n${warn.length} note (non sono errori).`);
console.log(bad?`\n${bad} CONTROLLI FALLITI`:'\nTUTTO OK');process.exit(bad?1:0);
})();
