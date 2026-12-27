// R5 · misure di prestazioni (solo dati INVENTATI). Telefono Pixel 7 con processore rallentato (CDP), archivi 1k / 11k / 50k, con o senza foto.
// Uso: APP=/percorso/index.html DATA=1k|11k|50k RATE=4|6 PHOTOS=0|1 PIN=0|1 [ONLY=boot,tap,mem,save,sync,file] [MEMSEC=60] [OUT=file.json] node dev/tests/r5_bench.js
// Stampa una riga per misura e (con OUT) scrive il JSON. Non tocca la rete: GitHub è simulato in pagina.
const {chromium,devices}=require('playwright'),path=require('path'),fs=require('fs'),{data,withPhotos}=require('./r5_data');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),SIZE=process.env.DATA||'11k',RATE=+process.env.RATE||4,PHOTOS=process.env.PHOTOS==='1',PIN=process.env.PIN==='1';
const ONLY=process.env.ONLY?process.env.ONLY.split(','):null,want=n=>!ONLY||ONLY.includes(n),RUNS=+process.env.RUNS||3,MEMSEC=+process.env.MEMSEC||60;
const med=a=>{const s=[...a].sort((x,y)=>x-y);return s.length?s[s.length>>1]:NaN};
const res={app:APP,size:SIZE,rate:RATE,photos:PHOTOS,pin:PIN};
const put=(k,v)=>{res[k]=v;console.log(k.padEnd(34),typeof v==='number'?v.toFixed(1):JSON.stringify(v))};
// osservatori in pagina: compiti lunghi, durata degli eventi (INP), fine dell'avvio, contatori di timer e canali
const INIT=()=>{window.__lt=[];window.__ev=[];window.__bootAt=0;
  try{new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push([e.startTime,e.duration])}).observe({type:'longtask',buffered:true})}catch{}
  try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.interactionId)__ev.push([e.name,e.duration,e.startTime])}).observe({type:'event',durationThreshold:16,buffered:true})}catch{}
  new MutationObserver((l,o)=>{const bt=document.getElementById('boot');if(bt&&bt.hidden&&!window.__bootAt){window.__bootAt=performance.now();o.disconnect()}}).observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']});
  window.__np=()=>new Promise(r=>requestAnimationFrame(()=>{const ch=new MessageChannel();ch.port1.onmessage=()=>r(performance.now());ch.port2.postMessage(0)}));
  // contatori: intervalli attivi, BroadcastChannel aperti, osservatori collegati
  const C=window.__cnt={iv:0,bc:0,mo:0,ro:0,io:0};const si=window.setInterval,ci=window.clearInterval,live=new Set();
  window.setInterval=function(...a){const id=si.apply(this,a);live.add(id);C.iv=live.size;return id};window.clearInterval=function(id){live.delete(id);C.iv=live.size;return ci.call(this,id)};
  const B=window.BroadcastChannel;if(B)window.BroadcastChannel=class extends B{constructor(n){super(n);C.bc++}close(){C.bc--;return super.close()}};
  for(const[k,n]of[['mo','MutationObserver'],['ro','ResizeObserver'],['io','IntersectionObserver']]){const O=window[n];if(!O)continue;
    window[n]=class extends O{observe(...a){if(!this.__on){this.__on=1;C[k]++}return super.observe(...a)}disconnect(){if(this.__on){this.__on=0;C[k]--}return super.disconnect()}}}
};
const ready=p=>p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden,null,{timeout:120000});
const closeDlg=p=>p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({...devices['Pixel 7'],serviceWorkers:'block'});
  await ctx.addInitScript(INIT);
  await ctx.addInitScript(()=>{if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,syncSnooze:Date.now()+9e9}))});
  const D0=data(SIZE);const ph=PHOTOS?withPhotos(D0):{d:D0,fids:[],kb:0};const D=ph.d;
  console.log('archivio',SIZE,D.expenses.length,'spese',PHOTOS?`+ ${ph.fids.length} foto da ${ph.kb} KB`:'','· CPU ×'+RATE,PIN?'· PIN':'','·',path.basename(path.dirname(APP)));
  // 1) carica l'archivio nell'IndexedDB della pagina (come se fosse lì da anni)
  {const p=await ctx.newPage();p.on('dialog',d=>d.accept());await p.goto('file://'+APP);await ready(p);await closeDlg(p);
    await p.evaluate(async([d,fids,kb,pin])=>{state=normalize(d);idxValid=false;persist();await flushSave();
      const big='data:image/jpeg;base64,'+'A'.repeat(kb*1024*4/3|0);for(const f of fids)await idb.put(f,big);
      if(pin){const salt=b64e(crypto.getRandomValues(new Uint8Array(16)));local.lock={hash:await pinHash('2468',salt),salt,len:4,fails:0,until:0,timeout:1};saveLocal()}},[D,ph.fids,ph.kb,PIN]);
    await p.close()}
  // 2) avvio a freddo (prima apertura della pagina) e a caldo (riapertura): tempo fino all'app disegnata, compiti lunghi nei primi 6 s
  const bootOnce=async(tag)=>{const p=await ctx.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
    const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:RATE});
    await p.goto('file://'+APP,{waitUntil:'commit'});
    let unlock=null;
    if(PIN){await p.waitForFunction(()=>typeof LK!=='undefined'&&LK.locked&&!$('lockScr').hidden,null,{timeout:120000});
      await p.waitForFunction(()=>typeof state!=='undefined'&&state,null,{timeout:120000});await p.waitForTimeout(1500);
      const t0=await p.evaluate(()=>{window.__lt.length=0;return performance.now()});
      for(const k of'246')await p.keyboard.press(k);
      const a=await p.evaluate(()=>performance.now());await p.keyboard.press('8');
      unlock=await p.evaluate(async a=>{await new Promise(r=>{const w=()=>!BF_LOCKED&&document.getElementById('boot').hidden&&$('lockScr').hidden?r():setTimeout(w,4);w()});const t=await __np();
        return{ms:t-a,lt:Math.max(0,...__lt.filter(x=>x[0]>=a-5).map(x=>x[1]))}},a);
    }
    await ready(p);const bootPaint=await p.evaluate(()=>__np());
    await p.waitForTimeout(6000);
    const r=await p.evaluate(()=>{const fcp=performance.getEntriesByName('first-contentful-paint')[0]?.startTime||0;const L=__lt.filter(x=>x[0]<__bootAt+6000);
      return{boot:__bootAt,fcp,lt:L.length,ltMax:Math.max(0,...L.map(x=>x[1])),tbt:L.reduce((s,x)=>s+Math.max(0,x[1]-50),0)}});
    r.paint=bootPaint;if(unlock)r.unlock=unlock;r.errs=p.errs.length;
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});return{p,cdp,r}};
  let P,CDP;
  if(want('boot')){
    const c1=await bootOnce('freddo');put('avvio freddo: app disegnata ms',c1.r.boot);put('avvio freddo: dettagli',c1.r);await c1.p.close();
    const c2=await bootOnce('caldo');put('avvio caldo: app disegnata ms',c2.r.boot);put('avvio caldo: dettagli',c2.r);P=c2.p;CDP=c2.cdp;
  }else{const c=await bootOnce('x');P=c.p;CDP=c.cdp}
  const p=P,cdp=CDP;await closeDlg(p);
  if(PIN)await p.evaluate(()=>{local.lock=null;saveLocal()});
  const thr=on=>cdp.send('Emulation.setCPUThrottlingRate',{rate:on?RATE:1});
  // 3) tocchi principali: dal pointerdown al fotogramma dipinto (mediana di RUNS) + durata degli eventi (Event Timing)
  const tap=async(name,setup,sel,after)=>{const L=[];
    for(let i=0;i<RUNS;i++){await closeDlg(p);if(setup)await p.evaluate(setup);await p.waitForTimeout(300);await thr(true);
      await p.evaluate(s=>{window.__t=0;window.__ev.length=0;document.addEventListener('pointerdown',()=>{window.__t=performance.now()},{once:true,capture:true})},sel);
      await p.click(sel);if(after)await p.evaluate(after);L.push(await p.evaluate(async()=>{const t=await __np();return t-__t}));await thr(false)}
    put('tocco: '+name,med(L))};
  const run=async(name,setup,act,runs=RUNS)=>{const L=[];
    for(let i=0;i<runs;i++){await closeDlg(p);if(setup)await p.evaluate(setup);await p.waitForTimeout(300);await thr(true);
      L.push(await p.evaluate(`(async()=>{const a=performance.now();await (async()=>{${act}})();const t=await __np();return t-a})()`));await thr(false)}
    put(name,med(L))};
  if(want('tap')){
    await p.evaluate(()=>{show('dash');setSel(todayStr())});
    await tap('Analisi','show("dash")','nav.tabs [data-tab="graf"]');
    await tap('Piani','show("dash")','nav.tabs [data-tab="budget"]');
    await tap('Movimenti','show("dash")','nav.tabs [data-tab="mov"]');
    await tap('Home','show("mov")','nav.tabs [data-tab="dash"]');
    await run('apri Domande','show("dash")','show("dom")');
    await run('apri Grafici (Analisi)','show("dash")','show("graf")');
    await run('apri Anno','show("dash")','show("anno")');
    await run('apri Calendario','show("dash")','show("cal")');
    await run('apri Impostazioni','show("dash")','show("dati")');
    await tap('freccia mese prec.','show("dash");setSel(todayStr())','#prevM');
    // nuovo selettore: tocco sul nome del mese, poi su un mese
    await tap('selettore: apri','show("dash");setSel(todayStr())','#mpHome');
    await tap('selettore: scegli marzo','show("dash");setSel(todayStr());openMP($("mpHome"))','#mpGrid button[data-k="3"]');
    await run('aggiungi spesa (rapida)','show("dash");$("aAmount").value="";openAdd(undefined,true)','$("aAmount").value=(1+Math.random()*4).toFixed(2).replace(".",",");$("aNote").value="prova r5";await addQuick()');
    await run('salva modifica','show("dash")','const e=state.expenses[state.expenses.length-40];openEdit(e.id);$("eAmount").value=String(10+Math.floor(Math.random()*80))+",50";saveExpense()');
    // ricerca: tasti veri
    {const L=[],K=[];for(let i=0;i<RUNS;i++){await p.evaluate(()=>{show('mov');$('search').value='';renderMoves()});await p.waitForTimeout(300);await thr(true);
      await p.focus('#search');const a=await p.evaluate(()=>performance.now());
      for(const ch of'pizza'){const k0=await p.evaluate(()=>performance.now());await p.keyboard.type(ch);K.push(await p.evaluate(async k0=>(await __np())-k0,k0))}
      L.push(await p.evaluate(async a=>{await new Promise(r=>{const w=()=>$('moves').textContent.toLowerCase().includes('pizza')?r():setTimeout(w,5);setTimeout(w,170)});return (await __np())-a},a));await thr(false)}
      put('ricerca «pizza» (totale)',med(L));put('ricerca: un tasto',med(K))}
    // scorrimento: Movimenti con 600 righe e Calendario
    const scroll=async(name,setup)=>{await p.evaluate(setup);await p.waitForTimeout(400);await thr(true);
      const r=await p.evaluate(async()=>{const fr=[];let last=performance.now();const H=document.documentElement.scrollHeight-innerHeight;
        await new Promise(res=>{const st=performance.now();const f=t=>{fr.push(t-last);last=t;const k=(t-st)/2500;scrollTo(0,H*Math.min(1,k));if(k<1)requestAnimationFrame(f);else res()};requestAnimationFrame(f)});
        return{frames:fr.length,lenti:fr.filter(x=>x>34).length,peggiore:+Math.max(...fr).toFixed(0)}});await thr(false);put('scorri '+name,r)};
    await scroll('Movimenti','show("mov");$("search").value="a";movLimit=600;renderMoves();scrollTo(0,0)');
    await p.evaluate(()=>{$('search').value='';movLimit=MOV_PAGE;renderMoves();scrollTo(0,0)});
    await scroll('Calendario','show("cal");scrollTo(0,0)');
    const inp=await p.evaluate(()=>Math.max(0,...__ev.map(e=>e[1])));put('INP (evento più lento ultimo giro)',inp);
  }
  // 4) salvataggio: blocco del thread di un salvataggio, copia (structuredClone) e testo (stringify) dell'archivio
  if(want('save')){
    await run('salvataggio (flushSave)','savePending=true','savePending=true;await flushSave()');
    await thr(true);const s=await p.evaluate(()=>{const t=f=>{const a=performance.now();f();return performance.now()-a};return{stringify:t(()=>JSON.stringify(state)),clone:t(()=>structuredClone(state)),stable:t(()=>stable(shared(state))),kb:JSON.stringify(state).length>>10}});await thr(false);
    put('stato: stringify / clone / stable (ms)',s);
    // frequenza: 10 spese aggiunte in fila → quanti salvataggi veri
    const n=await p.evaluate(async()=>{let c=0;const put0=idb.kv.put;idb.kv.put=(k,v)=>{if(k==='state')c++;return put0(k,v)};
      for(let i=0;i<10;i++){openAdd(undefined,true);$('aAmount').value='1,1'+i;$('aNote').value='frequenza';await addQuick();await new Promise(r=>setTimeout(r,40))}
      await new Promise(r=>setTimeout(r,800));await flushSave();idb.kv.put=put0;return c});put('10 spese di fila → salvataggi',n);
  }
  // 5) sincronizzazione con GitHub simulato in pagina (nessuna rete): primo giro, giro senza cambi (304), giro con un cambio remoto
  if(want('sync')){
    await p.evaluate(async()=>{autoSync=()=>{};const G={files:{},etag:1};window.__G=G;window.__ghN=0;
      gh=async(path,o={})=>{__ghN++;if(/\/gists\/pdf/.test(path)){if(o.method==='PATCH'){for(const[k,v]of Object.entries(o.body.files))G['p'+k]=v}return{files:{}}}
        if(o.method==='PATCH'){for(const[k,v]of Object.entries(o.body.files))G.files[k]=v;G.etag++;return{}}
        if(o.etag&&o.etag==G.etag)return{notModified:true};return{files:JSON.parse(JSON.stringify(G.files)),_etag:G.etag}};
      const salt=b64(crypto.getRandomValues(new Uint8Array(16)));const key=await deriveKey('passphrase-inventata-r5',salt);
      sync={gistId:'g1',pdfGistId:'pdf1',token:'ghp_FINTO',key,uploaded:[],dirty:true};writeJSON(SYNC_KEY,sync)});
    const sy=async name=>{await p.waitForTimeout(300);await p.evaluate(()=>{sync.dirty=true});await thr(true);const r=await p.evaluate(async()=>{__lt.length=0;const a=performance.now();await syncNow();const t=performance.now()-a;await new Promise(r=>setTimeout(r,50));
      return{ms:+t.toFixed(0),ltMax:+Math.max(0,...__lt.map(x=>x[1])).toFixed(0),err:syncSt.error}});await thr(false);put('sync: '+name,r)};
    await sy('primo invio');await sy('secondo giro (cloud = qui)');
    await p.evaluate(()=>{__G.etag++});await sy('cloud riletto (etag cambiato)');
    await p.evaluate(()=>{openAdd(undefined,true);$('aAmount').value='4,44';$('aNote').value='sync r5';return addQuick().then(()=>{clearTimeout(syncSt.timer);return flushSave()})});await sy('dopo una spesa');
    // cifratura delle chiavi: PBKDF2 600.000 (QR) e 310.000 (passphrase): non deve bloccare la pagina
    await thr(true);const k=await p.evaluate(async()=>{__lt.length=0;const a=performance.now();await pairKey('ABCD-EFGH-JKLM',crypto.getRandomValues(new Uint8Array(16)),'encrypt').catch(e=>e);
      const t=performance.now()-a;return{ms:+t.toFixed(0),ltMax:+Math.max(0,...__lt.map(x=>x[1])).toFixed(0)}}).catch(e=>({err:e.message}));await thr(false);put('PBKDF2 600k (QR): ms / blocco',k);
    await p.evaluate(()=>{clearTimeout(syncSt.timer);clearTimeout(syncSt.retry);sync=null;localStorage.removeItem(SYNC_KEY)});
  }
  // 6) file: Excel, backup JSON, backup protetto, importazione di un backup grande
  if(want('file')){
    const dl=async(name,fn)=>{await thr(true);const r=await p.evaluate(async fn=>{__lt.length=0;let got=null;const d0=window.download;window.download=(n,bl)=>{got=bl;return Promise.resolve()};const a=performance.now();
      await (0,eval)('(async()=>{'+fn+'})()');const t=performance.now()-a;window.download=d0;await new Promise(r=>setTimeout(r,100));
      return{ms:+t.toFixed(0),ltMax:+Math.max(0,...__lt.map(x=>x[1])).toFixed(0),kb:got?(got.size??got.length)>>10:0}},fn);await thr(false);put(name,r);return r};
    await dl('Excel','await exportExcel()');
    await dl('backup JSON','await downloadJson()');
    const txt=JSON.stringify(D);
    await thr(true);const im=await p.evaluate(async t=>{__lt.length=0;const a=performance.now();const o=JSON.parse(t);const s=normalize(o);const b=performance.now()-a;await new Promise(r=>setTimeout(r,100));return{ms:+b.toFixed(0),ltMax:+Math.max(0,...__lt.map(x=>x[1])).toFixed(0)}},txt);await thr(false);
    put('import: lettura+controllo backup',im);
  }
  // 7) memoria: uso continuo per MEMSEC secondi (schede, mesi, aggiunte, modifiche, ricerche): heap e contatori prima/dopo
  if(want('mem')){
    const heap=async()=>{await cdp.send('HeapProfiler.enable');await cdp.send('HeapProfiler.collectGarbage');await p.waitForTimeout(200);await cdp.send('HeapProfiler.collectGarbage');return +((await cdp.send('Runtime.getHeapUsage')).usedSize/1048576).toFixed(1)};
    const cnt=async()=>{const d=await cdp.send('Memory.getDOMCounters');const c=await p.evaluate(()=>({...__cnt,lks:typeof LKS!=='undefined'?LKS.txt.size:0}));return{nodi:d.nodes,ascoltatori:d.jsEventListeners,...c}};
    const cycle=sec=>p.evaluate(async sec=>{const end=performance.now()+sec*1000;let n=0;while(performance.now()<end){n++;
      for(const t of['mov','graf','budget','anno','dom','cal','dati','dash'])show(t);openAdd(undefined,true);$('aAmount').value='3,21';$('aNote').value='mem';await addQuick();
      const e=state.expenses[state.expenses.length-1];openEdit(e.id);document.querySelectorAll('dialog[open]').forEach(d=>d.close());removeItem(e.id,true);
      openMP($('mpHome'));$('mpDlg').close();goMonth(-1);goMonth(1);$('search').value='pi';renderMoves();$('search').value='';renderMoves();
      openLock('unlock');closeLock();await new Promise(r=>setTimeout(r,30))}await flushSave();return n},sec);
    await cycle(5);const h0=await heap(),c0=await cnt();const n=await cycle(MEMSEC);const h1=await heap(),c1=await cnt();
    put('memoria MB prima/dopo',[h0,h1]);put('contatori prima',c0);put('contatori dopo ('+n+' giri)',c1);
  }
  put('errori di pagina',p.errs);
  if(process.env.OUT)fs.writeFileSync(process.env.OUT,JSON.stringify(res,null,1));
  await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
