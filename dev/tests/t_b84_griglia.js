// 84·B griglia da 8: scala --sp-*, quota di spazi sulla griglia, bordi allineati (barra in alto, riquadri, menu), niente scorrimento di lato, «Compatta» più stretta. Esce con 1 se qualcosa non va.
const lib=require('./lib'),{chromium}=lib,fs=require('fs');let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
(async()=>{
  const s=fs.readFileSync(lib.APP,'utf8'),SC={};for(const m of s.matchAll(/(--sp-\w+):(\d+)px/g))SC[m[1]]=+m[2];
  ok(Object.keys(SC).length===9&&Object.values(SC).every(v=>v%4===0),'scala --sp-*: '+Object.values(SC).join(' '));
  const css=s.slice(s.indexOf('<style>'),s.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g,'').replace(/var\((--sp-\w+)\)/g,(m,a)=>SC[a]+'px');
  let t=0,g=0;for(const d of css.matchAll(/(?<![\w-])(?:(?:padding|margin)(?:-[a-z-]+)?|(?:row-|column-)?gap)\s*:\s*([^;}]+)/g))for(const v of d[1].matchAll(/(\d*\.?\d+)px\b/g)){if(+v[1]<=2)continue;t++;if(+v[1]%4===0)g++}
  ok(g/t>=.88,`spazi sulla griglia: ${(100*g/t).toFixed(1)}% (bordi e ritocchi da 1-2 px a parte)`);
  const b=await chromium.launch();
  for(const[w,h,mob]of[[412,839,1],[360,740,1],[1366,860,0],[1920,1000,0]]){
    const c=await b.newContext({viewport:{width:w,height:h},isMobile:!!mob,hasTouch:!!mob,locale:'it-IT',timezoneId:'Europe/Rome'}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
    await p.goto('file://'+lib.APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(500);
    const r=await p.evaluate(()=>{local.tourDone=1;document.querySelectorAll('dialog[open]').forEach(d=>d.close());const o=[];
      for(const t of['dash','mov','cal','graf','anno','budget','dati']){show(t);const cs=[...document.querySelectorAll('main .tab.active>.card')].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect());
        const H=document.querySelector('header.top'),hr=H.getBoundingClientRect(),hs=getComputedStyle(H),N=document.querySelector('nav.tabs'),ns=getComputedStyle(N);
        o.push({t,l:Math.min(...cs.map(x=>x.left)),r:Math.max(...cs.map(x=>x.right)),hl:hr.left+parseFloat(hs.paddingLeft),hr:hr.right-parseFloat(hs.paddingRight),nl:parseFloat(ns.paddingLeft),ox:document.documentElement.scrollWidth-innerWidth})}
      return o});
    for(const x of r)if(isFinite(x.l)){const a=Math.abs(x.l-x.hl)<=1&&Math.abs(x.r-x.hr)<=1&&(!mob||Math.abs(x.nl-x.l)<=1)&&x.ox<=0;ok(a,`${w} ${x.t}: riquadri ${x.l.toFixed(0)}…${x.r.toFixed(0)}, barra ${x.hl.toFixed(0)}…${x.hr.toFixed(0)}, menu ${x.nl}, di lato ${x.ox}`)}
    const d=await p.evaluate(()=>{show('dati');const e=document.querySelector('#dati>.card'),q=()=>parseFloat(getComputedStyle(e).paddingTop),h=document.documentElement,a=q(),v=h.dataset.density;h.dataset.density='compact';const z=q();if(v===undefined)delete h.dataset.density;else h.dataset.density=v;return[a,z]});
    ok(d[1]<d[0],`${w} «Compatta» più stretta: ${d[0]} → ${d[1]}`);ok(!errs.length,`${w} nessun errore ${errs}`);await c.close()}
  await b.close();console.log(bad?`${bad} FALLITI`:'TUTTO OK');process.exit(bad?1:0)})();
