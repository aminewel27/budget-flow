// 2026.12.80 · richiesta dell'utente: la quota si divide sui mesi tra la data della spesa e la scadenza. Solo dati INVENTATI.
// Uso: node dev/tests/t_u80_durata.js   (APP=percorso/index.html per un'altra copia · SHOTS=cartella per le immagini)
const path=require('path');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),SH=process.env.SHOTS;
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g)+' atteso '+JSON.stringify(w)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch(),c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'}),p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));const errs=[];p.on('pageerror',e=>errs.push(e.message));
  const wait=async()=>{await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden)};
  await p.goto('file://'+APP);await wait();await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await W(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  const seed=(ex=[],an=[])=>p.evaluate(([ex,an])=>{Object.assign(state,{expenses:ex.map(([id,date,amount,category,note])=>({id,date,amount,category,note:note||'',u:1})),incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],loans:[],salary:{'2026-12':2000},cats:['Auto','Spesa']});
    state.prefs={annual:an};idxValid=false;save();show('budget');render()},[ex,an]);
  const fill=async f=>{for(const[k,v]of Object.entries(f))k==='#annRin'?await p.selectOption(k,v):await p.fill(k,v)};
  const okB=async()=>{await p.click('#pickBtns button:has-text("Salva")');await W(250)};
  const add=async f=>{await p.click('#annNew');await W(200);await fill(f);const t=(await p.textContent('#annCalc')).replace(/\s+/g,' ').trim();await okB();return t};
  const R=(k='2026-12')=>p.evaluate(k=>{const a=state.prefs.annual[0],I=annualInfo(a,k+'-20'),M=annMonth(+k.slice(0,4),+k.slice(5));return[I.due,I.q,M.q,M.acc]},k);

  // l'esempio dell'utente: pagata a novembre 2026, scade a novembre 2027
  await seed();
  await p.click('#annNew');await W(200);await fill({'#annName':'Assicurazione auto','#annAmt':'600','#annDate':'2026-11-10'});
  eq('la scadenza segue la data della spesa (un anno dopo)',await p.inputValue('#annDue'),'2027-11');
  if(SH)await p.screenshot({path:path.join(SH,'u80_finestra.png')});
  eq('conto scritto nella finestra',(await p.textContent('#annCalc')).replace(/\s+/g,' '),'12 mesi, da dicembre 2026 a novembre 2027600,00 € ÷ 12 = 50,00 € al mese. Con questo mese ne hai recuperati 50,00 €. Poi finisce.');
  await okB();
  eq('novembre 2026: niente quota (i soldi escono tutti)',await p.evaluate(()=>annMonth(2026,11).q),0);
  eq('dicembre 2026: 50 €',await R(),['2027-11',50,50,50]);eq('ottobre 2027: 550 € recuperati',await R('2027-10'),['2027-11',50,50,550]);eq('novembre 2027: 600 € recuperati',await R('2027-11'),['2027-11',50,50,600]);
  eq('inserita più tardi non cambia: marzo → marzo, sempre 12 mesi',await(async()=>{await seed();await add({'#annName':'Bollo','#annAmt':'240','#annDate':'2026-03-05'});return R()})(),['2027-03',20,20,180]);
  // «0» = non ho messo da parte niente: si divide su quello che resta (dicembre–marzo)
  await p.click('[data-ann-edit]');await W(200);eq('in modifica: data, scadenza e campo vuoto',await p.evaluate(()=>[$('annDate').value,$('annDue').value,$('annSaved').value]),['2026-03-05','2027-03','']);
  await fill({'#annSaved':'0'});eq('conto con 0 già da parte',/240,00 € ÷ 4 = 60,00 € al mese \(i 4 mesi che restano\)/.test((await p.textContent('#annCalc')).replace(/\s+/g,' ')),true);await okB();
  eq('con 0: 60 € al mese da dicembre',await R(),['2027-03',60,60,60]);
  await p.click('[data-ann-edit]');await W(200);eq('lo 0 resta scritto',await p.inputValue('#annSaved'),'0');await fill({'#annSaved':''});await okB();eq('tolto lo 0: torna 20 €',await R(),['2027-03',20,20,180]);
  // durate diverse
  await seed();await add({'#annName':'Polizza 6 mesi','#annAmt':'300','#annDate':'2026-10-10','#annDue':'2027-04'});
  eq('6 mesi: 50 € al mese, nessun rinnovo proposto',[await R(),await p.evaluate(()=>[state.prefs.annual[0].per,state.prefs.annual[0].rin])],[['2027-04',50,50,100],[null,null]]);
  eq('6 mesi: dopo aprile 2027 è finita',await R('2027-06'),['2027-04',50,0,0]);
  await seed();await add({'#annName':'Polizza 6 mesi','#annAmt':'300','#annDate':'2026-10-10','#annDue':'2027-04','#annRin':'6'});
  eq('6 mesi con rinnovo scelto: riparte fino a ottobre 2027',await R('2027-06'),['2027-10',50,50,100]);
  await seed();await add({'#annName':'Due anni','#annAmt':'480','#annDate':'2026-11-10','#annDue':'2028-11'});
  eq('24 mesi: 20 € al mese, anche nel secondo anno',[await R(),await R('2027-12'),await R('2028-11')],[['2028-11',20,20,20],['2028-11',20,20,260],['2028-11',20,20,480]]);
  await seed();await add({'#annName':'Sette mesi','#annAmt':'700','#annDate':'2026-11-10','#annDue':'2027-06'});
  eq('7 mesi: 100 € al mese; poi finisce',[await R(),await R('2027-07')],[['2027-06',100,100,100],['2027-06',100,0,0]]);
  // spesa di oggi: quota dal mese prossimo, e la Home lo dice
  await seed();await add({'#annName':'Oggi','#annAmt':'120'});eq('spesa di oggi: 12 mesi, da gennaio',[await R('2027-01'),await p.evaluate(()=>{show('dash');render();return $('heroAnnS').textContent.replace(/\s/g,' ')})],[['2027-12',10,10,10],'Da gennaio 2027: 10,00 € al mese.']);
  // errori
  for(const[n,f]of[['scadenza nello stesso mese della spesa',{'#annDate':'2026-12-01','#annDue':'2026-12'}],['scadenza prima della spesa',{'#annDate':'2027-03-01','#annDue':'2027-01'}],['senza data',{'#annDate':''}]]){
    await seed();await p.click('#annNew');await W(200);await fill({'#annName':'X','#annAmt':'100',...f});await okB();
    eq(n+': non salva, la finestra resta coi dati',await p.evaluate(()=>[$('pickDlg').open,$('annName').value,state.prefs.annual.length]),[true,'X',0]);await p.click('#pickBtns button:has-text("Annulla")');await W(150)}
  // da una spesa già fatta + rinnovo pagato
  await seed([['s1','2026-11-10',600,'Auto','Assicurazione']]);await p.evaluate(()=>{annFromExpenses([state.expenses[0]])});await W(250);
  eq('da una spesa: data e scadenza già compilate',await p.evaluate(()=>[$('annDate').value,$('annDue').value]),['2026-11-10','2027-11']);await okB();eq('da una spesa: 50 €',await R(),['2027-11',50,50,50]);
  const cov=await p.evaluate(()=>{state.expenses.push({id:'s2',date:'2027-11-08',amount:620,category:'Auto',note:'Assicurazione',u:1});idxValid=false;save();render();const M=annMonth(2027,11);return[M.q,M.acc,annMonth(2027,12).q,state.prefs.annual.length]});
  eq('spesa nuova a novembre 2027: la vecchia finisce e basta, nessun conto nuovo da solo',cov,[50,600,0,1]);
  // voci della 76–79: si convertono da sole all'apertura; quelle con «già messo da parte» o senza spesa collegata restano com'erano
  const ex=[['s1','2026-03-10',480,'Auto','Moto']],old={id:'v',name:'Moto',amount:480,month:3,cat:'Auto',from:'2026-12',start:'2027-03'};
  for(const[n,a,w]of[['collegata a una spesa: dalla data della spesa',{...old,lastId:'s1'},['2027-03',40,40,360]],['non collegata: invariata',old,['2027-03',120,120,120]],['con «già messo da parte»: invariata',{...old,lastId:'s1',saved:80,savedFor:'2027-03'},['2027-03',100,100,180]]]){
    await seed(ex,[a]);await W(700);await p.reload();await wait();await W(300);eq('vecchia voce '+n,await R(),w);
    await p.evaluate(()=>{show('budget');render()});await p.click('[data-ann-edit]');await W(200);await okB();eq('…riaperta e salvata: conta dalla data mostrata nella finestra',await R(),w)}
  eq('i dati salvati passano il controllo dei backup',await p.evaluate(()=>PREF_OK.annual(state.prefs.annual)),true);
  eq('nessun errore in pagina',errs,[]);
  await b.close();console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})();
