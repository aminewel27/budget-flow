// B1-4: ripristino di un backup e poi sincronizzazione: i mutui non seguono il backup (tornano quelli del cloud)
const {chromium,openApp}=require('../tests/lib');
(async()=>{
  const b=await chromium.launch();const p=await openApp(b);
  const r=await p.evaluate(()=>{
    const L=(id,name,P)=>({id,name,P,tan:2.5,n:120,start:'2025-01-10',fee:0,bank:0,ev:[],u:now()});
    state.loans=[L('lnA','Prestito auto prova',9000)];state.expenses=[{id:'eA',date:'2026-12-01',amount:10,category:state.cats[0],note:'x',u:now()}];save();
    const backup=JSON.parse(JSON.stringify(state));          // backup fatto oggi: c'è solo il prestito auto
    state.loans.push(L('lnB','Prestito sbagliato prova',5000));state.loans[0].P=1;state.loans[0].u=now();   // dopo: un prestito in più e uno modificato per sbaglio
    state.expenses.push({id:'eB',date:'2026-12-02',amount:20,category:state.cats[0],note:'y',u:now()});save();
    const cloud=normalize(JSON.parse(JSON.stringify(state)));   // il cloud ha già queste modifiche
    replaceAll(backup);                                         // ripristino del backup
    const afterRestore=state.loans.map(l=>l.name+' '+l.P);
    const merged=mergeStates(state,cloud);                      // prima sincronizzazione dopo il ripristino
    return{afterRestore,afterSync:merged.loans.map(l=>l.name+' '+l.P),expensesAfterSync:merged.expenses.map(e=>e.id)};
  });
  console.log(r);const bug=r.afterSync.length!==1||!/9000/.test(r.afterSync[0]);
  console.log(bug?'BUG: dopo la sincronizzazione i mutui non sono quelli del backup (le spese invece sì)':'OK');
  await b.close();process.exit(bug?1:0);
})();
