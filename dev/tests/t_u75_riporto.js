// 2026.12.75 · scelte dell'utente, solo dati INVENTATI:
//  A) riporto del budget per categoria/gruppo: «solo avanzo» o «avanzo e sforamento», limite in mesi di budget, azzeramento a gennaio,
//     dal mese in cui lo attivi; budget del mese = base + riporto in Piani, Home, «Oggi puoi spendere» (solo budget), riepilogo del mese.
//  B) spese annuali con accantonamento: quota mensile (primo ciclo diviso sui mesi che restano), accantonato, pagamento coperto,
//     «Oggi puoi spendere» con la quota, Prossimi 30 giorni, avviso, finestra Aggiungi/Modifica/Elimina.
// Uso: node dev/tests/t_u75_riporto.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+String(x).slice(0,700)));if(!c)fail++};
const RESET=`state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];state.salary={};state.prefs={};state.cats=['Bollette','Spesa','Bar','Assicurazione auto'];idxValid=false;`;
const E=`globalThis.E=(id,d,a,c)=>({id,date:d,amount:a,category:c,note:'',u:1});`;

(async()=>{
  const b=await chromium.launch();
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'});const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-04-15T10:00:00+02:00'));
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});
  await p.waitForTimeout(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});

  // ---------- A. riporto ----------
  const a1=await p.evaluate(([R,S])=>{eval(R);eval(S);state.budgets={Bollette:60};
    state.expenses=[E('b1','2026-02-10',115,'Bollette')];
    state.prefs.carry={'c:Bollette':{m:'a',cap:3,from:'2026-01'}};idxValid=false;save();
    const o={eff:effB('c:Bollette',60),carry:carryOf('c:Bollette',60)};
    show('budget');render();const row=document.querySelector('[data-bud="Bollette"]');o.row=row?row.textContent.replace(/\s+/g,' '):'';
    const a=dailyAllowance();o.src=a?.src;o.base=a?.base;
    o.edit=document.querySelector('[data-carry="c:Bollette"]')?.className||'';o.editTxt=[...document.querySelectorAll('#budgetList .spent')].map(x=>x.textContent).join('|');
    o.pins=budPins().all.find(x=>x.k==='c:Bollette')?.b;
    o.jan=carryOf('c:Bollette',60,2027,1);
    // avanzo e sforamento: gennaio 100 (−40), febbraio 0 (+20), marzo 0 (+80) → aprile 140
    state.expenses=[E('b2','2026-01-20',100,'Bollette')];state.prefs.carry={'c:Bollette':{m:'as',cap:3,from:'2026-01'}};idxValid=false;
    o.as=effB('c:Bollette',60);
    state.prefs.carry={'c:Bollette':{m:'a',cap:3,from:'2026-01'}};o.aOnly=effB('c:Bollette',60);   // solo avanzo: gennaio 0, poi 60, 120 → 180
    state.expenses=[];idxValid=false;state.prefs.carry={'c:Bollette':{m:'a',cap:1,from:'2026-01'}};o.cap1=effB('c:Bollette',60);
    state.prefs.carry={'c:Bollette':{m:'a',cap:3,from:'2026-03'}};o.from=effB('c:Bollette',60);
    state.prefs.carry={};o.none=effB('c:Bollette',60);
    // gruppo con budget e riporto
    state.groups=[{id:'gB',name:'Casa',budget:100,order:0,u:1}];state.catGroup={Bollette:'gB'};state.budgets={};
    state.expenses=[E('b3','2026-03-05',30,'Bollette')];state.prefs.carry={'g:gB':{m:'a',cap:3,from:'2026-03'}};idxValid=false;
    o.grp=effB('g:gB',100);o.grpItem=budItems().find(x=>x.fc==='g:gB')?.b;
    // riepilogo del mese di aprile: superato solo oltre 170
    state.expenses.push(E('b4','2026-04-10',150,'Bollette'));idxValid=false;
    o.sumOver=monthSummary(2026,4).over.length;
    state.expenses.push(E('b5','2026-04-11',30,'Bollette'));idxValid=false;o.sumOver2=monthSummary(2026,4).over.length;
    return o},[RESET,E]);
  ok('solo avanzo: 60 € di budget, feb 115 € → aprile 125 € (riporto 65 €)',a1.eff===125&&a1.carry===65,JSON.stringify(a1));
  ok('Piani › Budget: «di 125,00 €» e «+65,00 € di riporto»',/di 125,00/.test(a1.row)&&/\+65,00 € di riporto/.test(a1.row),a1.row);
  ok('«Oggi puoi spendere» con i soli budget usa 125 €',a1.src==='budget'&&a1.base===125,a1.src+' '+a1.base);
  ok('Categorie e budget: pulsante ↻ acceso e riporto nel testo',/carryBtn on/.test(a1.edit)&&/↻ \+65,00/.test(a1.editTxt),a1.edit+' '+a1.editTxt);
  ok('Home (budget in evidenza) usa 125 €',a1.pins===125,a1.pins);
  ok('a gennaio si riparte da zero',a1.jan===0,a1.jan);
  ok('avanzo e sforamento: −40, +20, +80 → 140 €',a1.as===140,a1.as);
  ok('solo avanzo con gennaio superato: 0, 60, 120 → 180 €',a1.aOnly===180,a1.aOnly);
  ok('limite 1 mese di budget: al massimo 60 € di riporto → 120 €',a1.cap1===120,a1.cap1);
  ok('dal mese in cui lo attivi (marzo): solo l\'avanzo di marzo → 120 €',a1.from===120,a1.from);
  ok('senza riporto: 60 € come prima',a1.none===60,a1.none);
  ok('gruppo: 100 € + avanzo di marzo 70 € = 170 € (anche in Piani)',a1.grp===170&&a1.grpItem===170,a1.grp+' '+a1.grpItem);
  ok('riepilogo del mese: 150 € non supera 170 €, 180 € sì',a1.sumOver===0&&a1.sumOver2===1,a1.sumOver+' '+a1.sumOver2);

  // finestra del riporto: accendere dal pulsante ↻
  await p.evaluate(([R])=>{eval(R);state.budgets={Spesa:300};save();show('budget');render()},[RESET]);
  await p.click('[data-carry="c:Spesa"]');await p.waitForTimeout(250);
  const dl=await p.evaluate(()=>({open:$('pickDlg').open,t:$('pickTitle').textContent,btn:[...$('pickBtns').children].map(x=>x.textContent)}));
  ok('finestra del riporto con le due scelte',dl.open&&/Riporto del budget · Spesa/.test(dl.t)&&dl.btn.includes('Solo avanzo')&&dl.btn.includes('Avanzo e sforamento'),JSON.stringify(dl));
  await p.selectOption('#carryCap','2');await p.click('#pickBtns button:has-text("Avanzo e sforamento")');await p.waitForTimeout(250);
  const r1=await p.evaluate(()=>({r:state.prefs.carry['c:Spesa'],on:document.querySelector('[data-carry="c:Spesa"]')?.className}));
  ok('riporto salvato: avanzo e sforamento, 2 mesi, da aprile 2026',r1.r&&r1.r.m==='as'&&r1.r.cap===2&&r1.r.from==='2026-04'&&/on/.test(r1.on),JSON.stringify(r1));
  await p.click('[data-carry="c:Spesa"]');await p.waitForTimeout(250);await p.click('#pickBtns button:has-text("Spegni il riporto")');await p.waitForTimeout(250);
  ok('riporto spento',await p.evaluate(()=>!state.prefs.carry['c:Spesa']));
  const ren=await p.evaluate(()=>{state.prefs.carry={'c:Spesa':{m:'a',cap:3,from:'2026-01'}};renameCategory?.('Spesa','Supermercato');return Object.keys(state.prefs.carry)});
  ok('rinomina della categoria: il riporto la segue',ren.includes('c:Supermercato')&&!ren.includes('c:Spesa'),ren.join(','));

  // ---------- B. spese annuali ----------
  const b1=await p.evaluate(([R,S])=>{eval(R);eval(S);state.salary['2026-04']=2000;
    const o={};const base=()=>dailyAllowance().avail;
    o.noAnn=base();
    state.prefs.annual=[{id:'a1',name:'Assicurazione auto',amount:600,month:3,cat:'Assicurazione auto',from:'2025-01'}];
    let I=annualInfo(state.prefs.annual[0]);o.q=I.q;o.acc=I.acc;o.left=I.left;o.due=I.due;o.withAnn=base();
    // pagata a marzo 2026 (mese scorso): nessun effetto sul mese di aprile
    state.expenses=[E('p1','2026-03-08',610,'Assicurazione auto')];idxValid=false;I=annualInfo(state.prefs.annual[0]);o.prevPaid=!!I.payPrev;o.cover0=I.cover;
    // scadenza ad aprile (mese in corso), accantonata tutta l'anno prima: pagamento 620 € coperto fino a 600 €
    state.expenses=[];idxValid=false;state.prefs.annual=[{id:'a2',name:'Bollo auto',amount:600,month:4,cat:'Assicurazione auto',from:'2025-01'}];
    I=annualInfo(state.prefs.annual[0]);o.accDue=I.acc;o.unpaidLeft=I.left;
    const tips0=buildTips().map(t=>t.id);o.alert=tips0.some(id=>id==='ann:a2:2026-04');
    o.n30=next30().items.filter(x=>x.kind==='annual').map(x=>[x.date,x.amount]);
    state.expenses=[E('p2','2026-04-05',620,'Assicurazione auto')];idxValid=false;
    I=annualInfo(state.prefs.annual[0]);o.paid=!!I.pay;o.cover=I.cover;o.next=I.next;
    const a=dailyAllowance();o.annual=a.annual;o.avail=a.avail;
    state.prefs.annual=[];o.availNo=dailyAllowance().avail;
    o.alert2=buildTips().some(t=>/^ann:/.test(t.id));
    // primo ciclo corto: inserita ad aprile, scade a giugno → 600/3 = 200 € al mese
    state.expenses=[];idxValid=false;state.prefs.annual=[{id:'a3',name:'Regali',amount:600,month:6,cat:'Bar',from:'2026-04'}];
    I=annualInfo(state.prefs.annual[0]);o.short=[I.q,I.acc,I.left];
    // gennaio con scadenza a dicembre (ciclo a cavallo d'anno)
    I=annualInfo({id:'a4',name:'X',amount:120,month:12,cat:'Bar',from:'2020-01'},'2027-01-10');o.dec=[I.due,I.q,I.acc];
    return o},[RESET,E]);
  ok('quota 600/12 = 50 €, accantonati 50 € ad aprile, scadenza marzo 2027',b1.q===50&&b1.acc===50&&b1.due==='2027-03'&&b1.left===11,JSON.stringify(b1));
  ok('«Oggi puoi spendere» tiene da parte la quota (50 € in meno nel mese)',Math.abs(b1.noAnn-b1.withAnn-50)<.01,b1.noAnn+' → '+b1.withAnn);
  ok('pagamento del mese scorso riconosciuto, nessuna copertura ad aprile',b1.prevPaid&&b1.cover0===0,JSON.stringify(b1));
  ok('scadenza questo mese: accantonati 600 €, avviso in Da guardare, voce nei Prossimi 30 giorni',b1.accDue===600&&b1.unpaidLeft===0&&b1.alert&&b1.n30.length===1&&b1.n30[0][1]===600,JSON.stringify(b1));
  ok('pagata 620 €: coperti 600 € dall\'accantonato, prossima a aprile 2027',b1.paid&&b1.cover===600&&b1.next&&b1.next.due==='2027-04',JSON.stringify(b1));
  ok('mese del pagamento: pesa solo la quota + i 20 € in più (550 € meglio che senza accantonamento)',Math.abs(b1.avail-b1.availNo-550)<.01&&b1.annual===-550,b1.avail+' vs '+b1.availNo);
  ok('nessun avviso senza spese annuali',!b1.alert2);
  ok('primo ciclo corto: 600 € in 3 mesi = 200 € al mese',b1.short[0]===200&&b1.short[1]===200&&b1.short[2]===2,JSON.stringify(b1.short));
  ok('a gennaio con scadenza a dicembre: ciclo 2027-12, 10 € al mese, 10 € accantonati',b1.dec[0]==='2027-12'&&b1.dec[1]===10&&b1.dec[2]===10,JSON.stringify(b1.dec));

  // finestra Aggiungi / Modifica / Elimina dal riquadro di Piani
  await p.evaluate(([R])=>{eval(R);save();show('budget');render()},[RESET]);
  const empty=await p.evaluate(()=>$('annList').textContent);
  ok('riquadro vuoto con spiegazione',/una volta l'anno/.test(empty),empty);
  await p.click('#annNew');await p.waitForTimeout(250);
  await p.fill('#annName','Bollo auto');await p.fill('#annAmt','250');await p.fill('#annDate','2026-03-10');await p.fill('#annDue','2026-09');await p.fill('#annCat','');
  await p.click('#pickBtns button:has-text("Salva")');await p.waitForTimeout(300);
  const s1=await p.evaluate(()=>({L:state.prefs.annual,cats:state.cats,list:$('annList').textContent.replace(/\s+/g,' '),tot:$('annTot').textContent.replace(/\s+/g,' '),toast:$('toast').textContent}));
  ok('aggiunta: Bollo auto 250 € a settembre, categoria nuova «Bollo auto», da aprile 2026',s1.L.length===1&&s1.L[0].amount===250&&s1.L[0].month===9&&s1.L[0].cat==='Bollo auto'&&s1.L[0].from==='2026-04'&&s1.cats.includes('Bollo auto'),JSON.stringify(s1));
  ok('riquadro: accantonati e quota (250/6 = 41,67 €)',/Accantonati 41,67 € di 250,00 €/.test(s1.list)&&/41,67 € al mese/.test(s1.tot),s1.list+' | '+s1.tot);
  await p.click('#annNew');await p.waitForTimeout(250);await p.fill('#annName','');await p.fill('#annAmt','5');
  await p.click('#pickBtns button:has-text("Salva")');await p.waitForTimeout(300);
  const s2=await p.evaluate(()=>({open:$('pickDlg').open,n:state.prefs.annual.length}));
  ok('senza nome: la finestra si riapre e non salva',s2.open&&s2.n===1,JSON.stringify(s2));
  await p.click('#pickBtns button:has-text("Annulla")');await p.waitForTimeout(200);
  const id=await p.evaluate(()=>state.prefs.annual[0].id);
  await p.click(`[data-ann-edit="${id}"]`);await p.waitForTimeout(250);await p.fill('#annAmt','300');await p.click('#pickBtns button:has-text("Salva")');await p.waitForTimeout(300);
  ok('modifica: importo 300 €',await p.evaluate(()=>state.prefs.annual[0].amount===300&&state.prefs.annual.length===1));
  await p.evaluate(()=>{state.budgets['Bollo auto']=50;render()});
  ok('avviso se la categoria ha anche un budget mensile',/ha anche un budget mensile/.test(await p.evaluate(()=>$('annList').textContent)));
  await p.click(`[data-ann-del="${id}"]`);await p.waitForTimeout(250);await p.click('#pickBtns button:has-text("Elimina")');await p.waitForTimeout(300);
  ok('eliminata',await p.evaluate(()=>state.prefs.annual.length===0));
  // i dati passano da normalize (backup/sincronizzazione)
  const nz=await p.evaluate(()=>{const s2=normalize(JSON.parse(JSON.stringify({...state,prefs:{carry:{'c:Bar':{m:'a',cap:3,from:'2026-01'}},annual:[{id:'z',name:'Z',amount:10,month:1,cat:'Bar',from:'2026-01'}]}})));return[!!s2.prefs.carry?.['c:Bar'],s2.prefs.annual?.length]});
  ok('riporto e spese annuali restano dopo normalize (backup e sincronizzazione)',nz[0]===true&&nz[1]===1,JSON.stringify(nz));

  ok('nessun errore nella pagina',!errs.length,errs.join(' | '));
  await b.close();
  console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
