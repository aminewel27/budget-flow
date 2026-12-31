// 2026.12.79 · accantonamento delle spese annuali fuori da Piani, solo dati INVENTATI:
//  A) Analisi › Anno: colonna «Accantonato» (solo se ci sono spese annuali), futuri «—», totale = somma delle righe, «Rimasto» invariato
//  B) Excel: foglio «Spese annuali» (numeri = Piani e annMonth, formule ricalcolate, testi con = + - @, file valido, senza annuali niente foglio, reimport)
//  C) dati: saved/savedFor in normalize, backup, ripristino, unione; voci delle versioni 75-78
//  D) velocità: annualInfo non gira più tutto l'archivio a ogni chiamata, stessi risultati della ricerca completa
// Uso: node dev/tests/t_g79_anno_excel.js   (APP=percorso/index.html per un'altra copia · SHOT=cartella per gli screenshot)
const fs=require('fs'),os=require('os'),path=require('path');
const {chromium,openApp}=require('./lib'),X=require('./xl_tools'),{check}=require('./xlsx_check');
const OUT=fs.mkdtempSync(path.join(os.tmpdir(),'bf-g79-'));
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c||!x?'':'  → '+String(x).slice(0,900)));if(!c)fail++};
const near=(a,b)=>typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<.006;
// oggi (finto) = 20 dicembre 2026
const SET=`globalThis.E=(id,date,amount,category,note)=>({id,date,amount,category,note:note||'',u:1});
globalThis.SET=(annual,extra=[])=>{state=normalize({cats:['Spesa','Bar','Bollo','Casa','=1+1','Canone'],salary:{'2026-11':1500,'2026-12':1500},
  expenses:[E('s1','2026-10-03',40,'Spesa','mercato'),E('s2','2026-11-04',55.5,'Spesa','mercato'),E('s3','2026-12-05',61,'Bar','colazioni'),...extra],
  incomes:[E('i1','2026-12-02',100,'','regalo')],prefs:annual?{annual}:{}});idxValid=false;year=2026;render()};
globalThis.ANN=[{id:'a1',name:'Assicurazione auto',amount:600,month:6,cat:'Casa',from:'2026-10',start:'2027-06',saved:150,savedFor:'2027-06'},
  {id:'a2',name:'=HYPERLINK("http://x")',amount:240,month:3,cat:'=1+1',from:'2026-12'},                                   // come nelle versioni 75: niente start, saved, lastId
  {id:'a3',name:'+Bollo & "moto"',amount:120,month:12,cat:'Bollo',from:'2026-07'},                                      // pagata a dicembre
  {id:'a4',name:'@Canone',amount:90,month:3,cat:'Canone',from:'2026-12',start:'2028-03',lastId:'old'},                   // quota da aprile 2027
  {id:'a5',name:'-Rata',amount:100,month:11,cat:'Canone',from:'2026-02',start:'2026-11',lastId:'z9'}];
globalThis.EXTRA=[E('b1','2026-12-10',118.4,'Bollo','bollo moto'),E('old','2025-03-15',88,'Canone','canone')];`;
(async()=>{
  const b=await chromium.launch(),p=await openApp(b);await p.evaluate(s=>{(0,eval)(s)},SET);

  // ---------- A. tabella Anno ----------
  const T=()=>p.evaluate(()=>{show('anno');render();const n=x=>/\d/.test(x)?parseNum(x.replace(/[^\d,.-]/g,'')):null;
    const R=[...document.querySelectorAll('#annualTable tr')].map(tr=>[...tr.children].map(td=>td.textContent.replace(/\s+/g,' ').trim()));
    const h=R[0],ci=h.indexOf('Accantonato'),ri=h.indexOf('Rimasto');
    return{h,lens:[...new Set(R.map(r=>r.length))],q:ci<0?null:R.slice(1).map(r=>n(r[ci])),txt:ci<0?null:R.slice(1).map(r=>r[ci]),rim:R.slice(1).map(r=>r[ri]),want:[...Array(12)].map((_,i)=>typeof annMonth==='function'?annMonth(year,i+1).q:0)}});
  await p.evaluate(()=>SET(null,EXTRA));const t0=await T();
  ok('A senza spese annuali: tabella come prima (7 colonne, niente «Accantonato»)',t0.h.length===7&&!t0.q&&t0.lens.length===1,JSON.stringify(t0.h));
  await p.evaluate(()=>SET(ANN,EXTRA));const t1=await T();
  ok('A con spese annuali: colonna «Accantonato» accanto a «Rimasto», tutte le righe con le stesse celle',t1.q&&t1.h.indexOf('Accantonato')===t1.h.indexOf('Rimasto')+1&&t1.lens.join()==='8',JSON.stringify(t1.h));
  ok('A ogni mese = annMonth, mesi senza quota «—»',t1.q&&t1.want.every((w,i)=>w?near(t1.q[i],w):t1.txt[i]==='—')&&t1.q[9]>=50&&t1.want[11]>0,JSON.stringify([t1.txt,t1.want]));
  ok('A totale = somma delle righe',t1.q&&near(t1.q[12],t1.q.slice(0,12).reduce((s,v)=>s+(v||0),0)),JSON.stringify(t1.q));
  ok('A «Rimasto» invariato',JSON.stringify(t0.rim)===JSON.stringify(t1.rim),JSON.stringify([t0.rim,t1.rim]));
  const ln=()=>p.evaluate(()=>{const e=$('yearAnn');return e&&!e.hidden?e.textContent:''}),l1=await ln(),tot=await p.evaluate(()=>euro(round2([...Array(12)].reduce((s,_,i)=>s+annMonth(2026,i+1).q,0))));
  ok('A riga sopra la tabella col totale dell\'anno (si vede senza scorrere)',/spese annuali nel 2026/.test(l1)&&l1.includes(tot),l1);
  await p.evaluate(()=>{year=2027});const t2=await T();
  ok('A anno senza quote o app senza spese annuali: niente riga',!(await ln())&&(await p.evaluate(()=>{const A=state.prefs.annual;year=2026;delete state.prefs.annual;render();const h=!$('yearAnn')||$('yearAnn').hidden;state.prefs.annual=A;year=2027;render();return h})));
  ok('A anno futuro: tutti «—» e totale «—»',t2.txt&&t2.txt.length===13&&t2.txt.every(x=>x==='—'),JSON.stringify(t2.txt));
  await p.evaluate(()=>{year=2026;render()});
  for(const w of[412,360]){await p.setViewportSize({width:w,height:900});
    const s=await p.evaluate(()=>{const W=document.querySelector('#annualTable').parentElement;return{over:document.documentElement.scrollWidth-innerWidth,scroll:W.scrollWidth>W.clientWidth,cut:[...document.querySelectorAll('#annualTable tr:last-child td')].some(td=>td.scrollWidth>td.clientWidth+1)}});
    ok(`A ${w} px: la pagina non si allarga, la tabella scorre, cifre intere`,s.over<=0&&s.scroll&&!s.cut,JSON.stringify(s))}
  await p.setViewportSize({width:412,height:900});
  if(process.env.SHOT)for(const th of['light','dark'])for(const sc of[0,230]){await p.evaluate(([t,s])=>{local.theme=t;applyTheme();render();$('toast').hidden=true;const w=$('annualTable').parentElement;w.scrollIntoView({block:'start'});scrollBy(0,-140);w.scrollLeft=s},[th,sc]);await p.waitForTimeout(400);await p.screenshot({path:path.join(process.env.SHOT,`anno_${th}_${sc}.png`)})}
  // lo stipendio si scrive ancora nella tabella e le altre schede si aprono
  const sal=await p.evaluate(async()=>{const i=document.querySelector('[data-salary="2026-10"]');i.value='1234';i.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(r=>setTimeout(r,80));for(const t of['graf','dom','budget','dash'])show(t);return state.salary['2026-10']});
  ok('A stipendio ancora modificabile dalla tabella',sal===1234,sal);

  // ---------- B. Excel ----------
  const xls=async(name)=>{const r=await p.evaluate(async()=>{const bk=await xlBook(),bl=await buildXlsx(bk.sheets,bk.names),u=new Uint8Array(await bl.arrayBuffer());let s='';for(let i=0;i<u.length;i+=30000)s+=String.fromCharCode(...u.subarray(i,i+30000));
      return{b64:btoa(s),names:bk.sheets.map(x=>x.name),am:typeof annMonth==='function'?annMonth(2026,12):{}}});
    const f=path.join(OUT,name);fs.writeFileSync(f,Buffer.from(r.b64,'base64'));return{...r,f}};
  await p.evaluate(()=>SET(null,EXTRA));const x0=await xls('senza.xlsx');
  ok('B senza spese annuali: nessun foglio in più, file valido',!x0.names.includes('Spese annuali')&&!check(fs.readFileSync(x0.f)).errors.length,x0.names.join());
  await p.evaluate(()=>SET(ANN,EXTRA));const x1=await xls('con.xlsx');
  ok('B foglio «Spese annuali», il resto dei fogli uguale',x1.names.filter(n=>n!=='Spese annuali').join()===x0.names.join()&&x1.names.includes('Spese annuali'),x1.names.join());
  const er=check(fs.readFileSync(x1.f)).errors;ok('B file valido (regole di Microsoft Excel)',!er.length,er.join(' | '));
  if(x1.names.includes('Spese annuali')){
    const Z=X.unzip(fs.readFileSync(x1.f)),C=X.cells(Z,'Spese annuali'),v=r=>C.get(r)?.v;
    const row={};for(let r=5;r<=9;r++)row[v('A'+r)]=['B','C','D','E','F','G','H','I'].map(c=>v(c+r));
    const ser=s=>Math.round(Date.parse(s+'T00:00:00Z')/864e5+25569);
    const a=row['Assicurazione auto'],z=row['=HYPERLINK("http://x")'],m=row['+Bollo & "moto"'],c=row['@Canone'],q=row['-Rata'];
    // 600-150 su 9 mesi (ott-giu) = 50; tre mesi passati: 150+150
    ok('B assicurazione: 600 €, giugno 2027, 50 al mese, 150 già + 150 = 300, mancano 300',a&&a[1]===600&&a[2]===ser('2027-06-01')&&a[3]===50&&a[4]===150&&a[5]===300&&a[6]===300&&a[7]==='—',JSON.stringify(a));
    ok('B voce della versione 75: 240 € in 4 mesi, 60 messi da parte',z&&z[3]===60&&z[4]===0&&z[5]===60&&z[6]===180,JSON.stringify(z));
    ok('B pagata questo mese: prossima dicembre 2027, si riparte da 0, ultimo pagamento 10/12/2026',m&&m[2]===ser('2027-12-01')&&m[3]===10&&m[5]===0&&m[6]===120&&m[7]===ser('2026-12-10'),JSON.stringify(m));
    ok('B scadenza lontana (marzo 2028): ancora 0, ultimo pagamento collegato',c&&c[2]===ser('2028-03-01')&&c[3]===7.5&&c[5]===0&&c[7]===ser('2025-03-15'),JSON.stringify(c));
    ok('B scaduta a novembre e non pagata: ciclo nuovo',q&&q[2]===ser('2027-11-01')&&q[5]>0,JSON.stringify(q));
    ok('B nomi con = + - @: testo, mai formula',[5,6,7,8,9].every(r=>['A','B'].every(k=>C.get(k+r).t==='s'&&!C.get(k+r).f)),'');
    const tot=['C','E','F','G','H'].map(k=>C.get(k+'10'));
    ok('B totale: formule, «messo da parte finora» = annMonth',v('A10')==='Totale'&&tot.every(t=>/^SUM\(/.test(t.f))&&near(v('G10'),x1.am.acc)&&near(v('C10'),x1.am.amount)&&near(v('C12'),x1.am.q),JSON.stringify([tot.map(t=>t.v),x1.am]));
    if(X.hasSoffice()){const R=X.unzip(fs.readFileSync(X.recalcLO(x1.f,path.join(OUT,'rc')))),D=X.cells(R,'Spese annuali');let bad=[],n=0;
      for(const[k,o]of C)if(o.f){n++;if(!near(D.get(k)?.v,o.v))bad.push(k+':'+o.v+'≠'+D.get(k)?.v)}
      ok(`B LibreOffice: ${n} formule ricalcolate = valori salvati`,n>=20&&!bad.length,bad.join());
      const ix=X.cells(R,'Indice');ok('B «Spese annuali» nell\'Indice con la spiegazione',[...ix].some(([k,o])=>o.v==='Spese annuali'&&/metti da parte/.test(ix.get('B'+k.slice(1))?.v||'')))}
    else console.log('(LibreOffice assente: ricalcolo saltato)');
  }
  // il file esportato si reimporta: stessi movimenti riconosciuti con e senza il foglio nuovo
  const im=[];for(const x of[x0,x1])im.push(await p.evaluate(async b64=>{const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));SET(null);state.expenses=[];state.incomes=[];state.salary={};idxValid=false;
    await startImport(new File([u],'Budget.xlsx'));const o={mode:imp.mode,tx:imp.txs.map(t=>[t.date,t.amount,t.kind,t.cat,t.note])};$('impDlg').close();return o},x.b64));
  ok('B import del file esportato: identico con e senza il foglio nuovo',im[0].tx.length>=6&&JSON.stringify(im[0])===JSON.stringify(im[1]),JSON.stringify(im));
  // «Prossimi 30 giorni»: la spesa annuale in arrivo ha il suo tipo
  await p.evaluate(()=>SET([{id:'g',name:'Tassa',amount:90,month:1,cat:'Casa',from:'2026-10'}]));const x3=await xls('p30.xlsx'),P3=X.cells(X.unzip(fs.readFileSync(x3.f)),'Prossimi 30 giorni');
  const rr=[...P3].find(([k,o])=>k[0]==='B'&&o.v==='Tassa');ok('B «Prossimi 30 giorni»: voce «Spesa annuale» (prima vuota)',rr&&P3.get('D'+rr[0].slice(1))?.v==='Spesa annuale',JSON.stringify(rr));

  // ---------- C. dati ----------
  const d=await p.evaluate(()=>{const o={},js=x=>JSON.parse(JSON.stringify(x)),S=x=>JSON.stringify(x);SET(ANN,EXTRA);const want=S(state.prefs.annual);
    o.norm=S(normalize(js(state)).prefs.annual)===want;
    o.cloud=S(fromShared(JSON.parse(stable(shared(state)))).prefs.annual).length;o.cloudOk=stable({a:fromShared(JSON.parse(stable(shared(state)))).prefs.annual})===stable({a:JSON.parse(want)});
    // backup → eliminate → ripristino → unione con il cloud che ha ancora la versione vuota
    const bk=js(state);state.prefs.annual=[];stamp('prefs','annual');const gist=stable(shared(state));replaceAll(bk);
    // 81: il ripristino converte subito le voci di prima della 80 (prima solo riaprendo l'app): paid, len e primo mese dalla spesa collegata, tutto il resto identico
    const wm=JSON.parse(want).map(a=>{const e=a.lastId&&a.start&&!a.paid&&!(a.saved>0)&&!a.savedAt&&state.expenses.find(x=>x.id===a.lastId);const f=e&&idxYm(ymIdx(e.date.slice(0,7))+1);return e?{...a,paid:e.date,len:ymIdx(a.start)-ymIdx(e.date.slice(0,7)),from:a.from<f?a.from:f}:a});
    o.conv=wm.filter((a,i)=>a.paid&&!JSON.parse(want)[i].paid).length;o.rest=stable({a:state.prefs.annual})===stable({a:wm});
    state=mergeStates(state,fromShared(JSON.parse(gist)));idxValid=false;o.rest2=stable({a:state.prefs.annual})===stable({a:wm});
    // altro dispositivo con la modifica più recente (saved cambiato): vince, in entrambi i versi
    const A=js(state),B=js(state);B.prefs.annual[0].saved=200;B.stamps['prefs:annual']=(B.stamps['prefs:annual']||0)+5;
    o.m1=mergeStates(normalize(A),normalize(B)).prefs.annual[0].saved;o.m2=mergeStates(normalize(B),normalize(A)).prefs.annual[0].saved;
    // voci vecchie (75-78) in tutte le viste senza errori
    SET([{id:'v',name:'Vecchia',amount:120,month:5,cat:'Casa',from:'2026-11'}]);const I=annualInfo(annList()[0]);o.old=[I.q,I.acc,I.due,I.last];for(const t of['dash','budget','anno','graf','dom','mov'])show(t);
    // valori sbagliati in un file: scartati, l'app non si blocca
    o.bad=[{saved:-5},{saved:'x'},{savedFor:'2027'}].map(x=>(normalize({prefs:{annual:[{...ANN[0],...x}]}}).prefs.annual||[]).length);return o});
  ok('C saved e savedFor restano dopo normalize, cloud, backup e ripristino, unione',d.norm&&d.cloudOk&&d.rest&&d.rest2&&d.conv===1,JSON.stringify(d));
  ok('C due dispositivi: vince la modifica più recente nei due versi',d.m1===200&&d.m2===200,JSON.stringify(d));
  ok('C voce delle versioni 75-78 senza start, saved e lastId',d.old[0]===17.14&&d.old[1]===34.29&&d.old[2]==='2027-05'&&d.old[3]===null,JSON.stringify(d.old));
  ok('C valori non validi scartati senza errori',d.bad.join()==='0,0,0',d.bad.join());

  // ---------- D. velocità e stessi risultati ----------
  const s=await p.evaluate(()=>{const cats=['Spesa','Bar','Casa'],ex=[],an=[];let sd=7;const rnd=()=>(sd=(sd*1103515245+12345)&0x7fffffff)/0x7fffffff;
    for(let i=0;i<10000;i++)ex.push(E('e'+i,new Date(Date.UTC(2022,0,1)+i*.18*864e5).toISOString().slice(0,10),5+i%60,cats[i%3]));
    for(let i=0;i<40;i++){const mo=Math.floor(rnd()*12),mm=pad(1+mo),yy=2025+Math.floor(rnd()*2);ex.push(E('L'+i,`${yy}-${mm}-10`,200+i,rnd()<.5?'C'+i:'Altra'));an.push({id:'a'+i,name:'A'+i,amount:300,month:1+(mo+11+Math.floor(rnd()*3))%12,cat:'C'+i,from:'2025-0'+(1+i%9),...(rnd()<.7?{lastId:'L'+i}:{})})}
    SET(an,ex);
    const pay0=(a,t)=>{let best=null;if(a.lastId){const L=state.expenses.find(e=>e.id===a.lastId);if(L&&Math.abs(ymIdx(L.date.slice(0,7))-t)<=1)return L}
      for(let k=-1;k<=1;k++){const[Y,M]=idxYm(t+k).split('-').map(Number);for(const e of expMonth(Y,M))if(e.category===a.cat&&e.amount>=a.amount*.5&&(!best||e.amount>best.amount))best=e}return best};
    let diff=0,hit=0;for(const a of annList())for(let t=ymIdx('2024-10');t<ymIdx('2027-12');t++)if(t%12===a.month-1){const x=annPay(a,t),y=pay0(a,t);if(x)hit++;if(x!==y)diff++}
    const F=state.expenses.find;let n=0;state.expenses.find=function(...z){n++;return F.apply(this,z)};renderAnnual();annIdsC=null;annIds();dailyAllowance();const finds=n;
    delete state.expenses.find;const last=annList().every(a=>annualInfo(a).last===(a.lastId?state.expenses.find(e=>e.id===a.lastId):null));
    // niente valori vecchi: spesa collegata spostata o eliminata → subito il conto nuovo
    SET([{id:'k',name:'K',amount:100,month:12,cat:'Casa',from:'2026-01',lastId:'k1'}],[E('k1','2026-12-03',100,'Bar')]);const v=[!!annualInfo(annList()[0]).pay];
    const e=state.expenses.find(x=>x.id==='k1');e.date='2026-05-03';idxValid=false;v.push(!!annualInfo(annList()[0]).pay);e.date='2026-12-03';idxValid=false;v.push(!!annualInfo(annList()[0]).pay);
    state.expenses=state.expenses.filter(x=>x!==e);idxValid=false;v.push(!!annualInfo(annList()[0]).pay,annualInfo(annList()[0]).last===null);return{diff,hit,finds,last,v}});
  ok(`D pagamento riconosciuto = ricerca completa (${s.hit} casi trovati)`,!s.diff&&s.hit>20,JSON.stringify(s));
  ok('D tabella Anno, 📅 e «Oggi» senza girare tutto l\'archivio per ogni spesa annuale',s.finds===0,s.finds+' ricerche complete');
  ok('D ultimo pagamento ancora disponibile; spesa spostata o eliminata: conto aggiornato subito',s.last&&s.v.join()==='true,false,true,false,true',JSON.stringify(s));
  ok('nessun errore in pagina',!p.errs.length,p.errs.join(' | '));
  await b.close();fs.rmSync(OUT,{recursive:true,force:true});
  console.log(fail?`\nFALLITI: ${fail}`:'\nTUTTO OK');process.exit(fail?1:0);
})();
