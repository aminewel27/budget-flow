// Esperto B3 (2026.12.71, grafica e interfaccia dell'app). Solo dati INVENTATI. Esce con 1 se qualcosa non va.
// B3-1 titolo della scheda intero con testo grande sul telefono · B3-2 testo «scheda Piani» · B3-3 spazio «0 KB» / GB
// B3-4 ciambella vuota leggibile · B3-5 obiettivo senza scadenza: il ritmo non è ripetuto · B3-6 riepilogo del mese con media negativa
const {chromium,devices}=require('playwright'),path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
const {demo}=require('../guide/demo');
let bad=0;const ok=(c,m,x='')=>{console.log((c?'OK   ':'FAIL ')+m+(x?'  '+x:''));if(!c)bad++};
async function open(b,vp){
  const c=await b.newContext({...devices['Pixel 7'],...(vp?{viewport:vp}:{})}),p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(900);
  await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});return p}
(async()=>{const b=await chromium.launch();const D=demo();
 // ---- B3-1: titolo intero (360/375/412 px × testo normale, grande, molto grande), backup da aggiornare sempre visibile
 for(const w of [360,375,412]){const p=await open(b,{width:w,height:800});
  for(const sc of ['1','1.1','1.22']){
   const r=await p.evaluate(sc=>{local.scale=sc;applyTheme();state.meta.lastBackupAt=new Date().toISOString();state.meta.lastChangeAt='';renderBackupBadge();
    const cut=[];for(const t of ['mov','dom','budget','dati']){show(t);const h=$('pageTitle');if(h.scrollWidth>h.clientWidth+1)cut.push(t+':'+h.textContent)}
    show('dash');const home=getComputedStyle($('backupBadge')).display!=='none';
    // backup vecchio con modifiche: il promemoria giallo resta anche fuori dalla Home
    state.meta.lastBackupAt=new Date(Date.now()-20*864e5).toISOString();state.meta.lastChangeAt=new Date().toISOString();renderBackupBadge();show('mov');
    const warn=$('backupBadge').classList.contains('warn')&&getComputedStyle($('backupBadge')).display!=='none';show('dash');return{cut,home,warn}},sc);
   ok(!r.cut.length&&r.home&&r.warn,`B3-1 ${w}px testo ${sc}: titoli interi, backup nella Home, promemoria giallo sempre visibile`,JSON.stringify(r))}
  ok(!p.errs.length,`B3-1 ${w}px nessun errore`,p.errs.join(' | '));await p.context().close()}
 const p=await open(b);
 // ---- B3-2
 ok(await p.evaluate(()=>!/scheda <b>Budget<\/b>/.test(document.body.innerHTML)&&/scheda <b>Piani<\/b>/.test(document.body.innerHTML)),'B3-2 Impostazioni › Aspetto rimanda alla scheda «Piani» (non più «Budget»)');
 // ---- B3-3
 {const r=await p.evaluate(()=>[fmtMB(0),fmtMB(512),fmtMB(3*1048576),fmtMB(10740000000)]);
  ok(r[0]==='0 KB'&&r[1]==='1 KB'&&r[2]==='3,0 MB'&&r[3]==='10,0 GB','B3-3 dimensioni: 0 → «0 KB», 10 GB in GB',r.join(' · '))}
 // ---- B3-4: Analisi › Grafici di un mese senza spese: il messaggio della ciambella su poche righe
 {const r=await p.evaluate(()=>{state.expenses=[];state.incomes=[];idxValid=false;save();y=2026;m=12;gPer='m';show('graf');renderGraphs();
   const e=$('gDonut').querySelector('.empty'),R=e.getBoundingClientRect(),lh=parseFloat(getComputedStyle(e).lineHeight)||20;return{w:Math.round(R.width),lines:Math.round((R.height-parseFloat(getComputedStyle(e).paddingTop)-parseFloat(getComputedStyle(e).paddingBottom))/lh),card:Math.round($('gDonut').closest('.card').getBoundingClientRect().width)}});
  ok(r.w>r.card*0.7&&r.lines<=2,'B3-4 ciambella vuota: «Nessuna spesa in questo periodo.» largo quanto il riquadro, al massimo 2 righe',JSON.stringify(r))}
 // ---- B3-5 con l'archivio inventato della guida
 await p.evaluate(d=>{state=normalize(d);idxValid=false;save();render()},D);
 {const r=await p.evaluate(()=>{show('budget');renderGoals();return[...$('goalList').querySelectorAll('.goal')].map(g=>({plan:g.querySelector('.gPlan').textContent,eta:g.querySelector('.gEta')?.textContent||''}))});
  const nd=r[0],wd=r[1];   // demo: «Vacanza estate» senza scadenza, «Fondo emergenze» con scadenza
  ok(/^Mancano [\d.,]+\s€$/.test(nd.plan.trim())&&/A questo ritmo .* arrivi/.test(nd.eta),'B3-5 obiettivo senza scadenza: «Mancano X» + riga 🗓️ con ritmo e mese (niente «ci arrivi in circa N mesi» ripetuto)',nd.plan+' | '+nd.eta);
  ok(/metti da parte circa/.test(wd.plan)&&/scadenza/.test(wd.eta),'B3-5 obiettivo con scadenza: frase della quota mensile come prima',wd.plan+' | '+wd.eta)}
 // ---- B3-6: riepilogo di un mese in rosso con media dei mesi prima negativa
 {const r=await p.evaluate(()=>{const S=monthSummary?monthSummary(2026,11):null;const st=S?monthStory(S):null;return st?(st.text||st.html||JSON.stringify(st)).replace(/<[^>]+>/g,''):''});
  ok(r&&!/la tua media di\s*[−-]/.test(r)&&(/del solito \(nei mesi prima andavi sotto di/.test(r)||!/andavi sotto/.test(r)),'B3-6 riepilogo del mese: niente «sopra la tua media di −X €»',r.slice(0,220))}
 ok(!p.errs.length,'nessun errore di pagina',p.errs.join(' | '));
 await b.close();console.log(bad?`FALLITI ${bad}`:'TUTTO OK');process.exit(bad?1:0)})();
