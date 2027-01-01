// 84·A gerarchia visiva: contrasti dei nuovi livelli (tema chiaro/scuro × colori scelti), un solo pieno con alone, avvisi di Piani calmi, scelte di Aspetto rispettate, contorno del «+»
const {chromium}=require('playwright'),path=require('path');const APP=path.join(__dirname,'../../index.html');const DEMO=JSON.stringify(require('../guide/demo').demo());
let bad=0;const ok=(n,c,x='')=>{if(!c)bad++;console.log((c?'ok  ':'NO  ')+n+(c?'':' → '+JSON.stringify(x)))};
(async()=>{const b=await chromium.launch();
for(const tema of['light','dark']){const c=await b.newContext({viewport:{width:412,height:839},isMobile:true,hasTouch:true,locale:'it-IT',timezoneId:'Europe/Rome',colorScheme:tema}),p=await c.newPage();p.setDefaultTimeout(5000);
  const err=[];p.on('pageerror',e=>err.push(e.message));await p.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(700);
  await p.evaluate(d=>{local.tourDone=1;local.subLimSeen=1;local.orgAsked=1;local.migSalute=1;writeJSON(LOCAL_KEY,local);state=normalize(JSON.parse(d));idxValid=false;save();state.meta.lastBackupAt=new Date().toISOString();persist();document.querySelectorAll('dialog[open]').forEach(x=>x.close());document.head.insertAdjacentHTML('beforeend','<style>*{transition:none!important;animation:none!important}</style>')},DEMO);
  await p.evaluate(()=>{const cv=document.createElement('canvas');cv.width=cv.height=1;const g=cv.getContext('2d',{willReadFrequently:true});
    const L=r=>{const f=r.map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*f[0]+.7152*f[1]+.0722*f[2]};
    window.__cr=el=>{const st=[];for(let e=el;e;e=e.parentElement)st.unshift(getComputedStyle(e).backgroundColor);g.globalAlpha=1;g.fillStyle='#fff';g.fillRect(0,0,1,1);for(const k of st){g.fillStyle=k;g.fillRect(0,0,1,1)}
      const B=[...g.getImageData(0,0,1,1).data].slice(0,3);g.fillStyle=getComputedStyle(el).color;g.fillRect(0,0,1,1);const F=[...g.getImageData(0,0,1,1).data].slice(0,3);const a=L(F),z=L(B);return(Math.max(a,z)+.05)/(Math.min(a,z)+.05)};
    window.__vis=e=>e.offsetParent&&e.getClientRects().length>0});
  const low=[];let n=0;
  for(const acc of['','#0EA5E9','#16A34A','#F97316','#A855F7','#475569','#EAB308']){await p.evaluate(a=>{state.prefs={...state.prefs,accent:a};applyTheme();render()},acc);
    for(const t of['dash','mov','dom','graf','anno','budget','dati']){await p.evaluate(x=>show(x),t);await p.waitForTimeout(60);
      const r=await p.evaluate(()=>[...document.querySelectorAll('section.tab.active :is(button.small,.movPills button,.movStats b,.bsDay>b,.e2St,.item .t,.n30N>span),header.top .badge')].filter(e=>__vis(e)&&!e.disabled&&!e.closest('.hero')&&!/gradient/.test(getComputedStyle(e).backgroundImage)).map(e=>[+__cr(e).toFixed(2),(e.id||e.className)+'|'+e.textContent.slice(0,24)]));
      n+=r.length;for(const x of r)if(x[0]<4.5)low.push([acc,t,...x])}}
  ok(`${tema}: contrasto ≥ 4,5 su ${n} testi, 7 colori`,n>300&&!low.length,low.slice(0,12));
  await p.evaluate(()=>{state.prefs={...state.prefs,accent:''};applyTheme();render();show('budget')});await p.waitForTimeout(100);
  const pi=await p.evaluate(()=>{const R=s=>[...document.querySelectorAll('#budSum '+s)].map(e=>getComputedStyle(e).color),tx=getComputedStyle(document.body).color;
    return{w:R('.e2St.warnTxt'),tx,nome:+getComputedStyle(document.querySelector('#budSum .bsNm')).fontWeight,imp:+getComputedStyle(document.querySelector('#budSum .bsHd b')).fontWeight,
      big:+getComputedStyle(document.querySelector('.bsDay>b')).fontWeight,tit:+getComputedStyle(document.querySelector('#budSum h3')).fontWeight,
      aloni:[...document.querySelectorAll('#budget .card button.primary')].filter(e=>__vis(e)&&getComputedStyle(e).boxShadow!=='none').length}});
  ok(`${tema}: Piani, «Rallenta» nel colore del testo`,pi.w.length&&pi.w.every(x=>x===pi.tx),pi);
  ok(`${tema}: Piani, peso nome < importo < cifra principale`,pi.nome<pi.imp&&pi.imp<pi.big&&pi.tit>pi.nome,pi);
  ok(`${tema}: nessun pulsante dei riquadri con l'alone del «+»`,pi.aloni===0,pi.aloni);
  const as=await p.evaluate(()=>['border','flat','glass','shadow'].map(k=>{state.prefs={...state.prefs,card:k};applyTheme();return[k,getComputedStyle(document.querySelector('#n30Card')).boxShadow!=='none',getComputedStyle(document.querySelector('#n30Card')).backdropFilter||'none']}));
  ok(`${tema}: «Riquadri» di Aspetto: bordo e piatto senza ombra, vetro senza filtro (84: la sfocatura sta solo su barre e finestre), ombra con ombra`,!as[0][1]&&!as[1][1]&&as[2][2]==='none'&&as[3][1],as);
  const ring=()=>p.evaluate(()=>{const a=$('navAdd'),q=s=>{const c=getComputedStyle(s);return c.outlineStyle==='none'?0:parseFloat(c.outlineWidth)};return[document.activeElement===a,q(a),q(a.querySelector('b'))]});
  await p.evaluate(()=>show('mov'));await p.tap('#navAdd');await p.waitForTimeout(400);await p.tap('#addClose');await p.waitForTimeout(400);let r=await ring();
  ok(`${tema}: «+» usato col dito: nessun contorno`,r[1]===0&&r[2]===0,r);
  await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('Tab');await p.evaluate(()=>$('navAdd').focus());r=await ring();
  ok(`${tema}: «+» con la tastiera: contorno solo sul quadrato`,r[0]&&r[1]===0&&r[2]>=2,r);
  ok(`${tema}: nessun errore`,!err.length,err);await c.close()}
await b.close();console.log(bad?`${bad} ERRORI`:'TUTTO OK');process.exit(bad?1:0)})().catch(e=>{console.log(e.message.slice(0,400));process.exit(1)});
