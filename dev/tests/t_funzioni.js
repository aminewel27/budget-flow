// Funzioni principali (solo dati inventati): mutuo, frasi veloci, domande, backup, sincronizzazione, ricorrenti, riepilogo.
// Uso: node t_funzioni.js   (APP=percorso/index.html per provare un'altra copia)
const {chromium,openApp}=require('./lib');
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
for(const dev of ['Pixel 7','Desktop Chrome']){
  const p=await openApp(b,null,dev);
  const r=await p.evaluate(()=>{const o={};
    // mutuo alla francese: 120.000 € · TAN 3,1% · 300 rate · spese 1,50 €
    const L={P:120000,tan:3.1,n:300,fee:1.5,start:'2026-01-15',ev:[]},pl=loanPlan(L),i=3.1/1200,R=120000*i/(1-Math.pow(1+i,-300));
    o.loanN=pl.rows.length;o.loanEnd=pl.rows.at(-1).res;o.loanInt1=pl.rows[0].int;o.loanR=pl.R;o.loanRf=Math.round(R*100)/100;o.loanTot1=pl.rows[0].tot;
    const pe=loanPlan({...L,ev:[{t:'extra',k:12,amount:10000}]});o.extraEnd=pe.rows.length;o.extraR=pe.rows[12].rata;o.extraRes0=pe.rows.at(-1).res;
    // frasi veloci
    o.q=[parseQuick('12 euro bar'),parseQuick('dodici euro e cinquanta al bar'),parseQuick('stipendio 1800'),parseQuick('pizza 4 persone 60')].map(x=>x&&[x.amount,x.kind]);
    o.ask=!!parseAsk("quanto ho speso al bar quest'anno");
    // backup: replaceAll con una copia dello stato non cambia niente
    const n0=state.expenses.length,s0=round2(sum(state.expenses)),c0=[...state.cats].join('|');
    replaceAll(JSON.parse(JSON.stringify(state)));idxValid=false;o.bk=[state.expenses.length===n0,round2(sum(state.expenses))===s0,state.cats.join('|')===c0];
    // sincronizzazione: una spesa nuova da un lato arriva, una cancellata (lapide) non torna
    const A=structuredClone(state),B=structuredClone(state);
    B.expenses.push({id:'syncX',date:'2026-12-10',amount:7,category:'Altro',note:'da B',u:now()});
    const del=A.expenses[0].id;A.expenses=A.expenses.slice(1);A.tomb[del]=now()+1;
    const M=mergeStates(A,B);o.sync=[M.expenses.some(e=>e.id==='syncX'),!M.expenses.some(e=>e.id===del)];
    // ricorrenti: una regola genera la spesa del mese
    state.recurring.push({id:'rT',amount:30,day:5,category:'Altro',note:'Palestra',start:'2026-10',end:'',u:now()});applyRecurring();
    o.rec=state.expenses.filter(e=>e.id.startsWith('r_rT_')).map(e=>e.date).sort();
    // riepilogo del mese e oggi puoi spendere
    const ms=monthSummary(2026,12);o.ms=[typeof ms.spent,ms.cats&&typeof ms.cats];
    state.salary[ym(2026,12)]=1800;idxValid=false;const da=dailyAllowance();o.da=da&&typeof da;
    return o});
  ok(dev+' mutuo: 300 rate, chiude a zero',r.loanN===300&&r.loanEnd===0,JSON.stringify([r.loanN,r.loanEnd]));
  ok(dev+' mutuo: interessi 1ª rata = 120.000×3,1%÷12 = 310,00',r.loanInt1===310);
  ok(dev+' mutuo: rata = formula R=C·i/(1−(1+i)^−n)',Math.abs(r.loanR-r.loanRf)<=0.01,r.loanR+' vs '+r.loanRf);
  ok(dev+' mutuo: rata totale = rata + spese',Math.abs(r.loanTot1-(r.loanR+1.5))<0.005);
  ok(dev+' mutuo: versamento → rata più bassa, stessa fine, chiude a zero',r.extraEnd===300&&r.extraR<r.loanR&&r.extraRes0===0,JSON.stringify([r.extraEnd,r.extraR]));
  ok(dev+' frasi veloci',JSON.stringify(r.q)===JSON.stringify([[12,'exp'],[12.5,'exp'],[1800,'inc'],[60,'exp']]),JSON.stringify(r.q));
  ok(dev+' domanda riconosciuta',r.ask);
  ok(dev+' backup ripristinato identico',r.bk.every(Boolean),JSON.stringify(r.bk));
  ok(dev+' sincronizzazione: unione e lapidi',r.sync.every(Boolean),JSON.stringify(r.sync));
  ok(dev+' ricorrente genera le spese da ottobre',r.rec.includes('2026-10-05')&&r.rec.includes('2026-12-05'),JSON.stringify(r.rec));
  ok(dev+' riepilogo del mese',r.ms[0]==='number'&&r.ms[1]==='object');
  ok(dev+' oggi puoi spendere con lo stipendio',r.da==='object'||r.da==='number',String(r.da));
  ok(dev+' nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
  await p.context().close();
}
console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');await b.close();process.exit(fail?1:0)})();
