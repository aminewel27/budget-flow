// CSV di Budget Flow esportato e reimportato (scelta dell'utente, 2026.12.66): rimborsi, note, etichette e conto (solo se esiste).
// I file delle banche (anche con colonna «Tipo») devono comportarsi come prima. Solo dati inventati. Esce con 1 se qualcosa non va.
const {chromium,openApp}=require('./lib');
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
(async()=>{const b=await chromium.launch();const p=await openApp(b);
  const r=await p.evaluate(async()=>{
    const c0=state.cats[0],c1=state.cats[1];
    state.accounts=[{id:'acA',name:'Conto prova',icon:'',initial:0,since:'2000-01-01',order:0,u:now()},{id:'acB',name:'Carta vecchia prova',icon:'',initial:0,since:'2000-01-01',order:1,u:now()}];
    state.expenses=[
      {id:'x1',date:'2026-12-03',amount:12.5,category:c0,note:'Pizzeria prova 12/03',u:now(),tag:'cene',acc:'acA'},
      {id:'x2',date:'2026-12-04',amount:-7.25,category:c1,note:'Rimborso reso prova',u:now(),tag:'resi',acc:'acA'},
      {id:'x3',date:'2026-12-05',amount:30,category:c1,note:'=formula prova',u:now(),acc:'acB'},
      {id:'x4',date:'2026-12-06',amount:9,category:c0,note:'',u:now()}];
    state.incomes=[{id:'i1',date:'2026-12-01',amount:100,note:'Regalo prova',u:now(),tag:'regali',acc:'acA'}];
    state.salary={};state.recurring=[];state.debts=[];state.transfers=[];idxValid=false;save();
    let csv='';const orig=window.download;window.download=(n,c)=>{csv=c};exportCsv();window.download=orig;
    // si cancella tutto, si toglie un conto (così «Carta vecchia prova» non esiste più) e si reimporta il proprio CSV
    state.expenses=[];state.incomes=[];state.tomb={};state.accounts=state.accounts.filter(a=>a.id==='acA');idxValid=false;save();
    await startImport(new File([csv],'budget.csv',{type:'text/csv'}));
    const bf=imp.bf,sel=imp.txs.filter(t=>t.sel).length;doImport();if($('impDlg').open)$('impDlg').close();
    const E=Object.fromEntries(state.expenses.map(e=>[e.note||'(vuota)',{amount:e.amount,cat:e.category,tag:e.tag||'',acc:e.acc||''}]));
    const I=state.incomes.map(e=>({amount:e.amount,note:e.note,tag:e.tag||'',acc:e.acc||''}));
    const out={bf,sel,E,I,accounts:state.accounts.map(a=>a.name),c0,c1};
    // file di una banca con importi negativi (anche con una colonna «Tipo»): stesso risultato di prima
    const bank=async(txt)=>{state.expenses=[];state.incomes=[];state.tomb={};idxValid=false;await startImport(new File([txt],'banca.csv',{type:'text/csv'}));
      const v=imp.txs.map(t=>[t.kind,t.amount,t.note,t.tag||'',t.acc||''].join('|')).sort();if($('impDlg').open)$('impDlg').close();return{bf:imp.bf,v}};
    out.bank1=await bank('Data;Descrizione;Importo\n02/12/2026;PAGAMENTO POS SUPERMERCATO PROVA;-23,40\n03/12/2026;Bonifico da amico prova;50,00\n04/12/2026;Storno acquisto prova;-5,00\n');
    out.bank2=await bank('Tipo;Data;Categoria;Nota;Importo\nSpesa;02/12/2026;'+c0+';Negozio prova;-5,00\nSpesa;03/12/2026;'+c0+';Bar prova;3,00\nEntrata;04/12/2026;;Regalo prova;20,00\n');
    return out});
  const E=r.E;
  ok(r.bf&&r.sel===5,`file riconosciuto come esportazione di Budget Flow, 5 movimenti scelti (${r.bf}, ${r.sel})`);
  ok(E['Rimborso reso prova']&&E['Rimborso reso prova'].amount===-7.25&&E['Rimborso reso prova'].cat===r.c1,'rimborso torna rimborso nella sua categoria '+JSON.stringify(E['Rimborso reso prova']));
  ok(E['Pizzeria prova 12/03']&&E['Pizzeria prova 12/03'].amount===12.5&&E['Pizzeria prova 12/03'].tag==='cene'&&E['Pizzeria prova 12/03'].acc==='acA','spesa: nota intera, etichetta e conto esistente '+JSON.stringify(E['Pizzeria prova 12/03']));
  ok(E['Rimborso reso prova']?.tag==='resi'&&E['Rimborso reso prova']?.acc==='acA','rimborso: etichetta e conto');
  ok(E['=formula prova']&&E['=formula prova'].acc===''&&E['=formula prova'].amount===30,'conto non più esistente: nessun conto assegnato, nota con «=» intatta '+JSON.stringify(E['=formula prova']));
  ok(r.accounts.length===1&&r.accounts[0]==='Conto prova','nessun conto nuovo creato '+JSON.stringify(r.accounts));
  ok(E['(vuota)']&&E['(vuota)'].amount===9,'spesa senza nota');
  ok(r.I.length===1&&r.I[0].amount===100&&r.I[0].tag==='regali'&&r.I[0].acc==='acA','entrata: importo, etichetta e conto '+JSON.stringify(r.I));
  ok(!r.bank1.bf&&JSON.stringify(r.bank1.v)===JSON.stringify(['exp|23.4|Supermercato Prova||','exp|5|Storno acquisto prova||','inc|50|Bonifico da amico prova||']),'file banca con negativi: come prima '+JSON.stringify(r.bank1.v));
  ok(!r.bank2.bf&&JSON.stringify(r.bank2.v)===JSON.stringify(['exp|3|Bar prova||','exp|5|Negozio prova||','inc|20|Regalo prova||']),'file con «Tipo» ma non di Budget Flow: il negativo resta una spesa positiva come prima '+JSON.stringify(r.bank2.v));
  ok(!p.errs.length,'nessun errore di pagina '+p.errs.join(' | '));
  await b.close();console.log(bad?`FALLITI ${bad}`:'TUTTO OK');process.exit(bad?1:0)})();
