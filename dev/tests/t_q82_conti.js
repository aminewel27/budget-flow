// 2026.12.82 · esperto Q: contabilità. Conti rifatti da zero (modello scritto qui, non copiato dall'app) e confrontati con l'app, solo dati INVENTATI:
//  1) casi trovati al controllo 82  2) spese annuali su sequenze casuali: finestra = Piani = Home = riepilogo = Anno = Excel (formule comprese) = «Oggi puoi spendere»
//  3) ricorrenti (29-31, febbraio, ora legale, saltate, con fine), riporto, mutui e prestiti, conti e debiti, obiettivi, stipendi e proiezione, 30 giorni a fine anno.
// Uso: node dev/tests/t_q82_conti.js   (APP=percorso/index.html per un'altra copia · NS=quante sequenze · S0=prima sequenza)
const path=require('path');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),NS=+process.env.NS||40,S0=+process.env.S0||100;
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g)?.slice(0,900)+' atteso '+JSON.stringify(w)?.slice(0,400)));if(!c)fail++};
const zero=(n,x)=>{console.log((x.length?'FAIL':'OK  ')+' '+n+(x.length?`  → ${x.length} differenze: `+JSON.stringify(x.slice(0,2)).slice(0,1500):''));if(x.length)fail++};
(async()=>{
  // bypassCSP: solo per ricalcolare qui le formule del foglio Excel
  const b=await chromium.launch(),c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT',bypassCSP:true}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  const at=t=>p.clock.setFixedTime(new Date(t));await at('2026-12-20T10:00:00+01:00');
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(900);
  await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close();globalThis.RST=()=>{Object.assign(state,{expenses:[],incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],goalMoves:[],loans:[],debts:[],accounts:[],transfers:[],cats:['Spesa','Casa','Bar'],salary:{},tomb:{}});state.prefs={};idxValid=false;const t=new Date();y=t.getFullYear();m=t.getMonth()+1;year=y};
 globalThis.RND=s=>n=>{s=(s*1103515245+12345)%2147483648;return Math.floor(s/65536)%n};globalThis.c2=v=>Math.round((v+(v<0?-1e-9:1e-9))*100)/100;globalThis.DM=(Y,M)=>[31,Y%4?28:Y%100?29:Y%400?28:29,31,30,31,30,31,31,30,31,30,31][M-1];globalThis.K=(Y,M,D)=>`${Y}-${String(M).padStart(2,'0')}`+(D?`-${String(D).padStart(2,'0')}`:'');
 const Z=globalThis.Z={};Z.tk=ms=>new Promise(r=>setTimeout(r,ms));
 Z.ix=k=>+k.slice(0,4)*12+ +k.slice(5,7)-1;Z.ky=i=>Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
 // MODELLO: e={A,P,D,rin,S,at,vis}
 Z.q=(e,m)=>{if(m<e.vis)return{q:0,r:0,live:0};let{P,D}=e,on=e.S!=null&&m>=e.at;
   if(m>D){if(!e.rin)return{q:0,r:e.A,live:0};while(m>D){P=D;D+=e.rin}on=false}
   if(!on)return m<=P?{q:0,r:0,live:1}:{q:e.A/(D-P),r:e.A*(m-P)/(D-P),live:1};
   const f=Math.max(P+1,e.at),k=D-f+1,qq=(e.A-e.S)/k;return m<f?{q:0,r:e.S,live:1}:{q:qq,r:e.S+qq*(m-f+1),live:1}};
 Z.tot=(M,m)=>{let q=0,r=0,n=0;for(const e of M){const x=Z.q(e,m);if(x.live){q+=Math.round(x.q*100+1e-7)/100;r+=Math.round(x.r*100+1e-7)/100;n++}}return[q,r,n].map(v=>Math.round(v*100)/100)};
 Z.dlg=async(open,f)=>{const pr=open();const set=(id,v)=>{if(v===undefined)return;$(id).value=v;$(id).dispatchEvent(new Event('input',{bubbles:true}))};
   for(const k in f)set(k,f[k]);const calc=$('annCalc').textContent.replace(/\s+/g,' '),vals=[$('annDate').value,$('annDue').value,$('annSaved').value,$('annRin').value,$('annAmt').value];choose.t=-1e9;$('pickBtns').querySelector('.primary').click();let fin=0;pr.then(()=>fin=1);for(let i=0;i<300&&!fin&&!$('pickDlg').open;i++)await Z.tk(2);await Z.tk(2);
   if(!fin&&$('pickDlg').open){const m=$('pickDlg').textContent.slice(0,0)+[...document.querySelectorAll('#pickDlg .err,#pickDlg [aria-invalid=true]')].map(x=>x.id+x.textContent).join();choose.t=-1e9;$('pickBtns').lastChild.click();await pr;return{err:m||'aperta',calc}}
   await pr;return{calc,vals}};
});

  // ---------- 1. casi trovati al controllo 82 ----------
  const S1=(an,ex=[])=>p.evaluate(([an,ex])=>{RST();state.expenses=ex.map(([id,date,amount,category,note])=>({id,date,amount,category,note,u:1}));state.cats=['Auto','Casa','Assicurazione auto'];state.prefs={annual:an};idxValid=false;save();show('budget');render()},[an,ex]);
  const V={id:'v',name:'Assicurazione',amount:600,month:11,cat:'Auto',from:'2026-12',paid:'2026-11-10',start:'2027-11',len:12},tot=()=>p.evaluate(()=>$('annTot').textContent.replace(/\s/g,' '));
  await at('2027-11-20T10:00:00+01:00');await S1([V,{...V,id:'n',amount:660,from:'2027-12',paid:'2027-11-15',start:'2028-11'}]);
  eq('ultimo mese della vecchia + spesa nuova: «poi» è solo la quota nuova',await tot(),'50,00 € questo mese, poi 55,00 € al mese · 600,00 € recuperati');
  await at('2026-12-20T10:00:00+01:00');await S1([V,{...V,id:'n',paid:'2027-02-10',from:'2027-03',len:9,amount:900}]);
  eq('spesa in programma a febbraio: si dice da quale mese',await tot(),'50,00 € questo mese, da marzo 2027 150,00 € al mese · 50,00 € recuperati');
  // «già recuperato» scritto a dicembre, scadenza cambiata a marzo: le quote già passate restano
  await S1([]);await p.evaluate(()=>Z.dlg(()=>openAnnual(null),{annName:'Polizza',annAmt:'600',annDate:'2026-09-10',annDue:'2027-08',annSaved:'150',annCat:'Auto'}));await at('2027-03-10T10:00:00+01:00');
  eq('scadenza spostata: 150 € di dicembre + le quote dei mesi passati restano',await p.evaluate(async()=>{render();const a=annMonth(2027,3).acc,d=await Z.dlg(()=>openAnnual(annList()[0].id),{annDue:'2027-12'}),m=annMonth(2027,3);return[a,m.q,m.acc,annMonth(2027,12).acc,/Hai già recuperato/.test(d.calc)]}),[350,34.62,288.46,600,false]);
  // spesa che si rinnova (scelto): la finestra dice le cifre del periodo di adesso, come Piani
  await S1([{...V,rin:12,paid:'2025-11-10',from:'2025-12',start:'2026-11'}]);
  eq('rinnovata: finestra = Piani',await p.evaluate(async()=>{const d=await Z.dlg(()=>openAnnual('v'),{});return[/da dicembre 2026 a novembre 2027: 50,00 € al mese\. Con questo mese ne hai recuperati 200,00 €/.test(d.calc),/finito/.test(d.calc),annualInfo(annList()[0]).acc]}),[true,false,200]);
  await S1([{...V,start:'2027-01',month:1,len:2}]);
  eq('«già recuperato» scritto dopo la fine: il conto nella finestra torna',await p.evaluate(async()=>(await Z.dlg(()=>openAnnual('v'),{annSaved:'36'})).calc.replace(/^.*?2027(?=\d)/,'')),'600,00 € ÷ 2 = 300,00 € al mese. Il periodo è già finito.');
  await at('2026-12-20T10:00:00+01:00');
  // consiglio «arriva una volta l'anno» per una spesa già tra le annuali
  const Y=[['e0','2025-02-10',600,'Auto','Assicurazione auto'],['e1','2026-02-10',620,'Auto','Assicurazione auto']],B={...V,name:'Assicurazione auto',from:'2026-03',paid:'2026-02-12',start:'2027-01',month:1,len:11};
  for(const[n,a,w]of[['nessuna annuale: il consiglio c’è',[],1],['pagata a febbraio, fino a gennaio',[B],0],['durata 6 mesi',[{...B,start:'2026-08',month:8,len:6}],0],['collegata a quella dell’anno prima',[{...B,lastId:'e0',paid:'2025-02-10',from:'2025-03',start:'2026-01'}],0],['un’altra spesa vicina nella stessa categoria',[{...B,name:'Bollo'}],1]]){await S1(a,Y);
    eq('consiglio «una volta l’anno» · '+n,await p.evaluate(()=>{hrGen++;return buildTips().filter(x=>/^yr/.test(x.id)).length}),w)}
  await S1([{...V,cat:'Casa'}],[['x','2026-11-10',600,'Casa','Allianz']]);eq('nota diversa ma stesso giorno, categoria e importo: è la spesa annuale',await p.evaluate(()=>annIds().has('x')),true);
  // foglio Excel: il totale è quello di Piani, le finite non contano
  await S1([V,{...V,id:'f',name:'Finita',paid:'2025-11-10',from:'2025-12',start:'2026-11'}]);
  eq('Excel: totale = Piani e Home',await p.evaluate(async()=>{const R=(await xlBook()).sheets.find(x=>x.name==='Spese annuali').rows,t=R.find(r=>r&&/^Totale/.test(r[0]?.v||'')),A=annMonth(2026,12);return[t[2].v===A.amount,t[6].v===A.acc,t[6].v]}),[true,true,50]);

  // ---------- 2. spese annuali: sequenze casuali contro il modello ----------
{const ky=i=>Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
const near=(a,b,t=.011)=>Math.abs(a-b)<=t;let bad={},nb=0,steps=0;
const B=(k,d)=>{nb++;(bad[k]=bad[k]||[]).push(d)};
for(let s=S0;s<S0+NS;s++){let sd=s*7919;const R=n=>{sd=(sd*1103515245+12345)%2147483648;return Math.floor(sd/65536)%n};
  let cm=2026*12+R(12);const setM=async(i,d=15)=>{await p.clock.setFixedTime(new Date(`${Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}-${String(d).padStart(2,"0")}T10:00:00+01:00`))};await setM(cm);
  await p.evaluate(()=>{Object.assign(state,{expenses:[],incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],loans:[],debts:[],accounts:[],transfers:[],cats:['Auto','Spesa'],salary:Object.fromEntries([...Array(120)].map((_,i)=>[Z.ky(2024*12+i),2000]))});state.prefs={};state.stamps={};Z.M=[];idxValid=false;const t=todayStr().slice(0,7).split('-');y=+t[0];m=+t[1];year=y;save();render()});
  const log=[];const n0=6+R(8);
  for(let j=0;j<n0;j++){steps++;const op=R(10),r=await (async()=>{
    if(op<3){ // aggiungi, collegata o no
      const P=cm-(R(3)?R(9):0),D=P+1+R(R(3)?14:36),A=[600,650,99.99,1,0.07,1234.56,480,100][R(8)],link=R(3)>0,S=R(5)<3?null:Math.round(A*R(101))/100,rin=R(4)?0:[3,6,12][R(3)],day=ky(P)+'-'+String(1+R(28)).padStart(2,'0');
      return p.evaluate(async a=>{const id='e'+Math.random().toString(36).slice(2);const nm='V'+Z.M.length+'x'+id.slice(0,4);if(a.link){state.expenses.push({id,date:a.day,amount:a.A,category:nm,note:nm,u:1});if(!state.cats.includes(nm))state.cats.push(nm);idxValid=false}
        const f={annName:nm,annAmt:numIn(a.A),annDate:a.day,annDue:Z.ky(a.D),annSaved:a.S==null?'':String(a.S).replace('.',','),annRin:a.rin?String(a.rin):'',annCat:nm};
        const L0=annList().length;const x=await Z.dlg(()=>a.link?annFromExpenses([state.expenses.find(e=>e.id===id)]):openAnnual(null),f);
        const exp=a.D<a.cm&&!a.rin;if(annList().length>L0)Z.M.push({id:annList()[L0].id,ex:a.link?id:null,day:a.day,A:a.A,P:a.P,D:a.D,rin:a.rin,S:a.S,at:a.S==null?null:a.cm,vis:a.S==null?a.P+1:a.cm});return{op:'add',a,x,refused:annList().length===L0,exp}},{P,D,A,link,S,rin,day,cm})}
    if(op<6){ const v={amt:R(3)?null:[700,33.33,1000][R(3)],due:R(3)?null:1+R(14),day:R(4)?null:R(5),rin:R(4)?null:[0,12,6][R(3)],S:R(4)?null:['',0,50][R(3)],i:R(99),none:R(3)===0};
      return p.evaluate(async([v,cm])=>{if(!Z.M.length)return{op:'niente'};const e=Z.M[v.i%Z.M.length],N={...e},f={};
        if(!v.none){if(v.amt){N.A=v.amt;f.annAmt=numIn(v.amt)}if(v.day!=null){N.P=e.P-v.day;N.day=Z.ky(N.P)+'-0'+(1+v.day);f.annDate=N.day}if(v.due!=null){N.D=N.P+v.due;f.annDue=Z.ky(N.D)}if(v.rin!=null){N.rin=v.rin;f.annRin=v.rin?String(v.rin):''}if(v.S!=null)f.annSaved=String(v.S)}
        const w=[];for(let i=24000;i<24600;i+=1)if(i>cm-40&&i<cm+40)w.push(annMonth(Math.floor(i/12),i%12+1));
        const x=await Z.dlg(()=>openAnnual(e.id),f);if(x.err)return{op:'mod',refused:1,v,x};
        // modello del «già recuperato»: non toccato = resta dal mese in cui era stato scritto
        const oS=e.S,nS=f.annSaved===undefined?oS:f.annSaved===''?null:+f.annSaved;
        if(nS==null){N.S=null;N.at=null;N.vis=N.P+1}else if(nS===oS){N.vis=Math.min(e.vis,e.at)}else{N.S=nS;N.at=cm;N.vis=oS==null?Math.min(N.P+1,cm):Math.min(e.vis,cm)}
        Object.assign(e,N);let same=null;if(v.none){let k=0;same=true;for(let i=24000;i<24600;i++)if(i>cm-40&&i<cm+40)if(JSON.stringify(annMonth(Math.floor(i/12),i%12+1))!==JSON.stringify(w[k++]))same=false}
        return{op:'mod',v,x,same,e:{...e}}},[v,cm])}
    if(op<8){const d=1+R(5);cm+=d;await setM(cm,1+R(28));return p.evaluate(()=>{const t=todayStr().slice(0,7).split('-');y=+t[0];m=+t[1];year=y;sel=undefined;idxValid=false;render();return{op:'tempo '+todayStr()}}).catch(async()=>p.evaluate(()=>{const t=todayStr().slice(0,7).split('-');y=+t[0];m=+t[1];year=y;idxValid=false;render();return{op:'tempo '+todayStr()}}))}
    if(op===8){const g=R(7)-3;return p.evaluate(async([g,i])=>{const L=Z.M.filter(e=>e.ex&&state.expenses.some(x=>x.id===e.ex));if(!L.length)return{op:'niente'};const e=L[i%L.length],x=state.expenses.find(z=>z.id===e.ex);const nd=Z.ky(Z.ix(x.date)+g)+'-'+x.date.slice(8);
       const fol=x.date===e.day;openEdit(x.id);$('eDate').value=nd;saveExpense();await Z.tk(5);const nP=Z.ix(nd);if(fol&&nP<e.D){e.P=nP;e.day=nd;if(e.S==null)e.vis=nP+1}return{op:'sposta',nd,fol,e:{...e}}},[g,R(99)])}
    return p.evaluate(async i=>{const L=Z.M.filter(e=>e.ex&&state.expenses.some(x=>x.id===e.ex));if(!L.length)return{op:'niente'};const e=L[i%L.length];state.expenses=state.expenses.filter(z=>z.id!==e.ex);idxValid=false;save();render();return{op:'elimina spesa'}},R(99))})();
    log.push(JSON.stringify(r).slice(0,420));const W=k=>`seme ${s} passo ${j} :: ${log.slice(-3).join(' | ')} :: ${k}`;
    if(r.op==='add'&&r.refused!==!!r.exp)B('aggiunta rifiutata?',W(''));if(r.same===false)B('riapri e salva senza toccare cambia i conti',W(''));
    const q=await p.evaluate(async([cm,xl])=>{const o={};const t=x=>x.textContent.replace(/[\s\u00a0]+/g,' ').trim(),num=s=>+s.replace(/[^\d,-]/g,'').replace(',','.');o.mod=[];
      for(let i=cm-30;i<cm+40;i++){const a=annMonth(Math.floor(i/12),i%12+1),w=Z.tot(Z.M,i);if(Math.abs(a.q-w[0])>.011*Math.max(1,Z.M.length)||Math.abs(a.acc-w[1])>.011*Math.max(1,Z.M.length)||(a.n!==w[2]))o.mod.push([Z.ky(i),[a.q,a.acc,a.n],w])}
      o.lim=annList().filter(a=>{for(let i=cm-30;i<cm+60;i++){const I=annualInfo(a,i);if(I.acc<0||I.acc>a.amount+.001||I.quota<0||(!a.rin&&i>I.end&&I.quota))return true}return false}).length;
      const w=Z.tot(Z.M,cm);o.w=w;const A=dailyAllowance(),sp=state.expenses.filter(e=>Z.ix(e.date)===cm).reduce((s,e)=>s+e.amount,0);o.av=[A.avail,Math.round((2000-sp-w[0])*100)/100];
      show('dash');render();o.home=$('heroAnn').hidden?null:$('heroAnnT').textContent.match(/([\d.]+,\d\d)/g).map(num);
      const S=monthSummary(Math.floor(cm/12),cm%12+1);o.sum=S.ann?S.ann.q:0;
      show('budget');render();o.pi=[...document.querySelectorAll('#annList .annRow')].map(r=>t(r));o.tot=t($('annTot'));
      o.next=Z.tot(Z.M,cm+1)[0];
      show('anno');render();const h=[...document.querySelectorAll('#annualTable tr')].map(r=>[...r.children].map(t)),ci=h[0].indexOf('Accantonato');o.anno=ci<0?null:h.slice(1,13).map(r=>r[ci]==='—'?0:num(r[ci]));o.annoW=[...Array(12)].map((_,i)=>{const k=Math.floor(cm/12)*12+i;return k<=cm?Z.tot(Z.M,k)[0]:0});
      o.tips=buildTips().map(x=>x.id).filter(x=>/^(ann|yr)/.test(x));o.n30=next30().items.filter(x=>x.kind==='annual').length;
      o.win=[];for(const a of annList()){const pr=openAnnual(a.id);o.win.push([a.name,t($('annCalc')),[$('annDate').value,$('annDue').value]]);$('pickBtns').lastChild.click();await pr;await Z.tk(1);const I=annualInfo(a);o.win[o.win.length-1].push([euro(I.q),euro(I.acc),I.first<=cm,I.done,!!a.rin&&cm>Z.ix(a.start),I.s0].map(x=>typeof x==='string'?x.replace(/[\s\u00a0]+/g,' '):x))}
      if(xl&&annList().length){const bk=await xlBook(),sh=bk.sheets.find(x=>x.name==='Spese annuali');const R=sh.rows,cell={};const f={ROUND:(v,n)=>Math.round((v+1e-9)*10**n)/10**n,MAX:Math.max,MIN:Math.min};o.xl=[];
        for(let r=4;R[r]&&R[r][0]&&!/^Totale/.test(R[r][0].v);r++){const row=R[r];const ev=c=>{const x=row[c];if(!x.f)return +x.v||0;const js=x.f.replace(/([A-Z])(\d+)/g,(m,l)=>'('+ev(l.charCodeAt(0)-65)+')');return Function('ROUND','MAX','MIN','return '+js)(f.ROUND,f.MAX,f.MIN)};for(const c of[4,6,7])if(Math.abs(ev(c)-row[c].v)>.0101)o.xl.push([row[0].v,c,row[c].v,row[c].f,ev(c)])}
        const tr=R.findIndex(r=>r&&r[0]&&/^Totale/.test(r[0].v));o.xq=R[tr+2][2].v}
      return o},[cm,j===n0-1&&s%3===0]).catch(e=>({exc:e.message}));
    if(q.exc){B('eccezione',W(q.exc));continue}
    if(q.mod.length)B('modello',W(JSON.stringify(q.mod.slice(0,2)))+` tot ${q.mod.length}`);if(q.lim)B('limiti',W(''));
    if(!near(q.av[0],q.av[1],.05))B('oggi puoi spendere',W(q.av));if(q.home?!near(q.home[0],q.w[0],.05)||!near(q.home[1],q.w[1],.05):q.w[0]>.05)B('home',W([q.home,q.w]));if(!near(q.sum,q.w[0],.05))B('riepilogo',W([q.sum,q.w]));
    if(q.anno?q.anno.some((v,i)=>!near(v,q.annoW[i],.05)):q.w[2])B('anno',W(JSON.stringify([q.anno,q.annoW])));if(q.tips.length||q.n30)B('consigli',W(q.tips));
    if(q.xl&&(q.xl.length||!near(q.xq,q.w[0],.05)))B('excel',W(JSON.stringify([q.xl,q.xq,q.w])));
    const mt=q.tot.match(/([\d.]+,\d\d) € questo mese, poi ([\d.]+,\d\d)/);if(mt&&!near(+mt[2].replace('.','').replace(',','.'),q.next,.05))B('totale Piani «poi»',W(q.tot+' vero '+q.next));
    for(const[nm,tx,vv,I]of q.win){const has=tx.includes(I[0]+' al mese')||I[0]==='0,00 €';if(!has&&!I[3])B('finestra quota',W(nm+' '+tx+JSON.stringify([vv,I])));else if(I[2]&&!I[3]&&/Con questo mese/.test(tx)&&!tx.includes('recuperati '+I[1]))B('finestra recuperato',W(nm+' '+tx+JSON.stringify([vv,I])));if(I[4]&&!I[3]&&/finito/.test(tx))B('finestra rinnovata «finito»',W(tx+JSON.stringify(I)))}
    if(q.pi.some(x=>/da pagare|copert|scade|previst|NaN|undefined/i.test(x)))B('testi',W(q.pi.join()));
  }}

  for(const k in bad)zero('sequenze casuali · '+k,bad[k]);console.log(`${nb?'FAIL':'OK  '} ${steps} passi confrontati`)}
  await at('2026-12-20T10:00:00+01:00');
  {const r=await p.evaluate(async()=>{const bad=[];let sd=5;const R=n=>{sd=(sd*1103515245+12345)%2147483648;return Math.floor(sd/65536)%n};const T=ms=>new Promise(r=>setTimeout(r,ms));const cm=2026*12+11;let n=0;
 Object.assign(state,{expenses:[],recurring:[],groups:[],budgets:{},goals:[],cats:['Auto','Altro']});
 for(let t=0;t<120;t++){const from=cm-R(14),a={id:'v'+t,name:'V',amount:[600,99.99,1][R(3)],month:1+R(12),cat:'Auto',from:idxYm(from)};const ver=R(4);state.expenses=[];
  if(ver>0){const s=from+R(18);a.start=idxYm(s);a.month=s%12+1}
  if(ver>1&&R(2)){a.saved=R(2)?0:Math.round(a.amount*R(101))/100;a.savedFor=a.start;if(R(2)&&a.saved)a.savedAt=idxYm(Math.min(cm,from+R(4)))}
  if(ver>1&&R(2)){a.lastId='L';state.expenses.push({id:'L',date:idxYm(ymIdx(a.start)-R(13))+'-10',amount:a.amount,category:'Auto',note:'',u:1})}
  if(ver===3){const P=ymIdx(a.start)-1-R(13);a.paid=idxYm(P)+'-10';a.len=ymIdx(a.start)-P;a.from=idxYm(P+1+(R(3)?0:0));if(a.savedAt&&a.savedAt<a.from)a.savedAt=a.from;if(R(3)===0)a.per=[6,12][R(2)];if(R(4)===0)a.was={to:idxYm(P),month:a.month,start:a.start,from:a.from};if(a.lastId)state.expenses[0].date=a.paid}
  if(!ANN_OK(a))continue;n++;idxValid=false;const n0=JSON.stringify(a);state.prefs={annual:normalize({prefs:{annual:[JSON.parse(n0)]}}).prefs.annual};annMigrate();
  const snap=()=>{const o=[];for(let i=cm-40;i<cm+50;i++){const x=annMonth(Math.floor(i/12),i%12+1);o.push([idxYm(i),x.q,x.acc])}return o};const s1=snap(),A=annList()[0],E=ymIdx(annualInfo(A,cm-0>annEnd(A)?annEnd(A):cm).due);
  // legge: dopo la scadenza niente; quote non negative; alla scadenza recuperata per intero
  let sumq=0;for(const[k,q,acc]of s1){if(q<0||acc<0||acc>a.amount+.001)bad.push(['lim',n0,k,q,acc]);if(ymIdx(k)>E&&(q||acc))bad.push(['dopo',n0,k]);if(ymIdx(k)===E&&Math.abs(acc-a.amount)>.001)bad.push(['fine',n0,k,acc]);sumq+=q}
  if(!(A.saved>0)&&A.savedAt===undefined&&Math.abs(sumq-a.amount)>.2)bad.push(['somma',n0,sumq,JSON.stringify(A)]);
  show('budget');render();if(/undefined|NaN/.test($('annList').textContent))bad.push(['testo',n0]);
  const pr=openAnnual(A.id);choose.t=-1e9;$('pickBtns').querySelector('.primary').click();let f=0;pr.then(()=>f=1);for(let i=0;i<200&&!f&&!$('pickDlg').open;i++)await T(1);await T(1);if(!f){bad.push(['non si salva',n0,JSON.stringify(A)]);choose.t=-1e9;$('pickBtns').lastChild.click();await pr;continue}
  const s2=snap();const d=s2.findIndex((x,i)=>JSON.stringify(x)!==JSON.stringify(s1[i]));if(d>=0)bad.push(['riapri/salva cambia',n0,JSON.stringify(A),JSON.stringify(annList()[0]),s1[d],s2[d]]);
 }return{n,bad}});zero(`${r.n} voci delle versioni 75–81: limiti, somma, dopo la fine zero, riapri e salva non cambia niente`,r.bad)}

  // ---------- 3. gli altri calcoli ----------
// 1 ricorrenti a varie date
const T=['2026-12-20T10:00:00+01:00','2026-12-31T23:30:00+01:00','2027-01-01T00:30:00+01:00','2027-02-28T12:00:00+01:00','2028-02-29T00:10:00+01:00','2027-03-28T03:30:00+02:00','2027-03-28T01:30:00+01:00','2026-10-25T02:30:00+01:00','2027-04-30T23:59:00+02:00','2027-06-15T10:00:00+02:00'];
for(const t of T){await at(t);const r=await p.evaluate(td=>{const bad=[];if(todayStr()!==td)bad.push(['oggi',todayStr(),td]);const R=RND(77+td.length+ +td.slice(5,7)*31+ +td.slice(8));
  for(let k=0;k<12;k++){RST();const cur=td.slice(0,7),ex=new Map(),rs=[];let left=0;const up=[];
   for(let i=0;i<4;i++){const day=[29,30,31,1,1+R(31)][R(5)],si=+cur.slice(0,4)*12+ +cur.slice(5)-1-R(20)+3,s=K(Math.floor(si/12),si%12+1),ei=si+R(20),end=R(2)?K(Math.floor(ei/12),ei%12+1):'';const am=(1+R(9999))/100;
     const r={id:'r'+i,amount:am,category:'Casa',note:'n'+i,day,start:s,...(end?{end}:{})};rs.push(r);state.recurring.push(r);
     for(let q=si;q<si+60;q++){const Y=Math.floor(q/12),M=q%12+1,mk=K(Y,M);if(end&&mk>end)break;const dt=K(Y,M,Math.min(day,DM(Y,M)));const id=`r_r${i}_${mk}`;if(R(8)===0){state.tomb[id]=1;continue}if(dt<=td)ex.set(id,dt+'|'+am);else{if(mk===cur)left+=am;up.push([dt,am])}}}
   applyRecurring();idxValid=false;const got=new Map(state.expenses.map(e=>[e.id,e.date+'|'+e.amount]));const n1=state.expenses.length;applyRecurring();if(state.expenses.length!==n1)bad.push(['doppioni']);
   if(JSON.stringify([...got].sort())!==JSON.stringify([...ex].sort()))bad.push(['generate',rs,[...got].filter(([k,v])=>ex.get(k)!==v),[...ex].filter(([k,v])=>got.get(k)!==v)]);
   if(Math.abs(recLeft()-left)>.005)bad.push(['recLeft',recLeft(),left]);
   const lim=new Date(Date.UTC(+td.slice(0,4),+td.slice(5,7)-1,+td.slice(8)+30)).toISOString().slice(0,10),w=up.filter(x=>x[0]<=lim).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:b[1]-a[1]),g=next30().items.filter(x=>x.kind==='rec').map(x=>[x.date,x.amount]);
   if(JSON.stringify(w)!==JSON.stringify(g))bad.push(['next30',w,g])}
  return bad},t.startsWith('2028')?'2028-02-29':t.slice(0,10));zero('ricorrenti '+t.slice(0,16),r)}
await at('2026-12-20T10:00:00+01:00');
// 2 riporto
zero('riporto',await p.evaluate(()=>{const bad=[],R=RND(9);for(let k=0;k<150;k++){RST();const g=R(2);if(g){state.groups=[{id:'g1',name:'G',budget:0,order:1,u:1}];state.catGroup={Spesa:'g1',Bar:'g1'}}
  const id=g?'g:g1':'c:Spesa',base=50+R(300),cap=1+R(3),mo=R(2)?'a':'as',fm=1+R(12),fy=R(3)?2026:2025,hist={};if(g)state.groups[0].budget=base;else state.budgets.Spesa=base;
  state.prefs={carry:{[id]:{m:mo,cap,from:K(fy,fm)}},closed:{}};const sp={};
  for(let M=1;M<=12;M++){const a=R(base*2*100)/100;sp[M]=a;state.expenses.push({id:'a'+M,date:K(2026,M,1+R(28)),amount:a,category:'Spesa',note:'',u:1});if(g){const z=R(50);sp[M]=c2(a+z);state.expenses.push({id:'b'+M,date:K(2026,M,5),amount:z||.01,category:'Bar',u:1});if(!z)sp[M]=c2(a+.01)}
    if(M<12&&R(3)===0){hist[M]=30+R(300);state.prefs.closed[K(2026,M)]={b:{[id]:hist[M]}}}}
  idxValid=false;let c=0;for(let M=1;M<=12;M++){const act=fy<2026||M>=fm;const w=c2(c);const got=carryOf(id,base,2026,M),bb=hist[M]||base;if(Math.abs(got-w)>.011)bad.push([M,got,w,id,mo,cap]);const e=effB(id,base,2026,M);if(Math.abs(e-Math.max(0,bb+w))>.011)bad.push(['eff',M,e,bb+w]);
    if(act){let l=bb+c-sp[M];if(mo==='a'&&l<0)l=0;c=Math.min(cap*bb,Math.max(-cap*bb,l))}}
  if(carryOf(id,base,2027,1))bad.push('gennaio')}return bad}));
// 3 mutui
zero('mutui',await p.evaluate(()=>{const bad=[],R=RND(4);for(let k=0;k<300;k++){const P=[1000,150000,99999.99,12345.67,500][R(5)],tan=[0,0,3.25,1.999,8.9,15,.1][R(7)],n=[1,2,12,60,240,360][R(6)],ev=[];
   if(R(2))for(let j=0;j<1+R(3);j++){const t=['extra','tasso','extra','saldo'][R(4)],kk=1+R(n);if(ev.some(e=>e.k===kk))continue;ev.push(t==='extra'?{t,k:kk,amount:1+R(Math.floor(P*.4)),mode:R(2)?'durata':'rata'}:t==='tasso'?{t,k:kk,tan:R(80)/10}:{t,k:kk,res:R(Math.floor(P*.5))+10})}
   const pl=loanPlan({P,tan,n,ev,fee:1.5});if(pl.err){bad.push(['err',P,tan,n,ev,pl.err]);continue}
   // conto indipendente in centesimi, dalla definizione
   let res=Math.round(P*100),t=tan,end=n,q=null;const pay=(C,m)=>{if(m<=0)return C;const i=t/1200;return i?Math.round(C*i/(1-Math.pow(1+i,-m))):Math.round(C/m)};q=pay(res,end);let i=0;
   for(let kk=1;res>0;kk++){for(const e of ev)if(e.t==='tasso'&&e.k===kk){t=e.tan;q=pay(res,end-kk+1)}const int=Math.round(res*t/1200+1e-7);let cap=q-int;if(kk>=end||cap>=res)cap=res;const r=pl.rows[kk-1];
     if(!r){bad.push(['corto',P,tan,n,ev]);break}if(Math.abs(r.int*100-int)>1.01||Math.abs(r.cap*100-cap)>2.01||Math.abs(r.rata*100-cap-int)>2.01){bad.push(['riga',kk,P,tan,n,ev,r,int,cap,q]);break}
     cap=Math.round(r.cap*100);res-=cap;for(const e of ev)if(e.k===kk&&e.t==='extra'&&res>0){const a=Math.min(res,e.amount*100);res-=a;if(res>0){if(e.mode==='durata'){let x=res,m=0;while(x>0&&m<2000){x=x*(1+t/1200)-q;m++}  end=kk+m-(x>-.6&&x<=0&&0);globalThis._d=1}else q=pay(res,end-kk)}}
     for(const e of ev)if(e.k===kk&&e.t==='saldo'){res=e.res*100;q=pay(res,Math.max(1,end-kk))}
     if(Math.abs(Math.round(r.res*100)-res)>.5){bad.push(['residuo',kk,r.res,res/100,P,tan,n,ev]);break}i=kk;if(kk>1300)break}
   if(pl.rows.length&&pl.rows[pl.rows.length-1].res!==0)bad.push(['fine',P,tan,n,ev]);if(Math.abs(i-pl.rows.length)>1)bad.push(['numero rate',i,pl.rows.length,P,tan,n,ev]);
   const tot=pl.rows.reduce((s,r)=>s+Math.round(r.cap*100)+Math.round(r.extra*100)+Math.round(r.adj*100),0);if(tot!==Math.round(P*100))bad.push(['somma capitale',tot/100,P,ev]);
   const L={P,tan,n,start:K(2026-R(3),1+R(12),[28,29,30,31,5][R(5)]),fee:1.5,ev};const I=loanInfo(L);let pd=0;const[Y,M,D]=L.start.split('-').map(Number);for(let kk=1;kk<=pl.rows.length;kk++){const z=Y*12+M-1+kk-1,yy=Math.floor(z/12),mm=z%12+1;const dt=K(yy,mm,Math.min(D,DM(yy,mm)));if(isoDate(loanDate(L,kk))!==dt){bad.push(['data',kk,dt]);break}if(dt<='2026-12-20')pd++}if(I.paid!==pd)bad.push(['pagate',I.paid,pd]);
  }return bad}));
// 4 conti, debiti
zero('conti e debiti',await p.evaluate(()=>{const bad=[],R=RND(12);for(let k=0;k<80;k++){RST();const A=['a','b'].map(id=>({id,name:id,initial:R(100000)/100-300,since:K(2026,1+R(8),1+R(28)),order:1,u:1}));state.accounts=A;const mv=[];
   const d=()=>K(2026+(R(9)===0),1+R(12),1+R(28)),am=()=>(1+R(50000))/100,ac=()=>['a','b',''][R(3)];
   for(let i=0;i<20;i++){const t=R(4),D=d(),x=am();if(t===0){const a=ac();state.expenses.push({id:'e'+i,date:D,amount:x,category:'Spesa',u:1,...(a?{acc:a}:{})});mv.push([a,D,-x])}
    if(t===1){const a=ac();state.incomes.push({id:'i'+i,date:D,amount:x,category:'',u:1,...(a?{acc:a}:{})});mv.push([a,D,x])}
    if(t===2){const f=R(2)?'a':'b',g=f==='a'?'b':'a';state.transfers.push({id:'t'+i,date:D,amount:x,from:f,to:g,u:1});mv.push([f,D,-x],[g,D,x])}
    if(t===3){const a=ac(),s=R(2),dr=R(2)?'me':'they',S=d(),a2=ac();state.debts.push({id:'d'+i,person:['Ada','ada','Leo'][R(3)],dir:dr,amount:x,date:D,note:'',acc:a,settled:s?S:'',settleAcc:s?a2:'',u:1});mv.push([a,D,dr==='me'?x:-x]);if(s)mv.push([a2,S,dr==='me'?-x:x])}}
   idxValid=false;for(const a of A)for(const up of['2026-12-20','2026-06-30','2027-12-31']){const w=up<a.since?0:c2(mv.reduce((s,[c,D,v])=>c===a.id&&D>=a.since&&D<=up?s+v:s,a.initial)),g=accBalance(a,up);if(Math.abs(w-g)>.011)bad.push([a.id,up,g,w])}
   const net={};for(const x of state.debts)if(!x.settled){const n=x.person.toLowerCase();net[n]=(net[n]||0)+(x.dir==='they'?x.amount:-x.amount)}for(const x of debtSummary())if(Math.abs(net[x.person.toLowerCase()]-x.net)>.011)bad.push(['debito',x.person,x.net,net]);
   const N=next30(),day=[];let bal=A.reduce((s,a)=>s+accBalance(a),0),mn=[bal,'2026-12-20'];for(let i=1;i<=30;i++){const D=new Date(Date.UTC(2026,11,20+i)).toISOString().slice(0,10);for(const e of state.expenses)if(e.date===D)bal-=e.amount;for(const e of state.incomes)if(e.date===D)bal+=e.amount;day.push([D,c2(bal)]);if(bal<mn[0]-.004)mn=[bal,D]}
   if(N.end!=='2027-01-19'||N.series.length!==31||day.some(([D,v],i)=>N.series[i+1][0]!==D||Math.abs(N.series[i+1][1]-v)>.011)||Math.abs(N.min.v-mn[0])>.011||N.min.date!==mn[1])bad.push(['next30',N.min,mn])}return bad}));
// 5 obiettivi
zero('obiettivi',await p.evaluate(()=>{const bad=[],R=RND(3);for(let k=0;k<150;k++){RST();state.salary={'2026-12':3000,'2026-11':9999,'2027-01':7777};const g={id:'g',name:'V',target:100+R(5000),u:1},n=1+R(14);if(R(4)){const z=2026*12+11+n-1;g.deadline=K(Math.floor(z/12),z%12+1)}state.goals=[g];let sv=0,th=0,r3=0;
   for(let i=0;i<R(5);i++){const d=[K(2026,12,3),K(2026,11,8),K(2026,10,1),K(2026,9,30)][R(4)],a=R(40000)/100-60;if(!a)continue;state.goalMoves.push({id:'m'+i,goal:'g',date:d,amount:a,u:1});sv+=a;if(d>='2026-12')th+=a;if(d>='2026-10')r3+=a}
   const I=goalInfo(g),rest=c2(g.target-sv);if(Math.abs(I.rest-rest)>.011)bad.push(['rest',I.rest,rest]);
   let w;if(!g.deadline||rest<=0)w=Math.max(0,th);else w=Math.max(Math.ceil(c2((rest+th)/n)-1e-9),th);const A=dailyAllowance();if(Math.abs(A.goals-w)>1.01)bad.push(['quota',A.goals,w,n,th,rest]);if(Math.abs(A.avail-(3000-A.goals))>.011||A.daysLeft!==12||Math.abs(A.perDay-(3000-A.goals)/12)>.011)bad.push(['oggi',A]);
   const E=goalEta(g);if(rest>0&&r3>0.005){const nn=Math.ceil(rest/(r3/3)-1e-9),z=2026*12+11+nn;if(E.ym!==K(Math.floor(z/12),z%12+1)&&Math.abs(E.n-nn)>1)bad.push(['arrivo',E,nn])}
   if(g.deadline&&rest>0&&!I.plan.includes('al mese'))bad.push(['piano',I.plan]);
   // la somma delle quote dette fino alla scadenza basta
  }return bad}));
// 6 stipendi di mesi diversi, proiezione, riepilogo
zero('stipendi e proiezione',await p.evaluate(()=>{const bad=[],R=RND(21);for(let k=0;k<150;k++){RST();const sal={'2026-10':1000+R(500),'2026-11':1500,'2026-12':2000+R(900),'2027-01':50};state.salary=sal;const v=[0,0,0,0];
   for(let i=0;i<40;i++){const b=R(4),d=1+R(b?28:20),a=(1+R(9000))/100;state.expenses.push({id:'e'+i,date:K(2026,12-b,d),amount:a,category:'Spesa',note:'x'+i,u:1});v[b]+=a}
   const f=R(2)?300:0;if(f)state.recurring.push({id:'q',amount:f,category:'Casa',note:'fitto',day:27,start:'2026-12'});const pl=R(2)?70:0;if(pl)state.expenses.push({id:'pp',date:'2026-12-24',amount:pl,category:'Spesa',note:'z',u:1});
   state.incomes.push({id:'i',date:'2026-12-05',amount:33.3,category:'',u:1});idxValid=false;render();
   if(gInc(2026,12)!==c2(sal['2026-12']+33.3)||gInc(2026,10)!==sal['2026-10'])bad.push('gInc');
   const ds=[31,30,31,30],H=[1,2,3].filter(b=>v[b]).map(b=>v[b]/ds[b]);const nH=H.length,pr=H.reduce((a,b)=>a+b,0)/(nH||1),nv=state.expenses.filter(e=>e.date.startsWith('2026-12')&&e.date<='2026-12-20').length,W=11,rate=!nH?v[0]/20:nv<4?pr:(v[0]+pr*W)/(20+W),w=v[0]+pl+f+rate*11;const g=parseNum($('forecast').textContent.replace(/[^\d,.]/g,''));if(Math.abs(g-w)>.02)bad.push(['proiezione',g,w]);
   const A=dailyAllowance(),av=c2(sal['2026-12']+33.3-v[0]+state.expenses.filter(e=>e.date==='2026-12-20').reduce((s,e)=>s+e.amount,0)-pl-f);if(Math.abs(A.avail-av)>.011)bad.push(['avail',A.avail,av]);
   for(const M of[10,11,12]){const S=monthSummary(2026,M),sp=state.expenses.filter(e=>e.date.startsWith(K(2026,M))&&(M<12||e.date<='2026-12-20')).reduce((s,e)=>s+e.amount,0);if(Math.abs(S.spent-sp)>.011||Math.abs(S.saved-(gInc(2026,M)-sp))>.011)bad.push(['riepilogo',M,S.spent,sp,S.saved,S.inc])}}return bad}));
// 7 next30 fine anno
zero('30 giorni a fine anno',await p.evaluate(()=>{const bad=[];RST();state.salary={'2026-12':1500,'2027-01':1600};state.accounts=[{id:'a',name:'C',initial:1000,since:'2026-01-01',order:1,u:1}];state.loans=[{id:'l',name:'Auto',P:1200,tan:0,n:12,start:'2026-07-31',fee:2,u:1}];state.recurring=[{id:'x',amount:10,category:'Bar',note:'tv',day:31,start:'2026-01'}];
  for(let M=1;M<13;M++)state.expenses.push({id:`r_x_${K(2026,M)}`,rec:'x',date:M===12?'2026-12-19':K(2026,M,28),amount:10,category:'Bar',u:1});for(const M of[9,10,11,12])state.expenses.push({id:'c'+M,date:K(2026,M,5),amount:500,category:'Affitto',note:'',u:1});
  state.expenses.push({id:'f',date:'2027-01-19',amount:7,category:'Spesa',u:1},{id:'f2',date:'2027-01-20',amount:9,category:'Spesa',u:1});idxValid=false;const N=next30(),w=[['2026-12-31','loan',102],['2027-01-01','sal',1600],['2027-01-05','fixed',500],['2027-01-19','planned',7]],g=N.items.map(x=>[x.date,x.kind,x.amount]);if(JSON.stringify(w)!==JSON.stringify(g))bad.push(g);if(N.out!==609||N.inc!==1600)bad.push([N.out,N.inc]);return bad}));
  eq('nessun errore in pagina',errs,[]);
  await b.close();console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
