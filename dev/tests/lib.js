// Funzioni comuni per i percorsi del critico B1 (solo dati inventati)
const {chromium,devices}=require('playwright');
const path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
async function boot(b){
  const c=await b.newContext(devices['Pixel 7']);const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});   // guida rapida segnata come vista: parte 900 ms dopo l'avvio, dopo la chiusura qui sotto (800 ms), e coprirebbe i clic
  await p.waitForTimeout(800);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  // dati sintetici puliti: due gruppi, spese 2025-2026
  await p.evaluate(()=>{
    state.expenses=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};
    state.cats=['Extra','Regali','Libri','Viaggi','Supermercato'];
    const ga=addGroup('Altre spese',{}),gp=addGroup('Per me',{}),gs=addGroup('Spesa',{});
    setCatGroup('Extra',ga.id);setCatGroup('Regali',ga.id);setCatGroup('Libri',gp.id);setCatGroup('Supermercato',gs.id);
    let i=0;const E=(d,a,c)=>state.expenses.push({id:'s'+(i++),date:d,amount:a,category:c,note:'prova '+c,u:now()});
    for(const mm of ['2025-11','2025-12','2026-02','2026-06','2026-11','2026-12']){E(mm+'-05',100,'Extra');E(mm+'-06',40,'Regali');E(mm+'-07',25,'Libri');E(mm+'-08',200,'Supermercato');E(mm+'-09',70,'Viaggi')}
    idxValid=false;save();render();
  });
  return p;
}
async function collect(p){
  return p.evaluate(()=>{
    const out={};const txt=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
    for(const per of ['m','y','12']){gPer=per;show('graf');renderGraphs();
      out['an_'+per]=Object.fromEntries([...document.querySelectorAll('#gStoryBars .gsRow')].map(r=>[txt(r.querySelector('.gsN')),txt(r.querySelector('b'))+(r.disabled?' [non toccabile]':'')]));
      out['an_'+per+'_tot']=txt($('gStoryTot'));}
    show('budget');renderBudget();
    out.piani=Object.fromEntries([...document.querySelectorAll('#budgetList .grpHead')].map(h=>[txt(h.querySelector('.nm b')),txt(h.querySelector('.spent'))]));
    out.pianiCats=[...document.querySelectorAll('#budgetList [data-budget]')].map(i=>i.dataset.budget).join(',');
    show("dash");render();renderCats();
    out.home=Object.fromEntries([...document.querySelectorAll('#catBreakdown .catRow')].map(r=>[txt(r.querySelector('.name')),txt(r.querySelector('b.num'))]));
    out.cats=state.cats.join(',');
    return out;
  });
}
// tocca la riga di «Dove vanno i soldi» e legge il riepilogo dei movimenti
async function tapBar(p,per,name){
  return p.evaluate(([per,name])=>{gPer=per;show('graf');renderGraphs();
    const r=[...document.querySelectorAll('#gStoryBars .gsRow')].find(r=>r.querySelector('.gsN').textContent.trim()===name);
    if(!r)return'(riga assente)';const bar=r.querySelector('b').textContent.trim();if(r.disabled)return bar+' → riga non toccabile';
    r.click();return `barra ${bar} → filtro «${$('fCat').value}» → ${$('movSummary').textContent}`},[per,name]);
}
// apertura semplice: dati di esempio, orologio fisso, guida chiusa (ver ignorato: resta per compatibilità)
async function openApp(b,ver,dev='Pixel 7'){
  const c=await b.newContext(devices[dev]);const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});   // guida rapida segnata come vista: parte 900 ms dopo l'avvio, dopo la chiusura qui sotto (800 ms), e coprirebbe i clic
  await p.waitForTimeout(800);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  return p;
}
module.exports={chromium,boot,collect,tapBar,openApp,APP,devices};
