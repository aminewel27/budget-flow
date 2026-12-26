// B2 · scheda Analisi: si vedono solo i gruppi e le categorie con una spesa nel periodo mostrato (mese, anno, 12 mesi).
// Solo dati INVENTATI (archivio di dev/guide/demo.js + casi costruiti apposta; oggi = domenica 20 dicembre 2026).
// Casi: gruppo/categoria con budget e 0 € nel mese, categoria spesa solo l'anno scorso, rimborso che porta una voce a 0 o in negativo,
// gruppo con spese solo in alcune sottocategorie, mese vuoto (passato e futuro), app vuota, budget a 0 € ma a rischio per le spese in programma.
// Controlla anche che i totali (budget «x su y», Speso, confronti) restino quelli di prima e che Piani mostri ancora tutti i budget.
// Uso: node dev/tests/t_b2_analisi.js
const {chromium,openApp}=require('./lib'),{demo}=require('../guide/demo');
(async()=>{const b=await chromium.launch();let fail=0;const nb=s=>String(s).replace(/\s+/g,' ').trim(),ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
 try{
  const p=await openApp(b);
  const num=`const num=t=>{const s=String(t).replace(/[^\\d,.\\-−]/g,'').replace(/\\./g,'').replace(',','.').replace('−','-');return parseFloat(s)};const T=e=>e?e.textContent.replace(/\\s+/g,' ').trim():'';`;
  // ---------- archivio d'esempio con i casi costruiti ----------
  await p.evaluate(d=>{
    local.subLimSeen=1;state=normalize(d);
    const del=f=>{state.expenses=state.expenses.filter(e=>!f(e))};
    // 1) Animali (budget 50 €, categoria fuori dai gruppi): nessuna spesa a dicembre 2026
    del(e=>e.category==='Animali'&&e.date.startsWith('2026-12'));
    // 2) Viaggi: spese solo nel 2025 (e prima), niente nel 2026
    del(e=>e.category==='Viaggi'&&e.date.startsWith('2026'));
    state.expenses.push({id:'b2v',date:'2025-03-10',amount:120,category:'Viaggi',note:'treno vacanza',u:1});
    // 3) Salute con budget 100 €: a dicembre solo un rimborso più grande della spesa (netto −20 €)
    const gs=state.groups.find(g=>g.id==='g_salute');gs.budget=100;
    const sal=new Set(groupCats('g_salute'));del(e=>sal.has(e.category)&&e.date.startsWith('2026-12'));
    state.expenses.push({id:'b2d1',date:'2026-12-03',amount:30,category:'Dentista',note:'visita',u:1},{id:'b2d2',date:'2026-12-09',amount:-50,category:'Dentista',note:'rimborso assicurazione',u:1});
    // 4) Casa (gruppo Altre spese): +40 e −40 a dicembre → 0 €
    del(e=>e.category==='Casa'&&e.date.startsWith('2026-12'));
    state.expenses.push({id:'b2c1',date:'2026-12-04',amount:40,category:'Casa',note:'lampada',u:1},{id:'b2c2',date:'2026-12-11',amount:-40,category:'Casa',note:'lampada resa',u:1});
    applyRecurring();idxValid=false;y=2026;m=12;year=2026;save();show('dom');render();
  },demo());
  await p.waitForTimeout(150);
  // ---------- Domande · 1) Sto rispettando i budget? ----------
  let r=await p.evaluate(new Function(num+`
    const items=budItems(),st=items.map(x=>({nm:x.nm,v:x.v,b:x.b,k:budState(x,true).k}));
    const rows=[...$('dqBudList').querySelectorAll('.bsRow')].map(x=>({nm:T(x.querySelector('.bsNm')),v:num(x.querySelector('.bsHd .num b').textContent),st:T(x.querySelector('.e2St'))}));
    const okN=st.filter(z=>z.k!=='over'&&z.k!=='risk').length;
    return{st,rows,kpi:T($('dqKpis').children[0]),hid:T($('dqBudList').querySelector('.dqHid')),txt:T($('dqBudList')),okN,
      plan:!!$('dqBudList').querySelector('[data-e2-plan="bud"]')}`));
  {const want=r.st.filter(z=>z.v>.005||z.k==='over'||z.k==='risk').map(z=>z.nm),hidN=r.st.length-want.length;
   ok('Domande 1: si vedono solo i budget con spese nel mese (o a rischio)',r.rows.length===want.length&&r.rows.every((x,i)=>x.nm.endsWith(want[i])),r.rows.map(x=>x.nm+' '+x.v).join(' | '));
   ok('Domande 1: Animali (0 €) e Salute (rimborso, −20 €) non compaiono',!r.rows.some(x=>/Animali|Salute/.test(x.nm))&&!/Animali|Salute/.test(r.txt),r.txt.slice(0,200));
   ok('Domande 1: casella «x su y» uguale a prima (conta tutti i budget)',r.kpi.includes(`${r.okN} su ${r.st.length}`),r.kpi);
   ok('Domande 1: una riga spiega i budget non mostrati e il conto',hidN>=2&&r.hid.startsWith(hidN+' budget senza spese a dicembre')&&r.hid.includes(`«${r.okN} su ${r.st.length}»`)&&/Piani/.test(r.hid),r.hid);
   ok('Domande 1: nessuna riga «0,00 € di …» e il pulsante per Piani resta',!/(^|\s)0,00\s€ di/.test(r.txt)&&r.plan)}
  // ---------- Domande · dove vanno i soldi, 3) anno scorso ----------
  r=await p.evaluate(new Function(num+`
    const tot=Object.create(null);for(const e of expMonth())tot[bucketOf(e.category)]=(tot[bucketOf(e.category)]||0)+e.amount;
    const pos=Object.values(tot).filter(v=>v>0);
    return{where:[...$('dqWhere').querySelectorAll('.gsRow')].map(x=>[T(x.querySelector('.gsN')),num(x.querySelector('b').textContent)]),wtot:T($('dqWhereTot')),wexp:euro(round2(pos.reduce((a,b)=>a+b,0))),
      yoy:[...$('dqYoyRows').querySelectorAll('.e2YoyRows>div')].map(x=>T(x.children[0])),rows:yoyRows(2026).filter(r=>!(r.a>.005)).map(r=>r.k)}`));
  ok('Domande · Dove vanno i soldi: solo voci > 0 (niente Salute, niente Altre spese a 0)',r.where.length>0&&r.where.every(x=>x[1]>0)&&!r.where.some(x=>x[0]==='Salute'),r.where.map(x=>x.join(' ')).join(' | '));
  ok('Domande · Dove vanno i soldi: totale invariato',nb(r.wtot)===nb(r.wexp),r.wtot+' / '+r.wexp);
  ok('Domande 3: niente voci senza spese nel 2026 (Viaggi)',r.rows.includes('Viaggi')&&!r.yoy.some(k=>r.rows.includes(k)),r.yoy.join(','));
  // ---------- Grafici: mese, anno, 12 mesi · gruppi e dettaglio ----------
  for(const det of[0,1])for(const per of['m','y','12']){
    r=await p.evaluate(new Function('a',num+`
      if(a.det)local.gDetail=1;else delete local.gDetail;gPer=a.per;local.gFold=[];show('graf');renderGraphs();
      const P=gPeriod(),{cats,spent}=gCtx(P),bk=gKey(),tr=Object.create(null);for(const[Y,M]of P.trend)for(const e of expMonth(Y,M)){const k=bk(e.category);tr[k]=(tr[k]||0)+e.amount}
      const kp=[...$('gKpis').children].map(x=>T(x.querySelector('b')));
      return{bars:[...$('gStoryBars').querySelectorAll('.gsRow')].map(x=>[T(x.querySelector('.gsN')),num(x.querySelector('b').textContent)]),
        leg:[...$('gDonutLeg').querySelectorAll('.r')].map(x=>[T(x.querySelector('span')),num(x.querySelector('b').textContent)]),
        stack:[...$('gStackLeg').children].map(x=>T(x)),tr,cats,speso:kp[0],spent:euro(spent),
        tblHead:[...($('gStackTbl')?.querySelectorAll('thead th')||[])].map(x=>T(x)),pend:document.querySelector('#gStack+.gData')?._html||''}`),{det,per});
    const L=`Grafici ${per==='m'?'mese':per==='y'?'anno':'12 mesi'} ${det?'(dettaglio)':'(gruppi)'}`;
    ok(L+': barre «Dove vanno i soldi» solo > 0',r.bars.length>0&&r.bars.every(x=>x[1]>0)&&r.bars.length===Object.values(r.cats).filter(v=>v>.005).length,r.bars.length+' righe');
    ok(L+': legenda della ciambella solo > 0',r.leg.every(x=>x[1]>0));
    ok(L+': legenda «Categorie mese per mese» solo voci con spese nei 12 mesi',r.stack.every(k=>k==='Altre'||r.tr[k]>.005),r.stack.join(','));
    ok(L+': «Speso» invariato',nb(r.speso)===nb(r.spent),r.speso+' / '+r.spent);
    if(per==='m'&&!det)ok(L+': Salute (netto −20 €) e Altre spese senza Casa: Salute assente',!r.bars.some(x=>x[0]==='Salute')&&!r.leg.some(x=>x[0]==='Salute'));
    if(per==='m'&&det)ok(L+': sottocategorie solo quelle con spese (niente Casa a 0, Dentista in negativo, Animali)',!r.bars.some(x=>/^(Casa|Dentista|Animali|Viaggi)$/.test(x[0]))&&!r.leg.some(x=>/^(Casa|Dentista|Animali|Viaggi)$/.test(x[0])),r.bars.map(x=>x[0]).join(','));
  }
  await p.evaluate(()=>{delete local.gDetail;gPer='m'});
  // ---------- Anno: dove spendi di più o di meno ----------
  r=await p.evaluate(new Function(num+`
    year=2026;show('anno');const R=yoyRows(2026),gone=R.filter(r=>!(r.a>.005)&&r.b>.005);
    let a=0,bb=0;for(const e of state.expenses){if(e.date>='2026-01-01'&&e.date<='2026-12-20')a+=e.amount;if(e.date>='2025-01-01'&&e.date<='2025-12-20')bb+=e.amount}
    return{rows:[...$('yoyList').querySelectorAll('.yoyRow b')].map(x=>T(x)),gone:gone.map(r=>r.k),goneB:euro(round2(gone.reduce((s,r)=>s+r.b,0))),line:T($('yoyList').querySelector('.yoyGone')),
      cmp:T($('cmpSummary')),a:euro(round2(a)),b:euro(round2(bb))}`));
  ok('Anno: Viaggi (solo nel 2025) non è nell\'elenco',r.gone.includes('Viaggi')&&!r.rows.includes('Viaggi'),r.rows.join(','));
  ok('Anno: una riga conta le voci non mostrate e quanto valevano nel 2025',r.line.startsWith(r.gone.length===1?'Una voce':r.gone.length+' voci')&&r.line.includes(nb(r.goneB)),r.line);
  ok('Anno: totali del confronto invariati',r.cmp.includes(nb(`Dal 1° gennaio a oggi: ${r.a} contro ${r.b}`)),r.cmp);
  // ---------- Piani: tutti i budget restano (servono per pianificare) ----------
  r=await p.evaluate(()=>{show('budget');return{rows:$('bsList').querySelectorAll('.bsRow').length,items:budItems().length,anim:/Animali/.test($('bsList').textContent)}});
  ok('Piani: invariato, tutti i budget anche a 0 € (Animali compreso)',r.rows===r.items&&r.anim,JSON.stringify(r));
  // ---------- mese vuoto: passato (prima dei dati) e futuro ----------
  for(const[Y,M]of[[2021,6],[2027,3]]){
    r=await p.evaluate(new Function('a',num+`y=a[0];m=a[1];year=a[0];show('dom');const o={rows:$('dqBudList').querySelectorAll('.bsRow').length,empty:T($('dqBudList').querySelector('.empty')),plan:!!$('dqBudList').querySelector('[data-e2-plan="bud"]'),
      kpi:T($('dqKpis').children[0]),where:T($('dqWhere')),n:budItems().length};gPer='m';show('graf');o.bars=T($('gStoryBars'));o.leg=$('gDonutLeg').children.length;return o`),[Y,M]);
    ok(`Mese vuoto ${M}/${Y}: niente righe a 0 €, messaggio chiaro, pulsante per Piani`,r.rows===0&&/^Nessuna spesa nei budget a/.test(r.empty)&&r.empty.includes(`${r.n===8||r.n===11?'gli':'i'} ${r.n} budget sono ancora a 0 €`)&&r.plan,r.empty);
    ok(`Mese vuoto ${M}/${Y}: casella budget e «Dove vanno» con messaggio`,r.kpi.includes(`su ${r.n}`)&&/^Nessuna spesa a/.test(r.where)&&/Nessuna spesa in questo periodo/.test(r.bars)&&r.leg===0,r.kpi+' | '+r.where);
  }
  // ---------- budget a 0 € ma a rischio per una spesa già in programma: resta visibile ----------
  r=await p.evaluate(new Function(num+`
    state=normalize({});state.cats=['Luce','Bar','Supermercato'];state.budgets={Luce:50,Bar:20,Supermercato:300};
    state.expenses=[{id:'x1',date:'2026-12-05',amount:80,category:'Supermercato',note:'spesa',u:1}];
    state.recurring=[{id:'rl',day:23,amount:58,category:'Luce',note:'bolletta luce',start:'2026-01',end:'',u:1}];
    applyRecurring();idxValid=false;y=2026;m=12;show('dom');render();
    return{rows:[...$('dqBudList').querySelectorAll('.bsRow')].map(x=>T(x.querySelector('.bsNm'))+' · '+T(x.querySelector('.e2St'))),hid:T($('dqBudList').querySelector('.dqHid')),kpi:T($('dqKpis').children[0])}`));
  ok('Budget a 0 € ma «a rischio» (bolletta in arrivo oltre il budget): resta, Bar (0 €) no',r.rows.length===2&&r.rows.some(x=>/Luce · Le spese già in programma/.test(x))&&!r.rows.some(x=>/Bar ·/.test(x))&&r.hid.startsWith('Un budget senza spese a dicembre non compare qui'),r.rows.join(' | ')+' · '+r.hid);
  ok('… e la casella conta tutti e tre i budget',/su 3/.test(r.kpi),r.kpi);
  // ---------- app vuota ----------
  r=await p.evaluate(new Function(num+`state=normalize({});idxValid=false;y=2026;m=12;year=2026;show('dom');render();
    const o={dom:[...$('dom').querySelectorAll('.dq')].map(c=>T(c).length),bud:T($('dqBudHead'))};gPer='y';show('graf');o.g=T($('gStoryBars'));o.stack=T($('gStack'));
    show('anno');o.yoy=T($('yoyList'));return o`));
  ok('App vuota: ogni riquadro ha un messaggio',r.dom.every(n=>n>30)&&/Non hai ancora budget/.test(r.bud)&&/Nessuna spesa/.test(r.g)&&/Nessuna spesa/.test(r.stack)&&/Servono spese/.test(r.yoy),JSON.stringify(r).slice(0,240));
  // ---------- archivio grande: velocità ----------
  r=await p.evaluate(d=>{state=normalize(d);idxValid=false;y=2026;m=12;year=2026;show('dom');renderDom.k=null;
    const t0=performance.now();for(let i=0;i<5;i++){renderDom.k=null;renderDom()}const t1=performance.now();
    gPer='12';show('graf');const t2=performance.now();for(let i=0;i<3;i++)renderGraphs();const t3=performance.now();return{dom:(t1-t0)/5,graf:(t3-t2)/3}},demo());
  ok('Archivio grande: Domande e Grafici si disegnano come prima (tempi in ms)',r.dom<400&&r.graf<800,JSON.stringify({dom:+r.dom.toFixed(1),graf:+r.graf.toFixed(1)}));
  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
 }catch(e){console.log('FAIL eccezione',e.stack);fail++}
 await b.close();console.log(fail?`\nFALLITI: ${fail}`:'\nTUTTO OK');process.exit(fail?1:0);
})();
