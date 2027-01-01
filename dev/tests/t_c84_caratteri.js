// 84·C: scala dei caratteri. Nessuna misura scritta a mano nel CSS, ≤8 passi, niente sotto 11 px, campi ≥16 px al tocco, nessun taglio degli importi lunghi a 360 px.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),DEMO=require('../guide/demo').demo();
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
const h=fs.readFileSync(APP,'utf8'),css=h.slice(h.indexOf('<style'),h.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g,'');
const raw=[...css.matchAll(/font-size *: *([^;}]+)/g)].map(m=>m[1].trim()).filter(v=>!/var\(--fs-\d\)|^0$|^inherit|pt$/.test(v));
ok(!raw.length,'nel CSS solo passi --fs-N '+raw.slice(0,5).join(' | '));
ok(new Set(css.match(/--fs-\d(?=:)/g)).size===8,'la scala ha 8 passi');
(async()=>{const b=await chromium.launch();try{for(const scale of ['1','1.22']){
  const c=await b.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true,locale:'it-IT',timezoneId:'Europe/Rome'}),p=await c.newPage();p.on('pageerror',e=>ok(false,'errore pagina: '+e.message));p.on('dialog',d=>d.accept());
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00'));await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(800);
  const D=JSON.parse(JSON.stringify(DEMO));D.expenses.forEach((e,i)=>{if(i%9===0)e.amount=12345.67});
  await p.evaluate(([d,s])=>{local.tourDone=1;local.subLimSeen=1;local.orgAsked=1;local.migSalute=1;local.scale=s;writeJSON(LOCAL_KEY,local);state=normalize(d);applyTheme();idxValid=false;save();document.querySelectorAll('dialog[open]').forEach(x=>x.close())},[D,scale]);
  const z=+scale,sizes=new Set,small=[],cut=[],inp=[];let over=0;
  for(const v of ['dash','mov','cal','graf','anno','budget','dati']){await p.evaluate(x=>show(x),v);await p.waitForTimeout(250);
    const r=await p.evaluate(()=>{const o={s:[],small:[],cut:[],inp:[],w:document.documentElement.scrollWidth-innerWidth};
      const W=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=W.nextNode()){const e=n.parentElement,t=n.data.trim();if(!t||!e.checkVisibility())continue;const f=parseFloat(getComputedStyle(e).fontSize);if(!f)continue;
        if(!(e instanceof SVGElement))o.s.push(f);o.small.push([f,t.slice(0,20)]);const a=e.closest('b,.amt,.big,.num');if(a&&/\d,\d\d €/.test(t)&&getComputedStyle(a).textOverflow==='ellipsis'&&a.scrollWidth>a.clientWidth+1)o.cut.push(t)}
      document.querySelectorAll('input:not([type=checkbox],[type=range],[type=radio],[type=file],[type=color]),select,textarea').forEach(e=>{if(e.checkVisibility()&&parseFloat(getComputedStyle(e).fontSize)<16)o.inp.push(e.id||e.className)});return o});
    r.s.forEach(x=>sizes.add(x));small.push(...r.small.filter(x=>x[0]*z<10.95));cut.push(...r.cut);inp.push(...r.inp);over=Math.max(over,r.w)}
  const tag='360 px, testo '+scale+': ';ok(sizes.size<=11,tag+sizes.size+' misure in pagina');ok(!small.length,tag+'niente sotto 11 px '+JSON.stringify(small.slice(0,3)));ok(!cut.length,tag+'importi interi '+cut.slice(0,3));ok(!inp.length,tag+'campi ≥16 px '+inp.slice(0,3));ok(over<=0,tag+'niente scorrimento di lato');await c.close()}
}finally{await b.close()}
console.log(bad?'ERRORI: '+bad:'TUTTO OK');process.exit(bad?1:0)})();
