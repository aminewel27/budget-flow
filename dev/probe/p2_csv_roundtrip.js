// B1-2: il CSV esportato dall'app, reimportato, perde le note
const {chromium,openApp}=require('../tests/lib');
(async()=>{
  const b=await chromium.launch();const p=await openApp(b);
  const r=await p.evaluate(async()=>{
    state.expenses=[{id:'x1',date:'2026-12-03',amount:12.5,category:state.cats[0],note:'Pizzeria Luna',u:now()},{id:'x2',date:'2026-12-04',amount:40,category:state.cats[1],note:'Benzina viaggio',u:now()}];
    state.incomes=[{id:'i1',date:'2026-12-01',amount:100,note:'Rimborso amico',u:now()}];state.salary={};idxValid=false;save();
    let csv='';const orig=window.download;window.download=(n,c)=>{csv=c};exportCsv();window.download=orig;
    // si cancella tutto e si reimporta il proprio CSV
    state.expenses=[];state.incomes=[];state.tomb={};idxValid=false;save();
    await startImport(new File([csv],'budget.csv',{type:'text/csv'}));
    return{map:imp.map,txs:imp.txs.map(t=>({date:t.date,amount:t.amount,kind:t.kind,note:t.note,cat:t.cat}))};
  });
  console.log(JSON.stringify(r,null,1));
  const lost=r.txs.some(t=>!t.note);console.log(lost?'BUG: note perse reimportando il CSV dell\'app':'OK: note conservate');
  await b.close();process.exit(lost?1:0);
})();
