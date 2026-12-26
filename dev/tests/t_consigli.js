// «Avvisi e consigli» memorizzati: devono essere sempre uguali a quelli ricalcolati da zero (dati inventati, ~11.000 spese).
// Dopo ogni azione (spesa aggiunta, budget cambiato, consiglio nascosto, cambio di mese, sincronizzazione simulata) confronta.
const {chromium,openApp}=require('./lib'),{gen}=require('./gen');
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
  const p=await openApp(b);
  await p.evaluate(async d=>{state=normalize(d);idxValid=false;show('dash');render()},gen());
  const cmp=()=>p.evaluate(()=>{show('dash');renderTips();const shown=[...$('tipsList').querySelectorAll('p')].map(x=>x.textContent).join('§');
    const memo=(renderTips.tips||[]).map(t=>t.text).join('§');const k=renderTips.k;renderTips.k=null;renderTips();const fresh=(renderTips.tips||[]).map(t=>t.text).join('§');
    return{same:memo===fresh,n:(renderTips.tips||[]).length,shown:shown.length>0}});
  const steps=[
    ['apertura',()=>{}],
    ['ritorno alla Home',()=>{show('graf');show('dash')}],
    ['spesa grande aggiunta',()=>{state.expenses.push({id:'tX1',date:todayStr(),amount:480,category:'Ristorante',note:'cena',u:now()});idxValid=false;save()}],
    ['budget cambiato',()=>{const g=state.groups.find(g=>g.budget>0);g.budget=round2(g.budget/3);g.u=now();save()}],
    ['consiglio nascosto',()=>{const h=$('tipsList').querySelector('[data-tip-hide]');if(h)h.click()}],
    ['mese precedente e ritorno',()=>{m--;if(m<1){m=12;y--}render();m++;if(m>12){m=1;y++}render()}],
    ['stato sostituito (sincronizzazione)',()=>{state=mergeStates(structuredClone(state),structuredClone(state));idxValid=false;render()}],
    ['spesa eliminata',()=>{state.expenses=state.expenses.filter(e=>e.id!=='tX1');tombstone('tX1');idxValid=false;save()}],
  ];
  for(const[n,f]of steps){await p.evaluate(`(${f.toString()})()`);await p.waitForTimeout(150);const r=await cmp();ok(n+': memoria = calcolo da zero',r.same,`${r.n} consigli`)}
  // consigli rimandati di 60 ms dopo modifica ed eliminazione (scelta dell'utente): dopo l'attesa quelli MOSTRATI devono essere
  // uguali al calcolo da zero, anche se subito dopo il gesto si cambia scheda o mese (lettura della pagina senza ridisegnare)
  const dom=(wait)=>p.evaluate(async w=>{await new Promise(r=>setTimeout(r,w));const shown=$('tipsCard').hidden?'':[...$('tipsList').querySelectorAll('p')].map(x=>x.textContent).join('§');
    const save=[renderTips.k,renderTips.st,renderTips.tips,renderTips.acts,tipActs];renderTips.k=null;const tips=buildTips();[renderTips.k,renderTips.st,renderTips.tips,renderTips.acts,tipActs]=save;
    const d=document.createElement('div');const want=(tipsAll?tips:tips.slice(0,2))   /* design «E»: «Da guardare» mostra i primi 2 */.map(t=>{d.innerHTML=t.text;return d.textContent}).join('§');
    return{same:shown===want,curTab,n:tips.length}},wait);
  await p.evaluate(()=>{state.expenses.push({id:'tE1',date:todayStr(),amount:350,category:'Ristorante',note:'cena prova',u:now()},{id:'tE2',date:todayStr(),amount:260,category:'Ristorante',note:'cena prova 2',u:now()});idxValid=false;show('dash');save()});await p.waitForTimeout(150);
  const edit=v=>`openEdit('tE1');$('eAmount').value='${v}';saveExpense()`;
  const late=[
    ['spesa modificata (finestra Modifica)',`show('dash');${edit('900')}`,150],
    ['modifica e subito Analisi e ritorno',`show('dash');${edit('40')};show('graf');show('dash')`,150],
    ['modifica e subito mese precedente e ritorno',`show('dash');${edit('700')};goMonth(-1);goMonth(1)`,150],
    ['modifica da Movimenti e ritorno immediato alla Home',`show('mov');${edit('55')};show('dash')`,0],
    ['spesa eliminata dalla Home',`show('dash');removeItem('tE2',true)`,150],
    ['eliminata da Movimenti e ritorno immediato alla Home',`show('mov');removeItem('tE1',true);show('dash')`,0],
  ];
  for(const[n,f,w]of late){await p.evaluate(f);const r=await dom(w);ok(n+': consigli mostrati = calcolo da zero'+(w?' dopo '+w+' ms':' subito'),r.same,`${r.n} consigli, scheda ${r.curTab}`)}
  // velocità: ritorno alla Home con i consigli in memoria
  const t=await p.evaluate(()=>{const T=[];for(let i=0;i<8;i++){show('graf');const a=performance.now();show('dash');T.push(performance.now()-a)}T.sort((a,b)=>a-b);return T[4]});
  console.log('ritorno alla Home (mediana PC): '+t.toFixed(1)+' ms');
  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
  console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');await b.close();process.exit(fail?1:0)})();
