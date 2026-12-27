// R5 · prestazioni (revisione affidabilità 2026.12.73). Solo dati INVENTATI (gen.js; archivio da ~55.000 spese su 20 anni: r5_data.js).
// 1) Le versioni veloci danno ESATTAMENTE i risultati di prima (funzioni di prima copiate qui sotto come riferimento).
// 2) Sul telefono lento (CPU ×4) la sincronizzazione, l'Excel e il backup non bloccano più la pagina a lungo:
//    soglie RELATIVE (rispetto al calcolo di prima rifatto nella stessa pagina, o al tempo totale), niente falsi allarmi su PC carichi.
// 3) Uso prolungato: niente ascoltatori, timer, canali o osservatori in più; memoria stabile.
// R5_SOLO_TEMPI=1 salta i confronti (per vedere le misure fallire sulla copia di prima: APP=…/old/index.html).
// Facoltativo: R5_OLD=/percorso/index.html confronta anche i testi di tutte le schede con un'altra copia (stessi dati, stesso giorno).
// GitHub è simulato nella pagina: nessuna rete. Esce con codice 1 se qualcosa non va.
const {chromium,devices,APP}=require('./lib'),{gen}=require('./gen'),{data}=require('./r5_data'),fs=require('fs');
const REF="function timeCatsRef(dateStr){\n  const today=todayStr(),date=dateStr||today,H=date===today?new Date().getHours():null,sl=H==null?null:slotOf(H);\n  const k=[date,sl?.[2]||'',state.expenses.length,hrGen,changeSeq].join('|');if(timeCatsRef.k===k)return timeCatsRef.v;\n  // le date dello stesso giorno della settimana negli ultimi 6 mesi (fino a oggi): un confronto di testo per spesa, niente Date\n  const wdDates=new Set(),base=new Date(date+'T12:00:00');\n  for(let k=0;k<=27;k++){const ds=isoDate(new Date(base.getFullYear(),base.getMonth(),base.getDate()-7*k));if(ds<=today)wdDates.add(ds)}\n  const days=new Set(),per=new Map(),inSlot=new Map();let timed=0;\n  for(const e of state.expenses){\n    if(!wdDates.has(e.date)||e.rec||!e.category||isFixedExp(e))continue;\n    days.add(e.date);let x=per.get(e.category);if(!x)per.set(e.category,x=new Set());x.add(e.date);\n    if(sl&&e.u>1e12){const t=new Date(e.u);if(isoDate(t)===e.date){timed++;const s2=slotOf(t.getHours());if(s2===sl)inSlot.set(e.category,(inSlot.get(e.category)||0)+1)}}\n  }\n  let v=null;\n  if(days.size>=4){\n    const useSlot=sl&&timed>=6,nd=days.size;\n    const list=[...per].map(([c,ds])=>({c,n:ds.size,s:ds.size/nd+(useSlot?(inSlot.get(c)||0)/timed*2:0)}))\n      .filter(x=>x.n>=3&&x.n/nd>=.35&&state.cats.includes(x.c)&&(!useSlot||inSlot.get(x.c))).sort((a,b)=>b.s-a.s).slice(0,2).map(x=>x.c);\n    const wdN=new Date(date+'T12:00:00').toLocaleDateString('it-IT',{weekday:'long'});\n    if(list.length)v={cats:list,label:useSlot?`${cap(wdN)} ${sl[2]} di solito`:`Di ${wdN} di solito`};\n  }\n  timeCatsRef.k=k;timeCatsRef.v=v;return v;\n}\nfunction typRangeRef(cat){\n  if(!cat||cat===NEW_CAT)return null;\n  const k0=[state.expenses.length,hrGen,changeSeq].join('|');if(typRangeRef.k0!==k0){typRangeRef.k0=k0;typRangeRef.m=new Map()}\n  if(typRangeRef.m.has(cat))return typRangeRef.m.get(cat);\n  const cut=isoDate(new Date(Date.now()-365*864e5)),a=[];\n  for(const e of state.expenses)if(e.category===cat&&!e.rec&&e.date>=cut&&e.amount>0)a.push(e.amount);\n  let r=null;if(a.length>=8){const lo=quant(a,.25),hi=quant(a,.75);r={lo,hi,n:a.length}}\n  typRangeRef.m.set(cat,r);return r;\n}\nwindow.unb64Ref=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));\n\nwindow.deflateRef=async u=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());\nwindow.gzipRef=async(u,mode)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(mode==='c'?new CompressionStream('gzip'):new DecompressionStream('gzip'))).arrayBuffer());\n\nwindow.byDateDescRef=(a,b)=>b.date.localeCompare(a.date);\n";
let bad=0;const ok=(n,c,x='')=>{console.log((c?'OK   ':'FAIL ')+n+(x?'  '+x:''));if(!c)bad++};
const INIT=()=>{window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push([e.startTime,e.duration])}).observe({type:'longtask'})}catch{}
  localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,syncSnooze:Date.now()+9e9}));
  const C=window.__cnt={iv:0,bc:0,mo:0,ro:0,io:0};const si=window.setInterval,ci=window.clearInterval,live=new Set();
  window.setInterval=function(...a){const id=si.apply(this,a);live.add(id);C.iv=live.size;return id};window.clearInterval=function(id){live.delete(id);C.iv=live.size;return ci.call(this,id)};
  const B=window.BroadcastChannel;if(B)window.BroadcastChannel=class extends B{constructor(n){super(n);C.bc++}close(){C.bc--;return super.close()}};
  for(const[k,n]of[['mo','MutationObserver'],['ro','ResizeObserver'],['io','IntersectionObserver']]){const O=window[n];if(!O)continue;
    window[n]=class extends O{observe(...a){if(!this.__on){this.__on=1;C[k]++}return super.observe(...a)}disconnect(){if(this.__on){this.__on=0;C[k]--}return super.disconnect()}}}};
async function open(b,file=APP){const c=await b.newContext({...devices['Pixel 7'],serviceWorkers:'block'});await c.addInitScript(INIT);const p=await c.newPage();
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+file);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(x=>x.close()));p.cdp=await c.newCDPSession(p);return p}
const load=(p,d)=>p.evaluate(d=>{state=normalize(d);idxValid=false;show('dash');render()},d);
const thr=(p,r)=>p.cdp.send('Emulation.setCPUThrottlingRate',{rate:r});
// GitHub finto nella pagina (gh sostituita): conserva i file del Gist
const FAKE_GH=async()=>{const G={files:{},etag:1,log:[]};window.__G=G;
  gh=async(path,o={})=>{G.log.push((o.method||'GET')+' '+path);if(/\/gists\/pdf/.test(path))return{files:{}};
    if(o.method==='PATCH'){for(const[k,v]of Object.entries(o.body.files)){if(v===null)delete G.files[k];else G.files[k]=v.content}G.etag++;return{}}
    if(o.etag&&o.etag==G.etag)return{notModified:true};return{files:Object.fromEntries(Object.entries(G.files).map(([k,v])=>[k,{content:v,truncated:false}])),_etag:G.etag}};
  const salt=b64(crypto.getRandomValues(new Uint8Array(16)));const key=await deriveKey('passphrase-inventata-r5',salt);
  sync={gistId:'g1',pdfGistId:'pdf1',token:'ghp_FINTO_r5',key,uploaded:[],dirty:true};writeJSON(SYNC_KEY,sync)};

(async()=>{const b=await chromium.launch();const D11=gen(),D50=data('50k');
  const p=await open(b);
  await p.evaluate(r=>{(0,eval)(r+';window.timeCatsRef=timeCatsRef;window.typRangeRef=typRangeRef')},REF);

  // ---------- 1. risultati identici ----------
  if(!process.env.R5_SOLO_TEMPI){   // R5_SOLO_TEMPI=1: solo le misure (per provarle su una copia di prima, che non ha le funzioni nuove)
  // R5-1 base64 → byte (dati cifrati della sincronizzazione): stessa funzione di prima
  {const r=await p.evaluate(()=>{const bad=[];let s=3;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};
    for(let k=0;k<300;k++){const u=new Uint8Array(Math.floor(rnd()*3000));for(let i=0;i<u.length;i++)u[i]=rnd()*256;const t=b64(u),a=unb64(t),z=unb64Ref(t);if(a.length!==z.length||a.some((x,i)=>x!==z[i]))bad.push(k)}
    const big=new Uint8Array(3<<20);for(let i=0;i<big.length;i++)big[i]=i*131>>>3;const t=b64(big),a=unb64(t),z=unb64Ref(t);if(a.length!==z.length||a.some((x,i)=>x!==z[i]))bad.push('3MB');return bad});
   ok('R5-1 base64 → byte: identico a prima (300 casi casuali e 3 MB)',!r.length,r.join(','))}
  // R5-1 testo di confronto della sincronizzazione: stable (ordine delle chiavi riusato) e stableAsync (a pezzi) = stableRef di prima
  {const r=await p.evaluate(async([d11,d50])=>{const bad=[];
    const odd={z:1,a:[{b:2,a:1},{a:1,b:2},{c:undefined,a:()=>1},null,[3,{y:1,x:2}]],'10':1,'2':2,'é':3,'a b':4,m:{'1':1,'0':0,k:{q:1,p:2}}};
    for(const v of[odd,{},[],[{a:1}],{x:{toJSON:()=>'T'}},{u:undefined,f(){},s:Symbol('x'),n:null},'x',3,null])if(stable(v)!==stableRef(v))bad.push('stable '+stableRef(v));
    // oggetti con le stesse chiavi in ordine diverso, chiavi in più o in meno: l'ordine riusato non deve sbagliare
    let s=7;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};const K=['id','date','amount','category','note','u','rec','receipt','tag','a','b','aa','Z','_'];
    const arr=[];for(let i=0;i<3000;i++){const o={};const ks=K.filter(()=>rnd()<.6).sort(()=>rnd()-.5);for(const k of ks)o[k]=rnd()<.2?{q:rnd(),[K[i%K.length]]:1}:Math.round(rnd()*100);arr.push(o)}
    if(stable(arr)!==stableRef(arr))bad.push('3000 oggetti misti');
    for(const[nm,d]of[['11k',d11],['50k',d50]]){const S=normalize(d);S.expenses[3]={...S.expenses[3],receipt:{fid:'img_x',size:1,data:'data:image/png;base64,AA'}};
      const sh=shared(S),ref=stableRef(sh);if(stable(sh)!==ref)bad.push('stable '+nm);
      const a=await stableAsync(sh);if(a!==ref)bad.push('stableAsync '+nm);
      const b=await stableAsync(sh,()=>false);if(b!==null)bad.push('stableAsync: dati cambiati nel frattempo → null')}
    for(const v of[odd,{expenses:arr,b:1,a:undefined,c:[()=>1,undefined]},{'7':[...arr],x:1},{x:{toJSON:()=>'T'},expenses:arr},{expenses:Array(1500).fill(0).map((_,i)=>i%7?{i}:undefined)}])
      if(await stableAsync(v)!==stableRef(v))bad.push('stableAsync caso limite '+Object.keys(v).join('/'));
    return bad},[D11,D50]);
   ok('R5-1 sincronizzazione: testo di confronto identico a prima (stable, stableAsync; 11k, 50k, casi limite)',!r.length,r.slice(0,4).join(' | '))}
  // R5-1 compressione a pezzi (Excel, sincronizzazione, backup protetto) = stessi byte della compressione di prima
  {const r=await p.evaluate(async()=>{const bad=[];let s=11;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};
    const eq=(a,z)=>a&&z&&a.length===z.length&&a.every((x,i)=>x===z[i]);
    for(const L of[0,1,100,65535,65536,65537,300000,(5<<20)+17]){const u=new Uint8Array(L);for(let i=0;i<L;i++)u[i]=rnd()<.5?65+(i%7):rnd()*256;
      if(!eq(await deflate(u),await deflateRef(u)))bad.push('deflate '+L);if(!eq(await gzip(u,'c'),await gzipRef(u,'c')))bad.push('gzip '+L);
      const z=await gzip(u,'c');if(!eq(await gzip(z,'d'),u))bad.push('gunzip '+L);if(!eq(await bkGz(z,false),u))bad.push('bkGz '+L)}
    for(const t of['😀'.repeat(300000),'a'+'😀'.repeat(200000)+'é','x'.repeat((1<<18)-1)+'😀'+'y'.repeat(1<<19)]){const a=await gzipText(t),z=await gzipRef(new TextEncoder().encode(t),'c');if(!eq(a,z))bad.push('gzipText '+t.length)}
    const txt=JSON.stringify(shared(state)).repeat(3)+'😀€';const k=sync?.key;const key=b64(crypto.getRandomValues(new Uint8Array(32)));
    if(await decrypt(await encrypt(txt,key),key)!==txt)bad.push('cifra/decifra');return bad});
   ok('R5-1 compressione a pezzi: stessi byte di prima (deflate, gzip, 0 B…5 MB), decompressione e cifratura identiche',!r.length,r.join(','))}
  // R5-2 Excel: testo→byte e CRC a pezzi = in un colpo (emoji sui tagli); ordine dei movimenti = localeCompare di prima
  {const r=await p.evaluate(async()=>{const bad=[];const enc=new TextEncoder();
    for(const t of['','abc','😀'.repeat(400000),'a'+'😀'.repeat(300000),'x'.repeat((1<<19)-1)+'😀'+'y'.repeat(1<<20),'é'.repeat(1<<21)+'😀']){const[u,c]=await encodeBig(t,enc,{at:Date.now()}),z=enc.encode(t);
      if(u.length!==z.length||u.some((x,i)=>x!==z[i])||c!==crc32(z))bad.push('encodeBig '+t.length)}
    return bad});
   ok('R5-2 Excel: testo → byte e CRC a pezzi identici a quelli in un colpo (anche con emoji sui tagli)',!r.length,r.join(','))}
  // R5-2 file Excel: le parti del file compresse con lo zip nuovo = zip di prima (Blob, tutte insieme), stessi byte
  {const r=await p.evaluate(async d=>{state=normalize(d);idxValid=false;render();let files=null;const z0=zip;zip=async f=>{files=f;return z0(f)};
    const bk=await xlBook(),bl=await buildXlsx(bk.sheets,bk.names);zip=z0;
    const ref=async files=>{const enc=new TextEncoder(),parts=[],central=[];let off=0;const raws=files.map(([,t])=>enc.encode(t)),comps=await Promise.all(raws.map(deflateRef));
      for(let fi=0;fi<files.length;fi++){const nm=enc.encode(files[fi][0]),raw=raws[fi],crc=crc32(raw),comp=comps[fi],data=comp||raw,method=comp?8:0;
        const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,method,true);h.setUint16(10,0,true);h.setUint16(12,0x21,true);
        h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,raw.length,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);parts.push(new Uint8Array(h.buffer),nm,data);
        const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,method,true);c.setUint16(12,0,true);c.setUint16(14,0x21,true);
        c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,raw.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);central.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+data.length}
      const size=central.reduce((s,p)=>s+p.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,off,true);
      return new Blob([...parts,...central,new Uint8Array(e.buffer)])};
    const h=async x=>[...new Uint8Array(await crypto.subtle.digest('SHA-1',await x.arrayBuffer()))].map(v=>v.toString(16).padStart(2,'0')).join('');
    const big=files.reduce((m,f)=>Math.max(m,f[1].length),0);return{a:await h(bl),z:await h(await ref(files)),n:files.length,big}},D11);
   ok(`R5-2 file Excel (${r.n} parti, la più lunga ${(r.big/1e6).toFixed(1)} M caratteri): stessi byte dello zip di prima`,r.a===r.z,r.a.slice(0,12)+' / '+r.z.slice(0,12))}
  // R5-3 pannello «+»: categorie dell'ora e «di solito spendi» = versioni di prima (11k e 50k, giorni e ore diverse, tutte le categorie)
  {const r=await p.evaluate(([d11,d50])=>{const bad=[];let n=0;const RD=Date;
    for(const d of[d11,d50]){state=normalize(d);idxValid=false;render();
      for(const iso of['2026-12-20T08:10:00','2026-12-20T13:00:00','2026-12-18T20:30:00','2026-11-02T10:00:00','2025-03-01T22:00:00']){
        const T=new RD(iso).getTime();window.Date=class extends RD{constructor(...a){super(...(a.length?a:[T]))}static now(){return T}};
        for(const day of['',iso.slice(0,10),'2026-12-01','2024-02-29','2023-07-15']){timeCats.k=null;timeCatsRef.k=null;const a=JSON.stringify(timeCats(day)),z=JSON.stringify(timeCatsRef(day));n++;if(a!==z)bad.push(iso+' '+day+' '+a+' ≠ '+z)}
        typRange.k0=null;typRangeRef.k0=null;for(const c of[...state.cats,'Assente']){n++;const a=JSON.stringify(typRange(c)),z=JSON.stringify(typRangeRef(c));if(a!==z)bad.push(iso+' '+c+' '+a+' ≠ '+z)}
        window.Date=RD}}
    return{bad,n}},[D11,D50]);
   ok(`R5-3 pannello «+»: categorie suggerite e «di solito spendi» identici a prima (${r.n} confronti)`,!r.bad.length,r.bad.slice(0,3).join(' | '))}
  // R5-4 backup JSON: testo a pezzi = JSON.stringify di prima
  {const r=await p.evaluate(async d=>{state=normalize(d);idxValid=false;const bad=[];const o={...structuredClone(state),schema:SCHEMA,appVersion:APP_VERSION};
    if(await jsonAsync(o)!==JSON.stringify(o))bad.push('stato 50k');
    for(const v of[{a:[1,undefined,()=>1],b:undefined,c:{toJSON:()=>'t'}},{expenses:Array(2000).fill(0).map((_,i)=>i%5?{i,x:'é"\\\n'}:undefined),'3':1,z:null},{},[1],{d:new Date(0),x:[new Date(1)]}])
      if(await jsonAsync(v)!==JSON.stringify(v))bad.push(JSON.stringify(v).slice(0,40));
    let txt=null;const d0=window.download;window.download=(n,c)=>{txt=c;return Promise.resolve()};await downloadJson();window.download=d0;
    if(typeof txt!=='string')bad.push('backup: niente testo');else{const back=JSON.parse(txt);delete back.schema;delete back.appVersion;if(back.expenses.length!==state.expenses.length||stable(shared(normalize(back)))!==stable(shared(normalize(state))))bad.push('backup scaricato ≠ dati '+back.expenses.length+'/'+state.expenses.length)}
    return bad},D50);
   ok('R5-4 backup JSON scritto a pezzi: testo identico a JSON.stringify, file = dati (50k)',!r.length,r.join(' | '))}
  // R5-1 sincronizzazione completa: stesso risultato dell'algoritmo di prima (unione, ricorrenti, cosa va nel cloud)
  {const s=await p.evaluate(async([d,fake])=>{state=normalize(d);idxValid=false;render();await (0,eval)('('+fake+')')();
     await syncNow();clearTimeout(syncSt.timer);const bad=[];
     // l'altro dispositivo: spese nuove, una cancellata, una modificata, un budget cambiato
     const other=fromShared(JSON.parse(await decrypt(readChunks(Object.fromEntries(Object.entries(__G.files).map(([k,v])=>[k,{content:v}])),'budget.enc'))));
     other.expenses.push({id:'oth1',date:'2026-12-19',amount:12.5,category:'Varie',note:'altro dispositivo',u:now()+5});
     const del=other.expenses[100].id;other.expenses.splice(100,1);other.tomb[del]=now()+5;other.expenses[200]={...other.expenses[200],amount:99.99,u:now()+6};
     other.budgets.Libri=77;other.stamps['budgets:Libri']=now()+7;
     const txt=stable(shared(other));const files={};writeChunks(files,null,'budget.enc',await encrypt(txt));for(const[k,v]of Object.entries(files))__G.files[k]=v.content;__G.etag++;
     // qui: una spesa nuova
     openAdd(undefined,true);$('aAmount').value='3,33';$('aNote').value='questo dispositivo';await addQuick();clearTimeout(syncSt.timer);
     // atteso con l'algoritmo di prima
     const exp=mergeStates(structuredClone(state),fromShared(JSON.parse(txt)));
     await syncNow();clearTimeout(syncSt.timer);
     const cloud=await decrypt(readChunks(Object.fromEntries(Object.entries(__G.files).map(([k,v])=>[k,{content:v}])),'budget.enc'));
     if(stable(shared(state))!==stable(shared(exp)))bad.push('stato dopo la sincronizzazione ≠ unione di prima');
     if(cloud!==stable(shared(state)))bad.push('cloud ≠ dati di qui');
     if(!state.expenses.some(e=>e.id==='oth1')||state.expenses.some(e=>e.id===del)||state.budgets.Libri!==77||!state.expenses.some(e=>e.note==='questo dispositivo'))bad.push('modifiche perse');
     // terzo giro senza cambi: niente invio
     const n0=__G.log.filter(x=>x.startsWith('PATCH /gists/g1')).length;sync.dirty=true;await syncNow();clearTimeout(syncSt.timer);
     if(__G.log.filter(x=>x.startsWith('PATCH /gists/g1')).length!==n0)bad.push('invio inutile senza cambi');
     return{bad,err:syncSt.error}},[D11,FAKE_GH.toString()]);
   ok('R5-1 sincronizzazione: unione e cloud identici all\'algoritmo di prima (spesa di qui + nuova, cancellata, modificata e budget dall\'altro), nessun invio inutile',!s.bad.length&&!s.err,s.bad.join(' | ')+s.err)}

  }
  // ---------- 2. telefono lento: niente blocchi lunghi ----------
  // R5-1 sincronizzazione con 55.000 spese: il blocco più lungo deve essere molto più corto del calcolo di prima (tutto in un colpo), rifatto qui
  {await p.evaluate(async([d,fake])=>{autoSync=()=>{};   // il controllo automatico ogni 20 s non deve partire in mezzo alla misura
     state=normalize(d);idxValid=false;render();await (0,eval)('('+fake+')')();await syncNow();clearTimeout(syncSt.timer)},[D50,FAKE_GH.toString()]);
   await p.waitForTimeout(300);await thr(p,4);
   const r=await p.evaluate(async()=>{const out=[];
     for(let k=0;k<3;k++){
       // riferimento: i passi sincroni di prima (testo del cloud → dati, testo prima, unione, testo dopo, testo del cloud)
       const plain=await decrypt(readChunks(Object.fromEntries(Object.entries(__G.files).map(([k,v])=>[k,{content:v}])),'budget.enc'));
       let a=performance.now();{const remote=fromShared(JSON.parse(plain));const b0=stable(shared(state));const m=mergeStates(state,remote);stable(shared(m));stable(shared(remote))}const ref=performance.now()-a;
       openAdd(undefined,true);$('aAmount').value='1,2'+k;$('aNote').value='r5 sync';await addQuick();clearTimeout(syncSt.timer);await flushSave();
       while(syncSt.busy)await new Promise(r=>setTimeout(r,50));await new Promise(r=>setTimeout(r,200));__lt.length=0;a=performance.now();sync.dirty=true;await syncNow();clearTimeout(syncSt.timer);const tot=performance.now()-a;await new Promise(r=>setTimeout(r,120));
       out.push({ref:Math.round(ref),tot:Math.round(tot),worst:Math.round(Math.max(0,...__lt.filter(x=>x[0]>=a).map(x=>x[1])))})}
     return out});
   await thr(p,1);const w=r.map(x=>x.worst).sort((a,b)=>a-b)[1],rf=r.map(x=>x.ref).sort((a,b)=>a-b)[1];
   ok(`R5-1 sincronizzazione (55.000 spese, CPU ×4): blocco più lungo ${w} ms contro ${rf} ms del calcolo di prima tutto insieme (deve essere < 55%)`,w<rf*0.55,JSON.stringify(r))}
  // R5-5 anche la copia «Ripristina i dati di prima» (tutto l'archivio) non si rilegge a ogni sincronizzazione
  {const r=await p.evaluate(async()=>{await keepPreReplace();let n=0;const g0=idb.kv.get;idb.kv.get=k=>{if(k==='preReplace')n++;return g0(k)};
     for(let i=0;i<3;i++){sync.dirty=true;await syncNow();clearTimeout(syncSt.timer)}idb.kv.get=g0;await idb.kv.put('preReplace',null);return{n,err:syncSt.error}});
   ok(`R5-5 sincronizzazione: la copia di 7 giorni non si rilegge se non serve (letture in 3 giri: ${r.n})`,r.n===0&&!r.err,r.err)}
  // R5-2 Excel con 55.000 spese sul telefono lento: nessun blocco oltre l'8% del tempo totale (prima: compressione di 2.600 parti tutte insieme)
  {await thr(p,4);const r=await p.evaluate(async()=>{let got=null;const d0=window.download;window.download=(n,bl)=>{got=bl;return Promise.resolve()};__lt.length=0;const a=performance.now();
     await exportExcel();const t=performance.now()-a;window.download=d0;await new Promise(r=>setTimeout(r,150));return{t:Math.round(t),worst:Math.round(Math.max(0,...__lt.filter(x=>x[0]>=a).map(x=>x[1]))),kb:got?got.size>>10:0}});
   await thr(p,1);ok(`R5-2 Excel (55.000 spese, CPU ×4): ${(r.t/1000).toFixed(1)} s, blocco più lungo ${r.worst} ms (sotto l'8% del tempo)`,r.kb>1000&&r.worst<r.t*0.08,JSON.stringify(r))}
  // R5-3 pannello «+» e ordine della ricerca: tempi relativi alle versioni di prima nella stessa pagina (55.000 spese)
  {await thr(p,4);const r=await p.evaluate(()=>{const tm=f=>{const L=[];for(let i=0;i<9;i++){const a=performance.now();f();L.push(performance.now()-a)}L.sort((a,b)=>a-b);return L[2]};
     const cs=state.cats.slice(0,12);
     const n=tm(()=>{timeCats.k=null;typRange.k0=null;timeCats('');for(const c of cs)typRange(c)}),o=tm(()=>{timeCatsRef.k=null;typRangeRef.k0=null;timeCatsRef('');for(const c of cs)typRangeRef(c)});
     return{n:+n.toFixed(1),o:+o.toFixed(1)}});await thr(p,1);
   ok(`R5-3 pannello «+» (55.000 spese): suggerimenti in ${r.n} ms contro ${r.o} ms di prima (deve essere < 60%)`,r.n<r.o*0.6)}

  // ---------- 3. uso prolungato: niente perdite ----------
  {const q=await open(b);await load(q,D11);
   const heap=async()=>{await q.cdp.send('HeapProfiler.enable');await q.cdp.send('HeapProfiler.collectGarbage');await q.waitForTimeout(150);await q.cdp.send('HeapProfiler.collectGarbage');return (await q.cdp.send('Runtime.getHeapUsage')).usedSize/1048576};
   const cnt=async()=>{const d=await q.cdp.send('Memory.getDOMCounters');return{...await q.evaluate(()=>({...__cnt})),nodi:d.nodes,asc:d.jsEventListeners}};
   const cycle=n=>q.evaluate(async n=>{for(let i=0;i<n;i++){for(const t of['mov','graf','budget','anno','dom','cal','dati','dash'])show(t);openAdd(undefined,true);$('aAmount').value='3,21';$('aNote').value='mem r5';await addQuick();
     const e=state.expenses[state.expenses.length-1];openEdit(e.id);document.querySelectorAll('dialog[open]').forEach(d=>d.close());removeItem(e.id,true);openMP($('mpHome'));$('mpDlg').close();goMonth(-1);goMonth(1);
     $('search').value='pi';renderMoves();$('search').value='';renderMoves();openLock('unlock');closeLock();await new Promise(r=>setTimeout(r,20))}await flushSave()},n);
   await cycle(6);const h0=await heap(),c0=await cnt();await cycle(40);const h1=await heap(),c1=await cnt();
   const same=['iv','bc','mo','ro','io','asc'].every(k=>c1[k]<=c0[k])&&c1.nodi<=c0.nodi+200;
   ok(`uso prolungato (40 giri di tutte le schede, aggiunte, modifiche, blocco): memoria ${h0.toFixed(1)} → ${h1.toFixed(1)} MB, ascoltatori/timer/canali/osservatori invariati`,same&&h1-h0<4,JSON.stringify([c0,c1]));
   ok('nessun errore di pagina (uso prolungato)',!q.errs.length,q.errs.join(' | '))}

  // ---------- facoltativo: stessi testi in tutte le schede di un'altra copia ----------
  if(process.env.R5_OLD&&fs.existsSync(process.env.R5_OLD)){const snap=async f=>{const c=await b.newContext({...devices['Pixel 7'],serviceWorkers:'block'});await c.addInitScript(INIT);const q=await c.newPage();await q.clock.setFixedTime(new Date('2026-12-20T12:00:00'));q.on('dialog',d=>d.accept());
     await q.goto('file://'+f);await q.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
     const R=await q.evaluate(d=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());state=normalize(d);idxValid=false;render();const R={};const tx=()=>document.querySelector('main').innerText.replace(/\s+/g,' ');
       for(const mm of['2026-12-15','2026-06-10','2024-02-29','2008-01-05']){setSel(mm);for(const t of['dash','mov','cal','graf','dom','anno','budget','dati']){show(t);R[mm+' '+t]=tx()}}
       show('mov');for(const s of['pizza','coop','12,5']){$('search').value=s;renderMoves();R['cerca '+s]=$('moves').innerText.slice(0,20000)+$('movSummary').textContent}return R},D50);await c.close();return R};
    const A=await snap(APP),Z=await snap(process.env.R5_OLD),diff=Object.keys(A).filter(k=>A[k]!==Z[k]);
    ok(`stessi testi e numeri della copia ${process.env.R5_OLD} in ${Object.keys(A).length} schermate (55.000 spese)`,!diff.length,diff.slice(0,5).join(', '))}
  else console.log('(confronto dei testi con un\'altra copia saltato: R5_OLD=/percorso/index.html per farlo)');

  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
  console.log(bad?`FALLITI: ${bad}`:'TUTTO OK');await b.close();process.exit(bad?1:0)})().catch(e=>{console.error(e);process.exit(1)});
