// 88 · sincronizzazione che non rielabora ciò che ha appena inviato; ÷100 su spesa divisa; «Duplica» con modifiche non salvate; «Annulla» sui budget. Solo dati INVENTATI, GitHub simulato in memoria.
// Uso: node dev/tests/t_o88_ottimizza.js   (DIR=/altra/copia; GROSSO=1: misura con 11.000 spese e processore ×4)
const {chromium,devices}=require('playwright'),fs=require('fs'),path=require('path');const DIR=process.env.DIR||path.resolve(__dirname,'../..'),O='https://bf.test';
let bad=0;const ok=(c,n,x='')=>{console.log((c?'✓ ':'    FAIL ')+n+(c?'':'  '+JSON.stringify(x)));if(!c)bad++};
const G=new Map();let seq=0,ver=0;const LOG=[];const T='ghp_FINTOtokenO88uno0000000000000000000001',PASS='lampione-quaderno-salvia-88';
async function gh(r,dev){const q=r.request(),u=new URL(q.url()),m=q.method(),H={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*','access-control-expose-headers':'ETag'};
  if(m==='OPTIONS')return r.fulfill({status:204,headers:H});const J=(s,b,e)=>r.fulfill({status:s,contentType:'application/json',headers:{...H,...(e?{etag:e}:{})},body:JSON.stringify(b)});
  const V=g=>({id:g.id,description:g.description,public:false,files:Object.fromEntries(Object.entries(g.files).map(([k,v])=>[k,{filename:k,content:v,truncated:false}]))});
  if(u.pathname==='/user')return J(200,{login:'utente-finto'});
  if(u.pathname==='/gists'){if(m==='GET')return J(200,[...G.values()].map(g=>({id:g.id,description:g.description})));const b=JSON.parse(q.postData()),g={id:'a'+(++seq),description:b.description,files:{},e:'"v'+(++ver)+'"'};for(const[k,v]of Object.entries(b.files))g.files[k]=v.content;G.set(g.id,g);return J(201,V(g))}
  const g=G.get(u.pathname.split('/')[2]);if(!g)return J(404,{});if(m==='GET'){const hit=q.headers()['if-none-match']===g.e;LOG.push(dev+(hit?'304':'GET'));return hit?r.fulfill({status:304,headers:{...H,etag:g.e}}):J(200,V(g),g.e)}
  if(m==='PATCH'){LOG.push(dev+'PATCH');const b=JSON.parse(q.postData());for(const[k,v]of Object.entries(b.files||{})){if(v===null)delete g.files[k];else g.files[k]=v.content}g.e='"v'+(++ver)+'"';return J(200,V(g))}return J(200,{})}
(async()=>{const b=await chromium.launch();
const dev=async n=>{const c=await b.newContext({...devices['Pixel 7'],locale:'it-IT',timezoneId:'Europe/Rome',serviceWorkers:'block'});await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.origin===O){const f=path.join(DIR,u.pathname==='/'?'index.html':u.pathname);return fs.existsSync(f)?r.fulfill({status:200,body:fs.readFileSync(f),contentType:{'.html':'text/html','.js':'text/javascript'}[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404,body:''})}return u.host==='api.github.com'?gh(r,n):r.abort()});
  await c.addInitScript(()=>{if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,syncSnooze:Date.now()+9e9,instSnooze:Date.now()+9e9}))});
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(O+'/');await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);return p};
const idle=async p=>{for(let i=0;i<3;i++){await p.waitForFunction(()=>!syncSt.busy);await p.waitForTimeout(330)}},sy=async p=>{await p.evaluate(()=>syncNow());await idle(p)};
const A=await dev('A'),B=await dev('B');
// ---- finestre e saldi ----
const z=await A.evaluate(async()=>{const w=t=>new Promise(r=>setTimeout(r,t)),o={};state.expenses=[];state.incomes=[];state.groups=[];state.catGroup={};state.recurring=[];state.goals=[];state.cats=['Cena','Spesa'];state.budgets={Cena:200};
  state.accounts=[{id:'ac1',name:'Banca',icon:'🏦',initial:9000,since:'2026-01-01',order:1,u:1}];for(let i=0;i<5;i++)state.expenses.push({id:'n'+i,date:'2026-12-0'+(i+1),amount:20,category:'Cena',note:'cena '+i,u:1});
  state.expenses.push({id:'dv',date:'2026-12-10',amount:3000,category:'Cena',note:'pizzeria',acc:'ac1',split:{total:6000,paid:'me',person:'Prova'},u:1});state.debts=[{id:'db',date:'2026-12-10',person:'Prova',amount:3000,dir:'they',exp:'dv',acc:'ac1',note:'',settled:'',settleAcc:'',u:1}];idxValid=false;save();show('dati');
  const P=()=>{const e=state.expenses.find(x=>x.id==='dv'),d=state.debts.find(x=>x.id==='db');return[e.amount,e.split?.total,d.amount].join()};o.p0=P();
  for(let i=0;i<40&&!document.querySelector('[data-fix="dv"]');i++)await w(50);document.querySelector('[data-fix="dv"]').click();o.p1=P();$('toast').querySelector('button').click();o.p2=P();
  openEdit('n0');await w(80);$('eAmount').value='33,5';$('eNote').value='corretta';$('btnDup').click();await w(80);const c=state.expenses.find(x=>x.note==='corretta');o.dup=c&&[c.amount,c.date,c.category].join();const n0=state.expenses.find(x=>x.id==='n0');o.or=[n0.amount,n0.note].join();
  show('budget');await w(50);const set=v=>{const i=document.querySelector('[data-budget="Cena"]');i.value=v;i.dispatchEvent(new Event('change',{bubbles:true}))};
  set('');await w(60);o.b1=state.budgets.Cena;const u=$('toast').querySelector('button');o.ann=u?.textContent;u?.click();await w(60);o.b2=state.budgets.Cena;set('250');await w(60);set('250');o.b3=state.budgets.Cena;return o}).catch(e=>({err:String(e).slice(0,300)}));
ok(z.p0==='3000,6000,3000'&&z.p1==='30,60,30','÷100 su una spesa divisa: tua parte, totale e debito insieme',z);ok(z.p0&&z.p2===z.p0,'e «Annulla» rimette tutto',z);
ok(z.dup==='33.5,2027-01-01,Cena'&&z.or==='20,cena 0','«Duplica» copia quello che vedi, l\'originale resta com\'era',z);
ok(z.b1===undefined&&z.ann==='Annulla'&&z.b2===200&&z.b3===250,'budget tolto per sbaglio: «Annulla» lo rimette',z);
// ---- sincronizzazione ----
if(process.env.GROSSO)await A.evaluate(d=>{state=normalize(d);idxValid=false;save()},require('./gen').gen());
await B.evaluate(()=>{state.expenses=[];state.incomes=[];idxValid=false;save()});
for(const p of[A,B]){await p.evaluate(()=>show('dati'));await p.fill('#syncToken',T);await p.fill('#syncPass',PASS);await p.click('#btnConnect');await p.waitForFunction(()=>sync&&sync.lastSyncAt&&!syncSt.busy,null,{timeout:30000}).catch(async e=>{console.log('collegamento:',await p.evaluate(()=>[syncSt.error,$('toast').textContent,$('syncMsg')?.textContent,sync&&sync.lastSyncAt]),LOG,p.errs);throw e})}
await sy(B);await sy(A);await sy(A);
await A.evaluate(()=>{window.N=0;const f=decrypt;decrypt=function(t,k,n){if(n==='budget.enc')N++;return f.apply(this,arguments)};window.add=(id,a)=>{state.expenses.push({id,date:'2026-12-12',amount:a,category:'Cena',note:id,u:now()});idxValid=false;save()}});
if(process.env.GROSSO)await(await A.context().newCDPSession(A)).send('Emulation.setCPUThrottlingRate',{rate:4});
await A.evaluate(()=>add('s1',5));await A.waitForTimeout(3200);await idle(A);if(process.env.GROSSO)console.log('   unione dell\'invio: letture',await A.evaluate(()=>N));
LOG.length=0;const t=await A.evaluate(async()=>{N=0;const s=performance.now();await syncNow();return[N,Math.round(performance.now()-s)]});console.log('   controllo dopo un invio: archivi decifrati',t[0],'·',t[1],'ms');
ok(t[0]===0,'dopo un invio non si rielabora il proprio archivio',t);await sy(A);ok(LOG.includes('A304'),'e dal controllo dopo non si scarica più nulla',LOG);
await sy(B);ok(await B.evaluate(()=>state.expenses.some(e=>e.id==='s1')),'l\'altro dispositivo riceve la spesa');
// modifica locale subito dopo l'invio, poi modifica dall'altro: niente si perde
await B.evaluate(()=>{state.expenses.push({id:'s2',date:'2026-12-13',amount:6,category:'Cena',note:'s2',u:now()});idxValid=false;save()});await B.waitForTimeout(3200);await idle(B);
await A.evaluate(()=>add('s3',7));await A.waitForTimeout(3200);await idle(A);await sy(A);await sy(B);await sy(A);
const X=await Promise.all([A,B].map(p=>p.evaluate(()=>[['s1','s2','s3'].every(i=>state.expenses.filter(e=>e.id===i).length===1),stable(shared(state))])));ok(X[0][0]&&X[1][0]&&X[0][1]===X[1][1],'modifiche incrociate: stessi dati sui due dispositivi',[X[0][0],X[1][0]]);
ok(!A.errs.length&&!B.errs.length,'nessun errore',[A.errs,B.errs]);await b.close();console.log(bad?'FALLITI: '+bad:'TUTTO OK');process.exit(bad?1:0)})();
