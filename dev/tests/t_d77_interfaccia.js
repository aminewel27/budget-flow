// 2026.12.77 · controllo D dell'interfaccia (Home, vista «Oggi», Analisi), solo dati INVENTATI
// Uso: node dev/tests/t_d77_interfaccia.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+String(x).slice(0,700)));if(!c)fail++};
const RESET=`state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];state.salary={};state.prefs={};state.cats=['Affitto','Spesa','Bar','Assicurazione auto'];idxValid=false;`;
const E=`globalThis.E=(id,d,a,c,n,x)=>({id,date:d,amount:a,category:c,note:n||'',u:1,...(x||{})});`;
async function open(b,when){
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'});const p=await c.newPage();
  await p.clock.setFixedTime(new Date(when));
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});
  await p.waitForTimeout(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  return{c,p,errs};
}
(async()=>{
  const b=await chromium.launch();const allErr=[];
  // ---------- 1-2. «Oggi puoi spendere»: vista «Oggi» con gli stessi numeri della Home, spiegazione completa ----------
  {const{c,p,errs}=await open(b,'2026-12-31T10:00:00+01:00');
    const r=await p.evaluate(([R,S])=>{eval(R);eval(S);state.salary['2026-12']=2000;
      state.recurring=[{id:'r1',category:'Affitto',amount:800,day:31,start:'2026-01',note:'Affitto casa'}];
      state.expenses=[E('r_r1_2026-12','2026-12-31',800,'Affitto','',{rec:'r1'}),E('b','2026-12-31',5,'Bar'),E('c','2026-12-02',100,'Spesa')];
      idxValid=false;save();show('dash');render();renderMini();
      const T=id=>$(id).textContent.replace(/\u00a0/g,' ');return{hero:T('saldoBig'),heroSub:T('heroSub'),mv:T('mvVal'),mvInfo:T('mvInfo'),list:T('mvList')}},[RESET,E]);
    ok('vista «Oggi»: stessa cifra della Home',r.hero===r.mv&&r.mv==='1.095,00 €',JSON.stringify(r));
    ok('vista «Oggi»: «spesi» come la Home (5 €, non 805 € con l\'affitto di oggi)',/spesi 5,00 €/.test(r.mvInfo)&&!/805/.test(r.mvInfo)&&/Già spesi oggi 5,00 €/.test(r.heroSub),JSON.stringify(r));
    ok('vista «Oggi»: l\'elenco del giorno mostra ancora anche l\'affitto',/800,00 €/.test(r.list),r.list);
    const r2=await p.evaluate(()=>{state.salary={};idxValid=false;render();renderMini();return ($('mvLabel').textContent+' '+$('mvVal').textContent).replace(/\u00a0/g,' ')});
    ok('vista «Oggi» senza stipendio né budget: «Spesi oggi» con tutto il giorno',r2==='Spesi oggi 805,00 €',r2);
    await p.evaluate(()=>{state.salary['2026-12']=2000;idxValid=false;render()});
    await p.click('#heroInfo');await p.waitForTimeout(250);
    const info=await p.evaluate(()=>{const d=document.querySelector('dialog[open]');const t=d?d.textContent:'';d?.close();return t});
    ok('spiegazione di «Oggi puoi spendere»: il conto passo per passo porta alla cifra della Home',/Entrate del mese2\.000,00[^]*Restano1\.100,00[^]*Spesi oggi5,00[^]*Oggi puoi spendere1\.095,00/.test(info.replace(/\u00a0/g,' ')),info);
    allErr.push(...errs);await c.close()}
  // ---------- 3. «Da guardare»: niente «arriva una volta l'anno» per una spesa già tra le spese annuali ----------
  {const{c,p,errs}=await open(b,'2026-06-10T10:00:00+02:00');
    const r=await p.evaluate(([R,S])=>{eval(R);eval(S);
      state.expenses=[E('p1','2024-11-05',580,'Assicurazione auto','RC auto'),E('p2','2025-11-04',600,'Assicurazione auto','RC auto'),E('x','2026-06-02',20,'Bar','caffè')];
      idxValid=false;save();
      const yr=()=>{annIdsC=null;return buildTips().filter(t=>t.id.startsWith('yr:')).length};const o={before:yr()};
      // spesa annuale nella stessa categoria e nello stesso mese
      state.prefs.annual=[{id:'a1',name:'Assicurazione auto',amount:600,month:11,cat:'Assicurazione auto',from:'2026-06',start:'2026-11'}];o.same=yr();
      // collegata con l'ultimo pagamento (altro mese scelto)
      state.prefs.annual=[{id:'a1',name:'Assicurazione auto',amount:600,month:12,cat:'Assicurazione auto',from:'2026-06',start:'2026-12',lastId:'p2'}];o.linked=yr();
      // un'altra spesa annuale (altra categoria e altro mese): il consiglio resta
      state.prefs.annual=[{id:'a2',name:'Bollo',amount:200,month:3,cat:'Bar',from:'2026-06',start:'2027-03'}];o.other=yr();
      return o},[RESET,E]);
    ok('senza spese annuali: c\'è il consiglio «arriva una volta l\'anno»',r.before===1,JSON.stringify(r));
    ok('con la spesa annuale (stessa categoria e mese): niente doppio consiglio',r.same===0,JSON.stringify(r));
    ok('con il pagamento collegato alla spesa annuale: niente doppio consiglio',r.linked===0,JSON.stringify(r));
    ok('una spesa annuale diversa non nasconde il consiglio',r.other===1,JSON.stringify(r));
    allErr.push(...errs);await c.close()}
  // ---------- 4. Analisi di un mese futuro: niente «bene così» né «A gennaio non è ancora iniziato» ----------
  {const{c,p,errs}=await open(b,'2026-12-20T10:00:00+01:00');
    const r=await p.evaluate(([R,S])=>{eval(R);eval(S);
      for(const k of ['2026-09','2026-10','2026-11','2026-12'])for(let i=1;i<=4;i++)state.expenses.push(E(k+i,k+'-0'+i,30,'Bar','caffè'));
      idxValid=false;save();goMonth(1);show('dom');const o={dom:$('dom').innerText.replace(/\s+/g,' ')};
      gPer='m';show('graf');o.graf=$('gStoryHead').textContent;goMonth(-1);show('dom');o.cur=$('dom').innerText.replace(/\s+/g,' ');return o},[RESET,E]);
    ok('Domande, mese futuro: «mese non ancora iniziato», non «0 € · bene così»',/Gennaio non è ancora iniziato: il confronto/.test(r.dom)&&!/bene così/.test(r.dom)&&!/nessuna voce oltre il solito/.test(r.dom),r.dom.slice(0,600));
    ok('Grafici, mese futuro: «Gennaio non è ancora iniziato»',/Gennaio non è ancora iniziato/.test(r.graf)&&!/A gennaio non è/.test(r.graf),r.graf.slice(0,300));
    ok('Domande, mese in corso: come prima',!/non è ancora iniziato: il confronto/.test(r.cur),r.cur.slice(0,400));
    allErr.push(...errs);await c.close()}

  // ---------- 5-6. Domande nella ricerca: date senza anno dopo il cambio d'anno, «media al giorno» ----------
  {const{c,p,errs}=await open(b,'2027-01-03T10:00:00+01:00');
    const r=await p.evaluate(([R,S])=>{eval(R);eval(S);
      for(let d=1;d<=30;d++)state.expenses.push(E('n'+d,'2026-11-'+pad(d),10,'Bar','caffè'));
      for(let d=1;d<=31;d++)state.expenses.push(E('d'+d,'2026-12-'+pad(d),20,'Bar','caffè'));
      state.expenses.push(E('g1','2027-01-02',7,'Bar','caffè'));
      idxValid=false;save();show('mov');
      const q=t=>{const a=parseAsk(t);$('search').value=t;renderMoves();return{a,txt:$('askBox').innerText.replace(/\s+/g,' ').replace(/\u00a0/g,' ')}};
      const o={};
      o.dic=q('dal 1/12 al 31/12');o.wrap=q('dal 15/12 al 2/1');o.jan=q('dal 1/1 al 2/1');o.full=q('dal 1/12/2027 al 31/12/2027');
      o.day=q('media al giorno a novembre');o.gio=q('media giornaliera al bar a dicembre');o.mon=q('quanto spendo in media al mese al bar');
      $('search').value='';renderMoves();return o},[RESET,E]);
    ok('«dal 1/12 al 31/12» il 3 gennaio: dicembre dell\'anno scorso',r.dic.a.from==='2026-12-01'&&r.dic.a.to==='2026-12-31'&&/620,00 €/.test(r.dic.txt),JSON.stringify(r.dic));
    ok('«dal 15/12 al 2/1» il 3 gennaio: dal 15 dicembre 2026 al 2 gennaio 2027',r.wrap.a.from==='2026-12-15'&&r.wrap.a.to==='2027-01-02',JSON.stringify(r.wrap.a));
    ok('«dal 1/1 al 2/1»: resta l\'anno in corso',r.jan.a.from==='2027-01-01'&&r.jan.a.to==='2027-01-02',JSON.stringify(r.jan.a));
    ok('date con l\'anno scritto: restano quelle',r.full.a.from==='2027-12-01',JSON.stringify(r.full.a));
    ok('«media al giorno a novembre»: 10 € al giorno su 30 giorni (non 300 € «al mese»)',/spendi in media 10,00 € al giorno \(30 giorni/.test(r.day.txt)&&!/al mese/.test(r.day.txt),r.day.txt);
    ok('«media giornaliera al bar a dicembre»: 20 € al giorno, «giornaliera» non è un testo da cercare',/20,00 € al giorno \(31 giorni/.test(r.gio.txt)&&!r.gio.a.words.length,r.gio.txt);
    ok('«in media al mese»: come prima',/al mese/.test(r.mon.txt)&&!r.mon.a.perDay,r.mon.txt);
    // 7. calendario .ics: stesse scadenze, senza contare due volte una ricorrente già registrata
    const ics=await p.evaluate(()=>{state.recurring=[{id:'r1',category:'Bar',amount:10,day:5,start:'2026-01',note:'Abbonamento'}];
      state.expenses.push({id:'r_r1_2027-02',date:'2027-01-30',amount:10,category:'Bar',note:'Abbonamento',u:1,rec:'r1'});idxValid=false;
      const t=buildIcs(3,'none').text;return t.split('\r\n').filter(l=>/^DTSTART/.test(l))});
    ok('calendario .ics: ricorrenti dei mesi dopo; quella di febbraio già registrata (spostata al 30 gennaio) una volta sola',JSON.stringify(ics)===JSON.stringify(['DTSTART;VALUE=DATE:20270105','DTSTART;VALUE=DATE:20270130','DTSTART;VALUE=DATE:20270305']),JSON.stringify(ics));
    allErr.push(...errs);await c.close()}

  ok('nessun errore nella pagina',!allErr.length,allErr.join(' | '));
  await b.close();
  console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
