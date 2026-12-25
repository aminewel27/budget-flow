// Controlli dell'esperto B2 (interfaccia, solo dati inventati). Esce con 1 se qualcosa non va.
const lib=require('./lib'),{chromium}=lib;
// la guida rapida parte ~0,9 s dopo l'avvio: qui la si segna come vista per non trovarla aperta a metà controllo
const openApp=async(...a)=>{const p=await lib.openApp(...a);await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(300);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});return p};
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const b=await chromium.launch();
 // B2-1: testo «Molto grande» (zoom 1.22): la parte alta del pannello + e delle finestre resta dentro lo schermo
 for(const dev of ['iPhone 13','Pixel 7']){const p=await openApp(b,0,dev);
  await p.evaluate(()=>{local.scale='1.22';writeJSON(LOCAL_KEY,local);applyTheme()});
  await p.click('#navAdd');await p.waitForTimeout(600);
  const r=await p.evaluate(()=>{const c=$('addClose').getBoundingClientRect(),e=document.elementFromPoint(c.left+c.width/2,c.top+c.height/2);return{top:Math.round($('addPanel').getBoundingClientRect().top),hit:e===$('addClose')||$('addClose').contains(e)}});
  ok(r.top>=0&&r.hit,`${dev} zoom 1.22: pannello + in vista (top ${r.top}), ✕ toccabile ${r.hit}`);
  await p.keyboard.press('Escape');await p.evaluate(()=>show('mov'));await p.waitForTimeout(300);
  await p.locator('#moves button.item[data-id]').first().click();await p.waitForTimeout(500);
  const m=await p.evaluate(()=>{const s=$('modal').querySelector('.sheet');s.scrollTop=0;return{top:Math.round(s.getBoundingClientRect().top),bottom:Math.round(s.getBoundingClientRect().bottom),ih:innerHeight,t:Math.round($('mTitle').getBoundingClientRect().top)}});
  ok(m.top>=0&&m.t>=0&&m.bottom<=m.ih,`${dev} zoom 1.22: finestra Modifica dentro lo schermo ${JSON.stringify(m)}`);
  ok(!p.errs.length,`${dev} nessun errore ${p.errs}`);await p.context().close()}
 // B2-2: Analisi, il nome del mese non viene tagliato dai pulsanti Gruppi/Dettaglio
 for(const dev of ['Pixel 7','iPhone 13']){const p=await openApp(b,0,dev);
  for(const mm of [12,9]){const r=await p.evaluate(mm=>{y=2026;m=mm;gPer='m';show('graf');renderGraphs();const h=$('gLabel'),R=h.getBoundingClientRect(),g=$('gMode').getBoundingClientRect();
    const over=!$('gMode').hidden&&g.top<R.bottom&&g.bottom>R.top&&g.left<R.right&&g.right>R.left;return{t:h.textContent,sw:h.scrollWidth,cw:h.clientWidth,over}},mm);
   ok(r.sw<=r.cw+1&&!r.over,`${dev} Analisi «${r.t}» intero (${r.sw}/${r.cw}, sovrapposto ${r.over})`)}
  await p.context().close()}
 // B2-3 («Annulla» dopo la prima spesa vera con gli esempi): in attesa della scelta dell'utente, vedi verdetto.md
 await b.close();console.log(bad?`FALLITI ${bad}`:'TUTTO OK');process.exit(bad?1:0)})();
