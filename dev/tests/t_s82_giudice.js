// Giudice 82 · casi nati dal confronto tra i due esperti: la finestra dice lo stesso conto di Piani, la spesa giusta tra due dello stesso giorno,
// rinnovo spento a mano, importo corretto nei Movimenti, CSV con date americane, tre dispositivi (uno con la 81) che si allineano.
// Solo dati INVENTATI. Uso: node dev/tests/t_s82_giudice.js (APP=percorso/index.html)
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process');const {chromium,devices}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),ROOT=path.resolve(__dirname,'../..');
let fail=0;const eq=(n,g,w)=>{const c=JSON.stringify(g)===JSON.stringify(w);console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(g)+' atteso '+JSON.stringify(w)));if(!c)fail++};
const W=t=>new Promise(r=>setTimeout(r,t));
(async()=>{
  const b=await chromium.launch(),errs=[];
  const open=async(app,when)=>{const c=await b.newContext({...devices['Pixel 7'],timezoneId:'Europe/Rome',locale:'it-IT'}),p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));if(when)await p.clock.setFixedTime(new Date(when+'T10:00:00+01:00'));
    await p.goto('file://'+app);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await W(850);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});return p};
  const p=await open(APP,'2026-12-20'),at=d=>p.clock.setFixedTime(new Date(d+'T10:00:00+01:00'));
  await p.evaluate(()=>{
    globalThis.SEED=(ex,an)=>{Object.assign(state,{expenses:ex.map(([id,date,amount,category,note])=>({id,date,amount,category,note,u:now()})),incomes:[],recurring:[],groups:[],catGroup:{},budgets:{},goals:[],loans:[],debts:[],salary:{},cats:['Auto','Assicurazioni','Bar']});state.prefs=an?{annual:an}:{};idxValid=false;save();render()};
    // apre la finestra, scrive i campi, legge il conto e poi salva o annulla
    globalThis.DLG=async(id,f,ok)=>{const pr=openAnnual(id);for(const[k,v]of Object.entries(f)){$(k).value=v;$(k).dispatchEvent(new Event('input',{bubbles:true}))}const t=$('annCalc').textContent.replace(/\s+/g,' ').trim();choose.t=-1e9;ok?$('pickBtns').querySelector('.primary').click():$('pickBtns').lastChild.click();await pr;return t};
    globalThis.ROW=()=>{show('budget');render();return $('annList').textContent.replace(/\s+/g,' ')};
    globalThis.QU=(...k)=>k.map(x=>annMonth(+x.slice(0,4),+x.slice(5)).q)});
  const A={id:'a',name:'Assicurazione',amount:600,month:11,cat:'Auto',from:'2026-12',paid:'2026-11-10',start:'2027-11',len:12};

  // ---------- finestra ----------
  eq('«già recuperato» 150: ne mancano 450',await p.evaluate(async()=>{SEED([]);return/ne mancano 450,00 €, 450,00 € ÷ 9 = 50,00 € al mese \(i 9 mesi che restano\)\. Poi finisce\.$/.test(await DLG(null,{annName:'A',annAmt:'600',annDate:'2026-09-10',annDue:'2027-08',annSaved:'150'}))}),true);
  await at('2028-11-20');
  const dlgRow=()=>p.evaluate(async()=>[await DLG('a',{}),/Recuperati 600,00 € di 600,00 € · 50,00 € al mese · finisce questo mese/.test(ROW()),/✓ Recuperata/.test(ROW()),/si rinnova/.test(ROW())]);
  await p.evaluate(A=>SEED([],[{...A,rin:12,stop:'2028-11'}]),A);
  let d=await dlgRow();eq('voce fermata, ultimo mese: la finestra dice il conto di Piani, non «già finito»',[/Ora è nel rinnovo, da dicembre 2027 a novembre 2028: 50,00 € al mese\. Con questo mese ne hai recuperati 600,00 €\. Poi finisce\.$/.test(d[0]),/finito/.test(d[0]),d[1],d[3]],[true,false,true,false]);
  await at('2028-12-20');d=await dlgRow();eq('…il mese dopo: finita in tutte e due',[/Il periodo è già finito\.$/.test(d[0]),d[2]],[true,true]);

  // ---------- rinnovo spento a mano ----------
  await at('2028-06-20');const M=['2027-05','2027-11','2027-12','2028-06','2028-11','2028-12','2029-06'],q=()=>p.evaluate(M=>QU(...M),M);
  await p.evaluate(A=>SEED([],[{...A,rin:12}]),A);eq('con il rinnovo: 50 € sempre',await q(),[50,50,50,50,50,50,50]);
  const t=await p.evaluate(()=>DLG('a',{annRin:''},true));
  eq('rinnovo spento a metà del secondo periodo: finisce a fine periodo, i mesi passati restano',await q(),[50,50,50,50,50,0,0]);
  eq('…detto anche nella finestra e in Piani',[/a novembre 2028: 50,00 € al mese.*Poi finisce\.$/.test(t),await p.evaluate(()=>/fino a novembre 2028/.test(ROW())&&!/si rinnova/.test(ROW()))],[true,true]);
  await p.evaluate(()=>DLG('a',{},true));eq('…riaperta e salvata: uguale',await q(),[50,50,50,50,50,0,0]);
  await p.evaluate(()=>DLG('a',{annRin:'12'},true));eq('…rinnovo rimesso: riparte e il fermo sparisce',[await q(),await p.evaluate(()=>'stop'in annList()[0])],[[50,50,50,50,50,50,50],false]);
  await at('2027-03-20');await p.evaluate(A=>SEED([],[{...A,rin:12}]),A);await p.evaluate(()=>DLG('a',{annRin:''},true));
  eq('spento nel primo periodo: dura fino alla scadenza, nessun rinnovo nei dati',[await q(),await p.evaluate(()=>[annList()[0].rin,annList()[0].stop])],[[50,50,0,0,0,0,0],[null,null]]);

  // ---------- spesa non collegata: mai quella sbagliata ----------
  await at('2026-12-20');const who=(ex,nm='Assicurazione auto')=>p.evaluate(([ex,A,nm])=>{SEED(ex.map((e,i)=>['x'+i,'2026-11-10',...e]),[{...A,name:nm}]);return[...annIds()]},[ex,A,nm]);
  eq('una sola spesa, nota diversa, stesso importo: è lei',await who([[600,'Auto','Allianz']]),['x0']);
  eq('una sola spesa, nota e importo diversi: nessuna',await who([[580,'Auto','Tagliando']]),[]);
  eq('Tagliando e Assicurazione, stesso giorno e stessa categoria: nel dubbio nessuna',await who([[600,'Auto','Tagliando'],[600,'Auto','Assicurazione auto']]),[]);
  eq('…categorie diverse, stesso importo: mai il tagliando',await who([[600,'Auto','Tagliando'],[600,'Assicurazioni','Assicurazione auto']]),[]);
  eq('…anche se si chiama «Tagliando auto»',await who([[600,'Auto','Tagliando auto'],[600,'Assicurazioni','Assicurazione auto']]),[]);
  eq('…o se l\'altra ha una nota che non dice niente',await who([[600,'Auto','Tagliando'],[600,'Assicurazioni','Allianz']]),[]);
  eq('…quella giusta resta giusta con un tagliando in un\'altra categoria',await who([[600,'Auto','Assicurazione auto'],[600,'Bar','Tagliando']]),['x0']);
  eq('…e una spesa piccola dello stesso giorno non dà fastidio',await who([[600,'Auto','Allianz'],[12,'Bar','Assicurazione viaggio']]),['x0']);
  eq('spostare il tagliando non sposta l\'assicurazione',await p.evaluate(A=>{SEED([['x0','2026-11-10',600,'Auto','Tagliando'],['x1','2026-11-10',600,'Assicurazioni','Assicurazione auto']],[{...A,name:'Assicurazione auto'}]);const e=state.expenses[0];e.date='2026-10-10';idxValid=false;return[annMoved(e,'2026-11-10').length,annList()[0].paid]},A),[0,'2026-11-10']);

  // ---------- importo corretto nei Movimenti ----------
  const edit=(f)=>p.evaluate(async f=>{openEdit('e1');for(const k in f)$(k).value=f[k];saveExpense();return annList().map(a=>[a.amount,a.paid,a.saved??null])},f),undo=()=>p.evaluate(()=>{[...document.querySelectorAll('#toast button')].find(x=>x.textContent==='Annulla').click();return[annList().map(a=>[a.amount,a.paid,a.saved??null]),state.expenses[0].amount]});
  const L={...A,lastId:'e1'};
  await p.evaluate(L=>SEED([['e1','2026-11-10',600,'Auto','Assicurazione']],[L,{...L,id:'b',name:'Altra',lastId:'zz'}]),L);
  eq('importo corretto da 600 a 660: la spesa annuale collegata lo segue, le altre no',await edit({eAmount:'660'}),[[660,'2026-11-10',null],[600,'2026-11-10',null]]);
  eq('…detto nel messaggio',await p.evaluate(()=>/Spese annuali/.test($('toast').textContent)),true);
  eq('…«Annulla» rimette tutto',await undo(),[[[600,'2026-11-10',null],[600,'2026-11-10',null]],600]);
  eq('data e importo insieme',await edit({eAmount:'660',eDate:'2026-10-10'}),[[660,'2026-10-10',null],[600,'2026-11-10',null]]);
  eq('…«Annulla» rimette tutto',await undo(),[[[600,'2026-11-10',null],[600,'2026-11-10',null]],600]);
  await p.evaluate(L=>SEED([['e1','2026-11-10',600,'Auto','Assicurazione']],[{...L,amount:500}]),L);
  eq('importo dell\'annuale già diverso (scelto da te): non si tocca',await edit({eAmount:'660'}),[[500,'2026-11-10',null]]);
  await p.evaluate(L=>SEED([['e1','2026-11-10',600,'Auto','Assicurazione']],[{...L,saved:300,savedFor:'2027-11',savedAt:'2026-12'}]),L);
  eq('importo più basso del «già recuperato»: si ferma all\'importo',await edit({eAmount:'200'}),[[200,'2026-11-10',200]]);

  // ---------- CSV con date americane ----------
  const csv=txt=>p.evaluate(async txt=>{SEED([]);await startImport(new File([txt],'banca.csv',{type:'text/csv'}));const r=$('impSummary').textContent;document.querySelectorAll('dialog[open]').forEach(x=>x.close());return r},txt);
  const us=await csv('Date,Description,Amount\n12/28/2025,Shop,-10.00\n12/05/2025,Bar,-3.00\n11/30/2025,Eni,-20.00\n');
  eq('date americane: dice quante righe ha saltato e perché',[/2 righe saltate: la data non esiste \(es\. 12\/28\/2025\)/.test(us),/Trovati 1 movimenti/.test(us)],[true,true]);
  eq('date italiane e riga «Totale»: nessun avviso',/saltat/.test(await csv('Data;Descrizione;Importo\n28/12/2025;Negozio;-10,00\n05/12/2025;Bar;-3,00\nTotale;;-13,00\n')),false);

  // ---------- tre dispositivi offline, sequenze casuali: si allineano sempre e vince l'ultima modifica di ogni voce ----------
  let old=null;const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'bf81-'));
  try{for(const f of['app.js','index.html'])fs.writeFileSync(path.join(tmp,f),execFileSync('git',['show','e998bb1:'+f],{cwd:ROOT,maxBuffer:1e8,stdio:['ignore','pipe','ignore']}));old=await open(path.join(tmp,'index.html'))}catch{console.log('(versione 81 non trovata in git: provo solo dispositivi aggiornati)')}
  const pn=await open(APP);
  for(const x of[pn,old].filter(Boolean))await x.evaluate(()=>{
    const RD=Date.now.bind(Date);let ft=0;Date.now=()=>ft||RD();save=()=>{};persistLocal=()=>{};
    const put=(k,v)=>{if(typeof prefSet==='function')prefSet(k,v);else if(k==='annual')annSet(v);else{state.prefs[k]=v;stamp('prefs',k)}};
    // un'azione su un dispositivo (stato in JSON): 'set' cambia o toglie una voce, 'restore' ripristina un backup, 'sync' fa quello che fa syncNow
    globalThis.RUN=(js,t,f,a)=>{state=normalize(JSON.parse(js));idxValid=false;clock=0;ft=t;let up=null;const P=state.prefs;
      if(f==='set'){const[k,id,v]=a;
        if(k==='annual'){const o={id,name:id,amount:v,month:11,cat:'Auto',from:'2026-12',paid:'2026-11-10',start:'2027-11',len:12},L=P.annual||[];put(k,v==null?L.filter(x=>x.id!==id):L.some(x=>x.id===id)?L.map(x=>x.id===id?o:x):[...L,o])}
        else if(k==='needCats'){const s=new Set(P.needCats||[]);v!=null?s.add(id):s.delete(id);put(k,[...s].sort())}
        else{const o={...(P[k]||{})};if(v==null)delete o[id];else o[id]=k==='carry'?{m:'a',cap:v,from:'2026-01'}:k==='closed'?{t:v,b:{}}:v;put(k,o)}}
      if(f==='restore')replaceAll(JSON.parse(a));
      if(f==='sync'){if(a){const r=fromShared(JSON.parse(a));state=mergeStates(state,r);annMigrate();const m=stable(shared(state));if(m!==a&&m!==stable(shared(r)))up=m}else up=stable(shared(state))}
      ft=0;return[JSON.stringify(state),up,stable(shared(normalize(JSON.parse(JSON.stringify(state)))))]}});
  let seed=+process.env.SEED||82;const rnd=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff,ri=n=>Math.floor(rnd()*n);
  const IDS={annual:['a1','a2','a3'],carry:['c:A','c:B','g:C'],needCats:['A','B','C'],budSince:['c:A','c:B','c:C'],closed:['2026-01','2026-02','2026-03']},KS=Object.keys(IDS);
  const val=(S,k,id)=>{const v=S.prefs[k];if(!v)return null;if(k==='annual')return v.find(x=>x.id===id)?.amount??null;if(k==='needCats')return v.includes(id)?1:null;const x=v[id];return x==null?null:k==='carry'?x.cap:k==='closed'?x.t:x};
  const NS=+process.env.NS||120,init=await pn.evaluate(()=>JSON.stringify(normalize({cats:['A','B','C','Auto']})));let noConv=[],lost=[],n82=0,n81=0;
  for(let it=0;it<NS;it++){
    const w81=!!old&&it%2===1,skew=it%4>1?[0,3e5,-3e5]:[0,0,0],pg=[pn,pn,w81?old:pn],dev=[init,init,init],backs=[],last={};let cloud=null,t=1.7e12;w81?n81++:n82++;
    const go=async(d,f,a)=>{const r=await pg[d].evaluate(([j,t,f,a])=>RUN(j,t,f,a),[dev[d],t+skew[d],f,a]);dev[d]=r[0];if(f==='sync'&&r[1])cloud=r[1];return r};
    for(let i=0,n=6+ri(25);i<n;i++){t+=1000+ri(5000);const d=ri(3),r=rnd();
      if(r<.35)await go(d,'sync',cloud);
      else if(r<.4){if(!backs.length||rnd()<.3){backs.push(dev[d]);continue}
        const bk=backs[ri(backs.length)],S=JSON.parse(dev[d]),B=JSON.parse(bk);for(const k of KS)for(const id of IDS[k])if(val(S,k,id)!=null||val(B,k,id)!=null||S.stamps[k+':'+id])last[k+'|'+id]=val(B,k,id);await go(d,'restore',bk)}
      else{const k=KS[ri(5)],id=IDS[k][ri(3)],v=rnd()<.35?null:k==='needCats'?1:1+ri(9),K=k+':'+id,s0=JSON.parse(dev[d]).stamps[K];await go(d,'set',[k,id,v]);if(JSON.parse(dev[d]).stamps[K]!==s0)last[k+'|'+id]=v}}   // chi non cambia niente non conta
    let quiet=false;for(let r=0;r<6&&!quiet;r++){quiet=true;for(let d=0;d<3;d++){t+=1000;if((await go(d,'sync',cloud))[1])quiet=false}}
    const E=[];for(const s of dev)E.push(await pn.evaluate(j=>stable(shared(normalize(JSON.parse(j)))),s));
    if(!quiet||E[0]!==E[1]||E[1]!==E[2])noConv.push(it);
    if(!w81&&!skew[1])for(const kk in last){const[k,id]=kk.split('|');if(val(JSON.parse(E[0]),k,id)!==last[kk])lost.push([it,kk])}}
  eq(`${n82} sequenze con tre dispositivi aggiornati, ${n81} con uno fermo alla 81, orologi storti e ripristini: tutti uguali, nessun rimando infinito`,noConv,[]);
  eq('…tra dispositivi aggiornati resta sempre l\'ultima modifica di ogni voce: niente perso, niente risorto',lost,[]);
  fs.rmSync(tmp,{recursive:true,force:true});
  eq('nessun errore in pagina',errs,[]);
  await b.close();console.log(fail?`\n${fail} FALLITI`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
