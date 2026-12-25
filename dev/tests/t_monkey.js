// T6: monkey test su categorie/gruppi/sincronizzazione. Invarianti controllate dopo ogni passo.
const {chromium,openApp}=require('./lib');
(async()=>{const b=await chromium.launch();
for(const ver of ['app']){
 for(const seed of [7,42,99]){
  const p=await openApp(b,ver);
  const r=await p.evaluate(seed=>{
    let s=seed;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)];
    const NAMES=['Regali','regali','Per me','Altre spese','Libri 📚','Extra','extra','Cinema','  Palestra ','Viaggi','Spesa','Hobby'];
    const viol={catNonInElenco:0,barreVsBudgetGruppo:0,doppioniMaiusc:0,errori:0},ex=[];
    toast=()=>{};   // niente toast
    let fork=null;const forkLife=[];
    const st=()=>state;
    for(let i=0;i<250;i++){
      const op=Math.floor(rnd()*10);
      try{
        if(op===0)addCategory(pick(NAMES));
        else if(op===1){const c=pick(state.cats),n=pick(NAMES);renameCategory(c,n)}
        else if(op===2&&state.cats.length>3){const c=pick(state.cats),to=pick(state.cats.filter(x=>x!==c));const used=state.expenses.some(e=>e.category===c)||state.recurring.some(r=>r.category===c);deleteCategory(c,used?to:null)}
        else if(op===3){const g=addGroup(pick(['Per me','Altre spese','Casa','Spesa']),{});setCatGroup(pick(state.cats),g.id);persist()}
        else if(op===4||op===5){state.expenses.push({id:'m'+i,date:'2026-12-'+String(1+Math.floor(rnd()*19)).padStart(2,'0'),amount:round2(rnd()*50+1),category:pick(state.cats),note:'m',u:now()});persist()}
        else if(op===6){if(!fork)fork=structuredClone(state);else{ // sul «secondo dispositivo»: usa una categoria e la sposta di gruppo
            const keep=state;state=fork;const c=pick(state.cats);state.expenses.push({id:'f'+i,date:'2026-12-15',amount:7,category:c,note:'f',u:now()});if(state.groups.length)setCatGroup(c,pick(state.groups).id);fork=state;state=keep}}
        else if(op===7&&fork){state=mergeStates(state,fromShared(JSON.parse(stable(shared(fork)))));fork=null}
        else if(op===8)state=normalize(JSON.parse(JSON.stringify(state)));
        else if(op===9&&state.groups.length){const g=pick(state.groups);g.name=pick(['Per me','Altre spese','Svago','Extra']);g.u=now();state=normalize(state)}
        idxValid=false;buildIndex();
        const cats=new Set(state.cats);
        if(state.expenses.some(e=>!cats.has(e.category))){viol.catNonInElenco++;if(ex.length<3)ex.push('passo '+i+' op'+op+': '+[...new Set(state.expenses.filter(e=>!cats.has(e.category)).map(e=>e.category))].join(','))}
        for(const g of state.groups){const bar=round2(expMonth(2026,12).filter(e=>bucketOf(e.category)===g.name).reduce((a,e)=>a+e.amount,0)),gs=groupSpent(g,2026,12);if(Math.abs(bar-gs)>.01){viol.barreVsBudgetGruppo++;if(ex.length<6)ex.push('passo '+i+' op'+op+' gruppo '+g.name+': barra '+bar+' budget '+gs);break}}
        if(state.cats.some((c,j)=>state.cats.some((d,k)=>k>j&&sameCat(c,d))))viol.doppioniMaiusc++;
      }catch(e){viol.errori++;if(ex.length<8)ex.push('errore op'+op+': '+e.message)}
    }
    return{viol,ex};
  },seed);
  console.log(ver,'seme',seed,JSON.stringify(r.viol),'\n   ',r.ex.join('\n    '),p.errs.slice(0,3));await p.context().close();
 }}
await b.close()})();
