// T2: categoria eliminata, poi ripristino di un backup fatto prima (replaceAll) e sincronizzazione
const {chromium,openApp}=require('./lib');
(async()=>{const b=await chromium.launch();
for(const ver of ['app']){
  const p=await openApp(b,ver);
  const r=await p.evaluate(()=>{
    const out={};
    state.cats.push('Viaggi');stamp('cats','Viaggi');state.cats.push('Hobby');stamp('cats','Hobby');
    state.expenses.push({id:'v1',date:'2026-11-10',amount:120,category:'Viaggi',note:'treno',u:now()});
    const backup=JSON.parse(JSON.stringify(state));            // backup su file
    deleteCategory('Viaggi','Altro');deleteCategory('Hobby',null);   // poi elimina (Hobby senza spese)
    const gist=stable(shared(state));                           // il cloud conosce l'eliminazione
    replaceAll(backup);                                         // ripristino del backup
    out.dopoRipristino=['Viaggi','Hobby'].filter(c=>state.cats.includes(c));
    const remote=fromShared(JSON.parse(gist));state=mergeStates(state,remote);idxValid=false;buildIndex();
    out.dopoSync=['Viaggi','Hobby'].filter(c=>state.cats.includes(c));
    out.speseViaggi=state.expenses.filter(e=>e.category==='Viaggi').length;
    out.tendinaHaViaggi=catOptionsHtml?catOptionsHtml().includes('Viaggi'):null;
    let g=stable(shared(state)),n=0;for(let i=0;i<4;i++){const rm=fromShared(JSON.parse(g));state=mergeStates(state,rm);const mine=stable(shared(state));if(mine!==stable(shared(rm))){n++;g=mine}}
    out.patchSu4=n;
    // stessa cosa con «Ripristina dati di esempio» dopo aver eliminato «Extra»
    deleteCategory('Extra','Altro');const g2=stable(shared(state));
    replaceAll({expenses:demoExpenses()});out.demoHaExtra=state.cats.includes('Extra');
    state=mergeStates(state,fromShared(JSON.parse(g2)));idxValid=false;buildIndex();
    out.demoDopoSyncHaExtra=state.cats.includes('Extra');out.demoSpeseExtra=state.expenses.filter(e=>e.category==='Extra').length;
    return out;
  });
  console.log(ver,JSON.stringify(r),p.errs);await p.context().close();
}
await b.close()})();
