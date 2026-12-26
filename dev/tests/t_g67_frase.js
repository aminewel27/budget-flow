// Giudice 67 (design «E»): frase sotto «Oggi puoi spendere» nei casi limite, schede di «In arrivo» non tagliate,
// riquadro «Il mese giorno per giorno» (striscia e stipendio) sotto il riquadro blu, casella «Nel mese». Solo dati INVENTATI.
const {chromium,devices}=require('./lib'),path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
  const open=async(when,dev='Pixel 7')=>{const c=await b.newContext(typeof dev==='string'?devices[dev]:dev);const p=await c.newPage();await p.clock.setFixedTime(new Date(when));
    p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto('file://'+APP);
    await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(800);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});return p};
  const base=()=>{state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];
    state.cats=['Affitto','Supermercato','Bar','Luce','Internet'];};
  // 1) solo una spesa fissa (affitto ricorrente), nessuno storico: niente «sotto i 0 € al giorno»
  let p=await open('2026-12-20T12:00:00');
  let r=await p.evaluate(b=>{eval(b)();state.salary={'2026-12':2000};state.recurring=[{id:'ra',day:5,amount:700,category:'Affitto',note:'affitto',start:'2026-01',end:'',u:1}];
    state.expenses=[{id:'r_ra_2026-12',date:'2026-12-05',amount:700,category:'Affitto',note:'affitto',rec:1,u:1}];idxValid=false;render();
    const a=dailyAllowance();return{sub:$('heroSub').textContent,big:$('saldoBig').textContent,want:euro(a.left),per:euroInt(Math.floor(a.perDay))}},'('+base+')');
  ok('Solo spese fisse: cifra = dailyAllowance',r.big===r.want,r.big+' / '+r.want);
  ok('Solo spese fisse: niente «sotto i 0 €», frase sulla quota del giorno',!/sotto i 0/.test(r.sub)&&r.sub.includes('Resta sotto i '+r.per),r.sub);
  await p.context().close();
  // 2) ultimo giorno del mese: niente «se resti sotto i … al giorno»
  p=await open('2026-12-31T18:00:00');
  r=await p.evaluate(b=>{eval(b)();state.salary={'2026-12':2000,'2026-11':2000};let i=0;
    for(let d=1;d<=30;d++)state.expenses.push({id:'s'+(i++),date:'2026-12-'+String(d).padStart(2,'0'),amount:20,category:'Supermercato',note:'spesa',u:1});
    for(let d=1;d<=30;d++)state.expenses.push({id:'n'+(i++),date:'2026-11-'+String(d).padStart(2,'0'),amount:25,category:'Supermercato',note:'spesa',u:1});
    idxValid=false;render();const a=dailyAllowance();return{sub:$('heroSub').textContent,big:$('saldoBig').textContent,want:euro(a.left),days:a.daysLeft}},'('+base+')');
  ok('Ultimo giorno: cifra = dailyAllowance',r.big===r.want&&r.days===1,r.big+' / '+r.want);
  ok('Ultimo giorno: frase senza «al giorno»',/ultimo giorno del mese/.test(r.sub)&&!/al giorno/.test(r.sub),r.sub);
  await p.context().close();
  // 3) «In arrivo»: date e nomi lunghi non tagliati sui telefoni stretti
  for(const dev of[{viewport:{width:360,height:740},isMobile:true,hasTouch:true},'Pixel 7','iPhone 13']){
    p=await open('2026-12-20T12:00:00',dev);
    r=await p.evaluate(b=>{eval(b)();state.salary={'2026-12':2000};state.recurring=[{id:'rl',day:23,amount:58,category:'Luce',note:'bolletta luce di casa',start:'2026-01',end:'',u:1},{id:'ri',day:26,amount:29.9,category:'Internet',note:'fibra',start:'2026-01',end:'',u:1}];
      idxValid=false;render();return[...document.querySelectorAll('#upList .when,#upList .t')].filter(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+2).map(e=>e.textContent)},'('+base+')');
    ok(`In arrivo (${typeof dev==='string'?dev:'360 px'}): nessuna data o nome tagliato`,!r.length,r.join(', '));
    ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));await p.context().close()}
  // 4) riquadro «Il mese giorno per giorno» sotto il riquadro blu: striscia e stipendio, spostabile ma non nascondibile; casella «Nel mese»
  p=await open('2026-12-20T12:00:00');
  r=await p.evaluate(b=>{eval(b)();state.salary={'2026-12':2000};state.recurring=[{id:'rl',day:23,amount:58,category:'Luce',note:'bolletta luce',start:'2026-01',end:'',u:1}];
    state.expenses=[{id:'x1',date:'2026-12-03',amount:40,category:'Supermercato',note:'spesa',u:1}];idxValid=false;show('dash');render();
    const hero=document.querySelector('#dash .hero'),mc=$('monthCard'),o={};
    o.inHero=!!hero.querySelector('#mStrip,#salary');o.inCard=!!mc.querySelector('#mStrip')&&!!mc.querySelector('#salary')&&mc.querySelectorAll('#mStrip button').length===31;
    o.after=mc.getBoundingClientRect().top>=hero.getBoundingClientRect().bottom&&[...document.querySelectorAll('#dash>.card:not(.hero)')].filter(e=>e.getClientRects().length).sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)[0]===mc;
    o.lbl=$('htUpL').textContent;o.val=$('htUp').textContent;o.want=euro(round2(recLeft()));
    const L=dashLayout();saveDash({order:L.order,off:[...L.off,'monthCard']});o.stillOn=!mc.classList.contains('blkOff')&&!dashLayout().off.includes('monthCard')&&mc.getClientRects().length>0;
    // ordinabile: in fondo e di nuovo in cima
    const L2=dashLayout();saveDash({order:[...L2.order.filter(k=>k!=='monthCard'),'monthCard'],off:L2.off});o.moved=+mc.style.order===dashLayout().order.length;
    const L3=dashLayout();saveDash({order:['monthCard',...L3.order.filter(k=>k!=='monthCard')],off:L3.off});
    // stipendio: si cambia dal campo come prima
    const s=$('salary');s.value='2.345,50';s.dispatchEvent(new Event('change',{bubbles:true}));o.sal=state.salary['2026-12'];o.inc=$('htInc').title;
    goMonth(-1);o.prevSal=$('salary').value;o.prevStrip=mc.querySelectorAll('#mStrip button').length;goMonth(1);
    return o},'('+base+')');
  ok('Striscia e stipendio fuori dal riquadro blu, nel riquadro subito sotto',!r.inHero&&r.inCard&&r.after,JSON.stringify(r));
  ok('Casella del riquadro blu «Nel mese» con lo stesso calcolo',r.lbl==='Nel mese'&&r.val===r.want,r.lbl+' '+r.val+' / '+r.want);
  ok('Il riquadro con lo stipendio non si nasconde, ma si sposta',r.stillOn&&r.moved,JSON.stringify(r));
  ok('Stipendio salvato dal campo come prima (e mese precedente)',r.sal===2345.5&&/2\.345,50/.test(r.inc)&&r.prevStrip===30,`${r.sal} ${r.inc} nov:${r.prevSal}`);
  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));await p.context().close();
  console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');await b.close();process.exit(fail?1:0)})();
