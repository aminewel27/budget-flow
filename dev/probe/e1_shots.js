// Screenshot del design «E» tappa 1 (dati inventati di gen.js). Uso: [V=pos] node dev/probe/e1_shots.js index.html cartella [tel,pc,ip13,s360,pc1920]
// V=pos: stipendio di dicembre 5.200 €, bolletta luce il 23, assicurazione il 28 e un regalo in programma il 27 (tutto inventato)
// uso: node shoot.js <index.html> <outdir> [tag]
const {chromium,devices}=require('playwright');const {gen}=require('../tests/gen.js');const fs=require('fs');
const APP=require('path').resolve(process.argv[2]),OUT=process.argv[3];fs.mkdirSync(OUT,{recursive:true});
const only=process.argv[4]||'';
(async()=>{const b=await chromium.launch();
 const confs=[['tel',{...devices['Pixel 7'],deviceScaleFactor:2}],['ip13',{...devices['iPhone 13'],deviceScaleFactor:2}],['s360',{viewport:{width:360,height:740},deviceScaleFactor:2,isMobile:true,hasTouch:true}],['pc',{viewport:{width:1280,height:800},deviceScaleFactor:2}],['pc1920',{viewport:{width:1920,height:1080},deviceScaleFactor:1}]];
 for(const [nm,dev] of confs){ if(only&&!only.split(',').includes(nm))continue;
  for(const theme of ['light','dark']){ if(nm!=='tel'&&nm!=='pc'&&theme==='dark')continue;
  for(const zoom of (nm==='tel'?[1,1.22]:[1])){ if(zoom!==1&&theme==='dark')continue;
  const c=await b.newContext(dev);const p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.addInitScript(v=>{window.__V=v},process.env.V||'');await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;local.subLimSeen=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(900);
  await p.evaluate(([d,theme,zoom])=>{if($('tourDlg').open)$('tourDlg').close();if(window.__V==='pos'){d.salary['2026-12']=5200;d.recurring.push({id:'rluc',day:23,amount:58,category:'Luce',note:'bolletta luce',start:'2026-12',end:'',u:1},{id:'rass',day:28,amount:39,category:'Varie',note:'assicurazione auto',start:'2026-12',end:'',u:1});d.expenses.push({id:'fut1',date:'2026-12-27',amount:40,category:'Regali',note:'regalo cena',u:1700000999999})}state=normalize(d);idxValid=false;
    local.theme=theme;if(zoom!==1)local.scale=String(zoom);try{applyTheme()}catch(e){}render();},[gen(),theme,zoom]);
  await p.waitForTimeout(600);
  const tg=`${nm}_${theme}${zoom!==1?'_z'+zoom:''}`;
  await p.screenshot({path:`${OUT}/${tg}_home.png`});
  if(nm==='tel'||nm==='pc')await p.screenshot({path:`${OUT}/${tg}_homefull.png`,fullPage:true});
  await p.evaluate(()=>{openAdd()});await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/${tg}_add.png`});await p.evaluate(()=>{$('addPanel').scrollTop=1e5});await p.waitForTimeout(200);await p.screenshot({path:`${OUT}/${tg}_add2.png`});
  await p.keyboard.press('Escape');await p.evaluate(()=>{try{closeAdd&&closeAdd()}catch(e){};const s=$('addSheet');if(s&&!s.hidden&&typeof closeSheet==='function')closeSheet()});await p.waitForTimeout(300);
  await p.evaluate(()=>show('mov'));await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/${tg}_mov.png`});
  if(errs.length)console.log(tg,'ERR',errs);
  await c.close();}}}
 await b.close()})();
