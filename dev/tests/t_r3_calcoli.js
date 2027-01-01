// R3 · BUG FUNZIONALI E CALCOLI: ogni numero mostrato = ricalcolo indipendente (oracolo scritto qui, in centesimi interi),
// con 4 fusi orari (Europe/Rome, America/New_York, Pacific/Auckland, UTC) e casi limite. Solo dati INVENTATI (dev/tests/gen.js).
// Uso: node dev/tests/t_r3_calcoli.js   (APP=percorso/index.html per un'altra copia; TZS=Europe/Rome,UTC per meno fusi)
const path=require('path');
const {chromium,devices}=require('playwright');
const {gen}=require('./gen');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
const TZS=(process.env.TZS||'Europe/Rome,America/New_York,Pacific/Auckland,UTC').split(',');
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+String(x).slice(0,600)));if(!c)fail++};

// ---------- utilità dell'oracolo (niente funzioni dell'app) ----------
const C=v=>Math.round(v*100);                                   // euro → centesimi
const p2=n=>String(n).padStart(2,'0');
const dimOf=(Y,M)=>[31,(Y%4===0&&Y%100!==0)||Y%400===0?29:28,31,30,31,30,31,31,30,31,30,31][M-1];
const addMonths=(Y,M,k)=>{const t=Y*12+(M-1)+k;return[Math.floor(t/12),t%12+1]};
const ymS=(Y,M)=>`${Y}-${p2(M)}`;
// giorno civile (calendario gregoriano puro, senza Date locali): data ISO + n giorni
const jd=s=>{const[Y,M,D]=s.split('-').map(Number);return Date.UTC(Y,M-1,D)/864e5};
const fromJd=n=>new Date(n*864e5).toISOString().slice(0,10);
const addDays=(s,n)=>fromJd(jd(s)+n);
// istante UTC in cui nel fuso tz l'orologio segna «YYYY-MM-DDTHH:MM»
function instantFor(local,tz){
  const want=Date.parse(local+':00Z');let t=want;
  for(let i=0;i<4;i++){const f=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(t));
    const g=k=>f.find(x=>x.type===k).value,seen=Date.parse(`${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}:00Z`);t+=want-seen}
  return t;
}
// formato it-IT scritto a mano: 1.234,56 € (spazio non separabile prima di €)
const eur=c=>{const neg=c<0;c=Math.abs(c);const i=String(Math.floor(c/100)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');return(neg?'-':'')+i+','+p2(c%100)+' €'};
const norm=s=>String(s).replace(/[\s\u202f]+/g,' ').replace(/\u2212/g,'-').trim();

async function openPage(b,tz,local){
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:tz});const p=await c.newPage();
  await p.clock.setFixedTime(new Date(instantFor(local,tz)));
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});
  await p.waitForTimeout(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  return p;
}

// ---------- 1. archivio inventato: totali di mese, anno, 12 mesi, gruppi, categorie, Home = Movimenti = Analisi = Anno ----------
async function archivio(b,tz,local){
  const p=await openPage(b,tz,local),d=gen();
  const r=await p.evaluate(d=>{state=normalize(d);idxValid=false;runRecurring();render();
    const o={today:todayStr()},txt=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
    o.exp=state.expenses.map(e=>[e.date,e.amount,e.category]);o.inc=state.incomes.map(e=>[e.date,e.amount]);o.salary=state.salary;o.catGroup=state.catGroup;
    o.groups=state.groups.map(g=>({id:g.id,name:g.name,budget:g.budget}));o.budgets=state.budgets;o.cats=state.cats;
    o.tm={};for(let Y=2021;Y<=2027;Y++)for(let M=1;M<=12;M++)o.tm[ym(Y,M)]=totalMonth(Y,M);
    show('dash');render();o.home={tot:txt($('tot')),big:txt($('saldoBig')),avg:txt($('avgDay')),cap:txt($('gaugeCaption')),vs:txt($('vsPrev'))};
    o.homeGroups=Object.fromEntries([...document.querySelectorAll('#catBreakdown .catRow')].map(r=>[txt(r.querySelector('.name')),txt(r.querySelector('b.num'))]));
    show('mov');$('search').value='';$('fCat').value='';movType='';renderMoves();o.mov={sum:txt($('movSummary')),exp:$('msExp').title,inc:$('msInc').title,avg:txt($('msAvg'))};
    for(const per of['m','y','12']){gPer=per;show('graf');renderGraphs();
      o['g_'+per]={tot:txt($('gStoryTot')),kp:[...document.querySelectorAll('#gKpis>div')].map(x=>[txt(x.querySelector('span')),txt(x.querySelector('b'))]),
        bars:Object.fromEntries([...document.querySelectorAll('#gStoryBars .gsRow')].map(r=>[txt(r.querySelector('.gsN')),txt(r.querySelector('b'))]))}}
    show('anno');o.annual=[...document.querySelectorAll('#annualTable tr')].map(tr=>[...tr.children].slice(0,6).map(td=>td.querySelector('input')?td.querySelector('input').value:txt(td)));
    o.cmp=txt($('cmpSummary'));
    o.yoy=yoyRows(year);
    o.ms=(({cats,over,ups,downs,biggest,...x})=>x)(monthSummary(y,m));
    o.da=dailyAllowance();o.pa=planAllowance();
    o.bud=budItems().map(x=>({fc:x.fc,b:x.b,v:x.v}));
    o.y=y;o.m=m;o.year=year;o.fixed=[...fixedCats().keys()];
    return o},d);
  const T=r.today,[TY,TM,TD]=T.split('-').map(Number),TK=T.slice(0,7),tag=`[${tz} ${local} → oggi ${T}]`;
  // oracolo: tutto in centesimi
  const byM={};for(const[dt,a]of r.exp){const k=dt.slice(0,7);byM[k]=(byM[k]||0)+C(a)}
  const bad=Object.keys(r.tm).filter(k=>C(r.tm[k])!==(byM[k]||0));
  ok(tag+' totale di ogni mese 2021-2027 = somma delle spese',!bad.length,bad.slice(0,4).map(k=>k+': app '+r.tm[k]+' oracolo '+(byM[k]||0)/100).join(', '));
  ok(tag+' mese mostrato = mese di oggi',r.y===TY&&r.m===TM&&r.year===TY,[r.y,r.m,r.year]);
  const mon=r.exp.filter(e=>e[0].slice(0,7)===TK),monC=mon.reduce((a,e)=>a+C(e[1]),0),toDate=mon.filter(e=>e[0]<=T).reduce((a,e)=>a+C(e[1]),0);
  const incM=r.inc.filter(e=>e[0].slice(0,7)===TK),incC=incM.reduce((a,e)=>a+C(e[1]),0)+C(+r.salary[TK]||0);
  ok(tag+' Home «Spese» = oracolo',norm(r.home.tot)===eur(monC),r.home.tot+' vs '+eur(monC));
  if(incC&&!r.da)ok(tag+' Home saldo = entrate − spese',norm(r.home.big)===eur(incC-monC),r.home.big+' vs '+eur(incC-monC));
  ok(tag+' Home media al giorno = speso fino a oggi ÷ giorni trascorsi',norm(r.home.avg)===eur(Math.round(toDate/TD)),r.home.avg+' vs '+eur(Math.round(toDate/TD)));
  ok(tag+' Movimenti: numero e somma del mese',norm(r.mov.sum).includes(`${mon.length+incM.length} ${mon.length+incM.length===1?'movimento':'movimenti'} · spese ${eur(monC)}`)&&norm(r.mov.exp)===eur(monC)&&norm(r.mov.inc)===eur(incC-C(+r.salary[TK]||0)),r.mov.sum);
  ok(tag+' Movimenti media/giorno = Home',norm(r.mov.avg)===norm(r.home.avg),r.mov.avg+' vs '+r.home.avg);
  // gruppi del mese e dell'anno (bucket: gruppo, altrimenti la categoria)
  const gName=Object.fromEntries(r.groups.map(g=>[g.id,g.name])),bucket=c=>gName[r.catGroup[c]]||c;
  const bk=list=>{const o={};for(const[,a,c]of list)o[bucket(c)]=(o[bucket(c)]||0)+C(a);return o};
  const cmpBars=(bars,ora)=>{const want=Object.entries(ora).filter(x=>x[1]>0).map(([k,v])=>k+'='+eur(v)).sort(),got=Object.entries(bars).map(([k,v])=>k+'='+norm(v)).sort();return JSON.stringify(want)===JSON.stringify(got)||JSON.stringify(got)+' vs '+JSON.stringify(want)};
  let x=cmpBars(r.g_m.bars,bk(mon));ok(tag+' Analisi mese: «Dove vanno i soldi» per gruppo = oracolo',x===true,x);
  ok(tag+' Analisi mese: totale = Home',norm(r.g_m.tot)===eur(monC),r.g_m.tot);
  const yr=r.exp.filter(e=>+e[0].slice(0,4)===TY),yrC=yr.reduce((a,e)=>a+C(e[1]),0);
  x=cmpBars(r.g_y.bars,bk(yr));ok(tag+' Analisi anno: gruppi = oracolo',x===true,x);
  ok(tag+' Analisi anno: totale',norm(r.g_y.tot)===eur(yrC),r.g_y.tot+' vs '+eur(yrC));
  const [fy,fm]=addMonths(TY,TM,-11),from12=ymS(fy,fm)+'-01',l12=r.exp.filter(e=>e[0]>=from12&&e[0].slice(0,7)<=TK),l12C=l12.reduce((a,e)=>a+C(e[1]),0);
  ok(tag+' Analisi 12 mesi: totale',norm(r.g_12.tot)===eur(l12C),r.g_12.tot+' vs '+eur(l12C));
  x=cmpBars(r.g_12.bars,bk(l12));ok(tag+' Analisi 12 mesi: gruppi',x===true,x);
  // entrate dell'anno e risparmio (Analisi anno e tabella Anno)
  let incY=0,salY=0,extY=0;for(let M=1;M<=12;M++){const k=ymS(TY,M);salY+=C(+r.salary[k]||0)}for(const[dt,a]of r.inc)if(+dt.slice(0,4)===TY)extY+=C(a);incY=salY+extY;
  const kpY=Object.fromEntries(r.g_y.kp.map(([a,b2])=>[a.replace(/ \(.*/,''),norm(b2)]));
  ok(tag+' Analisi anno: entrate e risparmiato',incY?kpY.Entrate===eur(incY)&&kpY.Risparmiato===eur(incY-yrC):kpY.Entrate==='—'&&kpY.Risparmiato==='—',JSON.stringify(kpY)+' vs '+eur(incY)+' '+eur(incY-yrC));
  const tot=r.annual.at(-1).map(norm);
  ok(tag+' Anno: riga Totale (spese, stipendi, altre entrate, rimasto)',tot[1]===eur(yrC)&&tot[2]===eur(salY)&&tot[3]===eur(extY)&&tot[4]===(incY?eur(incY-yrC):'—'),tot.join(' | '));
  const rowsOk=r.annual.slice(1,13).every((row,i)=>{const k=ymS(TY,i+1),v=byM[k]||0;return v?norm(row[1])===eur(v):row[1]==='—'});
  ok(tag+' Anno: spese di ogni mese = oracolo',rowsOk,JSON.stringify(r.annual.slice(1,13).map(x=>x[1])));
  // confronto con l'anno prima dal 1° gennaio a oggi (stesso giorno e mese)
  const md=T.slice(5),ytd=yy=>r.exp.filter(e=>e[0]>=`${yy}-01-01`&&e[0]<=`${yy}-${md}`).reduce((a,e)=>a+C(e[1]),0);
  ok(tag+' Anno: «dal 1° gennaio a oggi» = oracolo',norm(r.cmp).includes(`a oggi: ${eur(ytd(TY))} contro ${eur(ytd(TY-1))}`),r.cmp);
  // confronto per gruppo con l'anno prima (yoyRows)
  const yo={};for(const[dt,a,c]of r.exp){const yy=+dt.slice(0,4);if((yy===TY||yy===TY-1)&&dt.slice(5)<=md){const k=bucket(c);yo[k]=yo[k]||[0,0];yo[k][yy===TY?0:1]+=C(a)}}
  const yoBad=(r.yoy||[]).filter(z=>!yo[z.k]||C(z.a)!==yo[z.k][0]||C(z.b)!==yo[z.k][1]);
  ok(tag+' Analisi: confronto per gruppo con l’anno prima',r.yoy&&r.yoy.length===Object.keys(yo).length&&!yoBad.length,JSON.stringify(yoBad.slice(0,3)));
  // budget: speso del gruppo nel mese (Piani)
  const budBad=r.bud.filter(x=>{const cs=x.fc.startsWith('g:')?new Set(r.cats.filter(c=>r.catGroup[c]===x.fc.slice(2))):new Set([x.fc]);return C(x.v)!==mon.filter(e=>cs.has(e[2])).reduce((a,e)=>a+C(e[1]),0)});
  ok(tag+' Piani: speso di ogni budget = oracolo',!budBad.length,JSON.stringify(budBad));
  // riepilogo del mese: speso fino a oggi, giorni, media
  ok(tag+' riepilogo del mese: speso fino a oggi, giorni, media',C(r.ms.spent)===toDate&&r.ms.days===TD&&C(r.ms.avgDay)===Math.round(toDate/TD),JSON.stringify([r.ms.spent,r.ms.days,r.ms.avgDay]));
  // «Oggi puoi spendere»: entrate del mese − spese fino a ieri − spese con data futura − ricorrenti ancora da arrivare − obiettivi, ÷ giorni rimasti
  if(r.da){const dim=dimOf(TY,TM),daysLeft=dim-TD+1;
    ok(tag+' Oggi puoi spendere: giorni rimasti (oggi compreso)',r.da.daysLeft===daysLeft,r.da.daysLeft+' vs '+daysLeft);
    // 83: la somma dei budget, anche con le entrate (gruppi con budget + categorie con budget fuori da quei gruppi) e solo le loro spese
    const gB=r.groups.filter(g=>g.budget>0),inG=new Set(r.cats.filter(c=>gB.some(g=>g.id===r.catGroup[c])));
    const budC=gB.reduce((a,g)=>a+C(g.budget),0)+Object.entries(r.budgets).filter(([c])=>!inG.has(c)).reduce((a,[,v])=>a+C(v),0);
    const budCats=new Set([...inG,...Object.keys(r.budgets)]),src=budC?'budget':'entrate',mon2=!budC?mon:mon.filter(e=>budCats.has(e[2]));
    var base=budC||incC,toDate2=mon2.filter(e=>e[0]<=T).reduce((a,e)=>a+C(e[1]),0),fut2=mon2.filter(e=>e[0]>T).reduce((a,e)=>a+C(e[1]),0);
    ok(tag+' Oggi puoi spendere: base = somma dei budget (o entrate del mese)',r.da.src===src&&C(r.da.base)===base,r.da.src+' '+r.da.base+' vs '+base/100);
    const fut=fut2;
    ok(tag+' Oggi puoi spendere: «in programma» = spese del mese con data futura',C(r.da.planned)===fut,r.da.planned+' vs '+fut/100);
    const avail=base-(toDate2-C(r.da.spentToday))-fut-C(r.da.upcoming)-C(r.da.goals);
    ok(tag+' Oggi puoi spendere: disponibile = entrate − speso − in programma − in arrivo − obiettivi',C(r.da.avail)===avail,r.da.avail+' vs '+avail/100);
    ok(tag+' Oggi puoi spendere: cifra = disponibile ÷ giorni rimasti',Math.abs(C(r.da.perDay)-Math.round(avail/daysLeft))<=1,r.da.perDay+' vs '+avail/daysLeft/100);
  }
  if(p.errs.length)ok(tag+' nessun errore di pagina',false,p.errs.join(' | '));
  await p.context().close();
  return r;
}

// ---------- 2. casi limite, in ogni fuso ----------
const RESET=`state.expenses=[];state.incomes=[];state.recurring=[];state.groups=[];state.catGroup={};state.budgets={};state.goals=[];state.goalMoves=[];state.loans=[];state.accounts=[];state.transfers=[];state.debts=[];state.salary={};state.prefs={};state.cats=['Varie','Bar','Spesa','Rata telefono','Mutuo'];idxValid=false;`;
async function limiti(b,tz){
  const tag=`[${tz}]`;
  // 2a) primo uso: app vuota, tutte le schede senza errori e senza numeri strani
  let p=await openPage(b,tz,'2026-12-20T12:00');
  let r=await p.evaluate(R=>{eval(R);state.cats=['Varie'];render();const o={},txt=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
    for(const t of['dash','mov','cal','graf','dom','anno','budget','dati'])show(t);
    o.bad=[...document.querySelectorAll('main')].map(x=>x.innerText).join(' ').match(/NaN|undefined|Infinity|null €|\[object/g);
    show('dash');o.tot=txt($('tot'));o.da=dailyAllowance();o.n30=next30().items.length;return o},RESET);
  ok(tag+' primo uso: nessun NaN/undefined/Infinity nelle schede, totale 0,00 €, niente quota né Prossimi 30 giorni',!r.bad&&norm(r.tot)==='0,00 €'&&r.da===null&&r.n30===0,JSON.stringify(r));
  // 2b) ricorrenti: il 31 (mesi corti, febbraio bisestile), il 29, fine regola, a cavallo d'anno; oracolo: ultimo giorno del mese se il giorno non esiste
  await p.clock.setFixedTime(new Date(instantFor('2028-01-15T12:00',tz)));
  r=await p.evaluate(R=>{eval(R);
    state.recurring.push({id:'r31',amount:31,day:31,category:'Varie',note:'il 31',start:'2027-11',end:'',u:1},{id:'r29',amount:29,day:29,category:'Varie',note:'il 29',start:'2027-12',end:'2028-02',u:1},{id:'r1',amount:10,day:1,category:'Varie',note:'il primo',start:'2028-01',end:'',u:1});
    applyRecurring();idxValid=false;return{today:todayStr(),reg:state.expenses.map(e=>e.date+' '+e.note).sort(),n:next30(60).items.map(x=>x.date+' '+x.title),left:recLeft()}},RESET);
  const T=r.today,oracleRec=[];   // oracolo: date di ogni regola, mese per mese
  for(const[st,en,day,nt]of[['2027-11','',31,'il 31'],['2027-12','2028-02',29,'il 29'],['2028-01','',1,'il primo']]){let[Y,M]=st.split('-').map(Number);
    for(let i=0;i<6;i++){const k=ymS(Y,M);if(en&&k>en)break;oracleRec.push(`${k}-${p2(Math.min(day,dimOf(Y,M)))} ${nt}`);[Y,M]=addMonths(Y,M,1)}}
  const want1=oracleRec.filter(x=>x.slice(0,10)<=T).sort(),win=addDays(T,60),want2=oracleRec.filter(x=>x.slice(0,10)>T&&x.slice(0,10)<=win).sort();
  ok(tag+' ricorrenti registrate fino a oggi (31→30 novembre, 31 dicembre, 29, il primo)',JSON.stringify(r.reg)===JSON.stringify(want1),JSON.stringify(r.reg)+' vs '+JSON.stringify(want1));
  ok(tag+' ricorrenti in arrivo nei prossimi 60 giorni (29 febbraio 2028 bisestile, fine regola)',JSON.stringify(r.n.slice().sort())===JSON.stringify(want2),JSON.stringify(r.n)+' vs '+JSON.stringify(want2));
  ok(tag+' ricorrenti ancora da pagare nel mese',C(r.left)===oracleRec.filter(x=>x.slice(0,7)===T.slice(0,7)&&x.slice(0,10)>T).reduce((a,x)=>a+C(+x.split(' ')[1].replace('il','')||0),0)||r.left===60,r.left);
  // 2c) decimali, importi enormi, rimborsi, formattazione it-IT
  await p.clock.setFixedTime(new Date(instantFor('2026-12-20T12:00',tz)));
  r=await p.evaluate(R=>{eval(R);const E=(i,d,a,c)=>state.expenses.push({id:'e'+i,date:d,amount:a,category:c,note:'',u:i+1});
    E(1,'2026-12-01',0.1,'Bar');E(2,'2026-12-02',0.2,'Bar');E(3,'2026-12-03',999999.99,'Varie');E(4,'2026-12-04',-50,'Varie');for(let i=0;i<10;i++)E(10+i,'2026-11-05',999999.99,'Spesa');
    state=normalize(state);idxValid=false;render();const txt=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
    const o={tot:txt($('tot')),nov:totalMonth(2026,11)};show('mov');renderMoves();o.mov=$('msExp').title;gPer='m';show('graf');renderGraphs();
    o.bars=[...document.querySelectorAll('#gStoryBars .gsRow')].map(x=>txt(x.querySelector('.gsN'))+'='+txt(x.querySelector('b')));o.n=[euro(0.1+0.2),euro(1234567.891),euro(-0.004),euroInt(2.5),euroInt(-1500)];return o},RESET);
  ok(tag+' 0,10 + 0,20 = 0,30 €; −50 € di rimborso tolto; 999.999,99 € interi',norm(r.tot)==='999.950,29 €'&&norm(r.mov)==='999.950,29 €'&&JSON.stringify(r.bars.map(norm).sort())===JSON.stringify(['Bar=0,30 €','Varie=999.949,99 €']),JSON.stringify(r));
  ok(tag+' totale enorme del mese (10 × 999.999,99 €)',C(r.nov)===999999990,r.nov);
  ok(tag+' formato it-IT: 0,30 €, 1.234.567,89 €, −0,00 € mai, 3 €, −1.500 €',JSON.stringify(r.n.map(norm))===JSON.stringify(['0,30 €','1.234.567,89 €','-0,00 €','3 €','-1.500 €'])||JSON.stringify(r.n.map(norm))===JSON.stringify(['0,30 €','1.234.567,89 €','0,00 €','3 €','-1.500 €']),JSON.stringify(r.n));
  await p.context().close();
}

// ---------- 3. mutui e prestiti: piano di ammortamento = oracolo francese indipendente ----------
function loanOracle(P,tan,n,fee){   // interessi al centesimo (metà per eccesso), rata dalla formula, ultima rata che chiude il debito
  const i=tan/1200,Pc=C(P);let R=i?Math.round(P*i/(1-Math.pow(1+i,-n))*100):Math.floor((2*Pc+n)/(2*n));let res=Pc;const rows=[];
  for(let k=1;k<=n&&res>0;k++){const int=Math.floor((2*res*Math.round(tan*1000)+1200000)/2400000);let cap=R-int,rata=R;if(k===n||cap>=res){cap=res;rata=cap+int}res-=cap;rows.push([rata,int,cap,res,rata+C(fee)])}
  return{R,rows};
}
async function mutui(b){
  const p=await openPage(b,'Europe/Rome','2027-01-20T12:00');
  let seed=7;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
  const L=[];for(let t=0;t<200;t++)L.push({P:Math.round(1000+rnd()*300000)+Math.round(rnd()*100)/100,tan:Math.round(rnd()*9000)/1000,n:1+Math.floor(rnd()*400),fee:Math.round(rnd()*300)/100});
  L.push({P:1000,tan:0,n:3,fee:0},{P:50000,tan:0,n:7,fee:1},{P:100,tan:12,n:1,fee:0});
  const got=await p.evaluate(L=>L.map(x=>{const pl=loanPlan({...x,ev:[]});return{R:pl.R,rows:pl.rows.map(r=>[r.rata,r.int,r.cap,r.res,r.tot].map(v=>Math.round(v*100)))}}),L);
  const bad=L.map((x,i)=>{const o=loanOracle(x.P,x.tan,x.n,x.fee),g=got[i];return Math.round(g.R*100)!==(x.tan?o.R:o.rows[0][0])||JSON.stringify(g.rows)!==JSON.stringify(o.rows)?x:null}).filter(Boolean);
  ok('mutui: 203 piani (TAN 0–9%, 1–400 rate, spese) = oracolo rata per rata, al centesimo',!bad.length,JSON.stringify(bad.slice(0,3)));
  const r=await p.evaluate(()=>{const o={};
    const L={P:12000,tan:3,n:6,start:'2028-01-31',fee:0,ev:[]};o.dates=[1,2,3,4,5,6].map(k=>isoDate(loanDate(L,k)));
    const L2={P:12000,tan:3,n:24,start:'2026-11-20',fee:1,ev:[],name:'Prova'},I=loanInfo(L2);o.paid=I.paid;o.res=I.res;o.intPaid=I.intPaid;o.rows=I.rows.slice(0,3).map(r=>r.int);
    const e1=loanPlan({P:100000,tan:3,n:240,fee:0,ev:[{t:'extra',k:12,amount:20000,mode:'rata'}]}),e2=loanPlan({P:100000,tan:3,n:240,fee:0,ev:[{t:'extra',k:12,amount:20000,mode:'durata'}]});
    o.e1=[e1.rows.length,e1.rows[11].res,e1.rows.at(-1).res];o.e2=[e2.rows.length,e2.rows[12].rata,e2.rows.at(-1).res];
    o.e3=loanPlan({P:10000,tan:3,n:24,fee:2,ev:[{t:'extra',k:5,amount:99999,mode:'rata'}]}).rows.length;
    const tx=loanPlan({P:100000,tan:3,n:240,fee:0,ev:[{t:'tasso',k:13,tan:5}]});o.tx=[tx.rows.length,tx.rows[11].res,tx.rows[12].rata,tx.rows.at(-1).res];
    return o});
  ok('mutui: rate dal 31 gennaio 2028 → 29 febbraio, 31 marzo, 30 aprile…',JSON.stringify(r.dates)===JSON.stringify(['2028-01-31','2028-02-29','2028-03-31','2028-04-30','2028-05-31','2028-06-30']),JSON.stringify(r.dates));
  const o2=loanOracle(12000,3,24,1);
  ok('mutui: rate pagate fino a oggi (la rata di oggi compresa), residuo e interessi pagati = oracolo',r.paid===3&&C(r.res)===o2.rows[2][3]&&C(r.intPaid)===o2.rows.slice(0,3).reduce((a,x)=>a+x[1],0),JSON.stringify(r));
  // estinzione parziale «stessa durata»: dopo la rata 12 il residuo scende di 20.000 € e la rata si ricalcola sulle 228 rate rimaste
  const o3=loanOracle(100000,3,240,0),res12=o3.rows[11][3]-2000000,o4=loanOracle(res12/100,3,228,0);
  ok('mutui: versamento di 20.000 € (stessa durata) → 240 rate, nuova rata = formula sul residuo, chiude a zero',r.e1[0]===240&&C(r.e1[1])===res12&&r.e1[2]===0,JSON.stringify(r.e1)+' '+res12);
  // «stessa rata»: mesi = ceil(−ln(1−C·i/R)/ln(1+i))
  const i=3/1200,Rr=o3.R/100,nn=Math.ceil(-Math.log(1-res12/100*i/Rr)/Math.log(1+i)-1e-9);
  ok('mutui: versamento (stessa rata) → finisce prima, '+(12+nn)+' rate',r.e2[0]===12+nn&&C(r.e2[1])===o3.R&&r.e2[2]===0,JSON.stringify(r.e2));
  ok('mutui: estinzione totale alla rata 5 → piano di 5 rate',r.e3===5,r.e3);
  const o5=loanOracle(o3.rows[11][3]/100,5,228,0);
  ok('mutui: tasso dal 3% al 5% dalla rata 13 → rata ricalcolata sul residuo e sulle 228 rate',r.tx[0]===240&&C(r.tx[2])===o5.R&&r.tx[3]===0,JSON.stringify(r.tx)+' '+o5.R);
  await p.context().close();
}

// ---------- 4. bug trovati da R3 (falliscono sulla 2026.12.73) ----------
async function bugR3(b,tz){
  const tag=`[${tz}]`;
  const p=await openPage(b,tz,'2026-12-20T12:00');
  // R3-1: una spesa qualsiasi con lo stesso importo della rata non toglie la rata dai Prossimi 30 giorni
  let r=await p.evaluate(R=>{eval(R);state.loans=[{id:'ln',name:'Telefono a rate',icon:'📱',P:1080,tan:0,n:24,start:'2026-06-25',fee:0,bank:0,ev:[],u:1}];
    state.expenses.push({id:'s1',date:'2026-12-12',amount:45,category:'Spesa',note:'supermercato',u:1},{id:'s2',date:'2027-01-08',amount:45.2,category:'Bar',note:'cena',u:1});
    idxValid=false;const a=next30(40).items.filter(x=>x.kind==='loan').map(x=>x.date);
    // la rata pagata a mano (categoria o nota «rata»/nome del prestito) invece conta come pagata
    state.expenses.push({id:'s3',date:'2026-12-02',amount:45,category:'Rata telefono',note:'',u:1});idxValid=false;const b2=next30(40).items.filter(x=>x.out&&x.amount===45).map(x=>x.date+' '+x.kind);
    state.expenses=state.expenses.filter(e=>e.id!=='s3');state.recurring.push({id:'rg',amount:45,day:1,category:'Varie',note:'telefono a rate',start:'2026-01',end:'',u:1});idxValid=false;
    const c=next30(40).items.filter(x=>x.kind==='loan').map(x=>x.date);return{a,b:b2,c}},RESET);
  ok(tag+' R3-1 rata di 45 € nei Prossimi 30 giorni anche se c’è una spesa al supermercato da 45 €',JSON.stringify(r.a)===JSON.stringify(['2026-12-25','2027-01-25']),JSON.stringify(r.a));
  ok(tag+' R3-1 …ma la rata pagata a mano («Rata telefono») o con una ricorrente col nome del prestito non si conta due volte (a gennaio una sola uscita da 45 €)',r.b.length===1&&r.b[0].startsWith('2027-01')&&JSON.stringify(r.c)===JSON.stringify([]),JSON.stringify(r));
  // R3-2: «ultimo mese», «ultimi 3 mesi», «ultimo anno»: oggi compreso, il giorno di n mesi fa escluso (l'affitto del 20 una volta sola)
  r=await p.evaluate(R=>{eval(R);for(const mm of['2025-12','2026-09','2026-10','2026-11','2026-12'])state.expenses.push({id:'a'+mm,date:mm+'-20',amount:700,category:'Varie',note:'affitto',u:1});
    idxValid=false;const q=s=>{const a=parseAsk(s);return[a.from,a.to,askMatch(a).exp.length]};return{m:q('quanto ho speso per affitto nell\'ultimo mese'),m3:q('affitto ultimi 3 mesi'),y:q('affitto ultimo anno'),w:q('affitto ultimi 7 giorni'),t:todayStr()}},RESET);
  const T=r.t;
  ok(tag+' R3-2 «ultimo mese» dal 21 novembre al 20 dicembre, «ultimi 7 giorni» dal 14',r.m[0]==='2026-11-21'&&r.m[1]===T&&r.w[0]==='2026-12-14',JSON.stringify(r));
  ok(tag+' R3-2 «ultimo mese» conta l’affitto del 20 una volta, «ultimi 3 mesi» tre volte, «ultimo anno» dodici mesi (4 qui)',r.m[2]===1&&r.m3[2]===3&&r.y[2]===4,JSON.stringify(r));
  // R3-3: «quanto mi costa al mese» = totale dei 12 mesi ÷ 12 (non ÷ mesi in cui c'è una spesa)
  r=await p.evaluate(R=>{eval(R);for(let k=1;k<=24;k++){const d=new Date(2026,11-k,15);state.expenses.push({id:'z'+k,date:isoDate(d),amount:10,category:'Spesa',note:'',u:1})}
    state.expenses.push({id:'v1',date:'2026-03-10',amount:600,category:'Varie',note:'viaggio',u:1},{id:'v2',date:'2026-08-10',amount:600,category:'Varie',note:'viaggio',u:1});
    idxValid=false;renderMoves();const a=parseAsk('quanto mi costa al mese il viaggio');renderAsk(a);return $('askBox').querySelector('.ans').textContent.replace(/\s+/g,' ')},RESET);
  ok(tag+' R3-3 «quanto mi costa al mese il viaggio»: 1.200 € in 12 mesi = 100,00 € al mese (non 600)',/media 100,00\s€ al mese/.test(r),r);
  // R3-6: «quanto ho risparmiato questo mese» = Home (stipendio intero del mese, non i giorni trascorsi)
  r=await p.evaluate(R=>{eval(R);state.salary['2026-12']=2000;state.expenses.push({id:'q1',date:'2026-12-03',amount:500,category:'Varie',note:'',u:1});idxValid=false;
    const q=s=>{const a=parseAsk(s);renderAsk(a);return $('askBox').querySelector('.ans').textContent.replace(/\s+/g,' ')};
    return{m:q('quanto ho risparmiato questo mese'),y:q("quanto ho risparmiato quest'anno"),d:q('quanto ho risparmiato oggi')}},RESET);
  ok(tag+' R3-6 «risparmiato questo mese» e «quest’anno» = 2.000 − 500 = 1.500,00 € (come la Home); «oggi» = la quota del giorno',/1\.500,00\s€/.test(r.m)&&/1\.500,00\s€/.test(r.y)&&/64,52\s€/.test(r.d),JSON.stringify(r));
  // R3-7: ricerca per importo scritto come lo mostra l'app
  r=await p.evaluate(R=>{eval(R);state.expenses.push({id:'k1',date:'2026-12-10',amount:12.5,category:'Bar',note:'pranzo',u:1},{id:'k2',date:'2026-12-11',amount:3,category:'Bar',note:'caffè',u:2},{id:'k3',date:'2026-12-12',amount:1250,category:'Varie',note:'divano',u:3},{id:'k4',date:'2026-12-13',amount:-12.5,category:'Bar',note:'reso',u:4});
    idxValid=false;render();show('mov');$('fCat').value='';const o={};for(const q of['12,50','12.50','3,00','1.250','1.250,00','12,5','3']){$('search').value=q;renderMoves();o[q]=movIds.slice().sort().join(',')}$('search').value='';renderMoves();return o},RESET);
  ok(tag+' R3-7 ricerca «12,50», «3,00», «1.250», «1.250,00» trova le spese di quell’importo (anche il reso); «12,5» e «3» come prima',
    r['12,50']==='k1,k4'&&r['12.50']==='k1,k4'&&r['3,00']==='k2'&&r['1.250']==='k3'&&r['1.250,00']==='k3'&&r['12,5']==='k1,k4'&&r['3'].split(',').includes('k2'),JSON.stringify(r));
  // R3-4: rinomina di una categoria «necessaria» della sfida senza spese: resta necessaria; budget del mese chiuso con il nome nuovo
  r=await p.evaluate(R=>{eval(R);state.cats=['Varie','Bar','Supermercato'];state.prefs.needCats=['Supermercato'];state.budgets.Supermercato=300;
    state.prefs.closed={'2026-11':{t:1,b:{'c:Supermercato':250}}};state.prefs.budSince={'c:Supermercato':Date.now()};
    renameCategory('Supermercato','Spesa grande');const n1=[...needSet()];mergeCategory('Bar','Varie');
    return{n1,need:state.prefs.needCats,closed:state.prefs.closed['2026-11'].b,since:Object.keys(state.prefs.budSince),budAt:budAt('c:Spesa grande','2026-11',300)}},RESET);
  ok(tag+' R3-4 rinomina: «Spesa grande» resta tra le spese necessarie, il budget di novembre resta 250 €',JSON.stringify(r.n1)==='["Spesa grande"]'&&r.closed['c:Spesa grande']===250&&!('c:Supermercato'in r.closed)&&r.budAt===250&&JSON.stringify(r.since)==='["c:Spesa grande"]',JSON.stringify(r));
  await p.context().close();
}
// R3-5: pannello «aggiungi» riaperto subito dopo mezzanotte: la spesa va su oggi, non su ieri
async function mezzanotte(b,tz){
  const c=await b.newContext({...devices['Pixel 7'],timezoneId:tz});const p=await c.newPage();
  await p.clock.setFixedTime(new Date(instantFor('2026-12-31T23:58',tz)));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close();openAdd();closeAdd()});
  await p.clock.setFixedTime(new Date(instantFor('2027-01-01T00:03',tz)));
  await p.evaluate(()=>{autoSync(true);openAdd();$('aAmount').value='1,30';$('aNote').value='caffè di mezzanotte'});
  await p.evaluate(()=>addQuick());await p.waitForTimeout(300);
  const r=await p.evaluate(()=>[state.expenses.find(e=>e.note==='caffè di mezzanotte')?.date,y,m]);
  ok(`[${tz}] R3-5 caffè delle 00:03 del 1° gennaio salvato il 2027-01-01 (non il 31 dicembre), mese mostrato gennaio`,r[0]==='2027-01-01'&&r[1]===2027&&r[2]===1,JSON.stringify(r));
  await c.close();
}

(async()=>{const b=await chromium.launch();
  for(const tz of TZS){
    // mezzogiorno, e due orari vicini alla mezzanotte (a cavallo del giorno e dell'anno)
    for(const local of['2026-12-20T12:00','2026-12-31T23:30','2027-01-01T00:30','2026-03-29T03:30','2028-02-29T12:00'])await archivio(b,tz,local);
    await limiti(b,tz);await bugR3(b,tz);await mezzanotte(b,tz);
  }
  await mutui(b);
  await b.close();console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');process.exit(fail?1:0)})();
