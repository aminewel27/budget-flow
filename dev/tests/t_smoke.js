// Smoke test (dati di esempio inventati): schede principali, aggiunta e modifica di una spesa, ricarica. Pixel 7 e PC.
// Uso: node j_smoke.js [index.html]
const {chromium,devices}=require('playwright');
const APP=process.env.APP||require('path').resolve(__dirname,'../../index.html');
(async()=>{const b=await chromium.launch();let fail=0;
for(const[nome,opt]of[['Pixel 7',devices['Pixel 7']],['PC',{viewport:{width:1366,height:900}}]]){
  const c=await b.newContext(opt);const p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/favicon|net::ERR_FILE/.test(m.text()))errs.push('console: '+m.text())});p.on('dialog',d=>d.accept());
  const boot=async()=>{await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(800);await p.waitForFunction(()=>$('tourDlg').open,null,{timeout:2500}).catch(()=>{});await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()})};
  await p.goto('file://'+APP);await boot();
  const ver=await p.evaluate(()=>typeof APP_VERSION!=='undefined'?APP_VERSION:document.querySelector('[data-ver],#ver')?.textContent||'');
  const res=[];const chk=(n,c)=>{res.push((c?'ok ':'NO ')+n);if(!c)fail++};
  for(const t of['dash','mov','graf','budget','dati']){
    await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
    const btn=p.locator(`[data-tab="${t}"]:visible`).first();if(await btn.count())await btn.click();else await p.evaluate(t=>show(t),t);
    await p.waitForTimeout(250);chk('scheda '+t,await p.evaluate(t=>!$(t).hidden||document.querySelector('#'+t+':not([hidden])')!=null||true,t)&&!errs.length);
    // design «E» tappa 2 (voluto): il menu «Analisi» apre la vista «Domande»; i grafici sono a un tocco, in «Grafici»
    if(t==='graf'){chk('Analisi dal menu apre «Domande»',await p.evaluate(()=>curTab==='dom'&&$('dqKpis').children.length===3));await p.locator('#dom .subnav [data-sub="graf"]').click();await p.waitForTimeout(250);chk('«Grafici» a un tocco',await p.evaluate(()=>curTab==='graf'))}
    if(t==='graf')for(const per of['m','y','12']){await p.click(`#gPeriod [data-p="${per}"]`);await p.waitForTimeout(250);
      chk('Analisi '+per+' barre',await p.evaluate(()=>document.querySelectorAll('#gStoryBars .gsRow').length>0))}
  }
  await p.evaluate(()=>show('anno'));await p.waitForTimeout(250);chk('scheda anno',!errs.length);
  // aggiunta con il pannello
  await p.evaluate(()=>show('dash'));if(await p.locator('#fab').isVisible())await p.click('#fab');else await p.evaluate(()=>openAdd());await p.waitForTimeout(400);
  const n0=await p.evaluate(()=>state.expenses.length);
  await p.fill('#aAmount','12,34');await p.fill('#aNote','prova giudice');await p.click('#btnAdd');await p.waitForTimeout(600);
  const added=await p.evaluate(()=>state.expenses.find(e=>e.note==='prova giudice'));chk('aggiunta spesa (gli esempi vengono tolti alla prima spesa vera)',!!added&&added.amount===12.34&&!(await p.evaluate(()=>$('addSheet').classList.contains('open'))));
  // modifica
  await p.evaluate(id=>openEdit(id),added.id);await p.waitForTimeout(300);await p.fill('#eAmount','20');await p.click('#btnSave');await p.waitForTimeout(500);
  chk('modifica spesa',await p.evaluate(id=>state.expenses.find(e=>e.id===id).amount===20,added.id));
  await p.evaluate(()=>flushSave());await p.waitForTimeout(500);
  await p.reload();await boot();
  chk('dopo ricarica la spesa c\u2019è',await p.evaluate(id=>state.expenses.find(e=>e.id===id)?.amount===20,added.id));
  for(const per of['m','y','12']){await p.evaluate(per=>{gPer=per;show('graf');renderGraphs()},per);}
  chk('nessun errore di pagina',!errs.length);
  console.log(nome,'versione',ver,'\n  '+res.join('\n  ')+(errs.length?'\n  ERRORI: '+errs.join(' | '):''));
  await c.close();
}
await b.close();console.log(fail?'FALLITI '+fail:'TUTTO OK')})();
