// Giudice 86 · prove sulle correzioni A e B unite, solo dati INVENTATI, nessuna rete vera:
//  A) due dispositivi con GitHub SIMULATO: «Annulla» di «Organizza in gruppi» dopo che l'altro ha aggiunto, modificato, eliminato, rinominato,
//     cambiato budget e preferenze: niente perso, niente eliminato che torna, stessi dati alla fine; lo stesso per importazione e selezione
//  B) spesa divisa (conto, data, categoria, eliminazione, Annulla) contro un calcolo indipendente di saldi e debiti
//  C) riporto: Home, avvisi, Piani, Domande, chiusura del mese e Salute finanziaria dicono la stessa cosa
//  D) ricorrente col periodo ristretto: i mesi tolti tornano, quello eliminato a mano mai
//  E) importi piccoli veri
//  F) finestre con i pulsanti in vista: campo col fuoco mai coperto, una barra sola, ordine del Tab, poche sfocature; giro completo sul telefono
// Uso: node dev/tests/t_j86_giudice.js   (APP=percorso/index.html per un'altra copia)
const fs=require('fs'),path=require('path');const {chromium}=require('playwright');
const APP=path.resolve(process.env.APP||path.resolve(__dirname,'../../index.html')),DIR=path.dirname(APP),ORIGIN='https://bf.test';
const DATA=JSON.stringify(require('../guide/demo').demo());
let fail=0;const ok=(n,c,x)=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||x===undefined?'':'  → '+JSON.stringify(x).slice(0,500)));if(!c)fail++};
const eq=(n,g,w)=>ok(n,JSON.stringify(g)===JSON.stringify(w),{ottenuto:g,atteso:w});
const errs=[];
// ---------- GitHub simulato, in memoria ----------
const gists=new Map();let seq=0;
const H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};
function gh(route){const q=route.request(),u=new URL(q.url()),m=q.method(),J=(s,b)=>route.fulfill({status:s,contentType:'application/json',headers:H,body:JSON.stringify(b)});
  const view=g=>({id:g.id,description:g.description,public:false,files:Object.fromEntries(Object.entries(g.files).map(([k,v])=>[k,{filename:k,content:v,truncated:false}]))});
  if(m==='OPTIONS')return route.fulfill({status:204,headers:H});
  if(u.pathname==='/user')return J(200,{login:'utente-finto'});
  if(u.pathname==='/gists'&&m==='GET')return J(200,[...gists.values()].map(g=>({id:g.id,description:g.description})));
  if(u.pathname==='/gists'){const b=JSON.parse(q.postData()),g={id:'g'+(++seq),description:b.description,files:{}};for(const[k,v]of Object.entries(b.files||{}))g.files[k]=v.content;gists.set(g.id,g);return J(201,view(g))}
  const g=gists.get(u.pathname.split('/')[2]);if(!g)return J(404,{});
  if(m==='PATCH')for(const[k,v]of Object.entries(JSON.parse(q.postData()).files||{})){if(v===null)delete g.files[k];else g.files[k]=v.content}
  return J(200,view(g))}
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'};
async function open(b,{w=1280,h=860,touch=false,net=false,theme}={}){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,serviceWorkers:'block',locale:'it-IT',timezoneId:'Europe/Rome',colorScheme:theme||'light'});
  if(net)await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='api.github.com')return gh(r);if(u.origin!==ORIGIN)return r.abort();
    const f=path.join(DIR,u.pathname==='/'?'/index.html':u.pathname);return fs.existsSync(f)?r.fulfill({status:200,body:fs.readFileSync(f),contentType:MIME[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''})});
  await c.addInitScript(()=>{if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,demoKeep:1,syncSnooze:9e15,instSnooze:9e15}))});
  const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  if(!net)await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));
  await p.goto(net?ORIGIN+'/index.html':'file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(250);
  await p.evaluate(()=>{const T=window.T={};T.e=(id,date,amount,category,x={})=>({id,date,amount,category,note:'',u:1,...x});
    T.seed=(o={})=>{Object.assign(state,{expenses:[],incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],goalMoves:[],loans:[],accounts:[],transfers:[],debts:[],docs:[],salary:{},stamps:{},tomb:{},catStyle:{},cats:['Auto','Bar','Spesa']},o);state.prefs=o.prefs||{};state=normalize(state);idxValid=false;save()};
    T.grab=()=>T.btn=[...document.querySelectorAll('#toast button')].find(x=>x.textContent==='Annulla');T.undo=()=>(T.grab()).click();
    T.t=id=>$(id).textContent.replace(/\s+/g,' ').trim();
    T.sel=(ids,act,id,v)=>{show('mov');stopSel();ids.forEach((x,i)=>i?selToggle(x):startSel('moves',x));openSelDlg(act);if(id)$(id).value=v;selApply()}});
  return p}
const idle=p=>p.waitForFunction(()=>!syncSt.busy,null,{timeout:30000});
const sync=async p=>{await idle(p);await p.evaluate(()=>{clearTimeout(syncSt.timer);return syncNow()});await idle(p)};
(async()=>{
const b=await chromium.launch(),t0=Date.now();
// ===================== A) due dispositivi =====================
{const A=await open(b,{net:true}),B=await open(b,{net:true});
  for(const p of[A,B]){await p.evaluate(()=>{T.seed();show('dati')});await p.fill('#syncToken','ghp_FINTOtokenJ86uno0000000000000000000001');await p.fill('#syncPass','lampione-quaderno-salvia-86');await p.click('#btnConnect');
    await p.waitForFunction(()=>sync&&sync.lastSyncAt&&!syncSt.busy,null,{timeout:30000})}
  const all=async()=>{await sync(A);await sync(B);await sync(A);await sync(B)};
  const same=async()=>{const f=p=>p.evaluate(()=>stable(shared(state)));return await f(A)===await f(B)};
  const base=o=>A.evaluate(o=>{const u=now();const X=(id,a,c)=>T.e(id,'2026-12-05',a,c,{u});
    for(const e of state.expenses)tombstone(e.id,e);for(const g of state.groups)tombstone(g.id,g);for(const r of state.recurring)tombstone(r.id,r);
    replaceAll({expenses:[X('v'+o,20,'Benzina'),X('m'+o,5,'Benzina'),X('k'+o,9,'Benzina'),X('r'+o,7,'Bar')],cats:['Benzina','Bar','Spesa','Vuota'],budgets:{Benzina:80,Bar:30},recurring:[{id:'q'+o,day:28,amount:15,category:'Benzina',note:'pieno',start:'2099-01',end:'',u}],
      prefs:{needCats:['Benzina'],carry:{'c:Benzina':{m:'a',cap:2,from:'2026-11'}}},catStyle:{Benzina:{c:'#aa3311',i:'⛽'}}});save()},o);
  const org=async()=>{const r=await A.evaluate(()=>{openOrg();$('orgApply').click();T.grab();return[state.groups.length>3,state.expenses.some(e=>e.category==='Carburante'),!!T.btn]});await A.waitForTimeout(250);return r};   // pausa: le modifiche dell’altro vengono davvero dopo
  const undo=()=>A.evaluate(()=>{T.btn.click()});
  const view=p=>p.evaluate(()=>({sp:state.expenses.map(e=>e.id+' '+e.amount+' '+e.category).sort(),cats:[...state.cats].sort(),bud:{...state.budgets},grp:state.groups.map(g=>g.name),cg:{...state.catGroup},need:state.prefs.needCats||[],carry:Object.keys(state.prefs.carry||{}),sal:{...state.salary},rec:state.recurring.map(r=>r.category),sty:Object.keys(state.catStyle)}));
  // 1) l'altro dispositivo lavora DOPO aver ricevuto l'organizzazione
  await base(1);await all();eq('A1 organizza: gruppi creati, «Annulla» offerto',await org(),[true,true,true]);await sync(A);await sync(B);
  await B.evaluate(()=>{const E=id=>state.expenses.find(e=>e.id===id);state.expenses.push(T.e('n1','2026-12-19',77,'Bar',{u:now()}));const m=E('m1');m.amount=6;m.u=nowFor(m);idxValid=false;removeItem('k1',true);
    state.salary['2026-12']=1500;stamp('salary','2026-12');state.budgets.Spesa=200;stamp('budgets','Spesa');state.cats.push('Nuova');stamp('cats','Nuova');prefSet('needCats',[...state.prefs.needCats,'Spesa'].sort());save()});
  await sync(B);await sync(A);await undo();const v1=await view(A);
  const want={sp:['m1 6 Benzina','n1 77 Bar','r1 7 Bar','v1 20 Benzina'],cats:['Auto','Bar','Benzina','Nuova','Spesa','Vuota'],bud:{Bar:30,Benzina:80,Spesa:200},grp:[],cg:{},need:['Benzina','Spesa'],carry:['c:Benzina'],sal:{'2026-12':1500},rec:['Benzina'],sty:['Benzina']};
  const srt=v=>({...v,bud:Object.fromEntries(Object.entries(v.bud).sort())});
  eq('A2 …arrivano una spesa, una modifica, un’eliminazione, stipendio, budget, categoria e preferenza: «Annulla» toglie solo i gruppi',srt(v1),want);
  await all();eq('A3 …e dopo la sincronizzazione è ancora tutto lì',srt(await view(A)),want);ok('A4 …i due dispositivi hanno gli stessi dati',await same());
  // 2) l'altro era offline: lavora sui dati di prima, rinomina una categoria che l'organizzazione aveva unito
  await base(2);await all();await org();
  await B.evaluate(()=>{state.expenses.push(T.e('n2','2026-12-19',50,'Benzina',{u:now()}));idxValid=false;renameCategory('Benzina','Distributore');renameCategory('Bar','Caffetteria');removeItem('k2',true);state.budgets.Distributore=90;stamp('budgets','Distributore');save()});
  await sync(A);await sync(B);await sync(A);await undo();await all();const v2=await view(A);
  eq('A5 rinomine e budget fatti offline sull’altro: restano, nessuna spesa persa né tornata',[v2.sp,v2.grp,v2.bud.Distributore,v2.bud.Caffetteria,v2.cats.includes('Bar')],[['m2 5 Distributore','n2 50 Distributore','r2 7 Caffetteria','v2 20 Distributore'],[],90,30,false]);ok('A6 …stessi dati sui due dispositivi',await same());
  // 3) gruppo con lo stesso nome creato sull'altro: non sparisce
  await base(3);await all();await org();await B.evaluate(()=>{const g=addGroup('Bollette',{budget:150});setCatGroup('Vuota',g.id);save()});await sync(B);await sync(A);await undo();await all();const v3=await A.evaluate(()=>state.groups.map(g=>g.name+' '+g.budget));
  eq('A7 gruppo «Bollette» creato sull’altro nel frattempo: resta col suo budget',[v3,await A.evaluate(()=>grpOf('Vuota')?.name)],[['Bollette 150'],'Bollette']);ok('A8 …stessi dati sui due dispositivi',await same());
  // 4) selezione multipla: l'altro cambia l'importo prima dell'Annulla; un'eliminata che intanto è tornata non si raddoppia
  await base(4);await all();await A.evaluate(()=>{T.sel(['v4','m4'],'cat','sdCat','Bar');T.grab()});await sync(A);await sync(B);
  await B.evaluate(()=>{const m=state.expenses.find(e=>e.id==='m4');m.amount=55;m.u=nowFor(m);idxValid=false;save()});await sync(B);await sync(A);await undo();await all();
  eq('A9 selezione multipla › categoria, importo cambiato altrove, Annulla: torna la categoria, resta l’importo',(await view(A)).sp,['k4 9 Benzina','m4 55 Benzina','r4 7 Bar','v4 20 Benzina']);
  await A.evaluate(()=>{T.sel(['v4','k4'],'del');T.grab()});await B.evaluate(()=>{const m=state.expenses.find(e=>e.id==='v4');m.amount=21;m.u=now()+5000;idxValid=false;save()});await sync(B);await sync(A);await undo();
  eq('A10 eliminata qui e modificata dopo sull’altro: con Annulla c’è una volta sola',(await view(A)).sp,['k4 9 Benzina','m4 55 Benzina','r4 7 Bar','v4 21 Benzina']);await all();ok('A11 …stessi dati sui due dispositivi',await same());
  // 5) importazione con aggiornamento e stipendio
  const im=await A.evaluate(()=>{const u=now(),e=state.expenses.find(x=>x.id==='m4'),bk=stable(state.salary);Object.assign(imp,{mode:'list',newCats:{},qs:[],budPlan:null,txs:[{sel:true,upd:'m4',amount:60,note:'dal file',kind:'exp',date:e.date},{sel:true,sal:true,kind:'inc',date:'2026-11-27',amount:1400,note:'stipendio',id:'bk_s'},{sel:true,kind:'exp',cat:'Bar',date:'2026-11-20',amount:3,note:'x',id:'bk_x'}]});doImport();T.grab();
    // arrivano dall'altro dispositivo: categoria cambiata, stipendio corretto, una spesa nuova
    const R=structuredClone(state),m=R.expenses.find(x=>x.id==='m4');m.category='Spesa';m.u=now()+9;R.salary['2026-11']=1450;R.stamps['salary:2026-11']=now()+9;R.expenses.push(T.e('n5','2026-12-01',4,'Bar',{u:now()}));state=mergeStates(state,fromShared(JSON.parse(stable(shared(R)))));idxValid=false;
    T.btn.click();const q=state.expenses.find(x=>x.id==='m4');return[q.amount,q.category,state.salary['2026-11'],state.expenses.some(x=>x.id==='bk_x'),state.expenses.some(x=>x.id==='n5')]});
  eq('A12 importazione, poi Annulla: via ciò che ha messo il file, restano le modifiche arrivate dall’altro',im,[55,'Spesa',1450,false,true]);
  await A.context().close();await B.context().close()}
console.log('   '+((Date.now()-t0)/1000).toFixed(0)+' s');
// ===================== B) spesa divisa contro un calcolo indipendente =====================
{const p=await open(b),E=(f,x)=>p.evaluate(f,x);
  await E(()=>{T.ref=()=>{const C=x=>Math.round(x*100),o={};for(const a of state.accounts){let c=C(a.initial);for(const e of state.expenses){const own=e.acc===a.id;if(own)c-=e.split&&e.split.paid==='me'?C(e.split.total):C(e.amount)}o[a.id]=c/100}
      let d=0;for(const e of state.expenses)if(e.split)d+=e.split.paid==='me'?C(e.split.total)-C(e.amount):-C(e.amount);o.deb=d/100;return o};
    T.app=()=>({...Object.fromEntries(state.accounts.map(a=>[a.id,accBalance(a)])),deb:round2(debtSummary().reduce((a,x)=>a+x.net,0))});
    T.ok=()=>stable(T.ref())===stable(T.app());T.full=()=>stable([state.expenses,state.debts].map(L=>L.map(({u,...x})=>x).sort((a,b)=>a.id<b.id?-1:1)));
    T.seed({accounts:[{id:'a',name:'Banca',initial:1000,since:'2026-01-01',u:1},{id:'b',name:'Contanti',initial:500,since:'2026-01-01',u:1}],
      expenses:[T.e('x','2026-12-10',30,'Bar',{acc:'a',split:{person:'Luca',total:60,paid:'me'}}),T.e('y','2026-12-11',12.35,'Bar',{split:{person:'Sara',total:24.7,paid:'them'}}),T.e('z','2026-12-12',8,'Auto',{acc:'a'})],
      debts:[{id:'d',date:'2026-12-10',person:'Luca',amount:30,dir:'they',acc:'a',exp:'x',u:1},{id:'g',date:'2026-12-11',person:'Sara',amount:12.35,dir:'me',acc:'',exp:'y',u:1}]})});
  const r=await E(()=>{const o=[],f0=T.full(),k=[T.ok()],step=(n,fn)=>{fn();const a=T.ok(),btn=T.grab(),ch=T.full()!==f0;btn.click();o.push(n+': '+[a,ch,T.ok(),T.full()===f0].join())};const all=['x','z'];
    step('sel conto',()=>T.sel(all,'acc','sdAcc','b'));step('sel nessun conto',()=>T.sel(all,'acc','sdAcc',''));step('sel data',()=>T.sel(all,'date','sdDate','2026-11-03'));step('sel categoria',()=>T.sel(['x','y'],'cat','sdCat','Spesa'));step('sel elimina',()=>T.sel(['x','y','z'],'del'));
    const ed=fn=>()=>{openEdit('x');fn();saveExpense()};step('mod conto',ed(()=>$('eAcc').value='b'));step('mod data',ed(()=>$('eDate').value='2026-11-03'));step('mod importo',ed(()=>$('eAmount').value='45'));step('mod categoria',ed(()=>$('eCat').value='Auto'));step('mod elimina',()=>{openEdit('x');$('btnDelete').click()});return[k,o]});
  ok('B1 divisa: conto, data, categoria, importo ed eliminazione (selezione e Modifica) = calcolo a parte, e «Annulla» rimette tutto',r[0][0]&&r[1].length===10&&r[1].every(x=>/: true,true,true,true$/.test(x)),r);

  // ===================== C) riporto =====================
  await E(()=>{T.seed({salary:{'2026-10':2000,'2026-11':2000,'2026-12':2000},groups:[{id:'g1',name:'Casa',budget:100,order:1,u:1}],cats:['Auto','Bar','Spesa'],catGroup:{Spesa:'g1'},budgets:{Bar:100},
      expenses:[T.e('1','2026-10-05',20,'Bar'),T.e('2','2026-11-05',115,'Bar'),T.e('3','2026-12-05',95,'Bar'),T.e('4','2026-10-05',20,'Spesa'),T.e('5','2026-11-05',115,'Spesa'),T.e('6','2026-12-05',95,'Spesa')],prefs:{carry:{'c:Bar':{m:'a',cap:3,from:'2026-10'},'g:g1':{m:'a',cap:3,from:'2026-10'}}}})});
  eq('C1 dicembre con 65 € di riporto: Piani, budget della Home, «Categorie», Domande e riepilogo usano 165 €',await E(()=>{const n=(k,t)=>(t.match(/165,00/g)||[]).length>=k,L=dashLayout();L.off=L.off.filter(k=>!['homeBud','catCard'].includes(k));saveDash(L);const o=[];
    show('budget');o.push(n(2,T.t('budgetList')));show('dash');o.push(n(2,T.t('hbList')),n(1,T.t('catBreakdown')));show('dom');o.push(n(2,T.t('dqBudList')));return[...o,monthSummary(2026,12).over.length]}),[true,true,true,true,0]);
  eq('C2 novembre (115 su 180): Salute finanziaria dice 4 budget rispettati su 4, come il riepilogo',await E(()=>{const h=healthScore().parts.find(x=>x.k==='bud').txt;return[h.split(' negli')[0],monthSummary(2026,10).over.length+monthSummary(2026,11).over.length]}),['4 su 4',0]);
  await p.clock.setFixedTime(new Date('2027-01-03T10:00:00+01:00'));
  eq('C3 chiusura di dicembre (150 su 165): né il riepilogo né le righe dei budget dicono «superato»',await E(()=>{for(const i of['3','6'])state.expenses.find(e=>e.id===i).amount=150;idxValid=false;save();openSummary(2026,12,true);const t=T.t('sumBody'),c=T.t('closeBud');$('sumDlg').close();return[/superat/i.test(t),(c.match(/150,00 € di 165,00/g)||[]).length]}),[false,2]);
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));

  // ===================== D) ricorrente =====================
  eq('D1 mese eliminato a mano, periodo ristretto, poi riallargato: tornano gli altri, lui no; poi eliminato di nuovo resta via',await E(()=>{const M=()=>state.expenses.map(e=>e.date.slice(5,7)).sort().join(),set=(s,e)=>{editRec('rr');$('rStart').value=s;$('rEnd').value=e;saveRec();return M()},o=[];
    T.seed({recurring:[{id:'rr',day:10,amount:10,category:'Bar',note:'abbo',start:'2026-08',end:'',u:1}]});applyRecurring();save();removeItem('r_rr_2026-10',true);o.push(set('2026-08','2026-09'));editRec('rr');$('rAmount').value='11';saveRec();o.push(set('2026-08',''));removeItem('r_rr_2026-11',true);o.push(set('2026-08','2026-09'),set('2026-08',''));
    // l'unione con una copia vecchia (lapidi comprese) non cambia niente
    state=mergeStates(state,fromShared(JSON.parse(stable(shared(state)))));idxValid=false;applyRecurring();o.push(M());return o}),['08,09','08,09,11,12','08,09','08,09,12','08,09,12']);

  // ===================== E) importi piccoli =====================
  eq('E1 un centesimo resta un centesimo; sotto mezzo centesimo è zero senza segno',await E(()=>[.01,-.01,.004,-.004,-.005,-0].map(v=>euroRaw(v).replace(/\s/g,' '))),['0,01 €','-0,01 €','0,00 €','0,00 €','-0,01 €','0,00 €']);
  eq('E2 percentuali',await E(()=>[.04,-.04,-.06,-12.34].map(pct1)),['0,0%','0,0%','-0,1%','-12,3%']);
  eq('E3 rimborso di un centesimo: in Movimenti, nel campo di Modifica e nel CSV',await E(()=>{T.seed({expenses:[T.e('1','2026-12-05',-.01,'Bar'),T.e('2','2026-12-06',.01,'Bar')]});show('mov');const t=T.t('moves');openEdit('1');const f=$('eAmount').value;closeModal();let csv='';const o=window.download;window.download=(n,c)=>{csv=c};exportCsv();window.download=o;return[/0,01/.test(t),f,/-0,01/.test(csv)]}),[true,'-0,01',true]);
  await p.context().close()}
console.log('   '+((Date.now()-t0)/1000).toFixed(0)+' s');

// ===================== F) finestre e giro completo =====================
const load=(p,s)=>p.evaluate(([d,s])=>{state=normalize(JSON.parse(d));state.meta.lastBackupAt=new Date().toISOString();idxValid=false;save();if(s)setOpt('scale','local',s);show('dash')},[DATA,s||'']);
const IMPCSV='Data,Descrizione,Importo\n'+[...Array(14)].map((_,i)=>`${String(i+1).padStart(2,'0')}/12/2026,PAGAMENTO POS NEGOZIO INVENTATO ${i},"-1${i+10},50"`).join('\n');
for(const[w,h,s,theme,look]of[[360,640],[360,340,'1.22','dark','glass'],[360,340,'','light','flat']]){const p=await open(b,{w,h,touch:true,theme});await load(p,s);if(look)await p.evaluate(l=>setOpt('card','sync',l),look);
  const bad=[];for(const[id,f]of[['modal',()=>openEdit(state.expenses.find(e=>!e.rec).id)],['impDlg',async()=>{await startImport(new File([window.CSV],'estratto.csv',{type:'text/csv'}));$('impMapBox').open=true}],['orgDlg',()=>openOrg()],['loanDlg',()=>openLoan(state.loans[0])],['pickDlg',()=>{openAnnual()}]]){
    await p.evaluate(c=>{window.CSV=c},IMPCSV);await p.evaluate(f);await p.waitForTimeout(300);
    bad.push(...await p.evaluate(async id=>{const d=$(id),bar=id==='modal'?$('btnSave').parentElement:[...d.querySelectorAll('.sheetBtns')].pop(),sh=d.querySelector('.sheet'),o=[],R=e=>e.getBoundingClientRect();if(R(bar).bottom>innerHeight+1)o.push(id+': pulsanti fuori');
      const els=[...d.querySelectorAll('input,select,textarea,button,summary')].filter(e=>e.checkVisibility()&&!e.disabled&&!bar.contains(e));for(const e of els.slice(0,25)){e.focus();await new Promise(r=>requestAnimationFrame(r));if(R(e).bottom>R(bar).top+1||R(e).top<R(sh).top-1)o.push(id+': coperto '+(e.id||e.textContent.slice(0,15)))}
      if(d.scrollHeight>d.clientHeight+1&&sh.scrollHeight>sh.clientHeight+1)o.push(id+': doppia barra');
      const bl=[...document.querySelectorAll('body *')].filter(e=>{const c=getComputedStyle(e),r=R(e);return c.backdropFilter!=='none'&&c.visibility!=='hidden'&&r.width&&r.bottom>0&&r.top<innerHeight}).length;if(bl>3)o.push(id+': '+bl+' sfocature');d.close();return o},id));await p.waitForTimeout(100)}
  ok(`F1 ${w}×${h} ${s?'testo molto grande ':''}${look||''}: pulsanti in vista, nessun campo coperto, una barra, al massimo 3 sfocature`,!bad.length,bad);
  const cut=await p.evaluate(()=>{const g=state.groups[0];g.name='Assicurazioni e manutenzioni casa';g.budget=12345.67;state.budgets.Animali=12345.67;state.prefs.carry={'c:Animali':{m:'a',cap:3,from:'2026-10'}};idxValid=false;save();show('budget');const q=[document.querySelector('[data-g-budget]'),document.querySelector('[data-budget="Animali"]')],n=document.querySelector('.grpHead .nm b span');
    return[...q.map(i=>i.scrollWidth<=i.clientWidth),n.scrollWidth<=n.clientWidth+1,n.scrollHeight<=n.clientHeight+2,document.documentElement.scrollWidth<=innerWidth]});
  ok(`F2 ${w} px ${s?'testo molto grande':''}: «12345,67» e nome lungo interi in Piani`,cut.every(Boolean),cut);await p.context().close()}
{const p=await open(b,{w:360,h:740,touch:true});await load(p);await p.evaluate(()=>{show('mov');scrollTo(0,600)});await p.emulateMedia({media:'print'});await p.waitForTimeout(200);
  const r=await p.evaluate(()=>{const h=document.querySelector('header.top').getBoundingClientRect(),m=document.querySelector('main').getBoundingClientRect();return[Math.round(h.bottom),Math.round(m.top)]});ok('F5 stampa dalla pagina scorsa: il titolo non finisce sopra i movimenti',r[0]<=r[1]+1,r);await p.context().close()}
for(const[w,touch]of[[360,true],[1366,false]]){const p=await open(b,{w,h:768,touch});await load(p);
  const t=await p.evaluate(()=>{openEdit(state.expenses.find(e=>!e.rec).id);$('modal').querySelector('.sheet').scrollTop=9999;const L=[...$('modal').querySelectorAll('button')].filter(e=>e.offsetParent&&e.closest('.sheetBtns')),R=L.map(e=>e.getBoundingClientRect());const good=R.every((r,i)=>!i||r.top>R[i-1].top+5||(Math.abs(r.top-R[i-1].top)<=5&&r.left>R[i-1].left));return[good,L.map(e=>e.textContent)]});
  ok(`F3 ${w} px: il tasto Tab segue l’ordine che si vede (${t[1].length} pulsanti)`,t[0]&&t[1].length===6,t);await p.context().close()}
{const p=await open(b,{w:360,h:740,touch:true}),W=t=>p.waitForTimeout(t||300);await p.evaluate(()=>{T.seed({accounts:[{id:'a',name:'Banca',initial:1000,since:'2026-01-01',u:1}]});show('mov')});const sal=()=>p.evaluate(()=>[state.expenses.length,state.debts.length,accBalance(accOf('a'))]),und=()=>p.locator('#toast button',{hasText:'Annulla'}).tap();const o=[];
  await p.locator('#navAdd').tap();await W(500);await p.fill('#aAmount','60');await p.evaluate(()=>{$('aAcc').value='a';$('aCat').value='Bar'});await p.evaluate(()=>$('aSplitBtn').click());await p.fill('#aPerson','Luca');await p.locator('#btnAdd').tap();await W(600);await p.evaluate(()=>{if($('addSheet').classList.contains('open'))closeAdd(true)});await W(500);o.push(await sal());
  await p.evaluate(()=>show('mov'));await p.locator('#moves .item').first().tap();await W();await p.fill('#eAmount','40');await p.locator('#btnSave').tap();await W();o.push(await sal());const foc=await p.evaluate(()=>document.activeElement?.classList.contains('item'));
  await und();await W();o.push(await sal());await p.locator('#moves .item').first().tap();await W();await p.locator('#btnDelete').tap();await W();o.push(await sal());await und();await W();o.push(await sal());
  eq('F4 telefono: aggiungi divisa → modifica → annulla → elimina → annulla (movimenti, debiti, saldo) e fuoco sulla spesa salvata',[o,foc],[[[1,1,940],[1,1,920],[1,1,940],[0,0,1000],[1,1,940]],true]);await p.context().close()}
console.log('   '+((Date.now()-t0)/1000).toFixed(0)+' s');
ok('nessun errore di pagina',!errs.length,errs);await b.close();console.log(fail?`\nFALLITI: ${fail}`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL',e);process.exit(1)});
