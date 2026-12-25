const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const errs=[];
for(const dev of ['Pixel 7','Desktop Chrome']){const c=await b.newContext(devices[dev]);const p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
p.on('pageerror',e=>errs.push(dev+': '+e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+(process.env.APP||require('path').resolve(__dirname,'../../index.html')));await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
await p.waitForTimeout(1200);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
await p.evaluate(async()=>{for(const [d,a] of [['2025-06-10',200],['2026-03-11',60],['2026-12-05',25]])state.expenses.push({id:'z'+d,date:d,amount:a,category:'Extra',note:'libro',u:now()});idxValid=false;save();await flushSave()});
for(const per of ['y','m']){await p.evaluate(per=>{gPer=per;show('graf');renderGraphs()},per);
 const bar=await p.evaluate(()=>[...document.querySelectorAll('#gStoryBars [data-gs-cat]')].find(r=>/Altre spese/.test(r.textContent)).textContent.replace(/\s+/g,' ').trim());
 await p.evaluate(()=>[...document.querySelectorAll('#gStoryBars [data-gs-cat]')].find(r=>/Altre spese/.test(r.textContent)).click());await p.waitForTimeout(200);
 const sm=await p.textContent('#movSummary');const hasBtn=await p.isVisible('[data-mov-all]');
 console.log(dev,per,'| barra:',bar,'| mov:',sm,'| bottone:',hasBtn);
 if(hasBtn){await p.click('[data-mov-all]');console.log('   dopo «tutto»:',await p.textContent('#movSummary'))}
 await p.evaluate(()=>{$('search').value='libro';renderMoves()});console.log('   ricerca:',await p.textContent('#movSummary'));await p.evaluate(()=>{$('search').value='';$('fCat').value='';renderMoves()});
}
// avviso categoria tornata
await p.evaluate(()=>{state.expenses.push({id:'q1',date:'2026-12-10',amount:9,category:'Fumetti',note:'',u:now()});idxValid=false;render()});await p.waitForTimeout(300);
console.log(dev,'toast:',await p.evaluate(()=>[...document.querySelectorAll('.toast, #toast')].map(t=>t.textContent.trim()).join(' / ')),'| in elenco:',await p.evaluate(()=>state.cats.includes('Fumetti')));
await p.reload();await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(800);
console.log(dev,'dopo ricarica toast:',await p.evaluate(()=>[...document.querySelectorAll('.toast, #toast')].map(t=>t.textContent.trim()).filter(Boolean).join(' / '))||'(nessuno)');
for(const t of ['dash','mov','graf','budget','anno','dati'])await p.evaluate(t=>show(t),t);
await c.close()}
console.log('errs',errs);await b.close()})();
