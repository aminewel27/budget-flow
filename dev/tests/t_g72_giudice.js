// Giudice 2026.12.72: controlli dell'unione B1–B5 e delle correzioni del giudice. Solo dati inventati (dev/guide/demo.js). Esce con 1 se qualcosa non va.
// - selettore del mese con il tocco (dito) e con la tastiera, app vuota, anni senza dati
// - testo «Molto grande» a 360/375 px: «Oggi» resta sulla riga del mese, «Dicembre 2026» intero nel selettore, «Movimenti» non tagliato
// - Analisi: voci a 0 € nascoste (budget, confronto con l'anno scorso), «gli 8 budget», «da risparmiare» senza segno meno
// - righe di Movimenti: misure di riserva corrette (B5-3)
const {chromium,devices,APP}=require('./lib');const {demo}=require('../guide/demo');const fs=require('fs');
let bad=0;const ok=(c,m,x)=>{console.log((c?'OK   ':'FAIL ')+m+(x!==undefined&&!c?'  '+JSON.stringify(x):''));if(!c)bad++};
async function open(b,ctx,{scale=1,theme='light',data='demo'}={}){
  const c=await b.newContext(ctx);const p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(900);
  await p.evaluate(([d,scale,theme])=>{local.scale=scale;local.theme=theme;local.subLimSeen=1;local.orgAsked=1;local.migSalute=1;writeJSON(LOCAL_KEY,local);applyTheme();
    state=normalize(d||{});idxValid=false;save();document.querySelectorAll('dialog[open]').forEach(x=>x.close());show('dash');render();scrollTo(0,0)},[data==='demo'?demo():null,scale,theme]);
  await p.waitForTimeout(300);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(x=>x.close()));
  p.ctx=c;return p;
}
(async()=>{const b=await chromium.launch();
 // 1. tocco vero (dito) su telefono: nome del mese → anni → 2023 → marzo
 {const p=await open(b,{...devices['Pixel 7']});
  await p.tap('#mpHome');ok(await p.evaluate(()=>$('mpDlg').open),'tocco sul nome del mese: si apre il selettore');
  await p.tap('#mpYearBtn');await p.tap('#mpGrid button[data-k="2023"]');await p.tap('#mpGrid button[data-k="3"]');
  const r=await p.evaluate(()=>({open:$('mpDlg').open,t:$('monthLabel').textContent,y,m,tot:$('tot').textContent,calc:euro(state.expenses.filter(e=>e.date.startsWith('2023-03')).reduce((a,e)=>a+e.amount,0))}));
  ok(!r.open&&r.t==='Marzo 2023'&&r.y===2023&&r.m===3,'tocco: anno 2023 → marzo → la Home mostra «Marzo 2023»',r);
  ok(r.tot===r.calc,'tocco: spese di marzo 2023 nella Home = somma delle spese del mese',r);
  // giorno con il dito
  await p.waitForTimeout(400);await p.evaluate(()=>{show('mov')});await p.waitForSelector('#mpMov',{state:'visible',timeout:5000}).catch(async()=>{await p.evaluate(()=>show('mov'));await p.waitForSelector('#mpMov',{state:'visible'})});await p.tap('#mpMov');await p.tap('#mpModeD');await p.tap('#mpGrid button[data-k="15"]');
  ok(await p.evaluate(()=>sel==='2023-03-15'&&!$('mpDlg').open),'tocco: Movimenti › Giorno 15 → data 15/03/2023');
  ok(!p.errs.length,'tocco: nessun errore di pagina',p.errs);await p.ctx.close()}
 // 2. tastiera sul PC: Tab fino al titolo, Invio, frecce, Invio; Esc riporta il focus sul titolo
 {const p=await open(b,{viewport:{width:1366,height:800}});
  await p.focus('#mpHome');await p.keyboard.press('Enter');
  let s=await p.evaluate(()=>({open:$('mpDlg').open,k:document.activeElement.dataset.k}));ok(s.open&&s.k==='12','tastiera: Invio sul titolo apre i mesi con il focus su dicembre',s);
  await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');   // novembre → luglio
  s=await p.evaluate(()=>({open:$('mpDlg').open,t:$('monthLabel').textContent,f:document.activeElement.id}));
  ok(!s.open&&s.t==='Luglio 2026'&&s.f==='mpHome','tastiera: ← ↑ Invio → «Luglio 2026», il focus torna sul titolo',s);
  await p.keyboard.press('Space');await p.keyboard.press('Escape');
  s=await p.evaluate(()=>({open:$('mpDlg').open,f:document.activeElement.id,t:$('monthLabel').textContent}));ok(!s.open&&s.f==='mpHome'&&s.t==='Luglio 2026','tastiera: Spazio apre, Esc chiude senza cambiare mese',s);
  // anno senza dati (2015): mesi tutti «—», si può scegliere
  await p.evaluate(()=>openMP($('mpHome')));for(let i=0;i<11;i++)await p.click('#mpPrev');
  s=await p.evaluate(()=>({y:$('mpYearTxt').textContent,none:[...document.querySelectorAll('#mpGrid small')].every(x=>x.textContent==='—')}));
  ok(s.y==='2015'&&s.none,'anno senza dati (2015): 12 mesi con «—»',s);
  await p.click('#mpGrid button[data-k="2"]');s=await p.evaluate(()=>({t:$('monthLabel').textContent,tot:$('tot').textContent}));
  ok(s.t==='Febbraio 2015'&&/^0,00/.test(s.tot),'anno senza dati: febbraio 2015 si apre (spese 0,00 €)',s);
  ok(!p.errs.length,'tastiera: nessun errore di pagina',p.errs);await p.ctx.close()}
 // 3. app vuota: selettore, anni e giorni senza errori
 {const p=await open(b,{...devices['Pixel 7']},{data:'vuota'});
  await p.tap('#mpHome');await p.tap('#mpYearBtn');
  const s=await p.evaluate(()=>{const n=document.querySelectorAll('#mpGrid button').length,all=[...document.querySelectorAll('#mpGrid small')].every(x=>x.textContent==='—');$('mpYearBtn').click();$('mpModeD').click();return{n,all,days:document.querySelectorAll('#mpGrid button').length}});
  ok(s.n>=4&&s.n%4===0&&s.all&&s.days===31,'app vuota: anni a righe di 4 tutti «—», dicembre con 31 giorni',s);
  ok(!p.errs.length,'app vuota: nessun errore di pagina',p.errs);await p.ctx.close()}
 // 4. testo «Molto grande» sul telefono stretto
 for(const w of[360,375]){const p=await open(b,{...devices['Pixel 7'],viewport:{width:w,height:780}},{scale:1.22,theme:w===360?'dark':'light'});
  for(const mo of['12','09']){await p.evaluate(mo=>setSel('2026-'+mo+'-01'),mo);
    const r=await p.evaluate(()=>{const t=e=>Math.round($(e).getBoundingClientRect().top),R=e=>$(e).getBoundingClientRect();
      return{prev:t('prevM'),next:t('nextM'),oggi:t('btnToday'),gapOk:R('mpHome').right<=R('nextM').left+1,nav:Math.round(R('prevM').height)}});
    ok(Math.abs(r.oggi-r.prev)<=6&&r.next===r.prev&&r.gapOk,`${w} px testo molto grande, mese ${mo}: «Oggi» sulla riga del mese, il titolo non tocca ›`,r)}
  const tap=await p.evaluate(()=>['prevM','nextM','btnToday'].map(id=>{const r=$(id).getBoundingClientRect();return Math.min(r.width,r.height)}));
  ok(tap.every(v=>v>=43.5),`${w} px: frecce e «Oggi» almeno 44 px veri`,tap);
  await p.evaluate(()=>setSel('2026-12-01'));await p.tap('#mpHome');await p.tap('#mpModeD');
  const yr=await p.evaluate(()=>{const s=$('mpYearTxt');return{t:s.textContent,cut:s.scrollWidth>s.clientWidth+1}});
  ok(yr.t==='Dicembre 2026'&&!yr.cut,`${w} px testo molto grande: «Dicembre 2026» intero nel selettore`,yr);
  await p.keyboard.press('Escape');
  for(const t of['mov','dati']){await p.evaluate(t=>{state.meta.lastBackupAt=null;show(t);renderBackupBadge()},t);
    const h=await p.evaluate(()=>{const h=$('pageTitle');return{t:h.textContent,cut:h.scrollWidth>h.clientWidth+1,vis:!!h.getClientRects().length}});
    ok(h.vis&&!h.cut&&h.t.length>5,`${w} px testo molto grande: titolo della scheda «${t}» intero anche col promemoria giallo del backup`,h)}
  const bb=await p.evaluate(()=>{show('mov');const b=$('backupBadge');return{cls:b.className,vis:!!b.getClientRects().length,name:b.textContent.trim()}});
  ok(bb.vis&&/warn/.test(bb.cls)&&/backup/.test(bb.name),`${w} px: in Movimenti il promemoria giallo resta (solo «⚠», stesso pulsante e stesso nome)`,bb);
  ok(!p.errs.length,`${w} px: nessun errore di pagina`,p.errs);await p.ctx.close()}
 // 5. Analisi › Domande: budget a 0 € nascosti, frasi
 {const p=await open(b,{...devices['Pixel 7']});
  const r=await p.evaluate(()=>{show('dom');const rows=[...document.querySelectorAll('#dqBudList [data-e2-bud], #dqBudList .budRow, #dqBudList .e2Bud')].map(x=>x.textContent);
    const html=$('dqBudList').innerHTML,txt=$('dqBudList').textContent,zero=budItems().filter(x=>!anaShow(x.v)&&budState(x,true).k!=='over'&&budState(x,true).k!=='risk').map(x=>x.nm);
    return{zero,shown:zero.filter(n=>[...document.querySelectorAll('#dqBudList b')].some(bb=>bb.textContent.trim()===n)),hint:/non (compare|compaiono) qui/.test(txt),ideas:[...document.querySelectorAll('#dqSaveList .e2IdV, .e2IdV')].map(x=>x.textContent)}});
  ok(r.zero.length>0&&r.shown.length===0&&r.hint,'Domande: i budget con 0 € nel mese non compaiono e una riga lo spiega',r);
  ok(r.ideas.length>0&&r.ideas.every(t=>!/−/.test(t)&&/da risparmiare/.test(t)),'Domande › «Dove posso risparmiare?»: cifra senza segno meno, «da risparmiare»',r.ideas);
  const art=await p.evaluate(()=>[artI(8),artI(11),artI(80),artI('8,50 €'),artI('11,00 €'),artI(5),artI(1),artI(18),artI('1.100,00 €'),artI(110)].join(','));
  ok(art==='gli,gli,gli,gli,gli,i,i,i,i,i','articolo: «gli 8 / gli 11 / gli 80», «i 5 / i 18 / i 110»',art);
  // mese futuro con 8 budget: «gli 8 budget sono ancora tutti da usare»
  const f=await p.evaluate(()=>{const n=budItems().length;let add=0;for(const c of state.cats){if(budItems().length>=8)break;if(!state.budgets[c]&&!state.catGroup?.[c]){state.budgets[c]=10;add++}}idxValid=false;render();setSel('2027-03-01');show('dom');return{n:budItems().length,head:$('dqBudHead').textContent,list:$('dqBudList').textContent}});
  ok(f.n===8&&(/gli 8 budget/.test(f.head+f.list)&&!/\bi 8 budget/.test(f.head+f.list)),'mese futuro: «gli 8 budget» (non «i 8»)',f);
  ok(!p.errs.length,'Analisi: nessun errore di pagina',p.errs);await p.ctx.close()}
 // 6. Movimenti: misure di riserva = contenuto vero delle righe (B5-3)
 {const p=await open(b,{...devices['Pixel 7']});
  const r=await p.evaluate(async()=>{show('mov');await new Promise(r=>setTimeout(r,200));const m=(sel)=>{const e=document.querySelector(sel),s=getComputedStyle(e);
      return{cis:s.containIntrinsicHeight||s.containIntrinsicBlockSize,content:e.getBoundingClientRect().height-parseFloat(s.paddingTop)-parseFloat(s.paddingBottom)-parseFloat(s.borderTopWidth)-parseFloat(s.borderBottomWidth)}};
    return{it:m('#moves>.item'),dh:m('#moves>.dayHead')}});
  const n=x=>parseFloat(String(x.cis).replace('auto',''));
  ok(Math.abs(n(r.it)-r.it.content)<=3&&Math.abs(n(r.dh)-r.dh.content)<=3,'Movimenti: misura di riserva delle righe ≈ altezza vera del contenuto (riga e intestazione del giorno)',r);
  await p.ctx.close()}
 // 8. scelte dell'utente 72: «Altre entrate» in Movimenti (intera a 375 px testo molto grande, chiaro e scuro)
 for(const th of['light','dark']){const p=await open(b,{...devices['Pixel 7'],viewport:{width:375,height:780}},{scale:1.22,theme:th});
  const r=await p.evaluate(()=>{show('mov');const s=$('msInc').previousElementSibling;return{t:s.textContent,cut:s.scrollWidth>s.clientWidth+1||s.getBoundingClientRect().right>s.parentElement.getBoundingClientRect().right+1,v:$('msInc').textContent,want:(v=>Math.abs(v)>=1000?euroInt(v):euro(v))(sum(incMonth()))}});
  ok(r.t==='Altre entrate'&&!r.cut&&r.v===r.want,`Movimenti: casella «Altre entrate» intera (375 px, testo molto grande, ${th}), stesso valore di prima`,r);await p.ctx.close()}
 // 9. spesa appena aggiunta in cima al suo giorno (anche dopo una modifica); totali invariati
 {const p=await open(b,{...devices['Pixel 7']});
  const n0=await p.evaluate(()=>{show('mov');window.__ids=()=>[...$('moves').querySelectorAll('.item[data-id]')].map(x=>x.dataset.id).filter(id=>state.expenses.find(e=>e.id===id&&e.date===todayStr()));return __ids().length});
  await p.evaluate(()=>openAdd(todayStr()));await p.waitForTimeout(300);await p.fill('#aAmount','4,50');await p.fill('#aNote','gelato g72');await p.click('#btnAdd');await p.waitForTimeout(600);
  const r=await p.evaluate(n0=>{show('mov');renderMoves();const ids=__ids,before={length:n0};
    const ne=state.expenses.find(e=>e.note==='gelato g72'),after=ids();
    // modifica di una spesa più vecchia dello stesso giorno: sale in cima
    const old=after[after.length-1];openEdit(old);$('mAmount')&&($('mAmount').value='7,77');saveExpense();renderMoves();const after2=ids();
    return{n0:before.length,first:after[0]===ne?.id,n1:after.length,top2:after2[0]===old,found:!!ne}},n0);
  ok(r.first&&r.n1===r.n0+1,'Movimenti: la spesa appena aggiunta è la prima del suo giorno',r);
  ok(r.top2,'Movimenti: una spesa dello stesso giorno appena modificata sale in cima',r);
  ok(!p.errs.length,'aggiunta e modifica: nessun errore di pagina',p.errs);await p.ctx.close()}
 // 10. selettore anche in Analisi › Grafici (Mese → mesi senza «Giorno»; Anno → anni; 12 mesi → testo) e nella scheda Anno
 for(const[nm,ctx,sc,th]of[['telefono',{...devices['Pixel 7']},1,'light'],['375 testo molto grande',{...devices['Pixel 7'],viewport:{width:375,height:780}},1.22,'dark'],['PC',{viewport:{width:1366,height:800}},1,'dark']]){
  const p=await open(b,ctx,{scale:sc,theme:th});const touch=nm!=='PC',hit=async s=>touch?p.tap(s):p.click(s);
  await p.evaluate(()=>{show('graf');gPer='m';renderGraphs();scrollTo(0,0)});
  await hit('#mpGraf');let s=await p.evaluate(()=>({open:$('mpDlg').open,day:!$('mpModeD').getClientRects().length,mode:MP.mode}));
  ok(s.open&&s.day&&s.mode==='m',`${nm}: Grafici › Mese, il titolo apre i mesi (senza «Giorno»)`,s);
  await hit('#mpYearBtn');await hit('#mpGrid button[data-k="2024"]');await hit('#mpGrid button[data-k="5"]');
  s=await p.evaluate(()=>({t:$('gLabel').textContent,open:$('mpDlg').open,tab:curTab}));ok(s.t==='Maggio 2024'&&!s.open&&s.tab==='graf',`${nm}: Grafici › anno 2024 → maggio → «Maggio 2024», resta in Grafici`,s);
  await p.evaluate(()=>$('gPeriod').querySelector('[data-p="y"]').click());await hit('#mpGraf');
  s=await p.evaluate(()=>({mode:MP.mode,n:document.querySelectorAll('#mpGrid button').length,seg:!$('mpModeM').getClientRects().length,title:$('mpTitle').textContent}));
  ok(s.mode==='y'&&s.n>=4&&s.seg,`${nm}: Grafici › Anno, il titolo apre l'elenco degli anni`,s);
  await hit('#mpGrid button[data-k="2023"]');s=await p.evaluate(()=>({t:$('gLabel').textContent,open:$('mpDlg').open}));ok(s.t==='2023'&&!s.open,`${nm}: Grafici › Anno → 2023`,s);
  await p.evaluate(()=>$('gPeriod').querySelector('[data-p="12"]').click());s=await p.evaluate(()=>({t:$('gLabel').textContent,btn:!!$('gLabel').querySelector('button'),arrows:$('gPrev').hidden}));
  ok(s.t==='Ultimi 12 mesi'&&!s.btn&&s.arrows,`${nm}: Grafici › 12 mesi: titolo semplice (periodo fisso fino a oggi, senza frecce)`,s);
  await p.evaluate(()=>{$('gPeriod').querySelector('[data-p="m"]').click();show('anno');scrollTo(0,0)});
  await hit('#mpAnno');await hit('#mpGrid button[data-k="2025"]');s=await p.evaluate(()=>({t:$('yearLabel').textContent,open:$('mpDlg').open,f:document.activeElement.id}));
  ok(s.t==='2025'&&!s.open,`${nm}: scheda Anno, tocco sull'anno → elenco → 2025`,s);
  await hit('#mpAnno');await hit('#mpToday');s=await p.evaluate(()=>$('yearLabel').textContent);ok(s==='2026',`${nm}: scheda Anno, «Anno in corso» → 2026`,s);
  // il titolo non va a capo lasciando sola la freccina
  const w=await p.evaluate(()=>{show('graf');renderGraphs();return['mpGraf','mpAnno'].map(id=>{const b=$(id);if(!b||!b.getClientRects().length)return true;const c=b.querySelector('.mpCaret').getBoundingClientRect(),e=b.querySelector('.mpEnd').getClientRects();return Math.abs(c.top-e[e.length-1].top)<12})});
  ok(w.every(Boolean),`${nm}: la freccina resta sulla riga dell'ultima parola`,w);
  ok(!p.errs.length,`${nm}: Grafici e Anno, nessun errore di pagina`,p.errs);await p.ctx.close()}
 // tastiera: Anno con Invio, frecce, Invio
 {const p=await open(b,{viewport:{width:1366,height:800}});await p.evaluate(()=>{show('anno')});await p.focus('#mpAnno');await p.keyboard.press('Enter');
  await p.keyboard.press('ArrowLeft');await p.keyboard.press('Enter');const s=await p.evaluate(()=>({t:$('yearLabel').textContent,f:document.activeElement.id}));
  ok(s.t==='2025'&&s.f==='mpAnno','tastiera: scheda Anno, Invio → ← → Invio = 2025, il focus torna sull\'anno',s);
  await p.evaluate(()=>{show('graf');gPer='m';renderGraphs()});await p.focus('#mpGraf');await p.keyboard.press('Enter');await p.keyboard.press('PageUp');await p.keyboard.press('Enter');
  const g=await p.evaluate(()=>$('gLabel').textContent);ok(/2025|2024/.test(g),'tastiera: Grafici › Mese, Pagina su = anno prima',g);await p.ctx.close()}
 // app vuota: Grafici e Anno
 {const p=await open(b,{...devices['Pixel 7']},{data:'vuota'});await p.evaluate(()=>{show('anno')});await p.tap('#mpAnno');
  const s=await p.evaluate(()=>[...document.querySelectorAll('#mpGrid small')].every(x=>x.textContent==='—'));await p.tap('#mpClose');
  await p.evaluate(()=>{show('graf');gPer='m';renderGraphs()});await p.tap('#mpGraf');await p.tap('#mpGrid button[data-k="1"]');
  ok(s&&!p.errs.length&&await p.evaluate(()=>$('gLabel').textContent==='Gennaio 2026'),'app vuota: Anno e Grafici, selettore senza errori',p.errs);await p.ctx.close()}
 // 7. CSS: nessuna regola rovinata nell'unione
 {const css=fs.readFileSync(APP,'utf8');
  ok(/@media\(prefers-reduced-motion:reduce\)\{h2 \.mpBtn \.mpCaret,\.mpYear \.mpCaret\{transition:none\}\}/.test(css),'CSS: regola «meno animazioni» del selettore corretta');
  ok(css.indexOf('<nav')<css.indexOf('<main'),'menu (nav) prima del contenuto (main)')}
 await b.close();console.log(bad?`FALLITI: ${bad}`:'TUTTO OK');process.exit(bad?1:0)})();
