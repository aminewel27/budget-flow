// B1-1: una spesa ricorrente eliminata (mese saltato) ricompare dopo 400 giorni
const {chromium,devices}=require('playwright');const path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
(async()=>{
  const b=await chromium.launch();const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome'});const p=await c.newPage();
  p.on('dialog',d=>d.accept());const errs=[];p.on('pageerror',e=>errs.push(e.message));
  const open=async iso=>{await p.clock.setFixedTime(new Date(iso));await p.goto('file://'+APP);
    await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(600);
    await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()})};
  await open('2025-02-10T12:00:00');
  await p.evaluate(async()=>{state.expenses=[];state.recurring=[{id:'palestraX',day:5,amount:30,category:state.cats[0],note:'palestra prova',start:'2025-01',end:'',u:now()}];
    applyRecurring();save();removeItem('r_palestraX_2025-02',true);await flushSave()});
  const a=await p.evaluate(()=>state.expenses.filter(e=>e.rec==='palestraX').map(e=>e.date));
  await open('2026-04-01T12:00:00');   // 415 giorni dopo
  const r=await p.evaluate(()=>({feb2025:state.expenses.some(e=>e.id==='r_palestraX_2025-02'),n:state.expenses.filter(e=>e.rec==='palestraX').length}));
  console.log('dopo eliminazione (feb 2025):',a,'\n415 giorni dopo:',r,errs);
  console.log(r.feb2025?'BUG: la spesa di febbraio 2025 eliminata è ricomparsa':'OK: resta eliminata');
  await b.close();process.exit(r.feb2025?1:0);
})();
