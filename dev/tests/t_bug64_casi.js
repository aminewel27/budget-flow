const {chromium,devices}=require('playwright');
(async()=>{const b=await chromium.launch();const c=await b.newContext(devices['Pixel 7']);let p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+(process.env.APP||require('path').resolve(__dirname,'../../index.html')));await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
await p.waitForTimeout(1200);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
const bars=async per=>{await p.evaluate(per=>{gPer=per;show('graf');renderGraphs()},per);return p.evaluate(()=>[...document.querySelectorAll('#gStoryBars .gsRow')].map(r=>r.textContent.replace(/\s+/g,' ').trim()).join(' | '))};
const cases={
 'variante maiuscole (extra)':async()=>{state.expenses.push({id:'v1',date:'2026-05-10',amount:300,category:'extra',note:'import',u:now()})},
 'categoria = nome del gruppo, senza gruppo':async()=>{state.cats.push('Altre spese');state.expenses.push({id:'v2',date:'2026-05-10',amount:300,category:'Altre spese',note:'import',u:now()})},
 'categoria fuori elenco collegata al gruppo':async()=>{state.catGroup['Spese varie']='g_altro';state.expenses.push({id:'v3',date:'2026-05-10',amount:300,category:'Spese varie',note:'import',u:now()})},
 'due gruppi «Altre spese»':async()=>{const g2=addGroup('Altre spese x',{});g2.name='Altre spese';state.cats.push('Regali');setCatGroup('Regali',g2.id);state.expenses.push({id:'v4',date:'2026-05-10',amount:300,category:'Regali',note:'x',u:now()})},
};
for(const [nm,fn] of Object.entries(cases)){
  const c2=await b.newContext(devices['Pixel 7']);p=await c2.newPage();await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+(process.env.APP||require('path').resolve(__dirname,'../../index.html')));await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(1200);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  await p.evaluate(`(async()=>{const g=addGroup('Per me',{});state.expenses.push({id:'z1',date:'2026-06-11',amount:60,category:'Extra',note:'libro',u:now()});await (${fn.toString()})();idxValid=false;save();await flushSave()})()`);
  const a=await bars('y');
  await p.evaluate(()=>{show('budget');openGroupDialog(state.groups.find(g=>g.name==='Per me'))});await p.waitForTimeout(200);
  await p.click('[data-gsub="Extra"]');await p.click('#grpForm .primary');await p.waitForTimeout(200);
  // le sottocategorie fuori elenco ora si vedono: sposto anche quelle collegate ad «Altre spese»
  const extra=await p.evaluate(()=>['Spese varie','Regali'].filter(c=>state.cats.includes(c)));
  if(extra.length){await p.evaluate(()=>{show('budget');openGroupDialog(state.groups.find(g=>g.name==='Per me'))});await p.waitForTimeout(200);for(const x of extra)await p.click(`[data-gsub="${x}"]`);await p.click('#grpForm .primary');await p.waitForTimeout(200)}
  const bb=await bars('y')+'  [spostate anche: '+extra.join(',')+']';
  console.log('### '+nm+'\n  prima: '+a+'\n  dopo:  '+bb);
}
console.log('errs',errs);await b.close()})();
