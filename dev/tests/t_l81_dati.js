// 2026.12.81 · spese annuali tra più dispositivi: unione per voce, eliminazioni, dispositivi non aggiornati, conversione; foto: ottimizzazione interrotta e «Libera spazio». Solo dati INVENTATI.
// Uso: node dev/tests/t_l81_dati.js   (APP=percorso/index.html per un'altra copia · OLD=index.html di una versione vecchia vera, invece di quella simulata)
const path=require('path');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g)+' atteso '+JSON.stringify(w)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t)),T0=+new Date('2026-12-20T10:00:00+01:00');
(async()=>{
  const b=await chromium.launch(),errs=[];
  // finto GitHub: un solo Gist in memoria, uguale per tutti i dispositivi
  const G={files:{'salt.txt':{content:'c2FsdA=='}},v:0,patch:0,pdf:{},hold:null,off:false};
  const dev=async old=>{
    const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'}),p=await c.newPage();
    await c.route('https://api.github.com/**',async r=>{const q=r.request(),pdf=/\/gists\/P/.test(q.url());
      if(G.off)return r.abort();
      if(q.method()==='PATCH'){if(pdf){for(const[k,f]of Object.entries(q.postDataJSON().files))f?G.pdf[k]=f:delete G.pdf[k]}else{G.patch++;G.v++;for(const[k,f]of Object.entries(q.postDataJSON().files))f?G.files[k]=f:delete G.files[k]}return r.fulfill({json:{}})}
      if(pdf&&p.hold){const h=p.hold;p.hold=null;await h()}
      return r.fulfill({json:{files:pdf?G.pdf:G.files},headers:{ETag:'"'+G.v+'"','Access-Control-Expose-Headers':'ETag'}})});
    p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date(T0));
    await p.goto('file://'+(old&&process.env.OLD||APP));await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await W(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
    // dispositivo non aggiornato (80): elenco con un timbro solo e unione «vince l'elenco più recente»
    if(old&&!process.env.OLD)await p.evaluate(()=>{window.mergeAnnual=(a,b,prefs)=>prefs;window.annSet=L=>{state.prefs.annual=L;stamp('prefs','annual')};window.annMigrate=()=>false});
    p.at=m=>p.clock.setFixedTime(new Date(T0+m*60000));
    p.set=(L,t)=>p.evaluate(([L,t])=>{Object.assign(state,{expenses:[{id:'e1',date:'2026-11-10',amount:600,category:'Auto',note:'Assicurazione',u:1}],incomes:[],recurring:[],loans:[],cats:['Auto','Casa'],tomb:{},stamps:t?{'prefs:annual':t}:{}});state.prefs=L.length?{annual:L}:{};idxValid=false;save()},[L,t]);
    p.add=(n,amt)=>p.evaluate(([n,amt])=>{const L=[...annList(),{id:n,name:n,amount:amt,month:6,cat:'Casa',from:'2026-12',start:'2027-06'}];typeof annSet==='function'?annSet(L):(state.prefs.annual=L,stamp('prefs','annual'));save()},[n,amt]);
    p.edit=(n,amt)=>p.evaluate(([n,amt])=>{const L=annList().map(a=>a.id===n?{...a,amount:amt}:a);typeof annSet==='function'?annSet(L):(state.prefs.annual=L,stamp('prefs','annual'));save()},[n,amt]);
    p.del=async n=>{if(!(await p.L()).includes(n))return;const q=p.evaluate(n=>delAnnual(n),n);await W(200);await p.click('#pickBtns button:has-text("Elimina")');await q};
    p.sync=()=>p.evaluate(async()=>{if(!sync)sync={token:'finto',login:'prova',gistId:'M',pdfGistId:'P',key:btoa('0123456789abcdef0123456789abcdef'),uploaded:[],pdfCheckedAt:Date.now(),pdfDirty:false,lastSyncAt:0,dirty:true};
      while(syncSt.busy)await new Promise(r=>setTimeout(r,30));await syncNow();while(syncSt.busy)await new Promise(r=>setTimeout(r,30));clearTimeout(syncSt.timer);clearTimeout(syncSt.retry);return syncSt.error});
    p.L=()=>p.evaluate(()=>annList().map(a=>a.id+':'+a.amount).sort().join(' '));
    return p};
  const reset=()=>{for(const k of Object.keys(G.files))if(k!=='salt.txt')delete G.files[k];G.v++};
  const A=await dev(),B=await dev(),O=await dev(true),X={id:'x',name:'Assicurazione',amount:600,month:11,cat:'Auto',from:'2026-12',start:'2027-11'};
  const start=async(...P)=>{reset();for(const p of P){await p.at(0);await p.set([X],T0-9e6);const e=await p.sync();if(e)eq('sincronizzazione',e,'')}};
  const round=async(...P)=>{for(const p of P)await p.sync()};

  await start(A,B);await A.at(5);await A.add('bollo',240);await B.at(9);await B.add('tari',300);
  await round(A,B,A);eq('due dispositivi offline aggiungono: restano tutte (A)',await A.L(),'bollo:240 tari:300 x:600');eq('uguale su B',await B.L(),'bollo:240 tari:300 x:600');
  let n=G.patch;await round(A,B,A,B);eq('poi nessun invio in più al cloud',G.patch-n,0);
  await A.at(20);await A.del('tari');await B.at(25);await B.edit('x',650);await round(B,A,B);
  eq('eliminata su A, altra modificata dopo su B: non risorge',[await A.L(),await B.L()],['bollo:240 x:650','bollo:240 x:650']);
  // eliminata su A ma modificata DOPO su B: resta la modifica più recente
  await A.at(30);await A.del('bollo');await B.at(35);await B.edit('bollo',250);await round(A,B,A);eq('eliminata e poi modificata altrove: vince la più recente',[await A.L(),await B.L()],['bollo:250 x:650','bollo:250 x:650']);
  await A.at(40);await A.edit('x',700);await B.at(45);await B.edit('bollo',260);await round(A,B,A);eq('due voci diverse modificate: valgono tutte e due',[await A.L(),await B.L()],['bollo:260 x:700','bollo:260 x:700']);

  // con un dispositivo ancora alla versione 80
  await start(A,O);await O.at(5);await O.edit('x',610);await A.at(9);await A.add('bollo',240);await round(O,A,O,A);
  eq('80 + 81: i due arrivano allo stesso elenco',await A.L(),await O.L());n=G.patch;await round(O,A,O,A);eq('80 + 81: niente invii all’infinito',G.patch-n,0);
  await O.at(15);await O.del('bollo');await round(O,A,O);eq('eliminata sulla 80: sparisce anche sulla 81',[await A.L(),await O.L()].map(x=>x.includes('bollo')),[false,false]);
  await A.at(20);await A.add('canone',90);await round(A,O);await O.at(25);await O.edit('canone',95);await A.at(30);await A.add('gomme',200);await round(O,A,O);
  eq('modifica sulla 80 (già vista) + aggiunta sulla 81',[await A.L().then(x=>/gomme:200/.test(x)),await A.L()===await O.L()],[true,true]);

  // conversione «annuali»: un dispositivo rimasto chiuso non deve vincere su una modifica vera fatta altrove
  const V={...X,lastId:'e1'};reset();await A.at(0);await A.set([V],T0-9e6);await B.at(0);await B.set([{...V,paid:'2026-11-10',len:12}],T0-9e6);await B.edit('x',720);await B.add('tari',300);await B.sync();
  await A.at(60);await A.evaluate(()=>flushSave());await A.reload();await A.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  eq('conversione all’avvio',await A.evaluate(()=>[annList()[0].paid,annList()[0].len]),['2026-11-10',12]);
  await round(A,B);eq('conversione dopo una modifica altrove: vince la modifica',[await A.L(),await B.L()],['tari:300 x:720','tari:300 x:720']);
  // elenco non convertito che arriva da un backup o dalla sincronizzazione
  eq('backup vecchio convertito subito',await A.evaluate(V=>{const d=JSON.parse(JSON.stringify(state));d.prefs.annual=[V];d.stamps={};replaceAll(d);return annList().map(a=>[a.paid,a.len])},V),[['2026-11-10',12]]);
  reset();await O.at(70);await O.set([V],T0+70*60000);await O.sync();await A.set([],0);await A.at(71);await A.sync();eq('arrivato dalla sincronizzazione: convertito',await A.evaluate(()=>annList().map(a=>[a.paid,a.len])),[['2026-11-10',12]]);
  // la 79 cambia la scadenza e lascia «paid» e «len» vecchi: 16 mesi, non 12
  eq('scadenza cambiata dalla 79: mesi rifatti',await A.evaluate(V=>{state.prefs.annual=([{...V,paid:'2026-11-10',len:12,start:'2028-03'}]);annMigrate();const a=annList()[0];return[a.paid,a.len]},V),['2026-11-10',16]);
  // ripristino di un backup su A: vale anche su B, comprese quelle aggiunte dopo il backup
  reset();for(const p of[A,B]){await p.at(80);await p.set([X],T0);}await A.sync();const bk=await A.evaluate(()=>JSON.parse(JSON.stringify(state)));
  await A.at(85);await A.add('bollo',240);await round(A,B);await A.at(90);await A.evaluate(d=>{replaceAll(d);persist()},bk);await round(A,B,A);eq('ripristino di un backup: uguale ovunque',[await A.L(),await B.L()],['x:600','x:600']);
  // una voce non valida non fa sparire le altre
  eq('voce non valida scartata da sola',await A.evaluate(X=>normalize({...state,prefs:{annual:[X,{...X,id:'y',amount:-5}]}}).prefs.annual?.map(a=>a.id),X),['x']);
  // salvataggio mentre un altro dispositivo ha eliminato la voce: la modifica resta
  {await A.set([X],T0);const q=A.evaluate(()=>openAnnual('x'));await W(250);await A.evaluate(()=>{state.prefs.annual=[];stamp('prefs','annual');stamp('annual','x')});
    await A.fill('#annAmt','777');await A.click('#pickBtns button:has-text("Salva")');await q;eq('eliminata altrove mentre la modifichi: la modifica resta',await A.L(),'x:777')}
  // limite di 60: avviso invece di perdere tutto alla riapertura
  {await A.evaluate(X=>{state.prefs.annual=(Array.from({length:60},(_,i)=>({...X,id:'v'+i})));save()},X);A.evaluate(()=>openAnnual(null));await W(250);
    eq('la 61ª non cancella l’elenco',await A.evaluate(()=>normalize(JSON.parse(JSON.stringify(state))).prefs.annual?.length),60)}
  // foto degli scontrini
  const photo=(p,...ids)=>p.evaluate(async ids=>{for(const id of ids){const c=document.createElement('canvas');c.width=c.height=1900;const g=c.getContext('2d');for(let i=0;i<4000;i++){g.fillStyle=`hsl(${i*37%360} 80% 50%)`;g.fillRect(i*97%1900,i*61%1900,40,40)}
    const data=c.toDataURL('image/jpeg',1),fid='img_'+id+'_1';await idb.put(fid,data);state.expenses.push({id,date:'2025-01-10',amount:5,category:'Casa',note:'foto',u:now(),receipt:{fid,size:Math.round(data.length*.75)}})}idxValid=false;save();await flushSave()},ids);
  const have=p=>p.evaluate(async()=>{const k=new Set(await idb.keys());return state.expenses.filter(e=>e.receipt).map(e=>k.has(e.receipt.fid))});
  const ready=p=>p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  {await A.evaluate(()=>{sync=null;writeJSON(SYNC_KEY,null)});await A.set([],T0);await photo(A,'f1','f2','f3');
    A.on('dialog',d=>d.accept());A.evaluate(()=>{recompressPhotos()});await A.waitForFunction(()=>/3\/3/.test($('btnRecompress').textContent));
    await A.reload();await ready(A);await W(400);eq('«Ottimizza» interrotta chiudendo l’app: nessuna foto persa',await have(A),[true,true,true]);
    await A.evaluate(()=>recompressPhotos());eq('«Ottimizza» finita: foto presenti e più leggere',[await have(A),await A.evaluate(async()=>[state.expenses.filter(e=>e.receipt&&!/_1$/.test(e.receipt.fid)).length,(await idb.keys()).length])],[[true,true,true],[3,3]])}
  {reset();G.pdf={};B.on('dialog',d=>d.accept());await A.set([],0);await B.set([],0);await A.sync();await B.sync();
    // B ha già letto i dati e sta per leggere gli allegati: intanto A aggiunge una spesa con foto e la invia
    B.hold=async()=>{await photo(A,'g1');await A.sync()};await B.evaluate(()=>{sync.pdfDirty=true});await B.sync();await B.sync();
    await A.evaluate(async()=>{$('freeAge').value=$('freeAge').options[0].value;await freeSpace()});
    const here=(await have(A))[0],there=Object.keys(G.pdf).some(k=>k.startsWith('img_g1'));eq('«Libera spazio»: la foto esiste ancora almeno nel cloud',here||there,true);eq('foto tolta dal cloud per errore: rimandata',there,true);
    await photo(A,'g2');await A.sync();G.off=true;await A.evaluate(()=>freeSpace());G.off=false;eq('«Libera spazio» offline: non toglie niente',(await have(A)).pop(),true)}
  eq('nessun errore nella pagina',errs,[]);await b.close();
  console.log(fail?fail+' PROBLEMI':'TUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
