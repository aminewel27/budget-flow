// 2026.12.79 · calcoli delle spese annuali, solo dati INVENTATI: da quale spesa parte il conto, mesi passati,
// «già recuperato», modifica, «Oggi puoi spendere» senza doppi conteggi, niente previsioni nei «Prossimi 30 giorni». Dalla 82: recupero di una spesa già fatta.
// Uso: node dev/tests/t_e79_calcoli.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const ok=(n,c,x)=>{console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(x)?.slice(0,700)));if(!c)fail++};
const LIB=`globalThis.RST=()=>{state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];state.salary={};state.prefs={};state.cats=['Spesa','Bar','Auto','Assicurazione'];idxValid=false};
globalThis.X=(...L)=>{state.expenses=L.map(([id,date,amount,category,note,rec])=>({id,date,amount,category,note:note||'',u:1,...(rec?{rec}:{})}));idxValid=false};
globalThis.AN=(...L)=>{state.prefs={...state.prefs,annual:L};idxValid=false};
globalThis.PAY=()=>state.prefs.annual.map(a=>annBase(a,state.expenses.filter(e=>e.date===a.paid))?.id||null);`;
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch();
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'});const p=await c.newPage();
  const at=d=>p.clock.setFixedTime(new Date(d+'T10:00:00+01:00'));
  await at('2026-12-20');
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});
  await p.waitForTimeout(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  await p.evaluate(LIB);
  const ev=f=>p.evaluate(f).catch(e=>({err:e.message}));
  const eq=(n,g,w)=>ok(n,JSON.stringify(g)===JSON.stringify(w),g);

  // ---------- 1. da quale spesa parte il conto (📅 e fuori dal ritmo di tutti i giorni) ----------
  const m=await ev(()=>{RST();const o={};const D={paid:'2026-12-05',start:'2027-12',len:12,from:'2027-01',month:12};
    const B={id:'b',name:'Bollo',amount:200,cat:'Auto',...D},S={id:'s',name:'Assicurazione auto',amount:300,cat:'Auto',...D};
    AN(B);X(['e1','2026-12-05',210,'Auto','']);o.one=PAY();
    X(['e1','2026-12-05',210,'Auto','Bollo 2026'],['e2','2026-12-06',210,'Auto','Bollo']);o.day=PAY();
    X(['e1','2026-12-05',210,'Auto',''],['e2','2026-12-05',200,'Auto','']);o.two=PAY();
    AN({...B,lastId:'e2'});o.link=PAY();
    // collegata a un'altra, stesso giorno e categoria: nel dubbio nessuna
    AN(B,{...S,lastId:'e1'});X(['e1','2026-12-05',300,'Auto','']);o.last=PAY();
    AN(B);X(['e1','2026-12-05',900,'Auto','Riparazione']);o.big=PAY();
    X(['e1','2026-12-05',60,'Auto','Benzina']);o.small=PAY();
    // spostata nei movimenti senza essere collegata: non è più quella
    X(['e1','2026-11-05',200,'Auto','Bollo']);o.moved=PAY();return o});
  eq('stesso giorno, stessa categoria: è lei',m.one,['e1']);
  eq('conta il giorno scritto, non un\'altra spesa uguale',m.day,['e1']);
  eq('due possibili lo stesso giorno: nessuna',m.two,[null]);
  eq('…con la spesa collegata vale solo quella',m.link,['e2']);
  eq('una spesa collegata a un\'altra annuale non vale',m.last,[null,'e1']);
  eq('riparazione da 900 € non è il bollo da 200 €',m.big,[null]);
  eq('benzina da 60 € non è il bollo da 200 €',m.small,[null]);
  eq('spesa di un altro giorno: no',m.moved,[null]);

  // ---------- 2. mesi passati e futuri, anno a cavallo ----------
  const h=await ev(()=>{RST();const o={},Q=(Y,M)=>{const a=annMonth(Y,M);return[a.q,a.acc]};
    const A={id:'a',name:'Assicurazione',amount:600,month:12,cat:'Assicurazione',from:'2026-01',paid:'2025-12-10',start:'2026-12',len:12};AN(A);
    X(['e1','2026-11-10',600,'Assicurazione'],['e2','2027-01-10',900,'Assicurazione','polizza']);o.year=[Q(2025,12),Q(2026,1),Q(2026,11),Q(2026,12),Q(2027,1)];
    AN({id:'a',name:'Assicurazione',amount:600,month:12,cat:'Assicurazione',from:'2026-10'});X();o.before=[annMonth(2026,9),Q(2026,10),Q(2026,12)];
    // «già recuperato» in una spesa di 24 mesi: vale dal mese in cui comincia il conto
    AN({...A,from:'2027-01',paid:'2026-12-10',start:'2028-12',len:24,lastId:'e1',saved:120,savedFor:'2028-12'});X(['e1','2026-12-10',600,'Assicurazione']);
    o.far=[Q(2026,12),Q(2027,1),Q(2028,1),Q(2028,12),Q(2029,1)];
    // saved = importo
    AN({...A,from:'2026-10',paid:'2026-09-10',len:3,saved:600,savedFor:'2026-12'});X();o.full=[Q(2026,10),Q(2026,12),Q(2027,1)];
    // «già recuperato» scritto più tardi: i mesi prima non cambiano
    AN({...A,from:'2026-07',paid:'2026-06-10',len:6,saved:400,savedFor:'2026-12',savedAt:'2026-11'});X();o.savedAt=[Q(2026,8),Q(2026,10),Q(2026,11),Q(2026,12)];
    o.val=[PREF_OK.annual([{...A,savedAt:'2026-11'}]),PREF_OK.annual([{...A,savedAt:'2026-13'}]),PREF_OK.annual([{...A,savedAt:5}])];
    return o});
  eq('12 mesi a cavallo d\'anno: niente nel mese della spesa, 50 € al mese, finita a gennaio; le altre spese non contano',h.year,[[0,0],[50,50],[50,550],[50,600],[0,0]]);
  ok('prima del mese in cui l\'hai aggiunta non conta; poi 200 € al mese',h.before&&h.before[0].n===0&&h.before[0].q===0&&h.before[0].acc===0&&h.before[1][0]===200&&h.before[2][1]===600,h);
  eq('24 mesi con 120 € già recuperati: (600−120) ÷ 24 = 20 €',h.far,[[0,0],[20,140],[20,380],[20,600],[0,0]]);
  eq('già tutto recuperato: quota 0, poi niente',h.full,[[0,600],[0,600],[0,0]]);
  eq('«già recuperato» scritto a novembre: prima com\'era, poi 400 € + 100 al mese',h.savedAt,[[100,200],[100,400],[100,500],[100,600]]);
  eq('savedAt controllato all\'importazione',h.val,[true,false,false]);

  // ---------- 3. «Oggi puoi spendere» ----------
  const d=await ev(()=>{RST();const o={};state.salary={'2026-12':1500};
    const A={id:'a',name:'Assicurazione',amount:600,month:12,cat:'Assicurazione',from:'2027-01',paid:'2026-12-20',start:'2027-12',len:12};
    AN(A);X(['h','2026-10-05',10,'Bar'],['e1','2026-12-20',600,'Assicurazione']);let D=dailyAllowance();o.today=[D.spentToday,D.avail,D.left>0,D.annAcc];
    AN({...A,paid:'2026-12-28'});X(['h','2026-10-05',10,'Bar'],['e1','2026-12-28',600,'Assicurazione']);D=dailyAllowance();o.future=[D.planned,D.avail];
    // app usata da poco: pagata a novembre e resa annuale → a dicembre non è una spesa fissa del mese
    X(['e1','2026-11-25',600,'Assicurazione']);AN({...A,month:11,from:'2026-12',start:'2027-11',paid:'2026-11-25',lastId:'e1'});D=dailyAllowance();o.young=[D.upcoming,D.annQ,D.avail];
    AN({...A,month:11,from:'2026-12',start:'2027-11',paid:'2026-11-25'});o.youngNo=dailyAllowance().upcoming;
    // rata fissa di 250 € in «Auto» non ancora arrivata + bollo pagato in «Auto»: la rata resta in arrivo
    X(...['09','10','11'].map(k=>['r'+k,`2026-${k}-22`,250,'Auto','Rata']),['e1','2026-12-05',200,'Auto','Bollo']);AN({id:'b',name:'Bollo',amount:200,month:12,cat:'Auto',from:'2027-01',paid:'2026-12-05',start:'2027-12',len:12},{id:'v',name:'Bollo vecchio',amount:180,month:12,cat:'Auto',from:'2026-01',paid:'2025-12-05',start:'2026-12',len:12});
    D=dailyAllowance();o.fixed=[D.upcoming,D.avail,next30().items.filter(x=>x.kind==='fixed').length];
    // proiezione: il pagamento non diventa ritmo di spesa
    const base=[];for(const k of['09','10','11','12'])for(let i=1;i<=15;i+=2)base.push(['s'+k+i,`2026-${k}-${pad(i)}`,20,'Spesa']);
    AN({...A,paid:'2026-12-05'});X(...base);show('dash');render();const r0=heroFc.rate,t0=heroFc.total;X(...base,['e1','2026-12-05',600,'Assicurazione','Allianz']);render();o.fc=[Math.abs(heroFc.rate-r0)<.01,Math.round(heroFc.total-t0)];
    // solo budget: si mostrano, non si tolgono
    state.salary={};state.budgets={Spesa:400};X();AN({...A,month:6,from:'2026-12',paid:'2026-11-06',start:'2027-06',len:7});D=dailyAllowance();const s=D.avail;show('dash');render();$('heroInfo').click();const t=$('pickDlg').textContent;$('pickDlg').close();
    AN();o.bud=[D.src,D.avail===dailyAllowance().avail,D.annual,D.annQ,D.annAcc,/spese annuali \(85,71.*non è tolta/.test(t),/tenuto da parte: [^.]*spese annuali/.test(t)];
    return o});
  eq('pagata oggi: non è «spesa di oggi», esce per intero e la quota parte da gennaio',d.today,[0,900,true,0]);
  eq('segnata con data futura: contata una volta sola',d.future,[600,900]);
  eq('app nuova: l\'annuale pagata a novembre non torna come spesa fissa di dicembre',d.young,[0,50,1450]);
  eq('…anche se non è collegata',d.youngNo,0);
  ok('bollo pagato nella categoria di una rata: la rata resta in arrivo',d.fixed?.[0]===250&&d.fixed[2]===1,d.fixed);
  ok('…e il disponibile conta rata e quota una volta',Math.abs(d.fixed?.[1]-(1500-250-200-15))<.02,d.fixed);
  eq('proiezione: cresce solo dell\'importo pagato, il ritmo non cambia',d.fc,[true,600]);
  eq('senza stipendio: quota e accantonato dati ma non tolti, e il testo lo dice',d.bud,['budget',true,0,85.71,85.71,true,false]);

  // ---------- 4. modifica dopo il pagamento ----------
  const edit=async(A,E,f)=>{await p.evaluate(([A,E])=>{RST();X(...E);AN(A);show('budget');render();openAnnual(A.id)},[A,E]);await W(250);
    for(const[k,v]of Object.entries(f))await p.fill(k,v);await p.click('#pickBtns button:has-text("Salva")');await W(300);
    return p.evaluate(()=>{const M=(Y,k)=>{const a=annMonth(Y,k);return[a.q,a.acc]};return{a:state.prefs.annual[0],nov:M(2026,11),dec:M(2026,12)}})};
  const A0={id:'a',name:'Polizza',amount:600,month:12,cat:'Assicurazione',from:'2026-11',start:'2026-12',saved:300,savedFor:'2026-12'};
  let r=await edit(A0,[['e1','2026-12-10',600,'Assicurazione']],{'#annName':'Polizza casa'});
  eq('voce della 79 con «già recuperato», cambi solo il nome: quote uguali',[r.nov,r.dec],[[150,450],[150,600]]);
  r=await edit({...A0,month:11,start:'2026-11',from:'2026-01',saved:0,savedFor:undefined},[['e1','2026-12-10',600,'Assicurazione']],{'#annName':'Polizza casa'});
  eq('finita a novembre, cambi solo il nome: resta finita',[r.nov,r.dec],[[54.55,600],[0,0]]);
  r=await edit({...A0,from:'2026-10',start:'2027-03',month:3,saved:0,savedFor:'2027-03'},[],{'#annSaved':'200'});
  eq('«già recuperato» cambiato: vale da questo mese, novembre resta com\'era',[r.nov,r.dec],[[100,200],[100,300]]);

  // ---------- 5. «Prossimi 30 giorni» ----------
  const nx=()=>ev(()=>{RST();AN({id:'a',name:'Bollo',amount:200,month:12,cat:'Auto',from:'2026-11',start:'2026-12',saved:20,savedFor:'2026-12'},{id:'z',name:'Tassa',amount:300,month:1,cat:'Bar',from:'2026-11',start:'2027-01'});show('budget');render();
    return{L:next30().items.map(x=>[x.title,x.date,x.amount,x.acc]),t:$('n30Body').textContent.replace(/\s+/g,' ')}});
  for(const d of['2026-12-20','2026-12-31']){await at(d);const n=await nx();
    eq(d+': nessun pagamento previsto',n.L,[]);eq(d+': nessun consiglio «scade» o «paga»',await p.evaluate(()=>buildTips().filter(t=>/Bollo|Tassa/.test(t.text)).length),0)}

  ok('nessun errore nella pagina',!errs.length,errs);
  await b.close();
  console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
