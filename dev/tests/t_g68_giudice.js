// Giudice 68 (design «E» tappa 2): casi limite trovati nella verifica. Solo dati INVENTATI. Fuso Europe/Rome.
// 1) Prossimi 30 giorni: la rata del prestito già pagata a mano (o con una ricorrente) in un altro giorno del mese non si conta due volte
// 2) stipendio mai stimato (scelta dell'utente): conta solo quello inserito nel campo Stipendio o come entrata futura
// 3) Piani: con un solo budget la cifra «al giorno» in cima = quella della riga (e = «da domani» della Home); ultimo giorno del mese
// 4) ricorrente al 31 e spesa fissa al 30 a fine gennaio, alle 23:30 ora italiana → 28 febbraio
// 5) testo non tagliato nei Prossimi 30 giorni (telefono 360 px) e nelle caselle col testo grande sul PC
const {chromium,devices}=require('playwright'),path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
async function open(b,when,ctx={}){const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',...ctx});const p=await c.newPage();
  await p.clock.setFixedTime(new Date(when));p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;local.subLimSeen=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(800);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});return p}
const RESET=`state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];state.salary={};state.cats=['Varie','Rata auto','Spesa','Affitto','Bar'];`;
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
 try{
  let p=await open(b,'2026-12-03T10:00:00+01:00');
  if(!(await p.evaluate(()=>typeof next30==='function'))){ok('vista «Prossimi 30 giorni» presente',false);throw new Error('manca next30')}
  // 1a) rata pagata a mano il 2, il piano della banca dice il 5 (oggi 3 dicembre)
  let r=await p.evaluate(R=>{eval(R);state.loans=[{id:'ln',name:'Prestito auto',icon:'🚗',P:6000,tan:6,n:36,start:'2025-06-05',fee:0,bank:0,ev:[],u:1}];
    const I=loanInfo(state.loans[0]),tot=I.rows[I.paid].tot;state.expenses.push({id:'x1',date:'2026-12-02',amount:tot,category:'Rata auto',note:'rata',u:1});
    idxValid=false;save();const N=next30();return{tot,items:N.items.map(x=>x.date+' '+x.kind+' '+x.amount)}},RESET);
  ok('rata già pagata a mano il 2: niente «Rata» il 5 dello stesso mese',!r.items.some(x=>x.startsWith('2026-12-05 loan')),r.items.join(' | '));
  ok('…e a gennaio una sola uscita della rata',r.items.filter(x=>x.startsWith('2027-01')&&x.endsWith(' '+r.tot)).length===1,r.items.join(' | '));
  // 1b) ricorrente della rata al giorno 1
  r=await p.evaluate(R=>{eval(R);state.loans=[{id:'ln',name:'Prestito auto',icon:'🚗',P:6000,tan:6,n:36,start:'2025-06-05',fee:0,bank:0,ev:[],u:1}];
    const I=loanInfo(state.loans[0]),tot=I.rows[I.paid].tot;state.recurring.push({id:'rr',day:1,amount:tot,category:'Rata auto',note:'rata',start:'2025-06',end:'',u:1});applyRecurring();
    idxValid=false;save();const N=next30();return{tot,items:N.items.map(x=>x.date+' '+x.kind+' '+x.amount)}},RESET);
  ok('ricorrente della rata al giorno 1: la rata del 5 non si aggiunge (né a dicembre né a gennaio)',r.items.length===1&&r.items[0]==='2027-01-01 rec '+r.tot,r.items.join(' | '));
  // 1c) senza nessuna spesa della rata: la rata compare (il controllo non la toglie a torto)
  r=await p.evaluate(R=>{eval(R);state.loans=[{id:'ln',name:'Prestito auto',icon:'🚗',P:6000,tan:6,n:36,start:'2025-06-05',fee:0,bank:0,ev:[],u:1}];idxValid=false;save();return next30().items.map(x=>x.date+' '+x.kind)},RESET);
  ok('senza spese della rata: la rata del 5 dicembre è presente',r.includes('2026-12-05 loan'),r.join(' | '));
  // 2) stipendio come entrata inserita a mano
  r=await p.evaluate(R=>{eval(R);state.salary={'2026-11':1500,'2026-12':1500};state.incomes.push({id:'s1',date:'2027-01-02',amount:1500,note:'stipendio',category:'',u:1});idxValid=false;save();return next30().items.map(x=>x.date+' '+x.kind+' '+x.amount)},RESET);
  ok('entrata «stipendio» già inserita a gennaio: contata una volta, nessuna stima',!r.some(x=>/ sal/.test(x))&&r.includes('2027-01-02 inc 1500'),r.join(' | '));
  r=await p.evaluate(R=>{eval(R);state.salary={'2026-11':1500,'2026-12':1500};idxValid=false;save();show('budget');render();const N=next30();return{items:N.items.map(x=>x.date+' '+x.kind+' '+x.amount),inc:N.inc,txt:$('n30Card').textContent}},RESET);
  ok('stipendio di gennaio non inserito: nessuno stipendio, «Entrate previste» a zero, nessun testo «stima»',!r.items.some(x=>/ sal/.test(x))&&r.inc===0&&!/stim/i.test(r.txt),r.items.join(' | ')+' inc='+r.inc);
  r=await p.evaluate(R=>{eval(R);state.salary={'2026-12':1500,'2027-01':1600};idxValid=false;save();const N=next30();return{items:N.items.map(x=>x.date+' '+x.kind+' '+x.amount),inc:N.inc}},RESET);
  ok('stipendio di gennaio inserito: contato il 1° gennaio',r.items.includes('2027-01-01 sal 1600')&&r.inc===1600,r.items.join(' | '));
  await p.context().close();
  // 3) un solo budget: cifra in cima = cifra della riga = «da domani» della Home
  p=await open(b,'2026-12-20T12:00:00+01:00');
  r=await p.evaluate(R=>{eval(R);state.budgets={Spesa:300};
    for(const[d,a]of[['05',20],['10',23.5],['20',20]])state.expenses.push({id:'s'+d,date:'2026-12-'+d,amount:a,category:'Spesa',note:'spesa',u:1});
    idxValid=false;y=2026;m=12;save();show('budget');render();const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
    const a=dailyAllowance({budgetOnly:true});return{day:T($('bsDay')),row:T(document.querySelector('#bsList .e2St')),tom:a.tomorrow,rem:round2(a.avail-a.spentToday)}},RESET);
  {const top=r.day.match(/^([\d.,]+)\s*€/)?.[1],row=r.row.match(/([\d.,]+)\s*€ al giorno/)?.[1];
   ok('un solo budget: «al giorno» in cima e nella riga coincidono (arrotondata in cima)',top&&row&&Math.round(parseFloat(row.replace(',','.')))===+top,r.day+' || '+r.row);
   ok('la cifra in cima è «da domani» della Home (budget senza entrate)',Math.round(r.tom)===+top&&r.day.includes('rimasti per 11 giorni, da domani'),r.day+' tom='+r.tom)}
  await p.context().close();
  p=await open(b,'2026-12-31T18:00:00+01:00');
  r=await p.evaluate(R=>{eval(R);state.budgets={Spesa:300};state.expenses.push({id:'a',date:'2026-12-05',amount:100,category:'Spesa',note:'',u:1},{id:'b',date:'2026-12-31',amount:20,category:'Spesa',note:'',u:1});
    idxValid=false;y=2026;m=12;save();show('budget');render();return $('bsDay').textContent.replace(/\s+/g,' ').trim()},RESET);
  ok('ultimo giorno del mese: 180 € «per oggi»',/^180\s*€/.test(r)&&r.includes('per oggi'),r);
  await p.context().close();
  // 4) fine gennaio alle 23:30 ora italiana
  p=await open(b,'2027-01-31T23:30:00+01:00');
  r=await p.evaluate(R=>{eval(R);state.recurring.push({id:'r31',day:31,amount:100,category:'Varie',note:'r31',start:'2026-01',end:'',u:1});
    for(const k of['2026-10','2026-11','2026-12'])state.expenses.push({id:'f'+k,date:k+'-30',amount:500,category:'Affitto',note:'',u:1});
    applyRecurring();idxValid=false;save();const N=next30();return{today:todayStr(),items:N.items.map(x=>x.date+' '+x.kind+' '+x.amount)}},RESET);
  ok('31 gennaio 23:30 a Roma: oggi è il 31 gennaio',r.today==='2027-01-31',r.today);
  ok('ricorrente al 31 e spesa fissa al 30 → 28 febbraio, una volta sola',r.items.filter(x=>x.startsWith('2027-02-28')).length===2&&r.items.includes('2027-02-28 rec 100')&&r.items.includes('2027-02-28 fixed 500'),r.items.join(' | '));
  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
  await p.context().close();
  // 5) testo non tagliato
  for(const[nm,ctx,big]of[['telefono 360',{viewport:{width:360,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:1},0],['PC 1280 testo 1.22',{viewport:{width:1280,height:800},isMobile:false,hasTouch:false,deviceScaleFactor:1},1]]){
    p=await open(b,'2026-12-20T12:00:00+01:00',ctx);
    r=await p.evaluate(([R,big])=>{eval(R);state.salary={'2026-12':2160,'2027-01':2160};state.accounts=[{id:'a1',name:'Conto',icon:'🏦',initial:1450,since:'2026-12-01',order:1,u:1}];
      state.recurring.push({id:'r1',day:5,amount:650,category:'Affitto',note:'affitto del bilocale in centro',start:'2026-01',end:'',u:1},{id:'r2',day:12,amount:1380.5,category:'Varie',note:'assicurazione auto annuale',start:'2027-01',end:'2027-01',u:1});
      if(big){local.scale=1.22;applyTheme()}idxValid=false;save();show('budget');render();
      return[...document.querySelectorAll('#n30Card .n30N>span,#n30Card .n30N small,#n30Card .n30Tiles b')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)},[RESET,big]);
    ok(nm+': nessun testo tagliato nei Prossimi 30 giorni',!r.length,r.join(' | '));
    await p.context().close();
  }
  // 5b) Domande in un mese futuro: niente «tutti rispettati», e l'anno che manca è quello giusto
  p=await open(b,'2026-12-20T12:00:00+01:00');
  r=await p.evaluate(R=>{eval(R);state.budgets={Spesa:300};for(const k of['2025-03','2025-12','2026-03','2026-12'])state.expenses.push({id:'e'+k,date:k+'-05',amount:50,category:'Spesa',note:'',u:1});
    idxValid=false;save();y=2027;m=1;show('dom');render();const T=e=>e.textContent.replace(/\s+/g,' ').trim();const o=[...$('dqKpis').children].map(T);y=2026;m=12;return o},RESET);
  ok('mese futuro: la casella dei budget dice «mese non ancora iniziato»',r[0].includes('mese non ancora iniziato')&&!r[0].includes('rispettati ')&&!/tutti rispettati/.test(r[0]),r[0]);
  ok('anno futuro: «nessun dato del 2027» (non del 2026, che ha spese)',r[2].includes('nessun dato del 2027'),r[2]);
  await p.context().close();
  // 6) «Sposta i riquadri» in Piani sul PC: ordine iniziale a due colonne; «Prossimi 30 giorni» portato in fondo va davvero in fondo
  p=await open(b,'2026-12-20T12:00:00+01:00',{viewport:{width:1280,height:800},isMobile:false,hasTouch:false,deviceScaleFactor:1});
  r=await p.evaluate(R=>{eval(R);state.budgets={Spesa:300};state.salary={'2026-12':1800};state.recurring.push({id:'r1',day:27,amount:30,category:'Varie',note:'fibra',start:'2026-01',end:'',u:1});
    state.goals=[{id:'g1',name:'Vacanza',target:1000,deadline:'',u:1}];idxValid=false;save();show('budget');render();
    const pos=()=>{const o={};for(const id of['budSum','n30Card','goalsCard','loanCard']){const r=$(id).getBoundingClientRect();o[id]={l:Math.round(r.left),t:Math.round(r.top),w:Math.round(r.width)}}return o};
    const a=pos();const L=layoutOf('budget');L.order=L.order.filter(k=>k!=='n30Card').concat('n30Card');saveLayout('budget',L);const b2=pos();
    delete local.layout.budget;writeJSON(LOCAL_KEY,local);applyLayout('budget');const c=pos();return{a,b:b2,c}},RESET);
  ok('PC, ordine iniziale: Prossimi 30 giorni e Obiettivi a destra dei budget',r.a.n30Card.l>r.a.budSum.l+r.a.budSum.w-5&&r.a.goalsCard.l===r.a.n30Card.l&&r.a.n30Card.t===r.a.budSum.t,JSON.stringify(r.a));
  ok('PC, Prossimi 30 giorni portato in fondo: sta sotto tutti gli altri riquadri, a tutta larghezza',r.b.n30Card.t>r.b.loanCard.t&&r.b.n30Card.t>r.b.goalsCard.t&&r.b.n30Card.w>=r.b.loanCard.w-1,JSON.stringify(r.b));
  ok('PC, ordine ripristinato: di nuovo a destra',JSON.stringify(r.c)===JSON.stringify(r.a),JSON.stringify(r.c));
  await p.context().close();
 }catch(e){ok('eccezione: '+e.message,false)}
 await b.close();console.log(fail?`FALLITI ${fail}`:'TUTTO OK');process.exit(fail?1:0)})();
