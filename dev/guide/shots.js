// Rifà le schermate della guida che cambiano con le versioni (solo dati inventati).
// Uso: node dev/guide/shots.js [nome …]   → scrive in dev/guide/img/
// Le altre immagini in img/ sono le schermate delle versioni precedenti (anche quelle con dati di esempio).
const {chromium}=require('playwright'),path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),OUT=path.join(__dirname,'img');
const PHONE={locale:'it-IT',timezoneId:'Europe/Rome',viewport:{width:412,height:839},deviceScaleFactor:2,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36'};
async function open(b,opt=PHONE){
  const c=await b.newContext(opt),p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  p.on('pageerror',e=>console.error('errore pagina:',e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.waitForTimeout(900);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close();document.querySelectorAll('.toast').forEach(t=>t.remove())});
  return p;
}
// mutuo inventato: 120.000 € · TAN 3,10% · 300 rate · spese 1,50 € · prima rata 15/01/2025
const LOAN=()=>{state.loans=[{id:'lnDemo',icon:'🏠',name:'Mutuo casa',P:120000,tan:3.1,n:300,start:'2025-01-15',fee:1.5,ev:[],u:now()}];save();show('budget')};
const top=async(p,sel,off=70)=>{await p.evaluate(([s,o])=>{document.activeElement?.blur?.();const el=document.querySelector(s);scrollTo(0,el.getBoundingClientRect().top+scrollY-o)},[sel,off]);await p.waitForTimeout(300)};
const SCENES={
  mutuo:async b=>{const p=await open(b);await p.evaluate(LOAN);await p.waitForTimeout(400);await top(p,'#loanCard');return p},
  mutuo_versamento:async b=>{const p=await open(b);await p.evaluate(LOAN);await p.waitForTimeout(300);
    await p.click('[data-ln-simopen="lnDemo"]');await p.fill('[data-ln-sim="amt"][data-id="lnDemo"]','10000');
    await p.fill('[data-ln-sim="ym"][data-id="lnDemo"]','2027-01');await p.dispatchEvent('[data-ln-sim="ym"][data-id="lnDemo"]','input');
    await p.waitForTimeout(400);
    // il browser senza interfaccia scrive il mese in inglese: solo per la foto lo mostro come lo vede un telefono in italiano
    await p.evaluate(()=>{const el=document.querySelector('[data-ln-sim="ym"][data-id="lnDemo"]');el.type='text';el.value='gennaio 2027';document.activeElement.blur()});
    await top(p,'.lnSimBody',90);return p},
};
(async()=>{const b=await chromium.launch({args:['--lang=it-IT']}),want=process.argv.slice(2).length?process.argv.slice(2):Object.keys(SCENES);
  for(const n of want){const p=await SCENES[n](b);await p.screenshot({path:path.join(OUT,n+'.jpg'),type:'jpeg',quality:88});console.log('✓ img/'+n+'.jpg');await p.context().close()}
  await b.close()})();
