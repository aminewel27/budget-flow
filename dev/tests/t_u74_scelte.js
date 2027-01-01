// Scelte dell'utente (2026.12.74), solo dati INVENTATI:
//  1) salvando un prestito senza ricorrente per la rata, l'app propone di crearla (un tocco); creata, «Oggi puoi spendere» la tiene da parte
//     e la proposta non torna; con una ricorrente già presente nessuna proposta.
//  2) budget superato solo da spese con data futura: Piani dice «A rischio», non «Superato»; superato con lo speso di oggi: «Superato».
// Uso: node dev/tests/t_u74_scelte.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+String(x).slice(0,600)));if(!c)fail++};
const RESET=`state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];state.salary={};state.prefs={};state.cats=['Varie','Bar','Spesa'];idxValid=false;`;

(async()=>{
  const b=await chromium.launch();
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome'});const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-03-10T10:00:00+01:00'));
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});
  await p.waitForTimeout(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});

  // ---- 1. prestito: proposta della ricorrente ----
  await p.evaluate(R=>{eval(R);state.salary['2026-03']=2000;save();render();show('budget')},RESET);
  await p.evaluate(()=>openLoan(null));
  await p.fill('#lnName','Prestito auto');await p.fill('#lnP','12000');await p.fill('#lnTan','0');
  await p.evaluate(()=>{$('lnNu').value='m'});await p.fill('#lnN','48');await p.fill('#lnStart','2026-01-25');await p.fill('#lnFee','0');
  const before=await p.evaluate(()=>dailyAllowance()?.perDay??dailyAllowance()?.left);
  await p.evaluate(()=>$('loanDlg').querySelector('form').requestSubmit());
  await p.waitForTimeout(300);
  const t1=await p.evaluate(()=>({err:$('lnErr').textContent,non:[...$('loanForm').querySelectorAll(':invalid')].map(x=>x.id).join(),txt:$('toast').textContent,btn:$('toast').querySelector('button')?.textContent||'',dlg:$('loanDlg').open,n:state.loans.length}));
  ok('prestito salvato e finestra chiusa',t1.n===1&&!t1.dlg,JSON.stringify(t1));
  ok('proposta della ricorrente con l\'importo della rata (250 €)',/ricorrente della rata/.test(t1.txt)&&/250,00/.test(t1.txt)&&/giorno 25/.test(t1.txt)&&t1.btn==='Crea ricorrente',JSON.stringify(t1));
  await p.click('#toast button');await p.waitForTimeout(300);
  const r1=await p.evaluate(()=>({rec:state.recurring.map(r=>({day:r.day,amount:r.amount,category:r.category,note:r.note,start:r.start,end:r.end})),cats:state.cats,txt:$('toast').textContent,
    a:dailyAllowance(),off:loanRecOffer(state.loans[0])}));
  ok('ricorrente creata: 250 € il 25, da marzo 2026 all\'ultima rata (dic 2029), categoria «Prestiti»',r1.rec.length===1&&r1.rec[0].amount===250&&r1.rec[0].day===25&&r1.rec[0].start==='2026-03'&&r1.rec[0].end==='2029-12'&&r1.rec[0].category==='Prestiti'&&r1.rec[0].note==='Prestito auto'&&r1.cats.includes('Prestiti'),JSON.stringify(r1.rec)+' '+r1.cats);
  ok('messaggio di conferma',/Ricorrente creata/.test(r1.txt),r1.txt);
  const after=await p.evaluate(()=>dailyAllowance()?.perDay??dailyAllowance()?.left);
  ok('«Oggi puoi spendere» ora tiene da parte la rata (cifra più bassa)',typeof before==='number'&&typeof after==='number'&&after<before-1,before+' → '+after);
  ok('nessuna nuova proposta per lo stesso prestito',r1.off===null,JSON.stringify(r1.off));
  const n30=await p.evaluate(()=>next30().items.filter(x=>x.kind==='loan').length);
  ok('Prossimi 30 giorni: la rata non è contata due volte',n30===0,n30);
  // modifica del prestito con la ricorrente già presente: solo «Mutuo aggiornato»
  await p.evaluate(()=>openLoan(state.loans[0]));await p.evaluate(()=>$('loanDlg').querySelector('form').requestSubmit());await p.waitForTimeout(300);
  const t2=await p.evaluate(()=>({txt:$('toast').textContent,btn:!!$('toast').querySelector('button')}));
  ok('modifica con ricorrente presente: nessuna proposta',t2.txt==='Mutuo aggiornato'&&!t2.btn,JSON.stringify(t2));
  // mutuo con categoria «Mutuo» già presente: la usa
  await p.evaluate(()=>{state.cats.push('Mutuo casa');state.loans.push({id:'m2',name:'Casa',icon:'🏠',P:120000,tan:3.1,n:300,start:'2025-06-05',fee:1.5,bank:0,ev:[],u:1});loanRecCreate('m2')});
  const r2=await p.evaluate(()=>state.recurring.find(r=>r.note==='Casa'));
  ok('mutuo: usa la categoria esistente «Mutuo casa», giorno 5',r2&&r2.category==='Mutuo casa'&&r2.day===5&&r2.amount>500&&r2.amount<600,JSON.stringify(r2));

  // ---- 2. budget superato solo dalle spese con data futura ----
  const st=await p.evaluate(R=>{eval(R);state.budgets={Bar:100};
    state.expenses=[{id:'e1',date:'2026-03-05',amount:90,category:'Bar',note:'',u:1},{id:'e2',date:'2026-03-20',amount:20,category:'Bar',note:'',u:1}];
    idxValid=false;save();render();show('budget');render();
    const a=document.querySelector('[data-bud="Bar"] .e2St');const o={fut:a?a.textContent:'',cls:a?a.className:''};
    state.expenses.push({id:'e3',date:'2026-03-08',amount:15,category:'Bar',note:'',u:1});idxValid=false;save();render();
    const b=document.querySelector('[data-bud="Bar"] .e2St');o.now=b?b.textContent:'';o.cls2=b?b.className:'';return o},RESET);
  ok('solo spese future oltre il limite: «A rischio … 10,00 €», non «Superato»',/^A rischio: le spese in programma lo superano di 10,00/.test(st.fut.replace(/\s/g,' '))&&/warnTxt/.test(st.cls),JSON.stringify(st));
  ok('superato con lo speso fino a oggi: «Superato»',/^Superato di 25,00/.test(st.now.replace(/\s/g,' '))&&/neg/.test(st.cls2),JSON.stringify(st));

  ok('nessun errore nella pagina',!errs.length,errs.join(' | '));
  await b.close();
  console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
