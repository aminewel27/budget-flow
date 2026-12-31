// 2026.12.81 · esperto K: controllo a proprietà delle spese annuali (durate, rinnovo scelto a mano, spesa nuova, riapri e salva; dalla 82 = recupero). Solo dati INVENTATI.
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
    T.piani=()=>annualInfo(T.a()).q;
    T.M=k=>annMonth(+k.slice(0,4),+k.slice(5));
    // somma delle quote dal mese dopo «da» fino a «a», con i limiti dell'accantonato
    T.ciclo=(da,a)=>{const bad=[];let s=0,last=0;for(let i=ymIdx(da)+1;i<=ymIdx(a);i++){const k=idxYm(i),m=T.M(k);s+=m.q;if(m.acc<-.004||m.acc>m.amount+.004)bad.push(k+':acc '+m.acc);if(Math.abs(m.acc-last-m.q)>.011)bad.push(`${k}: q ${m.q}, recuperati ${last}→${m.acc}`);last=m.acc}return{s:Math.round(s),bad}};
  });
  const E=(f,x)=>p.evaluate(f,x);

  // 1) durate e rinnovi diversi, spesa segnata nei movimenti (collegata o solo nella stessa categoria)
  eq('durata × rinnovo: somma delle quote = importo, recuperato regolare, finestra = Piani, poi finisce (o ricomincia solo se scelto)',await E(async()=>{const bad=[];
    for(const n of[1,2,3,6,7,11,13,18,24,120])for(const rin of[0,3,6,12])for(const link of[0,1]){const due=idxYm(ymIdx('2026-11')+n),tag=`${n} mesi, rinnovo ${rin||'no'}${link?', collegata':''}`;
      T.seed([['s1','2026-11-10',600,'Polizza','Polizza']]);const f={annName:'Polizza',annAmt:'600',annDate:'2026-11-10',annDue:due,annCat:'Polizza',...(rin?{annRin:''+rin}:{})};
      const d=await T.dlg(f,null,link?{name:'Polizza',amount:600,day:'2026-11-10',due,cat:'Polizza',lastId:'s1',saved:''}:undefined);
      if(d.q!==T.piani())bad.push(`${tag}: finestra ${d.q} Piani ${T.piani()}`);
      const c=T.ciclo('2026-11',due);if(c.s!==600||c.bad.length)bad.push(`${tag}: somma ${c.s} ${c.bad.slice(0,2)}`);if(T.M(due).acc!==600)bad.push(`${tag}: alla scadenza ${T.M(due).acc}`);
      // spesa nuova alla scadenza: nessun effetto sul conto vecchio
      T.pay('s2',due+'-05',600);if(T.M(due).acc!==600)bad.push(`${tag}: la spesa nuova cambia il conto`);
      const c2=rin?T.ciclo(due,idxYm(ymIdx(due)+rin)):T.ciclo(due,idxYm(ymIdx(due)+24));if(c2.s!==(rin?600:0)||rin&&c2.bad.filter(x=>!x.startsWith(idxYm(ymIdx(due)+1))).length)bad.push(`${tag}: dopo ${c2.s} ${c2.bad.slice(0,2)}`)}
    return bad}),[]);
  // 2) un'altra spesa grande nella categoria a metà del periodo non cambia il conto
  eq('altra spesa grande a maggio: il conto non cambia',await E(async()=>{T.seed([['s1','2026-11-10',600,'Polizza','Polizza']]);await T.dlg({annName:'Polizza',annAmt:'600',annDate:'2026-11-10',annDue:'2027-11',annRin:'6'});T.pay('x','2027-05-08',400);return T.ciclo('2026-11','2027-11')}),{s:600,bad:[]});
  // 3) spesa nuova un mese prima o un mese dopo la fine: i mesi sono scadenza meno data della spesa, le due voci si sommano solo nei mesi in comune
  for(const[n,day,q,dic]of[['in anticipo (ottobre): 13 mesi','2027-10-20',46.15,46.15],['in ritardo (dicembre): 11 mesi','2027-12-03',54.55,0],['puntuale: 12 mesi','2027-11-10',50,50]]){
    await at('2026-12-20');await E(async()=>{T.seed([['s1','2026-11-10',600,'Polizza','Polizza']]);await T.dlg({annName:'Polizza',annAmt:'600',annDate:'2026-11-10'})});await at(day);
    const x=await E(async day=>{T.pay('s2',day,600);await T.dlg({annDue:'2028-11'},null,{name:'Polizza',amount:600,day,due:'2028-11',cat:'Polizza',lastId:'s2',saved:''});const L=state.prefs.annual,I=annualInfo(L[1]);return[L.length,I.q,T.M('2027-11').q,T.M('2027-12').q,T.M('2028-11').acc,T.M('2028-12').q]},day);
    eq('spesa nuova '+n,x,[2,q,n.startsWith('in ant')?96.15:50,dic,600,0]);
    for(const t of[day,'2028-01-15']){await at(t);eq(`spesa nuova ${n}, riaperta il ${t}: finestra = Piani prima e dopo`,await E(async()=>{render();const a=annualInfo(state.prefs.annual[1]).q,d=await T.dlg({},state.prefs.annual[1].id);return[a,d.q,annualInfo(state.prefs.annual[1]).q]}),[q,q,q])}}
  // 4) «già recuperato» scritto tempo fa: riaprire e salvare non cambia e la finestra dice la stessa quota
  await at('2026-12-20');await E(async()=>{T.seed();await T.dlg({annName:'Bollo',annAmt:'600',annDate:'2026-07-10',annSaved:'100'})});
  eq('100 già da parte a dicembre: 500 ÷ 8',await E(()=>T.piani()),62.5);await at('2027-03-10');
  eq('riaperta a marzo: stessa quota nella finestra e in Piani',await E(async()=>{render();const a=T.piani(),d=await T.dlg({},T.id());return[a,d.q,T.piani(),T.M('2027-03').acc]}),[62.5,62.5,62.5,350]);
  // 5) rinnovo scelto dopo la fine: le cifre del periodo di adesso, uguali nella finestra e in Piani
  await at('2026-12-20');await E(async()=>{T.seed();await T.dlg({annName:'Bollo',annAmt:'600',annDate:'2026-01-10',annDue:'2027-01'})});await at('2027-04-10');
  eq('rinnovo ogni 24 mesi scelto dopo la fine: 25 € al mese fino a gennaio 2029',await E(async()=>{render();await T.dlg({annRin:'24'},T.id());const d=await T.dlg({},T.id()),I=annualInfo(T.a());return[I.due,I.q,/da febbraio 2027 a gennaio 2029: 25,00 € al mese\. Con questo mese ne hai recuperati 75,00 €/.test(d.t),I.acc]}),['2029-01',25,true,75]);
  // 6) data della spesa collegata corretta nei movimenti: il conto la segue (e «Annulla» la riporta indietro)
  await at('2026-12-20');
  eq('spesa collegata spostata a settembre: 14 mesi',await E(async()=>{T.seed([['s1','2026-11-10',600,'Polizza','Polizza']]);await T.dlg({},null,{name:'Polizza',amount:600,day:'2026-11-10',due:'2027-11',cat:'Polizza',lastId:'s1',saved:''});
    openEdit('s1');$('eDate').value='2026-09-10';saveExpense();const a=T.piani();[...document.querySelectorAll('.toast button,#toast button')].find(x=>x.textContent==='Annulla').click();return[a,T.piani()]}),[42.86,50]);
  // 7) scadenza cambiata a metà strada: si ridivide dalla data della spesa, somma sempre uguale all'importo
  await at('2026-12-20');await E(async()=>{T.seed();await T.dlg({annName:'Polizza',annAmt:'600',annDate:'2026-11-10'})});await at('2027-03-20');
  eq('scadenza da novembre a maggio 2027: 100 € al mese',await E(async()=>{const d=await T.dlg({annDue:'2027-05'},T.id());return[d.q,T.piani(),T.ciclo('2026-11','2027-05').s,T.M('2027-06').q]}),[100,100,600,0]);
  // 8) altri casi
  await at('2026-12-20');
  eq('spesa di 7 mesi segnata oggi e non collegata: non è una spesa di tutti i giorni',await E(async()=>{T.seed([['s1','2026-12-20',600,'Polizza','Polizza']]);await T.dlg({annName:'Polizza',annAmt:'600',annDate:'2026-12-20',annDue:'2027-07'});return annIds().has('s1')}),true);
  await at('2027-01-20');eq('spesa di un mese con dati della 81 (per, len): niente nei Prossimi 30 giorni',await E(()=>{T.seed([['s1','2026-12-20',60,'Polizza','Polizza'],['s2','2027-01-10',60,'Polizza','Polizza']],[{id:'a',name:'Polizza',amount:60,cat:'Polizza',month:1,start:'2027-01',paid:'2026-12-20',len:1,per:1,from:'2027-01'}]);return[next30().items.length,T.M('2027-01').q,T.M('2027-02').q]}),[0,60,0]);
  eq('la 61ª non si aggiunge (prima, alla riapertura, sparivano tutte)',await E(async()=>{T.seed([],Array.from({length:60},(_,i)=>({id:'a'+i,name:'N'+i,amount:60,cat:'Auto',month:1,from:'2026-01'})));const w=openAnnual(null),o=$('pickDlg').open;if(o){$('pickDlg').close();return'aperta'}await w;return[state.prefs.annual.length,PREF_OK.annual(state.prefs.annual)]}),[60,true]);
  eq('nessun errore in pagina',errs,[]);
  await b.close();console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(2)});
