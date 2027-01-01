// 84 · Cambiare scheda subito dopo aver chiuso una finestra: resta la scheda scelta (prima, entro pochi millesimi, si tornava indietro)
const {chromium}=require('playwright'),path=require('path');
(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,t,x='')=>{console.log((c?'✓ ':'    FAIL ')+t+(c?'':'  '+x));if(!c)bad++};
const c=await b.newContext({viewport:{width:412,height:839},isMobile:true,hasTouch:true,locale:'it-IT',timezoneId:'Europe/Rome'}),p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.resolve(__dirname,'../../index.html'));await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
await p.waitForTimeout(900);await p.evaluate(()=>{local.tourDone=1;if($('tourDlg').open)$('tourDlg').close()});await p.waitForTimeout(400);
for(const[da,a]of[['dash','budget'],['budget','mov'],['mov','dash']]){const r=await p.evaluate(async([da,a])=>{const w=t=>new Promise(r=>setTimeout(r,t)),o=[];
  for(const ms of[0,1,2,3,4,6,8,30])for(let i=0;i<6;i++){show(da);await w(30);openAnnual(null);await w(50);document.querySelectorAll('dialog[open]').forEach(d=>d.close());if(ms)await w(ms);show(a);await w(110);
    if(curTab!==a||location.hash!=='#/'+a||DLGH.skip||DLGH.tab)o.push([ms,curTab,location.hash,DLGH.skip,DLGH.tab])}return o},[da,a]);ok(!r.length,`${da} → ${a}: 48 cambi, scheda e indirizzo giusti`,JSON.stringify(r.slice(0,4)))}
await p.evaluate(()=>{show('dash')});await p.waitForTimeout(80);await p.evaluate(()=>show('budget'));await p.waitForTimeout(80);await p.goBack();await p.waitForTimeout(150);ok(await p.evaluate(()=>curTab)==='dash','Indietro da Piani torna alla Home');
// 85 · il cursore iniziale non strappa il campo che stai già usando (prima il testo finiva nel nome); se non tocchi nulla arriva dove deve
for(const[n,ap,at,al]of[['mutuo','mutuo','lnName','lnP'],['pannello +','più','aAmount','aNote']]){
  const f=await p.evaluate(async([ap,at,al])=>{const w=t=>new Promise(r=>setTimeout(r,t)),chiudi=async()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());if(document.querySelector('.addSheet.open'))closeAdd();document.activeElement?.blur?.();await w(350)};
    (ap==='mutuo'?openLoan(null):openAdd());await w(600);const a=document.activeElement.id;await chiudi();(ap==='mutuo'?openLoan(null):openAdd());await w(15);$(al).focus();const mid=document.activeElement.id;await w(600);const b=document.activeElement.id;await chiudi();return{a,mid,b}},[ap,at,al]);
  ok(f.a===at&&(f.mid!==al||f.b===al),`${n}: cursore iniziale giusto e mai strappato`,JSON.stringify(f));if(f.mid!==al)console.log('   (nota: campo '+al+' non attivabile subito)')}
ok(!errs.length,'nessun errore',errs.join(' | '));await b.close();console.log(bad?'FALLITI: '+bad:'TUTTO OK');process.exit(bad?1:0)})();
