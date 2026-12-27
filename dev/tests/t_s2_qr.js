// S2 · Sicurezza del collegamento con codice QR e della sincronizzazione (GitHub simulato: nessuna chiamata di rete reale,
// token e passphrase INVENTATI). Controlla:
//  1) il QR / link non contiene token, passphrase né indirizzo del Gist in chiaro; QR sfocato, QR e codice mai insieme
//  2) QR fotografato senza codice → nessun dato visibile, nessuna richiesta a GitHub
//  3) codice sbagliato → rifiuto e attese crescenti; codice giusto + passphrase sbagliata → rifiuto
//  4) codice giusto + passphrase → collegato con i dati; codice scaduto → rifiutato; vecchi link #/collega/<token> → rifiutati
//  5) «Cambia token»: l'altro dispositivo continua da solo anche dopo la revoca; il QR vecchio (anche col codice) non funziona più
//  6) sincronizzazione già attiva creata dalla versione vecchia (panel72/old o OLD=...) → continua senza perdere dati
//  7) «Rinnova la cifratura»: nuovo cloud, vecchio eliminato, QR vecchio inutile, dati intatti
//  8) nessun token / passphrase / codice in registro errori, diagnostica, backup, Excel, indirizzo, altri dati salvati
//  9) Gist alterato (testo cifrato modificato) → errore chiaro, archivio locale intatto
const {chromium,devices}=require('playwright');
const fs=require('fs'),path=require('path');
const {unzip}=require('./xl_tools');
const ROOT=path.resolve(__dirname,'../..');
const OLD=process.env.OLD||path.resolve(ROOT,'../old');
const SHOTS=process.env.SHOTS||path.join(require('os').tmpdir(),'bf-s2-shots');   // giudice 73: le immagini non finiscono nella cartella dell'app (SHOTS=... per sceglierla)
const ORIGIN='https://bf.test';
let bad=0;const ok=(c,n,x='')=>{console.log((c?'OK   ':'FAIL ')+n+(x?'  '+x:''));if(!c)bad++};
const T1='ghp_FINTOtokenUno000000000000000000000001',T2='ghp_FINTOtokenDue000000000000000000000002',T3='ghp_FINTOtokenTre000000000000000000000003';
const PASS='cavallo-matita-nuvola-42',PASS_OLD='prova123',PASS_NEW='lampada-fiume-scarpa-77';
const SECRET='Spesa segreta ZQX',SECRET_OLD='Spesa vecchia WKY';

// ---------- GitHub simulato (in memoria, condiviso tra i "dispositivi") ----------
const GH={valid:new Set([T1,T2,T3]),gists:new Map(),seq:0,log:[]};
const ghJson=(route,status,body)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:body===undefined?'':JSON.stringify(body)});
async function ghRoute(route,dev){
  const req=route.request(),u=new URL(req.url()),m=req.method(),auth=(req.headers().authorization||'').replace(/^Bearer /,'');
  GH.log.push({dev,m,p:u.pathname,auth:auth?auth.slice(0,14):''});
  if(m==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
  if(auth&&!GH.valid.has(auth))return ghJson(route,401,{message:'Bad credentials'});
  const view=g=>({id:g.id,description:g.description,public:false,files:Object.fromEntries(Object.entries(g.files).map(([k,v])=>[k,{filename:k,content:v,truncated:false}]))});
  if(u.pathname==='/user'){if(!auth)return ghJson(route,401,{});return ghJson(route,200,{login:'utente-finto'})}
  if(u.pathname==='/gists'&&m==='GET'){if(!auth)return ghJson(route,401,{});return ghJson(route,200,[...GH.gists.values()].map(g=>({id:g.id,description:g.description})))}
  if(u.pathname==='/gists'&&m==='POST'){if(!auth)return ghJson(route,401,{});const b=JSON.parse(req.postData());const id='g'+(++GH.seq).toString(16).padStart(8,'0');
    const g={id,description:b.description,files:{}};for(const[k,v]of Object.entries(b.files||{}))g.files[k]=v.content;GH.gists.set(id,g);return ghJson(route,201,view(g))}
  const mm=u.pathname.match(/^\/gists\/(\w+)$/);
  if(mm){const g=GH.gists.get(mm[1]);if(!g)return ghJson(route,404,{message:'Not Found'});
    if(m==='GET')return ghJson(route,200,view(g));   // un Gist segreto si legge anche senza token (come su GitHub)
    if(!auth)return ghJson(route,401,{});
    if(m==='PATCH'){const b=JSON.parse(req.postData());for(const[k,v]of Object.entries(b.files||{})){if(v===null)delete g.files[k];else g.files[k]=v.content}return ghJson(route,200,view(g))}
    if(m==='DELETE'){GH.gists.delete(g.id);return route.fulfill({status:204,headers:{'access-control-allow-origin':'*'}})}}
  return ghJson(route,404,{message:'Not Found'});
}
// disegno finto di un codice QR (solo per le immagini: il QR vero lo crea la libreria scaricata dall'app)
const QR_STUB=()=>{window.__qr=[];window.qrcode=()=>({addData(d){window.__qr.push(d)},make(){},createSvgTag(){
  const d=window.__qr[window.__qr.length-1]||'';let h=0,r='';for(let y=0;y<29;y++)for(let x=0;x<29;x++){h=(h*31+d.charCodeAt((x*29+y)%d.length)+x*7+y*13)>>>0;
    const fin=(a,b)=>x>=a&&x<a+7&&y>=b&&y<b+7,f=fin(0,0)||fin(22,0)||fin(0,22);
    let on=f?(()=>{const cx=x<7?x:x-22,cy=y<7?y:y-22;return cx===0||cx===6||cy===0||cy===6||(cx>=2&&cx<=4&&cy>=2&&cy<=4)})():(h%3===0);if(on)r+=`<rect x="${x}" y="${y}" width="1" height="1"/>`}
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 33 33" width="260" height="260"><rect x="-2" y="-2" width="33" height="33" fill="#fff"/><g fill="#000">${r}</g></svg>`}})};
const dialogs=[];
async function device(b,dir,{phone=false,name,storageState}={}){
  const c=await b.newContext({...(phone?devices['Pixel 7']:{viewport:{width:1280,height:860}}),serviceWorkers:'block',...(storageState?{storageState}:{})});
  c.reqs=[];c.on('request',r=>c.reqs.push({url:r.url(),h:JSON.stringify(r.headers())}));
  await c.route('**/*',async route=>{const u=new URL(route.request().url());
    if(u.origin===ORIGIN){const f=path.join(dir,decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
      if(fs.existsSync(f)&&fs.statSync(f).isFile()){const ext=path.extname(f);return route.fulfill({status:200,body:fs.readFileSync(f),contentType:{'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'}[ext]||'application/octet-stream'})}
      return route.fulfill({status:404,body:''})}
    if(u.host==='api.github.com')return ghRoute(route,name);
    return route.abort()});
  await c.addInitScript(QR_STUB);
  await c.addInitScript(()=>{if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,syncSnooze:Date.now()+9e9}))});
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  p.on('dialog',d=>{dialogs.push({dev:name,type:d.type(),msg:d.message()});d.accept()});
  return p;
}
async function go(p,hash=''){
  await p.goto(ORIGIN+'/index.html'+hash);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.waitForTimeout(400);
}
const waitSync=p=>p.waitForFunction(()=>sync&&!syncSt.busy,null,{timeout:20000});
const visibleText=p=>p.evaluate(()=>document.body.innerText);
const shot=async(p,f,sel)=>{fs.mkdirSync(SHOTS,{recursive:true});const el=sel?await p.$(sel):null;await (el||p).screenshot({path:path.join(SHOTS,f)})};

(async()=>{
const b=await chromium.launch();
const NEWDIR=ROOT,haveOld=fs.existsSync(path.join(OLD,'app.js'))&&path.resolve(OLD)!==path.resolve(ROOT);

// ===== 0) PRIMA: la versione vecchia mette il token in chiaro nel QR (solo per il confronto e le immagini) =====
if(haveOld){
  GH.gists.clear();
  const po=await device(b,OLD,{name:'vecchio-A'});await go(po);
  // R1: la copia «vecchia» può essere già la 2026.12.73 (QR cifrato, passphrase ≥ 12 per un cloud nuovo): allora il confronto
  // «prima» del QR non ha senso e si salta, ma il punto 6 (sincronizzazione creata dalla copia vecchia → nuova) si fa comunque
  const preQR=!fs.readFileSync(path.join(OLD,'app.js'),'utf8').includes('function sealPair');
  await po.evaluate(()=>{show('dati')});await po.fill('#syncToken',T1);await po.fill('#syncPass',preQR?PASS_OLD:PASS_OLD+'-ancora-lunga');await po.click('#btnConnect');await waitSync(po);
  if(preQR){
  await po.evaluate(()=>{$('syncCard').scrollIntoView()});
  await po.click('#btnLinkDev');await po.waitForTimeout(300);
  const q=await po.evaluate(()=>window.__qr.at(-1));
  const tokIn=q.includes(Buffer.from(T1).toString('base64').replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_'));
  ok(tokIn,'PRIMA (versione vecchia): il QR contiene il token GitHub in chiaro (base64) — da correggere',q.slice(0,60)+'…');
  await shot(po,'prima_qr_pc.png','#linkDlg');
  // chi fotografa il QR vecchio: il token compare già inserito
  const pa=await device(b,OLD,{phone:true,name:'vecchio-foto'});await go(pa,'#'+q.split('#')[1]);
  const filled=await pa.evaluate(()=>$('syncToken').value);
  ok(filled===T1,'PRIMA: chi apre il QR vecchio si ritrova il token già inserito (manca solo la passphrase)');
  await pa.evaluate(()=>$('syncCard').scrollIntoView());await shot(pa,'prima_qr_fotografato_tel.png');
  await pa.context().close();
  await po.keyboard.press('Escape');
  }else console.log('(copia vecchia già con QR cifrato: confronto «prima» del QR saltato, punto 6 sì)');
  // spesa nella versione vecchia + stato salvato per il punto 6
  await po.evaluate(s=>{state.expenses.push({id:'old1',date:'2026-12-10',amount:12.34,category:'Altro',note:s,u:now()});save()},SECRET_OLD);
  await po.evaluate(()=>syncNow());await waitSync(po);
  GH.oldState=await po.context().storageState();GH.oldGist=await po.evaluate(()=>sync.gistId);
  await po.context().close();
}else console.log('(confronto con la versione vecchia saltato: copia non trovata)');

// ===== 6) sincronizzazione esistente (formato vecchio) → la versione nuova continua =====
if(haveOld){
  const pn=await device(b,NEWDIR,{name:'vecchio→nuovo',storageState:GH.oldState});await go(pn);await waitSync(pn);
  const r=await pn.evaluate(s=>({err:syncSt.error,has:state.expenses.some(e=>e.note===s),gist:sync.gistId}),SECRET_OLD);
  ok(!r.err&&r.has&&r.gist===GH.oldGist,'6) sincronizzazione creata dalla versione vecchia: la nuova continua sullo stesso Gist, con i dati, senza errori',JSON.stringify(r));
  await pn.evaluate(()=>{state.expenses.push({id:'new1',date:'2026-12-11',amount:5,category:'Altro',note:'dal nuovo',u:now()});save()});
  await pn.evaluate(()=>syncNow());await waitSync(pn);
  // la versione vecchia legge ancora quello che scrive la nuova (stesso formato BF2)
  const po2=await device(b,OLD,{name:'vecchio-di-nuovo',storageState:await pn.context().storageState()});await go(po2);await waitSync(po2);
  const r2=await po2.evaluate(()=>({err:syncSt.error,has:state.expenses.some(e=>e.note==='dal nuovo')}));
  ok(!r2.err&&r2.has,'6) e un dispositivo rimasto alla versione vecchia continua a leggere i dati scritti dalla nuova',JSON.stringify(r2));
  await po2.context().close();await pn.context().close();
}

// ===== 1) dispositivo A (PC) con la versione nuova: collegamento e QR =====
GH.gists.clear();GH.log.length=0;
const A=await device(b,NEWDIR,{name:'A'});await go(A);
await A.evaluate(s=>{state.expenses.push({id:'sec1',date:'2026-12-12',amount:47.11,category:'Altro',note:s,u:now()});save();show('dati')},SECRET);
await A.fill('#syncToken',T1);await A.fill('#syncPass','corta1234');await A.click('#btnConnect');await A.waitForTimeout(600);
ok(await A.evaluate(()=>!sync),'nuovo cloud con passphrase di 9 caratteri: rifiutato (servono almeno 12)');
await A.fill('#syncPass',PASS);await A.click('#btnConnect');await waitSync(A);
ok(await A.evaluate(()=>!!sync&&!syncSt.error),'A collegato (nuovo cloud cifrato)');
const gistA=await A.evaluate(()=>({g:sync.gistId,p:sync.pdfGistId}));
await A.evaluate(()=>$('syncCard').scrollIntoView());
await A.click('#btnLinkDev');await A.waitForFunction(()=>window.__qr.length&&$('linkQr').querySelector('svg'));
const link=await A.evaluate(()=>window.__qr.at(-1));
const blob=link.split('#/c/')[1]||'';
const enc=s=>[s,Buffer.from(s).toString('base64'),Buffer.from(s).toString('base64').replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_'),encodeURIComponent(s)];
const leakIn=(txt,secrets)=>secrets.flatMap(enc).filter(x=>x&&txt.includes(x));
ok(!!blob&&!leakIn(link,[T1,PASS,gistA.g,gistA.p,'utente-finto']).length,'1) il QR contiene solo un pacchetto cifrato: niente token, passphrase, Gist o account in chiaro',link.slice(0,50)+'…');
const st1=await A.evaluate(()=>({veiled:$('linkQrBox').classList.contains('veiled'),blur:getComputedStyle($('linkQr').querySelector('svg')).filter,code:$('linkCode').textContent,step2:!$('linkStep2').hidden}));
ok(st1.veiled&&/blur/.test(st1.blur)&&!st1.code&&!st1.step2,'1) QR sfocato finché non si tiene premuto; il codice di collegamento non è sullo schermo insieme al QR',JSON.stringify(st1));
await shot(A,'dopo_qr_sfocato_pc.png','#linkDlg');
const qb=await A.$('#linkQrBox'),bb=await qb.boundingBox();await A.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await A.mouse.down();
ok(await A.evaluate(()=>!$('linkQrBox').classList.contains('veiled')),'1) tenendo premuto il QR si vede');
await shot(A,'dopo_qr_tenuto_premuto_pc.png','#linkDlg');
await A.mouse.up();ok(await A.evaluate(()=>$('linkQrBox').classList.contains('veiled')),'1) lasciando il dito torna sfocato');
await A.focus('#linkQrBox');await A.keyboard.down(' ');const kb=await A.evaluate(()=>!$('linkQrBox').classList.contains('veiled'));await A.keyboard.up(' ');
ok(kb&&await A.evaluate(()=>$('linkQrBox').classList.contains('veiled')),'1) anche con la tastiera (barra spaziatrice tenuta premuta)');
await A.click('#linkNext');
const st2=await A.evaluate(()=>({code:$('linkCode').textContent,qr:$('linkQr').innerHTML,exp:$('linkExp').textContent}));
const CODE=st2.code;
ok(/^[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/.test(CODE)&&!st2.qr&&/Valido ancora (9|10):/.test(st2.exp),'1) «Avanti»: il QR sparisce e compare il codice di 12 caratteri (senza 0/O/1/I), valido 10 minuti',CODE+' · '+st2.exp);
ok(!link.includes(CODE.replace(/-/g,''))&&!link.includes(CODE),'1) il codice di collegamento non è dentro il QR');
await shot(A,'dopo_codice_pc.png','#linkDlg');
// «Copia il link»: copia il link cifrato (senza codice)
await A.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:ORIGIN});
await A.click('#linkCopy');await A.waitForTimeout(200);
const clip=await A.evaluate(()=>navigator.clipboard.readText().catch(()=>''));
ok(clip===link&&!clip.includes(CODE.replace(/-/g,'')),'1) «Copia il link» copia lo stesso link cifrato, senza il codice');
await A.click('#linkClose');await A.waitForTimeout(150);
ok(await A.evaluate(()=>!pairCur&&!$('linkCode').textContent&&!$('linkQr').innerHTML),'1) chiudendo, codice e QR vengono cancellati dalla memoria e dallo schermo');
// due aperture → due codici e due pacchetti diversi
await A.click('#btnLinkDev');await A.waitForFunction(n=>window.__qr.length>n,1);const link2=await A.evaluate(()=>window.__qr.at(-1));await A.click('#linkNext');const CODE2=await A.evaluate(()=>$('linkCode').textContent);await A.click('#linkClose');
ok(link2!==link&&CODE2!==CODE,'1) ogni apertura crea un codice e un QR nuovi');

// ===== 2) QR fotografato da un estraneo, senza codice =====
const before=GH.log.length;
const X=await device(b,NEWDIR,{phone:true,name:'estraneo'});await go(X,'#/c/'+blob);
const x1=await X.evaluate(s=>({dlg:$('pairDlg').open,hash:location.hash,href:location.href,sync:!!sync,has:state.expenses.some(e=>e.note===s)}),SECRET);
ok(x1.dlg&&x1.hash==='#/dati'&&!x1.href.includes(blob.slice(0,20)),'2) il link apre la richiesta del codice e il pacchetto sparisce subito dall\'indirizzo',x1.hash);
ok(!x1.sync&&!x1.has&&!(await visibleText(X)).includes(SECRET),'2) QR fotografato senza codice: nessuna spesa visibile, non collegato');
await shot(X,'dopo_tel_chiede_codice.png');
// ===== 3) codice sbagliato → rifiuto e attese =====
const wrong=['ABCD-EFGH-JKLM','2345-6789-ABCD','ZZZZ-YYYY-XXXX'];const msgs=[];
for(const w of wrong){await X.fill('#pairCode',w);await X.fill('#pairPass',PASS);await X.click('#pairGo');await X.waitForFunction(()=>!$('pairGo').disabled&&/sbagliat/.test($('pairMsg').textContent));msgs.push(await X.evaluate(()=>$('pairMsg').textContent))}
ok(/Codice sbagliato/.test(msgs[0])&&!/Riprova tra/.test(msgs[0])&&/Riprova tra 30 secondi/.test(msgs[2]),'3) codice sbagliato: rifiutato; dal 3° tentativo si aspetta 30 secondi',msgs[2]);
await X.fill('#pairCode',CODE);await X.click('#pairGo');await X.waitForTimeout(150);
ok(/Troppi codici sbagliati: riprova tra/.test(await X.evaluate(()=>$('pairMsg').textContent))&&await X.evaluate(()=>!sync),'3) durante l\'attesa nemmeno il codice giusto viene provato');
ok(GH.log.slice(before).filter(l=>l.dev==='estraneo').length===0,'2-3) senza il codice giusto il telefono non riesce nemmeno a contattare GitHub (il token resta cifrato)');
ok(!(await visibleText(X)).includes(SECRET)&&await X.evaluate(s=>!state.expenses.some(e=>e.note===s),SECRET),'3) nessuna spesa visibile dopo i tentativi');
await shot(X,'dopo_tel_codice_sbagliato.png');
// attesa crescente (4° errore → 1 minuto) e riavvio dell'app: l'attesa resta
await X.evaluate(()=>{const o=readJSON(PAIR_KEY);o.until=0;writeJSON(PAIR_KEY,o)});
await X.fill('#pairCode','2222-3333-4444');await X.click('#pairGo');await X.waitForFunction(()=>!$('pairGo').disabled&&/sbagliat/.test($('pairMsg').textContent));
ok(/Riprova tra 60 secondi/.test(await X.evaluate(()=>$('pairMsg').textContent)),'3) al 4° errore l\'attesa raddoppia (1 minuto)');
await X.evaluate(()=>writeJSON(PAIR_KEY,{n:0}));   // fine della prova delle attese
// codice giusto ma passphrase sbagliata
await X.fill('#pairCode',CODE.toLowerCase().replace(/-/g,' '));await X.fill('#pairPass','passphrase-sbagliata-99');await X.click('#pairGo');
await X.waitForFunction(()=>!$('pairGo').disabled&&/non riuscito/.test($('pairMsg').textContent),null,{timeout:20000});
const xm=await X.evaluate(s=>({m:$('pairMsg').textContent,sync:!!sync,has:state.expenses.some(e=>e.note===s),tok:Object.keys(localStorage).some(k=>(localStorage.getItem(k)||'').includes('FINTOtoken'))}),SECRET);
ok(/Passphrase errata/.test(xm.m)&&!xm.sync&&!xm.has&&!xm.tok,'3) QR + codice ma passphrase sbagliata: rifiutato, nessuna spesa, nessun token salvato',xm.m);
await X.context().close();

// ===== 4) il telefono dell'utente: codice giusto + passphrase → collegato =====
const B=await device(b,NEWDIR,{phone:true,name:'B'});await go(B,'#/c/'+blob);
await B.evaluate(()=>{state.expenses=[];state.incomes=[];idxValid=false;save()});
await B.fill('#pairCode',CODE);await B.fill('#pairPass',PASS);await B.click('#pairGo');
await B.waitForFunction(()=>sync&&!syncSt.busy&&!$('pairDlg').open,null,{timeout:20000});
const b1=await B.evaluate(s=>({err:syncSt.error,has:state.expenses.some(e=>e.note===s),g:sync.gistId,field:$('syncToken').value}),SECRET);
ok(!b1.err&&b1.has&&b1.g===gistA.g&&!b1.field,'4) codice giusto + passphrase: collegato al Gist indicato dal QR, spese arrivate, token mai nel campo di testo',JSON.stringify(b1));
await B.evaluate(()=>{show('dati');$('syncCard').scrollIntoView()});await shot(B,'dopo_tel_collegato.png');
// codice scaduto
const expired=await A.evaluate(async c=>sealPair({t:sync.token,g:sync.gistId,p:sync.pdfGistId,x:Date.now()-1000},c),'K7M2QX9PR4TB');
const E=await device(b,NEWDIR,{phone:true,name:'scaduto'});await go(E,'#/c/'+expired);
await E.fill('#pairCode','K7M2-QX9P-R4TB');await E.fill('#pairPass',PASS);await E.click('#pairGo');await E.waitForFunction(()=>!$('pairGo').disabled&&$('pairMsg').textContent.length>20);
ok(/scaduto/.test(await E.evaluate(()=>$('pairMsg').textContent))&&await E.evaluate(()=>!sync),'4) codice scaduto (più di 10 minuti): rifiutato');
await E.context().close();
// vecchio formato di link (token in chiaro)
const nd=dialogs.length;
const O=await device(b,NEWDIR,{phone:true,name:'link-vecchio'});
await go(O,'#/collega/'+Buffer.from(T1).toString('base64').replace(/=+$/,''));
const o1=await O.evaluate(()=>({sync:!!sync,field:$('syncToken').value,hash:location.hash,pair:$('pairDlg').open}));
ok(dialogs.slice(nd).some(d=>/versione precedente/.test(d.msg))&&!o1.sync&&!o1.field&&o1.hash==='#/dati'&&!o1.pair,'4) vecchi QR/link col token in chiaro: rifiutati con un messaggio chiaro, token non inserito e tolto dall\'indirizzo',JSON.stringify(o1));
await O.context().close();

// ===== 9) Gist alterato: AES-GCM se ne accorge, l'archivio locale resta intatto =====
{const g=GH.gists.get(gistA.g),orig=g.files['budget.enc.0'];
  const bytes=Buffer.from(orig.slice(4),'base64');bytes[bytes.length-30]^=1;g.files['budget.enc.0']=orig.slice(0,4)+bytes.toString('base64');
  const n0=await B.evaluate(()=>state.expenses.length);await B.evaluate(()=>syncNow());await waitSync(B);
  const r=await B.evaluate(()=>({err:syncSt.error,n:state.expenses.length}));
  ok(/Impossibile decifrare/.test(r.err)&&r.n===n0&&GH.gists.get(gistA.g).files['budget.enc.0']!==orig,'9) Gist modificato da altri: rifiutato (AES-GCM), nessuna scrittura sopra, archivio del telefono intatto',r.err.slice(0,60));
  g.files['budget.enc.0']=orig;await B.evaluate(()=>syncNow());await waitSync(B);
  ok(await B.evaluate(()=>!syncSt.error),'9) ripristinato il Gist, la sincronizzazione riparte da sola');}

// ===== 5) Cambia token: B continua da solo anche dopo la revoca; QR vecchio inutile =====
await A.evaluate(()=>{show('dati');document.querySelector('.syncSec').open=true;$('syncCard').scrollIntoView()});
await shot(A,'dopo_sicurezza_sync_pc.png','#syncCard');
await A.click('#btnTokChange');await A.fill('#tokNew',T2);await A.click('#tokSave');
await A.waitForFunction(()=>!$('tokDone').hidden||/non cambiato/.test($('tokMsg').textContent),null,{timeout:15000});
const a5=await A.evaluate(()=>({done:!$('tokDone').hidden,tok:sync.token===sync.token&&sync.token.slice(-1),msg:$('tokMsg').textContent}));
ok(a5.done&&a5.tok==='2'&&!!GH.gists.get(gistA.g).files['token.enc'],'5) «Cambia token»: nuovo token provato, salvato e messo cifrato nel Gist',JSON.stringify(a5));
ok(!GH.gists.get(gistA.g).files['token.enc'].includes('FINTO')&&!Buffer.from(GH.gists.get(gistA.g).files['token.enc'].slice(4),'base64').toString('latin1').includes('FINTO'),'5) nel Gist il token nuovo è cifrato');
await shot(A,'dopo_cambia_token_pc.png','#tokDlg');await A.click('#tokClose');
GH.valid.delete(T1);   // l'utente revoca il vecchio token su GitHub
await B.evaluate(()=>syncNow());await B.waitForFunction(()=>sync&&!syncSt.busy&&(sync.token.endsWith('2')||syncSt.error),null,{timeout:20000});await B.waitForTimeout(800);await waitSync(B);
const b5=await B.evaluate(()=>({err:syncSt.error,t:sync.token.slice(-1)}));
ok(!b5.err&&b5.t==='2','5) il telefono, col token vecchio revocato, prende da solo quello nuovo e continua a sincronizzare',JSON.stringify(b5));
await A.evaluate(s=>{state.expenses.push({id:'sec2',date:'2026-12-13',amount:3.5,category:'Altro',note:s+' 2',u:now()});save()},SECRET);await A.evaluate(()=>syncNow());await waitSync(A);
await B.evaluate(()=>syncNow());await waitSync(B);
ok(await B.evaluate(s=>state.expenses.some(e=>e.note===s+' 2'),SECRET),'5) dopo il cambio di token le nuove spese arrivano ancora');
// il QR vecchio, anche con il suo codice, non funziona più
const Q=await device(b,NEWDIR,{phone:true,name:'qr-vecchio'});await go(Q,'#/c/'+blob);
await Q.fill('#pairCode',CODE);await Q.fill('#pairPass',PASS);await Q.click('#pairGo');
await Q.waitForFunction(()=>!$('pairGo').disabled&&/non riuscito|scaduto/.test($('pairMsg').textContent),null,{timeout:20000});
const q5=await Q.evaluate(s=>({m:$('pairMsg').textContent,sync:!!sync,has:state.expenses.some(e=>e.note===s)}),SECRET);
ok(/Token GitHub non valido/.test(q5.m)&&!q5.sync&&!q5.has,'5) dopo «Cambia token» + revoca, il QR vecchio (anche col codice e la passphrase) non serve più',q5.m.slice(0,70));
await Q.context().close();

// ===== 7) Rinnova la cifratura =====
const nPdf=await A.evaluate(async()=>{const fid='img_s2test';await idb.put(fid,'data:image/png;base64,AAAA');state.expenses.find(e=>e.id==='sec1').receipt={fid,size:4};sync.pdfDirty=true;save();await syncNow();return sync.uploaded.length});
const link3=await (async()=>{await A.click('#btnLinkDev');await A.waitForFunction(n=>window.__qr.length>n,2);const l=await A.evaluate(()=>window.__qr.at(-1));await A.click('#linkNext');const c=await A.evaluate(()=>$('linkCode').textContent);await A.click('#linkClose');return{l,c}})();
await A.click('#btnRenew');await A.fill('#renewPass','corta');await A.fill('#renewPass2','corta');await A.click('#renewGo');await A.waitForTimeout(200);
ok(await A.evaluate(()=>$('renewDlg').open&&$('renewMsg').textContent===''),'7) rinnovo con passphrase corta: rifiutato prima di toccare qualcosa');
await A.fill('#renewPass',PASS_NEW);await A.fill('#renewPass2',PASS_NEW);await A.fill('#renewTok',T3);
await shot(A,'dopo_rinnova_pc.png','#renewDlg');
await A.click('#renewGo');await A.waitForFunction(()=>!$('renewDlg').open||/non riuscito/.test($('renewMsg').textContent),null,{timeout:30000});
const a7=await A.evaluate(()=>({open:$('renewDlg').open,msg:$('renewMsg').textContent,g:sync.gistId,p:sync.pdfGistId,t:sync.token.slice(-1),err:syncSt.error,up:sync.uploaded.length}));
ok(!a7.open&&a7.g!==gistA.g&&a7.t==='3'&&!a7.err&&!GH.gists.has(gistA.g)&&!GH.gists.has(gistA.p)&&GH.gists.has(a7.g),'7) «Rinnova la cifratura»: nuovo cloud con nuova passphrase e nuovo token, vecchi Gist eliminati',JSON.stringify(a7));
ok(a7.up===nPdf&&nPdf>=1&&Object.keys(GH.gists.get(a7.p).files).some(f=>f.startsWith('img_s2test')),'7) anche gli allegati sono nel nuovo cloud',`${a7.up} allegati`);
ok(dialogs.some(d=>d.dev==='A'&&/Cifratura rinnovata/.test(d.msg)),'7) messaggio finale con i passi per gli altri dispositivi');
// il nuovo cloud si apre con la nuova passphrase e non con la vecchia
const dec=await A.evaluate(async([np,op])=>{const g=await gh('/gists/'+sync.gistId);const salt=g.files['salt.txt'].content,txt=readChunks(g.files,'budget.enc');
  const t=async p=>{try{JSON.parse(await decrypt(txt,await deriveKey(p,salt)));return true}catch{return false}};return[await t(np),await t(op)]},[PASS_NEW,PASS]);
ok(dec[0]&&!dec[1],'7) il nuovo cloud si decifra con la nuova passphrase e NON con quella vecchia');
await B.evaluate(()=>syncNow());await waitSync(B);
ok(/ricollega/.test(await B.evaluate(()=>syncSt.error))&&await B.evaluate(s=>state.expenses.some(e=>e.note===s),SECRET),'7) il telefono collegato al cloud vecchio lo dice chiaramente e tiene i suoi dati');
const R=await device(b,NEWDIR,{phone:true,name:'qr-pre-rinnovo'});await go(R,'#/c/'+link3.l.split('#/c/')[1]);
await R.fill('#pairCode',link3.c);await R.fill('#pairPass',PASS);await R.click('#pairGo');
await R.waitForFunction(()=>!$('pairGo').disabled&&/non riuscito/.test($('pairMsg').textContent),null,{timeout:20000});
ok(await R.evaluate(()=>!sync),'7) dopo il rinnovo il QR di prima (con codice e vecchia passphrase) non collega più',await R.evaluate(()=>$('pairMsg').textContent.slice(0,70)));
await R.context().close();
// rinnovo che fallisce a metà → si torna come prima
{const gNow=await A.evaluate(()=>sync.gistId);GH.failPost=true;
  const unroute=async route=>{if(route.request().method()==='POST'&&GH.failPost&&GH.posts++>=1)return route.fulfill({status:500,body:'{}'});return route.fallback()};GH.posts=0;
  await A.context().route('https://api.github.com/gists',unroute);
  await A.click('#btnRenew');await A.fill('#renewPass','altra-frase-di-prova-55');await A.fill('#renewPass2','altra-frase-di-prova-55');await A.click('#renewGo');
  await A.waitForFunction(()=>/non riuscito/.test($('renewMsg').textContent),null,{timeout:30000});
  const r=await A.evaluate(()=>({g:sync.gistId,m:$('renewMsg').textContent}));GH.failPost=false;await A.context().unroute('https://api.github.com/gists',unroute);
  await A.click('#renewCancel');await A.evaluate(()=>syncNow());await waitSync(A);
  ok(r.g===gNow&&GH.gists.has(gNow)&&[...GH.gists.values()].filter(g=>/dati cifrati/.test(g.description)).length===1&&await A.evaluate(()=>!syncSt.error),'7) rinnovo interrotto da un errore di GitHub: tutto come prima (Gist mezzo creato eliminato, sincronizzazione ok)',r.m.slice(0,80));}

// ===== 8) nessun segreto in registro errori, diagnostica, backup, Excel, indirizzo, altri dati salvati =====
const SECRETS=[T1,T2,T3,PASS,PASS_NEW,CODE.replace(/-/g,''),CODE,CODE2];
for(const [nm,P] of [['PC',A],['telefono',B]]){
  await P.evaluate(()=>logError(new Error('prova di errore'),'test'));
  const r=await P.evaluate(async()=>{const out={};out.diag=diagReport().text;out.err=localStorage.getItem(ERR_KEY)||'';out.backup=(await backupJsonText()).text;
    out.ls=Object.keys(localStorage).filter(k=>k!==SYNC_KEY).map(k=>k+'='+localStorage.getItem(k)).join('\n');out.url=location.href;out.hist=String(history.length);
    out.html=document.documentElement.outerHTML;
    const{sheets,names}=await xlBook(()=>{});const bl=await buildXlsx(sheets,names);out.xlsx=Array.from(new Uint8Array(await bl.arrayBuffer()));return out});
  const files=unzip(Buffer.from(r.xlsx));let xl='';for(const v of files.values())xl+=v.toString('utf8');
  const where={diagnostica:r.diag,'registro errori':r.err,backup:r.backup,'altri dati salvati':r.ls,indirizzo:r.url,pagina:r.html,Excel:xl};
  const hits=Object.entries(where).flatMap(([k,v])=>leakIn(v,SECRETS).map(()=>k));
  ok(!hits.length&&xl.length>1000,`8) ${nm}: nessun token, passphrase o codice in diagnostica, registro errori, backup, Excel, indirizzo, pagina, altri dati salvati`,hits.join(', '));
}
// le richieste con il token vanno solo a api.github.com
const sent=[A,B].flatMap(P=>P.context().reqs).filter(r=>!/^https:\/\/api\.github\.com\//.test(r.url)&&SECRETS.some(s=>r.url.includes(s)||r.h.includes(s)));
ok(!sent.length,'8) token e passphrase non vengono mai mandati a indirizzi diversi da api.github.com',sent.map(r=>r.url).join(' '));
ok(![A,B].some(P=>P.context().reqs.some(r=>/^https:\/\/api\.github\.com\//.test(r.url)&&r.url.includes('ghp_'))),'8) il token non finisce mai nell\'indirizzo delle richieste (solo nell\'intestazione Authorization)');
ok(!A.errs.length&&!B.errs.length,'nessun errore JavaScript in pagina',[...A.errs,...B.errs].slice(0,2).join(' | '));
await b.close();
console.log(bad?`\n${bad} controlli FALLITI`:'\nTUTTO OK');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
