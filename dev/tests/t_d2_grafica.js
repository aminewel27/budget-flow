// Controlli dell'esperto D2 (grafica, solo dati inventati). Esce con 1 se qualcosa non va.
// D2-1 «Altre» nei grafici distinguibile e niente «Altre (1)»; D2-2 confronto annuale leggibile; D2-3 tacche degli assi tonde;
// D2-4 PC largo: contenuto al centro; D2-5 stampa del browser non bianca; più: etichette dei grafici che non si sovrappongono, contrasto AA dei testi.
const lib=require('./lib'),{chromium}=lib,{gen}=require('./gen');
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
const VP={phone:{viewport:{width:412,height:915},isMobile:true,hasTouch:true},ipad:{viewport:{width:820,height:1180},isMobile:true,hasTouch:true},pc:{viewport:{width:1280,height:800}},pcL:{viewport:{width:1920,height:1080}}};
async function open(b,vp,big=true){
  const c=await b.newContext(VP[vp]);const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+lib.APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;local.subLimSeen=1;local.gFold=[];writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(800);
  await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  if(big)await p.evaluate(d=>{state=normalize(d);idxValid=false;render()},gen());
  return p;
}
// strumenti in pagina: colore → rgb, luminanza, contrasto, sfondo effettivo
const HELP=()=>{const cv=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
  window.__rgb=s=>{cv.clearRect(0,0,1,1);cv.fillStyle='#000';cv.fillStyle=s;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]};
  window.__lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
  window.__cr=(a,b)=>{const x=__lum(a),y=__lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
  window.__blend=(f,k)=>[0,1,2].map(i=>f[i]*f[3]+k[i]*(1-f[3])).concat(1);
  window.__bg=el=>{const st=[];for(let e=el;e&&e.nodeType===1;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage!=='none')return null;const c=__rgb(cs.backgroundColor);if(c[3]>0){st.push(c);if(c[3]>=1)break}}
    let col=__rgb(getComputedStyle(document.body).backgroundColor);col[3]=1;for(let i=st.length-1;i>=0;i--)col=__blend(st[i],col);return col}};
(async()=>{const b=await chromium.launch();
 // ---- telefono, tablet e PC: etichette dei grafici, tacche, contrasto dei testi
 for(const vp of ['phone','ipad','pc']){const p=await open(b,vp);await p.evaluate(HELP);
  for(const th of ['light','dark']){await p.evaluate(t=>{local.theme=t;applyTheme()},th);
   for(const det of [0,1])for(const per of ['m','y','12']){
    await p.evaluate(([det,per])=>{local.gDetail=det;gPer=per;y=2026;m=12;show('graf');document.querySelectorAll('.tab').forEach(s=>s.classList.add('cvAll'))},[det,per]);
    await p.waitForTimeout(350);
    const r=await p.evaluate(()=>{const ov=[],tk=[];
     for(const s of document.querySelectorAll('#graf svg,#anno svg')){const T=[...s.querySelectorAll('text')].map(x=>[x.textContent,x.getBoundingClientRect()]).filter(([,r])=>r.width);
      for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=T[i][1],c=T[j][1];if(a.left<c.right-1&&c.left<a.right-1&&a.top<c.bottom-1&&c.top<a.bottom-1)ov.push(T[i][0]+'×'+T[j][0])}
      // tacche dell'asse verticale (testo allineato a destra): valori a passo costante, scritti senza arrotondamenti
      const ax=[...s.querySelectorAll('text[text-anchor="end"]')].filter(t=>!t.style.fill&&/^[−-]?[\d,]+k?$/.test(t.textContent)).map(t=>[+t.getAttribute('y'),t.textContent]);
      if(ax.length>=3){const v=ax.sort((a,b)=>a[0]-b[0]).map(([,t])=>{const k=/k$/.test(t);let n=parseFloat(t.replace('−','-').replace(',','.'));return k?n*1000:n});
       const st=v.slice(1).map((x,i)=>Math.round((v[i]-x)*100)/100);if(new Set(st).size>1)tk.push((s.closest('[id]')?.id)+': '+ax.map(a=>a[1]).join(' '))}}
     return{ov,tk}});
    ok(!r.ov.length,`${vp} ${th} ${det?'Dettaglio':'Gruppi'} ${per}: etichette dei grafici senza sovrapposizioni ${r.ov.slice(0,3).join(', ')}`);
    ok(!r.tk.length,`${vp} ${th} ${det?'Dettaglio':'Gruppi'} ${per}: tacche degli assi a passo costante ${r.tk.slice(0,2).join(' | ')}`);
   }
   // contrasto AA dei testi in Analisi, Anno, Piani, Impostazioni
   for(const t of ['graf','anno','budget','dati']){await p.evaluate(t=>{local.gDetail=0;gPer='m';show(t);document.querySelectorAll('.tab').forEach(s=>s.classList.add('cvAll'))},t);await p.waitForTimeout(350);
    const low=await p.evaluate(t=>{const out=[];for(const el of $(t).querySelectorAll('*')){const txt=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
      if(!txt||!/[A-Za-z0-9]/.test(txt))continue;const R=el.getBoundingClientRect();if(!R.width||!R.height)continue;
      if(el.closest('.av,[hidden],input,select,textarea,button:disabled,[aria-disabled=true],s,del'))continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden')continue;
      const fg=__rgb(el instanceof SVGElement?cs.fill:cs.color);let op=1;for(let e=el;e&&e!==document.body;e=e.parentElement)op*=+getComputedStyle(e).opacity;fg[3]*=op;
      const bg=__bg(el);if(!bg)continue;const cr=__cr(__blend(fg,bg),bg),fs=parseFloat(cs.fontSize),big=fs>=24||(+cs.fontWeight>=700&&fs>=18.66);
      if(cr<(big?3:4.5))out.push(cr.toFixed(2)+' «'+txt.slice(0,25)+'»')}return out},t);
    ok(!low.length,`${vp} ${th} ${t}: testi con contrasto AA (${low.length} sotto soglia) ${low.slice(0,3).join(', ')}`)}
  }
  // D2-1: «Altre» a righe oblique e distinta; con 8 voci niente «Altre (1)»
  const d1=await p.evaluate(()=>{local.theme='light';applyTheme();local.gDetail=0;gPer='m';y=2026;m=12;show('graf');renderGraphs();
   const leg=[...$('gDonutLeg').querySelectorAll('.r span')].map(s=>s.textContent);
   const segs=[...$('gDonut').querySelectorAll('.dseg')].map(e=>e.getAttribute('fill')||e.getAttribute('stroke'));
   local.gDetail=1;renderGraphs();const leg2=[...$('gDonutLeg').querySelectorAll('.r')].map(r=>[r.querySelector('span').textContent,r.querySelector('i').className]);
   const segs2=[...$('gDonut').querySelectorAll('.dseg')].map(e=>e.getAttribute('fill')||e.getAttribute('stroke'));
   const stack=[...$('gStack').querySelectorAll('svg [fill="url(#pOther)"]')].length,stLeg=[...$('gStackLeg').querySelectorAll('i.swOther')].length;
   const pat=$('pOther'),pf=pat?getComputedStyle(pat.querySelector('.pOf')).fill:'';local.gDetail=0;
   return{leg,segs,leg2,segs2,stack,stLeg,pat:!!pat,pf}});
  ok(d1.leg.length===8&&!d1.leg.some(x=>/^Altre \(/.test(x))&&d1.leg.includes('Salute'),`${vp} ciambella con 8 gruppi: tutti in legenda, niente «Altre (1)» → ${d1.leg.join(', ')}`);
  ok(d1.leg2.at(-1)[0].startsWith('Altre (')&&d1.leg2.at(-1)[1]==='swOther'&&d1.segs2.at(-1)==='url(#pOther)',`${vp} Dettaglio: «${d1.leg2.at(-1)[0]}» a righe oblique nella ciambella e nella legenda`);
  ok(d1.stack>0&&d1.stLeg===1&&d1.pat&&d1.pf&&d1.pf!=='none',`${vp} «Categorie mese per mese»: «Altre» a righe (${d1.stack} pezzi, motivo ${d1.pf})`);
  ok(!p.errs.length,`${vp} nessun errore di pagina ${p.errs}`);await p.context().close()}
 // ---- D2-2: confronto con l'anno prima: barre piene come in legenda, anno prima visibile (≥ 3:1 sul riquadro), in chiaro e scuro
 {const p=await open(b,'phone');await p.evaluate(HELP);
  for(const th of ['light','dark']){const r=await p.evaluate(th=>{local.theme=th;applyTheme();year=2026;show('anno');
    const card=$('yearChart').closest('.card'),bg=__bg(card),pr=$('yearChart').querySelector('rect.prev'),cu=$('yearChart').querySelector('rect.bar'),sw=document.querySelector('.lgPrevSw')||document.body;
    return{cr:__cr(__rgb(getComputedStyle(pr).fill),bg),op:+getComputedStyle(cu).opacity,sw:getComputedStyle(sw).backgroundColor===getComputedStyle(pr).fill}},th);
   ok(r.cr>=3&&r.op===1&&r.sw,`${th}: anno prima contrasto ${r.cr.toFixed(2)}:1, anno in corso opacità ${r.op}, legenda uguale alle barre ${r.sw}`)}
  // D2-3: poche spese → tacche tonde (prima 13 e 38)
  const t=await p.evaluate(()=>{const ex=[{id:'a1',date:'2026-12-03',amount:42.5,category:'Supermercato',note:'',u:1},{id:'a2',date:'2026-12-10',amount:3.2,category:'Bar',note:'',u:1}];
   state=normalize({expenses:ex,incomes:[],recurring:[],groups:[],cats:['Supermercato','Bar'],catGroup:{},budgets:{}});idxValid=false;gPer='m';y=2026;m=12;show('graf');renderGraphs();
   return[...$('gCum').querySelectorAll('text[text-anchor="end"]')].map(x=>x.textContent).join(' ')});
  ok(!/\b(13|38)\b/.test(t)&&/^0 15 30 45 60$/.test(t),`poche spese: asse «Spesa accumulata» = ${t}`);
  await p.context().close()}
 // ---- D2-4: PC 1920: contenuto al centro dello spazio accanto al menu; 1280 come prima
 for(const vp of ['pcL','pc']){const p=await open(b,vp,false);
  const r=await p.evaluate(()=>{show('graf');const m=document.querySelector('main').getBoundingClientRect(),nav=document.querySelector('nav.tabs').getBoundingClientRect(),
    t=$('pageTitle').getBoundingClientRect(),c=document.querySelector('#graf .card').getBoundingClientRect();
    return{l:Math.round(m.left-nav.right),r:Math.round(innerWidth-m.right),w:Math.round(m.width),dt:Math.round(t.left-c.left),nav:Math.round(nav.right)}});
  ok(vp==='pc'?r.l===0:Math.abs(r.l-r.r)<=2&&r.l>100,`${vp}: spazio a sinistra ${r.l}px, a destra ${r.r}px (larghezza ${r.w})`);
  ok(Math.abs(r.dt)<=2,`${vp}: titolo della pagina allineato ai riquadri (scarto ${r.dt}px)`);await p.context().close()}
 // ---- D2-6: i 6 riquadri in cima ad Analisi: 3+3 su tablet e PC stretti (prima 4+2 o 5+1)
 for(const w of [820,1100,1280]){const c=await b.newContext({viewport:{width:w,height:800}});const p=await c.newPage();await p.goto('file://'+lib.APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  const rows=await p.evaluate(()=>{show('graf');const t=[...$('gKpis').children].map(d=>Math.round(d.getBoundingClientRect().top));const n={};t.forEach(x=>n[x]=(n[x]||0)+1);return Object.values(n).join('+')});
  ok(rows==='3+3'||rows==='6',`${w}px: riquadri di Analisi ${rows}`);await c.close()}
 // ---- D2-5: stampa del browser di una scheda (prima pagina bianca); riepilogo stampabile ancora da solo
 {const p=await open(b,'pc');await p.evaluate(()=>{local.theme='dark';applyTheme();show('graf')});await p.waitForTimeout(400);
  await p.emulateMedia({media:'print'});
  const r=await p.evaluate(()=>({cards:[...document.querySelectorAll('#graf .card')].filter(e=>e.getBoundingClientRect().height>0).length,
    nav:document.querySelector('nav.tabs').getBoundingClientRect().height,bg:getComputedStyle(document.querySelector('#graf .card')).backgroundColor,txt:getComputedStyle($('gLabel')).color}));
  ok(r.cards>=3&&r.nav===0,`stampa di Analisi: ${r.cards} riquadri visibili, menu nascosto (${r.nav})`);
  ok(r.bg==='rgb(255, 255, 255)'&&/^rgb\((1[0-9]|[0-9]), (1[0-9]|2[0-9]|[0-9]), ([0-5][0-9]|[0-9])\)$/.test(r.txt),`stampa dal tema scuro: fondo ${r.bg}, testo ${r.txt}`);
  const s=await p.evaluate(()=>{$('printArea').innerHTML='<h1>Riepilogo</h1>';const v=document.querySelector('main').getBoundingClientRect().height,a=$('printArea').getBoundingClientRect().height;$('printArea').innerHTML='';return{v,a}});
  ok(s.v===0&&s.a>0,`riepilogo da stampare: si stampa solo quello (main ${s.v}, riepilogo ${s.a})`);
  await p.context().close()}
 await b.close();console.log(bad?`FALLITI ${bad}`:'TUTTO OK');process.exit(bad?1:0)})();
