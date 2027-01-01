// Giudice 74 · revisione AFFIDABILITÀ: percorsi completi con le correzioni R1–R7 unite (solo dati inventati, nessuna rete reale).
//  A) primo avvio e uso quotidiano: app vuota, spesa aggiunta dal pannello, ricarica, normalize stabile, importi enormi
//  B) due dispositivi con GitHub SIMULATO: modifiche incrociate, modifica DURANTE la sincronizzazione (niente perso, niente doppio
//     invio), errore fisso + modifica (la modifica riparte subito nonostante l'attesa), «Cambia token» con il vecchio revocato
//     (l'altro dispositivo prende il nuovo da solo), id mancanti uguali sui due dispositivi senza fondere spese diverse
//  C) backup completo / protetto → ripristino dal file su un altro dispositivo: stessi dati, file dei Documenti compresi
//  D) Excel: validatore delle regole di Excel + LibreOffice (se c'è) 0 errori e ogni formula = valore dell'app; nomi visibili intatti
//  E) importazione CSV: «-2,50» senza virgolette, meno tipografico, anno a due cifre, Annulla e reimportazione
//  F) PIN: nessun importo nella pagina da bloccata, sblocco; tasto Indietro: chiude la finestra, poi torna alla scheda di prima
//  G) aggiornamento dalla versione di prima con il service worker VERO (copia OLD, ../old o l'ultima versione in git; altrimenti
//     saltato): dati intatti, pagina e codice nuovi, senza rete si apre la nuova
// Uso: node dev/tests/t_g74_giudice.js   (DIR=/altra/copia; OLD=/copia/vecchia per G)
const {chromium,devices}=require('playwright');
const fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');
const ROOT=path.resolve(__dirname,'../..');
const DIR=process.env.DIR?path.resolve(process.env.DIR):ROOT;
const {gen}=require('./gen');const X=require('./xl_tools');const {check}=require('./xlsx_check');const {start,bump}=require('./pwa_srv');
const ORIGIN='https://bf.test';
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'bf_g74_'));process.on('exit',()=>{try{fs.rmSync(TMP,{recursive:true,force:true})}catch{}});
let bad=0;const ok=(c,n,x='')=>{console.log((c?'OK   ':'FAIL ')+n+(x&&!c?'  '+String(x).slice(0,400):''));if(!c)bad++};
const T1='ghp_FINTOtokenG74uno0000000000000000000001',T2='ghp_FINTOtokenG74due0000000000000000000002';
const PASS='lampione-quaderno-salvia-74';

// ---------- GitHub simulato (in memoria, condiviso tra i dispositivi) ----------
const GH={valid:new Set([T1,T2]),gists:new Map(),seq:0,log:[],delay:null};
const ghJson=(route,status,body)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:body===undefined?'':JSON.stringify(body)});
async function ghRoute(route,dev){
  const req=route.request(),u=new URL(req.url()),m=req.method(),auth=(req.headers().authorization||'').replace(/^Bearer /,'');
  if(m==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
  GH.log.push({dev,m,p:u.pathname,auth,t:Date.now()});
  {const d=GH.delay&&GH.delay(dev,m,u.pathname);if(d)await new Promise(r=>setTimeout(r,d))}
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
const TYPES={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
async function device(b,name,{phone=false}={}){
  const c=await b.newContext({...(phone?devices['Pixel 7']:{viewport:{width:1280,height:860}}),serviceWorkers:'block',acceptDownloads:true});
  await c.route('**/*',async route=>{const u=new URL(route.request().url());
    if(u.origin===ORIGIN){const f=path.join(DIR,decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
      if(fs.existsSync(f)&&fs.statSync(f).isFile())return route.fulfill({status:200,body:fs.readFileSync(f),contentType:TYPES[path.extname(f)]||'application/octet-stream'});
      return route.fulfill({status:404,body:''})}
    if(u.host==='api.github.com')return ghRoute(route,name);
    return route.abort()});
  await c.addInitScript(()=>{if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,syncSnooze:Date.now()+9e9,instSnooze:Date.now()+9e9}))});
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());p.dev=name;return p;
}
async function go(p,q=''){
  await p.goto(ORIGIN+'/index.html'+q);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&(document.getElementById('boot').hidden||document.documentElement.classList.contains('lockedApp')),null,{timeout:30000});
  await p.waitForTimeout(300);
}
const idle=p=>p.waitForFunction(()=>!syncSt.busy,null,{timeout:90000});
const settle=async p=>{for(let i=0;i<4;i++){await idle(p);await p.waitForTimeout(400)}await idle(p)};
const syncDone=async p=>{await p.evaluate(()=>syncNow());await settle(p)};
const sharedText=p=>p.evaluate(()=>stable(shared(state)));
const cloud=async(p)=>p.evaluate(async t=>JSON.parse(await decrypt(t,undefined,'budget.enc')),readGist(p));
function readGist(p){const g=GH.gists.get(p.gid);const f=Object.keys(g.files).filter(k=>/^budget\.enc/.test(k)).sort();return f.map(k=>g.files[k]).join('')}

(async()=>{
const b=await chromium.launch();
console.log('Copia provata: '+DIR);

// ===================== A) primo avvio e uso quotidiano =====================
{const p=await device(b,'A0',{phone:true});await go(p);
  const s0=await p.evaluate(()=>({n:state.expenses.length,boot:document.getElementById('boot').hidden}));
  ok(s0.boot&&!p.errs.length,'A1) primo avvio: app aperta senza errori',JSON.stringify(s0)+p.errs.join(' | '));
  await p.evaluate(()=>{state.expenses=[];state.incomes=[];idxValid=false;save()});
  await p.evaluate(()=>openAdd());await p.waitForTimeout(300);await p.fill('#aAmount','12,50');await p.click('#btnAdd');await p.waitForTimeout(300);
  await p.evaluate(()=>flushSave());await p.waitForTimeout(300);
  await go(p);
  ok(await p.evaluate(()=>state.expenses.filter(e=>e.amount===12.5).length)===1,'A2) spesa aggiunta dal pannello «+»: c\'è (una sola) dopo aver riaperto l\'app');
  const r=await p.evaluate(d=>{const a=normalize(d),b2=normalize(JSON.parse(JSON.stringify(a)));
    // id mancanti: deterministici (uguali su ogni apertura), due spese DIVERSE senza id restano due, due IDENTICHE restano due
    const raw={expenses:[{date:'2026-12-01',amount:5,category:'Bar',note:'caffè'},{date:'2026-12-01',amount:6,category:'Bar',note:'caffè'},{date:'2026-12-02',amount:9,category:'Bar',note:'x'},{date:'2026-12-02',amount:9,category:'Bar',note:'x'}]};
    const n1=normalize(structuredClone(raw)).expenses.map(e=>e.id),n2=normalize(structuredClone(raw)).expenses.map(e=>e.id);
    const m=mergeStates(normalize(structuredClone(raw)),normalize(structuredClone(raw)));
    // importi grandi ma legittimi accettati, infiniti rifiutati
    const big=normalize({expenses:[{id:'b1',date:'2026-12-03',amount:999999.99,category:'Casa'},{id:'b2',date:'2026-12-03',amount:'1e309',category:'Casa'}],salary:{'2026-12':250000},loans:[{id:'l1',name:'Prova',P:850000,tan:3,n:360,start:'2026-01-15'}]});
    return{stable:stable(a)===stable(b2),ids:JSON.stringify(n1)===JSON.stringify(n2)&&new Set(n1).size===4,merged:m.expenses.length,
      big:big.expenses.map(e=>e.id).join(','),sal:big.salary['2026-12'],loan:big.loans.length,pn:[parseNum('999.999,99'),parseNum('9'.repeat(400))].join('|')}},gen());
  ok(r.stable,'A3) normalize stabile sull\'archivio inventato di 11.000 spese');
  ok(r.ids&&r.merged===4,'A4) spese senza id: id uguali a ogni apertura, nessuna fusione di spese diverse né moltiplicazione all\'unione',JSON.stringify(r));
  ok(r.big==='b1'&&r.sal===250000&&r.loan===1&&r.pn==='999999.99|NaN','A5) importi grandi ma veri accettati (999.999,99 €, stipendio 250.000, mutuo 850.000), infiniti rifiutati',JSON.stringify(r));
  ok(!p.errs.length,'A6) nessun errore',p.errs.join(' | '));
  await p.context().close()}

// ===================== B) due dispositivi =====================
const A=await device(b,'A'),B=await device(b,'B',{phone:true});
{await go(A);await go(B);
  await A.evaluate(()=>{state.expenses=[{id:'gA1',date:'2026-12-10',amount:40,category:'Altro',note:'spesa A1',u:now()},{id:'gA2',date:'2026-12-11',amount:15,category:'Altro',note:'spesa A2',u:now()}];state.incomes=[];idxValid=false;save()});
  await B.evaluate(()=>{state.expenses=[];state.incomes=[];idxValid=false;save()});
  for(const p of[A,B]){await p.evaluate(()=>show('dati'));await p.fill('#syncToken',T1);await p.fill('#syncPass',PASS);await p.click('#btnConnect');
    await p.waitForFunction(()=>sync&&sync.lastSyncAt&&!syncSt.busy,null,{timeout:90000});p.gid=await p.evaluate(()=>sync.gistId)}
  ok(A.gid===B.gid&&await B.evaluate(()=>state.expenses.some(e=>e.id==='gA1')),'B1) B collegato con la passphrase riceve le spese di A');
  // modifiche incrociate: B cambia l'importo di gA1, A elimina gA2 e ne aggiunge una
  await B.evaluate(()=>{const e=state.expenses.find(x=>x.id==='gA1');e.amount=44;e.u=nowFor(e);save()});
  await A.evaluate(()=>{removeItem('gA2',true);state.expenses.push({id:'gA3',date:'2026-12-12',amount:7,category:'Altro',note:'spesa A3',u:now()});idxValid=false;save()});
  await syncDone(B);await syncDone(A);await syncDone(B);
  const [ta,tb]=[await sharedText(A),await sharedText(B)];
  const ea=await A.evaluate(()=>state.expenses.map(e=>e.id+':'+e.amount).sort().join(','));
  ok(ta===tb&&ea==='gA1:44,gA3:7','B2) modifica su B + eliminazione e aggiunta su A: stessi dati sui due dispositivi',ea);
  // modifica fatta MENTRE la sincronizzazione aspetta GitHub: non si perde, arriva nel cloud e sull'altro, un solo invio per giro
  GH.delay=(dev,m)=>dev==='A'&&m==='GET'?900:0;GH.log.length=0;
  await A.evaluate(()=>{state.expenses.push({id:'gA4',date:'2026-12-13',amount:3,category:'Altro',note:'prima',u:now()});idxValid=false;markDirty();persist()});
  await A.evaluate(()=>{syncNow()});await A.waitForTimeout(300);
  await A.evaluate(()=>{state.expenses.push({id:'gA5',date:'2026-12-13',amount:4,category:'Altro',note:'durante',u:now()});idxValid=false;save()});
  await settle(A);await A.waitForTimeout(2500);await settle(A);GH.delay=null;
  const c=await cloud(A),patches=GH.log.filter(r=>r.dev==='A'&&r.m==='PATCH').length;
  ok(c.expenses.some(e=>e.id==='gA5')&&c.expenses.some(e=>e.id==='gA4')&&await A.evaluate(()=>state.expenses.some(e=>e.id==='gA5')),'B3) spesa aggiunta durante la sincronizzazione: resta qui e arriva nel cloud');
  ok(patches>=1&&patches<=3,'B4) nessuna raffica di invii (scritture nel cloud: '+patches+')',patches);
  await syncDone(B);ok(await B.evaluate(()=>state.expenses.filter(e=>e.id==='gA5').length)===1,'B5) l\'altro dispositivo la riceve una sola volta');
  // token revocato senza sostituto: errore; poi una MODIFICA riprova subito (l'attesa crescente vale solo per i controlli automatici)
  GH.valid.delete(T1);await syncDone(A);
  const e1=await A.evaluate(()=>({err:syncSt.error,next:syncSt.nextAt>Date.now()}));
  GH.log.length=0;await A.evaluate(()=>{state.expenses.push({id:'gA6',date:'2026-12-14',amount:6,category:'Altro',note:'con errore',u:now()});idxValid=false;save()});
  await A.waitForTimeout(2600);await idle(A);
  ok(!!e1.err&&e1.next&&GH.log.some(r=>r.dev==='A'),'B6) token revocato: errore chiaro, attesa crescente, ma una modifica riprova subito',JSON.stringify(e1));
  await A.evaluate(()=>autoSync());await A.waitForTimeout(200);
  const nA=()=>GH.log.filter(r=>r.dev==='A').length,nAuto=nA();await A.evaluate(()=>{syncSt.lastAuto=0;autoSync()});await A.waitForTimeout(500);await idle(A);
  ok(nA()===nAuto,'B7) durante l\'attesa il controllo automatico non ripete la richiesta');
  // 85: B prova subito prima del cambio (come fa da solo ogni 20 s): poi «Sincronizza ora» deve prendere il token nuovo senza aspettare un minuto
  await syncDone(B);
  // «Cambia token» su A (il vecchio è già revocato): B prende il nuovo da solo e le spese ripartono nei due versi
  await A.evaluate(()=>openTokDlg());await A.fill('#tokNew',T2);await A.evaluate(()=>changeToken());
  await A.waitForFunction(()=>sync.token&&!syncSt.busy&&!$('tokDone').hidden,null,{timeout:60000});await A.evaluate(()=>$('tokDlg').close());await settle(A);await syncDone(A);
  await B.evaluate(()=>{state.expenses.push({id:'gB1',date:'2026-12-15',amount:8,category:'Altro',note:'dal telefono',u:now()});idxValid=false;save()});
  await B.waitForTimeout(3200);await settle(B);await B.evaluate(()=>syncNow(true));await settle(B);await syncDone(B);await syncDone(A);
  const tokB=await B.evaluate(()=>sync.token===null?null:sync.token.slice(-4));
  ok(tokB===T2.slice(-4)&&await A.evaluate(()=>state.expenses.some(e=>e.id==='gB1'))&&await B.evaluate(()=>state.expenses.some(e=>e.id==='gA6')),'B8) vecchio token revocato prima del cambio: il telefono prende il nuovo da solo, le spese passano nei due versi','token B …'+tokB);
  ok(await sharedText(A)===await sharedText(B),'B9) alla fine i due dispositivi hanno gli stessi dati');
  ok(!A.errs.length&&!B.errs.length,'B10) nessun errore',A.errs.concat(B.errs).join(' | '))}

// ===================== C) backup e ripristino =====================
{const PDF='data:application/pdf;base64,'+Buffer.from('%PDF-1.4\n% file inventato G74\n').toString('base64');
  await A.evaluate(async pdf=>{await idb.put('pdf_doc_g74',pdf);state.docs.push({id:'dg74',title:'Garanzia inventata',type:'altro',date:'2026-12-01',expiry:'',exp:'',note:'',u:now(),file:{fid:'pdf_doc_g74',size:40,name:'garanzia.pdf',mime:'application/pdf'}});save()},PDF);
  const dl=async fn=>{const [d]=await Promise.all([A.waitForEvent('download'),A.evaluate(fn)]);const f=path.join(TMP,d.suggestedFilename());await d.saveAs(f);return f};
  const fFull=await dl(()=>downloadJson(false));const fProt=await dl(()=>downloadJson(false,'pioggia-lenta-matita'));
  const ref=await A.evaluate(()=>stable({...shared(state),docs:state.docs.map(({u,...d})=>d)}));
  const txt=fs.readFileSync(fFull,'utf8'),j=JSON.parse(txt);
  ok(j.docs.some(d=>d.file&&d.file.data===PDF)&&JSON.parse(fs.readFileSync(fProt,'utf8')).data&&!fs.readFileSync(fProt,'utf8').includes('spesa A1'),'C1) backup completo con il file dei Documenti; backup protetto senza testo in chiaro');
  for(const[f,label,pw]of[[fFull,'completo',null],[fProt,'protetto','pioggia-lenta-matita']]){
    const C=await device(b,'C'+label);await go(C);
    const wait=C.waitForFunction(()=>/Importati/.test(document.body.textContent)||document.querySelector('#bkInDlg[open]'),null,{timeout:60000});
    await C.setInputFiles('#importFile',f);await wait;
    if(pw){await C.fill('#bkInPass',pw);await C.click('#bkInGo');await C.waitForFunction(()=>state.expenses.some(e=>e.id==='gA1'),null,{timeout:90000})}
    await C.waitForTimeout(500);
    const r=await C.evaluate(async()=>({t:stable({...shared(state),docs:state.docs.map(({u,...d})=>{const{data,...f}=d.file||{};return d.file?{...d,file:f}:d})}),pdf:await idb.get('pdf_doc_g74')}));
    const refNoU=JSON.parse(ref);for(const k of['expenses','incomes','recurring','goals','goalMoves','groups','accounts','transfers','debts','loans','docs'])(refNoU[k]||[]).forEach(x=>delete x.u);
    const got=JSON.parse(r.t);for(const k of['expenses','incomes','recurring','goals','goalMoves','groups','accounts','transfers','debts','loans','docs'])(got[k]||[]).forEach(x=>delete x.u);
    const same=JSON.stringify(refNoU.expenses)===JSON.stringify(got.expenses)&&JSON.stringify(refNoU.docs)===JSON.stringify(got.docs)&&JSON.stringify(refNoU.salary)===JSON.stringify(got.salary);
    ok(same&&r.pdf===PDF,`C2) backup ${label} ripristinato su un altro dispositivo: stesse spese, documenti e file allegato`);
    ok(!C.errs.length,`C3) ripristino ${label} senza errori`,C.errs.join(' | '));await C.context().close()}}
await A.context().close();await B.context().close();

// ===================== D) Excel =====================
{const p=await device(b,'D');await go(p);
  const data=gen();data.cats=[...(data.cats||[]),'Casa*','=Varie'];
  data.expenses.push({id:'xd1',date:'2026-12-05',amount:10,category:'Casa*',note:'x',u:1},{id:'xd2',date:'2026-12-05',amount:2,category:'=Varie',note:'=1+1',u:1});
  data.salary={...(data.salary||{}),'2027-02':1500};   // mese con solo lo stipendio
  const r=await p.evaluate(async d=>{state=normalize(d);idxValid=false;render();let blob=null;window.download=(n,c)=>{blob=c};await exportExcel();
    const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},data);
  const buf=Buffer.from(r,'base64'),v=check(buf);ok(v.errors.length===0,'D1) Excel: validatore delle regole di Excel senza errori',v.errors.slice(0,4).join(' | '));
  const z0=X.unzip(buf),s0=X.sharedStrings(z0);
  const cats=new Set();for(const[ref,x]of X.cells(z0,'Categorie',s0))if(/^A\d+$/.test(ref))cats.add(x.v);
  ok(cats.has('Casa*')&&cats.has('=Varie'),'D2) nomi con * e = scritti uguali nel file (la neutralizzazione tocca solo le formule)');
  if(X.hasSoffice()){const f=path.join(TMP,'g74.xlsx');fs.writeFileSync(f,buf);
    const z=X.unzip(fs.readFileSync(X.recalcLO(f,path.join(TMP,'lo')))),s1=X.sharedStrings(z);const errs=[],diff=[];
    for(const[name]of X.sheetPaths(z0)){const a=X.cells(z0,name,s0),c=X.cells(z,name,s1);
      for(const[ref,x]of c)if(x.t==='e'||/^(#(VALUE|REF|NAME|DIV|N\/A|NUM|NULL)|Err:)/.test(String(x.v)))errs.push(name+'!'+ref+' '+x.v);
      for(const[ref,x]of a)if(x.f!=null&&typeof x.v==='number'){const y=c.get(ref);if(!y||typeof y.v!=='number'||Math.abs(y.v-x.v)>0.006)diff.push(`${name}!${ref} ${x.v}→${y&&y.v}`)}}
    ok(!errs.length,'D3) LibreOffice ricalcola tutto senza errori (0)',errs.slice(0,5).join(' | '));
    ok(!diff.length,'D4) ogni formula ricalcolata = valore dell\'app (0 differenze)',diff.slice(0,6).join(' | '))}
  else console.log('⚠ LibreOffice non trovato: D3/D4 saltati');
  ok(!p.errs.length,'D5) nessun errore',p.errs.join(' | '));await p.context().close()}

// ===================== E) importazione CSV =====================
{const p=await device(b,'E');await go(p);
  const csv='Data,Descrizione,Importo\n05/11/26,Bar,-2,50\n06/11/2026,Negozio,\u22121.234,56\n07/11/2026,Rimborso,30,00\n31/12/99,Vecchia,-1,00\n';
  const r=await p.evaluate(async t=>{state.expenses=[];state.incomes=[];idxValid=false;save();
    await startImport(new File([t],'estratto.csv',{type:'text/csv'}));const tx=imp.txs.map(x=>x.date+' '+x.kind+' '+x.amount).join(' | ');
    const sel=imp.txs.filter(x=>x.sel).length;doImport();const n1=state.expenses.length+state.incomes.length;
    document.querySelector('#toast button, .toast button')?.click();await new Promise(r=>setTimeout(r,200));const n2=state.expenses.length+state.incomes.length;
    await startImport(new File([t],'estratto.csv',{type:'text/csv'}));const again=imp.txs.filter(x=>x.sel).length;$('impDlg').close();
    return{tx,sel,n1,n2,again}},csv);
  ok(/2026-11-05 exp 2\.5\b/.test(r.tx)&&/2026-11-06 exp 1234\.56/.test(r.tx)&&/2026-11-07 inc 30\b/.test(r.tx)&&/1999-12-31 exp 1\b/.test(r.tx),'E1) CSV: «-2,50» senza virgolette, «−1.234,56» col meno tipografico, anno «99» = 1999',r.tx);
  ok(r.n1>=3&&r.n2===0&&r.again===r.sel,'E2) importazione → Annulla → stesso file: i movimenti tornano proposti come la prima volta',JSON.stringify(r));
  ok(!p.errs.length,'E3) nessun errore',p.errs.join(' | '));await p.context().close()}

// ===================== F) PIN e tasto Indietro =====================
{const p=await device(b,'F',{phone:true});await go(p);
  await p.evaluate(()=>{state.expenses=[{id:'f1',date:'2026-12-10',amount:4321.98,category:'Altro',note:'segreta G74',u:now()}];idxValid=false;save()});
  await p.evaluate(async()=>{openLock('set1');for(const k of'1357')await lockKey(k);await lockKey('L');for(const k of'1357')await lockKey(k);await lockKey('L')});
  ok(await p.evaluate(()=>!!local.lock?.hash),'F1) PIN impostato');
  await p.evaluate(()=>$('lockNow').click());await p.waitForTimeout(400);
  const html=await p.evaluate(()=>document.documentElement.outerHTML);
  ok(!/4\.321,98|segreta G74/.test(html),'F2) app bloccata: nessun importo né nota nella pagina');
  await p.evaluate(async()=>{for(const k of'1357')await lockKey(k)});await p.waitForTimeout(600);
  ok(await p.evaluate(()=>!BF_LOCKED&&/4\.321,98/.test(document.body.textContent)),'F3) sblocco col PIN giusto: dati di nuovo visibili');
  // Indietro con una finestra aperta: chiude la finestra e resta nell'app; poi Indietro tra le schede come prima
  await p.evaluate(()=>{show('dash')});await p.waitForTimeout(200);await p.evaluate(()=>show('mov'));await p.waitForTimeout(200);
  await p.evaluate(()=>$('icsDlg').showModal());await p.waitForTimeout(200);
  await p.goBack();await p.waitForTimeout(500);
  const s1=await p.evaluate(()=>({open:$('icsDlg').open,tab:curTab,url:location.href}));
  ok(!s1.open&&s1.tab==='mov'&&/bf\.test/.test(s1.url),'F4) Indietro con una finestra aperta: la finestra si chiude, si resta sulla scheda',JSON.stringify(s1));
  await p.goBack();await p.waitForTimeout(500);
  const s2=await p.evaluate(()=>({tab:curTab,url:location.href}));
  ok(s2.tab==='dash'&&/bf\.test/.test(s2.url),'F5) Indietro dopo: torna alla scheda di prima (navigazione tra schede invariata)',JSON.stringify(s2));
  await p.evaluate(()=>$('icsDlg').showModal());await p.waitForTimeout(150);await p.evaluate(()=>$('icsDlg').close());await p.waitForTimeout(400);
  const hs=await p.evaluate(()=>history.state?.dlg||0);
  ok(hs===0,'F6) finestra chiusa col pulsante: nessun passo «a vuoto» nella cronologia',hs);
  ok(!p.errs.length,'F7) nessun errore',p.errs.join(' | '));await p.context().close()}

// ===================== G) aggiornamento dalla versione di prima (service worker vero) =====================
{let OLD=process.env.OLD?path.resolve(process.env.OLD):path.resolve(ROOT,'../old');
  if(!fs.existsSync(path.join(OLD,'app.js'))||fs.existsSync(path.join(OLD,'index.html'))===false){OLD=null;
    try{const top=execFileSync('git',['-C',ROOT,'rev-parse','--show-toplevel'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
      if(path.resolve(top)===ROOT){const d=path.join(TMP,'old');fs.mkdirSync(d);
        for(const f of['index.html','app.js','sw.js','manifest.webmanifest','version.json','icon-192.png','icon-512.png','apple-touch-icon.png','icon-maskable-512.png'])
          fs.writeFileSync(path.join(d,f),execFileSync('git',['-C',ROOT,'show','HEAD:'+f],{maxBuffer:64<<20}));
        OLD=d}}catch{}}
  if(!OLD)console.log('⚠ G) nessuna copia della versione di prima (OLD, ../old o git): aggiornamento saltato');
  else{console.log('G) versione di prima: '+OLD);
    const S=await start(OLD),c=await b.newContext({...devices['Pixel 7'],serviceWorkers:'allow'});
    await c.route(/^https?:\/\/(?!127\.0\.0\.1)/,r=>r.abort());
    await c.addInitScript(()=>{try{if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,instSnooze:Date.now()+9e9}))}catch{}});
    const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
    const ready=()=>p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden,null,{timeout:30000});
    await p.goto(S.url);await ready();await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(500);
    const data=gen();data.docs=[{id:'dg',title:'Contratto inventato',type:'altro',date:'2026-01-01',u:1}];data.goals=[{id:'go1',name:'Vacanza inventata',target:900,u:1}];
    const before=await p.evaluate(async d=>{state=normalize(d);idxValid=false;runRecurring();save();await flushSave();   // le ricorrenti di oggi si registrano prima di contare (il 1° del mese arrivavano dopo)
      return{n:state.expenses.length,sum:Math.round(state.expenses.reduce((a,e)=>a+e.amount,0)*100),docs:state.docs.length,goals:state.goals.length,v:APP_VERSION}},data);
    S.root=DIR;bump(S,'2099.7.4');   // sul server ora c'è la versione nuova (stessa app di questa copia con un numero di versione nuovo)
    await p.reload();await ready();await p.waitForTimeout(1500);await ready();   // (con pagina e codice diversi l'app si ricarica da sola una volta)
    // due strade giuste: la pagina di prima mostra «Nuova versione» e si tocca «Aggiorna ora», oppure (service worker nuovo già
    // attivo, macchina lenta) la ricarica apre già la versione nuova intera; mai pagina e codice di versioni diverse
    const early=await p.evaluate(()=>APP_VERSION);let shown=false;
    if(early!=='2099.7.4'){shown=await p.waitForFunction(()=>!$('updBanner').hidden,null,{timeout:15000}).then(()=>true,()=>false);
      if(!shown){await p.evaluate(()=>checkUpdate(true)).catch(()=>{});shown=await p.waitForFunction(()=>!$('updBanner').hidden,null,{timeout:15000}).then(()=>true,()=>false)}
      if(shown){const nav=p.waitForEvent('load',{timeout:20000});await p.click('#updNow');await nav}}
    else console.log('   (la ricarica ha già aperto la versione nuova'+(await p.evaluate(()=>sessionStorage.getItem('bf_mixed_reload'))?': pagina e codice erano diversi, rimessi insieme con una ricarica':'')+')');
    await ready();await p.waitForTimeout(500);
    const v=await p.evaluate(()=>({code:APP_VERSION,page:(/v=([^"&]+)/.exec(document.querySelector('script[src^="app.js"]').getAttribute('src'))||[])[1]}));
    const after=await p.evaluate(()=>({n:state.expenses.length,sum:Math.round(state.expenses.reduce((a,e)=>a+e.amount,0)*100),docs:state.docs.length,goals:state.goals.length}));
    ok((shown||early==='2099.7.4')&&v.code==='2099.7.4'&&v.page==='2099.7.4','G1) dalla '+before.v+': «Nuova versione» → «Aggiorna ora» (o versione nuova già alla ricarica) → pagina e codice nuovi',JSON.stringify({early,shown,v}));
    ok(after.n===before.n&&after.sum===before.sum&&after.docs===before.docs&&after.goals===before.goals,'G2) dopo l\'aggiornamento tutti i dati ci sono ('+after.n+' spese)',JSON.stringify({before,after}));
    S.down=true;await c.setOffline(true);await p.reload();let up=true;await ready().catch(()=>up=false);
    ok(up&&(await p.evaluate(()=>APP_VERSION))==='2099.7.4','G3) senza rete si apre la versione nuova');
    ok(!p.errs.length,'G4) nessun errore',p.errs.join(' | '));
    await c.close();S.server.close()}}

await b.close();
console.log(bad?`\nFALLITI: ${bad}`:'\nTUTTO OK');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
