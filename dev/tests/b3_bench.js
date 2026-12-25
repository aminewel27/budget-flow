// Misure di velocità (esperto B3) con l'archivio inventato di gen.js (~11.000 spese).
// Uso: APP=/percorso/index.html MODE=phone|pc RUNS=7 node dev/tests/b3_bench.js
// Per ogni azione: latenza sincrona (mediana di RUNS giri) e lavoro totale del processore nei 1,2 s dopo (profiler CDP).
const {chromium,devices}=require('playwright'),path=require('path'),{gen}=require('./gen');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),MODE=process.env.MODE||'phone',RUNS=+process.env.RUNS||7;
const ONLY=process.env.ONLY?process.env.ONLY.split(','):null;
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s[s.length>>1]};
(async()=>{
  const b=await chromium.launch();
  const c=await b.newContext(MODE==='phone'?devices['Pixel 7']:{viewport:{width:1280,height:900}});
  const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  // niente orologio finto: quello di Playwright cambia anche i timer e falserebbe i tempi
  await p.addInitScript(()=>{window.__bootAt=0;new MutationObserver((l,o)=>{const bt=document.getElementById('boot');if(bt&&bt.hidden&&!window.__bootAt){window.__bootAt=performance.now();o.disconnect()}}).observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']})});
  const cdp=await c.newCDPSession(p);
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.waitForTimeout(800);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  // archivio grande salvato davvero in IndexedDB (per l'avvio a freddo)
  await p.evaluate(async d=>{state=normalize(d);idxValid=false;show('dash');render();persist();await flushSave()},gen());
  await p.waitForTimeout(500);
  await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:200});
  const thr=async on=>{if(MODE==='phone')await cdp.send('Emulation.setCPUThrottlingRate',{rate:on?4:1})};
  // lavoro del processore (ms) in una finestra, e le funzioni più costose (tempo proprio)
  const prof=async(fn,win=1200)=>{await cdp.send('Profiler.start');const r=await fn();await p.waitForTimeout(win);const {profile}=await cdp.send('Profiler.stop');
    const self=new Map(),byId=new Map(profile.nodes.map(n=>[n.id,n]));const dt=profile.timeDeltas;let busy=0;
    profile.samples.forEach((id,i)=>{const n=byId.get(id),f=n.callFrame.functionName||'(anon)',d=(dt[i+1]||0)/1000;if(f==='(idle)'||f==='(program)')return;busy+=d;const k=f+':'+(n.callFrame.lineNumber+1);self.set(k,(self.get(k)||0)+d)});
    // tempo inclusivo (funzione + quelle che chiama), solo con INCL=1
    let incl=[];if(process.env.INCL){const par=new Map();for(const n of profile.nodes)for(const ch of n.children||[])par.set(ch,n.id);const inc=new Map();
      profile.samples.forEach((id,i)=>{const d=(dt[i+1]||0)/1000;const seen=new Set();for(let x=id;x!=null;x=par.get(x)){const n=byId.get(x),k=(n.callFrame.functionName||'(anon)')+':'+(n.callFrame.lineNumber+1);if(k.startsWith('(idle)')||k.startsWith('(program)')||k.startsWith('(root)'))break;if(!seen.has(k)){seen.add(k);inc.set(k,(inc.get(k)||0)+d)}}});
      incl=[...inc].sort((a,b)=>b[1]-a[1]).slice(0,25).map(([k,v])=>k+' '+v.toFixed(1))}
    return{r,busy,incl,top:[...self].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>k+' '+v.toFixed(1))}};
  const res={};
  const run=async(name,setup,act,{win=1200,runs=RUNS}={})=>{
    if(ONLY&&!ONLY.includes(name))return;
    const L=[],B=[];let top;
    for(let i=0;i<runs;i++){if(setup)await p.evaluate(setup);await p.waitForTimeout(300);await thr(true);
      const x=await prof(()=>p.evaluate(act),win);await thr(false);L.push(x.r);B.push(x.busy);if(i===runs>>1){top=x.top;if(x.incl.length)console.log('  [incl] '+name+': '+x.incl.join(' | '))}}
    res[name]={lat:med(L),busy:med(B),top};console.log(name.padEnd(18),'latenza',med(L).toFixed(1),'ms · lavoro',med(B).toFixed(0),'ms ·',top.slice(0,4).join(' | '))};
  // azioni (la latenza è misurata dentro la pagina fino al frame successivo)
  const T=f=>`(async()=>{const a=performance.now();await (${f})();return performance.now()-a})()`;   // tempo del gesto (sincrono + attese interne), senza il disegno
  await run('aggiunta',`show('dash');$('aAmount').value='';openAdd(undefined,true)`,T(`async()=>{$('aAmount').value=(1+Math.random()*4).toFixed(2).replace('.',',');$('aNote').value='prova b3 '+Math.random().toString(36).slice(2,6);await addQuick()}`));
  await run('modifica',`show('dash')`,T(`()=>{const e=state.expenses[state.expenses.length-50];openEdit(e.id);$('eAmount').value=String(Math.round(Math.random()*90+10))+',50';saveExpense()}`));
  await run('eliminazione',`show('dash');state.expenses.push({id:'bdel'+Date.now(),date:'2026-12-18',amount:9,category:'Varie',note:'x',u:now()});idxValid=false;persist();render()`,T(`()=>{const e=state.expenses.find(x=>x.id.startsWith('bdel'));removeItem(e.id,true)}`));
  for(const t of['mov','graf','budget','anno','cal','dati','dash'])await run('scheda '+t,`show('${t==='dash'?'graf':'dash'}')`,T(`()=>show('${t}')`));
  await run('ricerca',`show('mov');$('search').value='';renderMoves()`,T(`()=>{const s=$('search');s.value='pizza';s.dispatchEvent(new Event('input',{bubbles:true}));renderMoves()}`));
  await run('mese prec.',`show('dash');setSel(todayStr())`,T(`()=>goMonth(-1)`));
  await run('sync (unione)',`show('dash');window.__rem=structuredClone(shared(state));__rem.expenses=__rem.expenses.slice();__rem.expenses.push({id:'rx'+Date.now(),date:'2026-12-19',amount:5,category:'Varie',note:'remoto',u:now()});window.__rem=fromShared(JSON.parse(JSON.stringify(__rem)))`,
    T(`()=>{const before=stable(shared(state));state=mergeStates(state,__rem);applyRecurring();const mine=stable(shared(state));persistLocal();if(mine!==before){applyTheme();render()}const same=mine===stable(shared(__rem));return same}`));
  await run('salva IndexedDB',`savePending=true`,`(async()=>{const a=performance.now();savePending=true;await flushSave();return performance.now()-a})()`);
  // avvio a freddo: ricarica con i dati già nell'archivio
  if(!ONLY||ONLY.includes('avvio')){const L=[],B=[];let top;
    for(let i=0;i<Math.max(3,RUNS>>1);i++){await thr(true);await cdp.send('Profiler.start');await p.reload();
      await p.waitForFunction(()=>window.__bootAt>0,null,{timeout:60000});await p.waitForTimeout(3000);const {profile}=await cdp.send('Profiler.stop');await thr(false);
      const at=await p.evaluate(()=>window.__bootAt);let busy=0;const self=new Map(),byId=new Map(profile.nodes.map(n=>[n.id,n]));
      profile.samples.forEach((id,j)=>{const n=byId.get(id),f=n.callFrame.functionName||'(anon)',d=(profile.timeDeltas[j+1]||0)/1000;if(f==='(idle)'||f==='(program)')return;busy+=d;const k=f+':'+(n.callFrame.lineNumber+1);self.set(k,(self.get(k)||0)+d)});
      if(process.env.INCL&&i===1){const par=new Map();for(const n of profile.nodes)for(const ch of n.children||[])par.set(ch,n.id);const inc=new Map();
        profile.samples.forEach((id,j)=>{const d=(profile.timeDeltas[j+1]||0)/1000;const seen=new Set();for(let x=id;x!=null;x=par.get(x)){const n=byId.get(x),k=(n.callFrame.functionName||'(anon)')+':'+(n.callFrame.lineNumber+1);if(/^\((idle|program|root)/.test(k))break;if(!seen.has(k)){seen.add(k);inc.set(k,(inc.get(k)||0)+d)}}});
        console.log('  [incl] avvio: '+[...inc].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([k,v])=>k+' '+v.toFixed(1)).join(' | '))}
      L.push(at);B.push(busy);if(i===1)top=[...self].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>k+' '+v.toFixed(1))}
    await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
    res.avvio={lat:med(L),busy:med(B),top};console.log('avvio a freddo'.padEnd(18),'pronto a',med(L).toFixed(0),'ms · lavoro (3 s)',med(B).toFixed(0),'ms ·',top.slice(0,4).join(' | '))}
  // memoria: 60 giri di azioni, poi raccolta della spazzatura
  if(!ONLY||ONLY.includes('memoria')){
    const heap=async()=>{await cdp.send('HeapProfiler.enable');await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(200);await cdp.send('HeapProfiler.collectGarbage');return (await cdp.send('Runtime.getHeapUsage')).usedSize/1048576};
    const lis=()=>p.evaluate(()=>document.querySelectorAll('*').length);
    const cycle=n=>p.evaluate(async n=>{for(let i=0;i<n;i++){for(const t of['mov','graf','budget','anno','dati','dash'])show(t);$('aAmount').value='3,21';$('aNote').value='mem';await addQuick();const e=state.expenses[state.expenses.length-1];removeItem(e.id,true);goMonth(-1);goMonth(1)}await flushSave()},n);
    await cycle(5);const h0=await heap(),d0=await lis();await cycle(30);const h1=await heap(),d1=await lis();await cycle(30);const h2=await heap(),d2=await lis();
    res.memoria={h0,h1,h2,d0,d1,d2};console.log('memoria (MB)',h0.toFixed(1),'→',h1.toFixed(1),'→',h2.toFixed(1),'· nodi DOM',d0,d1,d2)}
  console.log('errori pagina',JSON.stringify(p.errs));
  if(process.env.OUT)require('fs').writeFileSync(process.env.OUT,JSON.stringify(res,null,1));
  await b.close();
})();
