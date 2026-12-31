// 2026.12.76 · controllo B (solo dati INVENTATI):
//  1) selezione multipla veloce anche con 10.000 spese (prima «Tutti» ~0,3 s e ogni tocco ~0,1 s), «Elimina» in una passata, Annulla
//  2) «Duplica al mese dopo» fa una copia vera: senza foto e senza divisione condivise con l'originale
//  3) «Rendi ricorrente» e «Spesa annuale» dalla finestra della spesa salvano prima le modifiche fatte nella finestra
// Uso: node dev/tests/t_b76_controllo.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+String(x).slice(0,700)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch();
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'});const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-31T18:00:00+01:00'));
  const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});
  await p.waitForTimeout(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});

  // ---------- 1. selezione multipla con 10.000 spese ----------
  const s=await p.evaluate(()=>{const cats=['Spesa','Bar','Casa','Svago'];state.cats=cats.slice();state.recurring=[];state.debts=[];
    let z=7;const rnd=()=>(z=(z*16807)%2147483647)/2147483647;state.expenses=[];state.incomes=[{id:'in1',date:'2026-12-05',amount:900,note:'nota entrata',u:1}];
    for(let i=0;i<10000;i++){const d=new Date(2023,0,1+Math.floor(rnd()*1450));state.expenses.push({id:'e'+i,date:isoDate(d),amount:Math.round(rnd()*8000)/100+1,category:cats[i%4],note:'nota '+(i%300),u:1})}
    idxValid=false;save();show('mov');$('search').value='nota';render();
    const o={n:movIds.length};let t=performance.now();
    startSel('moves',movIds[0]);for(const id of selListIds(selSrc))selIds.add(id);drawSel();o.all=performance.now()-t;
    t=performance.now();selToggle(movIds[3]);selToggle(movIds[3]);o.tog=performance.now()-t;
    const it=selItems();o.items=it.length;o.kinds=[it.filter(x=>x.kind==='incomes').length,it.every(x=>x.e&&findItem(x.e.id).e===x.e)];
    o.order=it[0].e.id===[...selIds][0];o.cnt=$('selCount').textContent;
    t=performance.now();openSelDlg('del');selApply();o.del=performance.now()-t;
    o.left=[state.expenses.length,state.incomes.length,!!state.tomb.e5,!!state.tomb.in1];
    return o});
  ok('ricerca in tutto l\'archivio: 10.001 movimenti',s.n===10001,s.n);
  ok('«Tutti» con 10.001 movimenti in meno di 100 ms',s.all<100,s.all.toFixed(0)+' ms');
  ok('un tocco sulla selezione in meno di 40 ms',s.tog<40,s.tog.toFixed(0)+' ms');
  ok('selezionati giusti: 10.001, 1 entrata, stesso ordine, oggetti dell\'archivio',s.items===10001&&s.kinds[0]===1&&s.kinds[1]&&s.order&&/10001 selezionati/.test(s.cnt),JSON.stringify(s));
  ok('«Elimina» di 10.001 movimenti in meno di 200 ms, con le lapidi',s.del<200&&s.left[0]===0&&s.left[1]===0&&s.left[2]&&s.left[3],s.del.toFixed(0)+' ms '+JSON.stringify(s.left));
  await p.evaluate(()=>$('toast').querySelector('button')?.click());await W(200);
  ok('Annulla rimette tutto',await p.evaluate(()=>state.expenses.length===10000&&state.incomes.length===1));
  // selezione parziale + categoria
  const s2=await p.evaluate(()=>{$('search').value='';render();startSel('moves','e1');selToggle('e2');selToggle('in1');
    openSelDlg('cat');$('sdCat').value='Svago';selApply();return[findItem('e1').e.category,findItem('e2').e.category,findItem('e3').e.category,findItem('in1').e.category===undefined]});
  ok('categoria cambiata solo alle spese selezionate',s2[0]==='Svago'&&s2[1]==='Svago'&&s2[3]&&findCat(s2[2]),JSON.stringify(s2));
  function findCat(c){return['Spesa','Bar','Casa','Svago'].includes(c)}

  // ---------- 2. Duplica al mese dopo ----------
  const d=await p.evaluate(()=>{state.expenses=[{id:'d1',date:'2026-12-31',amount:60,category:'Bar',note:'cena',tag:'Amici',u:1,receipt:{fid:'img_finto',size:10},split:{person:'Luca',total:120,paid:'me'}}];
    state.incomes=[];state.debts=[{id:'db1',exp:'d1',person:'Luca',amount:60,date:'2026-12-31',u:1}];idxValid=false;save();
    openEdit('d1');duplicateExpense();const c=state.expenses.find(e=>e.id!=='d1'),o=state.expenses.find(e=>e.id==='d1');
    return{date:c.date,rec:!!c.receipt,split:!!c.split,tag:c.tag,am:c.amount,orig:!!o.receipt&&!!o.split&&o.split.total===120,debts:state.debts.length}});
  ok('31 dicembre → 31 gennaio, stessa nota, importo ed etichetta',d.date==='2027-01-31'&&d.am===60&&d.tag==='Amici',JSON.stringify(d));
  ok('la copia non condivide foto e divisione; l\'originale resta com\'era',!d.rec&&!d.split&&d.orig&&d.debts===1,JSON.stringify(d));

  // ---------- 3. Rendi ricorrente / Spesa annuale con modifiche non salvate ----------
  await p.evaluate(()=>{state.expenses=[{id:'m1',date:'2026-12-10',amount:12,category:'Casa',note:'Palestra',u:1}];state.recurring=[];state.debts=[];idxValid=false;save();show('mov');openEdit('m1')});await W(250);
  await p.fill('#eAmount','35');await p.click('#btnRec');await W(300);
  const r=await p.evaluate(()=>({rec:state.recurring.map(x=>x.amount),e:findItem('m1').e.amount,open:$('modal').open}));
  ok('«Rendi ricorrente» dopo aver cambiato l\'importo: spesa e ricorrente con 35 €',r.rec.length===1&&r.rec[0]===35&&r.e===35&&!r.open,JSON.stringify(r));
  await p.evaluate(()=>{state.recurring=[];save();openEdit('m1')});await W(250);
  await p.fill('#eAmount','abc');await p.click('#btnRec');await W(300);
  const r2=await p.evaluate(()=>({n:state.recurring.length,open:$('modal').open,e:findItem('m1').e.amount}));
  ok('importo non valido: nessuna ricorrente, la finestra resta aperta',r2.n===0&&r2.open&&r2.e===35,JSON.stringify(r2));
  await p.evaluate(()=>closeModal());
  await p.evaluate(()=>openEdit('m1'));await W(250);await p.click('#btnRec');await W(300);
  ok('senza modifiche funziona come prima',await p.evaluate(()=>state.recurring.length===1&&state.recurring[0].amount===35&&!$('modal').open));
  await p.evaluate(()=>openEdit('m1'));await W(250);
  await p.fill('#eNote','Assicurazione moto');await p.click('#btnAnn');await W(350);
  const a=await p.evaluate(()=>({name:$('annName').value,note:findItem('m1').e.note,pick:$('pickDlg').open}));
  ok('«Spesa annuale» dopo aver cambiato la nota: proposta con la nota nuova (e salvata)',a.pick&&a.name==='Assicurazione moto'&&a.note==='Assicurazione moto',JSON.stringify(a));
  await p.click('#pickBtns button:has-text("Annulla")');await W(200);

  ok('nessun errore JavaScript',!errs.length,errs.join(' | '));
  await b.close();
  console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
