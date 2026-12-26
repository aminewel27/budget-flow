// Giudice 70 (grafica e interfaccia di app ed Excel): controlli sull'unione dei lavori A1 (telefono), A2 (PC/tablet/stile), A3 (Excel).
// Solo dati inventati (dev/guide/demo.js). Esce con 1 se qualcosa non va.
// G1 una sola ricetta per il contrasto del tema scuro (A1-4 + A2-4): testo nel colore principale = --accent-text, pastiglie scelte = regola delle pastiglie
// G2 le regole del telefono (A1, fino a 700 px) e quelle di PC/tablet (A2, da 701/761 px) non si toccano
// G3 raggi: nessun 10/12/14/16 px scritto a mano dopo l'unione (script dev/tools/a2_tokens.py idempotente)
// G4 menu prima del contenuto nel DOM, blocco A1 prima del blocco A2 (la stampa di A2 resta l'ultima parola)
// G5 nome del file Excel = guida; G6 (se c'è la copia vecchia, OLD=…/index.html) stessi comandi e pulsanti di prima
const lib=require('./lib'),{chromium}=lib,fs=require('fs'),path=require('path');
const {demo}=require('../guide/demo');
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
const ROOT=path.dirname(lib.APP);
const html=fs.readFileSync(lib.APP,'utf8'),css=html.slice(html.indexOf('<style>'),html.indexOf('</style>'));
// ---- controlli sul testo del CSS ----
ok(!/border-radius:(10|12|14|16)px(?=[;}!])/.test(css),'G3 nessun raggio 10/12/14/16 px scritto a mano nel CSS (tutti in variabili)');
ok(/--accent-text:color-mix\(in srgb,var\(--accent\) 70%,#fff\)/.test(css),'G1 --accent-text del tema scuro = accento 70% + bianco (stessa ricetta della scheda attiva del menu)');
ok(!/:is\(\.dqN,\.askBox \.ans b\)\{color:color-mix/.test(css),'G1 niente seconda regola per i numeri delle domande (solo la variabile)');
ok(/\.askBox \.ans b\{color:var\(--accent-text\)\}/.test(css),'G1 cifra della risposta con --accent-text');
ok((css.match(/:is\(\.subPick,\.recPick,\.movPills\) button\[aria-pressed="true"\]/g)||[]).length===2&&!/:is\(\.movPills button\[aria-pressed="true"\],\.heNew/.test(css),'G1 pastiglia scelta di Movimenti solo nella regola scura delle pastiglie (tema scuro e scuro di sistema)');
const iA1=css.indexOf('Designer A1 (2026.12.70)'),iA2=css.indexOf('A2 (2026.12.70) — PC e tablet');
ok(iA1>0&&iA2>iA1,'G4 blocco A1 prima del blocco A2 nel CSS');
ok(html.indexOf('<nav')>0&&html.indexOf('<nav')<html.indexOf('<main'),'G4 menu (nav) prima di main nel DOM');
// ---- G5 nome del file Excel ----
const app=fs.readFileSync(path.join(ROOT,'app.js'),'utf8');
ok(app.includes('download(`Budget Flow ${todayStr()}.xlsx`'),'G5 file Excel «Budget Flow AAAA-MM-GG.xlsx»');
const guida=path.join(ROOT,'dev/guide/guida.md');
if(fs.existsSync(guida))ok(/Budget Flow 2026-12-20\.xlsx/.test(fs.readFileSync(guida,'utf8')),'G5 la guida dice il nome del file');
async function open(b,{w,h,touch,theme}){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:!!touch,hasTouch:!!touch,locale:'it-IT',timezoneId:'Europe/Rome'});const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00'));p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.addInitScript(t=>{localStorage.setItem('budget_flow_local_v1',JSON.stringify({theme:t,tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1}))},theme);
  await p.goto('file://'+(p.app||lib.APP));await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(800);
  await p.evaluate(d=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());state=normalize(d);idxValid=false;applyTheme();render()},demo());
  await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'});
  return p;
}
const READ=()=>{
  const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  const rgb=s=>{cv.clearRect(0,0,1,1);cv.fillStyle='#000';cv.fillStyle=s;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return[d[0],d[1],d[2]]};
  const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
  const cr=(a,b)=>{const L1=lum(rgb(a)),L2=lum(rgb(b));return(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05)};
  const mk=h=>{const d=document.createElement('div');d.innerHTML=h;document.querySelector('main').append(d);return d};
  const t=mk('<div class="askBox"><div class="ans"><b id="g70b">12 €</b></div></div><span class="heNew" id="g70n">Nuovo</span>');
  const cs=e=>getComputedStyle(typeof e==='string'?document.querySelector(e):e);
  const bg=getComputedStyle(document.body).backgroundColor;
  show('dom');render();const dq=document.querySelector('.dqN');
  show('mov');render();const pill=document.querySelector('.movPills button[aria-pressed="true"]');
  const tabOn=document.querySelector('.tabs button.on');
  const r={acc:getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(),
    dq:dq&&cs(dq).color,ans:cs('#g70b').color,tab:tabOn&&cs(tabOn).color,
    newBg:cs('#g70n').backgroundColor,newCr:cr(cs('#g70n').color,cs('#g70n').backgroundColor),
    pillCr:pill?cr(cs(pill).color,cs(pill).backgroundColor):0,ansCr:cr(cs('#g70b').color,bg),
    accRgb:rgb(getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()).join(),
    dqRgb:dq?rgb(cs(dq).color).join():'',ansRgb:rgb(cs('#g70b').color).join(),tabRgb:tabOn?rgb(cs(tabOn).color).join():'',newRgb:rgb(cs('#g70n').backgroundColor).join()};
  show('budget');render();
  const rec=document.querySelector('#recList .item .t');r.recWs=rec?cs(rec).whiteSpace:'(assente)';
  show('dash');render();r.mlGrow=cs('#monthLabel').flexGrow;
  t.remove();return r};
(async()=>{const b=await chromium.launch();
  for(const [w,h,touch] of [[412,915,1],[1366,768,0]]){
    const dark=await open(b,{w,h,touch,theme:'dark'}),d=await dark.evaluate(READ);
    ok(d.dqRgb===d.ansRgb&&d.dqRgb===d.tabRgb,`G1 ${w}px scuro: numeri delle domande, cifra della risposta e scheda attiva dello stesso colore (${d.dqRgb})`);
    ok(d.newRgb!==d.accRgb&&d.newCr>=4.5,`G1 ${w}px scuro: etichetta «Nuovo» su fondo scurito, contrasto ${d.newCr.toFixed(2)}:1`);
    ok(d.pillCr>=4.5,`G1 ${w}px scuro: pastiglia scelta di Movimenti ${d.pillCr.toFixed(2)}:1`);
    ok(d.ansCr>=4.5,`G1 ${w}px scuro: cifra della risposta sul fondo ${d.ansCr.toFixed(2)}:1`);
    ok(!dark.errs.length,`${w}px scuro: nessun errore in pagina`+(dark.errs.length?' '+dark.errs[0]:''));
    const light=await open(b,{w,h,touch,theme:'light'}),l=await light.evaluate(READ);
    ok(l.dqRgb===l.accRgb&&l.ansRgb===l.accRgb,`G1 ${w}px chiaro: numeri e cifra nel colore principale come prima (${l.dqRgb})`);
    if(w<=700){ok(l.recWs==='normal','G2 telefono: le ricorrenti vanno a capo (A1-1)');ok(+l.mlGrow===1,'G2 telefono: il nome del mese della Home si allarga come prima (regola A2 da 761 px non applicata)')}
    else{ok(l.recWs==='nowrap','G2 PC: riga delle ricorrenti come prima (regola A1 solo fino a 700 px)');ok(+l.mlGrow===0,'G2 PC: «mese dopo» accanto al mese (A2-1)')}
    await dark.context().close();await light.context().close()}
  // G6 stessi comandi della copia vecchia (solo se presente)
  const OLD=process.env.OLD||path.resolve(ROOT,'../old/index.html');
  if(fs.existsSync(OLD)&&path.resolve(OLD)!==path.resolve(lib.APP)){
    const LIST=()=>{const set=new Set();for(const t of ['dash','mov','cal','dom','graf','anno','budget','dati']){show(t);render();
      document.querySelectorAll('button,a[href],input,select,summary,[role=button]').forEach(e=>{const vis=!!e.getClientRects().length;
        const at=[...e.attributes].filter(a=>a.name.startsWith('data-')&&!/^data-(i|id|d|k|v|n|idx|cat|g|key|date|m|y)$/.test(a.name)).map(a=>a.name).join('+');
        set.add((e.id?'#'+e.id:'')+'|'+e.tagName+'|'+at+'|'+(e.getAttribute('aria-label')||e.textContent||'').replace(/\s+/g,' ').replace(/[\d.,]+/g,'N').trim().slice(0,40)+(vis?'':' [nascosto]'))})}
      return[...set].sort()};
    for(const [w,h,touch] of [[412,915,1],[1366,768,0]]){
      const pn=await open(b,{w,h,touch,theme:'light'}),nw=await pn.evaluate(LIST);
      // B2: in Analisi › Domande i budget senza spese nel mese (nell'archivio d'esempio: Animali a dicembre) non compaiono più, per scelta dell'utente
      const b2Hid=await pn.evaluate(()=>typeof anaShow==='function'?budItems().filter(x=>!anaShow(x.v)).map(x=>x.nm):[]);await pn.context().close();
      const c=await b.newContext({viewport:{width:w,height:h},isMobile:!!touch,hasTouch:!!touch});const po=await c.newPage();po.app=OLD;
      await po.clock.setFixedTime(new Date('2026-12-20T10:00:00'));po.on('dialog',d=>d.accept());
      await po.addInitScript(()=>{localStorage.setItem('budget_flow_local_v1',JSON.stringify({theme:'light',tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1}))});
      await po.goto('file://'+OLD);await po.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await po.waitForTimeout(800);
      await po.evaluate(d=>{document.querySelectorAll('dialog[open]').forEach(x=>x.close());state=normalize(d);idxValid=false;applyTheme();render()},demo());
      const od=await po.evaluate(LIST);await c.close();
      const miss=od.filter(x=>!nw.includes(x)&&!(/^\|DIV\|data-bud\+.*data-e2-mov\|/.test(x)&&b2Hid.some(n=>x.includes(n+'N € di'))));
      ok(!miss.length,`G6 ${w}px: tutti i ${od.length} comandi e pulsanti di prima ci sono ancora`+(miss.length?' — mancano: '+miss.slice(0,5).join(' ; '):''))}
  }else console.log('(G6 saltato: copia vecchia non presente)');
  await b.close();
  console.log(bad?`\n${bad} controlli FALLITI`:'\nTUTTO OK');process.exit(bad?1:0)})();
