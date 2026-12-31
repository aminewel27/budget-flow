// 2026.12.82 · affidabilità: spese annuali (rinnovo spento, testi, riapertura, ripristino), preferenze a voci unite tra dispositivi, «Annulla» con due schede, orologio sbagliato.
// Solo dati INVENTATI. Uso: node dev/tests/t_r82_affidabile.js (APP=percorso/index.html)
const path=require('path');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g)+' atteso '+JSON.stringify(w)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch(),errs=[],ctx=o=>b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT',...o});
  const ready=async p=>{await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden)};
  const open=async(c,when)=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));if(when)await p.clock.setFixedTime(new Date(when+'T10:00:00+01:00'));await p.goto('file://'+APP);await ready(p);
    await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await W(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close();
      globalThis.SEED=(ex,an)=>{Object.assign(state,{expenses:ex.map(([id,date,amount,category,note])=>({id,date,amount,category,note,u:now()})),incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],loans:[],debts:[],salary:{},cats:['Auto','Bar','Spesa']});state.prefs=an?{annual:an}:{};idxValid=false;save();render()};
      globalThis.CL=x=>JSON.parse(JSON.stringify(x))});return p};
  const okB=async p=>{await p.click('#pickBtns button:has-text("Salva")');await W(300)};
  const A={id:'a',name:'Assicurazione',amount:600,month:11,cat:'Auto',from:'2026-12',paid:'2026-11-10',start:'2027-11',len:12};

  // ---------- rinnovo spento dalla spesa nuova dopo due anni: i mesi già passati non cambiano ----------
  let c=await ctx({viewport:{width:320,height:568}}),p=await open(c,'2028-11-20');
  const mesi=[[2027,11],[2027,12],[2028,6],[2028,11],[2028,12],[2029,3]],q=()=>p.evaluate(M=>M.map(([Y,k])=>annMonth(Y,k).q),mesi);
  await p.evaluate(A=>SEED([['e3','2028-11-15',720,'Auto','Assicurazione']],[{...A,rin:12}]),A);
  eq('con il rinnovo: 50 € ogni mese',await q(),[50,50,50,50,50,50]);
  await p.evaluate(()=>{annFromExpenses([state.expenses[0]])});await W(300);await okB(p);
  eq('spesa nuova: i mesi passati e questo restano 50 €, poi solo la nuova',await q(),[50,50,50,50,60,60]);
  eq('…la vecchia non si rinnova più, e lo dice',await p.evaluate(()=>{show('budget');render();return[/si rinnova/.test($('annList').textContent),document.documentElement.scrollWidth<=innerWidth]}),[false,true]);
  await p.evaluate(()=>{openAnnual('a')});await W(300);eq('modifica: il rinnovo risulta «No»',await p.inputValue('#annRin'),'');await okB(p);eq('…e salvare senza cambiare niente non tocca le quote',await q(),[50,50,50,50,60,60]);
  // pagata in ritardo (gennaio): sostituisce il giro appena partito, niente quota doppia
  await p.clock.setFixedTime(new Date('2028-01-20T10:00:00+01:00'));await p.evaluate(A=>{SEED([['e4','2028-01-05',660,'Auto','Assicurazione']],[{...A,rin:12}]);annFromExpenses([state.expenses[0]])},A);await W(300);await okB(p);
  eq('pagata in ritardo: una quota sola',await p.evaluate(()=>[annMonth(2028,2).q,annMonth(2028,2).n]),[55,1]);

  // ---------- testi ----------
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));
  eq('data futura: «spesa del», mesi giusti; «ad aprile»',await p.evaluate(A=>{SEED([],[{...A,amount:90,from:'2027-02',paid:'2027-01-05',start:'2027-04',month:4,len:3}]);show('budget');render();const t=$('annList').textContent;
    return[/fino ad aprile 2027/.test(t),/ancora 3 mesi/.test(t),/spesa del 05\/01\/2027/.test(t),/pagata/.test(t)]},A),[true,true,true,false]);
  eq('tutte recuperate: niente riga in Home',await p.evaluate(A=>{SEED([],[{...A,paid:'2025-06-05',from:'2025-07',start:'2026-06',month:6}]);show('dash');render();return[$('heroAnn').hidden,annMonth(2026,12).n]},A),[true,0]);

  // ---------- riapertura e ripristino ----------
  await p.evaluate(async A=>{SEED([],[{...A,rin:12,stop:'2028-11'},{...A,id:'v',per:12,was:{to:'2027-11',month:11,start:'2027-11',paid:'2026-11-10',len:12,from:'2026-12'}},{...A,id:'x',rin:0.5}]);prefSet('carry',{'c:Auto':{m:'a',cap:3,from:'2026-12'}});save();await flushSave()},A).catch(e=>eq('prefSet',String(e).slice(0,80),''));
  await p.reload();await ready(p);await W(300);
  eq('riaperta: rinnovo conservato, voci della 81 accettate, solo la voce rotta scartata',await p.evaluate(()=>annList().map(a=>[a.id,a.rin||0,a.stop||''])),[['a',12,'2028-11'],['v',0,'']]);
  eq('ripristino: tolte e modificate non tornano dall\'altro dispositivo, nemmeno se il suo orologio era avanti di un anno',await p.evaluate(()=>{
    const F=Date.now()+365*864e5,E=(id,amount,u)=>({id,date:'2026-11-10',amount,category:'Auto',note:'',u});
    state=normalize({expenses:[E('e1',99,F),E('e2',5,F)],cats:['Auto'],budgets:{Auto:200},stamps:{'budgets:Auto':F,'prefs:carry':F,'carry:c:Auto':F},tomb:{e3:F},prefs:{carry:{'c:Auto':{m:'a',cap:3,from:'2026-12'}}}});const o=JSON.parse(JSON.stringify(state));
    replaceAll({expenses:[E('e1',10,1),E('e3',7,1)],cats:['Auto'],budgets:{Auto:50}});const M=mergeStates(state,normalize(o));return[M.budgets.Auto,M.expenses.map(e=>[e.id,e.amount]),Object.keys(M.prefs.carry||{})]}),[50,[['e1',10],['e3',7]],[]]);

  // ---------- preferenze a voci: due dispositivi offline ne cambiano parti diverse ----------
  await p.evaluate(()=>{globalThis.CL=x=>JSON.parse(JSON.stringify(x));state=normalize({cats:['Auto','Bar','Spesa'],prefs:{closed:{'2026-10':{t:1,b:{'c:Bar':10}}},needCats:['Spesa'],carry:{'c:Bar':{m:'a',cap:3,from:'2026-12'}}}});state.budgets={Auto:1,Bar:1,Spesa:1};globalThis.BASE=CL(state);
    globalThis.DEV=async f=>{state=normalize(CL(BASE));await f();return CL(state)};
    globalThis.CARRY=async(id,v)=>{const r=openCarry(id);await new Promise(r=>setTimeout(r,60));[...$('pickBtns').querySelectorAll('button')].find(x=>x.textContent===v).click();await r};
    globalThis.NEED=c=>{const i=document.createElement('input');i.type='checkbox';i.dataset.need=c;i.checked=true;$('nsCard').append(i);i.dispatchEvent(new Event('change',{bubbles:true}));i.remove()}});
  eq('riporto, date dei budget e spese necessarie: restano le modifiche di tutti e due, uguali nei due versi',await p.evaluate(async()=>{
    const X=await DEV(async()=>{await CARRY('c:Auto','Solo avanzo');await CARRY('c:Bar','Spegni il riporto');markBud('c:Auto');NEED('Auto')}),Y=await DEV(async()=>{await CARRY('c:Spesa','Avanzo e sforamento');markBud('c:Spesa');NEED('Bar')});
    const M=mergeStates(normalize(X),normalize(Y)),N=mergeStates(normalize(Y),normalize(X)),Z=mergeStates(normalize(CL(M)),normalize(X)),s=x=>stable(shared(normalize(CL(x))));
    return[Object.keys(M.prefs.carry).sort(),Object.keys(M.prefs.budSince).sort(),M.prefs.needCats,s(M)===s(N),stable(shared(Z).prefs)===stable(shared(M).prefs)]}),[['c:Auto','c:Spesa'],['c:Auto','c:Spesa'],['Auto','Bar','Spesa'],true,true]);
  eq('mesi chiusi: mai più di 24 dopo l\'unione (oltre 40 si perderebbero tutti)',await p.evaluate(()=>{const mk=(Y0,s)=>{const o={};for(let i=0;i<24;i++)o[idxYm(Y0*12+i)]={t:1,b:{}};return normalize({prefs:{closed:o},stamps:{'prefs:closed':s,...Object.fromEntries(Object.keys(o).map(k=>['closed:'+k,s]))}})};
    const M=mergeStates(mk(2021,5),mk(2024,6)),k=Object.keys(M.prefs.closed).sort();return[k.length,k[0],k.at(-1)]}),[24,'2024-01','2025-12']);
  await c.close();

  // ---------- «Annulla» dopo una modifica multipla mentre un'altra scheda salva ----------
  c=await ctx();p=await open(c);await p.evaluate(async()=>{SEED([['e1','2026-11-10',600,'Auto','Uno'],['e2','2026-12-05',240,'Auto','Due']]);await flushSave()});const t=await open(c);
  for(const[act,n]of[['cat','categoria'],['date','data'],['dup','duplica'],['del','elimina']]){
    await p.evaluate(a=>{show('mov');selOn=true;selIds=new Set(['e1','e2']);openSelDlg(a);if(a==='cat')$('sdCat').value='Spesa';if(a==='date')$('sdDate').value='2026-12-01';selApply();return flushSave()},act);await W(150);
    await t.evaluate(async()=>{state.salary['2026-10']=(+state.salary['2026-10']||1000)+1;stamp('salary','2026-10');save();await flushSave()});await W(300);
    await p.evaluate(()=>{[...document.querySelectorAll('#toast button')].find(x=>x.textContent==='Annulla').click();return flushSave()});await W(150);
    eq('due schede, «Annulla» dopo '+n,await p.evaluate(()=>state.expenses.map(e=>[e.id,e.date,e.category]).sort()),[['e1','2026-11-10','Auto'],['e2','2026-12-05','Auto']])}
  eq('nessun errore in pagina',errs,[]);
  await b.close();console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
