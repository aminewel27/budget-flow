// Controlli del designer A1 (2026.12.70): grafica e interfaccia su telefono (Pixel 7, iPhone SE 375 px), tema chiaro e scuro, testo grande.
// Solo dati inventati (dev/guide/demo.js). Esce con 1 se qualcosa non va.
const {chromium,devices}=require('playwright'),path=require('path');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
const DEMO=require('../guide/demo').demo();
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
const DEV={pixel:devices['Pixel 7'],se:{...devices['iPhone SE'],viewport:{width:375,height:667},screen:{width:375,height:667}}};
async function open(b,dev,theme,scale,data='demo'){
  const c=await b.newContext({...DEV[dev],locale:'it-IT',timezoneId:'Europe/Rome',bypassCSP:true}),p=await c.newPage();   // S3: il test inietta funzioni di misura con addScriptTag (script inline): la CSP dell'app giustamente lo vieterebbe
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;local.subLimSeen=1;local.orgAsked=1;local.migSalute=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(900);
  await p.evaluate(([d,theme,scale,data])=>{local.theme=theme;local.scale=scale;writeJSON(LOCAL_KEY,local);
    if(data==='demo')state=normalize(d);
    if(data==='vuota'){state.expenses=[];state.incomes=[];state.recurring=[]}
    applyTheme();idxValid=false;save();document.querySelectorAll('dialog[open]').forEach(x=>x.close());show('dash');render()},[DEMO,theme,scale,data]);
  await p.waitForTimeout(500);await p.evaluate(()=>document.querySelectorAll('.toast').forEach(t=>t.remove()));
  return p;
}
// funzioni nella pagina
const H=`window.__cut=e=>e.scrollWidth>e.clientWidth+1;
window.__lum=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
window.__rgb=c=>{const x=document.createElement('canvas').getContext('2d');x.fillStyle=c;x.fillRect(0,0,1,1);const d=x.getImageData(0,0,1,1).data;return 'rgb('+d[0]+','+d[1]+','+d[2]+')'};
window.__bg=e=>{for(let a=e;a;a=a.parentElement){const c=getComputedStyle(a).backgroundColor;if(!/rgba\\(.*, 0\\)|transparent/.test(c)){const v=c.match(/[\\d.]+/g).map(Number);if(v.length<4||v[3]>=.99)return __rgb(c)}}return __rgb(getComputedStyle(document.body).backgroundColor)};
window.__cr=(e)=>{const a=__lum(__rgb(getComputedStyle(e).color)),b=__lum(__bg(e));return (Math.max(a,b)+.05)/(Math.min(a,b)+.05)};`;
(async()=>{const b=await chromium.launch();
 // 1-3. Piani: spese ricorrenti, intestazioni dei gruppi, obiettivi
 for(const [dev,theme,scale] of [['se','light','1'],['se','dark','1.22'],['pixel','dark','1']]){const p=await open(b,dev,theme,scale);const tag=`${dev} ${theme} testo ${scale}:`;
  await p.addScriptTag({content:H});
  const r=await p.evaluate(()=>{show('budget');render();document.querySelectorAll('#budget>.card').forEach(c=>c.style.contentVisibility='visible');
    const W=innerWidth,out={};
    const rec=[...document.querySelectorAll('#recList .item')];
    out.recN=rec.length;out.recCut=rec.flatMap(i=>[...i.querySelectorAll('.t,.muted')].filter(__cut).map(e=>e.textContent.slice(0,30)));
    out.recOff=rec.flatMap(i=>[...i.querySelectorAll('button')].filter(x=>{const q=x.getBoundingClientRect();return q.right>W+1||q.left<-1}).map(x=>x.textContent));
    const gh=[...document.querySelectorAll('#budgetList .grpHead')].filter(h=>h.querySelector('[data-g-budget]'));
    out.grpN=gh.length;
    out.grpNarrow=gh.map(h=>{const n=h.querySelector('.nm>b'),i=h.querySelector('[data-g-budget]'),fc=h.querySelector('.fc');
      const lh=fc?parseFloat(getComputedStyle(fc).lineHeight)||parseFloat(getComputedStyle(fc).fontSize)*1.5:0;
      return{n:n.textContent,nameW:Math.round(n.getBoundingClientRect().width),nameCut:__cut(n.querySelector('span')),inW:Math.round(i.getBoundingClientRect().width),
        fcLines:fc?Math.round(fc.getBoundingClientRect().height/lh):0,off:[...h.querySelectorAll('button,input')].some(x=>x.getBoundingClientRect().right>W+1)}});
    out.goals=[...document.querySelectorAll('#goalList .goal .row')].map(r=>{const t=[...r.querySelectorAll('button')].map(x=>Math.round(x.getBoundingClientRect().top));return new Set(t).size});
    out.gmOff=[...document.querySelectorAll('#goalList .gm button')].filter(x=>{x.closest('details').open=true;return x.getBoundingClientRect().right>W+1}).length;
    out.wide=document.documentElement.scrollWidth>W+1;return out});
  ok(r.recN>=5&&!r.recCut.length&&!r.recOff.length,`${tag} Spese ricorrenti leggibili (${r.recN} regole, tagliate: ${r.recCut.join(' | ')||'nessuna'}, pulsanti fuori: ${r.recOff.length})`);
  const zoom=+scale;const worst=r.grpNarrow.reduce((m,g)=>g.nameW<m.nameW?g:m,{nameW:1e9});
  ok(r.grpN>=5&&r.grpNarrow.every(g=>!g.nameCut&&!g.off&&g.inW>=70*Math.min(zoom,1.1)),`${tag} intestazioni dei gruppi: nomi interi, budget largo almeno 70 px, niente fuori (più stretto «${worst.n}» ${worst.nameW} px, budget ${Math.min(...r.grpNarrow.map(g=>g.inW))} px)`);
  if(scale==='1')ok(r.grpNarrow.every(g=>g.fcLines<=3),`${tag} previsione del gruppo in 3 righe al massimo (${r.grpNarrow.map(g=>g.fcLines).join(',')})`);
  ok(r.goals.length===2&&r.goals.every(n=>n===2),`${tag} obiettivi: 4 pulsanti su 2 righe (${r.goals.join(',')})`);
  ok(!r.gmOff,`${tag} movimenti degli obiettivi: ✕ dentro lo schermo`);
  ok(!r.wide,`${tag} Piani non più largo dello schermo`);
  // 4. nessuna scheda più larga dello schermo, nessun errore
  const wide=await p.evaluate(()=>['dash','mov','cal','dom','graf','anno','budget','dati'].filter(t=>{show(t);render();return document.documentElement.scrollWidth>innerWidth+1}));
  ok(!wide.length,`${tag} nessuna scheda esce di lato ${wide.join(',')}`);
  // 10. «Rispetto all'anno scorso»: nomi interi
  const yoy=await p.evaluate(()=>{show('dom');render();return[...document.querySelectorAll('.e2YoyRows span')].filter(__cut).map(s=>s.textContent)});
  ok(!yoy.length,`${tag} Domande › anno scorso: nomi interi ${yoy.join(',')}`);
  // 11. nomi lunghi dei movimenti su due righe, non tagliati
  const mv=await p.evaluate(()=>{show('mov');render();const L=[...document.querySelectorAll('#moves .item .t')].slice(0,60);return{n:L.length,cut:L.filter(e=>e.scrollHeight>e.clientHeight+2&&e.textContent.length<26).map(e=>e.textContent)}});
  ok(mv.n>20&&!mv.cut.length,`${tag} Movimenti: nomi fino a 25 lettere interi (${mv.n} righe; tagliati: ${mv.cut.join(' | ')||'nessuno'})`);
  ok(!p.errs.length,`${tag} nessun errore ${p.errs}`);await p.context().close()}
 // 5. contrasto nel tema scuro
 {const p=await open(b,'pixel','dark','1');await p.addScriptTag({content:H});
  const r=await p.evaluate(async()=>{const out={};show('mov');render();out.pill=__cr(document.querySelector('.movPills button[aria-pressed="true"]'));
    $('search').value='bar';$('search').dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,700));
    const ab=document.querySelector('.askBox .ans b');out.ask=ab?__cr(ab):null;
    show('dom');render();out.dq=Math.min(...[...document.querySelectorAll('.dqN')].map(__cr));
    const s=document.querySelector('.skipLink');s.focus();out.skip=__cr(s);s.blur();
    openHomeEd();await new Promise(r=>setTimeout(r,300));const n=document.querySelector('.heNew');out.heNew=n?__cr(n):null;$('homeDlg').close();
    return out});
  for(const[k,v]of Object.entries(r))ok(v!=null&&v>=4.5,`tema scuro: contrasto ${k} ${v&&v.toFixed(2)}:1 (almeno 4,5)`);
  await p.context().close()}
 // 6. aree di tocco su iPhone SE (touch)
 {const p=await open(b,'se','light','1');
  const T=async(label,sel)=>{const r=await p.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length).map(e=>{const q=e.getBoundingClientRect();return[Math.round(q.width),Math.round(q.height)]}),sel);
    ok(r.length&&r.every(([w,h])=>w>=43.5&&h>=43.5),`iPhone SE: ${label} almeno 44×44 (${r.slice(0,4).map(x=>x.join('×')).join(', ')}${r.length>4?' …':''})`)};
  await p.evaluate(()=>{show('graf');render()});await T('Grafici › Mese/Anno/12 mesi','#gPeriod button');
  await p.evaluate(()=>{show('dati');render();document.querySelectorAll('#dati>.card').forEach(c=>c.style.contentVisibility='visible')});
  await T('Impostazioni › Backup completo, Attiva il blocco','#btnJson2,#lockSet');await T('colori del tema','#dati .sw');
  await p.evaluate(()=>{show('budget');render();document.querySelectorAll('#budget>.card').forEach(c=>c.style.contentVisibility='visible')});
  await T('Piani › frecce e apri/chiudi dei gruppi','#budgetList [data-g-up],#budgetList [data-g-down],#budgetList [data-g-toggle]');
  const sm=await p.evaluate(()=>[...document.querySelectorAll('#budget .card summary')].filter(e=>e.getClientRects().length).map(e=>Math.round(e.getBoundingClientRect().height)));
  ok(sm.length&&sm.every(h=>h>=43.5),`iPhone SE: «Come funziona?» e altri riquadri apribili alti 44 (${sm.join(',')})`);
  await p.evaluate(()=>{show('cal');render()});await T('Calendario › giorno prima/dopo','#cal .dayNav .navBtn');
  await p.evaluate(()=>toast('Spesa aggiunta: 3,00 €',{label:'Annulla',fn:()=>{}}));await p.waitForTimeout(400);await T('toast › Annulla','#toast button');
  await p.evaluate(()=>{show('mov');render();$('search').value='bar';$('search').dispatchEvent(new Event('input',{bubbles:true}))});await p.waitForTimeout(700);
  await T('ricerca › Nuova ricerca','#askClear');
  await p.evaluate(()=>{$('search').value='';$('search').dispatchEvent(new Event('input',{bubbles:true}))});
  await p.evaluate(()=>{const b=[...document.querySelectorAll('#mov button')].find(x=>/Seleziona/.test(x.textContent));b&&b.click()});await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await p.locator('#moves button.item[data-id]').first().click();await p.waitForTimeout(300);await T('barra della selezione multipla','#selBar .selActs button:not([hidden])');
  ok(!p.errs.length,'iPhone SE tocco: nessun errore '+p.errs);await p.context().close()}
 // 7-8. importa dalla banca (data su una riga) e piano rata per rata col testo grande (✕ sulla riga del titolo)
 {const p=await open(b,'se','light','1.22');
  await p.evaluate(()=>show('dati'));
  await p.setInputFiles('#impFile',{name:'banca.csv',mimeType:'text/csv',buffer:Buffer.from('data;descrizione;importo\n05/12/2026;SUPERMERCATO PROVA;-23,40\n06/12/2026;BAR CENTRALE;-2,10\n')});await p.waitForTimeout(1200);
  const d=await p.evaluate(()=>[...document.querySelectorAll('#impList .impRow .d')].map(e=>({t:e.textContent.slice(0,5)+getComputedStyle(e.querySelector('small'),'::before').content.replace(/"/g,'')+e.textContent.slice(5),h:e.getBoundingClientRect().height,lh:parseFloat(getComputedStyle(e).fontSize)*1.22*1.7})));
  ok(d.length===2&&d.every(x=>x.t==='05/12/2026'||x.t==='06/12/2026')&&d.every(x=>x.h<=x.lh),`importa: data intera su una riga (${d.map(x=>x.t+' '+Math.round(x.h)+'px').join(', ')})`);
  await p.evaluate(()=>$('impDlg').close());
  await p.evaluate(()=>{show('budget');openLoanPlan(state.loans[0].id)});await p.waitForTimeout(500);
  const l=await p.evaluate(()=>{const h=$('lnPlanTitle').getBoundingClientRect(),x=$('lnPlanX').getBoundingClientRect();return{ht:Math.round(h.top),xt:Math.round(x.top),xr:Math.round(x.right),W:innerWidth}});
  ok(Math.abs(l.ht-l.xt)<24&&l.xr<=l.W,`piano rata per rata, testo grande: ✕ accanto al titolo (titolo ${l.ht}, ✕ ${l.xt})`);
  ok(!p.errs.length,'importa / piano: nessun errore '+p.errs);await p.context().close()}
 // 9. Home senza movimenti: il riquadro «Ultimi movimenti» ha il pulsante che apre il pannello +
 {const p=await open(b,'se','dark','1','vuota');
  const t=await p.evaluate(()=>$('hrList').textContent.replace(/\s+/g,' ').trim());
  ok(/appariranno qui/.test(t)&&/Aggiungi una spesa/.test(t),`Home vuota: «${t}»`);
  await p.click('#hrList [data-hr-add]');await p.waitForTimeout(700);
  ok(await p.evaluate(()=>addIsOpen()&&$('aDate').value===todayStr()),'Home vuota: il pulsante apre il pannello + su oggi');
  ok(!p.errs.length,'Home vuota: nessun errore '+p.errs);await p.context().close()}
 await b.close();console.log(bad?`\nFALLITI ${bad}`:'\nTUTTO OK');process.exit(bad?1:0)})();
