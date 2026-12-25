// B1-3: la spesa ricorrente di dicembre pagata in anticipo (spostata al 30 novembre) viene "tenuta da parte" ancora a dicembre
const {chromium,openApp}=require('../tests/lib');
(async()=>{
  const b=await chromium.launch();const p=await openApp(b);   // oggi = 20/12/2026
  const r=await p.evaluate(()=>{
    const c=state.cats[0];state.expenses=[];state.incomes=[];state.goals=[];state.goalMoves=[];state.salary={'2026-12':2000};
    state.recurring=[{id:'affittoX',day:28,amount:600,category:c,note:'affitto prova',start:'2026-11',end:'',u:now()}];
    state.expenses.push({id:'r_affittoX_2026-12',date:'2026-11-30',amount:600,category:c,note:'affitto prova (anticipato)',u:now(),rec:'affittoX'});   // generata e poi spostata
    idxValid=false;applyRecurring();save();
    const a=dailyAllowance(),f=forecastFor(new Set([c]),5000);
    return{nDic:state.expenses.filter(e=>e.date.startsWith('2026-12')).length,ids:state.expenses.map(e=>e.id+' '+e.date),upcoming:a.upcoming,recLeft:recLeft(),fixedLeft:f.fixedLeft};
  });
  console.log(r);const bug=r.upcoming>0||r.recLeft>0||r.fixedLeft>0;
  console.log(bug?'BUG: l\'affitto già pagato è contato ancora come spesa fissa in arrivo':'OK');
  await b.close();process.exit(bug?1:0);
})();
