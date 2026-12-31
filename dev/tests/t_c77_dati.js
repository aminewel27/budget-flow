// 2026.12.77 · agente C: controlli sui dati (sincronizzazione, backup vecchi, spese divise). Solo dati INVENTATI.
//  1) mergeStates: a parità di orario due versioni diverse (mutuo, etichetta) convergono su tutti i dispositivi
//  2) normalize: importi scritti come testo all'italiana in ricorrenti, debiti, obiettivi, mutui, conti, budget non fanno sparire la voce
//  3) spesa divisa senza conto: salvarla senza cambiare nulla non ritocca il debito collegato
// Uso: node dev/tests/t_c77_dati.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+String(x).slice(0,700)));if(!c)fail++};
(async()=>{
  const b=await chromium.launch();
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'});const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});
  await p.waitForTimeout(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});

  // ---------- 1. unione a parità di orario ----------
  const m=await p.evaluate(()=>{const o={};
    const A=normalize({expenses:[{id:'e1',date:'2026-11-01',amount:5,category:'Spesa',note:'',u:100,tag:'Mare'}]}),B=normalize({expenses:[{id:'e1',date:'2026-11-01',amount:5,category:'Spesa',note:'',u:100,tag:'Monti'}]});
    o.t=[mergeStates(A,B).expenses[0].tag,mergeStates(B,A).expenses[0].tag];
    const LA=normalize({loans:[{id:'L',name:'Casa',P:1000,n:10,tan:2,start:'2026-01-01',u:5}]}),LB=normalize({loans:[{id:'L',name:'Casa',P:2000,n:10,tan:2,start:'2026-01-01',u:5}]});
    o.l=[mergeStates(LA,LB).loans[0].P,mergeStates(LB,LA).loans[0].P];
    // stessa versione: resta la copia locale (con la ricevuta in memoria), anche se il cloud non ha il contenuto della ricevuta
    const R1=normalize({expenses:[{id:'e2',date:'2026-11-02',amount:7,category:'Spesa',note:'x',u:9,receipt:{fid:'img_1',size:3,data:'data:image/png;base64,AA'}}]}),R2=normalize({expenses:[{id:'e2',date:'2026-11-02',amount:7,category:'Spesa',note:'x',u:9,receipt:{fid:'img_1',size:3}}]});
    o.r=[mergeStates(R1,R2).expenses[0].receipt.data,mergeStates(R2,R1).expenses[0].receipt.data];
    return o});
  ok('1a etichetta diversa, stesso orario: i due dispositivi tengono la stessa versione',m.t[0]===m.t[1],JSON.stringify(m.t));
  ok('1b mutuo con importo diverso, stesso orario: stessa versione su entrambi',m.l[0]===m.l[1],JSON.stringify(m.l));
  ok('1c stessa spesa con e senza contenuto della ricevuta: resta la copia locale',!!m.r[0]&&!m.r[1],JSON.stringify(m.r));

  // ---------- 2. backup vecchi o scritti a mano: importi come testo ----------
  const n=await p.evaluate(()=>{const s=normalize({expenses:[],recurring:[{id:'q',day:5,amount:'12,50',start:'2026-01',category:'Spesa'}],
    debts:[{id:'d',date:'2026-01-01',amount:'7,5',person:'Ugo'}],transfers:[{id:'t',date:'2026-01-02',amount:'1.000,00',from:'a',to:'b'}],
    goals:[{id:'g',name:'Viaggio',target:'1.000,00'}],goalMoves:[{id:'gm',goal:'g',date:'2026-01-03',amount:'50,25'}],
    loans:[{id:'L',P:'100.000,00',n:240,tan:'3',start:'2026-01-15',fee:'1,50'}],accounts:[{id:'a',name:'Banca',initial:'1.234,56'}],
    groups:[{id:'gr',name:'Casa',budget:'300,00'}],budgets:{Spesa:'250,50'}});
    return[s.recurring[0]?.amount,s.debts[0]?.amount,s.transfers[0]?.amount,s.goals[0]?.target,s.goalMoves[0]?.amount,s.loans[0]?.P,s.loans[0]?.fee,s.accounts[0]?.initial,s.groups[0]?.budget,s.budgets.Spesa]});
  ok('2 importi «12,50» e «1.000,00» letti in ricorrenti, debiti, trasferimenti, obiettivi, mutui, conti, gruppi e budget',
    JSON.stringify(n)===JSON.stringify([12.5,7.5,1000,1000,50.25,100000,1.5,1234.56,300,250.5]),JSON.stringify(n));

  // ---------- 3. spesa divisa senza conto ----------
  const d=await p.evaluate(async()=>{state.expenses=[{id:'sx',date:'2026-12-10',amount:20,category:state.cats[0],note:'Cena',u:1,split:{person:'Ugo',total:40,paid:'me'}}];
    state.debts=[{id:'dx',date:'2026-12-10',person:'Ugo',amount:20,dir:'they',note:'Cena',acc:'',exp:'sx',settled:'',settleAcc:'',u:7}];idxValid=false;
    openEdit('sx');await new Promise(r=>setTimeout(r,100));saveExpense();const x=state.debts[0];return[x.u,x.acc,x.amount]});
  ok('3 salvata senza modifiche: il debito collegato non viene ritoccato',d[0]===7&&d[1]===''&&d[2]===20,JSON.stringify(d));

  ok('nessun errore JavaScript',!errs.length,errs.join(' | '));
  await b.close();
  console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');process.exit(fail?1:0);
})();
