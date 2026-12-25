// T3: adoptCats con nomi strani, maiuscole, ricorrenti con categoria inesistente; scritture causate da stamp in buildIndex
const {chromium,openApp}=require('./lib');
(async()=>{const b=await chromium.launch();
for(const ver of ['app']){
  const p=await openApp(b,ver);
  const r=await p.evaluate(async()=>{
    const out={};const long='Spese '+'x'.repeat(90);
    const names=['extra','Extra ','   ','🎁 Regali','__proto__','constructor',long,'Altre spese','a"b<i>'];
    names.forEach((c,i)=>state.expenses.push({id:'w'+i,date:'2026-12-0'+(1+i%9),amount:10+i,category:c,note:'x',u:now()}));
    state.recurring.push({id:'rq1',day:3,amount:30,category:'Palestra',note:'abbonamento',start:'2026-01',end:'',u:now()});
    state.tomb['cat:Cancellata']=now();state.recurring.push({id:'rq2',day:4,amount:9,category:'Cancellata',note:'x',start:'2026-01',end:'',u:now()});
    const seq0=changeSeq,st0=JSON.stringify(state.stamps);
    idxValid=false;buildIndex();
    out.adottate=state.cats.filter(c=>names.includes(c)||c==='Palestra'||c==='Cancellata');
    out.doppioniMaiuscole=state.cats.filter(c=>sameCat(c,'extra')||c.trim()==='Extra');
    out.troppoLunghe=state.cats.filter(c=>c.length>40).map(c=>c.length);
    out.stampsCambiati=JSON.stringify(state.stamps)!==st0;out.persistChiamato=changeSeq!==seq0;
    // si può unire «extra» a «Extra» rinominando?
    out.rinominaExtraInExtra=renameCategory('extra','Extra')||'ok';
    // render ripetuti: stamps stabili?
    const st1=JSON.stringify(state.stamps);for(const t of['dash','graf','budget','list'])try{show(t)}catch(e){out.err=(out.err||'')+t+':'+e.message}
    idxValid=false;buildIndex();idxValid=false;buildIndex();
    out.stampsStabiliDopoRender=JSON.stringify(state.stamps)===st1;
    // la ricarica (normalize) cosa aggiunge?
    const n=normalize(JSON.parse(JSON.stringify(state)));out.dopoNormalize=n.cats.filter(c=>names.includes(c)||c==='Palestra'||c==='Cancellata'||c.startsWith('Spese x')).map(c=>c.length>20?c.slice(0,8)+'…('+c.length+')':JSON.stringify(c));
    out.bucketAltreSpese=bucketOf('Altre spese');
    return out;
  });
  console.log(ver,JSON.stringify(r,null,0),p.errs);await p.context().close();
}
await b.close()})();
