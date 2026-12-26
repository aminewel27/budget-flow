// Scelte dell'utente (2026.12.71), solo dati inventati:
// S1 Home sul telefono: un tocco sotto o tra le barrette della striscia apre il giorno più vicino al dito
// S2 tema scuro: «Da guardare» in ambra con bordo, «Non mi interessa» con cornice; tema chiaro invariato
const {chromium,openApp}=require('./lib');const {demo}=require('../guide/demo');
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const b=await chromium.launch();const p=await openApp(b,null,'Pixel 7');
 await p.evaluate(d=>{local.subLimSeen=1;local.orgAsked=1;local.migSalute=1;writeJSON(LOCAL_KEY,local);state=normalize(d);idxValid=false;save();render();document.querySelectorAll('dialog[open]').forEach(x=>x.close());show('dash');scrollTo(0,0)},demo());
 await p.waitForTimeout(400);
 const center=()=>p.evaluate(()=>{show('dash');$('mStrip').scrollIntoView({block:'center'})});
 await center();await p.waitForTimeout(300);
 const r=await p.evaluate(()=>{const bs=[...$('mStrip').querySelectorAll('button')];return bs.map(x=>{const q=x.getBoundingClientRect();return[q.left+q.width/2,q.bottom]})});
 for(const [d,dy] of [[5,6],[12,14],[20,-50]]){
   await center();await p.waitForTimeout(300);
   const [x,yb]=r[d-1];await p.touchscreen.tap(x,yb+dy);await p.waitForTimeout(300);
   const st=await p.evaluate(()=>[location.hash,sel]);
   ok(st[0]==='#/cal'&&st[1]==='2026-12-'+String(d).padStart(2,'0'),`S1 tocco a ${dy>0?dy+' px sotto':'sopra'} la barretta del giorno ${d} → calendario sul ${st[1]}`);
 }
 const bgL=await p.evaluate(()=>{show('dash');const e=document.querySelector('.tipItem.alert');return e&&getComputedStyle(e).backgroundColor});
 await p.evaluate(()=>{document.documentElement.dataset.theme='dark'});await p.waitForTimeout(100);
 const dk=await p.evaluate(()=>{const e=document.querySelector('.tipItem.alert'),g=e&&e.querySelector('.ta .ghost');return e&&[getComputedStyle(e).backgroundColor,getComputedStyle(e).boxShadow,getComputedStyle(g).boxShadow]});
 ok(dk&&dk[0]==='rgb(74, 61, 44)'&&/inset/.test(dk[1])&&/inset/.test(dk[2]),'S2 tema scuro: avviso ambra con bordo e «Non mi interessa» incorniciato '+JSON.stringify(dk));
 ok(bgL&&bgL!=='rgb(74, 61, 44)','S2 tema chiaro invariato ('+bgL+')');
 ok(!p.errs.length,'nessun errore nella pagina');
 await b.close();console.log(bad?`${bad} PROBLEMI`:'TUTTO OK');process.exit(bad?1:0)})();
