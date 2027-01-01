// 83 · «Oggi puoi spendere» parte dal totale dei budget e non dipende dallo stipendio: gli esempi dello schema approvato
const {chromium,devices}=require('playwright');const path=require('path');
const APP=process.env.APP||path.join(__dirname,'../../index.html');let bad=0;
const eq=(n,g,w)=>{const a=JSON.stringify(g),b=JSON.stringify(w);if(a!==b)bad++;console.log((a===b?'OK   ':'FAIL ')+n+(a===b?'':`  avuto ${a} · atteso ${b}`))};
(async()=>{const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7'],deviceScaleFactor:1,timezoneId:'Europe/Rome',locale:'it-IT'});const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
const at=async d=>{await p.clock.setFixedTime(new Date(d+'T10:00:00Z'))};
await at('2026-11-01');await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
// budget 1.000 (Spesa 400, Ristoranti 200, Svago 150, Bollette 250); fissa: Bollette 250 il 20; annuale 720 pagata a ottobre → 60 al mese
const set=(ex=[],o={})=>p.evaluate(([ex,o])=>{local.tourDone=1;document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  const T=new Date();y=T.getFullYear();m=T.getMonth()+1;
  state.groups=[];state.loans=[];state.goals=o.goals||[];state.goalMoves=[];state.incomes=[];state.salary=o.sal?{[ym(y,m)]:o.sal}:{};state.tomb={};
  state.budgets=o.bud||{Spesa:400,Ristoranti:200,Svago:150,Bollette:250};
  for(const c of['Spesa','Ristoranti','Svago','Bollette','Telefono','Auto','Mutuo','Regali'])if(!state.cats.includes(c))state.cats.push(c);
  state.recurring=o.rec||[{id:'r1',category:'Bollette',amount:250,day:20,start:'2026-11',note:'Luce e gas',u:1}];
  state.expenses=ex.map((e,i)=>({id:e[3]||'e'+i,date:e[0],amount:e[1],category:e[2],note:e[4]||e[2],u:1,...(e[5]?{rec:e[5]}:{})}));
  state.prefs.annual=o.ann||[{id:'a',name:'Bollo',amount:720,month:10,cat:'Auto',from:'2026-11',paid:'2026-10-05',start:'2027-10',len:12}];
  save();render();const a=dailyAllowance();return a&&{src:a.src,avail:a.avail,per:a.perDay,left:a.left,tom:a.tomorrow,out:a.out,big:$('saldoBig').textContent.replace(/\s/g,' '),plan:planAllowance()?.per}},[ex,o]);
let r=await set();
eq('1 · primo del mese: (1000 − 250 − 60) ÷ 30',[r.src,r.avail,r.per,r.big],['budget',690,23,'23,00 €']);
for(const sal of[500,1500,2000]){r=await set([],{sal});eq('4 · stipendio '+sal+': la cifra non cambia',[r.src,r.per],['budget',23])}
r=await set([],{sal:2000,goals:[{id:'g',name:'Viaggio',target:1200,deadline:'2027-10',u:1}]});eq('gli obiettivi non la cambiano',r.per,23);
await at('2026-11-11');const E=[['2026-11-03',120,'Spesa'],['2026-11-07',80,'Ristoranti']];
r=await set(E);eq('2 · giorno 11, spesi 200',[r.avail,r.per],[490,24.5]);
r=await set([...E,['2026-11-11',62.5,'Svago']]);eq('3 · quel giorno spende 62,50: da domani 22,50, uguale in Piani',[r.left,r.tom,r.plan],[-38,22.5,22.5]);
r=await set([...E,['2026-11-05',500,'Mutuo'],['2026-11-06',40,'Regali']]);eq('categorie senza budget: non contano, ma sono dette',[r.per,r.out],[24.5,540]);
await at('2026-11-21');const pr=[...E,['2026-11-20',250,'Bollette','r_r1_2026-11','Luce','r1']];r=await set(pr);
eq('5 · bolletta arrivata: era già tolta',r.avail,490);
await at('2026-11-02');r=await set([['2026-11-01',600,'Auto','x','Assicurazione']],{ann:[{id:'a',name:'Assicurazione',amount:600,month:11,cat:'Auto',from:'2026-12',paid:'2026-11-01',start:'2027-11',len:12,lastId:'x'}]});
eq('6 · mese del pagamento: 1000 − 250 − 600, anche se Auto non ha un budget',[r.avail,r.out],[150,0]);
await at('2026-12-01');r=await set([['2026-11-01',600,'Auto','x','Assicurazione']],{ann:[{id:'a',name:'Assicurazione',amount:600,month:11,cat:'Auto',from:'2026-12',paid:'2026-11-01',start:'2027-11',len:12,lastId:'x'}]});
eq('6 · mese dopo: 1000 − 250 − 50',[r.avail,r.per],[700,22.58]);
await at('2026-11-11');r=await set(E,{bud:{},sal:1500});eq('nessun budget: si parte ancora dalle entrate',[r.src,r.avail,r.plan],['entrate',990,undefined]);
r=await set(E,{bud:{}});eq('né budget né entrate: nessuna cifra',r,null);
// spiegazione «i»
await set([...E,['2026-11-06',40,'Regali']],{sal:900});await p.evaluate(()=>{show('dash');$('heroInfo').click()});await p.waitForTimeout(400);
const t=await p.evaluate(()=>[...document.querySelectorAll('dialog[open]')].at(-1).textContent.replace(/\s+/g,' '));
for(const x of['Budget totale del mese1.000,00 €','Spese già fatte200,00 €','Spese fisse in arrivo250,00 €','Quota spese annuali60,00 €','Luce e gas · ricorrente, il 20250,00 €','Restano490,00 €','÷ 20 giorni, oggi compreso24,50 €','Oggi puoi spendere24,50 €','40,00 € di spese in categorie senza budget','superano le entrate del mese di 160,00 €'])eq('«i»: '+x,t.includes(x),true);
if(process.env.SHOT)await p.screenshot({path:process.env.SHOT});
// spesa fissa riconosciuta dai mesi scorsi: la spiegazione dice quale e perché; quando arriva non cambia nulla
await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
const TL=[['2026-08-12',15,'Telefono'],['2026-09-12',15,'Telefono'],['2026-10-12',15,'Telefono'],['2026-08-01',9,'Regali']],TB={bud:{Spesa:400,Telefono:20},rec:[]};
r=await set(TL,TB);const tl=await p.evaluate(()=>{$('heroInfo').click();const t=$('pickDlg').textContent.replace(/\s+/g,' ');$('pickDlg').close();return t});
eq('spesa fissa dai mesi scorsi: 420 − 15 − 60',r.avail,345);eq('…la spiegazione dice quale e perché',tl.includes('Telefono · di solito il 1215,00 €')&&tl.includes('nei mesi scorsi'),true);
r=await set([...TL,['2026-11-10',15,'Telefono']],TB);eq('…quando la segni non è tolta due volte',r.avail,345);
await set([...E,['2026-11-06',40,'Regali']],{sal:900});await p.evaluate(()=>$('heroInfo').click());await p.waitForTimeout(300);
eq('riga annuali: già tolta',await p.evaluate(()=>$('heroAnnS').textContent),'Quota già tolta dalla cifra qui sopra.');
eq('larghezza a 360 px',await (async()=>{await p.setViewportSize({width:360,height:740});return p.evaluate(()=>document.documentElement.scrollWidth<=360&&[...document.querySelectorAll('.alRow')].every(e=>e.scrollWidth<=e.clientWidth+1))})(),true);
eq('nessun errore JavaScript',errs,[]);await b.close();console.log(bad?'FALLITI '+bad:'TUTTO OK');process.exit(bad?1:0)})().catch(e=>{console.log('FAIL',e.message);process.exit(1)});
