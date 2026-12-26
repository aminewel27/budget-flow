// Controlli dell'esperto A2 (2026.12.70: PC e tablet, coerenza del sistema di stile, accessibilità). Solo dati inventati (dev/guide/demo.js).
// Esce con 1 se qualcosa non va.
// A2-1 Home: «mese dopo» e «Oggi» accanto al nome del mese su PC e tablet · A2-2 riepilogo del mese 3+3 su tablet, 6 in fila su PC
// A2-3 variabili di raggi/ombre/anello/larghezza e «Angoli piccoli» seguiti dalle tessere interne · A2-4 contrasto AA (tutte le schede, 2 temi, PC e tablet)
// A2-5 tastiera: ogni elemento raggiunto col Tab ha l'anello di fuoco · A2-6 niente scorrimento orizzontale (1366, 1920, 2560, tablet 820 e 1180)
// A2-7 stampa con una finestra aperta = la finestra intera · A2-8 «Animazioni: No» = niente scorrimento animato · A2-9 grafici con testo alternativo
// A2-10 passaggio del mouse sui giorni della striscia, interruttori col cursore a mano · A2-11 CSS morto tolto
const lib=require('./lib'),{chromium}=lib,fs=require('fs'),path=require('path');
const {demo}=require('../guide/demo');
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
const DEMO=demo();
async function open(b,w,h,touch){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:!!touch,hasTouch:!!touch,locale:'it-IT',timezoneId:'Europe/Rome'});const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00'));p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+lib.APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;local.subLimSeen=1;local.orgAsked=1;local.migSalute=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(800);
  await p.evaluate(d=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());state=normalize(d);idxValid=false;save();render()},DEMO);
  await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'});   // i valori letti sono quelli finali
  return p;
}
const TABS=['dash','mov','graf','dom','budget','dati','anno','cal'];
// contrasto in pagina: colori anche nel formato color(srgb …) di color-mix
const CONTRAST=()=>{
  const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const rgb=s=>{cv.clearRect(0,0,1,1);cv.fillStyle='#000';cv.fillStyle=s;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;
    const a=(s.match(/\/\s*([\d.]+)\)$|rgba\([^)]*,\s*([\d.]+)\)$/)||[]);const al=a[1]||a[2];return[d[0],d[1],d[2],al!==undefined?+al:d[3]/255]};
  const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
  const blend=(f,k)=>[0,1,2].map(i=>f[i]*f[3]+k[i]*(1-f[3])).concat(1);
  const bg=el=>{const st=[];for(let e=el;e&&e.nodeType===1;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage!=='none')return null;const c=rgb(cs.backgroundColor);if(c[3]>0){st.push(c);if(c[3]>=1)break}}
    let col=rgb(getComputedStyle(document.body).backgroundColor);col[3]=1;for(let i=st.length-1;i>=0;i--)col=blend(st[i],col);return col};
  const out=[];
  for(const root of [document.querySelector('section.tab.active'),document.querySelector('header.top'),document.querySelector('nav.tabs')])for(const el of root.querySelectorAll('*')){
    if(!el.getClientRects().length||el.closest('[aria-hidden=true],button:disabled,.hero'))continue;
    if(![...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
    const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity<.5)continue;
    const k=bg(el);if(!k)continue;const f=blend(rgb(cs.color),k);const L1=lum(f),L2=lum(k);const cr=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
    const fs=parseFloat(cs.fontSize),big=fs>=24||(fs>=18.66&&+cs.fontWeight>=700);
    if(cr<(big?3:4.5)-.01)out.push(cr.toFixed(2)+' '+el.tagName+'.'+[...el.classList].join('.')+' «'+el.textContent.trim().slice(0,24)+'»')}
  return[...new Set(out)]};
(async()=>{const b=await chromium.launch();
 // ---- A2-1 Home: frecce del mese e «Oggi» vicini al nome (PC 1366, 1920 e tablet 820 e 1180)
 for(const [w,h,t] of [[1366,768],[1920,1080],[820,1180,1],[1180,820,1]]){const p=await open(b,w,h,t);
  const r=await p.evaluate(()=>{show('dash');const R=id=>$(id).getBoundingClientRect();const rg=document.createRange();rg.selectNodeContents($('monthLabel'));const l=rg.getBoundingClientRect()   /* il testo, non la casella che si allarga */,n=R('nextM'),o=R('btnToday'),pr=R('prevM');
    return{gap:Math.round(n.left-l.right),gapO:Math.round(o.left-n.right),same:Math.abs(n.top-pr.top)<2&&Math.abs(o.top+o.height/2-(n.top+n.height/2))<3,txt:$('monthLabel').textContent}});
  ok(r.gap>=0&&r.gap<=40&&r.gapO<=12&&r.same,`${w}×${h}: «${r.txt}» → freccia a ${r.gap}px, «Oggi» a ${r.gapO}px, stessa riga ${r.same}`);
  if(w===1366){ // nome del mese più lungo: non si sovrappone alle frecce
   const g=await p.evaluate(()=>{const xs=new Set();let min=1e9;for(let k=1;k<=12;k++){y=2026;m=k;render();const rg=document.createRange();rg.selectNodeContents($('monthLabel'));
     const n=$('nextM').getBoundingClientRect();xs.add(Math.round(n.left));min=Math.min(min,n.left-rg.getBoundingClientRect().right)}y=2026;m=12;render();return{xs:[...xs],min:Math.round(min)}});
   ok(g.xs.length===1&&g.min>=4,`${w}: la freccia «mese dopo» resta ferma in tutti i 12 mesi (x = ${g.xs.join(', ')}), mai sopra il nome (scarto minimo ${g.min}px)`)}
  ok(!p.errs.length,`${w}: nessun errore (${p.errs.join(' | ')})`);await p.context().close()}

 // ---- A2-2 riepilogo del mese: 6 caselle 3+3 su tablet, 6 in fila su PC
 for(const [w,h,t,exp] of [[820,1180,1,'3+3'],[1366,768,0,'6'],[1024,768,0,'6']]){const p=await open(b,w,h,t);
  const rows=await p.evaluate(()=>{openSummary(2026,10);const t=[...document.querySelectorAll('#sumDlg .sumGrid>*')].map(d=>Math.round(d.getBoundingClientRect().top));const n={};t.forEach(x=>n[x]=(n[x]||0)+1);return Object.values(n).join('+')});
  ok(rows===exp,`${w}px: riepilogo del mese, caselle ${rows} (atteso ${exp})`);await p.context().close()}

 // ---- A2-3 variabili del sistema di stile; con «Angoli piccoli» le tessere interne seguono la scelta (prima restavano a 16 px, più tonde del riquadro)
 {const p=await open(b,1366,768);
  const v=await p.evaluate(()=>{const cs=getComputedStyle(document.documentElement);const g=k=>cs.getPropertyValue(k).trim();
    show('dash');const up=document.querySelector('#upList .item.upT'),card=document.querySelector('#upCard');
    const m={xs:g('--r-xs'),md:g('--r-md'),ctl:g('--r-ctl'),pop:g('--shadow-pop'),acc:g('--shadow-accent'),ring:g('--ring'),max:g('--content-max'),at:g('--accent-text'),up:getComputedStyle(up).borderTopLeftRadius,btn:getComputedStyle($('btnToday')).borderTopLeftRadius};
    document.documentElement.dataset.radius='s';m.sUp=parseFloat(getComputedStyle(up).borderTopLeftRadius);m.sCard=parseFloat(getComputedStyle(card).borderTopLeftRadius);m.sSmall=getComputedStyle($('btnToday')).borderTopLeftRadius;
    document.documentElement.dataset.radius='l';m.lUp=getComputedStyle(up).borderTopLeftRadius;document.documentElement.dataset.radius='';return m});
  ok(v.xs==='10px'&&v.md==='16px'&&v.ctl==='12px'&&v.max==='1180px'&&!!v.pop&&!!v.acc&&!!v.ring&&!!v.at,`variabili: --r-xs ${v.xs}, --r-md ${v.md}, --r-ctl ${v.ctl}, --content-max ${v.max}, ombre e anello presenti`);
  ok(v.up==='16px'&&v.btn==='10px',`raggio medio (predefinito): aspetto invariato (tessera «In arrivo» ${v.up}, pulsante piccolo ${v.btn})`);
  ok(v.sUp<=v.sCard&&v.sUp===9&&v.sSmall==='6px'&&v.lUp==='22px',`«Angoli piccoli»: tessera ${v.sUp}px ≤ riquadro ${v.sCard}px, pulsante piccolo ${v.sSmall}; «grandi»: tessera ${v.lUp}`);
  // CSS: nessun raggio 10/12/14/16 px scritto a mano rimasto; byte
  const html=fs.readFileSync(lib.APP,'utf8'),css=html.slice(html.indexOf('<style>'),html.indexOf('</style>'));
  const left=(css.match(/border-radius:(10|12|14|16)px(?=[;}!])/g)||[]).length;
  ok(left===0,`raggi 10/12/14/16 px scritti a mano rimasti: ${left} (CSS ${css.length} byte)`);
  // A2-11 CSS morto: classi che non esistono più nell'app
  ok(!/\.heroSal\b|\.catDot\b|\.budIn\b|--gold-deep|--neg-bg/.test(css),'CSS morto tolto (.heroSal, .catDot, .budIn, alias mai usati)');
  // A2-8 animazioni spente nelle impostazioni = scorrimento senza animazione
  const sm=await p.evaluate(()=>{const a=SMOOTH();document.documentElement.dataset.motion='off';const b=SMOOTH();document.documentElement.dataset.motion='';return[a,b]});
  ok(sm[0]==='smooth'&&sm[1]==='auto',`scorrimento: ${sm[0]} di norma, ${sm[1]} con «Animazioni: No»`);
  // A2-10 passaggio del mouse sui giorni della striscia; interruttore con la manina
  const h0=await p.evaluate(()=>{show('dash');const bt=document.querySelector('.mStrip button:not(.fut)');bt.dataset.hvt=1;bt.scrollIntoView({block:'center'});return getComputedStyle(bt.querySelector('i')).filter});
  await p.hover('[data-hvt]');const h1=await p.evaluate(()=>getComputedStyle(document.querySelector('[data-hvt] i')).filter);
  ok(h0==='none'&&h1!=='none',`giorno della striscia: col mouse sopra ${h1} (prima ${h0})`);
  const cur=await p.evaluate(()=>{show('dati');return getComputedStyle(document.querySelector('label.f.chk')).cursor});
  ok(cur==='pointer',`interruttori (label.f.chk): cursore ${cur}`);
  // A2-7 stampa con «Piano rata per rata» aperto: solo la finestra, intera
  await p.evaluate(()=>{show('budget');openLoanPlan(state.loans[0].id);document.querySelectorAll('#lnPlanDlg details').forEach(d=>d.open=true)});await p.waitForTimeout(200);await p.emulateMedia({media:'print'});
  const pr=await p.evaluate(()=>{const d=$('lnPlanDlg'),s=d.querySelector('.sheet');return{main:document.querySelector('main').getBoundingClientRect().height,nav:document.querySelector('nav.tabs').getBoundingClientRect().height,
    pos:getComputedStyle(d).position,h:Math.round(s.getBoundingClientRect().height),sh:s.scrollHeight,vh:innerHeight,x:$('lnPlanX').getBoundingClientRect().height}});
  ok(pr.main===0&&pr.nav===0&&pr.h>=pr.sh-2&&pr.h>pr.vh&&pr.x===0,`stampa con il piano aperto (tutti gli anni aperti): scheda ${pr.main}px, finestra alta ${pr.h}px (contenuto ${pr.sh}px, schermo ${pr.vh}px), ✕ nascosto`);
  await p.emulateMedia({media:'screen'});await p.evaluate(()=>$('lnPlanDlg').close());await p.emulateMedia({media:'print'});
  const pr2=await p.evaluate(()=>[...document.querySelectorAll('#budget .card')].filter(e=>e.getBoundingClientRect().height>0).length);
  ok(pr2>=3,`stampa senza finestre: la scheda Piani si stampa ancora (${pr2} riquadri)`);await p.emulateMedia({media:'screen'});
  ok(!p.errs.length,`nessun errore (${p.errs.join(' | ')})`);await p.context().close()}

 // ---- A2-4 contrasto AA; A2-6 niente scorrimento orizzontale; A2-9 grafici con testo alternativo
 for(const [w,h,t] of [[1366,768],[820,1180,1]]){const p=await open(b,w,h,t);
  for(const th of ['light','dark']){await p.evaluate(t=>{local.theme=t;applyTheme()},th);const fails=[],ov=[],alt=[];
   for(const tab of TABS){await p.evaluate(t=>{show(t);scrollTo(0,0);document.querySelectorAll('.tab').forEach(s=>s.classList.add('cvAll'))},tab);await p.waitForTimeout(150);
    for(const f of await p.evaluate(CONTRAST))fails.push(tab+': '+f);
    const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>1)ov.push(tab+' +'+o);
    alt.push(...await p.evaluate(t=>[...document.querySelectorAll('section.tab.active svg:not(.i)')].filter(s=>s.getBoundingClientRect().width>=60&&!s.closest('[aria-hidden=true]')&&s.getAttribute('aria-hidden')!=='true')
      .filter(s=>!((s.getAttribute('role')==='img'&&(s.getAttribute('aria-label')||s.querySelector('title')))||s.closest('[role=img][aria-label]'))).map(s=>t+':'+(s.id||s.parentElement.id||s.parentElement.className)),tab))}
   ok(!fails.length,`${w}px tema ${th}: testi con contrasto sotto AA ${fails.length}${fails.length?' → '+fails.slice(0,6).join(' ; '):''}`);
   ok(!ov.length,`${w}px tema ${th}: niente scorrimento orizzontale${ov.length?' → '+ov.join(', '):''}`);
   ok(!alt.length,`${w}px tema ${th}: grafici senza testo alternativo ${alt.length}${alt.length?' → '+alt.slice(0,5).join(', '):''}`)}
  await p.context().close()}
 for(const [w,h,t] of [[1920,1080],[2560,1200],[1180,820,1]]){const p=await open(b,w,h,t);const ov=[];
  for(const tab of TABS){await p.evaluate(t=>{show(t)},tab);const o=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);if(o>1)ov.push(tab+' +'+o)}
  const c=await p.evaluate(()=>{show('dash');const m=document.querySelector('main').getBoundingClientRect(),n=document.querySelector('nav.tabs').getBoundingClientRect();return{l:Math.round(m.left-n.right),r:Math.round(innerWidth-m.right)}});
  ok(!ov.length&&(w<1300||Math.abs(c.l-c.r)<=2),`${w}×${h}: niente scorrimento orizzontale${ov.length?' → '+ov.join(', '):''}, contenuto centrato (${c.l}/${c.r}px)`);await p.context().close()}

 // ---- A2-5 tastiera: Tab su Home, Movimenti, Analisi, Piani e Impostazioni; anello visibile su ogni elemento
 {const p=await open(b,1366,768);
  for(const th of ['light','dark']){await p.evaluate(t=>{local.theme=t;applyTheme()},th);
   for(const tab of ['dash','mov','dom','graf','budget','dati']){await p.evaluate(t=>{show(t);scrollTo(0,0);document.activeElement.blur()},tab);const miss=new Set();let n=0;
    for(let i=0;i<60;i++){await p.keyboard.press('Tab');
     const r=await p.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;const cs=getComputedStyle(e),rc=e.getBoundingClientRect();
      const ring=(cs.outlineStyle!=='none'&&parseFloat(cs.outlineWidth)>0)||/\b0px 0px 0px [1-9]/.test(cs.boxShadow);
      return{ok:ring&&rc.width>0&&rc.height>0,n:(e.id?'#'+e.id:e.tagName+'.'+[...e.classList].join('.'))}});
     if(!r)continue;n++;if(!r.ok)miss.add(r.n)}
    ok(!miss.size&&n>10,`tastiera ${th} ${tab}: ${n} passi col Tab, senza anello ${miss.size}${miss.size?' → '+[...miss].slice(0,5).join(', '):''}`)}}
  // Esc chiude le finestre e il fuoco torna sulla pagina
  const esc=await p.evaluate(()=>{show('dash');openSummary(2026,10);return $('sumDlg').open});await p.keyboard.press('Escape');
  ok(esc&&!(await p.evaluate(()=>$('sumDlg').open)),'Esc chiude il riepilogo del mese');
  await p.context().close()}
 await b.close();console.log(bad?`FALLITI ${bad}`:'TUTTO OK');process.exit(bad?1:0)})();
