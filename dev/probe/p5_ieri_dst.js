// B1-5: dopo il passaggio all'ora legale (30/03/2026, 00:30) il pulsante dice «29 mar» invece di «ieri»
const {chromium,devices}=require('playwright');const path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
(async()=>{
  const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome'});const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-03-30T00:30:00+02:00'));
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(600);
  const t=await p.evaluate(()=>{$('aDate').value='2026-03-29';updAddBtn();return todayStr()+' → '+$('btnAdd').textContent});
  console.log(t);const bug=!/ieri/.test(t);console.log(bug?'BUG: la data di ieri non è riconosciuta':'OK');
  await b.close();process.exit(bug?1:0);
})();
