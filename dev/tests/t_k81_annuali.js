// 2026.12.81 · esperto K: controllo a proprietà delle spese annuali (durate, rinnovi, pagamenti in anticipo/ritardo, riapri e salva). Solo dati INVENTATI.
// Uso: node dev/tests/t_k81_annuali.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g).slice(0,700)+' atteso '+JSON.stringify(w)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch(),c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'}),p=await c.newPage();
  const at=d=>p.clock.setFixedTime(new Date(d+'T10:00:00+01:00'));await at('2026-12-20');const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await W(850);
  await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close();
    const T=window.T={};
    T.seed=(ex=[],an=[])=>{Object.assign(state,{expenses:ex.map(([id,date,amount,category,note])=>({id,date,amount,category,note:note||'',u:1})),incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],loans:[],accounts:[],salary:{},cats:['Auto','Spesa','Polizza']});state.prefs={annual:an};idxValid=false;save();show('budget');render()};
    T.pay=(id,date,amount,note='Polizza',category='Polizza')=>{state.expenses.push({id,date,amount,category,note,u:1});idxValid=false;render()};
    // apre la finestra, compila, legge il conto (quota) e salva
    T.dlg=async(f={},id=null,draft)=>{const w=openAnnual(id,draft);for(const[k,v]of Object.entries(f)){const el=$(k);el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))}
      const t=$('annCalc').textContent.replace(/\s+/g,' '),m=t.match(/= ([\d.,]+) € al mese/);choose.t=-1e9;[...document.querySelectorAll('#pickBtns button')].find(x=>x.textContent==='Salva').click();await w;return{t,q:m?parseNum(m[1]):null}};
    T.a=()=>state.prefs.annual[0];T.id=()=>T.a().id;
    T.piani=()=>{const I=annualInfo(T.a());return I.pay?I.next.q:I.q};
    T.M=k=>annMonth(+k.slice(0,4),+k.slice(5));
    // somma delle quote dal mese dopo «da» fino a «a», con i limiti dell'accantonato
    T.ciclo=(da,a)=>{const bad=[];let s=0,last=0;for(let i=ymIdx(da)+1;i<=ymIdx(a);i++){const k=idxYm(i),m=T.M(k);s+=m.q;if(m.acc<-.004||m.acc>m.amount+.004)bad.push(k+':acc '+m.acc);if(Math.abs(m.acc-last-m.q)>.011&&m.cover===0)bad.push(`${k}: q ${m.q}, da parte ${last}→${m.acc}`);last=m.acc}return{s:Math.round(s),bad}};
  });
  const E=(f,x)=>p.evaluate(f,x);

  // 1) durate e rinnovi diversi, spesa segnata nei movimenti (collegata o solo nella stessa categoria)
  eq('durata × rinnovo: somma delle quote = importo, accantonato regolare, finestra = Piani, rinnovo coperto',await E(async()=>{const bad=[];
    for(const n of[1,2,3,6,7,11,13,18,24,120])for(const per of[0,1,2,6,12])for(const link of[0,1]){const due=idxYm(ymIdx('2026-11')+n),tag=`${n} mesi, rinnovo ${per||'proposto'}${link?', collegata':''}`;
      if(due<'2026-12')continue;T.seed([['s1','2026-11-10',600,'Polizza','Polizza']]);const f={annName:'Polizza',annAmt:'600',annDate:'2026-11-10',annDue:due,annCat:'Polizza'};
      if(per){f.annPer=''+per;const q=[...Array(1)];if(![3,4,6,12,24,36,n].includes(per))continue}
      const d=await T.dlg(f,null,link?{name:'Polizza',amount:600,day:'2026-11-10',due,cat:'Polizza',lastId:'s1',saved:''}:undefined);
      if(d.q!==T.piani())bad.push(`${tag}: finestra ${d.q} Piani ${T.piani()}`);
      const c=T.ciclo('2026-11',due);if(c.s!==600||c.bad.length)bad.push(`${tag}: somma ${c.s} ${c.bad.slice(0,2)}`);
      // pagata alla scadenza: coperta tutta, poi il ciclo nuovo
      T.pay('s2',due+'-05',600);const cv=T.M(due).cover;if(cv!==600)bad.push(`${tag}: coperti ${cv}`);
      const pr=annPer(T.a()),c2=T.ciclo(due,idxYm(ymIdx(due)+pr));if(pr>2&&(c2.s!==600||c2.bad.length))bad.push(`${tag}: 2° ciclo ${c2.s} ${c2.bad.slice(0,2)}`)}
    return bad}),[]);
  // 2) un'altra spesa grande nella categoria a metà del periodo non fa scattare un rinnovo che non esiste ancora
  eq('polizza di 12 mesi che poi si rinnova ogni 6: a maggio non c’è nessuna scadenza',await E(async()=>{T.seed([['s1','2026-11-10',600,'Polizza','Polizza']]);await T.dlg({annName:'Polizza',annAmt:'600',annDate:'2026-11-10',annDue:'2027-11',annPer:'6'});T.pay('x','2027-05-08',400);return T.ciclo('2026-11','2027-11')}),{s:600,bad:[]});
  // 3) rinnovo pagato un mese prima o un mese dopo: i mesi sono scadenza meno data della spesa
  for(const[n,day,q]of[['in anticipo (ottobre): 13 mesi','2027-10-20',46.15],['in ritardo (dicembre): 11 mesi','2027-12-03',54.55],['puntuale: 12 mesi','2027-11-10',50]]){
    await at('2026-12-20');await E(async()=>{T.seed([['s1','2026-11-10',600,'Polizza','Polizza']]);await T.dlg({annName:'Polizza',annAmt:'600',annDate:'2026-11-10'})});
    const x=await E(day=>{T.pay('s2',day,600);return T.ciclo(day.slice(0,7),'2028-11')},day);eq('rinnovo '+n+': somma',x,{s:600,bad:[]});
    for(const t of[day,'2028-01-15']){await at(t);eq(`rinnovo ${n}, riaperta il ${t}: finestra = Piani prima e dopo`,await E(async()=>{render();const a=T.piani(),d=await T.dlg({},T.id());return[a,d.q,T.piani()]}),[q,q,q])}}
  // 4) «già messo da parte» scritto tempo fa: riaprire e salvare non cambia e la finestra dice la stessa quota
  await at('2026-12-20');await E(async()=>{T.seed();await T.dlg({annName:'Bollo',annAmt:'600',annDate:'2026-07-10',annSaved:'100'})});
  eq('100 già da parte a dicembre: 500 ÷ 8',await E(()=>T.piani()),62.5);await at('2027-03-10');
  eq('riaperta a marzo: stessa quota nella finestra e in Piani',await E(async()=>{render();const a=T.piani(),d=await T.dlg({},T.id());return[a,d.q,T.piani(),T.M('2027-03').acc]}),[62.5,62.5,62.5,350]);
  // 5) solo il rinnovo cambiato, con una scadenza passata senza pagamento
  await at('2026-12-20');await E(async()=>{T.seed();await T.dlg({annName:'Bollo',annAmt:'600',annDate:'2026-01-10',annDue:'2027-01'})});await at('2027-04-10');
  eq('cambiato solo il rinnovo dopo una scadenza saltata: la scadenza resta quella della finestra',await E(async()=>{render();const d=await T.dlg({annPer:'24'},T.id()),I=annualInfo(T.a());return[I.due,I.q,d.q]}),['2028-01',50,50]);
  // 6) data della spesa collegata corretta nei movimenti: il conto la segue (e «Annulla» la riporta indietro)
  await at('2026-12-20');
  eq('spesa collegata spostata a settembre: 14 mesi',await E(async()=>{T.seed([['s1','2026-11-10',600,'Polizza','Polizza']]);await T.dlg({},null,{name:'Polizza',amount:600,day:'2026-11-10',due:'2027-11',cat:'Polizza',lastId:'s1',saved:''});
    openEdit('s1');$('eDate').value='2026-09-10';saveExpense();const a=T.piani();[...document.querySelectorAll('.toast button,#toast button')].find(x=>x.textContent==='Annulla').click();return[a,T.piani()]}),[42.86,50]);
  // 7) pagata questo mese, poi cambio della scadenza: il pagamento resta coperto
  await at('2026-12-20');await E(async()=>{T.seed();await T.dlg({annName:'Polizza',annAmt:'600',annDate:'2026-11-10'})});await at('2027-11-20');
  eq('scadenza nuova diversa dopo il pagamento: resta coperto',await E(async()=>{T.pay('s2','2027-11-10',600);const a=T.M('2027-11').cover;const d=await T.dlg({annDue:'2028-05'},T.id());const m=T.M('2027-11');return[a,m.cover,m.q,d.q,T.piani(),T.ciclo('2027-11','2028-05').s]}),[600,600,50,100,100,600]);
  // 8) altri casi
  await at('2026-12-20');
  eq('spesa di 7 mesi segnata oggi e non collegata: non è una spesa di tutti i giorni',await E(async()=>{T.seed([['s1','2026-12-20',600,'Polizza','Polizza']]);await T.dlg({annName:'Polizza',annAmt:'600',annDate:'2026-12-20',annDue:'2027-07'});return annIds().has('s1')}),true);
  await at('2027-01-20');eq('rinnovo di un mese già pagato: il prossimo è nei Prossimi 30 giorni',await E(()=>{T.seed([['s1','2026-12-20',60,'Polizza','Polizza'],['s2','2027-01-10',60,'Polizza','Polizza']],[{id:'a',name:'Polizza',amount:60,cat:'Polizza',month:1,start:'2027-01',paid:'2026-12-20',len:1,per:1,from:'2027-01'}]);return next30().items.filter(x=>x.kind==='annual').map(x=>x.date)}),['2027-02-01']);
  eq('la 61ª non si aggiunge (prima, alla riapertura, sparivano tutte)',await E(async()=>{T.seed([],Array.from({length:60},(_,i)=>({id:'a'+i,name:'N'+i,amount:60,cat:'Auto',month:1,from:'2026-01'})));const w=openAnnual(null),o=$('pickDlg').open;if(o){$('pickDlg').close();return'aperta'}await w;return[state.prefs.annual.length,PREF_OK.annual(state.prefs.annual)]}),[60,true]);
  eq('nessun errore in pagina',errs,[]);
  await b.close();console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
