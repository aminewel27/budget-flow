// 2026.12.79 · spese annuali VISIBILI (solo dati INVENTATI): riga in Home (con stipendio, solo budget, senza dati, «Oggi puoi spendere» spento,
// mesi passati e futuri, importi nascosti, tastiera, area di tocco, 360 px, testo molto grande, tema scuro), riepilogo del mese (testo e immagine),
// totale in Piani, finestra col «già messo da parte», aggiornamento immediato di ogni scheda dopo aggiunta, modifica, pagamento ed eliminazione.
// Uso: node dev/tests/t_f79_visibile.js   (APP=percorso/index.html per un'altra copia; SHOTS=cartella per gli screenshot)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),SH=process.env.SHOTS;
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+(typeof x==='string'?x:JSON.stringify(x)).slice(0,700)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
const INIT=()=>{
  local.orgAsked=1;localSeq++;   // la proposta dei gruppi dipende da localStorage, che sotto carico Chromium può rileggere in ritardo dopo il ricaricamento
  if(typeof render==='function'&&state)render();
  window.E=(id,d,a,c,n)=>({id,date:d,amount:a,category:c,note:n||'',u:1});
  window.seed=()=>{const C=['Mutuo','Spesa','Bar','Benzina','Bollette','Auto','Assicurazione'];
    Object.assign(state,{expenses:[],incomes:[],recurring:[],groups:[],catGroup:{},budgets:{Spesa:450,Bar:300},goals:[],goalMoves:[],loans:[],accounts:[],transfers:[],debts:[],cats:C,salary:{'2026-11':2200,'2026-12':2200}});
    for(const k of['2026-10','2026-11','2026-12'])C.slice(0,5).forEach((c,i)=>state.expenses.push(E(k+i,k+'-0'+(i+2),400-i*70+(+k.slice(5)),c)));
    // 600 € a marzo 2027, inserita a dicembre con 300 già messi da parte: (600−300)/4 = 75 al mese
    state.prefs={annual:[{id:'a',name:'Assicurazione auto',amount:600,month:3,cat:'Assicurazione',from:'2026-12',start:'2027-03',saved:300,savedFor:'2027-03'}]};
    y=2026;m=12;sel='2026-12-20';idxValid=false;save();show('dash');render()};
  window.row=()=>{const b=$('heroAnn');return b?{hid:b.hidden||!b.getClientRects().length,t:b.textContent.replace(/\s+/g,' '),h:b.getBoundingClientRect().height,over:document.documentElement.scrollWidth>innerWidth+1,A:annMonth(y,m)}:{hid:true,t:'(manca)'}};
};
async function open(b,opt={}){
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT',...opt});const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;local.bakHide=1;writeJSON(LOCAL_KEY,local)});await W(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  await p.evaluate(INIT);await p.evaluate(()=>seed());return p}
const shot=async(p,n)=>{if(!SH)return;await p.evaluate(()=>{for(const id of['banner','backupBanner'])if($(id))$(id).hidden=true;document.querySelector('#dash .hero').scrollIntoView({block:'center'})});await W(400);await p.screenshot({path:path.join(SH,n+'.png')})};
(async()=>{
  const b=await chromium.launch(),p=await open(b,{viewport:{width:412,height:915}});let r;

  // ---------- 1. Home ----------
  r=await p.evaluate(()=>row());
  ok('Home con stipendio: quota, totale messo da parte e «già tolta»',!r.hid&&/75,00 € questo mese · 375,00 € messi da parte/.test(r.t)&&/già tolta/.test(r.t),r);
  ok('Home: area di tocco ≥ 44 px, niente scorrimento laterale',r.h>=44&&!r.over,r);
  await shot(p,'home_chiaro');
  r=await p.evaluate(()=>{const L=dashLayout();saveDash({order:L.order,off:[...L.off,'todayCard']});render();const o={...row(),today:document.querySelector('.hero').classList.contains('heroToday')};const L2=dashLayout();saveDash({order:L2.order,off:L2.off.filter(k=>k!=='todayCard')});render();return o});
  ok('«Oggi puoi spendere» spento: riga visibile, e dice che dalla cifra (quanto resta) NON è tolta',!r.today&&!r.hid&&/75,00 €/.test(r.t)&&/non è tolta/.test(r.t),r);
  r=await p.evaluate(()=>{state.salary={};save();render();return{...row(),a:dailyAllowance().src}});
  ok('solo budget: riga visibile, quota da mettere da parte e non tolta',r.a==='budget'&&!r.hid&&/75,00 € questo mese/.test(r.t)&&/da mettere da parte: non è tolta/.test(r.t),r);
  r=await p.evaluate(()=>{state.budgets={};state.expenses=[];idxValid=false;save();render();return{...row(),a:dailyAllowance()}});
  ok('senza stipendio, budget e spese: riga visibile, non tolta',!r.a&&!r.hid&&/75,00 €/.test(r.t)&&/non è tolta/.test(r.t),r);
  r=await p.evaluate(()=>{seed();const out={};goMonth(1);out.fut=row();goMonth(-2);out.before=row();state.prefs.annual[0]={...state.prefs.annual[0],from:'2026-10',saved:0};save();render();out.past=row();goMonth(1);return out});
  ok('mese futuro: niente riga',r.fut.hid,r.fut);
  ok('mese passato prima dell’inserimento: niente riga',r.before.hid,r.before);
  ok('mese passato: la quota di quel mese',!r.past.hid&&/100,00 € a novembre · 200,00 € messi da parte/.test(r.past.t)&&!/questo mese/.test(r.past.t),r.past);
  r=await p.evaluate(()=>{seed();const h0=document.querySelector('.hero').getBoundingClientRect().height;state.prefs.annual=[];save();render();const h1=document.querySelector('.hero').getBoundingClientRect().height;$('heroAnn')?.remove();const h2=document.querySelector('.hero').getBoundingClientRect().height;return{h0,h1,h2}});
  ok('senza spese annuali il riquadro è alto come se la riga non esistesse',r.h1===r.h2&&r.h0>r.h1,r);
  await p.reload();await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await W(850);await p.evaluate(INIT);
  r=await p.evaluate(()=>{seed();setPriv(true,true);render();const a=row();show('budget');const t=$('annTot').textContent;show('dash');setPriv(false);return{a,t,b:row()}});
  ok('importi nascosti: nessuna cifra nella riga e in Piani, poi tornano',!/\d/.test(r.a.t)&&/•••/.test(r.a.t)&&!/\d/.test(r.t)&&/75,00/.test(r.b.t),r);
  await p.focus('#heroAnn').catch(()=>{});await p.keyboard.press('Enter');await W(1000);
  r=await p.evaluate(()=>({tab:curTab,top:$('annCard').getBoundingClientRect().top,f:document.activeElement.id}));
  ok('da tastiera: si apre Piani sul riquadro Spese annuali, col fuoco lì',r.tab==='budget'&&r.top>=0&&r.top<200&&r.f==='annNew',r);
  r=await p.evaluate(async()=>{const L=layoutOf('budget');saveLayout('budget',{order:L.order,off:[...L.off,'annCard']});show('dash');$('heroAnn')?.click();await new Promise(r=>setTimeout(r,100));const btn=[...$('toast').querySelectorAll('button')].find(x=>/Mostra/.test(x.textContent));btn?.click();await new Promise(r=>setTimeout(r,300));return{t:!!btn,vis:$('annCard').getClientRects().length>0}});
  ok('riquadro nascosto in Piani: lo dice e «Mostra» lo rimette',r.t&&r.vis,r);

  // ---------- 2. Riepilogo ----------
  r=await p.evaluate(()=>{seed();const no=(()=>{const A=state.prefs.annual;state.prefs.annual=[];const S=monthSummary(2026,12),h=summaryHtml(S);state.prefs.annual=A;return{S,h}})();
    const S=monthSummary(2026,12);openSummary(2026,12);const t=$('sumBody').textContent.replace(/\s+/g,' ');$('sumDlg').close();
    const grid=h=>h.match(/<div class="sumGrid">[\s\S]*?<\/div>\s*<\/div>/)[0];const{ann,...x}=S,{ann:_,...z}=no.S;
    return{ann,t,same:JSON.stringify(x)===JSON.stringify(z)&&grid(summaryHtml(S))===grid(no.h),none:!/Spese annuali/.test(no.h),saved:S.saved}});
  ok('riepilogo: quota e «Rimasto dopo l’accantonamento» = rimasto − quota',r.ann&&r.ann.q===75&&r.ann.after===Math.round((r.saved-75)*100)/100&&/Quota da tenere da parte ?75,00 €/.test(r.t)&&/Rimasto dopo l’accantonamento/.test(r.t),r);
  ok('riepilogo: le voci di prima non cambiano; senza spese annuali nessuna sezione',r.same&&r.none,r);
  r=await p.evaluate(()=>{seed();state.expenses.push(E('pg','2026-12-15',600,'Assicurazione'));state.prefs.annual[0]={id:'a',name:'Assicurazione auto',amount:600,month:12,cat:'Assicurazione',from:'2026-10'};idxValid=false;save();render();
    const S=monthSummary(2026,12),h=summaryHtml(S).replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),home=row();
    state.expenses.at(-1).date='2026-12-28';idxValid=false;save();render();const P=monthSummary(2026,12),home2=row();show('budget');const pi=$('annCard').textContent.replace(/\s+/g,' ');show('dash');
    state.salary={};const N=monthSummary(2026,12);return{S:[S.saved,S.ann],h,home,P:[P.saved,P.ann],home2,pi,N:[N.ann,summaryHtml(N)]}});
  ok('mese del pagamento: 600 € coperti, rimasto dopo = rimasto − 200 + 600',r.S[1].cover===600&&r.S[1].after===Math.round((r.S[0]+400)*100)/100&&/Pagamento coperto dall’accantonato 600,00 €/.test(r.h)&&/Pagamento di 600,00 € coperto/.test(r.home.t),r);
  ok('pagamento con data futura (28/12, oggi è il 20): «finora» non è ancora fatto',r.P[1].cover===0&&r.P[1].acc===600&&r.P[1].after===Math.round((r.P[0]-200)*100)/100&&!/Pagamento/.test(r.home2.t)&&/In programma il 28\/12\/2026/.test(r.pi)&&!/✓ Pagata/.test(r.pi),r);
  ok('senza entrate: quota sì, «Rimasto dopo» no',r.N[0]&&r.N[0].q===200&&r.N[0].after===null&&!/Rimasto dopo/.test(r.N[1]),r.N[0]);
  // immagine da condividere: ogni riga di testo ha il suo posto (prima «Budget rispettati» finiva sopra «Creato con Budget Flow»)
  r=await p.evaluate(()=>{seed();const T=[],f0=CanvasRenderingContext2D.prototype.fillText;let H=0;CanvasRenderingContext2D.prototype.fillText=function(t,x,yy){T.push([t,x,yy]);return f0.call(this,t,x,yy)};
    try{H=summaryImage(monthSummary(2026,12)).height}finally{CanvasRenderingContext2D.prototype.fillText=f0}
    const L=T.filter(t=>t[1]===70).map(t=>t[2]).sort((a,b)=>a-b);return{H,min:Math.min(...L.slice(1).map((v,i)=>v-L[i])),last:L.at(-1),T:T.map(t=>t[0].replace(/\s+/g,' '))}});
  ok('immagine: spese annuali presenti, righe distanziate e dentro l’immagine, importi interi',r.T.some(t=>/Spese annuali: 75,00 € da tenere da parte/.test(t))&&r.T.some(t=>/Rimasto dopo l’accantonamento/.test(t))&&r.min>=36&&r.last<=r.H-40&&!r.T.some(t=>/…/.test(t)),r);

  // ---------- 3. Piani ----------
  r=await p.evaluate(()=>{seed();show('budget');const a=[$('annTot').textContent.replace(/\s+/g,' '),$('annList').textContent.replace(/\s+/g,' ')];
    state.expenses.push(E('pg','2026-12-15',600,'Assicurazione'));Object.assign(state.prefs.annual[0],{month:12,start:'2026-12',saved:100,savedFor:'2027-12'});idxValid=false;save();render();return{a,b:[$('annTot').textContent.replace(/\s+/g,' '),$('annList').textContent.replace(/\s+/g,' ')]}});
  ok('Piani: al mese e totale messo da parte, «già messi da parte da te»',/75,00 € al mese · 375,00 € messi da parte/.test(r.a[0])&&/Accantonati 375,00 € di 600,00 € \(300,00 € già messi da parte da te\)/.test(r.a[1]),r.a);
  ok('Piani, pagata: prossima scadenza, quota e da quando riparte',/✓ Pagata il 15\/12\/2026/.test(r.b[1])&&/prossima a dicembre 2027: 41,67 € al mese da gennaio 2027, con 100,00 € già messi/.test(r.b[1])&&/100,00 € messi da parte/.test(r.b[0]),r.b);

  // ---------- 4. si aggiorna subito, in ogni scheda ----------
  const snap=()=>p.evaluate(async()=>{const o={},t0=curTab;for(const t of TABS){show(t);await new Promise(r=>setTimeout(r,120));o[t]=$(t).textContent.replace(/\s+/g,' ')}openSummary(2026,12);o.riepilogo=$('sumBody').textContent;$('sumDlg').close();show(t0);return o});
  const reload=async()=>{await p.waitForTimeout(700);await p.reload();await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await W(900);await p.evaluate(INIT)};
  const check=async(n,cond)=>{await W(150);const now=await p.evaluate(()=>row());ok(n+': la Home cambia subito',cond(now),now);const a=await snap();await reload();const z=await snap();
    // l'uso di spazio in Impostazioni cambia da solo: si confrontano le schede coi dati
    const d=Object.keys(a).filter(k=>k!=='dati'&&a[k]!==z[k]);ok(n+': ogni scheda uguale a dopo un ricaricamento',!d.length,d.map(k=>{let i=0;while(a[k][i]===z[k][i])i++;return k+': '+a[k].slice(Math.max(0,i-40),i+80)+' ≠ '+z[k].slice(Math.max(0,i-40),i+80)}))};
  await p.evaluate(()=>{seed();state.prefs.annual=[];save();show('dash')});await snap();
  await p.evaluate(()=>{openAnnual(null)});await W(250);
  for(const[k,v]of[['#annName','Bollo auto'],['#annAmt','240'],['#annDate','2026-11-10'],['#annDue','2027-03'],['#annSaved','40'],['#annCat','Auto']])await p.fill(k,v);
  await p.click('#pickBtns button:has-text("Salva")');
  await check('aggiunta',x=>!x.hid&&/50,00 € questo mese · 90,00 €/.test(x.t));
  await p.evaluate(()=>{openAnnual(state.prefs.annual[0].id)});await W(250);await p.fill('#annAmt','440');await p.click('#pickBtns button:has-text("Salva")');
  await check('modifica',x=>/100,00 € questo mese · 140,00 €/.test(x.t));
  await p.evaluate(()=>{openAnnual(state.prefs.annual[0].id)});await W(250);await p.fill('#annDue','2027-01');await p.click('#pickBtns button:has-text("Salva")');await W(200);
  await p.evaluate(()=>{state.expenses.push(E('px','2026-12-19',440,'Auto'));idxValid=false;save();render()});
  await check('pagamento segnato',x=>/Pagamento di 240,00 € coperto/.test(x.t));
  await p.evaluate(()=>{delAnnual(state.prefs.annual[0].id)});await W(250);await p.click('#pickBtns button:has-text("Elimina")');
  await check('eliminazione',x=>x.hid);
  ok('nessun errore in pagina (412 px)',!p.errs.length,p.errs.join(' | '));

  // ---------- telefono piccolo, testo molto grande, tema scuro; PC ----------
  const q=await open(b,{viewport:{width:360,height:740}});
  for(const[th,sc]of[['light',1],['dark',1],['dark',1.3]]){
    r=await q.evaluate(async([th,sc])=>{local.theme=th;local.scale=sc;writeJSON(LOCAL_KEY,local);applyTheme();if(typeof applyLook==='function')applyLook();document.documentElement.style.setProperty('--zoom',sc);document.documentElement.classList.toggle('zoomBig',sc>1.05);
      seed();const o={r:row()};const X=$('heroAnnX')||document.querySelector('.heroAnnX');o.cut=X?X.scrollWidth>X.clientWidth+1:true;show('budget');o.pi=document.documentElement.scrollWidth>innerWidth+1;
      openAnnual('a');await new Promise(r=>setTimeout(r,250));const D=$('pickDlg'),R=D.getBoundingClientRect(),z=[...D.querySelectorAll('input,select,#pickBtns button')].map(e=>{e.scrollIntoView({block:'nearest'});const x=e.getBoundingClientRect();return x.left>=R.left&&x.right<=R.right+1&&x.top>=0&&x.bottom<=innerHeight+1&&x.height>=40});
      o.fin=z.length===9&&z.every(Boolean)&&D.scrollWidth<=D.clientWidth+1;o.z=z;o.saved=$('annSaved').value;D.close();show('dash');return o},[th,sc]);
    ok(`360 px ${th} testo ×${sc}: riga intera, Piani senza scorrimento, finestra con ogni campo raggiungibile`,!r.r.hid&&r.r.h>=44&&!r.r.over&&!r.cut&&!r.pi&&r.fin&&r.saved==='300',r)}
  if(SH){await q.evaluate(()=>{show('budget');openAnnual('a')});await W(400);await q.screenshot({path:path.join(SH,'z_finestra360.png')});await q.evaluate(()=>{$('pickDlg').close();goPlan('#annCard')});await W(900);await q.screenshot({path:path.join(SH,'z_piani360.png')});await q.evaluate(()=>show('dash'));await shot(q,'z_home360')}
  ok('nessun errore in pagina (360 px)',!q.errs.length,q.errs.join(' | '));
  const pc=await b.newContext({viewport:{width:1280,height:800},timezoneId:'Europe/Rome',locale:'it-IT'}).then(async c=>{await c.close();return open(b,{viewport:{width:1280,height:800},isMobile:false,hasTouch:false})});
  r=await pc.evaluate(()=>{const R=$('heroAnn')?.getBoundingClientRect(),B=$('hBar').getBoundingClientRect(),T=$('hTiles').getBoundingClientRect();return{...row(),under:R&&R.top>=Math.max(B.bottom,T.bottom)-1}});
  ok('PC: riga sotto la cifra e le caselle, senza sovrapposizioni',!r.hid&&r.under&&!r.over,r);await shot(pc,'z_pc');

  if(SH){await p.evaluate(()=>{seed();local.theme='dark';applyTheme();state.salary={};save();render()});await shot(p,'home_scuro_budget');
    await p.evaluate(()=>{local.theme='light';applyTheme();seed();state.expenses.push(E('pg','2026-12-15',600,'Assicurazione'));state.prefs.annual[0]={id:'a',name:'Assicurazione auto',amount:600,month:12,cat:'Assicurazione',from:'2026-10'};idxValid=false;save();render();openSummary(2026,12);document.querySelector('.sumAnn')?.scrollIntoView({block:'center'})});await W(500);await p.screenshot({path:path.join(SH,'riepilogo.png')});
    const u=await p.evaluate(()=>summaryImage(monthSummary(2026,12)).toDataURL());require('fs').writeFileSync(path.join(SH,'z_img.png'),Buffer.from(u.split(',')[1],'base64'))}
  await b.close();
  console.log(fail?`${fail} ERRORI`:'TUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
