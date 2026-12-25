// T1: rinomina su A mentre B (offline) usa ancora il vecchio nome; poi cicli di sincronizzazione simulati come in syncNow
const {chromium,openApp}=require('./lib');
(async()=>{const b=await chromium.launch();
for(const ver of ['app']){
  const p=await openApp(b,ver);
  const r=await p.evaluate(()=>{
    const out={};
    // base comune: gruppi «Altre spese» e «Per me», categoria Regali in Altre spese
    const gA=addGroup('Altre spese',{}),gP=addGroup('Per me',{});
    if(!state.cats.includes('Regali'))state.cats.push('Regali');stamp('cats','Regali');setCatGroup('Regali',gA.id);
    state.expenses.push({id:'r0',date:'2026-12-02',amount:50,category:'Regali',note:'base',u:now()});
    const B0=structuredClone(state);
    // dispositivo A: rinomina Regali -> Doni
    const A=structuredClone(B0);state=A;renameCategory('Regali','Doni');const Afin=structuredClone(state);
    // dispositivo B (offline, dopo): sposta Regali in «Per me» e aggiunge una spesa con Regali
    const B=structuredClone(B0);state=B;setCatGroup('Regali',gP.id);state.expenses.push({id:'r1',date:'2026-12-05',amount:80,category:'Regali',note:'offline',u:now()});const Bfin=structuredClone(state);
    // B riceve A (come syncNow: state=mergeStates(state,remote))
    const remoteA=fromShared(JSON.parse(stable(shared(Afin))));
    let M=mergeStates(Bfin,remoteA);
    state=M;idxValid=false;buildIndex();
    out.inCats=state.cats.includes('Regali');out.catGroup=state.catGroup['Regali']===gP.id?'Per me':state.catGroup['Regali'];
    out.bucket=bucketOf('Regali');
    // totale «Per me» nelle barre (bucketOf) contro budget di gruppo (groupSpent = groupCats)
    out.barPerMe=round2(expMonth(2026,12).filter(e=>bucketOf(e.category)==='Per me').reduce((a,e)=>a+e.amount,0));
    out.groupSpentPerMe=groupSpent(gP,2026,12);
    out.chipVisibile=groupCats(gP.id).includes('Regali');
    // cicli di sincronizzazione: gist <- mine se diverso (PATCH)
    let gist=stable(shared(state)),patches=0;
    for(let i=0;i<5;i++){const remote=fromShared(JSON.parse(gist));state=mergeStates(state,remote);idxValid=false;buildIndex();const mine=stable(shared(state));if(mine!==stable(shared(remote))){patches++;gist=mine}}
    out.patchSu5Sync=patches;
    // dopo ricarica (normalize)
    state=normalize(JSON.parse(JSON.stringify(state)));idxValid=false;buildIndex();out.dopoRicaricaInCats=state.cats.includes('Regali');
    return out;
  });
  console.log(ver,JSON.stringify(r),p.errs);await p.context().close();
}
await b.close()})();
