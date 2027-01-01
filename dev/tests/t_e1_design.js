// Design «E» tappa 1 (Home «Oggi in primo piano», pannello +, Movimenti). Solo dati INVENTATI.
// Controlla: «Oggi puoi spendere» = logica dell'app (dailyAllowance, proiezione), fallback onesti, In arrivo / Da guardare,
// tessere «Ripeti con un tocco» (aggiungono e «Annulla» toglie), suggerimenti del +, filtri di Movimenti = versione vecchia,
// ed ELENCO DI FUNZIONI: ogni comando della Home, del + e di Movimenti della versione vecchia è ancora raggiungibile.
// Uso: node dev/tests/t_e1_design.js   (OLD=/percorso/vecchia/index.html per il confronto; senza copia vecchia quella parte è saltata)
const {chromium,openApp,devices}=require('./lib'),{gen}=require('./gen'),path=require('path'),fs=require('fs');
const OLD=process.env.OLD||path.resolve(__dirname,'../../../old/index.html');
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
  const num=t=>{const m=String(t).replace(/[^\d,.\-−]/g,'').replace(/\./g,'').replace(',','.').replace('−','-');return parseFloat(m)};
  const p=await openApp(b);
  // ---------- archivio piccolo inventato, con numeri controllabili (oggi = domenica 20 dicembre 2026) ----------
  const small=()=>p.evaluate(()=>{
    state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];
    state.cats=['Supermercato','Pizzeria','Bar','Luce','Internet','Regali','Varie'];state.salary={'2026-12':2000,'2026-11':2000};
    let i=0;const E=(d,a,c,n,u)=>state.expenses.push({id:'e'+(i++),date:d,amount:a,category:c,note:n||'',u:u||now()});
    for(let d=1;d<=19;d++)E(`2026-12-${String(d).padStart(2,'0')}`,30+d,'Supermercato','spesa');
    E('2026-12-20',12.5,'Bar','colazione');E('2026-12-26',40,'Regali','regalo');                       // oggi e una spesa in programma
    // domeniche passate con pizzeria (per il suggerimento del giorno) e caffè fisso a 1,20 (per le tessere a un tocco)
    for(const d of['2026-10-25','2026-11-01','2026-11-08','2026-11-15','2026-11-22','2026-11-29','2026-12-06','2026-12-13'])E(d,20+d.slice(-2)%7,'Pizzeria','pizza');
    for(const d of['2026-12-14','2026-12-16','2026-12-17','2026-12-18','2026-12-19'])E(d,1.2,'Bar','caffè banco');
    state.recurring.push({id:'rl',day:23,amount:58,category:'Luce',note:'bolletta luce',start:'2026-01',end:'',u:1},{id:'ri',day:27,amount:29.9,category:'Internet',note:'fibra',start:'2026-01',end:'',u:1});
    idxValid=false;local.futOpen=0;save();show('dash');render();});
  await small();await p.waitForTimeout(200);
  // 1. «Oggi puoi spendere» = dailyAllowance
  let r=await p.evaluate(()=>{const a=dailyAllowance(),T=id=>$(id).textContent.trim();
    return{a,big:T('saldoBig'),lbl:T('heroLabel'),sub:T('heroSub'),cap:T('hBarCap'),tc:T('tcVal'),tcHidden:$('todayCard').hidden,today:$('saldoBig').closest('.hero').classList.contains('heroToday'),
      exp:euro(a.left),spent:euro(a.spentToday),base:euro(a.base),fc:T('forecast'),inc:gInc(2026,12),marks:$('hMarks').querySelectorAll('.hMark').length,
      tiles:[T('htInc'),T('htExp'),T('htUp')],tTitles:[$('htInc').title,$('htExp').title,$('htUp').title],tot:totalMonth(),rec:recLeft(),
      planned:state.expenses.filter(e=>e.date>todayStr()&&e.date.startsWith('2026-12')).reduce((s,e)=>s+e.amount,0),info:!$('heroInfo').hidden,bar:!$('hBar').hidden}});
  ok('Oggi: il riquadro principale mostra la cifra di oggi',r.today&&r.bar&&r.info,r.lbl);
  ok('Oggi: cifra = dailyAllowance().left',r.big===r.exp,`${r.big} / ${r.exp}`);
  ok('Oggi: stessa cifra del riquadro «Oggi puoi spendere» (che resta calcolato, nascosto)',r.big===r.tc&&r.tcHidden,`${r.tc} nascosto ${r.tcHidden}`);
  ok('Oggi: etichetta corretta',r.lbl==='Oggi puoi spendere ancora',r.lbl);
  ok('Oggi: frase con lo speso di oggi',r.sub.includes('Già spesi oggi '+r.spent),r.sub);
  {const left=Math.round(r.inc-num(r.fc)-r.a.goals),m=r.sub.match(/avanzano circa ([\d.]+)[\s\u00a0]*€|sotto di circa ([\d.]+)[\s\u00a0]*€/),got=m?num(m[1]||m[2])*(m[1]?1:-1):NaN;
   ok('Oggi: «a fine mese ti avanzano circa» = entrate − «Proiezione a fine mese» (±1 €)',Math.abs(got-left)<=1,`frase ${got} · calcolo ${left} (entrate ${r.inc}, proiezione ${r.fc})`)}
  ok('Oggi: barra «Usati … di …» con la base del calcolo',r.cap.includes(' di '+r.base),r.cap);
  ok('Oggi: segni sulla barra = giorni con ricorrenti o spese in programma (23, 26, 27)',r.marks===3,String(r.marks));
  ok('Oggi: caselle Entrate / Spese / In arrivo',r.tTitles[0].includes(String(Math.round(r.inc)).replace(/\B(?=(\d{3})+$)/g,'.'))&&r.tTitles[1].endsWith(await p.evaluate(t=>euro(t),r.tot))
    &&r.tTitles[2].endsWith(await p.evaluate(v=>euro(round2(v)),r.rec+r.planned)),r.tiles.join(' | '));
  // 1b. superata la quota di oggi / disponibile finito
  r=await p.evaluate(()=>{state.expenses.push({id:'big1',date:todayStr(),amount:300,category:'Varie',note:'grande',u:now()});idxValid=false;save();render();
    const a=dailyAllowance(),o={lbl:$('heroLabel').textContent,big:$('saldoBig').textContent,want:euro(-a.left),sub:$('heroSub').textContent};
    state.expenses.push({id:'big2',date:'2026-12-19',amount:3000,category:'Varie',note:'enorme',u:now()});idxValid=false;save();render();   // ieri: il disponibile del mese finisce
    const a2=dailyAllowance();o.lbl2=$('heroLabel').textContent;o.big2=$('saldoBig').textContent;o.want2=euro(Math.abs(round2(a2.avail-a2.spentToday)));o.tc2=$('tcVal').textContent;
    state.expenses=state.expenses.filter(e=>!e.id.startsWith('big'));tombstone('big1');tombstone('big2');idxValid=false;save();render();return o});
  ok('Oggi superata: «Oggi hai superato la quota di» con la cifra giusta',r.lbl==='Oggi hai superato la quota di'&&r.big===r.want&&/Da domani la quota scende/.test(r.sub),`${r.big} / ${r.want}`);
  ok('Disponibile finito: etichetta e cifra negativa come il riquadro di prima',r.lbl2==='Questo mese hai già usato tutto il disponibile'&&num(r.big2)===-num(r.want2)&&num(r.tc2)===num(r.big2),`${r.big2} / ${r.tc2}`);
  // 1c. altro mese: riepilogo del mese (niente «oggi»)
  r=await p.evaluate(()=>{goMonth(-1);const o={today:$('saldoBig').closest('.hero').classList.contains('heroToday'),lbl:$('heroLabel').textContent,bar:$('hBar').hidden,cap:$('gaugeCaption').hidden,up:$('htUpL').textContent};goMonth(1);return o});
  ok('Mese precedente: il riquadro torna al riepilogo del mese',!r.today&&r.bar&&!r.cap&&/novembre|Ti |Speso/.test(r.lbl)&&r.up==='Media al giorno',JSON.stringify(r));
  // 1d. senza stipendio, entrate né budget: fallback onesto con invito
  r=await p.evaluate(()=>{const sv=state.salary;state.salary={};render();const o={today:$('saldoBig').closest('.hero').classList.contains('heroToday'),lbl:$('heroLabel').textContent,big:$('saldoBig').textContent,
    tc:!$('todayCard').hidden,info:$('tcInfo').textContent,cap:$('gaugeCaption').textContent};state.salary=sv;render();return o});
  ok('Senza dati: in alto lo speso del mese, invito a inserire lo stipendio',!r.today&&r.lbl==='Speso questo mese'&&/Inserisci lo stipendio/.test(r.cap)&&r.tc&&/Metti un budget alle categorie.*stipendio/.test(r.info),`${r.lbl} ${r.big}`);
  // 1e. «Oggi puoi spendere» spento in «Personalizza la Home»: in alto il saldo del mese di prima
  r=await p.evaluate(()=>{const L=dashLayout();saveDash({order:L.order,off:[...L.off,'todayCard']});render();
    const o={today:$('saldoBig').closest('.hero').classList.contains('heroToday'),lbl:$('heroLabel').textContent};const L2=dashLayout();saveDash({order:L2.order,off:L2.off.filter(k=>k!=='todayCard')});render();
    o.back=$('saldoBig').closest('.hero').classList.contains('heroToday');return o});
  ok('«Oggi puoi spendere» spento: in alto il saldo del mese; riacceso: di nuovo la cifra di oggi',!r.today&&/Ti restano|in rosso/.test(r.lbl)&&r.back,r.lbl);
  // 1f. pulsante «i»: spiegazione
  r=await p.evaluate(async()=>{$('heroInfo').click();await new Promise(r=>setTimeout(r,50));const o={open:$('pickDlg').open,t:$('pickMsg').textContent};$('pickDlg').close();return o});
  ok('Pulsante «i»: spiega il calcolo',r.open&&/(Entrate|Budget totale) del mese.*Restano.*giorni, oggi compreso.*(Oggi puoi spendere|Oggi sei oltre di)/.test(r.t.replace(/\s+/g,' ')),r.t.slice(0,80));
  // 2. In arrivo e Da guardare
  r=await p.evaluate(()=>{render();renderTips();const it=upcomingItems(7);return{n:$('upList').querySelectorAll('.item').length,want:it.length,titles:[...$('upList').querySelectorAll('.t')].map(x=>x.textContent.replace('↻ ','')),
    wantT:it.map(x=>x.title),soon:$('upList').querySelector('.when')?.className,first:$('upList').querySelector('.when')?.textContent,hidden:$('upCard').hidden,
    order:[...$('dash').children].filter(e=>!e.hidden).map(e=>e.id).filter(Boolean).slice(0,4)}});
  ok('In arrivo: le voci dei prossimi 7 giorni (ricorrenti e in programma)',!r.hidden&&r.n===r.want&&r.titles.join('|')===r.wantT.join('|'),r.titles.join(', '));
  ok('In arrivo: la più vicina (23, tra 3 giorni) in rosso',/soon/.test(r.soon)&&/tra 3 gg/.test(r.first),r.first);
  r=await p.evaluate(()=>{state.budgets={Supermercato:300,Bar:5};idxValid=false;save();render();renderTips();const t=renderTips.tips||[];
    return{n:t.length,shown:[...$('tipsList').querySelectorAll('.tipItem p')].map(x=>x.textContent),want:t.slice(0,2).map(x=>{const d=document.createElement('div');d.innerHTML=x.text;return d.textContent}),
      count:$('tipsCount').textContent,more:$('tipsMore').hidden?'':$('tipsMore').textContent,acts:[...$('tipsList').querySelectorAll('[data-tip-act]')].length,wantActs:t.slice(0,2).filter(x=>x.act).length,
      hide:$('tipsList').querySelectorAll('[data-tip-hide]').length,title:$('tipsCard').querySelector('h3').textContent}});
  ok('Da guardare: al massimo 2 avvisi, i primi dei consigli in memoria',r.shown.length===Math.min(2,r.n)&&r.shown.join('§')===r.want.join('§'),`${r.shown.length} di ${r.n}`);
  ok('Da guardare: titolo, «2 di N» e «Vedi tutti (N)»',r.title==='Da guardare'&&(r.n<=2||(r.count===`2 di ${r.n}`&&r.more===`Vedi tutti (${r.n})`)),`${r.count} · ${r.more}`);
  ok('Da guardare: i pulsanti d\'azione e «Non mi interessa» ci sono',r.acts===r.wantActs&&r.hide===r.shown.length,`${r.acts} azioni, ${r.hide} nascondi`);
  r=await p.evaluate(()=>{tipsAll=false;$('tipsMore').click();const n=$('tipsList').querySelectorAll('.tipItem').length;$('tipsMore').click();return{n,all:(renderTips.tips||[]).length,back:$('tipsList').querySelectorAll('.tipItem').length}});
  ok('Da guardare: «Vedi tutti» apre tutti gli avvisi e «Mostra meno» richiude',r.n===r.all&&r.back===Math.min(2,r.all),`${r.n}/${r.all} → ${r.back}`);
  // 3. Pannello +: tessere a un tocco, «Annulla», suggerimento del giorno, importo abituale
  await p.evaluate(()=>{state.budgets={};save();render()});
  await p.click('#navAdd');await p.waitForTimeout(500);
  r=await p.evaluate(()=>({freq:!$('freqRow').hidden,lbl:$('freqRow').querySelector('.frLbl')?.textContent,tiles:[...$('freqRow').querySelectorAll('[data-fi]')].map(x=>x.textContent),
    ts:$('timeSug').hidden?'':$('timeSug').textContent,kp:$('keypad').getBoundingClientRect().bottom,btn:document.querySelector('.addPanel .sheetBtns').getBoundingClientRect().top,
    order:[...$('quickAdd').children].filter(e=>e.getClientRects().length).sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(e=>e.id||e.className.split(' ')[0])}));
  ok('Pannello +: «Ripeti con un tocco» con il caffè da 1,20 €',r.freq&&r.lbl==='Ripeti con un tocco'&&r.tiles.some(t=>/caffè banco/.test(t)&&/1,20/.test(t)),r.tiles.join(' | '));
  ok('Pannello +: tastierino intero sopra «Aggiungi»',r.kp<=r.btn+1,`${Math.round(r.kp)} ≤ ${Math.round(r.btn)}`);
  ok('Pannello +: le tessere stanno sotto il tastierino',r.order.indexOf('freqRow')>r.order.indexOf('keypad'),r.order.join(' > '));
  ok('Pannello +: suggerimento del giorno (domenica → Pizzeria)',/Di domenica di solito/.test(r.ts)&&/Pizzeria/.test(r.ts),r.ts);
  const n0=await p.evaluate(()=>state.expenses.length);
  await p.locator('#freqRow [data-fi]',{hasText:'caffè banco'}).click();await p.waitForTimeout(300);
  r=await p.evaluate(()=>({n:state.expenses.length,toast:$('toast').textContent,btn:$('toast').querySelector('button')?.textContent,last:state.expenses.at(-1)}));
  ok('Tessera: un tocco aggiunge la spesa (1,20 €, Bar, oggi)',r.n===n0+1&&r.last.amount===1.2&&r.last.category==='Bar'&&r.last.date==='2026-12-20',`${n0}→${r.n}`);
  ok('Tessera: messaggio con «Annulla»',r.btn==='Annulla'&&/caffè banco/.test(r.toast),r.toast);
  const lastId=r.last.id;
  await p.evaluate(()=>$('toast').querySelector('button').click());await p.waitForTimeout(300);
  r=await p.evaluate(id=>({n:state.expenses.length,gone:!state.expenses.some(e=>e.id===id)}),lastId);
  ok('«Annulla» toglie la spesa appena aggiunta',r.n===n0&&r.gone,`${r.n}`);
  r=await p.evaluate(async()=>{$('timeSug').querySelector('[data-tc="Pizzeria"]').click();await new Promise(r=>setTimeout(r,30));return{cat:$('aCat').value,typ:$('aTyp').hidden?'':$('aTyp').textContent,
    want:(()=>{const a=state.expenses.filter(e=>e.category==='Pizzeria').map(e=>e.amount);return[quant(a,.25),quant(a,.75)].map(v=>String(Math.round(v)))})(),btn:$('btnAdd').textContent}});
  ok('Suggerimento: un tocco sceglie la categoria',r.cat==='Pizzeria'&&/Pizzeria/.test(r.btn),r.btn);
  ok('«di solito per Pizzeria spendi X–Y €» = metà centrale degli importi',r.typ===`di solito per Pizzeria spendi ${r.want[0]}–${r.want[1]} €`,r.typ);
  r=await p.evaluate(()=>{const sv=state.expenses;state.expenses=state.expenses.filter(e=>e.category!=='Pizzeria');idxValid=false;timeCats.k=null;typRange.k0=null;renderAddHints();
    const o={ts:$('timeSug').hidden,typ:$('aTyp').hidden};state.expenses=sv;idxValid=false;return o});
  ok('Senza storico: niente suggerimento né importo abituale',r.ts&&r.typ,JSON.stringify(r));
  await p.evaluate(()=>closeAdd(true));
  // 4. Movimenti: pastiglie, caselle, giorni con barretta, In programma con le ricorrenti
  r=await p.evaluate(()=>{show('mov');$('search').value='';$('fCat').value='';renderMoves();const T=id=>$(id).textContent;
    const ex=expMonth(),inc=incMonth(),o={exp:T('msExp'),inc:T('msInc'),avg:T('msAvg'),avgL:T('msAvgL'),wantE:euro(sum(ex)),wantI:euro(sum(inc)),wantA:euro(round2(sum(ex.filter(e=>e.date<=todayStr()))/20)),
      pill:$('mtAll').textContent,bars:$('moves').querySelectorAll('.dayHead .dBar').length,days:$('moves').querySelectorAll('.dayHead').length,sec:$('moves').querySelector('[data-fut-tog]')?.textContent||''};
    local.futOpen=1;renderMoves();o.recs=[...$('moves').querySelectorAll('.futBox .recPrev .t')].map(x=>x.textContent);o.futItems=$('moves').querySelectorAll('.futBox .item').length;local.futOpen=0;renderMoves();return o});
  ok('Movimenti: caselle Spese / Entrate / Media al giorno',r.exp===r.wantE&&r.inc===r.wantI&&r.avg===r.wantA&&r.avgL==='Media/giorno',`${r.exp} ${r.inc} ${r.avg}`);
  ok('Movimenti: pastiglia del mese e barretta per ogni giorno',r.pill==='Dicembre'&&r.bars===r.days&&r.days>0,`${r.bars}/${r.days}`);
  ok('Movimenti: «In programma» con la spesa futura e le 2 ricorrenti in arrivo',/3 voci/.test(r.sec)&&r.futItems===1&&r.recs.join('|')==='↻ bolletta luce|↻ fibra',r.sec+' · '+r.recs.join(', '));
  r=await p.evaluate(()=>{const ids=()=>[...$('moves').querySelectorAll('.item')].map(x=>x.dataset.id);const all=(()=>{renderMoves();return movIds.slice()})(),o={};
    for(const t of['exp','inc','fut']){movType=t;renderMoves();o[t]=movIds.slice()}movType='';renderMoves();o.back=movIds.slice();
    const E=new Map(state.expenses.map(e=>[e.id,e])),I=new Map(state.incomes.map(e=>[e.id,e]));
    return{exp:o.exp.join()===all.filter(id=>E.has(id)).join(),inc:o.inc.join()===all.filter(id=>I.has(id)).join(),fut:o.fut.join()===all.filter(id=>(E.get(id)||I.get(id)).date>todayStr()).join(),back:o.back.join()===all.join(),nF:o.fut.length}});
  ok('Pastiglie: Spese / Entrate / In programma = sottoinsiemi esatti dell\'elenco',r.exp&&r.inc&&r.fut&&r.back&&r.nF===1,JSON.stringify(r));
  r=await p.evaluate(()=>{movType='inc';show('dash');show('mov');return movType});
  ok('Pastiglie: tornando in Movimenti da un\'altra scheda si riparte da «tutto»',r==='',r);
  // 5. confronto con la versione vecchia: stessi elementi con i filtri di sempre (archivio grande inventato)
  if(!fs.existsSync(OLD))console.log('copia vecchia non trovata: confronto dei filtri e elenco delle funzioni saltati');
  else{
    process.env.APP_OLD=OLD;const lib=require('./lib');
    const openAt=async(file,dev='Pixel 7')=>{const c=await b.newContext(devices[dev]);const q=await c.newPage();await q.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
      q.errs=[];q.on('pageerror',e=>q.errs.push(e.message));q.on('dialog',d=>d.accept());await q.goto('file://'+file);
      await q.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
      await q.evaluate(()=>{local.tourDone=1;local.subLimSeen=1;writeJSON(LOCAL_KEY,local)});await q.waitForTimeout(800);await q.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});return q};
    const P=[await openAt(lib.APP),await openAt(OLD)],d=gen();
    for(const q of P)await q.evaluate(d=>{state=normalize(d);idxValid=false;show('mov');render()},d);
    const cases=[['mese corrente',`$('search').value='';$('fCat').value='';movRange=null`],['ricerca «pizza»',`$('search').value='pizza';$('fCat').value=''`],
      ['ricerca «#vacanza 2025»',`$('search').value='#vacanza 2025';$('fCat').value=''`],['domanda «bar di ottobre»',`$('search').value='bar di ottobre';$('fCat').value=''`],
      ['gruppo Cena fuori',`$('search').value='';$('fCat').value='g:g_cena'`],['categoria Supermercato',`$('search').value='';$('fCat').value='Supermercato'`],
      ['solo entrate',`$('search').value='';$('fCat').value=ONLY_INC`],['mese precedente',`$('search').value='';$('fCat').value='';goMonth(-1)`],
      ['periodo da Analisi (movRange)',`goMonth(1);$('search').value='';$('fCat').value='g:g_spesa';movRange={from:'2026-10-01',to:'2026-12-20',fc:'g:g_spesa',label:'Ottobre–dicembre'}`],
      ['«Mostra tutto l’archivio»',`$('moves').querySelector('[data-mov-all]')?.click()`],['In programma aperto',`$('search').value='';$('fCat').value='';movRange=null;local.futOpen=1`],
      ['«Mostra altri»',`local.futOpen=0;$('search').value='';$('fCat').value='Bar e caffè';renderMoves();$('moves').querySelector('[data-more]')?.click()`]];
    for(const[n,js]of cases){const out=[];for(const q of P)out.push(await q.evaluate(js=>{eval(js);renderMoves();
      // G72 (scelta dell'utente): nello stesso giorno l'ultima aggiunta/modificata va in cima; si confrontano gli stessi movimenti per giorno
      // (elenco completo in ordine fisso; voci mostrate senza l'ultimo giorno della pagina, che può essere tagliato in punti diversi)
      const D=new Map([...state.expenses,...state.incomes].map(e=>[e.id,e.date])),srt=a=>a.slice().sort((x,y)=>(D.get(y)||'').localeCompare(D.get(x)||'')||(x<y?-1:x>y?1:0));
      const dom=[...$('moves').querySelectorAll('.item')].map(x=>x.dataset.id),last=D.get(dom[dom.length-1]);
      return{ids:srt(movIds).join(),dom:srt(dom.filter(i=>D.get(i)!==last)).join()+'#'+dom.length,sum:$('movSummary').textContent,
      all:!!$('moves').querySelector('[data-mov-all]'),more:$('moves').querySelector('[data-more]')?.textContent||''}},js));
      ok(`Filtri come prima: ${n}`,out[0].ids===out[1].ids&&out[0].dom===out[1].dom&&out[0].sum===out[1].sum&&out[0].all===out[1].all&&out[0].more===out[1].more,`${out[0].ids.split(',').filter(Boolean).length} movimenti, ${out[0].dom.split(',').filter(Boolean).length} mostrati · ${out[0].sum.slice(0,60)}`)}
    // selezione multipla: stessi movimenti selezionati con il tocco lungo + maiuscolo
    {const out=[];for(const q of P)out.push(await q.evaluate(()=>{$('search').value='';$('fCat').value='';movRange=null;local.futOpen=0;renderMoves();$('btnSel').click();const it=[...$('moves').querySelectorAll('.item')];
      it[2].click();it[5].dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}));const r=[...selIds].sort().join(),want=it.slice(2,6).map(x=>x.dataset.id).sort().join();stopSel();return r===want?r.split(',').length:'diverso: '+r+' / '+want}));
     // G72: l'ordine dentro il giorno è cambiato di proposito; si controlla che la selezione dal 3° al 6° movimento mostrato prenda proprio quelli, come prima
     ok('Selezione multipla: stessi movimenti selezionati (Seleziona, tocco, maiuscolo+tocco)',out[0]===out[1]&&out[0]>=2,JSON.stringify(out))}
    // ---------- ELENCO DI FUNZIONI: ogni comando della versione vecchia, nello stesso stato, è ancora nella pagina e raggiungibile ----------
    const STATES=[['Home','dash',`show('dash');render()`,'#dash'],['Pannello +','add',`show('dash');render();openAdd(undefined,true)`,'#quickAdd'],['Movimenti','mov',`closeAdd(true);show('mov');$('search').value='';$('fCat').value='';movRange=null;local.futOpen=1;renderMoves()`,'#mov']];
    const collect=(q,js,root)=>q.evaluate(async([js,root])=>{eval(js);await new Promise(r=>setTimeout(r,400));
      const R=document.querySelector(root),vis=e=>{if(!e.getClientRects().length)return false;const s=getComputedStyle(e);return s.visibility!=='hidden'&&!e.closest('[hidden],.blkOff')};
      const name=e=>(e.getAttribute('aria-label')||e.title||e.textContent||e.placeholder||e.id).replace(/\s+/g,' ').trim().slice(0,50);
      const out=[];for(const e of R.querySelectorAll('button,input,select,textarea,summary,a[href],[data-goto-tab],[role=button]')){
        const k=e.id?'#'+e.id:[...e.attributes].filter(a=>a.name.startsWith('data-')&&!/^data-(id|date|strip|fi|rc|pm|pc|tc|is|tip-|k$)/.test(a.name)).map(a=>`[${a.name}="${a.value}"]`).join('');
        if(!k)continue;out.push({k,n:name(e),v:vis(e)})}
      // tastierino: i 12 tasti
      for(const e of R.querySelectorAll('#keypad [data-k]'))out.push({k:`#keypad [data-k="${e.dataset.k}"]`,n:'tasto '+e.dataset.k,v:vis(e)});
      return out},[js,root]);
    let tot=0,miss=[];
    for(const[nm,,js,root]of STATES){const[nw,od]=[await collect(P[0],js,root),await collect(P[1],js,root)];const N=new Map(nw.map(x=>[x.k,x]));
      const seen=new Set();for(const o of od){if(seen.has(o.k))continue;seen.add(o.k);tot++;const x=N.get(o.k);
        // ancora nella pagina e, se prima era visibile in questo stato, visibile anche ora (ricerca dentro la stessa sezione)
        if(!x||(o.v&&!x.v))miss.push(`${nm}: ${o.n} (${o.k})${x?' non visibile':' sparito'}`)}
      console.log(`   ${nm}: ${seen.size} comandi della versione vecchia controllati`)}
    // elementi spostati di proposito: lo stipendio è in fondo al riquadro, il filtro delle categorie nelle pastiglie (stesso id, stessa sezione)
    ok(`Elenco di funzioni: ${tot} comandi di Home, pannello + e Movimenti della versione vecchia ancora presenti e visibili`,!miss.length,miss.join(' | '));
    // e restano raggiungibili con un tocco: alcuni comandi chiave
    const keyCmds=await P[0].evaluate(async()=>{show('dash');render();const o={};const hit=id=>{const e=document.querySelector(id);if(!e)return false;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return!!h&&(h===e||e.contains(h))};
      for(const id of['#prevM','#nextM','#btnToday','#salary','#homeEditBtn','#heroInfo','#htIncB','#htExpB','#htUpB'])o[id]=hit(id);
      show('mov');for(const id of['#movPrev','#movNext','#search','#fCat','#btnSel','#btnBank2','#mov .xlsBtn','#movPills [data-mt="exp"]','#movPills [data-mt="fut"]'])o[id]=hit(id);return o});
    const bad=Object.entries(keyCmds).filter(([,v])=>!v).map(([k])=>k);
    ok('Comandi chiave toccabili (non coperti)',!bad.length,bad.join(', ')||Object.keys(keyCmds).length+' comandi');
    ok('confronto: nessun errore di pagina',!P[0].errs.length&&!P[1].errs.length,P[0].errs.concat(P[1].errs).join(' | '));
    for(const q of P)await q.context().close();
  }
  // 6. telefoni, PC, tema scuro, testo grande: niente che esce dallo schermo nella Home e in Movimenti
  for(const[dn,dv]of[['360×740',{viewport:{width:360,height:740},isMobile:true,hasTouch:true}],['iPhone 13',devices['iPhone 13']],['Pixel 7',devices['Pixel 7']],['PC 1280',{viewport:{width:1280,height:800}}],['PC 1920',{viewport:{width:1920,height:1080}}]])
   for(const[th,sc]of[['light','1'],['dark','1'],['light','1.22']]){if(sc!=='1'&&/PC/.test(dn))continue;
    const c=await b.newContext(dv);const q=await c.newPage();await q.clock.setFixedTime(new Date('2026-12-20T12:00:00'));q.errs=[];q.on('pageerror',e=>q.errs.push(e.message));
    await q.goto('file://'+require('./lib').APP);await q.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    await q.evaluate(([d,th,sc])=>{local.tourDone=1;local.subLimSeen=1;local.theme=th;local.scale=sc;writeJSON(LOCAL_KEY,local);d.salary['2026-12']=5200;state=normalize(d);idxValid=false;applyTheme();show('dash');render()},[gen(),th,sc]);
    await q.waitForTimeout(400);
    const o=await q.evaluate(()=>{const W=document.documentElement.clientWidth,over=[];
      for(const sel of['.hero','.hero .hTiles','.hero .hBar','#upCard','#tipsCard'])for(const e of document.querySelectorAll(sel)){if(!e.getClientRects().length)continue;const r=e.getBoundingClientRect();if(r.right>W+1||r.left<-1)over.push(sel)}
      const tiles=[...document.querySelectorAll('.hTile b')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent);
      show('mov');renderMoves();for(const sel of['.movPills','.movStats','#moves'])for(const e of document.querySelectorAll(sel)){const r=e.getBoundingClientRect();if(r.right>W+1)over.push(sel)}
      const stats=[...document.querySelectorAll('.movStats b')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent);
      return{over,tiles,stats,doc:document.documentElement.scrollWidth<=W+1}});
    ok(`${dn} ${th} testo ${sc}: Home e Movimenti dentro lo schermo, cifre delle caselle intere`,!o.over.length&&!o.tiles.length&&!o.stats.length&&o.doc&&!q.errs.length,[...o.over,...o.tiles,...o.stats,...q.errs].join(', '));
    await c.close()}
  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
  console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');await b.close();process.exit(fail?1:0)})();
