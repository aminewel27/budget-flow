// R5 · confronto A/B alternato (stesso browser, stessi dati INVENTATI, misure intercalate: il carico della macchina pesa uguale sulle due copie).
// Uso: A=/percorso/vecchia/index.html B=/percorso/nuova/index.html DATA=11k|50k RATE=4 N=7 node dev/tests/r5_ab.js
const {chromium,devices}=require('playwright'),{data}=require('./r5_data');
const A=process.env.A,B=process.env.B,SIZE=process.env.DATA||'11k',RATE=+process.env.RATE||4,N=+process.env.N||7;
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]};
(async()=>{const b=await chromium.launch();const D=data(SIZE);
  const open=async f=>{const c=await b.newContext({...devices['Pixel 7'],serviceWorkers:'block'});
    await c.addInitScript(()=>{localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,syncSnooze:Date.now()+9e9}));
      window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push([e.startTime,e.duration])}).observe({type:'longtask'})}catch{}
      window.__np=()=>new Promise(r=>requestAnimationFrame(()=>{const ch=new MessageChannel();ch.port1.onmessage=()=>r(performance.now());ch.port2.postMessage(0)}))});
    const p=await c.newPage();p.on('dialog',d=>d.accept());await p.goto('file://'+f);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    await p.evaluate(async d=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());autoSync=()=>{};state=normalize(d);idxValid=false;persist();await flushSave();show('dash');render()},D);
    p.cdp=await c.newCDPSession(p);return p};
  const P=[await open(A),await open(B)];console.error('pagine pronte');
  const acts={
    'aggiungi spesa':['show("dash");$("aAmount").value="";openAdd(undefined,true)','$("aAmount").value=(1+Math.random()*4).toFixed(2).replace(".",",");$("aNote").value="ab "+Math.random().toString(36).slice(2,6);await addQuick()'],
    'apri il pannello +':['show("dash");if(addIsOpen())closeAdd(true)','openAdd(undefined,true)'],
    'salva modifica':['show("dash")','const e=state.expenses[state.expenses.length-40];openEdit(e.id);$("eAmount").value=String(10+Math.floor(Math.random()*80))+",50";saveExpense()'],
    'ricerca coop':['show("mov");$("search").value="";renderMoves()','$("search").value="coop";renderMoves()'],
    'scheda Analisi':['show("dash")','show("graf")'],'scheda Movimenti':['show("dash")','show("mov")'],'scheda Anno':['show("dash")','show("anno")'],'Domande':['show("dash")','show("dom")'],
    'mese prec.':['show("dash");setSel(todayStr())','goMonth(-1)'],
    'riapertura (dati → app)':['','state=normalize(await idb.kv.get("state"));idxValid=false;show("dash");render()'],
  };
  const R={};
  for(const[name,[setup,act]]of Object.entries(acts)){const L=[[],[]];
    for(let i=0;i<N;i++)for(const k of[i%2,1-i%2]){const p=P[k];await p.bringToFront();await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));if(setup)await p.evaluate(setup);await p.waitForTimeout(150);
      await p.cdp.send('Emulation.setCPUThrottlingRate',{rate:RATE});
      if(process.env.DBG)console.error(name,i,k);L[k].push(await p.evaluate(`(async()=>{const a=performance.now();await (async()=>{${act}})();const t=await __np();return t-a})()`));
      await p.cdp.send('Emulation.setCPUThrottlingRate',{rate:1})}
    R[name]=[med(L[0]),med(L[1])];console.log(name.padEnd(26),'prima',R[name][0].toFixed(0).padStart(6),'ms · dopo',R[name][1].toFixed(0).padStart(6),'ms')}
  await b.close()})().catch(e=>{console.error(e);process.exit(1)});
