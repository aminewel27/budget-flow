// 2026.12.76 · controllo A di Piani e budget (spese annuali, riporto), solo dati INVENTATI
// Uso: node dev/tests/t_a76_piani.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+String(x).slice(0,700)));if(!c)fail++};
const RESET=`state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];state.salary={};state.prefs={};state.cats=['Bollette','Spesa','Bar','Assicurazione','Auto'];idxValid=false;`;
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

  // 1) pagata un mese prima della scadenza: il mese della scadenza non accantona di nuovo
  const a=await p.evaluate(([R,S])=>{eval(R);eval(S);const o={};
    const A={id:'x1',name:'Assicurazione',amount:600,month:11,cat:'Assicurazione',from:'2025-12'};
    state.expenses=[E('p1','2026-10-15',600,'Assicurazione')];idxValid=false;
    let I=annualInfo(A,'2026-10-20');o.oct=[!!I.pay,I.quotaNow,I.cover];
    I=annualInfo(A,'2026-11-10');o.nov=[!!I.pay,I.quotaNow,I.cover];
    // collegata a una spesa di novembre ma scadenza spostata a dicembre (già pagata): niente 600 € tolti questo mese
    const B={id:'x2',name:'Bollo',amount:600,month:12,cat:'Auto',from:'2026-12',start:'2026-12',lastId:'p2'};
    state.expenses.push(E('p2','2026-11-08',600,'Auto'));idxValid=false;
    I=annualInfo(B,'2026-12-20');o.dec=[!!I.pay,I.quotaNow,I.next&&I.next.due];
    return o},[RESET,E]);
  ok('pagata a ottobre per novembre: a ottobre quota e copertura',a.oct[0]&&a.oct[1]===50&&a.oct[2]===550,JSON.stringify(a.oct));
  ok('a novembre (già pagata) la prima delle 13 quote nuove (81)',a.nov[0]&&a.nov[1]===46.15&&a.nov[2]===0,JSON.stringify(a.nov));
  ok('collegata a novembre, scadenza dicembre: pagata, quota nuova da dicembre (81), prossima dicembre 2027',a.dec[0]&&a.dec[1]===46.15&&a.dec[2]==='2027-12',JSON.stringify(a.dec));

  // 2) la spesa annuale segue la categoria rinominata, unita o eliminata con spostamento
  const r=await p.evaluate(([R])=>{eval(R);state.cats.push('Moto','Veicoli','Tasse');
    state.prefs.annual=[{id:'a1',name:'Assicurazione',amount:600,month:11,cat:'Assicurazione',from:'2026-12'},{id:'a2',name:'Bollo moto',amount:90,month:5,cat:'Moto',from:'2026-12'},{id:'a3',name:'Tassa',amount:50,month:6,cat:'Tasse',from:'2026-12'}];
    renameCategory('Assicurazione','Assicurazioni');mergeCategory('Moto','Veicoli');deleteCategory('Tasse','Auto');
    return state.prefs.annual.map(a=>a.cat)},[RESET]);
  ok('rinomina, unione ed eliminazione: la spesa annuale cambia categoria',r[0]==='Assicurazioni'&&r[1]==='Veicoli'&&r[2]==='Auto',JSON.stringify(r));

  // 3) eliminazione: il testo mostra la prossima scadenza vera (non quella già pagata)
  await p.evaluate(([R,S])=>{eval(R);eval(S);state.expenses=[E('p3','2026-12-05',600,'Assicurazione')];
    state.prefs.annual=[{id:'a1',name:'Assicurazione',amount:600,month:12,cat:'Assicurazione',from:'2026-01'}];idxValid=false;save();show('budget');render()},[RESET,E]);
  await p.click('[data-ann-del="a1"]');await W(250);
  const t=await p.evaluate(()=>$('pickDlg').textContent.replace(/\s+/g,' '));
  ok('eliminare una già pagata: «prossima scadenza dicembre 2027»',/prossima scadenza dicembre 2027/.test(t),t);
  await p.click('#pickBtns button:has-text("Annulla")');await W(200);

  // 4) riporto negativo che porta il budget a 0: Piani mostra ancora il budget, la Home niente NaN/Infinity
  const z=await p.evaluate(([R,S])=>{eval(R);eval(S);state.expenses=[E('z1','2026-11-05',300,'Spesa'),E('z2','2026-12-05',20,'Spesa')];
    state.budgets={Spesa:100,Bar:50};state.prefs.carry={'c:Spesa':{m:'as',cap:3,from:'2026-11'},'c:Bar':{m:'as',cap:3,from:'2026-11'}};
    state.expenses.push(E('z3','2026-11-06',200,'Bar'));idxValid=false;save();show('budget');render();
    const row=[...document.querySelectorAll('.budRow')].map(x=>x.textContent.replace(/\s+/g,' ')).find(t=>/Spesa/.test(t))||'';
    const q=budRowsHtml(budItems(),true,false);
    state.prefs.home={...(state.prefs.home||{}),bud:['c:Spesa','c:Bar']};renderHomeBud();
    return{b:effB('c:Spesa',100),row,q:/NaN|Infinity/.test(q),home:$('hbList').innerHTML}},[RESET,E]);
  ok('budget a 0 per il riporto: in Piani «20,00 € di 0,00 €» col riporto',z.b===0&&/20,00 € di 0,00 €/.test(z.row)&&/−200,00 €/.test(z.row),z.row);
  ok('righe dei budget senza NaN/Infinity',!z.q);
  ok('Home: cerchi senza NaN/Infinity',!/NaN|Infinity/.test(z.home),z.home.slice(0,300));

  // 5) PREF_OK.annual: mese 01-12 in from e start
  const m=await p.evaluate(()=>{const A=x=>PREF_OK.annual([{id:'k',name:'T',amount:10,month:3,cat:'Auto',...x}]);
    return[A({from:'2026-03'}),A({from:'2026-13'}),A({from:'2026-00'}),A({from:'2026-12',start:'2027-13'}),A({from:'2026-12',start:'2027-01'})]});
  ok('spesa annuale: mese 13 o 00 rifiutato in from/start',JSON.stringify(m)==='[true,false,false,false,true]',JSON.stringify(m));

  ok('nessun errore nella pagina',!errs.length,errs.join(' | '));
  await b.close();
  console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
