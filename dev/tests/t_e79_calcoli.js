// 2026.12.79 · calcoli delle spese annuali, solo dati INVENTATI: quale spesa paga quale annuale, mesi passati, pagamento in anticipo/ritardo,
// «già messo da parte», modifica dopo il pagamento, «Oggi puoi spendere» senza doppi conteggi, «Prossimi 30 giorni» l'ultimo giorno del mese.
// Uso: node dev/tests/t_e79_calcoli.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const ok=(n,c,x)=>{console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(x)?.slice(0,700)));if(!c)fail++};
const LIB=`globalThis.RST=()=>{state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];state.salary={};state.prefs={};state.cats=['Spesa','Bar','Auto','Assicurazione'];idxValid=false};
globalThis.X=(...L)=>{state.expenses=L.map(([id,date,amount,category,note,rec])=>({id,date,amount,category,note:note||'',u:1,...(rec?{rec}:{})}));idxValid=false};
globalThis.AN=(...L)=>{state.prefs={...state.prefs,annual:L};idxValid=false};
globalThis.PAY=(t)=>state.prefs.annual.map(a=>annualInfo(a,t)).map(I=>[I.pay&&I.pay.id||null,I.payPrev&&I.payPrev.id||null].join('/'));`;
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

  // ---------- 1. quale spesa paga quale annuale ----------
  const m=await ev(()=>{RST();const o={};
    const B={id:'b',name:'Bollo',amount:200,month:12,cat:'Auto',from:'2026-01'},S={id:'s',name:'Assicurazione auto',amount:300,month:12,cat:'Auto',from:'2026-01'};
    AN(B,S);
    X(['e1','2026-12-05',300,'Auto','Allianz']);o.one=PAY();AN(S,B);o.oneRev=PAY();
    AN(B,S);X(['e1','2026-12-05',300,'Auto',''],['e2','2026-12-06',200,'Auto','']);o.two=PAY();
    X(['e1','2026-12-05',290,'Auto','Bollo 2026'],['e2','2026-12-06',210,'Auto','assicurazione auto']);o.note=PAY();
    // assicurazione fuori finestra: la sua spesa non paga il bollo
    AN(B,{...S,month:9});X(['e1','2026-11-05',300,'Auto','Assicurazione auto']);o.other=PAY();
    // collegata a un'altra
    AN(B,{...S,month:12,start:'2027-12',lastId:'e1'});X(['e1','2026-12-05',220,'Auto','']);o.last=PAY();
    AN(B);X(['e1','2026-12-05',900,'Auto','Riparazione']);o.big=PAY();
    X(['e1','2026-12-05',210,'Auto','Pagamento ACI']);o.diffName=PAY();
    X(['e1','2026-12-05',150,'Auto','Bollo'],['e2','2026-12-05',420,'Auto','Bollo']);o.near=PAY();
    X(['e1','2026-12-05',120,'Auto','Benzina'],['e0','2026-10-05',110,'Auto','Benzina']);o.usual=PAY();
    X(['e1','2026-12-05',220,'Auto','Noleggio','r1']);o.rec=PAY();
    // «auto» è il nome della categoria: non basta per dire che è lei
    AN(S);X(['e1','2026-12-05',900,'Auto','Cambio gomme auto']);o.catWord=PAY();
    AN({id:'k',name:'Assicurazione',amount:600,month:12,cat:'Assicurazione',from:'2026-01'});X(['e1','2026-12-05',1200,'Assicurazione','Allianz']);o.own=PAY();
    return o});
  eq('stessa categoria, un solo pagamento da 300 €: paga solo l\'assicurazione',m.one,['/','e1/']);
  eq('…anche con l\'ordine inverso',m.oneRev,['e1/','/']);
  eq('due pagamenti senza nota: ognuno all\'importo più vicino',m.two,['e2/','e1/']);
  eq('la nota simile al nome vince sull\'importo',m.note,['e1/','e2/']);
  eq('la nota di un\'altra annuale fuori scadenza non paga il bollo',m.other[0],'/');
  eq('una spesa collegata a un\'altra annuale non vale',m.last,['/','e1/']);
  eq('riparazione da 900 € non è il bollo da 200 €',m.big,['/']);
  eq('nota diversa dal nome ma importo vicino: riconosciuta',m.diffName,['e1/']);
  eq('stessa nota: l\'importo più vicino, non il più grande',m.near,['e1/']);
  eq('spesa abituale (benzina ogni mese) non è il pagamento',m.usual,['/']);
  eq('una ricorrente di un\'altra cosa non è il pagamento',m.rec,['/']);
  eq('la parola della categoria nella nota non basta',m.catWord,['/']);
  eq('categoria solo sua: riconosciuta anche se costa il doppio',m.own,['e1/']);

  // ---------- 2. mesi passati e futuri, anticipo, ritardo, anno a cavallo ----------
  const h=await ev(()=>{RST();const o={},Q=(Y,M)=>{const a=annMonth(Y,M);return[a.q,a.cover,a.acc]};
    const A={id:'a',name:'Assicurazione',amount:600,month:12,cat:'Assicurazione',from:'2025-01'};AN(A);
    X(['e1','2026-11-10',600,'Assicurazione'],['e2','2027-01-10',900,'Assicurazione','polizza']);o.early=[Q(2026,10),Q(2026,11),Q(2026,12)];
    X(['e1','2027-01-10',600,'Assicurazione']);o.late=[Q(2026,11),Q(2026,12),Q(2027,1),Q(2027,2)];
    X(['e1','2026-12-10',600,'Assicurazione']);o.right=[Q(2026,11),Q(2026,12),Q(2027,1)];
    AN({...A,from:'2026-10'});X();o.before=[annMonth(2026,9),Q(2026,10),Q(2026,12)];
    // scadenza oltre 12 mesi: si comincia 12 mesi prima; già pagata ora → la prossima è quella scelta
    AN({...A,from:'2026-12',start:'2028-12',lastId:'e1',saved:100,savedFor:'2028-12'});X(['e1','2026-12-10',600,'Assicurazione']);
    const I=annualInfo(state.prefs.annual[0]);o.far=[I.next&&I.next.due,I.quotaNow,Q(2027,6),Q(2028,1)];
    // saved = importo
    AN({...A,from:'2026-10',start:'2026-12',saved:600,savedFor:'2026-12'});X(['e1','2026-12-10',620,'Assicurazione']);o.full=[Q(2026,10),Q(2026,12),Q(2027,1)];
    // «già messo da parte» scritto più tardi: i mesi prima non cambiano
    AN({...A,from:'2026-07',start:'2026-12',saved:400,savedFor:'2026-12',savedAt:'2026-11'});X();o.savedAt=[Q(2026,8),Q(2026,10),Q(2026,11),Q(2026,12)];
    o.val=[PREF_OK.annual([{...A,savedAt:'2026-11'}]),PREF_OK.annual([{...A,savedAt:'2026-13'}]),PREF_OK.annual([{...A,savedAt:5}])];
    return o});
  eq('in anticipo: a novembre 550 € coperti, a dicembre la prima delle 13 quote (81); un pagamento dopo non cambia novembre',h.early,[[50,0,500],[50,550,0],[46.15,0,46.15]]);
  eq('in ritardo: a dicembre 600 € da parte, a gennaio coperta, da febbraio 11 quote (81)',h.late,[[50,0,550],[50,0,600],[0,600,0],[54.55,0,54.55]]);
  eq('nel mese giusto',h.right,[[50,0,550],[50,600,0],[50,0,50]]);
  ok('prima del mese in cui l\'hai aggiunta non conta; poi 200 € al mese',h.before&&h.before[0].n===0&&h.before[0].q===0&&h.before[0].acc===0&&h.before[1][0]===200&&h.before[2][2]===600,h);
  eq('scadenza tra 2 anni, già pagata ora: prossima dicembre 2028, quota solo negli ultimi 12 mesi',h.far,['2028-12',0,[0,0,100],[41.67,0,141.67]]);
  eq('già tutto da parte: quota 0, pagamento coperto fino all\'importo, poi si riparte',h.full,[[0,0,600],[0,600,0],[50,0,50]]);
  eq('«già messo da parte» scritto a novembre: prima com\'era, poi 400 € + 100 al mese',h.savedAt,[[100,0,200],[100,0,400],[100,0,500],[100,0,600]]);
  eq('savedAt controllato all\'importazione',h.val,[true,false,false]);

  // ---------- 3. «Oggi puoi spendere» ----------
  const d=await ev(()=>{RST();const o={};state.salary={'2026-12':1500};
    const A={id:'a',name:'Assicurazione',amount:600,month:12,cat:'Assicurazione',from:'2026-01'};
    AN(A);X(['h','2026-10-05',10,'Bar'],['e1','2026-12-20',600,'Assicurazione']);let D=dailyAllowance();o.today=[D.spentToday,D.avail,D.left>0,D.annAcc];
    X(['h','2026-10-05',10,'Bar'],['e1','2026-12-28',600,'Assicurazione']);D=dailyAllowance();o.future=[D.planned,D.avail];
    // app usata da poco: pagata a novembre e resa annuale → a dicembre non è una spesa fissa del mese
    X(['e1','2026-11-25',600,'Assicurazione']);AN({...A,month:11,from:'2026-12',start:'2027-11',lastId:'e1'});D=dailyAllowance();o.young=[D.upcoming,D.annQ,D.avail];
    AN({...A,month:11,from:'2026-12',start:'2027-11'});o.youngNo=dailyAllowance().upcoming;
    // rata fissa di 250 € in «Auto» non ancora arrivata + bollo pagato in «Auto»: la rata resta in arrivo
    X(...['09','10','11'].map(k=>['r'+k,`2026-${k}-22`,250,'Auto','Rata']),['e1','2026-12-05',200,'Auto','Bollo']);AN({id:'b',name:'Bollo',amount:200,month:12,cat:'Auto',from:'2026-01'});
    D=dailyAllowance();o.fixed=[D.upcoming,D.avail,next30().items.filter(x=>x.kind==='fixed').length];
    // proiezione: il pagamento non diventa ritmo di spesa
    const base=[];for(const k of['09','10','11','12'])for(let i=1;i<=15;i+=2)base.push(['s'+k+i,`2026-${k}-${pad(i)}`,20,'Spesa']);
    AN(A);X(...base);show('dash');render();const r0=heroFc.rate,t0=heroFc.total;X(...base,['e1','2026-12-05',600,'Assicurazione','Allianz']);render();o.fc=[Math.abs(heroFc.rate-r0)<.01,Math.round(heroFc.total-t0)];
    // solo budget: si mostrano, non si tolgono
    state.salary={};state.budgets={Spesa:400};X();AN({...A,month:6,from:'2026-12',start:'2027-06'});D=dailyAllowance();const s=D.avail;show('dash');render();$('heroInfo').click();const t=$('pickDlg').textContent;$('pickDlg').close();
    AN();o.bud=[D.src,D.avail===dailyAllowance().avail,D.annual,D.annQ,D.annAcc,/spese annuali \(85,71.*non è tolta/.test(t),/tenuto da parte: [^.]*spese annuali/.test(t)];
    return o});
  eq('pagata oggi: non è «spesa di oggi», pesa solo la quota',d.today,[0,1450,true,0]);
  eq('segnata con data futura: contata una volta sola',d.future,[600,1450]);
  eq('app nuova: l\'annuale pagata a novembre non torna come spesa fissa di dicembre',d.young,[0,50,1450]);
  eq('…anche se non è collegata',d.youngNo,0);
  ok('bollo pagato nella categoria di una rata: la rata resta in arrivo',d.fixed?.[0]===250&&d.fixed[2]===1,d.fixed);
  ok('…e il disponibile conta rata e quota una volta',Math.abs(d.fixed?.[1]-(1500-250-200/12))<.02,d.fixed);
  eq('proiezione: cresce solo dell\'importo pagato, il ritmo non cambia',d.fc,[true,600]);
  eq('senza stipendio: quota e accantonato dati ma non tolti, e il testo lo dice',d.bud,['budget',true,0,85.71,85.71,true,false]);

  // ---------- 4. modifica dopo il pagamento ----------
  const edit=async(A,E,f)=>{await p.evaluate(([A,E])=>{RST();X(...E);AN(A);show('budget');render();openAnnual(A.id)},[A,E]);await W(250);
    for(const[k,v]of Object.entries(f))await p.fill(k,v);await p.click('#pickBtns button:has-text("Salva")');await W(300);
    return p.evaluate(()=>{const M=(Y,k)=>{const a=annMonth(Y,k);return[a.q,a.cover,a.acc]};return{a:state.prefs.annual[0],nov:M(2026,11),dec:M(2026,12),n:annualInfo(state.prefs.annual[0]).next}})};
  const A0={id:'a',name:'Polizza',amount:600,month:12,cat:'Assicurazione',from:'2026-11',start:'2026-12',saved:300,savedFor:'2026-12'};
  let r=await edit(A0,[['e1','2026-12-10',600,'Assicurazione']],{'#annName':'Polizza casa'});
  eq('pagata questo mese, cambi solo il nome: quota e copertura restano',[r.nov,r.dec],[[150,0,450],[150,600,0]]);
  r=await edit({...A0,month:11,start:'2026-11',from:'2026-01',saved:0,savedFor:undefined},[['e1','2026-12-10',600,'Assicurazione']],{'#annName':'Polizza casa'});
  eq('pagata in ritardo, cambi solo il nome: resta coperta',r.dec,[0,600,0]);
  r=await edit({...A0,month:11,start:'2026-11',from:'2026-01',saved:0,savedFor:undefined},[['e1','2026-12-10',600,'Assicurazione']],{'#annSaved':'120'});
  eq('pagata in ritardo e scritto «già messo da parte»: coperta, quota nuova da gennaio (81)',r.dec,[0,600,120]);
  r=await edit({...A0,from:'2026-10',start:'2027-03',month:3,saved:0,savedFor:'2027-03'},[],{'#annSaved':'200'});
  eq('«già messo da parte» cambiato: vale da questo mese, novembre resta com\'era',[r.nov,r.dec],[[100,0,200],[100,0,300]]);

  // ---------- 5. «Prossimi 30 giorni» ----------
  const nx=()=>ev(()=>{RST();AN({id:'a',name:'Bollo',amount:200,month:12,cat:'Auto',from:'2026-11',start:'2026-12',saved:20,savedFor:'2026-12'},{id:'z',name:'Tassa',amount:300,month:1,cat:'Bar',from:'2026-11',start:'2027-01'});show('budget');render();
    return{L:next30().items.map(x=>[x.title,x.date,x.amount,x.acc]),t:$('n30Body').textContent.replace(/\s+/g,' ')}});
  let n=await nx();
  eq('il 20: domani e il 1° gennaio, con quanto è da parte',n.L,[['Bollo','2026-12-21',200,200],['Tassa','2027-01-01',300,200]]);
  ok('la riga dice quanto è da parte e quanto manca',/già da parte 200,00 €, mancano 100,00 €/.test(n.t),n.t);
  await at('2026-12-31');n=await nx();
  ok('il 31 dicembre il bollo di dicembre non pagato c\'è ancora (domani)',n.L?.some(x=>x[0]==='Bollo'&&x[1]==='2027-01-01'),n);
  ok('e il consiglio «scade questo mese» c\'è',await p.evaluate(()=>buildTips().some(t=>/Bollo.*questo mese/.test(t.text))));

  ok('nessun errore nella pagina',!errs.length,errs);
  await b.close();
  console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
