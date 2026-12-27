// Ottimizzazioni di velocità (esperto B3): ogni versione veloce deve dare ESATTAMENTE il risultato di quella di prima.
// Dati inventati (gen.js, ~11.000 spese) più casi strani costruiti apposta. Esce con codice 1 se qualcosa è diverso.
const {chromium,openApp}=require('./lib'),{gen}=require('./gen');
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
  const p=await openApp(b);
  await p.evaluate(async d=>{state=normalize(d);idxValid=false;show('dash');render()},gen());

  // 1. stable (sincronizzazione): stesso testo della versione di riferimento stableRef
  const r1=await p.evaluate(()=>{
    const out=[];const cmp=(n,v)=>{let a,b,ea=null,eb=null;try{a=stableRef(v)}catch(e){ea=e.constructor.name}try{b=stable(v)}catch(e){eb=e.constructor.name}
      if(a!==b||ea!==eb)out.push(n+': '+String(a).slice(0,80)+' | '+String(b).slice(0,80)+' | '+ea+' | '+eb)};
    cmp('archivio intero',shared(state));cmp('stato completo',state);
    const merged=mergeStates(structuredClone(state),structuredClone(state));cmp('dopo unione',shared(merged));
    // casi strani: chiavi numeriche, «__proto__», toJSON, valori non JSON, buchi negli array, unicode, oggetti non semplici
    const pr={};Object.defineProperty(pr,'__proto__',{value:1,enumerable:true,configurable:true,writable:true});
    const circ={a:1};circ.self=circ;
    const odd=[{b:1,a:2,'10':3,'9':4,'-1':5,'01':6,'4294967294':7,'4294967295':8,'1.5':9,'':10,'é':11,'Z':12,'a b':13},
      {d:new Date(0),x:[1,,3,undefined,()=>1,Symbol('s'),NaN,-0,Infinity]},{f:()=>1,u:undefined,s:Symbol('x'),n:null},
      pr,{nested:{z:{y:{x:[{b:1,a:{d:1,c:2}}]}}}},Object.assign(Object.create(null),{b:1,a:2}),new Map([[1,2]]),new Number(5),new String('ab'),
      {toJSON(){return{z:1,a:2}}},{t:{toJSON:'non funzione',b:1}},[[[]],{}],'testo',42,null,undefined,true,
      {big:1n},circ,{a:'\u2028\ud800"\\'},Object.freeze({q:1,p:2}),new (class K{constructor(){this.b=1;this.a=2}})()];
    odd.forEach((v,i)=>cmp('caso '+i,v));
    // 300 oggetti casuali
    let s=7;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};
    const keys=['id','date','amount','a','b','0','7','12','__x','Ä','é','z',' ','-3','2.0'];
    const mk=d=>{const r=rnd();if(d>3||r<.3)return[1.5,'x',null,true,undefined,-0,1e21,'€'][Math.floor(rnd()*8)];
      if(r<.5){const a=[];for(let i=Math.floor(rnd()*4);i--;)a.push(mk(d+1));return a}
      const o={};for(let i=Math.floor(rnd()*6);i--;)o[keys[Math.floor(rnd()*keys.length)]]=mk(d+1);return o};
    for(let i=0;i<300;i++)cmp('casuale '+i,mk(0));
    return out});
  ok('stable = stableRef (archivio, unione, 30 casi strani, 300 casuali)',!r1.length,r1.slice(0,3).join(' || '));

  // 2. nomi normalizzati in memoria (yearlySpends, priceUps): uguali al calcolo diretto per ogni nota
  const r2=await p.evaluate(()=>{const bad=[];const notes=[...state.expenses,{note:''},{note:'RC auto 2025'},{note:'  Bollo  2026 auto '},{note:'Café 1999 – 2031'},{note:undefined},{note:0},{note:'ÀÉÎ'}];
    for(const e of notes){const a=nrm(e.note||'').replace(/\b(19|20)\d{2}\b/g,'').replace(/\s+/g,' ').trim();if(yrNrm(e)!==a)bad.push('yr:'+e.note);
      const c=nrm(e.note),d=e.note?oddNrm(e):nrm(e.note);if(c!==d)bad.push('pu:'+e.note)}
    return bad});
  ok('nomi senza anno e nomi dei rincari = calcolo diretto ('+'tutte le note)',!r2.length,r2.slice(0,5).join(', '));

  // 3. «Ultimi movimenti» della Home: la versione con soglia dà lo stesso elenco del vecchio giro completo
  const r3=await p.evaluate(()=>{
    // versione di prima (2026.12.65), copiata qui come riferimento
    const oldTop=(N,today)=>{const top=[];
      const add=(e,inc)=>{if(top.length<N||(e.date>top[top.length-1].e.date)||(e.date===top[top.length-1].e.date&&(e.u||0)>(top[top.length-1].e.u||0))){
        top.push({e,inc});top.sort((a,b)=>b.e.date.localeCompare(a.e.date)||(b.e.u||0)-(a.e.u||0));if(top.length>N)top.pop()}};
      for(const e of state.expenses)if(e.date<=today)add(e,false);for(const e of state.incomes)if(e.date<=today)add(e,true);return top};
    const html=()=>{hrMemo=null;renderHomeRecent();return $('hrList').innerHTML};
    const expect=N=>{const top=oldTop(N,todayStr()),DF=DF_HR;return top.length?top.map(({e,inc})=>{const d=DF.format(new Date(e.date+'T12:00:00'));
      return inc?itemHtml(e,e.note||'Entrata','Entrata · '+d,true):itemHtml(e,e.note||e.category,(e.note?e.category+' · ':'')+d)}).join(''):'<div class="empty">I movimenti che aggiungi appariranno qui.</div>'};
    const bad=[];const save0=structuredClone({e:state.expenses,i:state.incomes}),ho=local.homeOpt;
    const check=n=>{for(const N of[1,3,5,8,12]){local.homeOpt={...(ho||{}),recent:N};const t=document.createElement('div');t.innerHTML=expect(N);if(html()!==t.innerHTML)bad.push(n+' N='+N)}};
    check('archivio inventato');
    let s=3;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};
    for(let t=0;t<40;t++){const n=Math.floor(rnd()*30);const mk=k=>({id:'q'+t+'_'+k,date:`2026-12-${String(1+Math.floor(rnd()*28)).padStart(2,'0')}`,amount:1+k,category:'Varie',note:rnd()<.5?'n'+k:'',
        ...(rnd()<.7?{u:Math.floor(rnd()*4)}:{})});
      state.expenses=Array.from({length:n},(_,k)=>mk(k));state.incomes=Array.from({length:Math.floor(rnd()*5)},(_,k)=>mk(100+k));idxValid=false;buildIndex();check('casuale '+t)}
    state.expenses=save0.e;state.incomes=save0.i;local.homeOpt=ho;idxValid=false;buildIndex();hrMemo=null;
    return bad});
  ok('ultimi movimenti = versione di prima (archivio + 40 elenchi casuali con date e orari uguali, 5 lunghezze)',!r3.length,r3.slice(0,5).join(', '));

  // 4. Analisi › Anno: «Dal 1° gennaio a oggi» con un solo giro = due filtri di prima
  const r4=await p.evaluate(()=>{year=new Date().getFullYear();show('anno');const txt=$('cmpSummary').textContent;
    const py=year-1,end=todayStr().slice(5),inP=yy=>e=>e.date>=`${yy}-01-01`&&e.date<=`${yy}-${end}`;
    const a=sum(state.expenses.filter(inP(year))),b=sum(state.expenses.filter(inP(py)));show('dash');
    return{ok:txt.includes(`Dal 1° gennaio a oggi: ${euro(a)} contro ${euro(b)}`),txt}});
  ok('confronto anno su anno = due filtri di prima',r4.ok,r4.txt.slice(-90));

  // 5. preparazione della ricerca: non si ripete senza modifiche, riparte dopo una modifica, risultati uguali
  const r5=await p.evaluate(async()=>{
    // l'orologio finto dei test lascia timeRemaining() a zero: qui i momenti liberi si simulano (50 ms ciascuno)
    window.requestIdleCallback=f=>setTimeout(()=>f({timeRemaining:()=>50,didTimeout:false}),5);
    // R7: un riscaldamento partito PRIMA di questa sostituzione usa ancora i momenti liberi veri, che con l'orologio finto
    // possono non arrivare mai: il test restava fermo (a volte, sulla macchina carica) fino al limite di 600 s. Si ferma e riparte.
    if(warmT){state.expenses=state.expenses.slice();warmT=0}
    const idle=()=>new Promise(r=>{const w=()=>warmT?setTimeout(w,50):r();w()});
    show('mov');await idle();const a=warmSearch.done&&askNotes!=null;
    show('dash');show('mov');const skipped=warmT===0;
    state.expenses[5].note='cambiata b3';state.expenses[5].u=now();idxValid=false;render();const restarted=warmT===1||askNotes===null;await idle();
    const fresh=state.expenses.map(e=>nrmNote(e)).join(' | ');const same=askNotes===fresh;
    $('search').value='cambiata b3';renderMoves();const found=movIds.includes(state.expenses[5].id);$('search').value='';renderMoves();show('dash');
    return{a,skipped,restarted,same,found}});
  ok('ricerca: memoria pronta, nessun ripasso inutile, ripasso dopo una modifica, testo uguale al calcolo da zero',Object.values(r5).every(Boolean),JSON.stringify(r5));

  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
  console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');await b.close();process.exit(fail?1:0)})();
