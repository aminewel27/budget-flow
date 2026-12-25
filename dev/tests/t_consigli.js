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
  // velocità: ritorno alla Home con i consigli in memoria
  const t=await p.evaluate(()=>{const T=[];for(let i=0;i<8;i++){show('graf');const a=performance.now();show('dash');T.push(performance.now()-a)}T.sort((a,b)=>a-b);return T[4]});
  console.log('ritorno alla Home (mediana PC): '+t.toFixed(1)+' ms');
  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
  console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');await b.close();process.exit(fail?1:0)})();
