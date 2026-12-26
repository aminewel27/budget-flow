// Design «E» tappa 2 (Analisi › Domande, Piani con «Prossimi 30 giorni»). Solo dati INVENTATI (oggi = domenica 20 dicembre 2026).
// Controlla: numeri delle tre domande e dei Prossimi 30 giorni = funzioni dell'app e conti fatti a mano (senza budget, senza stipendio,
// mese corrente e passato, ricorrenti, prestito, conto, archivio vuoto e grande), quota del giorno di Piani = dailyAllowance con i soli budget,
// data d'arrivo degli obiettivi, azioni che portano a Movimenti/Piani, ELENCO DEI COMANDI di Analisi e Piani della versione vecchia
// ancora presenti, nessun errore di pagina. Sulla copia vecchia fallisce (non c'è la vista Domande).
// Uso: node dev/tests/t_e2_design.js   (OLD=/percorso/vecchia/index.html per l'elenco dei comandi; senza copia vecchia quella parte è saltata)
const {chromium,openApp}=require('./lib'),{gen}=require('./gen'),path=require('path'),fs=require('fs');
const OLD=process.env.OLD||path.resolve(__dirname,'../../../old/index.html');
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
 try{
  const num=t=>{const s=String(t).replace(/[^\d,.\-−]/g,'').replace(/\./g,'').replace(',','.').replace('−','-');return parseFloat(s)};
  const p=await openApp(b);
  ok('la vista «Domande» esiste',await p.evaluate(()=>!!document.getElementById('dom')&&typeof renderDom==='function'));
  // ---------- archivio piccolo con numeri controllabili ----------
  const small=(o={})=>p.evaluate(o=>{
    local.subLimSeen=1;
    state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];
    state.cats=['Supermercato','Pizzeria','Bar','Luce','Internet','Abbonamento tv','Regali','Varie','Affitto box'];
    state.salary=o.noSal?{}:{'2026-12':2000,'2026-11':2000};
    let i=0;const E=(d,a,c,n,x={})=>state.expenses.push({id:'e'+(i++),date:d,amount:a,category:c,note:n||'',u:1,...x});
    // Supermercato: 30 € ogni 3 giorni da settembre; dicembre fino a oggi
    for(const k of['2026-09','2026-10','2026-11'])for(let d=1;d<=28;d+=3)E(`${k}-${String(d).padStart(2,'0')}`,30,'Supermercato','spesa');
    for(let d=1;d<=19;d+=3)E(`2026-12-${String(d).padStart(2,'0')}`,30,'Supermercato','spesa');
    // Pizzeria: 3 × 33,33 nei 3 mesi prima (100 €/mese), a dicembre 4 × 30 = 120 € entro il 20
    for(const k of['2026-09','2026-10','2026-11'])for(const[d,a]of[['05',30],['12',30],['19',40]])E(`${k}-${d}`,a,'Pizzeria','pizza');
    // Affitto box: spesa fissa inserita a mano il 22 di ogni mese (90 €), a dicembre non ancora
    for(const k of['2026-09','2026-10','2026-11'])E(k+'-22',90,'Affitto box','box');
    for(const d of['02','08','14','20'])E(`2026-12-${d}`,30,'Pizzeria','pizza');
    // Abbonamento tv: 9,99 per 6 mesi poi 12,99 (rincaro)
    for(const k of['2026-05','2026-06','2026-07','2026-08','2026-09','2026-10'])E(k+'-03',9.99,'Abbonamento tv','tv box');
    for(const k of['2026-11','2026-12'])E(k+'-03',12.99,'Abbonamento tv','tv box');
    E('2026-12-26',40,'Regali','regalo');                                                     // spesa in programma
    state.incomes.push({id:'i1',date:'2026-12-28',amount:50,note:'rimborso',category:'',u:1});   // entrata in programma
    // anno prima (per la domanda 3): stesso periodo
    for(const k of['2025-01','2025-06','2025-12'])E(k+'-10',200,'Varie','varie 2025');
    E('2025-12-25',500,'Varie','dopo oggi nel 2025');                                          // dopo il 20 dicembre: fuori dal «da gennaio a oggi»
    for(const k of['2026-01','2026-06'])E(k+'-10',150,'Varie','varie 2026');
    state.recurring.push({id:'rl',day:23,amount:58,category:'Luce',note:'bolletta luce',start:'2026-01',end:'',u:1},{id:'ri',day:27,amount:29.9,category:'Internet',note:'fibra',start:'2026-01',end:'',u:1},
      {id:'rn',day:2,amount:11.99,category:'Varie',note:'netflix',start:'2026-01',end:'',u:1},{id:'rs',day:4,amount:9.99,category:'Varie',note:'spotify',start:'2026-01',end:'',u:1});
    if(!o.noBud){const gs=addGroup('Spesa',{budget:300});setCatGroup('Supermercato',gs.id);const gc=addGroup('Cena fuori',{budget:100});setCatGroup('Pizzeria',gc.id);state.budgets.Luce=50;state.budgets.Bar=20}
    if(o.loan)state.loans=[{id:'ln',name:'Prestito auto',icon:'🚗',P:6000,tan:6,n:36,start:'2025-06-05',fee:0,bank:0,ev:[],u:1}];
    if(o.loanRec)state.recurring.push({id:'rlr',day:5,amount:o.loanRec,category:'Varie',note:'rata auto',start:'2025-06',end:'',u:1});
    if(o.acc)state.accounts=[{id:'a1',name:'Conto',icon:'🏦',initial:1000,since:'2026-12-01',order:1,u:1}];
    if(o.goals){state.goals=[{id:'g1',name:'Vacanza',target:1200,deadline:'',u:1},{id:'g2',name:'Bici',target:900,deadline:'2027-03',u:1}];
      state.goalMoves=[{id:'m1',goal:'g1',date:'2026-10-02',amount:100,u:1},{id:'m2',goal:'g1',date:'2026-11-02',amount:100,u:1},{id:'m3',goal:'g1',date:'2026-12-02',amount:100,u:1},{id:'m4',goal:'g2',date:'2026-12-02',amount:60,u:1}]}
    applyRecurring();idxValid=false;y=2026;m=12;save();show('dom');render();
  },o);
  await small({loan:1,acc:1,goals:1});await p.waitForTimeout(150);
  // ---------- 1. Sto rispettando i budget? ----------
  let r=await p.evaluate(()=>{const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';const all=budItems(),kk=x=>budState(x,true).k,items=all.filter(x=>x.v>.005||kk(x)==='over'||kk(x)==='risk');   // B2: in Domande solo i budget con spese (o a rischio)
    const rows=[...$('dqBudList').querySelectorAll('.bsRow')].map(x=>({hd:T(x.querySelector('.bsHd')),st:T(x.querySelector('.e2St')),now:!!x.querySelector('.e2Now'),fc:x.dataset.bud}));
    const exp=items.map(x=>{const f=x.f;let st;if(x.v>x.b+.005)st='Superato di '+euro(x.v-x.b);else if(f&&f.overDay&&!f.over){const pd=Math.max(0,(x.b-f.spent-f.fixedLeft)/Math.max(1,f.daysLeft));const rest=x.b-f.spent-f.fixedLeft;st=f.once?'Previsione':pd>=1?'Rallenta: al massimo '+euro(pd)+' al giorno':rest>.005?'Rallenta: restano solo':'Le spese già in programma ('+euro(f.fixedLeft)+') occupano tutto il budget'}else st='In linea';return{hd:x.ic+x.nm+euro(x.v)+' di '+euro(x.b),st,fc:x.fc}});
    const tips=buildTips().map(t=>t.text.replace(/<[^>]+>/g,''));
    return{rows,exp,kpi:T($('dqKpis').children[0]),tips,head:T($('dqBudHead')),nAll:all.length,okAll:all.filter(x=>kk(x)!=='over'&&kk(x)!=='risk').length,hid:all.length-items.length}});
  ok('Domanda 1: una riga per budget con spese nel mese o a rischio (B2: Bar a 0 € nascosto), stessi importi di Piani',r.hid===1&&r.rows.length===r.exp.length&&r.rows.every((x,i)=>x.hd.replace(/\s/g,'')===r.exp[i].hd.replace(/\s/g,'')),r.rows.map(x=>x.hd).join(' | '));
  ok('Domanda 1: stato = superato di (speso−budget) / rallenta con la cifra degli avvisi / in linea',r.rows.every((x,i)=>x.st.replace(/\s/g,' ').startsWith(r.exp[i].st.replace(/\s/g,' '))),r.rows.map(x=>x.st).join(' | '));
  ok('Domanda 1: segno «dove dovresti essere oggi» nel mese in corso',r.rows.every(x=>x.now));
  {const rl=r.rows.filter(x=>x.st.startsWith('Rallenta: al massimo'));ok('Domanda 1: la cifra «al massimo X al giorno» è la stessa degli avvisi della Home',rl.every(x=>{const v=x.st.match(/al massimo ([\d.,]+\s*€)/)[1];return r.tips.some(t=>t.includes(v.replace(/\s/g,'\u00a0'))||t.includes(v))}),rl.map(x=>x.st).join(' | ')||'(nessun budget a rischio)')}
  {const n=r.rows.filter(x=>x.st.startsWith('In linea')).length;ok('Domanda 1: casella «Budget rispettati?» = budget in linea su totale (B2: anche quelli a 0 € non mostrati)',r.okAll===n+r.hid&&r.kpi.includes(`${r.okAll} su ${r.nAll}`),r.kpi)}
  // Pizzeria (Cena fuori 100): 120 € > 100 → superato di 20
  ok('Domanda 1: Cena fuori superato di 20,00 € (120 € su 100 €)',r.rows.some(x=>x.hd.includes('Cena fuori')&&/^Superato di 20,00/.test(x.st)),r.rows.map(x=>x.st).join(' | '));
  // tocco su una riga → Movimenti filtrati sul gruppo e sul mese
  r=await p.evaluate(()=>{document.querySelector('#dqBudList .bsRow[data-bud^="g:"]').click();return{tab:curTab,fc:$('fCat').value,rg:movRange&&movRange.from+'..'+movRange.to,n:$('moves').querySelectorAll('.item').length}});
  ok('Domanda 1: toccare un budget apre Movimenti del gruppo nel mese',r.tab==='mov'&&r.fc.startsWith('g:')&&r.rg==='2026-12-01..2026-12-31'&&r.n>0,JSON.stringify(r));
  // ---------- 2. Dove posso risparmiare? ----------
  r=await p.evaluate(()=>{show('dom');const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';const S=saveIdeas(2026,12);
    return{list:S.list.map(x=>[x.c,x.proj,x.avg,x.save]),other:S.other.map(o=>o.t),kpi:T($('dqKpis').children[1]),txt:T($('dqSaveList')),pu:priceUps(2026,12).map(x=>x.name),season:seasonFactor(new Set(['Pizzeria']),2026,12)}});
  {const pz=r.list.find(x=>x[0]==='Pizzeria');ok('Domanda 2: Pizzeria prevista 186 € (120 € in 20 giorni × 31) contro 100 € di solito → −86 €',!!pz&&Math.abs(pz[1]-186)<.01&&Math.abs(pz[2]-100)<.01&&pz[3]===86&&r.season===1,JSON.stringify(pz))}
  ok('Domanda 2: casella «Puoi risparmiare» = somma delle voci',r.kpi.includes(String(r.list.reduce((s,x)=>s+x[3],0))),r.kpi);
  ok('Domanda 2: il rincaro di priceUps compare (tv box 9,99 → 12,99)',r.pu.includes('tv box')&&r.other.includes('pu')&&/tv box/.test(r.txt),r.other.join(','));
  ok('Domanda 2: gli abbonamenti (subsFound, come gli avvisi) compaiono',r.other.includes('subs')&&/netflix/.test(r.txt)&&/spotify/.test(r.txt));
  ok('Domanda 2: niente categorie inventate (Supermercato è al solito)',!r.list.some(x=>x[0]==='Supermercato'),r.list.map(x=>x[0]).join(','));
  r=await p.evaluate(()=>{document.querySelector('#dqSaveList [data-e2-mov="Pizzeria"]').click();return{tab:curTab,fc:$('fCat').value,rg:movRange&&movRange.from}});
  ok('Domanda 2: «Pizzeria» apre Movimenti di Pizzeria del mese',r.tab==='mov'&&r.fc==='Pizzeria'&&r.rg==='2026-12-01',JSON.stringify(r));
  r=await p.evaluate(()=>{show('dom');document.querySelector('#dqSaveList [data-e2-plan="rec"]').click();return curTab});
  ok('Domanda 2: abbonamenti → Piani (spese ricorrenti)',r==='budget');
  // ---------- 3. Anno scorso ----------
  r=await p.evaluate(()=>{show('dom');const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';const S=yoySummary(2026);
    let a=0,bb=0;for(const e of state.expenses){if(e.date>='2026-01-01'&&e.date<='2026-12-20')a+=e.amount;if(e.date>='2025-01-01'&&e.date<='2025-12-20')bb+=e.amount}
    year=2026;show('anno');const cmp=$('cmpSummary').textContent;show('dom');
    return{S:[S.a,S.b,S.d,S.pct],a:round2(a),b:round2(bb),cmp,big:T($('dqYoyBig')),kpi:T($('dqKpis').children[2]),monthsSum:round2(S.months.reduce((s,x)=>s+x.d,0))}});
  ok('Domanda 3: da gennaio a oggi = somma delle spese dei due periodi',r.S[0]===r.a&&r.S[1]===r.b,JSON.stringify(r.S)+' '+r.a+'/'+r.b);
  ok('Domanda 3: stessi totali del confronto annuale in «Anno»',r.cmp.includes(`Dal 1° gennaio a oggi: ${await p.evaluate(v=>euro(v),r.a)} contro ${await p.evaluate(v=>euro(v),r.b)}`),r.cmp);
  ok('Domanda 3: cifra grande e casella coerenti',num(r.big)===Math.round(r.S[2])&&r.kpi.includes((r.S[3]>0?'+':'−')+Math.abs(r.S[3])+'%'),r.big+' | '+r.kpi);
  ok('Domanda 3: le barre mese per mese sommano la stessa differenza',Math.abs(r.monthsSum-r.S[2])<.01,r.monthsSum+' / '+r.S[2]);
  // ---------- Piani: quota del giorno ----------
  r=await p.evaluate(()=>{show('budget');const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';const a=dailyAllowance({budgetOnly:true}),a0=dailyAllowance();
    // a mano: budget 300+100+50+20 = 470; spese del mese nelle categorie a budget (Supermercato 210, Pizzeria 120) = 330, oggi 30 di Pizzeria; luce in arrivo 58
    return{day:T($('bsDay')),a,src0:a0.src,base0:a0.base,hidden:$('bsDay').hidden}});
  {const exp=Math.round((470-300-58-30)/11);   // 470 − spese prima di oggi (210+90) − luce in arrivo (58) − oggi (30) = 82 sugli 11 giorni da domani → 7,45 (giudice 68: come «da domani» della Home e le righe dei budget)
   ok('Piani: «al giorno puoi ancora spendere» = dailyAllowance con i soli budget (cifra «da domani»)',!r.hidden&&r.a.src==='budget'&&r.a.base===470&&num(r.day.split('al giorno')[0])===exp&&Math.round(r.a.tomorrow)===exp&&r.day.includes('82,00 € rimasti per 11 giorni, da domani'),r.day+' · '+JSON.stringify({base:r.a.base,avail:r.a.avail,oggi:r.a.spentToday,gg:r.a.daysLeft}))}
  ok('Piani: la Home resta calcolata sulle entrate (dailyAllowance senza opzione invariata)',r.src0==='entrate'&&r.base0===2050,r.src0+' '+r.base0);
  // ---------- Piani: obiettivi ----------
  r=await p.evaluate(()=>[...document.querySelectorAll('#goalList .gEta')].map(e=>e.textContent.trim()));
  ok('Obiettivi: Vacanza (900 € mancanti, 100 € al mese) → arrivi ad settembre 2027',r.some(t=>/100,00\s€ al mese\) arrivi a settembre 2027/.test(t)),r.join(' | '));
  ok('Obiettivi: Bici (840 € mancanti, 20 € al mese) → dopo la scadenza',r.some(t=>/dopo la scadenza \(marzo 2027\)/.test(t)),r.join(' | '));
  // ---------- Piani: Prossimi 30 giorni ----------
  r=await p.evaluate(()=>{const N=next30();const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
    const L=loanInfo(state.loans[0]);return{items:N.items.map(x=>[x.date,x.kind,x.amount]),out:N.out,inc:N.inc,start:N.start,min:N.min,rata:L.rows[L.paid].tot,rataDate:isoDate(loanDate(state.loans[0],L.paid+1)),txt:T($('n30Card')),fig:!!$('n30Fig')?.querySelector('svg')}});
  {const want=[['2026-12-23','rec',58],['2026-12-26','planned',40],['2026-12-27','rec',29.9],['2026-12-28','inc',50],['2027-01-02','rec',11.99],['2026-12-22','fixed',90],['2027-01-04','rec',9.99],['2027-01-05','loan',r.rata]];
   const got=r.items.map(x=>x[0]+'|'+x[1]+'|'+(x[1]==='sal'||x[1]==='salEst'?0:x[2]));
   ok('Prossimi 30 giorni: ricorrenti, spesa e entrata in programma, spesa fissa inserita a mano, rata del prestito',want.every(w=>got.some(g=>g.startsWith(w[0])&&g.includes(w[1]==='sal'?'sal':w[1]+'|'+w[2])))&&r.rataDate==='2027-01-05',got.join(' , '))}
  ok('Prossimi 30 giorni: lo stipendio non è mai stimato (gennaio non inserito → nessuno stipendio)',!r.items.some(x=>x[1].startsWith('sal'))&&!/stima: come/.test(r.txt),JSON.stringify(r.items.filter(x=>x[1].startsWith('sal'))))
  {const q=await p.evaluate(()=>{state.salary['2027-01']=2100;idxValid=false;const N=next30();const s=N.items.filter(x=>x.kind.startsWith('sal')).map(x=>[x.date,x.kind,x.amount]);delete state.salary['2027-01'];idxValid=false;return{s,inc:N.inc}});
   ok('Prossimi 30 giorni: stipendio di gennaio inserito (2.100 €) contato il 1° gennaio, dentro «Entrate previste»',JSON.stringify(q.s)==='[["2027-01-01","sal",2100]]'&&q.inc===2150,JSON.stringify(q))}
  {const o=Math.round(r.items.filter(x=>x[1]!=='inc'&&!x[1].startsWith('sal')).reduce((s,x)=>s+x[2],0)*100)/100;ok('Prossimi 30 giorni: totale uscite = somma delle voci',Math.abs(r.out-o)<.01&&r.txt.includes('in uscita'),r.out+' / '+o)}
  {// saldo: conto 1.000 € (nessuna spesa sul conto); senza stipendio stimato il punto più basso è dopo la rata del 5 gennaio
   const lowExp=Math.round((1000-90-58-40-29.9+50-11.99-9.99-r.rata)*100)/100;ok('Prossimi 30 giorni: saldo dei conti e punto più basso (5 gennaio, dopo la rata; niente stipendio stimato) a mano',r.start===1000&&Math.abs(r.min.v-lowExp)<.01&&r.min.date==='2027-01-05'&&r.fig,JSON.stringify(r.min)+' atteso '+lowExp)}
  // rata già coperta da una ricorrente dello stesso importo: niente doppione
  const rata=r.rata;await small({loan:1,acc:1,loanRec:rata});
  r=await p.evaluate(()=>next30().items.filter(x=>x.date==='2027-01-05').map(x=>x.kind));
  ok('Prossimi 30 giorni: rata già coperta da una ricorrente → contata una volta',r.length===1&&r[0]==='rec',r.join(','));
  // ---------- senza stipendio, senza conti ----------
  await small({noSal:1});
  r=await p.evaluate(()=>{show('budget');const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';return{k:next30().items.map(x=>x.kind),txt:T($('n30Card')),acc:!!$('n30Acc'),fig:!!$('n30Fig'),dash:(show('dash'),T($('saldoBig'))),dom:(show('dom'),$('dom').querySelectorAll('.dq').length)}});
  ok('Senza stipendio: niente stipendio inventato nei Prossimi 30 giorni',!r.k.some(k=>k.startsWith('sal')),r.k.join(','));
  ok('Senza conti: niente saldo, invito ad aggiungere un conto',!r.fig&&r.acc&&/Differenza/.test(r.txt));
  // ---------- senza budget ----------
  await small({noBud:1});
  r=await p.evaluate(()=>{const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';const o={head:T($('dqBudHead')),kpi:T($('dqKpis').children[0]),btn:!!$('dqBudList').querySelector('[data-e2-plan="bud"]')};show('budget');o.day=$('bsDay').hidden;o.empty=T($('bsList'));return o});
  ok('Senza budget: messaggio onesto e pulsante per impostarlo',/Non hai ancora budget/.test(r.head)&&r.kpi.includes('—')&&r.btn,r.head);
  ok('Senza budget: in Piani niente quota del giorno, invito come prima',r.day&&/Non hai ancora budget mensili/.test(r.empty));
  // ---------- mese passato ----------
  await small({});
  r=await p.evaluate(()=>{y=2026;m=11;show('dom');const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
    const rows=[...$('dqBudList').querySelectorAll('.bsRow')].map(x=>({st:T(x.querySelector('.e2St')),now:!!x.querySelector('.e2Now'),fc:!!x.querySelector('.e2Fc')}));
    const o={rows,day:T($('dqDay')),label:T($('dqLabel')),items:budItems().filter(x=>x.v>.005||x.v>x.b).map(x=>[x.nm,x.v,x.b]),save:T($('dqSaveHead'))};y=2026;m=12;return o});
  ok('Mese passato: niente segno di oggi né previsione',r.rows.length>0&&r.rows.every(x=>!x.now&&!x.fc)&&r.day==='mese concluso'&&r.label==='Novembre 2026',r.day);
  ok('Mese passato: rispettato / superato con gli importi veri',r.rows.every((x,i)=>{const[n,v,bb]=r.items[i];return v>bb?x.st.startsWith('Superato di'):x.st.startsWith('Rispettato · avanzati')}),r.rows.map(x=>x.st).join(' | '));
  // ---------- archivio vuoto ----------
  r=await p.evaluate(()=>{state=normalize({});idxValid=false;y=2026;m=12;show('dom');render();const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
    const o={qs:[...$('dom').querySelectorAll('.dq')].map(c=>T(c).length),kpis:T($('dqKpis')),save:T($('dqSaveHead')),yoy:T($('dqYoyHead'))};show('budget');o.n30=T($('n30Body'));return o});
  ok('Archivio vuoto: nessuna domanda vuota (ognuna ha un messaggio)',r.qs.length===4&&r.qs.every(n=>n>30),r.qs.join(','));
  ok('Archivio vuoto: messaggi onesti',/almeno 2 mesi/.test(r.save)&&/un anno di spese/.test(r.yoy)&&/niente in programma/.test(r.n30),r.save+' | '+r.yoy);
  // ---------- archivio grande ----------
  r=await p.evaluate(d=>{state=normalize(d);idxValid=false;y=2026;m=12;const t0=performance.now();show('dom');const t1=performance.now();show('budget');const t2=performance.now();
    const N=next30(),S=yoySummary(2026),items=budItems().filter(x=>x.v>.005||['over','risk'].includes(budState(x,true).k)),T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';show('dom');
    return{dom:t1-t0,bud:t2-t1,rows:$('dqBudList').querySelectorAll('.bsRow').length,items:items.length,out:N.out,sum:round2(N.items.filter(x=>x.out).reduce((s,x)=>s+x.amount,0)),pct:S.pct,kpi:T($('dqKpis').children[2]),rec:N.items.filter(x=>x.kind==='rec').map(x=>x.title)}},gen());
  ok('Archivio grande: una riga per budget, uscite = somma delle voci, casella anno = confronto',r.rows===r.items&&r.out===r.sum&&r.kpi.includes(Math.abs(r.pct)+'%'),JSON.stringify(r));
  ok('Archivio grande: le ricorrenti di gennaio ci sono (palestra il 1°, rata il 5, fibra il 10)',['abbonamento palestra','rata mutuo','fibra'].every(t=>r.rec.includes(t)),r.rec.join(','));
  console.log(`   tempi (indicativi, senza rallentamento): Domande ${r.dom.toFixed(0)} ms, Piani ${r.bud.toFixed(0)} ms`);
  // ---------- menu: Analisi → Domande, poi l'ultima vista ----------
  r=await p.evaluate(()=>{show('dash');document.querySelector('nav.tabs [data-tab="graf"]').click();const a=curTab;document.querySelector('#dom .subnav [data-sub="graf"]').click();show('dash');document.querySelector('nav.tabs [data-tab="graf"]').click();const b2=curTab;
    show('anno');const c=[...document.querySelectorAll('#anno .subnav button')].map(x=>x.dataset.sub).join(',');return{a,b:b2,c,pressed:document.querySelector('#anno .subnav [data-sub="anno"]').getAttribute('aria-pressed')}});
  ok('Menu: Analisi apre «Domande»; dopo «Grafici» il menu riporta a Grafici; Domande/Grafici/Anno in ogni vista',r.a==='dom'&&r.b==='graf'&&r.c==='dom,graf,anno'&&r.pressed==='true',JSON.stringify(r));
  // ---------- elenco dei comandi di Analisi e Piani della versione vecchia ----------
  if(fs.existsSync(OLD)){
    const prep=async q=>q.evaluate(d=>{local.subLimSeen=1;d.loans=[{id:'ln',name:'Prestito auto',icon:'🚗',P:6000,tan:6,n:36,start:'2025-06-05',fee:0,bank:0,ev:[],u:1}];
      d.goals=[{id:'g1',name:'Vacanza',target:1200,deadline:'',u:1}];d.goalMoves=[{id:'m1',goal:'g1',date:'2026-12-02',amount:100,u:1}];
      state=normalize(d);idxValid=false;y=2026;m=12;year=2026;render();
      const sig=el=>el.id?'#'+el.id:el.tagName.toLowerCase()+[...el.attributes].filter(a=>a.name.startsWith('data-')&&!/^data-(blk|tip)$/.test(a.name)).slice(0,1).map(a=>`[${a.name}="${a.value}"]`).join('');
      const out={};for(const t of['graf','anno','budget']){show(t);document.querySelectorAll('.tab').forEach(s=>s.classList.add('cvAll'));out[t]=[...new Set([...$(t).querySelectorAll('button,input,select,a,summary,[data-gs-cat]')].map(sig))]}
      return out},gen());
    const po=await openApp(b);await po.goto('file://'+OLD);await po.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await po.waitForTimeout(800);await po.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
    const O=await prep(po),Nn=await prep(p);
    for(const t of Object.keys(O)){const miss=O[t].filter(s=>!Nn[t].includes(s));ok(`Comandi della versione vecchia ancora in ${t==='budget'?'Piani':t==='graf'?'Analisi › Grafici':'Analisi › Anno'} (${O[t].length})`,!miss.length,miss.join(' '))}
    await po.context().close();
  }else console.log('(copia vecchia non trovata: elenco dei comandi saltato)');
  // tutte le azioni delle nuove viste portano da qualche parte
  r=await p.evaluate(()=>{show('dom');const bad=[];for(const el of $('dom').querySelectorAll('button,.e2Tap')){const d=el.dataset;if(!(el.id||d.e2Go||d.e2Mov!=null||d.e2Q!=null||d.e2Edit||d.e2Plan||d.sub||el.hasAttribute('data-e2-add')))bad.push(el.outerHTML.slice(0,80))}return bad});
  ok('Domande: ogni pulsante ha un’azione',!r.length,r.join(' | '));
  ok('nessun errore di pagina',!p.errs.length,p.errs.join(' | '));
 }catch(err){ok('esecuzione senza eccezioni',false,String(err).slice(0,300))}
  console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');await b.close();process.exit(fail?1:0)})();
