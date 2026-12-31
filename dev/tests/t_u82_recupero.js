// 2026.12.82 · richiesta dell'utente: la spesa annuale è già pagata per intero; nei mesi dopo, fino alla scadenza, si recupera a quote e poi FINISCE.
// Nessun «da pagare», nessun rinnovo se non scelto; la spesa nuova esce per intero. Solo dati INVENTATI. Uso: node dev/tests/t_u82_recupero.js (APP=…, SHOTS=…)
const path=require('path');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),SH=process.env.SHOTS;
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g)+' atteso '+JSON.stringify(w)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch(),errs=[];
  const open=async when=>{const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'}),p=await c.newPage();await p.clock.setFixedTime(new Date(when));p.on('pageerror',e=>errs.push(e.message));
    await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await W(850);
    await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close();globalThis.SEED=(ex,an,sal)=>{Object.assign(state,{expenses:ex.map(([id,date,amount,category,note])=>({id,date,amount,category,note:note||'',u:1})),incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],loans:[],debts:[],salary:sal||{},cats:['Auto','Spesa']});state.prefs={annual:an||[]};idxValid=false;save();render()}});return p};
  const okB=async p=>{await p.click('#pickBtns button:has-text("Salva")');await W(300)};
  const A={id:'a',name:'Assicurazione',amount:600,month:11,cat:'Auto',from:'2026-12',paid:'2026-11-10',start:'2027-11',len:12,lastId:'e1'};
  const E1=['e1','2026-11-10',600,'Auto','Assicurazione'];

  // ---------- l'esempio dell'utente, mese per mese ----------
  let p=await open('2026-12-20T10:00:00+01:00');
  await p.evaluate(e=>{SEED([e]);annFromExpenses([state.expenses[0]])},E1);await W(300);
  eq('finestra: data, scadenza, rinnovo «No»',await p.evaluate(()=>[$('annDate').value,$('annDue').value,$('annRin').value,$('annRin').selectedOptions[0].textContent]),['2026-11-10','2027-11','','No, finisce alla scadenza']);
  eq('finestra: conto',(await p.textContent('#annCalc')).replace(/\s+/g,' '),'12 mesi, da dicembre 2026 a novembre 2027600,00 € ÷ 12 = 50,00 € al mese. Con questo mese ne hai recuperati 50,00 €. Poi finisce.');
  if(SH)await p.screenshot({path:path.join(SH,'u82_finestra.png')});
  await okB(p);
  const M=(Y,k)=>p.evaluate(([Y,k])=>{const m=annMonth(Y,k);return[m.q,m.acc,m.n]},[Y,k]);
  eq('novembre 2026: nessuna quota',await M(2026,11),[0,0,0]);
  for(let i=1;i<=12;i++){const t=2026*12+10+i;eq(`mese ${i} di 12`,await M(Math.floor(t/12),t%12+1),[50,50*i,1])}
  eq('dicembre 2027: finito, nessun rinnovo',await M(2027,12),[0,0,0]);eq('novembre 2028: niente',await M(2028,11),[0,0,0]);
  eq('Piani',await p.evaluate(()=>{show('budget');render();return $('annList').textContent.replace(/\s+/g,' ').includes('Recuperati 50,00 € di 600,00 € · 50,00 € al mese · ancora 11 mesi · pagata il 10/11/2026')&&!/scad|rinnov|da pagare/i.test($('annList').textContent)}),true);
  if(SH)await p.screenshot({path:path.join(SH,'u82_piani.png')});

  // ---------- «Oggi puoi spendere» ----------
  eq('dicembre: −50 €',await p.evaluate(e=>{const a=state.prefs.annual;SEED([e],a,{'2026-12':2000});return dailyAllowance().avail},E1),1950);
  p=await open('2026-11-20T10:00:00+01:00');
  eq('novembre 2026: escono tutti i 600 €',await p.evaluate(([e,a])=>{SEED([e],[a],{'2026-11':2000});return dailyAllowance().avail},[E1,A]),1400);
  p=await open('2027-11-20T10:00:00+01:00');
  eq('novembre 2027: spesa nuova da 650 € per intero, più l\'ultima quota della vecchia',await p.evaluate(([e,a])=>{SEED([e,['e2','2027-11-15',650,'Auto','Assicurazione']],[a],{'2027-11':2000});return[dailyAllowance().avail,annMonth(2027,11).q]},[E1,A]),[1300,50]);
  await p.evaluate(()=>{annFromExpenses([state.expenses[1]])});await W(300);await okB(p);
  eq('la nuova si recupera col suo importo: 54,17 € da dicembre 2027',await p.evaluate(()=>[annMonth(2027,11).q,annMonth(2027,12).q,annMonth(2028,11).acc,annMonth(2028,12).n]),[50,54.17,650,0]);

  // ---------- alla scadenza e dopo: nessun avviso «da pagare» ----------
  for(const d of['2027-10-31','2027-11-01','2027-11-30','2027-12-05']){const q=await open(d+'T10:00:00+01:00');
    eq(d+': niente «scade», «paga» o previsione',await q.evaluate(([e,a])=>{SEED([e],[a],{});const t=buildTips().map(x=>x.id).filter(x=>/^ann/.test(x)),n=next30().items.length;show('budget');render();return[t.length,n,/✓ Recuperata/.test($('annList').textContent)]},[E1,A]),[0,0,d>'2027-12']);await q.context().close()}

  // ---------- rinnovo: solo se scelto ----------
  p=await open('2026-12-20T10:00:00+01:00');
  await p.evaluate(a=>{SEED([],[a]);show('budget');openAnnual('a')},A);await W(300);await p.selectOption('#annRin','12');await okB(p);
  eq('rinnovo scelto: ricomincia da 50 €',await p.evaluate(()=>[annMonth(2027,11),annMonth(2027,12),annMonth(2028,11)].map(m=>[m.q,m.acc])),[[50,600],[50,50],[50,600]]);
  await p.evaluate(()=>{openAnnual('a')});await W(300);eq('la scelta resta scritta',await p.inputValue('#annRin'),'12');await p.selectOption('#annRin','');await okB(p);
  eq('spento: di nuovo finisce',await p.evaluate(()=>[annMonth(2027,12).q,'rin' in state.prefs.annual[0]]),[0,false]);
  // spesa nuova uguale a una che si rinnova: niente quota doppia
  p=await open('2027-12-05T10:00:00+01:00');
  await p.evaluate(a=>{SEED([['e2','2027-11-15',660,'Auto','Assicurazione']],[{...a,rin:12}]);annFromExpenses([state.expenses[0]])},A);await W(300);await okB(p);
  eq('spesa nuova su una che si rinnovava: una quota sola',await p.evaluate(()=>[annMonth(2027,12).q,state.prefs.annual.filter(x=>x.rin).length]),[55,0]);

  // ---------- voci delle versioni prima: rinnovo spento da solo ----------
  p=await open('2026-12-20T10:00:00+01:00');
  for(const[n,a,w]of[['81 con «ogni 6 mesi» proposto dall\'app',{...A,per:6},[50,50,0]],['80 senza spesa collegata',{...A,lastId:undefined},[50,50,0]],['79 senza data',{id:'v',name:'Moto',amount:480,month:3,cat:'Auto',from:'2026-12',start:'2027-03'},[120,120,0]],['75 solo col mese',{id:'v',name:'Moto',amount:480,month:3,cat:'Auto',from:'2026-12'},[120,120,0]]])
    eq('voce della '+n,await p.evaluate(a=>{SEED([],[JSON.parse(JSON.stringify(a))]);const m=annMonth(2026,12);return[m.q,m.acc,annMonth(2027,12).q]},a),w);
  eq('nessun errore in pagina',errs,[]);
  await b.close();console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})();
