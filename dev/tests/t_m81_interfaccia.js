// 2026.12.81 · interfaccia (esperto M): finestra delle spese annuali e messaggi con una finestra aperta. Solo dati INVENTATI.
// Uso: node dev/tests/t_m81_interfaccia.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g)+' atteso '+JSON.stringify(w)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch(),errs=[];
  const open=async o=>{const c=await b.newContext({...o,timezoneId:'Europe/Rome',locale:'it-IT'}),p=await c.newPage();
    await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));p.on('pageerror',e=>errs.push(e.message));
    await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await W(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});return p};
  const seed=(p,ex=[],an=[])=>p.evaluate(([ex,an])=>{Object.assign(state,{expenses:ex.map(([id,date,amount,category,note])=>({id,date,amount,category,note,u:1})),incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],loans:[],salary:{'2026-12':2000},cats:['Auto','Spesa']});
    state.prefs={annual:an};idxValid=false;save();show('budget');render()},[ex,an]);
  const EX=[['e1','2026-06-10',300,'Auto','Bollo'],['e2','2026-07-10',90,'Auto','Antivirus'],['e3','2026-08-10',50,'Spesa','Quota']];
  // il messaggio è davvero visibile? (sopra la finestra, non dietro)
  const seen=p=>p.evaluate(()=>{const t=$('toast');t.style.pointerEvents='auto';t.inert=false;const m=document.querySelector('dialog[open]');const r=t.getBoundingClientRect();
    // con una finestra modale elementFromPoint salta gli elementi fuori: si guarda se è nel livello più alto
    const o=t.matches(':popover-open')||(!m&&t.classList.contains('on'));t.style.pointerEvents='';return[t.textContent,o,r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth]});
  const p=await open(devices['Pixel 7']);

  // 1) errore in Salva: messaggio visibile, fuoco sul campo giusto, valori conservati
  await seed(p);await p.click('#annNew');await W(200);await p.fill('#annName','Moto');await p.fill('#annDue','2027-03');await p.click('#pickBtns .primary');await W(500);
  eq('importo mancante: il messaggio si vede sopra la finestra',await seen(p),['Scrivi l’importo (es. 600)',true,true]);
  eq('…e il fuoco va sul campo da correggere',await p.evaluate(()=>[document.activeElement.id,$('annAmt').getAttribute('aria-invalid')]),['annAmt','true']);
  await p.fill('#annDate','2026-11-05');
  eq('dopo un errore, cambiando la data la scadenza scelta a mano resta',await p.evaluate(()=>[$('annName').value,$('annDue').value]),['Moto','2027-03']);
  // 2) Indietro dopo un errore: chiude la finestra e resta in Piani
  await p.evaluate(()=>history.back());await W(400);
  eq('Indietro dopo un errore chiude la finestra e resta nella scheda',await p.evaluate(()=>[$('pickDlg').open,location.hash]),[false,'#/budget']);
  eq('finestra chiusa: il messaggio torna al suo livello',await p.evaluate(()=>$('toast').hasAttribute('popover')),false);
  const reset=async()=>{await p.evaluate(()=>{$('pickDlg').close()});await W(200);await p.evaluate(()=>show('budget'));await W(100)};await reset();
  await p.click('#annNew');await W(200);
  eq('la scadenza di una nuova spesa segue ancora la data',(await p.fill('#annDate','2026-11-05'),await p.inputValue('#annDue')),'2027-11');
  await p.fill('#annDate','2010-01-01');await p.fill('#annDue','2027-01');
  eq('più di 10 anni: lo dice già il conto',/più di 10 anni/.test(await p.textContent('#annCalc')),true);await p.keyboard.press('Escape');await W(200);
  // 3) più spese in fila: Indietro nella seconda
  await seed(p,EX);await p.evaluate(()=>{annFromExpenses(state.expenses.slice(0,2))});await W(500);await p.click('#pickBtns .primary');await W(500);
  eq('seconda in fila aperta',await p.inputValue('#annName'),'Antivirus');await p.evaluate(()=>history.back());await W(400);
  eq('Indietro nella seconda: chiusa, resta in Piani, salvata solo la prima',await p.evaluate(()=>[$('pickDlg').open,location.hash,state.prefs.annual.map(a=>a.name)]),[false,'#/budget',['Bollo']]);
  await reset();
  // 4) le altre finestre: modifica spesa con importo vuoto
  await p.evaluate(()=>{show('mov');openEdit('e1')});await W(300);await p.fill('#eAmount','');await p.click('#btnSave');await W(500);
  eq('modifica spesa: il messaggio di errore si vede',await seen(p),['Inserisci un importo valido',true,true]);
  await p.evaluate(()=>$('modal').close());await W(200);
  await p.evaluate(()=>{removeItem('e3')});await W(400);
  eq('messaggio con «Annulla»: livello normale, il pulsante funziona',await p.evaluate(()=>{const t=$('toast');const o=[t.hasAttribute('popover'),!!t.querySelector('button')];t.querySelector('button').click();return[...o,!!findItem('e3').e]}),[false,true,true]);
  await p.evaluate(()=>{openEdit('e1')});await W(200);eq('…e non sale sopra una finestra aperta dopo',await p.evaluate(()=>{toast('x',{label:'Annulla',fn(){}});return $('toast').hasAttribute('popover')}),false);
  await p.evaluate(()=>$('modal').close());await W(200);
  // 5) voce eliminata altrove mentre la modifichi: Salva non la perde
  await seed(p,[],[{id:'z',name:'Canone',amount:120,month:11,cat:'Auto',from:'2026-12',start:'2027-11',len:12,paid:'2026-11-10'}]);await p.click('[data-ann-edit]');await W(200);
  await p.evaluate(()=>{state.prefs.annual=[];save()});await W(300);await p.click('#pickBtns .primary');await W(300);
  eq('eliminata intanto da un altro dispositivo: Salva la rimette',await p.evaluate(()=>state.prefs.annual.map(a=>a.name)),['Canone']);
  // 6) importi nascosti: anche la previsione «a fine mese arriveresti a circa…»
  await p.evaluate(()=>{const ex=[];for(let k=1;k<12;k++)for(let d=1;d<28;d+=2)ex.push({id:'h'+k+'_'+d,date:`2026-${String(k).padStart(2,'0')}-${String(d).padStart(2,'0')}`,amount:20,category:'Spesa',note:'x',u:1});
    for(let d=1;d<=19;d+=2)ex.push({id:'n'+d,date:`2026-12-${String(d).padStart(2,'0')}`,amount:23,category:'Spesa',note:'x',u:1});
    Object.assign(state,{expenses:ex,budgets:{Spesa:250}});state.prefs={};idxValid=false;save();setPriv(false);show('dash')});await W(500);
  const tip=()=>p.evaluate(()=>(buildTips?.()||[]).map(t=>t.text||'').find(t=>/arriveresti a circa/.test(t))||'');
  const t1=await tip();await p.evaluate(()=>setPriv(true));await W(300);const t2=await tip();
  eq('la previsione c’è (con l’importo) e con gli importi nascosti non mostra cifre in euro',[/circa <b>[\d.]+\s€/.test(t1),t2!==''&&!/\d\s?€/.test(t2)],[true,true]);
  // 7) doppio clic su Salva: la spesa dopo non si salva da sola
  const q=await open({viewport:{width:1280,height:800}});await seed(q,EX);await q.evaluate(()=>{annFromExpenses(state.expenses.slice())});await W(500);
  const bb=await q.locator('#pickBtns .primary').boundingBox();for(const k of[1,2]){await q.mouse.move(bb.x+20,bb.y+10);await q.mouse.down({clickCount:k});await q.mouse.up({clickCount:k});await W(k===1?300:0)}   // il secondo clic arriva 300 ms dopo, a finestra nuova già aperta
  await W(200);
  eq('doppio clic su Salva: salvata solo la prima, la seconda aspetta',await q.evaluate(()=>[state.prefs.annual.map(a=>a.name),$('pickDlg').open,$('annName').value]),[['Bollo'],true,'Antivirus']);
  await W(300);await q.click('#pickBtns .primary');await W(200);eq('…e poi si salva con un altro clic',await q.evaluate(()=>state.prefs.annual.length),2);
  eq('nessun errore in pagina',errs,[]);
  await b.close();console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})();
