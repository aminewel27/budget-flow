// Misure di velocità dell'esperto B5 (solo dati INVENTATI). Completa b3_bench.js: qui si misura fino al disegno
// (gesto → fotogramma dipinto), con clic veri, scorrimento, digitazione, avvio a freddo e a caldo, Excel e backup.
// Uso: APP=/percorso/index.html MODE=phone|pc DATA=11k|30k|small RUNS=5 [ONLY=a,b] [OUT=file.json] node dev/tests/b5_bench.js
const {chromium,devices}=require('playwright'),path=require('path'),fs=require('fs'),{gen}=require('./gen');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),MODE=process.env.MODE||'phone',RUNS=+process.env.RUNS||5,DATA=process.env.DATA||'11k';
const ONLY=process.env.ONLY?process.env.ONLY.split(','):null,want=n=>!ONLY||ONLY.includes(n);
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]};
// archivio: 11k = gen.js; 30k = tre archivi gen.js con semi diversi uniti (id distinti); small = 60 spese
function data(){
  const d=gen();if(DATA==='11k')return d;
  if(DATA==='small'){d.expenses=d.expenses.filter(e=>e.date>='2026-11-01').slice(-60);d.incomes=d.incomes.slice(-3);return d}
  for(const s of[7,99]){const x=gen(s);for(const e of x.expenses)if(!e.rec)d.expenses.push({...e,id:'k'+s+e.id})}
  return d}
(async()=>{
  const b=await chromium.launch();
  const c=await b.newContext(MODE==='phone'?devices['Pixel 7']:{viewport:{width:1280,height:900}});
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.addInitScript(()=>{window.__bootAt=0;window.__lt=[];
    try{new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true})}catch{}
    new MutationObserver((l,o)=>{const bt=document.getElementById('boot');if(bt&&bt.hidden&&!window.__bootAt){window.__bootAt=performance.now();o.disconnect()}}).observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']});
    // gesto → fotogramma dipinto: rAF + messaggio subito dopo (gira dopo il disegno)
    window.__np=()=>new Promise(r=>requestAnimationFrame(()=>{const ch=new MessageChannel();ch.port1.onmessage=()=>r(performance.now());ch.port2.postMessage(0)}))});
  const cdp=await c.newCDPSession(p);
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});
  await p.waitForTimeout(800);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  if(process.env.CSS)await p.addStyleTag({content:process.env.CSS});   // prova di una regola CSS senza toccare i file
  const D=data();
  await p.evaluate(async d=>{state=normalize(d);idxValid=false;show('dash');render();persist();await flushSave()},D);
  console.log('archivio',DATA,D.expenses.length,'spese ·',MODE);
  await p.waitForTimeout(600);
  const thr=async on=>{if(MODE==='phone')await cdp.send('Emulation.setCPUThrottlingRate',{rate:on?4:1})};
  const res={};const CLOSE=()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  const put=(name,v,unit='ms')=>{res[name]=v;console.log(name.padEnd(28),typeof v==='number'?v.toFixed(1)+' '+unit:JSON.stringify(v))};
  // misura in pagina: setup, poi gesto, poi attesa del fotogramma dipinto
  const runIn=async(name,setup,act,runs=RUNS)=>{if(!want(name))return;const L=[];
    for(let i=0;i<runs;i++){await p.evaluate(CLOSE);if(setup)await p.evaluate(setup);await p.waitForTimeout(250);await thr(true);
      L.push(await p.evaluate(`(async()=>{const a=performance.now();await (async()=>{${act}})();const t=await __np();return t-a})()`));await thr(false)}
    put(name,med(L))};
  // clic veri (Playwright) sul menu: tempo dal clic al fotogramma
  const clickTab=async(name,from,sel,runs=RUNS)=>{if(!want(name))return;const L=[];
    for(let i=0;i<runs;i++){await p.evaluate(CLOSE);await p.evaluate(f=>show(f),from);await p.waitForTimeout(250);await thr(true);
      await p.evaluate(s=>{window.__t=0;document.querySelector(s).addEventListener('pointerdown',()=>{window.__t=performance.now()},{once:true,capture:true})},sel);
      await p.click(sel);L.push(await p.evaluate(async()=>{const t=await __np();return t-__t}));await thr(false)}
    put(name,med(L))};
  const tabs={dash:'nav.tabs [data-tab="dash"]',mov:'nav.tabs [data-tab="mov"]',graf:'nav.tabs [data-tab="graf"]',budget:'nav.tabs [data-tab="budget"]',dati:'nav.tabs [data-tab="dati"]'};
  // prima volta di ogni scheda (subito dopo il caricamento dei dati) e poi le volte seguenti
  for(const t of['mov','graf','budget','dati','dash'])if(await p.isVisible(tabs[t]))await clickTab('scheda '+t,t==='dash'?'graf':'dash',tabs[t]);
  await runIn('show anno','show("dash")','show("anno")');
  await runIn('show cal','show("dash")','show("cal")');
  await runIn('mese prec. (Home)','show("dash");setSel(todayStr())','goMonth(-1)');
  await runIn('10 mesi di fila (Home)','show("dash");setSel(todayStr())','for(let i=0;i<10;i++)goMonth(-1)',3);
  await runIn('mese prec. (Movimenti)','show("mov");setSel(todayStr())','goMonth(-1)');
  // frecce cliccate 8 volte di seguito, rapide: tempo totale fino al fotogramma
  if(want('8 clic freccia')){const L=[];for(let i=0;i<3;i++){await p.evaluate(CLOSE);await p.evaluate(()=>{show('dash');setSel(todayStr())});await p.waitForTimeout(250);await thr(true);
    const a=await p.evaluate(()=>performance.now());for(let k=0;k<8;k++)await p.click('#prevM',{delay:0});L.push(await p.evaluate(async a=>(await __np())-a,a));await thr(false)}put('8 clic freccia',med(L))}
  await runIn('apri aggiunta','show("dash");if(addIsOpen())closeAdd(true)','openAdd(undefined,true)');
  await runIn('aggiunta rapida','show("dash");$("aAmount").value="";openAdd(undefined,true)','$("aAmount").value=(1+Math.random()*4).toFixed(2).replace(".",",");$("aNote").value="prova b5 "+Math.random().toString(36).slice(2,6);await addQuick()');
  await runIn('apri modifica','show("dash");document.querySelectorAll("dialog[open]").forEach(d=>d.close())','openEdit(state.expenses[state.expenses.length-40].id)');
  await runIn('salva modifica','show("dash");document.querySelectorAll("dialog[open]").forEach(d=>d.close())','const e=state.expenses[state.expenses.length-40];openEdit(e.id);$("eAmount").value=String(10+Math.floor(Math.random()*80))+",50";saveExpense()');
  await runIn('elimina','show("dash");state.expenses.push({id:"bdel"+Date.now(),date:"2026-12-18",amount:9,category:"Varie",note:"x",u:now()});idxValid=false;persist();render()','removeItem(state.expenses.find(x=>x.id.startsWith("bdel")).id,true)');
  // ricerca mentre si scrive: tasti veri, poi attesa del risultato (il filtro parte 160 ms dopo l'ultimo tasto)
  if(want('ricerca digitata')){const L=[],K=[];for(let i=0;i<RUNS;i++){await p.evaluate(()=>{show('mov');$('search').value='';renderMoves()});await p.waitForTimeout(300);await thr(true);
    await p.focus('#search');const a=await p.evaluate(()=>performance.now());
    for(const ch of'pizza'){const k0=await p.evaluate(()=>performance.now());await p.keyboard.type(ch);K.push(await p.evaluate(async k0=>(await __np())-k0,k0))}
    L.push(await p.evaluate(async a=>{await new Promise(r=>{const w=()=>searchT&&$('moves').textContent.toLowerCase().includes('pizza')?r():setTimeout(w,5);setTimeout(w,170)});return (await __np())-a},a));await thr(false)}
    put('ricerca digitata (totale)',med(L));put('ricerca: un tasto',med(K))}
  await runIn('ricerca archivio intero','show("mov");$("search").value="";renderMoves()','$("search").value="coop";renderMoves()');
  // scorrimento lungo di Movimenti (archivio intero con «Mostra altri» aperto 4 volte): fotogrammi oltre 25 ms
  if(want('scorrimento')){await p.evaluate(()=>{$('search').value='';$('fCat').value='';show('mov');$('search').value='a';movLimit=600;renderMoves();scrollTo(0,0)});await p.waitForTimeout(400);await thr(true);
    const r=await p.evaluate(async()=>{const fr=[];let last=performance.now();const H=document.documentElement.scrollHeight-innerHeight;
      await new Promise(res=>{const st=performance.now();const f=t=>{fr.push(t-last);last=t;const k=(t-st)/2500;scrollTo(0,H*Math.min(1,k));if(k<1)requestAnimationFrame(f);else res()};requestAnimationFrame(f)});
      return{frames:fr.length,lenti:fr.filter(x=>x>25).length,peggiore:Math.max(...fr),altezza:H}});
    await thr(false);put('scorrimento Movimenti',r);await p.evaluate(()=>{$('search').value='';movLimit=MOV_PAGE;renderMoves();scrollTo(0,0)})}
  // salvataggio: blocco del thread (put in IndexedDB clona tutto l'archivio)
  await runIn('salva IndexedDB','savePending=true','savePending=true;await flushSave()');
  // sincronizzazione: unione con una copia remota con una spesa in più (come autoSync, senza rete)
  await runIn('sync (unione)','window.__rem=structuredClone(shared(state));__rem.expenses=__rem.expenses.slice();__rem.expenses.push({id:"rx"+Date.now(),date:"2026-12-19",amount:5,category:"Varie",note:"remoto",u:now()});window.__rem=fromShared(JSON.parse(JSON.stringify(__rem)))',
    'const before=stable(shared(state));state=mergeStates(state,__rem);applyRecurring();const mine=stable(shared(state));persistLocal();if(mine!==before){applyTheme();render()}');
  // Excel e backup: tempo fino al file scaricato
  if(want('excel')){const L=[];for(let i=0;i<Math.min(3,RUNS);i++){await thr(true);const a=Date.now();const [dl]=await Promise.all([p.waitForEvent('download',{timeout:180000}),p.evaluate(()=>exportExcel())]);L.push(Date.now()-a);await thr(false);await dl.delete()}put('esporta Excel',med(L))}
  if(want('backup')){const L=[];for(let i=0;i<Math.min(3,RUNS);i++){await thr(true);const a=Date.now();const [dl]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>downloadJson())]);L.push(Date.now()-a);await thr(false);await dl.delete()}put('backup JSON',med(L))}
  // memoria dopo uso prolungato
  if(want('memoria')){const heap=async()=>{await cdp.send('HeapProfiler.enable');await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(200);await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize/1048576};
    const cycle=n=>p.evaluate(async n=>{for(let i=0;i<n;i++){for(const t of['mov','graf','budget','anno','dom','cal','dati','dash'])show(t);openAdd(undefined,true);$('aAmount').value='3,21';$('aNote').value='mem';await addQuick();const e=state.expenses[state.expenses.length-1];openEdit(e.id);$('eDlg')?.close?.();removeItem(e.id,true);goMonth(-1);goMonth(1);$('search').value='pi';renderMoves();$('search').value='';renderMoves()}await flushSave()},n);
    await cycle(5);const h0=await heap();const l0=(await cdp.send('Memory.getDOMCounters'));await cycle(40);const h1=await heap();const l1=(await cdp.send('Memory.getDOMCounters'));
    put('memoria (MB) prima/dopo 40 giri',[+h0.toFixed(1),+h1.toFixed(1)]);put('DOM: nodi/ascoltatori prima/dopo',[l0.nodes,l1.nodes,l0.jsEventListeners,l1.jsEventListeners]);
    put('timer attivi (setInterval)',await p.evaluate(()=>typeof __iv==='undefined'?'n/d':__iv))}
  // avvio: a freddo (nuova scheda) e a caldo (ricarica), fino al primo disegno utile e fino a «interattivo» (fine dell'ultimo compito lungo)
  if(want('avvio')){const F=[],B=[],I=[],P=[];
    for(let i=0;i<Math.max(3,RUNS);i++){await thr(true);await p.reload();await p.waitForFunction(()=>window.__bootAt>0,null,{timeout:60000});await p.waitForTimeout(2500);
      const r=await p.evaluate(()=>{const fcp=performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0;const lt=__lt.filter(([s])=>s<__bootAt+2000);const tti=Math.max(__bootAt,...lt.map(([s,d])=>s+d));return{fcp,boot:__bootAt,tti}});
      await thr(false);F.push(r.fcp);B.push(r.boot);I.push(r.tti)}
    put('avvio: primo disegno (FCP)',med(F));put('avvio: dati mostrati',med(B));put('avvio: interattivo',med(I))}
  // peso e analisi dello script
  if(want('peso')){const dir=path.dirname(APP);put('peso index.html (KB)',fs.statSync(APP).size/1024,'KB');put('peso app.js (KB)',fs.statSync(path.join(dir,'app.js')).size/1024,'KB');
    await thr(true);await cdp.send('Tracing.start',{categories:'v8,disabled-by-default-v8.compile,devtools.timeline',transferMode:'ReturnAsStream'});
    await p.reload();await p.waitForFunction(()=>window.__bootAt>0);await p.waitForTimeout(800);
    const chunks=[];const done=new Promise(r=>cdp.once('Tracing.tracingComplete',r));await cdp.send('Tracing.end');const {stream}=await done;
    for(;;){const x=await cdp.send('IO.read',{handle:stream});chunks.push(x.data);if(x.eof)break}await thr(false);
    const ev=JSON.parse(chunks.join('')).traceEvents||JSON.parse(chunks.join(''));let comp=0,eval_=0;
    for(const e of ev){if(e.ph!=='X')continue;if(/^v8\.compile$|V8\.CompileCode|v8\.parseOnBackground/.test(e.name)&&JSON.stringify(e.args||{}).includes('app.js'))comp+=e.dur/1000;
      if(e.name==='EvaluateScript'&&JSON.stringify(e.args||{}).includes('app.js'))eval_+=e.dur/1000}
    put('app.js: compilazione',comp);put('app.js: esecuzione iniziale',eval_)}
  console.log('errori pagina',JSON.stringify(p.errs));
  if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(res,null,1));
  await b.close();
})();
