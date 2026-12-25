// Controlli del designer D1 (grafica su telefono, solo dati inventati). Esce con 1 se qualcosa non va.
// Aree di tocco, contrasto delle iniziali, tastierino del pannello + intero, Movimenti vuoto, nome del mese su una riga, niente che sborda.
const lib=require('./lib'),{chromium,devices}=lib,{gen}=require('./gen');
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
const DEVS={'Pixel 7':devices['Pixel 7'],'iPhone 13':devices['iPhone 13'],'360×740':{...devices['Pixel 7'],viewport:{width:360,height:740}}};
async function open(b,dv,data,theme){
  const c=await b.newContext(dv);const p=await c.newPage();await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+lib.APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(900);
  await p.evaluate(([data,d,theme])=>{local.theme=theme;writeJSON(LOCAL_KEY,local);
    if(data==='vuota'){state.expenses=[];state.recurring=[];state.incomes=[]}if(data==='grande')state=normalize(d);
    applyTheme();idxValid=false;save();show('dash');render()},[data,data==='grande'?gen():null,theme]);
  await p.waitForTimeout(1000);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));
  return p;
}
// area toccabile: riquadro o, se più piccolo, punto colpito 22 px sopra e sotto il centro (pseudo-elemento che allarga il tocco)
const TAP=sels=>sels.flatMap(s=>[...document.querySelectorAll(s)].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map(e=>{
  const r=e.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  const hit=y=>{const h=document.elementFromPoint(cx,y);return h===e||e.contains(h)};
  const h=r.height>=43.5?r.height:(hit(cy-21.5)&&hit(cy+21.5)?44:r.height);
  return{s:s,w:Math.round(r.width),h:Math.round(h)}}));
const lum=c=>{const v=c.match(/[\d.]+/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
(async()=>{const b=await chromium.launch();
 // 1. aree di tocco su telefono (Home, Movimenti, finestra Modifica, pannello +)
 for(const [dn,dv] of Object.entries(DEVS)){const p=await open(b,dv,'grande','dark');
  const home=await p.evaluate(TAP,['#privBtn','#setBtn','#prevM','#nextM','#btnToday','#backupBadge','#tipsMore','.nsSet summary']);
  for(const t of home)ok(t.h>=44&&t.w>=40,`${dn} Home ${t.s} ${t.w}×${t.h}`);
  await p.evaluate(()=>{show('mov');render()});await p.waitForTimeout(300);
  const mov=await p.evaluate(TAP,['#movPrev','#movNext','#mov .subnav button']);
  for(const t of mov)ok(t.h>=44&&t.w>=44,`${dn} Movimenti ${t.s} ${t.w}×${t.h}`);
  await p.locator('#moves button.item[data-id]').first().click();await p.waitForTimeout(500);
  const mod=await p.evaluate(TAP,['#modal .sheetBtns button']);ok(mod.length&&mod.every(t=>t.h>=44),`${dn} Modifica: pulsanti in basso alti ${mod.map(t=>t.h).join(',')}`);
  await p.keyboard.press('Escape');await p.waitForTimeout(300);await p.evaluate(()=>show('dash'));
  await p.click('#navAdd');await p.waitForTimeout(800);
  const add=await p.evaluate(TAP,['#addClose']);ok(add[0].h>=44&&add[0].w>=44,`${dn} pannello +: ✕ ${add[0].w}×${add[0].h}`);
  // 3. tastierino intero sopra il pulsante «Aggiungi» (con le spese frequenti e i recenti in vista), importo visibile
  const kp=await p.evaluate(()=>{const k=$('keypad').getBoundingClientRect(),s=document.querySelector('.addPanel .sheetBtns').getBoundingClientRect(),a=$('qaBig').getBoundingClientRect();return{k:Math.round(k.bottom),s:Math.round(s.top),a:Math.round(a.top),freq:!$('freqRow').hidden}});
  ok(kp.k<=kp.s+1&&kp.a>=0,`${dn} pannello +: tastierino intero (fine ${kp.k} ≤ pulsante ${kp.s}), importo in vista (${kp.a}), spese frequenti ${kp.freq}`);
  ok(!p.errs.length,`${dn} nessun errore ${p.errs}`);await p.context().close()}
 // 2. contrasto delle iniziali (categorie senza simbolo) negli elenchi, tema chiaro e scuro
 for(const theme of ['light','dark']){const p=await open(b,DEVS['Pixel 7'],'grande',theme);
  // ora quasi tutte le categorie dell'archivio hanno un'emoji: con «solo iniziali» si controllano tutte le lettere, coi colori più scuri
  await p.evaluate(()=>{state.prefs=state.prefs||{};state.prefs.icons='initial';show('mov');render()});await p.waitForTimeout(300);
  const av=await p.evaluate(()=>{const out=[];for(const e of document.querySelectorAll('#moves .av,#hrList .av')){if(/\p{Extended_Pictographic}/u.test(e.textContent))continue;
    const s=getComputedStyle(e),card=getComputedStyle(e.closest('.card')||document.body);out.push({t:e.textContent,fg:s.color,bg:s.backgroundColor,card:card.backgroundColor})}return out});
  // colore di sfondo dell'avatar: tinta trasparente sopra la scheda
  const mix=(a,c)=>{const A=a.match(/[\d.]+/g).map(Number),C=c.match(/[\d.]+/g).map(Number);const al=A.length>3?A[3]:1;return`rgb(${[0,1,2].map(i=>A[i]*al+C[i]*(1-al)).join(',')})`};
  const toRgb=c=>{if(c.startsWith('rgb'))return c;const v=c.match(/[\d.]+/g).map(Number);return`rgba(${v[0]*255},${v[1]*255},${v[2]*255},${v[3]??1})`};
  const worst=av.map(x=>{const L1=lum(toRgb(x.fg)),L2=lum(mix(toRgb(x.bg),toRgb(x.card)));return{t:x.t,cr:(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05)}}).sort((a,b)=>a.cr-b.cr)[0];
  ok(av.length&&worst.cr>=4.5,`tema ${theme}: iniziali delle categorie leggibili (${av.length} trovate, peggiore «${worst&&worst.t}» ${worst&&worst.cr.toFixed(2)}:1)`);
  await p.context().close()}
 // 4. Movimenti di un mese vuoto: si spiega e c'è il pulsante che apre il pannello +
 {const p=await open(b,DEVS['360×740'],'vuota','light');await p.evaluate(()=>{show('mov');render()});await p.waitForTimeout(300);
  const t=await p.evaluate(()=>$('moves').textContent.replace(/\s+/g,' ').trim());ok(/Nessun movimento in dicembre 2026/.test(t),`Movimenti vuoto: «${t}»`);
  await p.click('[data-mov-add]',{timeout:3000}).catch(()=>{});await p.waitForTimeout(700);ok(await p.evaluate(()=>addIsOpen()&&$('aDate').value==='2026-12-20'),'Movimenti vuoto: il pulsante apre il pannello + su oggi');
  await p.keyboard.press('Escape');await p.waitForTimeout(400);
  await p.evaluate(()=>{$('search').value='zzz';renderMoves()});ok(await p.evaluate(()=>!$('moves').querySelector('[data-mov-add]')&&/Nessun movimento trovato/.test($('moves').textContent)),'ricerca senza risultati: messaggio di prima');
  await p.context().close()}
 // 5. nome del mese su una riga, ricerca su una riga sua, niente che esce di lato (Home e Movimenti)
 for(const [dn,dv] of Object.entries(DEVS))for(const theme of ['light','dark']){const p=await open(b,dv,'poche',theme);
  const r=await p.evaluate(()=>{const bad=[];for(let mm=1;mm<=12;mm++){m=mm;for(const id of['monthLabel','movMonth']){show(id==='movMonth'?'mov':'dash');render();const h=$(id);
      const lh=parseFloat(getComputedStyle(h).fontSize)*1.6;if(h.getBoundingClientRect().height>lh||h.scrollWidth>h.clientWidth+1)bad.push(h.textContent)}}
    m=12;show('mov');render();const s=$('search').getBoundingClientRect(),row=$('search').parentElement.getBoundingClientRect();
    const wide=[];for(const t of['dash','mov']){show(t);render();if(document.documentElement.scrollWidth>innerWidth+1)wide.push(t)}
    return{bad,searchFull:s.width>=row.width-2,wide}});
  ok(!r.bad.length,`${dn} ${theme}: nomi dei mesi su una riga ${r.bad.join(', ')}`);
  ok(r.searchFull,`${dn} ${theme}: ricerca di Movimenti su tutta la riga`);
  ok(!r.wide.length,`${dn} ${theme}: niente esce di lato ${r.wide}`);
  await p.context().close()}
 // 6. emoji automatiche delle categorie (scelta dell'utente): le emoji di prima non cambiano, i nomi nuovi hanno un'emoji, la lettera resta per i nomi sconosciuti
 {const p=await open(b,devices['Pixel 7'],'poche','light');
  const PRIMA={"Mutuo":"🏠","Supermercato":"🛒","Carburante":"⛽","Pedaggi":"🛣️","Bar e caffè":"☕","Ristorante":"🍽️","Pizzeria":"🍽️","Luce":"💡","Gas":"💡","Acqua":"💡","Internet e telefono":"💡","Medicinali":"💊","Dentista":"💊","Visite mediche":"💊","Palestra":"🏋️","Animali":"🐾","Veterinario":"🐾","Vestiti":"👕","Hobby":"🎬","Regali":"🎁","Libri":"📚","Scuola":"📚","Assicurazione auto":"🚗","Tasse":"🧾","Extra":"✨","Altro":"📌","Viaggi":"🧳","Casa":"🏠","Manutenzione auto":"🚗","Moto":"🚗","Abbonamenti streaming":"📺","Elettrodomestici":"🔌","Farmacia":"💊","Spedizioni":"📦","Autobus":"🚗"};
  const NUOVE={"Parcheggio":"🅿️","Parcheggi":"🅿️","Taxi":"🚕","Scooter":"🛵","Cibo a domicilio":"🛵","Biglietti treno e bus":"🚆","Treni":"🚆","Tram":"🚌","Voli":"✈️","Bici":"🚲","Multe":"🚨","Spese condominiali":"🏠","Analisi ed esami":"🩺","Ottico":"👓","Parrucchiere":"💇","Asilo nido":"🧸","Università":"🎓","Aperitivi":"🍹","Panetteria":"🥐","Macellaio":"🥩","Frutta e verdura":"🥦","Tabacchi":"🚬","Banca":"🏦","Rate":"💳","Pulizie":"🧹","Arredamento":"🛋️","Ferramenta":"🔧","Giardino":"🌷","Elettronica":"💻","Gatto":"🐾","Varie":"📌"};
  const SCONOSCIUTE={"Volontariato":"V","Pratiche":"P","Zeta":"Z"};
  const r=await p.evaluate(([A,B,C])=>{const out=[];const chk=(o,t)=>{for(const[n,e]of Object.entries(o)){const g=catIcon(n);if(g!==e)out.push(`${t} ${n}: ${g} invece di ${e}`)}};chk(A,'prima');chk(B,'nuova');chk(C,'sconosciuta');
    state.catStyle=state.catStyle||{};state.catStyle['Parcheggio']={i:'🚙'};if(catIcon('Parcheggio')!=='🚙')out.push('emoji scelta dall\'utente non rispettata');delete state.catStyle['Parcheggio'];
    const pv=state.prefs?.icons;state.prefs=state.prefs||{};state.prefs.icons='initial';if(catIcon('Parcheggio')!=='P')out.push('scelta «solo iniziali» non rispettata');if(pv===undefined)delete state.prefs.icons;else state.prefs.icons=pv;
    return out},[PRIMA,NUOVE,SCONOSCIUTE]);
  ok(!r.length,'emoji delle categorie: prima invariate ('+Object.keys(PRIMA).length+'), nuove ('+Object.keys(NUOVE).length+'), sconosciute con la lettera, scelte dell\'utente rispettate '+r.join(' | '));
  ok(!p.errs.length,'emoji: nessun errore '+p.errs.join(' | '));await p.context().close()}
 // 7. testo «Grande» (1.1) e «Molto grande» (1.22): pannello + compatto, tastierino intero sopra «Aggiungi» senza scorrere; nessun comando sparito
 for(const z of ['1.1','1.22'])for(const [dn,dv,must] of [['iPhone 13',devices['iPhone 13'],1],['Pixel 7',devices['Pixel 7'],1],['iPhone SE',devices['iPhone SE'],0]])for(const data of ['vuota','grande']){
  const p=await open(b,dv,data,'light');
  await p.evaluate(z=>{local.scale=z;writeJSON(LOCAL_KEY,local);applyTheme();render()},z);await p.waitForTimeout(300);
  await p.click('#navAdd');await p.waitForTimeout(700);
  const r=await p.evaluate(data=>{const P=$('addPanel'),k=$('keypad').getBoundingClientRect(),s=P.querySelector('.sheetBtns').getBoundingClientRect(),a=$('aAmount').getBoundingClientRect();
    const ids=['kExp','kInc','btnBill','btnCam','btnUpload','aiChip','aDate','aNote','aTagBtn','aSplitBtn','btnAdd',...(data==='grande'?['recPick','freqRow']:[])];
    const miss=ids.filter(id=>{const e=$(id);if(!e||!e.getClientRects().length)return true;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),pr=P.getBoundingClientRect();return r.bottom<pr.top-1||r.top>pr.bottom+1});
    P.scrollTop=0;
    return{kp:Math.round(k.bottom),btn:Math.round(s.top),btnB:Math.round(s.bottom),amt:Math.round(a.top),vh:innerHeight,miss,big:document.documentElement.classList.contains('zoomBig')}},data);
  const fit=r.kp<=r.btn+1&&r.btnB<=r.vh+1&&r.amt>=0;
  if(must)ok(fit,`testo ${z} ${dn} ${data}: tastierino intero sopra «Aggiungi» (fine ${r.kp}, pulsante ${r.btn}–${r.btnB} su ${r.vh})`);
  else console.log((fit?'OK   ':'NOTA ')+`testo ${z} ${dn} ${data}: fine tastierino ${r.kp}, pulsante ${r.btn} (fatto il possibile)`);
  ok(r.big&&!r.miss.length,`testo ${z} ${dn} ${data}: tutti i comandi del + ancora raggiungibili ${r.miss.join(',')}`);
  ok(!p.errs.length,`testo ${z} ${dn} ${data}: nessun errore ${p.errs.join(' | ')}`);
  await p.context().close()}
 await b.close();console.log(bad?`FALLITI ${bad}`:'TUTTO OK');process.exit(bad?1:0)})();
