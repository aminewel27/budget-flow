// 2026.12.86 · interazioni tra funzioni: spesa divisa in selezione multipla, «Annulla» dell'organizzazione dopo una sincronizzazione, riporto in Home e negli avvisi,
// zero esatto, rinomina con filtro e budget scelti, CSV con nota lunga, periodo di una ricorrente. Solo dati INVENTATI.
// Uso: node dev/tests/t_a86_interazioni.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g)+' atteso '+JSON.stringify(w)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch(),errs=[],c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'}),p=await c.newPage(),E=(f,x)=>p.evaluate(f,x);
  p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await E(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await W(850);
  await E(()=>{if($('tourDlg').open)$('tourDlg').close();
    const T=window.T={};T.e=(id,date,amount,category,x={})=>({id,date,amount,category,note:'',u:1,...x});
    T.seed=(o={})=>{Object.assign(state,{expenses:[],incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],goalMoves:[],loans:[],accounts:[],transfers:[],debts:[],salary:{},stamps:{},tomb:{},catStyle:{},cats:['Auto','Bar','Spesa']},o);
      state.prefs=o.prefs||{};local.demoKeep=1;local.orgAsked=1;delete local.homeOpt;state=normalize(state);idxValid=false;save()};
    T.undo=()=>[...document.querySelectorAll('#toast button')].find(x=>x.textContent==='Annulla').click();
    T.t=id=>$(id).textContent.replace(/\s+/g,' ').trim();
    T.add=async(a,c)=>{openAdd();$('aAmount').value=a;$('aCat').value=c;$('aDate').value='2026-12-20';await addQuick();const t=T.t('toast');await new Promise(r=>setTimeout(r,150));return t};   // la pausa lascia finire il passo «Indietro» del pannello
    const L=dashLayout();L.off=L.off.filter(k=>!['homeBud','catCard'].includes(k));saveDash(L)});

  // 1) spesa divisa pagata da me: conto e data cambiati dalla selezione multipla
  await E(()=>{T.seed({accounts:[{id:'a',name:'Banca',initial:1000,since:'2026-01-01',u:1},{id:'b',name:'Contanti',initial:500,since:'2026-01-01',u:1}],
    expenses:[T.e('x','2026-12-10',30,'Bar',{acc:'a',split:{person:'Luca',total:60,paid:'me'}})],debts:[{id:'d',date:'2026-12-10',person:'Luca',amount:30,dir:'they',acc:'a',exp:'x',u:1}]});
    T.sal=()=>[accBalance(accOf('a')),accBalance(accOf('b')),state.debts[0].date];
    T.sel=(act,id,v)=>{show('mov');startSel('moves','x');openSelDlg(act);$(id).value=v;selApply();return T.sal()}});
  eq('divisa, prima: 60 € escono dalla Banca',await E(()=>T.sal()),[940,500,'2026-12-10']);
  eq('divisa: «Conto» su più movimenti sposta tutti i 60 €',await E(()=>T.sel('acc','sdAcc','b')),[1000,440,'2026-12-10']);
  eq('…e «Annulla» rimette i saldi',await E(()=>{T.undo();return T.sal()}),[940,500,'2026-12-10']);
  eq('divisa: «Data» porta con sé il credito',await E(()=>T.sel('date','sdDate','2026-11-03')),[940,500,'2026-11-03']);
  eq('…e «Annulla» rimette la data',await E(()=>{T.undo();return T.sal()}),[940,500,'2026-12-10']);

  // 2) «Annulla» di «Organizza in gruppi» dopo una sincronizzazione
  eq('organizza, arrivano una spesa, una modifica, un’eliminazione e uno stipendio da un altro dispositivo, Annulla: resta tutto, anche dopo la sincronizzazione seguente',await E(()=>{
    T.seed({cats:['Benzina','Bar'],expenses:[T.e('v','2026-12-05',20,'Benzina'),T.e('m','2026-12-06',5,'Benzina'),T.e('k','2026-12-07',9,'Bar')]});const s0=structuredClone(state),snap=applyOrg();
    const R=structuredClone(s0),t=Date.now()+5e3;R.expenses.push(T.e('n','2026-12-19',77,'Bar',{u:t}));Object.assign(R.expenses.find(e=>e.id==='m'),{amount:6,u:t});R.expenses=R.expenses.filter(e=>e.id!=='k');R.tomb.k=t;R.salary['2026-12']=1500;R.stamps['salary:2026-12']=t;
    const go=()=>{state=normalize(mergeStates(state,normalize(structuredClone(R))));idxValid=false};go();undoOrg(snap);
    const v=()=>[state.expenses.map(e=>e.id+e.amount+e.category).sort(),state.salary['2026-12']||0,state.groups.length];const a=v();go();return[a,JSON.stringify(v())===JSON.stringify(a)]}),[[['m6Benzina','n77Bar','v20Benzina'],1500,0],true]);
  eq('organizza e Annulla senza sincronizzazione: come prima',await E(()=>{T.seed({cats:['Benzina','Bar'],budgets:{Benzina:80},expenses:[T.e('v','2026-12-05',20,'Benzina')]});local.homeOpt={bud:['c:Benzina']};
    undoOrg(applyOrg());return[state.cats,state.budgets,state.groups.length,state.expenses[0].category,local.homeOpt.bud]}),[['Benzina','Bar'],{Benzina:80},0,'Benzina',['c:Benzina']]);

  // 3) riporto: stesso budget in Piani, Home e avvisi
  const old=()=>[T.e('1','2026-10-05',20,'Bar'),T.e('2','2026-11-05',90,'Bar'),T.e('3','2026-12-05',95,'Bar')];await E(`T.old=${old}`);
  const di=await E(async()=>{T.seed({budgets:{Bar:100},expenses:T.old(),prefs:{carry:{'c:Bar':{m:'a',cap:3,from:'2026-10'}}}});show('dash');const a=T.t('catBreakdown');const w=await T.add('20','Bar');const w2=await T.add('90','Bar');return[/190,00/.test(a)&&!/ 100,00/.test(a),/superato/.test(w),(w2.match(/superato \([^)]*\)/)||[''])[0]]});
  eq('categoria con 90 € di riporto: Home «di 190», avviso solo oltre 190',di,[true,false,'superato (205,00 € di 190,00 €)']);
  const dg=await E(async()=>{T.seed({groups:[{id:'g1',name:'Vita',budget:100,order:1,u:1}],catGroup:{Bar:'g1'},expenses:T.old(),prefs:{carry:{'g:g1':{m:'a',cap:3,from:'2026-10'}}}});show('dash');const a=T.t('catBreakdown');const w=await T.add('20','Bar');const w2=await T.add('90','Bar');return[/di 190,00/.test(a),/superato/.test(w),(w2.match(/superato \([^)]*\)/)||[''])[0]]});
  eq('gruppo con riporto: uguale',dg,[true,false,'superato (205,00 € di 190,00 €)']);
  eq('riporto negativo che azzera il budget: niente NaN o Infinity',await E(async()=>{T.seed({budgets:{Bar:50},expenses:[T.e('1','2026-11-05',200,'Bar')],prefs:{carry:{'c:Bar':{m:'as',cap:3,from:'2026-11'}}}});show('dash');const w=await T.add('5','Bar');show('dash');const t=w+T.t('catBreakdown')+T.t('hbList');return[/NaN|Infinity/.test(t),/superato \(5,00 € di 0,00 €\)/.test(w)]}),[false,true]);

  // 4) zero esatto
  eq('tre spese che fanno esattamente il budget del gruppo: non è «Superato»',await E(()=>{T.seed({groups:[{id:'g1',name:'Vita',budget:100,order:1,u:1}],catGroup:{Bar:'g1',Spesa:'g1',Auto:'g1'},expenses:[T.e('1','2026-12-05',27.6,'Auto'),T.e('2','2026-12-05',36.7,'Bar'),T.e('3','2026-12-05',35.7,'Spesa')]});show('dash');return/Superato/.test(T.t('hbList'))}),false);
  eq('entrate = spese, rimborsi che pareggiano: mai «-0,00 €» e mai in rosso',await E(()=>{T.seed({salary:{'2026-12':.1},incomes:[{id:'i',date:'2026-12-02',amount:.7,note:'x',u:1}],expenses:[T.e('1','2026-12-05',.8,'Bar'),T.e('2','2026-12-06',-.1,'Bar'),T.e('3','2026-12-06',-.2,'Bar'),T.e('4','2026-12-06',.3,'Bar')]});
    const r=[];for(const[t,id]of[['anno','annualTable'],['cal','bigCal'],['mov','moves']]){show(t);r.push(/-0,0/.test(T.t(id)))}return[...r,!!document.querySelector('#annualTable td.neg')]}),[false,false,false,false]);

  // 5) rinomina: filtro aperto e budget scelti nella Home
  eq('rinomina con filtro aperto: la ricerca resta su quella categoria',await E(()=>{T.seed({budgets:{Bar:50,Auto:100,Spesa:200},expenses:[T.e('1','2026-12-05',20,'Bar'),T.e('2','2026-12-05',33,'Auto')]});local.homeOpt={bud:['c:Bar']};show('mov');$('fCat').value='Bar';renderMoves();renameCategory('Bar','Caffè');return[$('fCat').value,movIds]}),['Caffè',['1']]);
  eq('…e il budget scelto per la Home resta quello',await E(()=>budPins().list.map(x=>x.k)),['c:Caffè']);
  eq('eliminata spostando le spese: filtro e budget scelto seguono',await E(()=>{deleteCategory('Caffè','Auto');return[$('fCat').value,movIds.length,budPins().list.map(x=>x.k)]}),['Auto',2,['c:Auto']]);

  // 6) CSV dell'app riletto dall'app: la nota resta intera
  eq('nota di 120 caratteri esportata e reimportata',await E(async()=>{const nota=('Regalo per il compleanno di zia, diviso con i cugini: libro, fiori e biglietto '.repeat(2)).slice(0,120).trim();T.seed({expenses:[T.e('1','2026-12-05',20,'Bar',{note:nota})]});
    let csv='';const o=window.download;window.download=(n,c)=>{csv=c};exportCsv();window.download=o;state.expenses=[];state.tomb={};idxValid=false;save();await startImport(new File([csv],'budget.csv',{type:'text/csv'}));doImport();if($('impDlg').open)$('impDlg').close();return state.expenses.map(e=>e.note===nota)}),[true]);

  // 7) ricorrenti
  const mesi='T.m=()=>state.expenses.map(e=>e.date.slice(0,7)).sort()';await E(mesi);
  eq('fine messa per sbaglio a settembre e poi tolta: i mesi tornano',await E(()=>{T.seed({recurring:[{id:'rr',day:31,amount:10,category:'Bar',note:'abbo',start:'2026-08',end:'',u:1}]});applyRecurring();save();editRec('rr');$('rEnd').value='2026-09';saveRec();const a=T.m();editRec('rr');$('rEnd').value='';saveRec();return[a,T.m()]}),[['2026-08','2026-09'],['2026-08','2026-09','2026-10','2026-11']]);
  eq('un mese eliminato a mano dentro il periodo non torna modificando la regola',await E(()=>{removeItem('r_rr_2026-10');editRec('rr');$('rAmount').value='12';$('rStart').value='2026-07';saveRec();return T.m()}),['2026-07','2026-08','2026-09','2026-11']);
  eq('ricorrente da una spesa vecchia: dice quante ne registra',await E(()=>{T.seed({expenses:[T.e('1','2026-09-30',50,'Auto',{note:'garage'})]});openEdit('1');makeRecurring();return[state.expenses.length,/registrate 2 spese/.test(T.t('toast'))]}),[3,true]);

  eq('nessun errore di pagina',errs,[]);await b.close();console.log(fail?`FALLITI ${fail}`:'TUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
