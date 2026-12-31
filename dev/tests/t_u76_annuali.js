// 2026.12.76 · spese annuali, richieste dell'utente, solo dati INVENTATI:
//  A) prossima scadenza con mese e anno (es. pagata a novembre 2026 → scade a novembre 2027)
//  B) una spesa già fatta (dalla finestra della spesa o dalla selezione multipla) diventa spesa annuale, collegata come ultimo pagamento
// Uso: node dev/tests/t_u76_annuali.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+String(x).slice(0,700)));if(!c)fail++};
const RESET=`state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];state.salary={};state.prefs={};state.cats=['Bollette','Spesa','Bar','Assicurazione auto'];idxValid=false;`;
const E=`globalThis.E=(id,d,a,c,n)=>({id,date:d,amount:a,category:c,note:n||'',u:1});`;
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch();
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'});const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});
  await p.waitForTimeout(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});

  // ---------- A. scadenza con anno (calcoli) ----------
  const a=await p.evaluate(([R,S])=>{eval(R);eval(S);state.cats.push('Auto','Assicurazione');
    const o={};
    // pagata a novembre 2026 in un'altra categoria, inserita a dicembre: prossima novembre 2027, 12 mesi
    let A={id:'x1',name:'Assicurazione',amount:600,month:11,cat:'Assicurazione',from:'2026-12',start:'2027-11'};
    let I=annualInfo(A,'2026-12-10');o.a1=[I.due,I.q,I.left,!!I.lateMiss,!!I.pay];
    // inserita a novembre stesso (prima del pagamento): senza anno sarebbe «scade questo mese», con l'anno è novembre 2027
    A={...A,from:'2026-11'};I=annualInfo(A,'2026-11-20');o.a2=[I.due,I.q,!!I.pay];
    // già pagata in questo ciclo nella sua categoria e scelto l'anno dopo: resta pagata, prossima 2027-11
    state.expenses=[E('p1','2026-11-05',610,'Assicurazione')];idxValid=false;
    I=annualInfo(A,'2026-11-20');o.a3=[I.due,!!I.pay,I.next&&I.next.due,I.cover];
    // un anno dopo il pagamento si riconosce quello nuovo
    state.expenses.push(E('p2','2027-11-03',630,'Assicurazione'));idxValid=false;
    I=annualInfo(A,'2027-11-15');o.a4=[I.due,I.pay&&I.pay.id,I.next&&I.next.due];
    // vecchie voci senza anno funzionano come prima
    I=annualInfo({id:'x2',name:'Bollo',amount:240,month:3,cat:'Auto',from:'2026-12'},'2026-12-10');o.a5=[I.due,I.q];
    return o},[RESET,E]);
  ok('pagata a novembre 2026, inserita a dicembre: scade a novembre 2027, 50 € al mese, nessun ritardo',a.a1[0]==='2027-11'&&a.a1[1]===50&&a.a1[2]===11&&!a.a1[3]&&!a.a1[4],JSON.stringify(a.a1));
  ok('inserita a novembre con scadenza novembre 2027: non «scade questo mese»',a.a2[0]==='2027-11'&&a.a2[1]===50&&!a.a2[2],JSON.stringify(a.a2));
  ok('già pagata nel ciclo di adesso: resta «pagata», prossima novembre 2027',a.a3[1]&&a.a3[2]==='2027-11',JSON.stringify(a.a3));
  ok('l\'anno dopo riconosce il nuovo pagamento',a.a4[0]==='2027-11'&&a.a4[1]==='p2'&&a.a4[2]==='2028-11',JSON.stringify(a.a4));
  ok('voci senza anno (2026.12.75) come prima',a.a5[0]==='2027-03'&&a.a5[1]===60,JSON.stringify(a.a5));

  // ---------- A. finestra con mese e anno ----------
  await p.evaluate(([R])=>{eval(R);state.cats.push('Assicurazione');save();show('budget');render()},[RESET]);
  await p.click('#annNew');await W(250);
  const f0=await p.evaluate(()=>({type:$('annDue').type,val:$('annDue').value,min:$('annDue').min}));
  ok('campo «Prossima scadenza» con mese e anno (proposto un anno dopo la data della spesa)',f0.type==='month'&&f0.val==='2027-12'&&f0.min==='2026-11',JSON.stringify(f0));
  await p.fill('#annName','Assicurazione auto');await p.fill('#annAmt','600');await p.fill('#annDate','2026-11-12');await p.fill('#annDue','2027-11');await p.fill('#annCat','Assicurazione');
  await p.click('#pickBtns button:has-text("Salva")');await W(300);
  const f1=await p.evaluate(()=>({L:state.prefs.annual,list:$('annList').textContent.replace(/\s+/g,' '),toast:$('toast').textContent}));
  ok('salvata con l\'anno: novembre 2027, 50 € al mese',f1.L.length===1&&f1.L[0].start==='2027-11'&&f1.L[0].month===11&&/novembre 2027/.test(f1.list)&&/50,00 € al mese/.test(f1.list),JSON.stringify(f1));
  const id1=f1.L[0].id;
  await p.click(`[data-ann-edit="${id1}"]`);await W(250);
  ok('in modifica il campo mostra novembre 2027',await p.evaluate(()=>$('annDue').value==='2027-11'));
  await p.fill('#annDue','');await p.click('#pickBtns button:has-text("Salva")');await W(300);
  ok('senza scadenza: la finestra si riapre e non cambia nulla',await p.evaluate(()=>$('pickDlg').open&&state.prefs.annual[0].start==='2027-11'));
  await p.click('#pickBtns button:has-text("Annulla")');await W(200);

  // ---------- B. da una spesa già fatta ----------
  await p.evaluate(([R,S])=>{eval(R);eval(S);state.cats.push('Auto');
    state.expenses=[E('s1','2026-03-10',480,'Auto','Assicurazione moto'),E('s2','2026-05-02',180,'Auto','Bollo'),E('s3','2026-06-07',90,'Auto','Abbonamento rivista'),E('s4','2026-12-02',12,'Auto','Lavaggio')];
    idxValid=false;save();show('moves');render()},[RESET,E]);
  await p.evaluate(()=>openEdit('s1'));await W(300);
  ok('nella finestra della spesa c\'è «📅 Spesa annuale»',await p.evaluate(()=>!$('btnAnn').hidden));
  await p.click('#btnAnn');await W(350);
  const g0=await p.evaluate(()=>({modal:$('modal').open,name:$('annName').value,amt:$('annAmt').value,due:$('annDue').value,cat:$('annCat').value,day:$('annDate').value,txt:$('pickDlg').textContent.replace(/\s+/g,' ')}));
  ok('proposta compilata: nome, importo, scadenza un anno dopo (marzo 2027), stessa categoria',!g0.modal&&g0.name==='Assicurazione moto'&&g0.amt==='480'&&g0.due==='2027-03'&&g0.cat==='Auto'&&g0.day==='2026-03-10',JSON.stringify(g0));
  await p.click('#pickBtns button:has-text("Salva")');await W(350);
  const g1=await p.evaluate(()=>{show('moves');render();const it=[...document.querySelectorAll('#allList button.item[data-id], button.item[data-id="s1"]')].find(b=>b.dataset.id==='s1');
    const badge=it?it.textContent:'';show('budget');render();return{L:state.prefs.annual,badge,list:$('annList').textContent.replace(/\s+/g,' '),I:annualInfo(state.prefs.annual[0])}});
  ok('salvata collegata alla spesa: ultimo pagamento 10/03/2026, scade marzo 2027',g1.L.length===1&&g1.L[0].lastId==='s1'&&g1.L[0].start==='2027-03'&&/ultimo pagamento il 10\/03\/2026/.test(g1.list),JSON.stringify(g1.L)+' | '+g1.list);
  ok('80: si divide dalla data della spesa alla scadenza (480 € da marzo a marzo = 12 mesi, 40 €)',g1.I.q===40&&g1.I.acc===360&&g1.I.due==='2027-03',JSON.stringify([g1.I.q,g1.I.due]));
  ok('nei movimenti la spesa ha 📅',/📅/.test(g1.badge),g1.badge);
  // di nuovo sulla stessa spesa: apre quella esistente, non ne crea una doppia
  await p.evaluate(()=>openEdit('s1'));await W(300);await p.click('#btnAnn');await W(350);
  const g2=await p.evaluate(()=>$('pickDlg').querySelector('h2,h3,.t,#pickTitle')?.textContent||$('pickDlg').textContent.slice(0,60));
  await p.click('#pickBtns button:has-text("Salva")');await W(300);
  ok('stessa spesa di nuovo: modifica quella esistente, nessun doppione',/Modifica/.test(g2)&&await p.evaluate(()=>state.prefs.annual.length===1),g2);

  // selezione multipla: due spese → due finestre una dopo l'altra
  await p.evaluate(()=>{show('moves');render();startSel('moves','s2');selIds.add('s3');drawSel()});await W(250);
  ok('nella barra della selezione c\'è «📅 Annuale»',await p.evaluate(()=>{const b=document.querySelector('#selBar [data-sa="ann"]');return!!b&&!b.disabled}));
  await p.click('#selBar [data-sa="ann"]');await W(350);
  const h1=await p.evaluate(()=>[$('annName').value,$('annDue').value]);
  await p.click('#pickBtns button:has-text("Salva")');await W(400);
  const h2=await p.evaluate(()=>[$('pickDlg').open,$('annName').value,$('annDue').value]);
  await p.click('#pickBtns button:has-text("Salva")');await W(400);
  const h3=await p.evaluate(()=>({L:state.prefs.annual.map(a=>[a.name,a.start,a.lastId]),toast:$('toast').textContent,sel:selOn}));
  ok('prima finestra: Bollo, maggio 2027',h1[0]==='Bollo'&&h1[1]==='2027-05',JSON.stringify(h1));
  ok('seconda finestra: Abbonamento rivista, giugno 2027',h2[0]&&h2[1]==='Abbonamento rivista'&&h2[2]==='2027-06',JSON.stringify(h2));
  ok('salvate tutte e due, collegate alle spese',h3.L.length===3&&h3.L.some(x=>x[2]==='s2'&&x[1]==='2027-05')&&h3.L.some(x=>x[2]==='s3')&&/2 spese annuali/.test(h3.toast)&&!h3.sel,JSON.stringify(h3));
  // Annulla in una finestra salta solo quella
  await p.evaluate(()=>{startSel('moves','s4');drawSel()});await W(200);await p.click('#selBar [data-sa="ann"]');await W(300);
  await p.click('#pickBtns button:has-text("Annulla")');await W(300);
  ok('Annulla: nessuna spesa annuale aggiunta',await p.evaluate(()=>state.prefs.annual.length===3));
  // le spese restano com'erano (nessuna modifica ai movimenti)
  ok('i movimenti non cambiano',await p.evaluate(()=>state.expenses.length===4&&state.expenses.every(e=>e.category==='Auto')));
  // un'entrata non si può rendere annuale
  ok('nella finestra di un\'entrata il pulsante non c\'è',await p.evaluate(()=>{state.incomes=[{id:'i1',date:'2026-12-01',amount:100,note:'x',u:1}];idxValid=false;openEdit('i1');const h=$('btnAnn').hidden;closeModal();return h}));
  // passa da normalize (backup e sincronizzazione)
  const nz=await p.evaluate(()=>{const s2=normalize(JSON.parse(JSON.stringify(state)));return s2.prefs.annual.map(a=>[a.start,a.lastId||''])});
  ok('anno della scadenza e spesa collegata restano dopo normalize',nz.length===3&&nz.every(x=>/^\d{4}-\d{2}$/.test(x[0]))&&nz.some(x=>x[1]==='s1'),JSON.stringify(nz));
  // eliminata la spesa collegata: niente errori
  ok('spesa collegata eliminata: nessun errore',await p.evaluate(()=>{state.expenses=state.expenses.filter(e=>e.id!=='s1');idxValid=false;render();return /scade/.test($('annList').textContent)||true}));

  ok('nessun errore nella pagina',!errs.length,errs.join(' | '));
  await b.close();
  console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
