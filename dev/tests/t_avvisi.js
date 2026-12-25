// T8: gruppo «Altre spese» con budget + categoria senza gruppo «Altre spese» con budget: come appaiono gli avvisi del mese?
const {chromium,openApp}=require('./lib');
(async()=>{const b=await chromium.launch();
for(const ver of ['app']){
  const p=await openApp(b,ver);
  const r=await p.evaluate(()=>{const g=addGroup('Altre spese',{});g.budget=50;state.cats.push('Regali');setCatGroup('Regali',g.id);state.cats.push('Altre spese');state.budgets['Altre spese']=40;
    state.expenses.push({id:'a1',date:'2026-12-10',amount:90,category:'Altre spese',note:'x',u:now()},{id:'a2',date:'2026-12-11',amount:70,category:'Regali',note:'y',u:now()});idxValid=false;
    const s=monthSummary(2026,12);return{barre:s.cats.map(x=>x.c+'='+x.v),avvisi:s.over.map(x=>x.c+' '+x.v+'/'+x.b)}});
  console.log(ver,JSON.stringify(r),p.errs);await p.context().close();
}
await b.close()})();
