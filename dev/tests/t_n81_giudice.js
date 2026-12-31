// 2026.12.81 · giudice: casi trovati nelle critiche incrociate (spesa collegata, limite di 60, ultimo pagamento) e foto (chiusura a metà, seconda scheda, cloud). Solo dati INVENTATI.
// Uso: node dev/tests/t_n81_giudice.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g)+' atteso '+JSON.stringify(w)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch(),errs=[],ctx=()=>b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'});
  const ready=async p=>{await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden)};
  const open=async(c,day)=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());if(day)await p.clock.setFixedTime(new Date(day+'T10:00:00+01:00'));await ready(p);
    await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await W(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});return p};
  const c1=await ctx(),p=await open(c1,'2026-12-20'),at=d=>p.clock.setFixedTime(new Date(d+'T10:00:00+01:00')),E=(f,x)=>p.evaluate(f,x);
  await E(()=>{const T=window.T={};
    T.seed=(ex=[],an=[])=>{Object.assign(state,{expenses:ex.map(([id,date,amount,category,note])=>({id,date,amount,category,note:note||'',u:1})),incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],loans:[],accounts:[],salary:{},stamps:{},cats:['Auto','Spesa']});state.prefs={annual:an};idxValid=false;save();show('budget');render()};
    T.move=(id,d)=>{openEdit(id);$('eDate').value=d;saveExpense()};T.undo=()=>[...document.querySelectorAll('#toast button')].find(x=>x.textContent==='Annulla').click();
    T.c=(i=0)=>{const a=annList()[i];return[a.paid,a.len,a.from]};
    T.txt=()=>{render();return(($('annList').textContent.match(/(?:ultimo pagamento il|conto dal) [\d/]+/)||[''])[0])}});
  const V={id:'a',name:'Assicurazione',amount:600,cat:'Auto',month:11,start:'2027-11',paid:'2026-11-10',len:12,from:'2026-12'},C={...V,lastId:'e1'},E1=['e1','2026-11-10',600,'Auto','Assicurazione'],T0=['2026-11-10',12,'2026-12'];

  // 1) la spesa annuale segue solo la spesa da cui parte, non un'altra dello stesso giorno e categoria
  await E(([V,X])=>T.seed(X,[V]),[C,[E1,['g','2026-11-10',400,'Auto','Tagliando']]]);
  eq('collegata: il tagliando dello stesso giorno resta una spesa di tutti i giorni',await E(()=>[annIds().has('e1'),annIds().has('g')]),[true,false]);
  await E(()=>T.move('g','2026-09-05'));eq('collegata: spostare il tagliando non cambia l’assicurazione',await E(()=>T.c()),T0);
  await E(()=>T.move('e1','2026-10-08'));eq('collegata: spostata lei, il conto la segue e ha il suo timbro',await E(()=>[T.c(),state.stamps['annual:a']>0]),[['2026-10-08',13,'2026-11'],true]);
  await E(()=>T.undo());eq('«Annulla» rimette la voce identica, anche il primo mese',await E(()=>T.c()),T0);
  await E(([V,X])=>T.seed(X,[V]),[V,[E1,['g','2026-11-10',400,'Auto','']]]);await E(()=>T.move('g','2026-09-05'));eq('non collegata, due spese possibili: nel dubbio non cambia',await E(()=>T.c()),T0);
  await E(([V,X])=>T.seed(X,[V]),[V,[['g','2026-11-10',400,'Auto','Tagliando']]]);
  eq('non collegata, unica spesa del giorno ma la nota parla d’altro',await E(()=>{const i=annIds().has('g');T.move('g','2026-09-05');return[i,T.c()]}),[false,T0]);
  await E(([V,X])=>T.seed(X,[V]),[V,[E1]]);await E(()=>T.move('e1','2026-09-05'));eq('non collegata ma unica: la segue',await E(()=>T.c()),['2026-09-05',14,'2026-10']);
  await E(([V,X])=>T.seed(X,[V]),[V,[E1,['g','2026-11-05',350,'Auto','Assicurazione rata']]]);
  await E(()=>{show('mov');selOn=true;selIds=new Set(['e1','g']);openSelDlg('date');$('sdDate').value='2026-12-03';selApply()});
  {const m=await E(()=>T.c());await E(()=>T.undo());eq('selezione multipla: la segue, e «Annulla» la rimette com’era',[m,await E(()=>T.c())],[['2026-12-03',11,'2026-12'],T0])}
  // rinnovo pagato e scadenza cambiata: spostando il pagamento lo segue anche la parte «com'era prima»
  await E(V=>T.seed([['r','2027-11-10',600,'Auto','Assicurazione']],[{...V,paid:'2027-11-10',start:'2028-05',len:6,month:5,was:{to:'2027-11',month:11,start:'2027-11',paid:'2026-11-10',len:12,from:'2026-12'}}]),V);await at('2027-12-20');
  eq('pagamento del rinnovo spostato a dicembre: 5 mesi e pagamento ancora coperto',await E(()=>{T.move('r','2027-12-04');const a=annList()[0];return[a.paid,a.len,a.was.to,annMonth(2027,12).cover]}),['2027-12-04',5,'2027-12',600]);await at('2026-12-20');

  // 2) scadenza cambiata dalla 79 dopo un rinnovo: si tiene la data del rinnovo, si rifanno solo i mesi
  const mig=(a,x=[E1])=>E(([a,x])=>{T.seed(x,[a]);annMigrate();const r=annList()[0];return[r.paid??null,r.len??null]},[a,x]);
  eq('rinnovo del 2027, scadenza a febbraio 2029: 15 mesi, non 27',await mig({...C,paid:'2027-11-10',start:'2029-02'}),['2027-11-10',15]);
  eq('…anche senza spesa collegata',await mig({...V,paid:'2027-11-10',start:'2029-02'}),['2027-11-10',15]);
  eq('scadenza prima della data: data e mesi si tolgono',await mig({...V,paid:'2027-11-10',start:'2027-10'}),[null,null]);

  // 3) limite di 60 con più spese in fila
  await E(V=>T.seed([['x1','2026-12-01',100,'Spesa','Uno'],['x2','2026-12-02',100,'Spesa','Due'],['x3','2026-12-03',100,'Spesa','Tre']],Array.from({length:58},(_,i)=>({...V,id:'v'+i,name:'V'+i}))),V);
  await E(()=>{window.fila=annFromExpenses([...state.expenses])});for(let i=0;i<2;i++){await W(400);await p.click('#pickBtns .primary')}await E(()=>fila);
  eq('58 + 3: ne entrano 2 e il messaggio dice quante no e perché',await E(()=>[annList().length,$('toast').textContent]),[60,'2 salvate, 1 non aggiunta: puoi avere al massimo 60 spese annuali. Eliminane qualcuna e riprova']);
  await E(()=>annFromExpenses([state.expenses[2]]));eq('già 60: lo dice subito',await E(()=>[annList().length,$('pickDlg').open,$('toast').textContent.startsWith('1 non aggiunta: puoi avere al massimo 60')]),[60,false,true]);

  // 4) Piani: «ultimo pagamento» è il più recente riconosciuto
  await at('2027-12-20');await E(([V,X])=>T.seed(X,[V]),[C,[E1,['r','2027-10-20',600,'Auto','Assicurazione']]]);await at('2028-02-10');
  eq('rinnovo in anticipo: ultimo pagamento del 2027',await E(()=>T.txt()),'ultimo pagamento il 20/10/2027');
  await E(([V,X])=>T.seed(X,[V]),[C,[E1,['r','2027-12-05',600,'Auto','Assicurazione']]]);eq('rinnovo in ritardo: ultimo pagamento del 2027',await E(()=>T.txt()),'ultimo pagamento il 05/12/2027');
  await at('2029-02-10');eq('una scadenza saltata: resta l’ultimo pagamento vero',await E(()=>T.txt()),'ultimo pagamento il 05/12/2027');
  await at('2027-02-10');await E(([V,X])=>T.seed(X,[V]),[C,[E1]]);eq('nessun rinnovo: la spesa di partenza',await E(()=>T.txt()),'ultimo pagamento il 10/11/2026');
  await E(([V,X])=>T.seed(X,[V]),[V,[['o','2025-11-10',600,'Auto','Assicurazione']]]);eq('non collegata: la data del conto, non un pagamento più vecchio',await E(()=>T.txt()),'conto dal 10/11/2026');await c1.close();

  // 5) «Ottimizza foto» con la scheda chiusa di colpo a metà (senza salvataggio d'emergenza)
  const foto=(q,n,quando)=>q.evaluate(async([n,quando])=>{for(let i=0;i<n;i++){const cv=document.createElement('canvas');cv.width=cv.height=1700;const g=cv.getContext('2d');for(let j=0;j<900;j++){g.fillStyle=`hsl(${(j*37+i)%360} 80% 50%)`;g.fillRect(j*97%1700,j*61%1700,50,50)}
    const data=cv.toDataURL('image/jpeg',1),fid='img_f'+i+'_'+quando;await idb.put(fid,data);state.expenses.push({id:'f'+i,date:'2025-01-10',amount:5,category:'Casa',note:'',u:1,receipt:{fid,size:Math.round(data.length*.75)}})}idxValid=false;save();await flushSave()},[n,quando]);
  const conta=q=>q.evaluate(async()=>{const k=new Set(await idb.keys()),R=state.expenses.filter(e=>e.receipt);return[R.length,R.filter(e=>!k.has(e.receipt.fid)).length]});
  for(const k of[6,12]){const c=await ctx(),q=await open(c),t=await c.newPage();await foto(q,13,1);await q.evaluate(()=>{window.emergencySave=()=>{};recompressPhotos()});
    await q.waitForFunction(k=>$('btnRecompress').textContent.includes(k+'/13'),k);await q.close();const r=await open(c);await W(300);eq(`«Ottimizza» chiusa alla foto ${k}: nessuna persa`,await conta(r),[13,0]);await c.close();await t.close().catch(()=>{})}
  // 6) una seconda scheda aperta mentre la prima salva foto non le toglie come «orfane»; quelle vecchie davvero orfane sì
  {const c=await ctx(),q=await open(c);await q.evaluate(async()=>{await idb.put('img_vecchia_1700000000000','x');window.stop=0;let n=0;window.giro=(async()=>{while(!stop){const id='s'+(++n),fid=`img_${id}_${Date.now()}`;await idb.put(fid,'data:image/jpeg;base64,AAAA');state.expenses.push({id,date:'2026-12-01',amount:1,category:'Casa',note:'',u:Date.now(),receipt:{fid,size:5}});idxValid=false;persist();await new Promise(r=>setTimeout(r,40))}})()});
    for(let i=0;i<2;i++){const s=await c.newPage();await ready(s);await W(400);await s.close()}await q.evaluate(()=>{stop=1;return giro});await W(400);
    const[n,x]=await conta(q);eq('seconda scheda aperta mentre la prima salva: nessuna foto persa',[n>5,x],[true,0]);eq('foto orfana vecchia: tolta',await q.evaluate(async()=>(await idb.keys()).includes('img_vecchia_1700000000000')),false);await c.close()}
  // 7) «Libera spazio» con un cloud finto
  {const c=await ctx(),G={m:{'salt.txt':{content:'c2FsdA=='}},p:{},v:0,off:false,wait:0};
    await c.route('https://api.github.com/**',async r=>{const q=r.request(),F=/\/gists\/P/.test(q.url())?G.p:G.m;if(G.wait)await W(G.wait);if(G.off)return r.abort();
      if(q.method()==='PATCH'){G.v++;for(const[k,f]of Object.entries(q.postDataJSON().files))f?F[k]=f:delete F[k];return r.fulfill({json:{}})}return r.fulfill({json:{files:F},headers:{ETag:'"'+G.v+'"','Access-Control-Expose-Headers':'ETag'}})});
    const q=await open(c);await foto(q,2,1);const calma=()=>q.evaluate(async()=>{while(syncSt.busy)await new Promise(r=>setTimeout(r,30));clearTimeout(syncSt.timer);clearTimeout(syncSt.retry)});
    await q.evaluate(()=>{sync={token:'finto',login:'prova',gistId:'M',pdfGistId:'P',key:btoa('0123456789abcdef0123456789abcdef'),uploaded:[],pdfCheckedAt:Date.now(),pdfDirty:false,lastSyncAt:0,dirty:true};return syncNow()});await calma();
    const nube=()=>Object.keys(G.p).filter(k=>/^img_f\d/.test(k)).length>0,locali=()=>q.evaluate(async()=>(await idb.keys()).length),libera=()=>q.evaluate(()=>{$('freeAge').value=$('freeAge').options[0].value;return freeSpace()});
    // dal cloud spariscono tutte le foto, ma questo dispositivo le crede inviate: offline non le toglie, online prima le rimanda
    for(const k of Object.keys(G.p))delete G.p[k];G.off=true;await libera();await calma();eq('offline: non toglie niente',await locali(),2);
    G.off=false;await libera();await calma();eq('sparite dal cloud: prima rimandate, poi tolte dal telefono',[nube(),await locali()],[true,0]);
    eq('e si riscaricano intere',await q.evaluate(async()=>{const g=await gh('/gists/P'),n=pdfNames(g.files),f=state.expenses.find(e=>e.receipt).receipt.fid;return n.has(f)&&(await decrypt(readChunks(g.files,f),undefined,f)).startsWith('data:image/jpeg')}),true);
    G.wait=500;eq('sincronizzazione già in corso: il tocco dà un segno',await q.evaluate(async()=>{sync.dirty=true;syncNow();$('toast').textContent='';freeSpace();await new Promise(r=>setTimeout(r,60));return[syncSt.busy,$('btnFree').disabled,$('toast').textContent]}),[true,true,'Controllo che le foto siano nel cloud…']);
    await q.waitForFunction(()=>!$('btnFree').disabled);await c.close()}
  eq('nessun errore nella pagina',errs,[]);await b.close();
  console.log(fail?fail+' PROBLEMI':'TUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
