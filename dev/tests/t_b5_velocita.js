// Velocità (esperto B5): le versioni veloci danno ESATTAMENTE i risultati di prima, e il telefono non si blocca.
// Solo dati inventati (gen.js, ~11.000 spese, e un archivio di ~33.000 fatto con tre archivi gen.js). Esce con codice 1 se qualcosa non va.
// Le soglie di tempo sono RELATIVE (rapporti nella stessa pagina) o molto larghe: niente falsi allarmi su computer lenti o carichi.
const {chromium,openApp,devices,APP}=require('./lib'),{gen}=require('./gen'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const big=()=>{const d=gen();for(const s of[7,99]){const x=gen(s);for(const e of x.expenses)if(!e.rec)d.expenses.push({...e,id:'k'+s+e.id})}return d};
// copie delle versioni di prima (2026.12.71), usate come riferimento
const ODD_REF="function oddSpendsRef(Y,M){\n  const today=todayStr(),from=isoDate(new Date(Y,M-1,new Date().getDate()-10)),key=`${hrGen}|${today}`;\n  if(oddSpendsRef.memo?.key===key)return oddSpendsRef.memo.v;\n  // prima le spese recenti, poi lo storico solo per i loro nomi e categorie (niente giro completo su tutto)\n  const recent=[];for(let k=0;k<=1;k++){const dd=new Date(Y,M-1-k,1);for(const e of expMonth(dd.getFullYear(),dd.getMonth()+1))if(e.date>=from&&e.date<=today&&e.amount>0)recent.push(e)}\n  const out=[];if(!recent.length){oddSpendsRef.memo={key,v:out};return out}\n  const notes=new Set(recent.map(oddNrm).filter(n=>n.length>=3)),cats=new Set(recent.filter(e=>!e.rec&&!isFixedExp(e)).map(e=>e.category));\n  const byNote=new Map(),byCat=new Map();\n  for(let k=0;k<=12;k++){const dd=new Date(Y,M-1-k,1);for(const e of expMonth(dd.getFullYear(),dd.getMonth()+1)){\n    if(e.date>today||e.amount<=0)continue;\n    if(e.note){const n=oddNrm(e);if(notes.has(n))(byNote.get(n)||byNote.set(n,[]).get(n)).push(e)}\n    if(cats.has(e.category)&&!e.rec)(byCat.get(e.category)||byCat.set(e.category,[]).get(e.category)).push(e)}}\n  const seen=new Set();\n  for(const e of recent.sort((a,b)=>b.amount-a.amount)){\n    const n=oddNrm(e),prevN=n.length>=3?(byNote.get(n)||[]).filter(x=>x!==e&&x.date<e.date).sort((a,b)=>a.date<b.date?-1:1).slice(-6):[];\n    if(prevN.length>=3){const v=prevN.map(x=>x.amount),md=median(v),spread=median(v.map(x=>Math.abs(x-md)))/md;\n      // solo importi di solito stabili (bollette, abbonamenti, rate): per negozi come Amazon le cifre variano sempre\n      // stagionale: un anno fa, nello stesso periodo, era gi\u00e0 cos\u00ec alta (riscaldamento, condizionatore) \u2192 niente avviso\n      const ly=(byNote.get(n)||[]).some(x=>x!==e&&x.amount>=e.amount*.75&&Math.abs(+e.date.slice(0,4)*12+ +e.date.slice(5,7)-(+x.date.slice(0,4)*12+ +x.date.slice(5,7))-12)<=1);\n      if(spread<=.15&&e.amount>=md*1.5&&e.amount-md>=25&&!ly&&!seen.has(n)){seen.add(n);out.push({e,kind:'note',usual:round2(md),n:prevN.length});continue}}\n    const prevC=(byCat.get(e.category)||[]).filter(x=>x!==e&&x.date<e.date);\n    if(!e.rec&&!isFixedExp(e)&&prevC.length>=8){const md=median(prevC.map(x=>x.amount)),mx=Math.max(...prevC.map(x=>x.amount));\n      if(e.amount>mx&&e.amount>=md*3&&e.amount>=100&&!seen.has('c:'+e.category)){seen.add('c:'+e.category);out.push({e,kind:'cat',usual:round2(md),max:round2(mx)})}}\n  }\n  oddSpendsRef.memo={key,v:out};return out;\n}\n";
const ZIP_REF="async function zipRef(files){\n  const enc=new TextEncoder(), parts=[], central=[];let off=0;\n  // compressione di tutte le parti insieme (il browser lavora in parallelo): molto pi\u00f9 veloce che una alla volta\n  const raws=files.map(([,text])=>enc.encode(text)), comps=await Promise.all(raws.map(deflate));\n  for(let fi=0;fi<files.length;fi++){\n    const name=files[fi][0], nm=enc.encode(name), raw=raws[fi], crc=crcRef(raw), comp=comps[fi], data=comp||raw, method=comp?8:0;\n    const h=new DataView(new ArrayBuffer(30));\n    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,method,true);h.setUint16(10,0,true);h.setUint16(12,0x21,true);\n    h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,raw.length,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);\n    parts.push(new Uint8Array(h.buffer),nm,data);\n    const c=new DataView(new ArrayBuffer(46));\n    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,method,true);c.setUint16(12,0,true);c.setUint16(14,0x21,true);\n    c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,raw.length,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);\n    central.push(new Uint8Array(c.buffer),nm);\n    off+=30+nm.length+data.length;\n  }\n  const size=central.reduce((s,p)=>s+p.length,0), e=new DataView(new ArrayBuffer(22));\n  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,size,true);e.setUint32(16,off,true);\n  return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});\n}\n";
const CRC_REF='u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}';
const ESC_REF="s=>String(s??'').replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\uFFFE\\uFFFF]/g,'').replace(/[&<>\"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]))";
const ESCT_REF="s=>String(s??'').replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F\\uFFFE\\uFFFF]/g,'').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))";
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
  const p=await openApp(b);
  await p.evaluate(r=>{(0,eval)(r.odd+';window.oddSpendsRef=oddSpendsRef');(0,eval)(r.zip+';window.zipRef=zipRef');window.crcRef=(0,eval)('('+r.crc+')');window.escRef=(0,eval)('('+r.esc+')');window.escTRef=(0,eval)('('+r.escT+')')},
    {odd:ODD_REF,zip:ZIP_REF,crc:CRC_REF,esc:ESC_REF,escT:ESCT_REF});

  // B5-1a. CRC a 8 byte = CRC di prima (lunghezze 0..70, 3.000 buffer casuali, 1 MB) e valore noto di «123456789»
  const r1=await p.evaluate(()=>{let s=5;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};const bad=[];
    const chk=(u,n)=>{if(crc32(u)!==crcRef(u))bad.push(n)};
    for(let L=0;L<=70;L++){const u=new Uint8Array(L);for(let i=0;i<L;i++)u[i]=rnd()*256;chk(u,'L'+L)}
    for(let k=0;k<3000;k++){const L=Math.floor(rnd()*600),u=new Uint8Array(L);for(let i=0;i<L;i++)u[i]=rnd()<.2?255:rnd()*256;chk(u,'r'+k)}
    const M=new Uint8Array(1<<20);for(let i=0;i<M.length;i++)M[i]=(i*7919)>>>3;chk(M,'1MB');chk(new Uint8Array(1<<16).fill(255),'ff');
    if(crc32(new TextEncoder().encode('123456789'))!==0xCBF43926)bad.push('noto');return bad});
  ok('B5-1 CRC veloce = CRC di prima (3.000 buffer casuali, 1 MB, valore noto)',!r1.length,r1.slice(0,5).join(','));

  // B5-1b. testo per l'XML: via veloce = sostituzioni di prima (caratteri speciali, controllo, emoji, vuoti, numeri, null)
  const r2=await p.evaluate(()=>{const bad=[];const L=['','a','&','<b>','"x"',"l'a",'\u0001x','\u000B','\uFFFE','\uFFFF','\u2028','€ 1.234,50','😀 caffè','a&b<c>d"e','\t\n\r',' ',null,undefined,0,-0,12.5,NaN,true,false,{},[1,2],'x'.repeat(5000)+'&'];
    let s=9;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};const pool='ab &<>"\'\u0000\u0007\u000B\u000C\u001F\uFFFE\uFFFF€😀\n\t';
    for(let i=0;i<4000;i++){let t='';for(let k=Math.floor(rnd()*12);k--;)t+=pool[Math.floor(rnd()*pool.length)];L.push(t)}
    for(const v of L){if(XL.esc(v)!==escRef(v))bad.push('esc:'+JSON.stringify(v));if(XL.escT(v)!==escTRef(v))bad.push('escT:'+JSON.stringify(v))}return bad});
  ok('B5-1 testo XML (esc, escT) = versione di prima (4.000 testi casuali e casi limite)',!r2.length,r2.slice(0,4).join(' | '));

  // B5-1c. file Excel: stessi byte con e senza le pause; lo zip nuovo = zip di prima sugli stessi fogli
  const r3=await p.evaluate(async d=>{state=normalize(d);idxValid=false;show('dash');render();
    const hex=async bl=>{const h=await crypto.subtle.digest('SHA-1',await bl.arrayBuffer());return[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')};
    const dn=Date.now,b0=dn();let calls=0;
    const book=await xlBook();
    Date.now=()=>b0;const a=await hex(await buildXlsx(book.sheets,book.names));                           // orologio fermo: nessuna pausa
    Date.now=()=>{calls++;return b0+calls*30};const bb=await hex(await buildXlsx(book.sheets,book.names));    // una pausa ogni due controlli
    Date.now=dn;
    // zip: stesse parti (fogli veri del file) con la funzione di prima
    const files=[['a.xml','<x>'+'é&'.repeat(70000)+'</x>'],['b/c.xml',''],['d.xml','x'.repeat(9)],['e.xml',JSON.stringify(shared(state)).slice(0,400000)]];
    const z1=await hex(await zip(files)),z0=await hex(await zipRef(files));
    return{a,bb,calls,z1,z0}},gen());
  ok('B5-1 Excel: stessi byte con le pause e senza ('+r3.calls+' controlli del tempo)',r3.a===r3.bb&&r3.calls>20,r3.a.slice(0,10)+' / '+r3.bb.slice(0,10));
  ok('B5-1 zip nuovo = zip di prima (stessi byte)',r3.z1===r3.z0,r3.z1.slice(0,10)+' / '+r3.z0.slice(0,10));
  // copia di riferimento accanto: stesso file Excel byte per byte, a orologio fisso.
  // G72: il riferimento è la copia con le sole modifiche Excel di B4 (righe a zero grigie: cambiano il file di proposito);
  // XL_REF=percorso/index.html per un'altra copia. Se la cartella non c'è, il confronto si salta.
  {const OLD=process.env.XL_REF||path.resolve(__dirname,'../../../b4/index.html');
    if(fs.existsSync(OLD)&&path.resolve(OLD)!==path.resolve(APP)){const out=[];
      for(const f of[APP,OLD]){const c=await b.newContext(devices['Pixel 7']);const q=await c.newPage();await q.clock.setFixedTime(new Date('2026-12-20T12:00:00'));q.on('dialog',d=>d.accept());
        await q.goto('file://'+f);await q.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
        out.push(await q.evaluate(async d=>{state=normalize(d);idxValid=false;render();const bk=await xlBook();const bl=await buildXlsx(bk.sheets,bk.names);
          const h=await crypto.subtle.digest('SHA-1',await bl.arrayBuffer());return[...new Uint8Array(h)].map(x=>x.toString(16).padStart(2,'0')).join('')},gen()));await c.close()}
      ok('B5-1 file Excel identico a quello della copia di prima (stessi dati, stesso giorno)',out[0]===out[1],out.join(' / '))}
    else console.log('(copia vecchia non trovata: confronto byte per byte con la copia di prima saltato)')}

  // B5-2. «Spese fuori dal solito» (consigli della Home): versione con i controlli veloci prima = versione di prima
  const r4=await p.evaluate(async([d1,d2])=>{const bad=[];let checks=0,found=0;
    const cmp=(tag)=>{const t=todayStr(),Y=+t.slice(0,4),M=+t.slice(5,7);
      for(const[yy,mm]of[[Y,M],[Y,M-1],[Y-1,M]]){const YY=mm<1?yy-1:yy,MM=mm<1?12:mm;oddSpends.memo=null;oddSpendsRef.memo=null;
        const a=oddSpends(YY,MM),r=oddSpendsRef(YY,MM),ja=JSON.stringify(a.map(x=>({...x,e:x.e.id}))),jr=JSON.stringify(r.map(x=>({...x,e:x.e.id})));checks++;found+=r.length;
        if(ja!==jr)bad.push(tag+' '+YY+'-'+MM+': '+ja.slice(0,120)+' ≠ '+jr.slice(0,120))}};
    let s=21;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};
    for(const[nm,d]of[['11k',d1],['33k',d2]]){state=normalize(d);idxValid=false;render();cmp(nm);
      // spese grandi e strane negli ultimi giorni: bollette rincarate, categorie da record, importi uguali, sotto e sopra le soglie (25 €, 100 €)
      for(let k=0;k<25;k++){const E=state.expenses;const src=E[Math.floor(rnd()*E.length)];const day=String(10+Math.floor(rnd()*10)).padStart(2,'0');
        const amt=[24.99,25,25.01,99.99,100,100.01,180,400,950,2500][Math.floor(rnd()*10)]*(rnd()<.3?1:1+Math.floor(rnd()*3));
        E.push({id:'b5x'+nm+k,date:'2026-12-'+day,amount:amt,category:rnd()<.5?src.category:'Luce',note:rnd()<.5?src.note:(rnd()<.5?'Bolletta luce':''),u:now()});
        if(k%5===4){idxValid=false;buildIndex();hrGen++;fixedMemo=null;cmp(nm+'+'+k)}}}
    return{bad,checks,found}},[gen(),big()]);
  ok(`B5-2 spese fuori dal solito = versione di prima (${r4.checks} confronti, ${r4.found} avvisi trovati)`,!r4.bad.length&&r4.found>5,r4.bad.slice(0,2).join(' || '));

  // tempi relativi nella stessa pagina (archivio da ~33.000 spese): la versione nuova deve essere chiaramente più veloce
  const r5=await p.evaluate(()=>{const t=todayStr(),Y=+t.slice(0,4),M=+t.slice(5,7);const tm=f=>{const L=[];for(let i=0;i<7;i++){oddSpends.memo=null;oddSpendsRef.memo=null;fixedCats();const a=performance.now();f();L.push(performance.now()-a)}L.sort((a,b)=>a-b);return L[3]};
    const n=tm(()=>oddSpends(Y,M)),r=tm(()=>oddSpendsRef(Y,M));
    const u=new Uint8Array(8<<20);for(let i=0;i<u.length;i++)u[i]=i*31;const tc=f=>{const L=[];for(let i=0;i<5;i++){const a=performance.now();f(u);L.push(performance.now()-a)}L.sort((a,b)=>a-b);return L[2]};
    return{n,r,cn:tc(crc32),cr:tc(crcRef)}});
  ok(`B5-2 tempo: ${r5.n.toFixed(1)} ms contro ${r5.r.toFixed(1)} ms di prima (33.000 spese) · B5-1 CRC 8 MB: ${r5.cn.toFixed(1)} contro ${r5.cr.toFixed(1)} ms`,r5.n<r5.r*0.8&&r5.cn<r5.cr*0.8);

  // B5-1d. esportazione Excel sul telefono lento (processore ×4): nessun blocco lungo (prima: un unico blocco di quasi metà del tempo)
  {const c=await b.newContext(devices['Pixel 7']);const q=await c.newPage();q.on('dialog',d=>d.accept());
    await q.addInitScript(()=>{window.__lt=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())__lt.push(e.duration)}).observe({type:'longtask'})}catch{}});
    await q.goto('file://'+APP);await q.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    await q.evaluate(async d=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());state=normalize(d);idxValid=false;render()},gen());await q.waitForTimeout(800);
    const cdp=await c.newCDPSession(q);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
    const r=await q.evaluate(async()=>{__lt.length=0;let got=null;const dl=window.download;window.download=(n,bl)=>{got=bl};const a=performance.now();await exportExcel();const t=performance.now()-a;window.download=dl;
      await new Promise(r=>setTimeout(r,200));return{t,worst:Math.max(0,...__lt),size:got?got.size:0}});
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
    ok(`B5-1 Excel sul telefono lento: ${(r.t/1000).toFixed(1)} s, blocco più lungo ${r.worst.toFixed(0)} ms (deve restare sotto il 35% del tempo)`,r.size>100000&&r.worst<r.t*0.35);await c.close()}

  // dati al sicuro: spesa aggiunta e pagina chiusa SUBITO dopo (prima del salvataggio ritardato) → alla riapertura c'è
  {const c=await b.newContext(devices['Pixel 7']);let q=await c.newPage();q.on('dialog',d=>d.accept());
    await q.goto('file://'+APP);await q.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    await q.evaluate(async()=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());local.tourDone=1;writeJSON(LOCAL_KEY,local);openAdd(undefined,true);$('aAmount').value='7,77';$('aNote').value='chiusura b5';await addQuick()});
    const pend=await q.evaluate(()=>savePending);await q.close({runBeforeUnload:true});
    q=await c.newPage();q.on('dialog',d=>d.accept());await q.goto('file://'+APP);await q.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    const has=await q.evaluate(()=>state.expenses.some(e=>e.note==='chiusura b5'&&e.amount===7.77));
    ok('dati: spesa aggiunta e app chiusa subito dopo → alla riapertura c\'è'+(pend?' (salvataggio ancora in attesa alla chiusura)':''),has);await c.close()}

  // soglie larghissime sui gesti più comuni (PC, archivio da ~11.000 spese): solo per accorgersi di un rallentamento enorme
  {const r=await p.evaluate(async d=>{state=normalize(d);idxValid=false;show('dash');render();const T={};const tm=(n,f)=>{const L=[];for(let i=0;i<5;i++){const a=performance.now();f();L.push(performance.now()-a)}L.sort((a,b)=>a-b);T[n]=L[2]};
      for(const t of['mov','graf','budget','anno','dati','dash'])tm('scheda '+t,()=>{show(t==='dash'?'mov':'dash');show(t)});
      tm('mese',()=>goMonth(-1));tm('ricerca',()=>{$('search').value='coop';renderMoves();$('search').value='';renderMoves()});return T},gen());
    const worst=Object.entries(r).sort((a,b)=>b[1]-a[1])[0];ok(`gesti comuni entro 1,5 s (il più lento: ${worst[0]} ${worst[1].toFixed(0)} ms)`,worst[1]<1500)}

  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
  console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');await b.close();process.exit(fail?1:0)})();
