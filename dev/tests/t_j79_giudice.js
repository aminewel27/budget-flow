// 2026.12.79 · giudice: UN solo accantonamento dappertutto. Stessa quota e stesso totale messo da parte in Home, riepilogo, Piani, tabella Anno,
// Excel e «Oggi puoi spendere», con e senza stipendio, anche con un pagamento già inserito per i prossimi giorni; pagamenti riconosciuti;
// memoria dei pagamenti mai vecchia (modifica sul posto, nota, data, Annulla, sincronizzazione, cambio giorno); dati salvati. Solo dati INVENTATI.
// Uso: node dev/tests/t_j79_giudice.js   (APP=percorso/index.html per un'altra copia; SHOTS=cartella per gli screenshot)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),SH=process.env.SHOTS;
let fail=0;const ok=(n,c,x)=>{console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(x)?.slice(0,900)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
const INIT=()=>{
  window.E=(id,date,amount,category,note)=>({id,date,amount,category,note:note||'',u:1});
  // bollo: spesa di novembre resa annuale (come con le versioni 76-78: lastId e start, niente saved) → 240/12 = 20 al mese da dicembre
  // assicurazione: 600 a marzo 2027, 300 già da parte → 75 al mese · tagliando: 120 a dicembre, inserita a ottobre → 40 al mese, pagata il 10
  window.seed=(sal,extra=[])=>{Object.assign(state,{incomes:[],recurring:[],groups:[],catGroup:{},goals:[],goalMoves:[],loans:[],accounts:[],transfers:[],debts:[],cats:['Spesa','Auto'],budgets:{Spesa:450,Auto:300},salary:sal?{'2026-10':2000,'2026-11':2000,'2026-12':2000}:{}});
    state.expenses=[E('s1','2026-10-04',200,'Spesa','mercato'),E('s2','2026-11-04',210,'Spesa','mercato'),E('s3','2026-12-04',190,'Spesa','mercato'),E('bz','2026-12-06',50,'Auto','Benzina'),
      E('bo','2026-11-12',240,'Auto','Bollo auto'),E('tg','2026-12-10',130,'Auto','Tagliando'),...extra];
    state.prefs={annual:[{id:'b',name:'Bollo auto',amount:240,month:11,cat:'Auto',from:'2026-12',start:'2027-11',lastId:'bo'},
      {id:'a',name:'Assicurazione auto',amount:600,month:3,cat:'Auto',from:'2026-12',start:'2027-03',saved:300,savedFor:'2027-03'},
      {id:'t',name:'Tagliando',amount:120,month:12,cat:'Auto',from:'2026-10'}]};
    y=2026;m=12;year=2026;sel='2026-12-20';idxValid=false;save();show('dash');render()};
  window.look=async()=>{const T=x=>x.replace(/\s+/g,' '),o={A:annMonth(2026,12)};
    show('dash');render();o.home=T($('heroAnn').textContent);o.i=($('heroInfo').click(),T($('pickDlg').textContent));$('pickDlg').close();
    openSummary(2026,12);o.sum=T($('sumBody').textContent);$('sumDlg').close();
    show('budget');render();o.piani=T($('annTot').textContent);
    show('anno');render();const R=[...document.querySelectorAll('#annualTable tr')].map(r=>[...r.children].map(c=>T(c.textContent).trim())),c=R[0].indexOf('Accantonato');o.anno=R[12][c];o.annoRim=R[12][R[0].indexOf('Rimasto')];
    const S=(await xlBook()).sheets.find(s=>s.name==='Spese annuali'),tot=S.rows.find(r=>r&&r[0]?.v==='Totale'),q=S.rows.find(r=>r&&/^Quota di/.test(r[0]?.v||''));o.xl=[q[2].v,tot[6].v];
    const D=dailyAllowance();o.day=D&&{src:D.src,q:D.annQ,acc:D.annAcc,cover:D.annCover,annual:D.annual,avail:D.avail};show('dash');return o};
};
(async()=>{
  const b=await chromium.launch(),c=await b.newContext({...devices['Pixel 7'],viewport:{width:412,height:915},timezoneId:'Europe/Rome',locale:'it-IT'}),p=await c.newPage();
  const errs=[];p.on('pageerror',e=>errs.push(e.message));const at=d=>p.clock.setFixedTime(new Date(d+'T10:00:00+01:00'));
  await at('2026-12-20');await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;local.bakHide=1;writeJSON(LOCAL_KEY,local)});await W(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});await p.evaluate(INIT);
  const has=(t,v)=>t.includes(v.toFixed(2).replace('.',',')+' €');
  const same=(n,o,q,acc)=>{ok(n+`: quota ${q} € uguale dappertutto`,o.A.q===q&&has(o.home,q)&&has(o.sum,q)&&has(o.piani,q)&&has(o.anno,q)&&o.xl[0]===q&&o.day.q===q,o);
    ok(n+`: messo da parte ${acc} € uguale dappertutto`,o.A.acc===acc&&has(o.home,acc)&&has(o.piani,acc)&&o.xl[1]===acc&&o.day.acc===acc,o)};

  // ---------- 1. stesse cifre ----------
  await p.evaluate(()=>seed(true));let o=await p.evaluate(()=>look());
  same('stipendio',o,135,395);   // 20 + 75 + 40 · 20 + 375 + 0 (tagliando pagato)
  ok('stipendio: pagamento coperto 120 € (il resto pesa sul mese), tolto 135−120',o.A.cover===120&&o.day.cover===120&&o.day.annual===15&&o.day.src==='entrate'&&/Pagamento di 120,00 €/.test(o.home)&&/coperto dall’accantonato ?120,00/.test(o.sum),o);
  ok('stipendio: «già tolta» in Home e nella «i», «Rimasto dopo» = 1630−135+120',/già tolta/.test(o.home)&&/quota per le spese annuali 135,00/.test(o.i)&&!/non è tolta/.test(o.i)&&/Rimasto dopo l’accantonamento ?1\.?615,00/.test(o.sum),o);
  ok('tabella Anno: «Rimasto» senza toglierla',/1\.?630,00/.test(o.annoRim),o.annoRim);
  const av=await p.evaluate(()=>{const L=state.prefs.annual;state.prefs.annual=[];const v=dailyAllowance().avail;state.prefs.annual=L;return v});ok('stipendio: disponibile = quello senza spese annuali − 15',Math.abs(av-15-o.day.avail)<.01,[av,o.day]);
  if(SH){const S=async(n,f)=>{await p.evaluate(f);await W(700);await p.evaluate(()=>{for(const i of['banner','backupBanner','toast'])if($(i))$(i).hidden=true});await p.screenshot({path:path.join(SH,n+'.png')})};
    await S('home',()=>{show('dash');document.querySelector('#dash .hero').scrollIntoView({block:'center'})});await S('piani',()=>{show('budget');goPlan('#annCard')});
    await S('anno',()=>{show('anno');$('yearAnn').scrollIntoView({block:'center'});$('annualTable').parentElement.scrollLeft=260});
    await S('riepilogo',()=>{show('dash');openSummary(2026,12);document.querySelector('.sumAnn').scrollIntoView({block:'center'})});await p.evaluate(()=>$('sumDlg').close())}
  await p.evaluate(()=>seed(false));o=await p.evaluate(()=>look());
  same('senza stipendio',o,135,395);
  ok('senza stipendio: mostrata, non tolta, detto una volta sola',o.day.src==='budget'&&o.day.annual===0&&/non è tolta/.test(o.home)&&(o.i.match(/non è tolta/g)||[]).length===1&&!/tenuto da parte: [^.]*annuali/.test(o.i)&&!/Rimasto dopo/.test(o.sum),o);
  // assicurazione già inserita con data 28: finora non è pagata, da nessuna parte; e non pesa due volte
  await p.evaluate(()=>{seed(true);state.prefs.annual[2].amount=600;state.expenses.find(e=>e.id==='tg').date='2026-12-28';state.expenses.find(e=>e.id==='tg').amount=600;save()});o=await p.evaluate(()=>look());
  same('pagamento in programma il 28',o,295,995);
  ok('…previsto 600 € e coperto 600 €: pesa solo la quota',o.day.annual===295-600&&o.day.cover===0&&/in programma questo mese \(600,00 €\)/.test(o.i)&&!/Pagamento/.test(o.home),o);

  // ---------- 2. quale spesa è il pagamento ----------
  const R=await p.evaluate(()=>{const o={},t=(k,a,...L)=>{state.expenses=L;state.prefs={annual:[{id:'x',amount:600,month:12,from:'2026-01',...a}]};idxValid=false;o[k]=annualInfo(state.prefs.annual[0]).pay?.id||null};
    const As={name:'Assicurazione auto',cat:'Assicurazione'};
    t('p640',As,E('e','2026-12-05',640,'Assicurazione',''));t('p950',As,E('e','2026-12-05',950,'Assicurazione',''));t('n950',{...As,name:'Assicurazione'},E('e','2026-12-05',950,'Assicurazione','Allianz'));
    t('a640',{...As,cat:'Auto'},E('e','2026-12-05',640,'Auto',''),...['07','08','09','10','11'].map(k=>E('b'+k,`2026-${k}-09`,60,'Auto','')));
    t('a950',{...As,cat:'Auto'},E('e','2026-12-05',950,'Auto','Gomme nuove'));
    // annuale senza nota («Auto» in «Auto»): la benzina di ogni mese non la paga
    t('fuel',{name:'Auto',cat:'Auto',amount:150},...['07','08','09','10','11','12'].map(k=>E('b'+k,`2026-${k}-09`,90,'Auto','Benzina')));
    // rata ogni sei mesi: quella di giugno non fa scartare quella di dicembre
    t('six',As,E('g','2026-06-05',300,'Assicurazione','Allianz'),E('e','2026-12-05',300,'Assicurazione','Allianz'));
    // «già messo da parte»: mai prima di quando l'hai inserita; aggiunta già in ritardo e pagata: coperto quello che avevi
    const C=annCycle({id:'z',amount:600,month:12,from:'2026-10',start:'2026-12',saved:300,savedFor:'2026-12'},ymIdx('2026-12'));o.acc=['2026-08','2026-09','2026-10','2026-12'].map(k=>C.acc(ymIdx(k)));
    t('late',{...As,month:11,from:'2026-12',start:'2026-11',saved:500,savedFor:'2026-11'},E('e','2026-12-05',600,'Assicurazione',''));const A=annMonth(2026,12);o.lateM=[A.q,A.cover,A.acc];return o});
  ok('600 previsti, 640 pagati senza nota: riconosciuta (anche in «Auto» con la benzina)',R.p640==='e'&&R.a640==='e',R);
  ok('600 previsti, 950 pagati nella categoria sua: riconosciuta; 950 di gomme in «Auto»: no',R.p950==='e'&&R.n950==='e'&&R.a950===null,R);
  ok('annuale «Auto» in «Auto»: la benzina di ogni mese non la paga; rata ogni 6 mesi riconosciuta',R.fuel===null&&R.six==='e',R);
  ok('«già messo da parte» mai nei mesi prima dell\'inserimento',R.acc.join()==='0,0,400,600',R.acc);
  ok('aggiunta in ritardo con 500 già da parte e pagata: coperti 500',R.lateM.join()==='50,500,50',R.lateM);

  // ---------- 3. la memoria dei pagamenti non è mai vecchia ----------
  const M=await p.evaluate(()=>{const o={},P=()=>{const w=annMonth(2026,12),a=JSON.stringify(w);annPayC=null;annIdsC=null;const f=JSON.stringify(annMonth(2026,12));if(a!==f)o.bad=(o.bad||[]).concat(a+'≠'+f);return w.cover};
    seed(true);const e=()=>state.expenses.find(x=>x.id==='tg'),L=[P()];
    e().date='2026-08-10';save();L.push(P());e().date='2026-12-10';e().note='Gomme';e().amount=400;save();L.push(P());e().note='Tagliando';e().amount=130;save();L.push(P());
    state.prefs.annual[2].amount=60;save();L.push(P());state.prefs.annual[2].amount=120;save();
    const c=structuredClone(state);c.expenses.find(x=>x.id==='tg').date='2026-09-10';c.expenses.find(x=>x.id==='tg').u=Date.now()+9e5;state=normalize(mergeStates(state,normalize(c)));idxValid=false;L.push(P());o.L=L;
    // spesa annuale tolta e rimessa: spese fisse ed elenco 📅 seguono subito
    seed(true);const A=state.prefs.annual,h0=annIds().has('tg');state.prefs.annual=[];save();const h1=annIds().has('tg');state.prefs.annual=A;save();o.ids=[h0,h1,annIds().has('tg')];return o});
  ok('modifica sul posto, nota, importo, spesa annuale, sincronizzazione: sempre il conto nuovo',!M.bad&&M.L.join()==='120,0,0,120,60,0'&&M.ids.join()==='true,false,true',M);
  // cestino e Annulla dai pulsanti veri
  await p.evaluate(()=>{seed(true);removeItem('tg')}).catch(()=>{});await W(300);
  const u=await p.evaluate(async()=>{const a=annMonth(2026,12).cover,B=[...$('toast').querySelectorAll('button')].find(x=>/Annulla/.test(x.textContent));B?.click();await new Promise(r=>setTimeout(r,200));return[a,!!B,annMonth(2026,12).cover]});
  ok('spesa eliminata: non coperta; Annulla: di nuovo coperta',u[0]===0&&u[1]&&u[2]===120,u);
  await p.evaluate(()=>{seed(true);state.expenses.find(e=>e.id==='tg').date='2026-12-21';save();annMonth(2026,12)});const d0=await p.evaluate(()=>annMonth(2026,12).cover);await at('2026-12-21');const d1=await p.evaluate(()=>annMonth(2026,12).cover);await at('2026-12-20');
  ok('il giorno dopo il pagamento in programma conta come fatto',d0===0&&d1===120,[d0,d1]);

  // ---------- 4. dati salvati ----------
  const D=await p.evaluate(()=>{seed(true);const x={...state.prefs.annual[1],savedAt:'2026-12'};state.prefs.annual[1]=x;const S=v=>stable({v}),w=S(state.prefs.annual),J=JSON.parse(JSON.stringify(state));
    return{n:S(normalize(J).prefs.annual)===w,c:S(fromShared(JSON.parse(stable(shared(state)))).prefs.annual)===w,m:S(mergeStates(state,fromShared(JSON.parse(stable(shared(state))))).prefs.annual)===w,
      bad:[{savedAt:'x'},{savedFor:3},{saved:-1},{saved:'9'}].map(z=>PREF_OK.annual([{...x,...z}])),old:PREF_OK.annual([{id:'q',name:'V',amount:9,month:2,cat:'Auto',from:'2026-10'}])}});
  ok('saved, savedFor, savedAt restano in backup, sincronizzazione e unione; valori sbagliati scartati; voce della 75 buona',D.n&&D.c&&D.m&&D.bad.join()==='false,false,false,false'&&D.old,D);
  ok('nessun errore nella pagina',!errs.length,errs);
  await b.close();console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
