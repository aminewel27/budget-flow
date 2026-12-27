// R7 · Robustezza: casi di regressione trovati col monkey testing + fuzz breve e deterministico (semi fissi).
// Solo dati INVENTATI; GitHub finto in memoria (page.route), nessuna rete reale. Esplorazione lunga: dev/tests/fuzz_explore.js
//  R7-1  PIN disattivato in un'altra scheda mentre questa è bloccata: niente errore, la schermata non resta ferma
//  R7-2  importi infiniti («9» ripetuto 400 volte, 1e309, Infinity da file): rifiutati, mai «∞ €» in pagina né null nel backup
//  R7-3  normalize / mergeStates / parseNum / csvRows con 600 archivi casuali: nessuna eccezione, dati validi, normalize stabile
//  R7-5  campo del budget che si sta scrivendo ritrovato per gruppo (non per posizione) quando la pagina si ridisegna
//  R7-4  monkey: telefono con dati+PIN+sincronizzazione con guasti di rete, PC senza dati, due dispositivi sincronizzati
//        → nessun errore JS, console.error, promessa non gestita, voce nel registro errori, invariante violato, finestra
//          che non si chiude, pagina bloccata; i due dispositivi finiscono con gli stessi dati
const {chromium,devices}=require('playwright');
const path=require('path');
const {runFuzz}=require('./fuzz_lib');
const ROOT=process.env.APP?path.dirname(path.resolve(process.env.APP)):path.resolve(__dirname,'../..');
const URL='file://'+path.join(ROOT,'index.html');
let bad=0;const ok=(c,n,x='')=>{console.log((c?'OK   ':'FAIL ')+n+(x?'  '+x:''));if(!c)bad++};
const ready=p=>p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
const PIN='2468';
(async()=>{
const b=await chromium.launch();const T0=Date.now();

// ---------- R7-1 ----------
{const c=await b.newContext(devices['Pixel 7']);const A=await c.newPage(),B=await c.newPage();const errs=[];
  for(const p of[A,B]){p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept())}
  await A.goto(URL);await ready(A);
  await A.evaluate(async P=>{local.tourDone=1;const salt=b64e(crypto.getRandomValues(new Uint8Array(16)));local.lock={hash:await pinHash(P,salt),salt,len:4,fails:0,until:0,timeout:1};saveLocal()},PIN);
  const pin=async p=>{for(const d of PIN)await p.click(`#lockPad button[data-k="${d}"]`)};
  await B.goto(URL);await B.waitForFunction(()=>typeof LK!=='undefined'&&LK.locked);await pin(B);await B.waitForFunction(()=>!LK.locked);
  await A.evaluate(()=>$('lockNow').click());await B.waitForFunction(()=>LK.locked,null,{timeout:5000});   // «Blocca adesso» blocca anche B
  await pin(A);await A.waitForFunction(()=>!LK.locked);
  await A.evaluate(()=>{show('dati');$('lockOffBtn').click()});await pin(A);await A.waitForFunction(()=>!local.lock);   // A toglie il PIN
  await B.waitForTimeout(400);
  const r=await B.evaluate(()=>{for(const k of['1','2','B','L'])try{lockKey(k)}catch(e){return'eccezione: '+e.message}return{locked:LK.locked,scr:!$('lockScr').hidden,txt:document.body.innerText.length}});
  await B.waitForTimeout(200);
  ok(!errs.length&&r.locked===false&&r.scr===false&&r.txt>200,'R7-1 PIN tolto in un\'altra scheda: questa si sblocca, nessun errore (prima: «reading \'until\'» a ogni cifra e schermata ferma)',JSON.stringify({errs,r}));
  await c.close()}

// ---------- R7-2 ----------
{const c=await b.newContext(devices['Pixel 7']);const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(URL);await ready(p);await p.evaluate(()=>{local.tourDone=1;saveLocal()});await p.waitForTimeout(900);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close();show('dash')});
  await p.fill('#salary','9'.repeat(400));await p.press('#salary','Tab');await p.waitForTimeout(300);
  const ui=await p.evaluate(()=>({sal:ym() in state.salary,inf:/∞/.test(document.body.innerText)}));
  const n=await p.evaluate(()=>{const s=normalize({cats:['A'],expenses:[{id:'a',date:'2026-12-01',amount:1e300,category:'A'},{id:'b',date:'2026-12-02',amount:'1e309',category:'A'},{id:'c',date:'2026-12-03',amount:12.5,category:'A'}],
      incomes:[{id:'i',date:'2026-12-01',amount:Infinity},{id:'j',date:'2026-12-01',amount:'9'.repeat(400)}],salary:{'2026-12':Infinity,'2026-11':'1e309','2026-10':1500},budgets:{A:'1e309'},
      groups:[{id:'g',name:'G',budget:'1e309'}],goals:[{id:'o',name:'O',target:Infinity}],loans:[{id:'l',P:1e308,n:12,start:'2026-01-01',tan:2}],accounts:[{id:'k',name:'K',initial:-1e309}],
      debts:[{id:'d',date:'2026-12-01',amount:1e309,person:'X'}],recurring:[{id:'r',amount:Infinity,start:'2026-01',category:'A',day:1}]});
    const all=JSON.stringify(s,(k,v)=>typeof v==='number'&&!Number.isFinite(v)?'NONFINITO':v);
    return{nonfin:(all.match(/NONFINITO/g)||[]).length,exp:s.expenses.map(e=>e.id).join(),sal:Object.keys(s.salary).join(),g:s.groups[0]?.budget,parse:[parseNum('9'.repeat(400)),parseNum('1e309'),parseNum('12,50')].map(String).join('|'),same:stable(shared(s))===stable(shared(normalize(JSON.parse(JSON.stringify(s)))))}});
  ok(!ui.sal&&!ui.inf&&!errs.length,'R7-2 stipendio di 400 cifre rifiutato (prima: «∞ €» in pagina, poi null in backup e sincronizzazione)',JSON.stringify(ui));
  ok(n.nonfin===0&&n.exp==='c'&&n.sal==='2026-10'&&n.g===0&&n.parse==='NaN|NaN|12.5'&&n.same,'R7-2 normalize e parseNum: nessun importo infinito passa (spese, entrate, stipendi, budget, obiettivi, mutui, conti, debiti, ricorrenti)',JSON.stringify(n));
  await c.close()}

// ---------- R7-5 ----------
{const c=await b.newContext(devices['Pixel 7']);const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto(URL);await ready(p);await p.evaluate(()=>{local.tourDone=1;saveLocal()});await p.waitForTimeout(900);
  const ids=await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close();state.groups=[];state.catGroup=Object.create(null);
    const a=addGroup('Casa',{}),g=addGroup('Svago',{});a.order=1;g.order=2;a.budget=100;g.budget=200;setCatGroup(state.cats[0],a.id);setCatGroup(state.cats[1],g.id);save();show('budget');return[a.id,g.id]});
  const sel=`#budgetList [data-g-budget="${ids[1]}"]`;await p.click(sel);await p.fill(sel,'555');   // scrivo il budget di «Svago»…
  await p.evaluate(()=>{const g=addGroup('Auto',{});g.order=0;g.budget=50;setCatGroup(state.cats[2],g.id);idxValid=false;render()});   // …e la sincronizzazione porta un gruppo nuovo in cima
  await p.keyboard.press('Tab');await p.waitForTimeout(300);
  const r=await p.evaluate(()=>({shown:[...document.querySelectorAll('#budgetList [data-g-budget]')].map(i=>state.groups.find(g=>g.id===i.dataset.gBudget)?.name+'='+i.value).join(' '),
    state:state.groups.map(g=>g.name+'='+g.budget).sort().join(' ')}));
  ok(r.shown==='Auto=50 Casa=100 Svago=555'&&r.state==='Auto=50 Casa=100 Svago=555'&&!errs.length,'R7-5 budget scritto mentre arriva un gruppo nuovo: il testo resta nel campo giusto (prima: «555» compariva nel campo di Casa e Svago mostrava 200)',JSON.stringify(r));
  await c.close()}

// ---------- R7-3 ----------
{const p=await (await b.newContext()).newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(URL);await ready(p);
  const r=await p.evaluate(()=>{
    let s=2024;const R=()=>(s=(s*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(R()*a.length)];
    const VALS=()=>pick([null,undefined,0,-0,1,-1,1e309,-1e309,NaN,'','x','12,50','1e309','9'.repeat(400),'2026-02-30','2026-12-01','2026-1-5','05/03/2019','__proto__','constructor',{},[],[1,2],{a:1},true,false,'😀',' ',1.005,0.1+0.2,99999999,'-5','2026-13','2026-12','<b>x</b>','=1+1']);
    const F=['id','date','amount','category','note','u','name','budget','from','to','goal','k','t','P','n','start','tan','rec','acc','split','tag','person','dir','receipt','file','day','end','icon','color','order','initial','since','settled','exp','mode','res','target','deadline','ev','type','title','expiry'];
    const rnd=(d=0)=>{const k=R();if(d>3||k<.5)return VALS();if(k<.7){const a=[];for(let i=0;i<R()*5;i++)a.push(rnd(d+1));return a}const o={};for(let i=0;i<R()*7;i++)o[pick(F)]=rnd(d+1);return o};
    const KEYS=['expenses','incomes','recurring','groups','accounts','transfers','debts','docs','loans','goals','goalMoves','catGroup','cats','salary','budgets','payslips','prefs','catStyle','stamps','tomb','meta','schema'];
    const junk=()=>{const o={};for(const k of KEYS)if(R()<.75){if(R()<.7){const a=[];for(let i=0;i<R()*7;i++)a.push(rnd(1));o[k]=a}else o[k]=rnd(1)}return o};
    const real=d=>{if(!DATE_RE.test(d))return false;const[Y,M,D]=d.split('-').map(Number);return new Date(Y,M-1,D).getDate()===D};
    const cents=a=>Number.isFinite(a)&&Math.abs(a*100-Math.round(a*100))<1e-6;
    const bad=[];const note=m=>{if(bad.length<8)bad.push(m)};
    const chk=(S,t)=>{for(const k of['expenses','incomes','transfers','debts','goalMoves'])for(const e of S[k]){if(!cents(e.amount))note(t+' '+k+' importo '+e.amount);if(!real(e.date))note(t+' '+k+' data '+e.date)}
      for(const e of S.expenses)if(!S.cats.includes(e.category))note(t+' categoria '+e.category);
      for(const x of[...Object.values(S.salary),...Object.values(S.budgets),...S.groups.map(g=>g.budget),...S.goals.map(g=>g.target),...S.loans.map(l=>l.P),...S.accounts.map(a=>a.initial),...S.recurring.map(r=>r.amount)])if(!cents(x)){note(t+' importo '+x);break}};
    for(let i=0;i<600;i++){let a;const j=junk();
      try{a=normalize(j)}catch(e){note('normalize: '+e.message);continue}
      chk(a,'normalize');
      try{if(stable(shared(a))!==stable(shared(normalize(JSON.parse(JSON.stringify(a))))))note('normalize non stabile '+JSON.stringify(j).slice(0,120))}catch(e){note('rinormalizza: '+e.message)}
      try{const m=normalize(mergeStates(a,normalize(junk())));chk(m,'merge');stable(shared(m))}catch(e){note('mergeStates: '+e.message)}}
    for(let i=0;i<1500;i++){const v=String(VALS())+(R()<.5?String(VALS()):'');
      try{const n=parseNum(v);if(!(Number.isNaN(n)||cents(n)))note('parseNum '+v.slice(0,20)+' → '+n)}catch(e){note('parseNum: '+e.message)}
      try{parseBankNum(v);parseBankDate(v);csvRows(v+'\n'+v+';'+v+'\n"'+v)}catch(e){note('lettura banca: '+e.message)}}
    return bad});
  ok(!r.length&&!errs.length,'R7-3 600 archivi casuali e 1.500 testi: normalize, mergeStates, parseNum, lettura CSV senza eccezioni, dati sempre validi, normalize stabile',JSON.stringify(r.concat(errs)).slice(0,600));
  await p.context().close()}

// ---------- R7-4 monkey a semi fissi ----------
const RUNS=[
  {seed:101,steps:110,phone:true,data:'gen',pin:true,sync:true,net:true,label:'telefono, 11.000 spese, PIN, sincronizzazione con guasti'},
  {seed:102,steps:110,phone:false,data:'vuoto',label:'PC, app vuota'},
  {seed:103,steps:90,phone:true,data:'vuoto',twin:true,label:'due dispositivi (telefono + PC) sincronizzati'},
];
for(const o of RUNS){const t=Date.now();const r=await runFuzz(b,o);
  const hard=r.problems.filter(x=>x.kind!=='lungo'),soft=r.problems.filter(x=>x.kind==='lungo');
  for(const x of soft)console.log('     (avviso, dipende dal carico della macchina) '+x.msg);
  ok(!hard.length,`R7-4 monkey seme ${o.seed} · ${o.label}: ${o.steps} azioni casuali senza errori né stati incoerenti (${((Date.now()-t)/1000).toFixed(0)} s)`,
    hard.map(x=>`[${x.kind}] passo ${x.step}: ${x.msg} ⟵ ${x.trail.slice(-5).join(' | ')}`).join('\n      '))}

await b.close();
console.log(`(${((Date.now()-T0)/1000).toFixed(0)} s)`);
console.log(bad?`${bad} CONTROLLI FALLITI`:'TUTTO OK');process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
