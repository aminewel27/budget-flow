// R1 · Sicurezza da attaccante dopo la rotazione del token (revisione affidabilità 2026.12.73).
// GitHub SIMULATO (Playwright route, nessuna chiamata di rete reale), token e passphrase INVENTATI, solo dati inventati.
// Uso: node dev/tests/t_r1_sicurezza.js   (DIR=/altra/copia per provare un'altra versione, es. panel73/old: «prima»)
// Controlla:
//  1) token revocato senza token nuovo nel Gist: le richieste a GitHub rallentano (niente richiesta ogni 20 s per ore), messaggio chiaro
//  2) token revocato PRIMA di «Cambia token» sull'altro dispositivo: questo dispositivo prende il token nuovo da solo, senza ricaricare
//  3) due dispositivi che cambiano token insieme: alla fine usano lo stesso token, che è anche quello nel Gist
//  4) Gist eliminato / passphrase sbagliata: messaggio chiaro, nessuna scrittura, dati locali intatti, richieste rallentate
//  5) token scaduto ovunque: «Cambia token» sul dispositivo lo ripara; il dispositivo di prima continua
//  6) app bloccata col PIN: widget «Oggi» (?view=oggi), messaggio dal promemoria, stampa, Condividi → nessun importo nella pagina
//  7) pacchetto del QR: frammento tolto dall'indirizzo, nessun segreto in titolo, registro errori, rapporto
//  8) formato BF3 (dati autenticati con il nome del file): letto da questa versione; i file scambiati vengono rifiutati
const {chromium,devices}=require('playwright');
const fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..');
const DIR=process.env.DIR?path.resolve(process.env.DIR):ROOT;
const ORIGIN='https://bf.test';
let bad=0;const ok=(c,n,x='')=>{console.log((c?'OK   ':'FAIL ')+n+(x?'  '+x:''));if(!c)bad++};
const T1='ghp_FINTOtokenR1uno00000000000000000000001',T2='ghp_FINTOtokenR1due00000000000000000000002',T3='ghp_FINTOtokenR1tre00000000000000000000003',T4='ghp_FINTOtokenR1quattro000000000000000004';
const PASS='girasole-tavolo-pioggia-31';
const SECRET='Spesa inventata R1 QWZ',AMOUNT='1.234,56';

// ---------- GitHub simulato (in memoria, condiviso tra i "dispositivi") ----------
const GH={valid:new Set([T1,T2,T3,T4]),gists:new Map(),seq:0,log:[],delay:null};
const ghJson=(route,status,body)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:body===undefined?'':JSON.stringify(body)});
async function ghRoute(route,dev){
  const req=route.request(),u=new URL(req.url()),m=req.method(),auth=(req.headers().authorization||'').replace(/^Bearer /,'');
  if(m==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
  GH.log.push({dev,m,p:u.pathname,auth});
  {const d=GH.delay&&GH.delay(dev,m,u.pathname,req);if(d)await new Promise(r=>setTimeout(r,d))}   // per decidere l'ordine di arrivo di due richieste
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
const dialogs=[];
async function device(b,name,{phone=false,clock=false,storageState}={}){
  const c=await b.newContext({...(phone?devices['Pixel 7']:{viewport:{width:1280,height:860}}),serviceWorkers:'block',...(storageState?{storageState}:{})});
  await c.route('**/*',async route=>{const u=new URL(route.request().url());
    if(u.origin===ORIGIN){const f=path.join(DIR,decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
      if(fs.existsSync(f)&&fs.statSync(f).isFile()){const ext=path.extname(f);return route.fulfill({status:200,body:fs.readFileSync(f),contentType:{'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'}[ext]||'application/octet-stream'})}
      return route.fulfill({status:404,body:''})}
    if(u.host==='api.github.com')return ghRoute(route,name);
    return route.abort()});
  await c.addInitScript(()=>{if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,syncSnooze:Date.now()+9e9}))});
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  p.on('dialog',d=>{dialogs.push({dev:name,type:d.type(),msg:d.message()});d.accept()});
  if(clock)await p.clock.install();
  p.dev=name;return p;
}
async function go(p,q=''){
  await p.goto(ORIGIN+'/index.html'+q);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&(document.getElementById('boot').hidden||document.documentElement.classList.contains('lockedApp')));
  await p.waitForTimeout(300);
}
const idle=p=>p.waitForFunction(()=>!syncSt.busy,null,{timeout:60000});
async function connect(p){
  await p.evaluate(()=>{if(!state.expenses.some(e=>e.id==='r1a')){state.expenses=[];state.incomes=[];save()}show('dati')});await p.fill('#syncToken',T1);await p.fill('#syncPass',PASS);await p.click('#btnConnect');
  await p.waitForFunction(()=>sync&&sync.lastSyncAt&&!syncSt.busy,null,{timeout:60000});
}
// fa passare il tempo (orologio finto dell'app) a passi, lasciando finire le richieste: simula «minuti» in pochi secondi
async function pass(p,ms,step=5000){for(let t=0;t<ms;t+=step){await p.clock.fastForward(step);await p.waitForTimeout(120);await idle(p).catch(()=>{})}}
const reqs=dev=>GH.log.filter(r=>r.dev===dev);
const gistToken=async(p,gid)=>p.evaluate(async e=>{try{return JSON.parse(await decrypt(e)).t}catch{return null}},GH.gists.get(gid).files['token.enc']||'');

(async()=>{
const b=await chromium.launch();
console.log('Copia provata: '+DIR);

// ===== preparazione: A (PC) crea il cloud con una spesa, B (telefono) si collega =====
const A=await device(b,'A',{clock:true});await go(A);
await A.evaluate(([s])=>{state.expenses.push({id:'r1a',date:'2026-12-10',amount:1234.56,category:'Altro',note:s,u:now()});save()},[SECRET]);
await connect(A);
const gid=await A.evaluate(()=>sync.gistId);
const B=await device(b,'B',{phone:true,clock:true});await go(B);await connect(B);
ok(await B.evaluate(s=>state.expenses.some(e=>e.note===s),SECRET),'preparazione: B collegato riceve la spesa di A');

// ===== 1) token revocato, nessun token nuovo: niente raffica di richieste =====
GH.valid.delete(T1);
GH.log.length=0;
await pass(B,10*60e3);
const n1=reqs('B').length,e1=await B.evaluate(()=>syncSt.error);
ok(n1<=14,'1) token revocato: in 10 minuti B fa poche richieste a GitHub (riprova sempre più di rado)',`${n1} richieste`);
ok(/Cambia token/.test(e1),'1) messaggio chiaro con il rimedio («Cambia token»)',e1.slice(0,90));
ok(await B.evaluate(s=>state.expenses.some(e=>e.note===s),SECRET),'1) i dati di B restano');
GH.log.length=0;await B.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());show('dati')});await B.click('#btnSyncNow');await idle(B);
ok(reqs('B').length>=1,'1) «Sincronizza ora» durante l\'attesa riprova subito');
GH.log.length=0;await B.clock.fastForward(31000);await B.evaluate(()=>{autoSync('vis')});await B.waitForTimeout(200);await idle(B);
ok(reqs('B').length>=1,'1) tornando sull\'app (dopo 30 s) riprova subito');

// ===== 2) «Cambia token» su A DOPO la revoca: B lo prende da solo, senza ricaricare =====
await A.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());show('dati')});
await A.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true)});
await A.click('#btnTokChange');await A.fill('#tokNew',T2);await A.click('#tokSave');
await A.waitForFunction(t=>sync.token===t,T2,{timeout:60000});await idle(A);
await B.evaluate(s=>{state.expenses.push({id:'r1b',date:'2026-12-11',amount:7.5,category:'Altro',note:s,u:now()});save()},'dal telefono R1');
await pass(B,6*60e3);
const s2=await B.evaluate(()=>({tok:sync.token,err:syncSt.error}));
ok(s2.tok===T2&&!s2.err,'2) B (token revocato prima del cambio) prende da solo il token nuovo entro qualche minuto, senza ricaricare',JSON.stringify({tok:s2.tok&&s2.tok.slice(0,18),err:s2.err.slice(0,60)}));
await A.evaluate(()=>syncNow());await idle(A);
ok(await A.evaluate(()=>state.expenses.some(e=>e.note==='dal telefono R1')),'2) la spesa fatta su B nel frattempo arriva ad A');

// ===== 3) due dispositivi cambiano token insieme =====
await Promise.all([A,B].map(p=>p.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());show('dati');document.querySelectorAll('details').forEach(d=>d.open=true)})));
await A.click('#btnTokChange');await A.fill('#tokNew',T3);
await B.click('#btnTokChange');await B.fill('#tokNew',T4);
// il caso difficile: B cambia per ultimo (orario più recente) ma la scrittura di A arriva a GitHub dopo quella di B
GH.delay=(dev,m,p,req)=>dev==='B'&&p==='/user'?400:dev==='A'&&m==='PATCH'&&/token\.enc/.test(req.postData()||'')?2500:0;
await Promise.all([A.click('#tokSave'),B.click('#tokSave')]);
await A.waitForFunction(t=>sync.token===t,T3,{timeout:60000});await B.waitForFunction(t=>sync.token===t,T4,{timeout:60000});
GH.delay=null;
for(let i=0;i<4;i++){for(const p of[A,B]){await p.evaluate(()=>syncNow());await idle(p)}}
const tA=await A.evaluate(()=>sync.token),tB=await B.evaluate(()=>sync.token),tG=await gistToken(A,gid);
ok(tA===tB&&tB===tG,'3) cambio contemporaneo su due dispositivi: alla fine entrambi usano lo stesso token, quello nel Gist',[tA,tB,tG].map(t=>t&&t.slice(-4)).join(' / '));
// l'utente revoca i token vecchi tenendo quello mostrato: tutto continua
for(const t of[T2,T3,T4])if(t!==tG)GH.valid.delete(t);
await A.evaluate(()=>syncNow());await idle(A);await B.evaluate(()=>syncNow());await idle(B);
ok(!(await A.evaluate(()=>syncSt.error))&&!(await B.evaluate(()=>syncSt.error)),'3) revocati gli altri token, entrambi continuano a sincronizzare');

// ===== 4) passphrase sbagliata su un dispositivo e Gist eliminato =====
{
  const good=await B.evaluate(()=>sync.key);
  await B.evaluate(()=>{sync.key=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));sync.etag=null;writeJSON(SYNC_KEY,sync)});
  const before=JSON.stringify(GH.gists.get(gid).files);GH.log.length=0;
  await B.evaluate(()=>syncNow());await idle(B);
  await pass(B,10*60e3);
  const e=await B.evaluate(()=>syncSt.error),w=reqs('B').filter(r=>r.m!=='GET').length,n=reqs('B').length;
  ok(/decifrare/.test(e)&&w===0&&JSON.stringify(GH.gists.get(gid).files)===before,'4) chiave sbagliata: messaggio chiaro, nessuna scrittura nel cloud',e.slice(0,70));
  ok(n<=14,'4) chiave sbagliata: in 10 minuti poche richieste (non scarica tutto ogni 20 s)',`${n} richieste`);
  await B.evaluate(k=>{sync.key=k;writeJSON(SYNC_KEY,sync)},good);await B.evaluate(()=>syncNow());await idle(B);
  ok(!(await B.evaluate(()=>syncSt.error)),'4) chiave giusta di nuovo: riparte da solo');
  // Gist eliminato (es. da gist.github.com)
  const saved=GH.gists.get(gid);GH.gists.delete(gid);GH.log.length=0;
  await B.evaluate(()=>{sync.etag=null;syncNow()});await idle(B);await pass(B,10*60e3);
  const e4=await B.evaluate(()=>syncSt.error),n4=reqs('B').length;
  ok(/non trovati/.test(e4)&&await B.evaluate(s=>state.expenses.some(x=>x.note===s),SECRET),'4) Gist eliminato: messaggio chiaro, dati del telefono intatti',e4.slice(0,60));
  ok(n4<=14,'4) Gist eliminato: poche richieste in 10 minuti',`${n4} richieste`);
  GH.gists.set(gid,saved);
  await B.evaluate(()=>{window.dispatchEvent(new Event('online'))});await idle(B);
  ok(!(await B.evaluate(()=>syncSt.error)),'4) Gist ripristinato: torna online e riparte subito');
}

// ===== 5) token scaduto ovunque → «Cambia token» su B ripara anche A =====
{
  const cur=await B.evaluate(()=>sync.token);GH.valid.delete(cur);GH.valid.add(T1);   // T1 rimesso valido = «token nuovo» appena creato
  for(const p of[A,B]){await p.evaluate(()=>syncNow());await idle(p)}
  ok(/Cambia token/.test(await A.evaluate(()=>syncSt.error)),'5) token scaduto: A spiega cosa fare');
  await B.evaluate(()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());show('dati');document.querySelectorAll('details').forEach(d=>d.open=true)});
  await B.click('#btnTokChange');await B.fill('#tokNew',T1);await B.click('#tokSave');
  await B.waitForFunction(t=>sync.token===t,T1,{timeout:60000});await idle(B);
  await pass(A,6*60e3);
  const r=await A.evaluate(()=>({t:sync.token,e:syncSt.error}));
  ok(r.t===T1&&!r.e,'5) A prende da solo il token nuovo messo da B',JSON.stringify({e:r.e.slice(0,60)}));
}

// ===== 6) app bloccata col PIN: nessun importo nella pagina anche dai percorsi «laterali» =====
{
  const C=await device(b,'C',{phone:true});await go(C);
  await C.evaluate(async([s])=>{state.expenses=[{id:'r1c',date:todayStr(),amount:1234.56,category:'Altro',note:s,u:now()}];state.incomes=[];save();await flushSave();
    const salt=b64e(crypto.getRandomValues(new Uint8Array(16)));local.lock={hash:await pinHash('2468',salt),salt,len:4,fails:0,until:0,timeout:0};saveLocal()},[SECRET]);
  const leak=async()=>C.evaluate(([s,a])=>{const h=document.documentElement.outerHTML,t=document.body.innerText+document.title;return[s,a,'1234.56','1234,56'].filter(x=>h.includes(x)||t.includes(x))},[SECRET,AMOUNT]);
  for(const q of['?view=oggi','?do=add','?do=share','#/mov','?do=photo']){
    await C.goto(ORIGIN+'/index.html'+q);await C.waitForFunction(()=>typeof state!=='undefined'&&state&&document.documentElement.classList.contains('lockedApp'));await C.waitForTimeout(500);
    const l=await leak();ok(!l.length,`6) avvio con PIN da ${q}: nessuna spesa o importo nella pagina`,l.join(','));
  }
  // sbloccato nel widget «Oggi», poi l'app va in sottofondo (blocco subito) e torna: niente dati
  await C.goto(ORIGIN+'/index.html?view=oggi');await C.waitForFunction(()=>typeof state!=='undefined'&&state&&document.documentElement.classList.contains('lockedApp'));
  for(const k of'2468')await C.evaluate(k=>lockKey(k),k);await C.waitForTimeout(400);
  ok((await C.evaluate(()=>document.body.innerText)).includes('1.234,56'),'6) sbloccato: il widget «Oggi» mostra la spesa (controllo della prova)');
  await C.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});Object.defineProperty(document,'hidden',{value:false,configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
  await C.waitForTimeout(1600);
  let l=await leak();ok(!l.length,'6) widget «Oggi» in sottofondo e di nuovo davanti: bloccato, nessun importo nella pagina',l.join(','));
  // messaggio «aggiungi» dal promemoria e stampa mentre è bloccata
  await C.evaluate(()=>{try{show('dash');setKind('exp');openAdd()}catch{}});await C.waitForTimeout(300);
  await C.emulateMedia({media:'print'});l=await leak();await C.emulateMedia({media:'screen'});
  ok(!l.length&&await C.evaluate(()=>!document.querySelector('dialog[open]:not(#lockScr dialog)')),'6) promemoria «aggiungi» e stampa con l\'app bloccata: nessuna finestra, nessun importo',l.join(','));
  ok(!C.errs.length,'6) nessun errore JavaScript (blocco)',C.errs.slice(0,2).join(' | '));
  await C.context().close();
}

// ===== 9) codice di collegamento preparato da un estraneo (link + codice mandati per farti collegare al SUO Gist vuoto) =====
{
  const TA='ghp_FINTOtokenR1estraneo0000000000000009';GH.valid.add(TA);
  const ag='gatt0001',ap='gatt0002';
  GH.gists.set(ag,{id:ag,description:'Budget Flow — dati cifrati (non modificare)',files:{'README.md':'x','salt.txt':'c2FsZS1maW50by1SMS0xMjM0NQ=='}});
  GH.gists.set(ap,{id:ap,description:'x',files:{}});
  const desc=await A.evaluate(()=>MAIN_DESC);GH.gists.get(ag).description=desc;
  const code='R1R1R1R1R1R1'.replace(/1/g,'7');
  const blob=await A.evaluate(([t,g,pp,c])=>sealPair({t,g,p:pp,x:Date.now()+6e5},c),[TA,ag,ap,code]);
  const V=await device(b,'V',{phone:true});await go(V);
  await V.evaluate(s=>{state.expenses=[{id:'r1v',date:'2026-12-12',amount:99.99,category:'Altro',note:s,u:now()}];state.incomes=[];save()},SECRET);
  GH.log.length=0;
  await V.evaluate(h=>{location.hash=h},'#/c/'+blob);await V.waitForSelector('#pairDlg[open]');
  await V.waitForTimeout(300);await V.fill('#pairCode',code);await V.fill('#pairPass',PASS);await V.click('#pairGo');
  await V.waitForFunction(()=>!$('pairGo').disabled&&(!$('pairDlg').open||/non riuscito|annullato|sbagliat/.test($('pairMsg').textContent)),null,{timeout:90000}).catch(async e=>{console.log('FAIL 9) attesa finita: '+JSON.stringify(await V.evaluate(()=>({go:$('pairGo').disabled,dlg:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),msg:$('pairMsg').textContent,code:$('pairCode').value.length,busy:syncSt.busy}))));throw e});await V.waitForTimeout(1500);
  const r=await V.evaluate(()=>({msg:$('pairMsg').textContent,sync:!!sync}));
  const wrote=reqs('V').filter(x=>x.m!=='GET');
  ok(!r.sync&&/vuoto/.test(r.msg)&&!wrote.length&&!Object.keys(GH.gists.get(ag).files).some(f=>f.startsWith('budget.enc')),
    '9) codice di un estraneo che punta a un cloud vuoto: rifiutato, nessuna spesa caricata nel suo Gist',r.msg.slice(0,80)+' · scritture: '+wrote.length);
  ok(!V.errs.length,'9) nessun errore JavaScript',V.errs.join('|'));
  await V.context().close();
}

// ===== 7) segreti: indirizzo, titolo, registro errori, rapporto =====
{
  const all=[T1,T2,T3,T4,PASS];
  for(const p of[A,B]){
    const r=await p.evaluate(()=>({url:location.href,title:document.title,err:localStorage.getItem('budget_flow_errors_v1')||'',diag:diagReport().text,body:document.body.innerText}));
    const leak=all.filter(s=>Object.values(r).some(v=>String(v).includes(s)));
    ok(!leak.length,`7) ${p.dev}: nessun token o passphrase in indirizzo, titolo, registro errori, rapporto, pagina`,leak.map(x=>x.slice(0,10)).join(','));
  }
}

// ===== 8) formato BF3: nome del file legato al contenuto =====
{
  const r=await A.evaluate(async()=>{
    if(typeof encrypt!=='function')return null;
    const out={};
    try{const x=await encrypt('foto-uno',undefined,{name:'img_a_1',v3:true});out.tag=x.slice(0,4);out.same=await decrypt(x,undefined,'img_a_1')==='foto-uno';
      try{await decrypt(x,undefined,'img_b_2');out.swap='letto'}catch{out.swap='rifiutato'}}catch(e){out.err=String(e.message)}
    // BF2 di sempre: ancora letto (anche passando il nome)
    const y=await encrypt('vecchio');out.bf2=y.slice(0,4)==='BF2:'&&await decrypt(y,undefined,'qualunque')==='vecchio';
    return out});
  ok(r&&r.tag==='BF3:'&&r.same&&r.swap==='rifiutato','8) BF3: allegato letto col suo nome, rifiutato se scambiato con un altro',JSON.stringify(r));
  ok(r&&r.bf2,'8) BF2 (formato scritto oggi, letto dalle versioni precedenti): invariato');
}

const errs=[A,B].flatMap(p=>p.errs);
ok(!errs.length,'nessun errore JavaScript',errs.slice(0,3).join(' | '));
await b.close();
console.log(bad?`\n${bad} controlli FALLITI`:'\nTUTTO OK');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
