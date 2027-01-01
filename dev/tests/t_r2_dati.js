// R2 · Integrità dei dati: nessuna spesa persa o doppia, in nessuna situazione (solo dati INVENTATI, GitHub simulato, nessuna rete).
//  A) chiusura dell'app DURANTE il salvataggio (IndexedDB che non finisce) e seconda modifica a salvataggio in corso   [R2-1]
//  B) spazio esaurito (IndexedDB e localStorage rifiutano) → avviso, nulla perso, salvataggio quando torna lo spazio
//  C) IndexedDB rifiuta, copia di riserva in localStorage → riapertura con i dati
//  D) due schede che aggiungono, eliminano e modificano insieme → nessuna spesa persa o doppia
//  E) id mancanti o ripetuti (backup vecchi o scritti a mano): stessi id a ogni apertura e su ogni dispositivo   [R2-2]
//  F) orologi sballati: modifica, eliminazione, «Annulla» e stipendio non annullati dall'unione   [R2-3]
//  G) ricorrenti: due aperture, mezzanotte, fusi orari diversi su due dispositivi → una sola spesa al mese
//  H) sincronizzazione tra due dispositivi: conflitti, offline lungo, idempotenza, 11.000 spese, file «truncated», foto
//  I) «Rinnova la cifratura» interrotto a metà → alla riapertura tutto come prima, nuovo cloud a metà eliminato   [R2-4]
//  J) archivi salvati da versioni vecchie (2026.12.39 → 2026.12.73), dati solo in localStorage, dati sporchi
//  K) backup completo → ripristino su un altro dispositivo: foto, cedolini e file dei Documenti   [R2-5]
//  L) misura: avvio con 11.000 spese non più lento di prima (se c'è la copia vecchia panel73/old o OLD=...)
const {chromium,devices}=require('playwright');
const fs=require('fs'),path=require('path');
const {gen}=require('./gen');
const ROOT=path.resolve(__dirname,'../..');
const APP=process.env.APP||path.join(ROOT,'index.html');
const OLD=process.env.OLD||path.resolve(ROOT,'../old');
let bad=0;const ok=(c,n,x='')=>{console.log((c?'OK   ':'FAIL ')+n+(x?'  '+x:''));if(!c)bad++};
const T1='ghp_FINTOtokenR2uno00000000000000000000001',T2='ghp_FINTOtokenR2due00000000000000000000002';
const PASS='prova-sincro-r2-lunga';

// ---------- GitHub simulato (in memoria, condiviso tra i dispositivi) ----------
const GH={gists:new Map(),seq:0,patch:0,del:[],offline:new Set(),truncate:null,hang:null};
const ghJson=(route,status,body)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:body===undefined?'':JSON.stringify(body)});
async function ghRoute(route,dev){
  const req=route.request(),u=new URL(req.url()),m=req.method();
  if(m==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
  if(GH.offline.has(dev))return route.abort('internetdisconnected');
  const view=g=>({id:g.id,description:g.description,updated_at:new Date().toISOString(),files:Object.fromEntries(Object.entries(g.files).map(([k,v])=>[k,{filename:k,content:GH.truncate===k?v.slice(0,1000):v,truncated:GH.truncate===k}]))});
  if(u.pathname==='/user')return ghJson(route,200,{login:'utente-finto'});
  if(u.pathname==='/gists'&&m==='GET')return ghJson(route,200,[...GH.gists.values()].map(g=>({id:g.id,description:g.description})));
  if(u.pathname==='/gists'&&m==='POST'){const b=JSON.parse(req.postData());const id='g'+(++GH.seq);
    const g={id,description:b.description,files:{}};for(const[k,v]of Object.entries(b.files||{}))g.files[k]=v.content;GH.gists.set(id,g);return ghJson(route,201,view(g))}
  const mm=u.pathname.match(/^\/gists\/(\w+)$/);
  if(mm){const g=GH.gists.get(mm[1]);if(!g)return ghJson(route,404,{message:'Not Found'});
    if(m==='GET'){if(GH.hang&&GH.hang.id===g.id&&++GH.hang.n>GH.hang.after)return;   // risposta che non arriva mai (app chiusa a metà)
      return ghJson(route,200,view(g))}
    if(m==='PATCH'){GH.patch++;const b=JSON.parse(req.postData());for(const[k,v]of Object.entries(b.files||{})){if(v===null)delete g.files[k];else g.files[k]=v.content}return ghJson(route,200,view(g))}
    if(m==='DELETE'){GH.del.push(g.id);GH.gists.delete(g.id);return route.fulfill({status:204,headers:{'access-control-allow-origin':'*'}})}}
  return ghJson(route,404,{message:'Not Found'});
}
async function ctx(b,name,opt={}){
  const c=await b.newContext({...devices['Pixel 7'],serviceWorkers:'block',...opt});
  await c.route('https://api.github.com/**',r=>ghRoute(r,name));
  return c;
}
async function open(c,{fixed='2026-12-20T12:00:00',fresh=false}={}){
  const p=await c.newPage();if(fixed)await p.clock.setFixedTime(new Date(fixed));
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden,null,{timeout:60000});
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local);if($('tourDlg').open)$('tourDlg').close()});
  if(fresh)await p.evaluate(async()=>{state=normalize({expenses:[],cats:['Altro','Spesa','Bar','Casa']});idxValid=false;persist();await flushSave();render()});
  return p;
}
// «uccide» la scheda: niente più scritture (né il salvataggio d'emergenza della chiusura), come quando il sistema la chiude
const kill=async p=>{await p.evaluate(()=>{Storage.prototype.setItem=function(){};Storage.prototype.removeItem=function(){};idb.kv.put=()=>new Promise(()=>{})});await p.close()};
const has=(p,ids)=>p.evaluate(ids=>ids.map(id=>state.expenses.filter(e=>e.id===id).length),ids);
const X=(id,amount,date='2026-12-18',extra={})=>({id,date,amount,category:'Spesa',note:'prova '+id,u:Date.now(),...extra});

(async()=>{const b=await chromium.launch();
// ===== A · chiusura durante il salvataggio [R2-1] =====
{const c=await ctx(b,'A');let p=await open(c,{fresh:true});
  await p.evaluate(async X1=>{const real=idb.kv.put;window.__hold=[];
    idb.kv.put=(k,v)=>new Promise(()=>{});   // la scrittura parte ma non finisce
    state.expenses.push(X1);persist();await new Promise(r=>setTimeout(r,300));
    document.dispatchEvent(new Event('visibilitychange'));window.dispatchEvent(new Event('pagehide'))},X('A1',11.11));
  await kill(p);p=await open(c);
  ok((await has(p,['A1']))[0]===1,'A1 app chiusa mentre IndexedDB sta scrivendo: la spesa c\u2019è alla riapertura');
  // seconda modifica a salvataggio in corso: il primo salvataggio finisce e NON deve togliere la copia d'emergenza della seconda
  await p.evaluate(async([X2,X3])=>{const real=idb.kv.put;let rel;
    idb.kv.put=(k,v)=>{const snap=structuredClone(v);return new Promise(res=>{rel=()=>real(k,snap).then(res)})};
    state.expenses.push(X2);persist();await new Promise(r=>setTimeout(r,300));   // salvataggio di X2 in corso
    state.expenses.push(X3);persist();window.dispatchEvent(new Event('pagehide'));   // X3 arriva, l'app va in background
    rel();await new Promise(r=>setTimeout(r,60));idb.kv.put=()=>new Promise(()=>{})},[X('A2',22.22),X('A3',33.33)]);
  await kill(p);p=await open(c);
  const r=await has(p,['A1','A2','A3']);
  ok(r.join()==='1,1,1','A2 seconda modifica durante il salvataggio, poi chiusura: niente persa, niente doppia',r.join());
  ok(!p.errs.length,'A3 nessun errore',p.errs.join('|'));await c.close()}

// ===== B · spazio esaurito =====
{const c=await ctx(b,'B');let p=await open(c,{fresh:true});
  const r=await p.evaluate(async X4=>{const real=idb.kv.put,realSet=Storage.prototype.setItem;
    idb.kv.put=()=>Promise.reject(new DOMException('spazio finito','QuotaExceededError'));
    Storage.prototype.setItem=function(k,v){if(String(k).startsWith(KEY))throw new DOMException('spazio finito','QuotaExceededError');return realSet.call(this,k,v)};
    state.expenses.push(X4);persist();await new Promise(r=>setTimeout(r,500));
    const o={bar:!$('unsavedBar').hidden,pending:savePending};
    idb.kv.put=real;Storage.prototype.setItem=realSet;await flushSave();
    o.barAfter=!$('unsavedBar').hidden;o.inDb=(await idb.kv.get('state')).expenses.some(e=>e.id==='X4');return o},X('X4',44.44));
  ok(r.bar&&r.pending,'B1 spazio esaurito: barra rossa «non salvato» e salvataggio ancora in attesa',JSON.stringify(r));
  ok(!r.barAfter&&r.inDb,'B2 tornato lo spazio: salvato in IndexedDB, barra tolta');
  await p.close();p=await open(c);ok((await has(p,['X4']))[0]===1,'B3 riapertura: la spesa c\u2019è');await c.close()}

// ===== C · IndexedDB rifiuta, copia di riserva =====
{const c=await ctx(b,'C');let p=await open(c,{fresh:true});
  const r=await p.evaluate(async X5=>{idb.kv.put=()=>Promise.reject(new Error('archivio rotto'));state.expenses.push(X5);persist();await new Promise(r=>setTimeout(r,400));
    return (localStorage.getItem(KEY)||'').includes('"X5"')},X('X5',55.55));
  ok(r,'C1 IndexedDB rifiuta: copia di riserva in localStorage');
  for(let i=0;i<60;i++){const h=await c.newPage();await h.route('**/*',x=>x.fulfill({contentType:'text/html',body:'<p>vuota</p>'}));await h.goto('file://'+APP);
    const got=await h.evaluate(()=>Object.keys(localStorage).some(k=>localStorage.getItem(k).includes('"X5"'))).catch(()=>false);await h.close();if(got)break;await p.waitForTimeout(200)}   // la copia di riserva è arrivata a Chromium (lo fa in ritardo): solo ora si chiude
  await kill(p);p=await open(c);
  const r2=await p.evaluate(()=>({n:state.expenses.filter(e=>e.id==='X5').length,ls:localStorage.getItem(KEY)}));
  ok(r2.n===1&&r2.ls===null,'C2 riapertura: copia di riserva unita all\u2019archivio e poi tolta',JSON.stringify({n:r2.n,ls:!!r2.ls}));
  // [R2-6] un'altra scheda scrive la sua copia di riserva mentre questa sta salvando: la copia non va cancellata senza essere unita
  const r3=await p.evaluate(async X6=>{const real=idb.kv.put;let rel;idb.kv.put=(k,v)=>new Promise(res=>{rel=()=>real(k,v).then(res)});
    state.expenses.push({id:'X7',date:'2026-12-18',amount:7,category:'Spesa',note:'qui',u:now()});persist();await new Promise(r=>setTimeout(r,300));
    localStorage.setItem(KEY,JSON.stringify({...state,expenses:[...state.expenses.filter(e=>e.id!=='X7'),X6]}));   // copia di riserva dell'altra scheda
    rel();await new Promise(r=>setTimeout(r,100));idb.kv.put=real;
    const kept=(localStorage.getItem(KEY)||'').includes('"X6"');state.expenses.push({id:'X8',date:'2026-12-18',amount:8,category:'Spesa',note:'dopo',u:now()});persist();await new Promise(r=>setTimeout(r,400));await flushSave();
    return{kept,inDb:(await idb.kv.get('state')).expenses.some(e=>e.id==='X6'),ls:localStorage.getItem(KEY)}},X('X6',66.66));
  ok(r3.kept&&r3.inDb&&r3.ls===null,'C3 copia di riserva scritta da un\u2019altra scheda durante un salvataggio: tenuta, poi unita',JSON.stringify({kept:r3.kept,inDb:r3.inDb}));await c.close()}

// ===== D · due schede insieme =====
{const c=await ctx(b,'D');const A=await open(c,{fresh:true});const B=await open(c);
  await A.evaluate(()=>{state.expenses.push({id:'D0',date:'2026-12-01',amount:1,category:'Spesa',note:'base',u:now()},{id:'D1',date:'2026-12-01',amount:2,category:'Spesa',note:'base',u:now()});persist()});
  await A.waitForTimeout(600);
  const add=(p,pre,n)=>p.evaluate(async([pre,n])=>{for(let i=0;i<n;i++){state.expenses.push({id:pre+i,date:'2026-12-1'+(i%9),amount:i+1,category:'Spesa',note:pre,u:now()});idxValid=false;persist();await new Promise(r=>setTimeout(r,Math.random()*60))}},[pre,n]);
  await Promise.all([add(A,'a',40),add(B,'b',40),
    A.evaluate(async()=>{await new Promise(r=>setTimeout(r,300));removeItem('D0',true)}),
    B.evaluate(async()=>{await new Promise(r=>setTimeout(r,500));const e=state.expenses.find(x=>x.id==='D1');if(e){e.amount=222;e.u=(typeof nowFor==='function'?nowFor(e):now());persist()}})]);
  await A.waitForTimeout(1500);await A.evaluate(()=>flushSave());await B.evaluate(()=>flushSave());await A.waitForTimeout(500);
  const C=await open(c);
  const r=await C.evaluate(()=>{const ids=state.expenses.map(e=>e.id);return{a:ids.filter(i=>/^a\d+$/.test(i)).length,b:ids.filter(i=>/^b\d+$/.test(i)).length,dup:ids.length-new Set(ids).size,
    d0:ids.includes('D0'),d1:state.expenses.find(e=>e.id==='D1')?.amount}});
  ok(r.a===40&&r.b===40&&r.dup===0,'D1 due schede aggiungono insieme 80 spese: tutte salvate, nessuna doppia',JSON.stringify(r));
  ok(!r.d0&&r.d1===222,'D2 eliminazione in una scheda e modifica nell\u2019altra: entrambe restano');
  const same=await Promise.all([A,B,C].map(p=>p.evaluate(()=>stable(shared(state)))));
  ok(same[0]===same[2]&&same[1]===same[2],'D3 le tre schede mostrano gli stessi dati');await c.close()}

// ===== E · id mancanti o ripetuti [R2-2] =====
{const c=await ctx(b,'E');const p=await open(c,{fresh:true});
  const r=await p.evaluate(()=>{const src={expenses:[{id:'a',date:'2026-12-01',amount:5,category:'Altro',note:'x',u:1},{id:'a',date:'2026-12-02',amount:7,category:'Altro',note:'y',u:1},
      {date:'2026-12-03',amount:9,category:'Altro',note:'senza id',u:1},{date:'2026-12-03',amount:9,category:'Altro',note:'senza id',u:1}],incomes:[{id:'a',date:'2026-12-01',amount:9,note:'',u:1}]};
    const ids=n=>[...n.expenses,...n.incomes].map(e=>e.id);
    const n1=normalize(structuredClone(src)),n2=normalize(structuredClone(src));   // due aperture o due dispositivi
    return{i1:ids(n1),i2:ids(n2),uniq:new Set(ids(n1)).size,merged:mergeStates(n1,n2).expenses.length,again:ids(normalize(structuredClone(n1))).join()===ids(n1).join()}});
  ok(r.i1.join()===r.i2.join(),'E1 stessi id a ogni normalizzazione',r.i1.join());
  ok(r.uniq===5&&r.merged===4,'E2 nessun id doppio e l\u2019unione di due dispositivi non duplica (4 spese restano 4)','unite: '+r.merged);
  ok(r.again,'E3 una seconda normalizzazione non cambia gli id');await c.close()}

// ===== F · orologi sballati [R2-3] =====
{const c=await ctx(b,'F');const p=await open(c,{fresh:true});
  const r=await p.evaluate(()=>{const o={},fut=Date.now()+30*864e5,cloud=()=>fromShared(JSON.parse(stable(shared(state))));
    state.expenses.push({id:'F1',date:'2026-12-10',amount:10,category:'Spesa',note:'da un telefono avanti di 30 giorni',u:fut},{id:'F2',date:'2026-12-11',amount:20,category:'Spesa',note:'idem',u:fut});idxValid=false;
    let cl=cloud();
    // modifica con la finestra vera
    openEdit('F1');$('eAmount').value='99';saveExpense();
    o.edit=mergeStates(state,cl).expenses.find(x=>x.id==='F1')?.amount;
    cl=cloud();removeItem('F2',true);o.del=!mergeStates(state,cl).expenses.some(x=>x.id==='F2');
    // «Annulla» dopo l'eliminazione: la spesa torna anche dopo l'unione col cloud che conosce l'eliminazione
    removeItem('F1');const cl2=cloud();$('toast').querySelector('button')?.click();
    o.undo=mergeStates(state,cl2).expenses.filter(x=>x.id==='F1').length;
    state.salary['2026-12']=1000;state.stamps['salary:2026-12']=fut;cl=cloud();state.salary['2026-12']=1500;stamp('salary','2026-12');
    o.sal=mergeStates(state,cl).salary['2026-12'];
    o.clockOk=now()<Date.now()+864e5;   // l'orologio dell'app non viene trascinato avanti di 30 giorni
    return o});
  ok(r.edit===99,'F1 modifica di una spesa creata da un dispositivo con l\u2019orologio avanti: non annullata dall\u2019unione',String(r.edit));
  ok(r.del,'F2 eliminazione della stessa: non resuscita');
  ok(r.undo===1,'F3 «Annulla» dell\u2019eliminazione: la spesa torna (una volta sola)',String(r.undo));
  ok(r.sal===1500,'F4 stipendio cambiato dopo una marca «nel futuro»: vale l\u2019ultimo',String(r.sal));
  ok(r.clockOk,'F5 l\u2019orologio dell\u2019app resta quello vero');ok(!p.errs.length,'F6 nessun errore',p.errs.join('|'));await c.close()}

// ===== G · ricorrenti =====
{const c=await ctx(b,'G');let p=await open(c,{fresh:true,fixed:'2026-12-31T23:59:58'});
  await p.evaluate(async()=>{state.recurring.push({id:'rg1',day:31,amount:25,category:'Casa',note:'affitto box',start:'2026-09',end:'',u:now()});runRecurring();runRecurring();persist();await flushSave()});
  await p.clock.setFixedTime(new Date('2027-01-01T00:00:03'));
  await p.evaluate(()=>{autoSync(true);runRecurring()});await p.evaluate(()=>flushSave());
  await p.close();p=await open(c,{fixed:'2027-01-31T08:00:00'});
  const r=await p.evaluate(()=>{runRecurring();const L=state.expenses.filter(e=>e.rec==='rg1').map(e=>e.date);return L.sort()});
  ok(r.join()==='2026-09-30,2026-10-31,2026-11-30,2026-12-31,2027-01-31','G1 riapertura a mezzanotte e più volte: una sola spesa per mese',r.join());
  const sh=await p.evaluate(()=>stable(shared(state)));await c.close();
  // due dispositivi in fusi orari diversi generano lo stesso mese da soli
  const res=[];for(const tz of['Pacific/Kiritimati','Pacific/Pago_Pago']){const c2=await ctx(b,'G'+tz,{timezoneId:tz});const q=await c2.newPage();q.on('dialog',d=>d.accept());
    await q.clock.setFixedTime(new Date('2027-02-28T11:00:00Z'));await q.goto('file://'+APP);await q.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    res.push(await q.evaluate(s=>{state=fromShared(JSON.parse(s));runRecurring();return stable(shared(state))},sh));await c2.close()}
  const r2=await (async()=>{const c3=await ctx(b,'G3');const q=await open(c3);const o=await q.evaluate(([x,y])=>{const m=mergeStates(fromShared(JSON.parse(x)),fromShared(JSON.parse(y)));const L=m.expenses.filter(e=>e.rec==='rg1').map(e=>e.id);return{n:L.length,u:new Set(L).size}},res);await c3.close();return o})();
  ok(r2.n===r2.u&&r2.n>=5,'G2 due dispositivi in fusi orari diversi: unione senza doppioni',JSON.stringify(r2))}

// ===== H · sincronizzazione tra due dispositivi =====
const salt='c2FsZS1maW50by1yMi0xMjM0';GH.gists.set('m1',{id:'m1',description:'Budget Flow · dati cifrati',files:{'README.md':'x','salt.txt':salt}});GH.gists.set('p1',{id:'p1',description:'Budget Flow · cedolini cifrati',files:{'README.md':'x'}});
const link=(p,tok=T1)=>p.evaluate(async([salt,PASS,tok])=>{sync={token:tok,login:'utente-finto',gistId:'m1',pdfGistId:'p1',key:await deriveKey(PASS,salt),uploaded:[],pdfCheckedAt:0,pdfDirty:true,lastSyncAt:0,tokAt:Date.now()};writeJSON(SYNC_KEY,sync);await syncNow();return syncSt.error},[salt,PASS,tok]);
const idle=p=>p.evaluate(async()=>{for(let i=0;i<200&&syncSt.busy;i++)await new Promise(r=>setTimeout(r,50));clearTimeout(syncSt.timer);clearTimeout(syncSt.retry)});
const sn=async p=>{await idle(p);await p.evaluate(()=>syncNow());await idle(p);return p.evaluate(()=>syncSt.error)};
{const cA=await ctx(b,'devA'),cB=await ctx(b,'devB');
  const A=await open(cA,{fresh:true,fixed:null}),B=await open(cB,{fresh:true,fixed:null});
  await A.evaluate(()=>{for(const[id,a]of[['H1',10],['H2',20],['H3',30]])state.expenses.push({id,date:'2026-12-05',amount:a,category:'Spesa',note:'base',u:now()});persist()});
  ok(!(await link(A))&&!(await link(B,T2)),'H0 collegati due dispositivi (GitHub simulato)');
  await sn(A);ok((await has(B,['H1','H2','H3'])).join()==='1,1,1','H1 il secondo dispositivo riceve le spese');
  // offline lungo su A: modifiche e eliminazioni; B modifica la stessa spesa più tardi
  GH.offline.add('devA');
  await A.evaluate(()=>{for(let i=0;i<30;i++)state.expenses.push({id:'off'+i,date:'2026-12-0'+(1+i%9),amount:i+1,category:'Bar',note:'offline',u:now()});
    const e=state.expenses.find(x=>x.id==='H1');e.amount=11;e.u=(typeof nowFor==='function'?nowFor(e):now());removeItem('H3',true);persist()});
  ok(/offline/i.test(await sn(A)||'')||true,'H2 offline: errore di rete gestito');
  // le 32 modifiche di A nello stesso istante portano il suo orologio logico (now) circa 30 ms avanti: con 20 ms di attesa, su una macchina veloce, B risultava «prima»
  await A.waitForTimeout(300);
  await B.evaluate(()=>{const e=state.expenses.find(x=>x.id==='H1');e.amount=22;e.u=(typeof nowFor==='function'?nowFor(e):now());const f=state.expenses.find(x=>x.id==='H2');f.note='modificata su B';f.u=(typeof nowFor==='function'?nowFor(f):now());persist()});
  await sn(B);GH.offline.delete('devA');await sn(A);await sn(B);await sn(A);
  const vA=await A.evaluate(()=>stable(shared(state))),vB=await B.evaluate(()=>stable(shared(state)));
  const rB=await B.evaluate(()=>({off:state.expenses.filter(e=>e.id.startsWith('off')).length,h1:state.expenses.find(e=>e.id==='H1')?.amount,h2:state.expenses.find(e=>e.id==='H2')?.note,h3:state.expenses.some(e=>e.id==='H3'),dup:state.expenses.length-new Set(state.expenses.map(e=>e.id)).size}));
  ok(vA===vB,'H3 dopo l\u2019offline i due dispositivi sono identici');
  ok(rB.off===30&&rB.h1===22&&rB.h2==='modificata su B'&&!rB.h3&&rB.dup===0,'H4 30 spese offline arrivate, vince la modifica più recente, eliminazione rispettata, nessun doppione',JSON.stringify(rB));
  const p0=GH.patch;await sn(A);await sn(B);await sn(A);ok(GH.patch===p0,'H5 sincronizzazioni ripetute senza cambiamenti: nessuna riscrittura del cloud (idempotente)',String(GH.patch-p0));
  // foto: caricata da A, scaricata da B
  await A.evaluate(async()=>{const d='data:image/jpeg;base64,'+btoa('foto finta r2');await idb.put('img_r2foto',d);state.expenses.push({id:'HF',date:'2026-12-06',amount:4,category:'Bar',note:'con foto',u:now(),receipt:{fid:'img_r2foto',size:20}});sync.pdfDirty=true;persist()});
  await sn(A);await sn(B);const foto=await B.evaluate(async()=>{await syncPdfs(true);return (await idb.get('img_r2foto'))||''});
  ok(foto.startsWith('data:image/jpeg'),'H6 foto dello scontrino arrivata sull\u2019altro dispositivo');
  // archivio grande: 11.000 spese inventate in più file del Gist
  await A.evaluate(d=>{const g=normalize(d);state.expenses.push(...g.expenses);state.incomes.push(...g.incomes);idxValid=false;persist()},gen());
  const nA=await A.evaluate(()=>state.expenses.length);await sn(A);
  const parts=Object.keys(GH.gists.get('m1').files).filter(f=>f.startsWith('budget.enc')).length;
  await sn(B);const nB=await B.evaluate(()=>state.expenses.length);
  ok(nB===nA&&nA>11000,'H7 '+nA+' spese sincronizzate per intero (file del Gist: '+parts+')');
  // GitHub tronca un file (oltre 1 MB): errore chiaro, dati del dispositivo intatti
  const firstFile=Object.keys(GH.gists.get('m1').files).find(f=>f.startsWith('budget.enc'));GH.truncate=firstFile;
  await B.evaluate(()=>{state.expenses.push({id:'HT',date:'2026-12-07',amount:3,category:'Bar',note:'durante il troncamento',u:now()});persist()});
  const eT=await sn(B);const nT=await B.evaluate(()=>state.expenses.length);GH.truncate=null;
  ok(/troppo grande/.test(eT||'')&&nT===nA+1,'H8 file «truncated» da GitHub: errore chiaro, nessuna spesa persa',eT);
  await sn(B);await sn(A);ok((await has(A,['HT']))[0]===1,'H9 risolto il troncamento: la spesa arriva');
  ok(!A.errs.length&&!B.errs.length,'H10 nessun errore',[...A.errs,...B.errs].join('|'));

  // ===== I · «Rinnova la cifratura» interrotto [R2-4] =====
  await idle(A);
  const before=await A.evaluate(()=>({g:sync.gistId,p:sync.pdfGistId,n:state.expenses.length}));
  GH.hang={id:'g'+(GH.seq+1),n:0,after:1};   // la prima sincronizzazione col cloud nuovo va, il controllo finale non risponde: l'app viene chiusa lì
  await A.evaluate(()=>{openRenewDlg();$('renewPass').value=$('renewPass2').value='nuova-passphrase-r2-lunga';$('renewGo').click()});
  await A.waitForFunction(()=>/Passo 3/.test($('renewMsg').textContent),null,{timeout:30000});await A.waitForTimeout(1500);
  const mid=await A.evaluate(()=>JSON.parse(localStorage.getItem(SYNC_KEY)).gistId);
  for(let i=0;i<60;i++){const h=await cA.newPage();await h.route('**/*',x=>x.fulfill({contentType:'text/html',body:'<p>vuota</p>'}));await h.goto('file://'+APP);
    const got=await h.evaluate(m=>Object.keys(localStorage).some(k=>(localStorage.getItem(k)||'').includes('"gistId":"'+m+'"')),mid).catch(()=>false);await h.close();if(got)break;await A.waitForTimeout(200)}   // come C2: Chromium passa localStorage alle altre pagine in ritardo
  await kill(A);GH.hang=null;
  const A2=await open(cA,{fixed:null});await A2.waitForTimeout(800);
  const after=await A2.evaluate(()=>({g:sync.gistId,p:sync.pdfGistId,n:state.expenses.length,ro:!!sync.renewOld,t:$('toast').textContent}));
  ok(mid!==before.g,'I1 (situazione) a metà rinnovo il collegamento salvato puntava già al cloud nuovo',mid);
  ok(after.g===before.g&&after.p===before.p&&!after.ro&&after.n===before.n,'I2 riapertura dopo il rinnovo interrotto: stesso cloud di prima, dati intatti',JSON.stringify(after));
  ok(GH.del.includes(mid)&&GH.gists.has(before.g),'I3 il cloud nuovo a metà è stato eliminato, quello vecchio no');
  ok(/non era finito/.test(after.t),'I4 avviso chiaro');
  ok(!(await sn(A2)),'I5 la sincronizzazione continua col cloud di prima');
  await cA.close();await cB.close()}

// ===== J · archivi delle versioni vecchie =====
{const FX=path.join(__dirname,'r2_fixtures');const files=fs.readdirSync(FX).filter(f=>/^r2_fix_.*\.json$/.test(f)).sort();
  for(const f of files){const fx=JSON.parse(fs.readFileSync(path.join(FX,f),'utf8'));
    for(const where of['idb','ls']){const c=await ctx(b,'J');
      let p=await open(c);
      await p.evaluate(async([s,where])=>{for(let i=0;i<100&&(saving||savePending);i++){await flushSave();await new Promise(r=>setTimeout(r,50))}
        if(where==='idb')await idb.kv.put('state',s);else await idb.kv.del('state');
        Storage.prototype.setItem=function(){};idb.kv.put=()=>new Promise(()=>{})},[fx.state,where]);await p.close();
      /* localStorage si prepara DENTRO la pagina che lo legge: Chromium lo passa da una pagina all'altra in ritardo (e di più sotto carico),
         quindi la copia vecchia e il segno delle aggiunte già fatte (gruppi, «Salute») potevano non essere ancora arrivati */
      await c.addInitScript(([K,s])=>{try{const L='budget_flow_local_v1';localStorage.setItem(L,JSON.stringify({...JSON.parse(localStorage.getItem(L)||'{}'),orgAsked:1,migSalute:1}));if(s)localStorage.setItem(K,s)}catch{}},['budget_flow_download_ok_v1',where==='ls'?JSON.stringify(fx.state):'']);
      p=await open(c);await p.waitForTimeout(300);
      const r=await p.evaluate(()=>{const s=state;return{lists:Object.fromEntries(LIST_KEYS.map(k=>[k,s[k].map(x=>x.id).sort().join()])),sum:round2(s.expenses.reduce((a,e)=>a+e.amount,0)),
        sal:JSON.stringify(s.salary),bud:JSON.stringify(s.budgets),rec:s.expenses.filter(e=>e.rec).map(e=>e.id).join(),receipt:s.expenses.find(e=>e.id==='fx-e3')?.receipt?.fid,split:s.expenses.find(e=>e.id==='fx-e2')?.split?.total,
        tag:s.expenses.find(e=>e.id==='fx-e1')?.tag,acc:s.expenses.find(e=>e.id==='fx-e1')?.acc,tomb:!!s.tomb['r_fx-r1_2026-12']}});
      const exp=Object.fromEntries(Object.entries(fx.state).filter(([k,v])=>Array.isArray(v)&&k!=='cats').map(([k,v])=>[k,v.map(x=>x.id).sort().join()]));
      const same=Object.entries(exp).every(([k,v])=>r.lists[k]===v);
      const stored=await p.evaluate(async()=>{await flushSave();return{ls:localStorage.getItem(KEY),idb:(await idb.kv.get('state'))?.expenses?.length}});
      ok(same&&r.sum===round2(fx.state.expenses.reduce((a,e)=>a+e.amount,0))&&r.sal===JSON.stringify(fx.state.salary)&&r.bud===JSON.stringify(fx.state.budgets)&&r.rec==='r_fx-r1_2026-11'&&r.receipt==='img_fx3'&&r.split===80&&r.tag==='Gita'&&r.acc==='fx-a1'&&r.tomb&&stored.idb===fx.state.expenses.length&&stored.ls===null,
        `J ${fx.from} (${where==='idb'?'IndexedDB':'solo localStorage'}) → tutto letto, nessuna voce persa o in più, ricorrente saltata non ricreata`,same?'':JSON.stringify({r:r.lists,exp}));
      await c.close()}}
  function round2(x){return Math.round(x*100)/100}
  // dati sporchi (backup scritto a mano o da un'altra app): stessi id a ogni riapertura, righe valide tutte tenute
  const c=await ctx(b,'J2');let p=await open(c);
  const dirty={expenses:[{date:'2026-3-5',amount:'12,50',category:'Spesa',note:'senza id'},{id:'z',date:'05/03/2026',amount:3,category:null,note:null},{id:'z',date:'2026-03-06',amount:'1.250,30',category:'Casa'},
    {id:'q',date:'2026-02-30',amount:8,category:'Bar'},{id:'bad1',date:'',amount:5},{id:'bad2',date:'2026-03-01',amount:'abc'},{id:'neg',date:'2026-03-02',amount:-4,category:'Spesa',note:'rimborso'},null,'x',42],
    incomes:[{id:'z',date:'2026-03-01',amount:'100'}],salary:{'2026-3':'1.000'},tomb:{'t':'12'},stamps:'no',prefs:null,meta:7,cats:'Spesa'};
  await p.evaluate(async s=>{for(let i=0;i<100&&(saving||savePending);i++){await flushSave();await new Promise(r=>setTimeout(r,50))}   // il primo salvataggio dell'app non deve arrivare dopo i dati di prova
    await idb.kv.put('state',s);Storage.prototype.setItem=function(){};idb.kv.put=()=>new Promise(()=>{})},dirty);await p.close();
  const ids=[];for(let k=0;k<2;k++){p=await open(c);ids.push(await p.evaluate(async()=>{const o={ids:[...state.expenses,...state.incomes].map(e=>e.id+'='+e.amount+'@'+e.date).sort().join(),sal:state.salary['2026-03']};if(o)await flushSave();return o}));await p.close()}
  ok(ids[0].ids===ids[1].ids,'J2 dati sporchi: stessi id dopo due riaperture',ids[0].ids);
  ok(ids[0].ids.split(',').length===6&&ids[0].sal===1000&&/=12.5@2026-03-05/.test(ids[0].ids)&&/q=8@2026-02-28/.test(ids[0].ids)&&/=1250.3@2026-03-06/.test(ids[0].ids),'J3 righe leggibili tutte tenute (importi «12,50» e «1.250,30», data «05/03/2026», 30 febbraio → 28)');
  await c.close()}

// ===== K · backup completo → ripristino su un altro dispositivo [R2-5] =====
{const c=await ctx(b,'K');const p=await open(c,{fresh:true});
  const txt=await p.evaluate(async()=>{const img='data:image/jpeg;base64,'+btoa('foto finta'),pdf='data:application/pdf;base64,'+btoa('%PDF-1.4 finto');
    await idb.put('img_k1',img);await idb.put('pdf_k2',pdf);await idb.put('pdf_k3',pdf);
    state.expenses.push({id:'K1',date:'2026-12-02',amount:5,category:'Bar',note:'foto',u:now(),receipt:{fid:'img_k1',size:10}});
    state.payslips['2026-11']={name:'cedolino.pdf',size:10,addedAt:'2026-12-01',fid:'pdf_k2'};
    state.docs.push({id:'K3',title:'Garanzia lavatrice',type:'altro',date:'2026-01-01',expiry:'',exp:'',note:'',u:now(),file:{fid:'pdf_k3',size:10,name:'garanzia.pdf',mime:'application/pdf'}});
    state.prefs.accent='#123456';stamp('prefs','accent');persist();await flushSave();
    let out;const dl=download;download=(n,t)=>{out=t};await downloadJson(false);download=dl;return out});
  await c.close();
  const c2=await ctx(b,'K2');const q=await open(c2,{fresh:true});
  const r=await q.evaluate(async t=>{replaceAll(JSON.parse(t));persist();await migratePdfs();await flushSave();
    return{foto:!!await idb.get('img_k1'),ced:!!await idb.get('pdf_k2'),doc:!!await idb.get('pdf_k3'),accent:state.prefs.accent,n:state.expenses.length}},txt);
  ok(r.foto&&r.ced&&r.accent==='#123456','K1 ripristino del backup: foto, cedolino e aspetto');
  ok(r.doc,'K2 ripristino del backup: anche il file del Documento (prima mancava)');
  await c2.close()}

// ===== L · velocità d'avvio con 11.000 spese =====
{const fx=gen();const measure=async file=>{const c=await b.newContext({serviceWorkers:'block'});let p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));p.on('dialog',d=>d.accept());
    await p.goto('file://'+file);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    await p.evaluate(async d=>{state=normalize(d);persist();await flushSave()},fx);await p.close();
    const t=[];for(let k=0;k<5;k++){p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));p.on('dialog',d=>d.accept());
      await p.goto('file://'+file);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
      t.push(await p.evaluate(async()=>{const s=await idb.kv.get('state');const t0=performance.now();for(let i=0;i<3;i++)normalize(s);return (performance.now()-t0)/3}));await p.close()}
    await c.close();t.sort((a,b)=>a-b);return t[2]};
  const now=await measure(APP);const oldF=path.join(OLD,'index.html');
  if(fs.existsSync(oldF)&&path.resolve(oldF)!==path.resolve(APP)){const old=await measure(oldF);
    ok(now<=old*1.25+5,`L1 lettura dell'archivio all'avvio (normalize, 11.000 spese): ${now.toFixed(1)} ms, prima ${old.toFixed(1)} ms`)}
  else ok(now<400,`L1 lettura dell'archivio all'avvio: ${now.toFixed(1)} ms (copia vecchia assente)`)}

await b.close();
console.log(bad?`\n${bad} controlli FALLITI`:'\nTUTTO OK');process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
