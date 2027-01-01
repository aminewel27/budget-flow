// X1 · File Excel «vivo»: struttura valida, formule = numeri dell'app, e se cambi un dato i riepiloghi cambiano.
// Solo dati INVENTATI (archivio della guida dev/guide/demo.js, ~11.000 spese, + conti, prestiti e debiti di prova).
// Uso: node dev/tests/t_x1_excel.js   (senza LibreOffice salta il ricalcolo con un avviso)
const fs=require('fs'),path=require('path'),os=require('os');
const {chromium,openApp}=require('./lib');const {demo}=require('../guide/demo');const X=require('./xl_tools');
const OUT=fs.mkdtempSync(path.join(os.tmpdir(),'bf-x1-'));
let fails=0;const ok=(c,msg,extra='')=>{console.log(`${c?'OK  ':'FAIL'} ${msg}${extra?' · '+extra:''}`);if(!c)fails++};
const near=(a,b,t=0.011)=>typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=t;

function testData(){
  // archivio della guida (demo.js: affitto, prestito auto, conto, obiettivi, budget dei gruppi) + contanti, spostamenti, debiti, un secondo prestito
  const d=demo();
  d.accounts.push({id:'a2',name:'Contanti',icon:'💶',initial:150,since:'2026-06-01',order:2,u:1});
  d.expenses.forEach((e,i)=>{if(e.date>='2026-12-15'&&i%2===0)e.acc='acc1';else if(e.date>='2026-06-01'&&i%80===0)e.acc='a2'});
  d.incomes.forEach(e=>{if(e.date>='2026-12-15')e.acc='acc1'});
  const r=d.expenses.find(e=>e.date.startsWith('2026-11')&&e.category==='Vestiti');if(r){r.amount=-12.5;r.note='reso di prova'}   // un rimborso (importo negativo)
  d.transfers=[{id:'t1',date:'2026-06-10',amount:200,from:'acc1',to:'a2',note:'prelievo',u:1},{id:'t2',date:'2026-12-16',amount:150,from:'acc1',to:'a2',note:'prelievo',u:1}];
  d.debts=[{id:'d1',date:'2026-12-16',amount:40,person:'Luca',dir:'they',note:'cena',acc:'acc1',exp:'',settled:'',settleAcc:'',u:1},
    {id:'d2',date:'2026-11-12',amount:25,person:'Sara',dir:'me',note:'biglietto',acc:'',exp:'',settled:'',settleAcc:'',u:1},
    {id:'d3',date:'2026-07-02',amount:60,person:'Luca',dir:'they',note:'regalo',acc:'a2',exp:'',settled:'2026-12-17',settleAcc:'acc1',u:1}];
  d.loans[0].fee=1.5;d.loans[0].ev=[{t:'extra',k:10,amount:1000,mode:'rata'},{t:'tasso',k:20,tan:5.25}];
  d.loans.push({id:'ln2',name:'Arredamento',icon:'🛋️',P:4750,tan:4.4,n:60,start:'2023-01-31',fee:0,bank:0,ev:[{t:'extra',k:12,amount:600,mode:'durata'},{t:'saldo',k:20,res:2800}],u:1});
  return d;
}

// ---- controlli di struttura (Excel è molto più severo di LibreOffice) ----
function xmlCheck(name,xml){
  const st=[];let depth1=[];
  for(const m of xml.matchAll(/<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<\?[^>]*\?>|<!--[\s\S]*?-->|<([^>]*)>/g)){
    if(m[5]!==undefined)return`${name}: tag non valido <${m[5].slice(0,40)}>`;
    if(!m[2])continue;
    if(m[1]){const t=st.pop();if(t!==m[2])return`${name}: </${m[2]}> chiude <${t}>`}
    else{if(st.length===1)depth1.push(m[2]);if(!m[4])st.push(m[2])}
  }
  if(st.length)return`${name}: <${st[st.length-1]}> non chiuso`;
  if(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(xml))return`${name}: caratteri di controllo`;
  return{children:depth1};
}
const WS_ORDER=['sheetPr','dimension','sheetViews','sheetFormatPr','cols','sheetData','sheetCalcPr','sheetProtection','protectedRanges','scenarios','autoFilter','sortState','dataConsolidate','customSheetViews','mergeCells','phoneticPr','conditionalFormatting','dataValidations','hyperlinks','printOptions','pageMargins','pageSetup','headerFooter','rowBreaks','colBreaks','customProperties','cellWatches','ignoredErrors','smartTags','drawing','legacyDrawing','legacyDrawingHF','picture','oleObjects','controls','webPublishItems','tableParts','extLst'];
function structure(Z){
  const errs=[],ct=Z.get('[Content_Types].xml').toString();
  const over=new Set([...ct.matchAll(/PartName="([^"]+)"/g)].map(m=>m[1].slice(1))),defs=new Set([...ct.matchAll(/Default Extension="([^"]+)"/g)].map(m=>m[1]));
  for(const[name,buf]of Z){
    const xml=buf.toString();const r=xmlCheck(name,xml);if(typeof r==='string'){errs.push(r);continue}
    if(name!=='[Content_Types].xml'&&!over.has(name)&&!defs.has(name.split('.').pop()))errs.push(name+': senza content type');
    if(/^xl\/worksheets\/sheet\d+\.xml$/.test(name)){
      let last=-1;for(const c of r.children){const i=WS_ORDER.indexOf(c);if(i<0)errs.push(`${name}: <${c}> sconosciuto`);else if(i<last)errs.push(`${name}: <${c}> fuori ordine`);else last=i}
      for(const m of xml.matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(\/>|>)/g)){const t=(m[2].match(/ t="(\w+)"/)||[])[1];if(t&&!['s','str','n','inlineStr','b','e'].includes(t))errs.push(`${name} ${m[1]}: t="${t}"`)}
      const dv=xml.match(/<dataValidations count="(\d+)">([\s\S]*?)<\/dataValidations>/);if(dv&&+dv[1]!==(dv[2].match(/<dataValidation /g)||[]).length)errs.push(name+': dataValidations count sbagliato');
    }
    if(name.endsWith('.rels')){const base=name.replace(/_rels\/[^/]*\.rels$/,'');
      for(const m of xml.matchAll(/Target="([^"]+)"/g)){if(/^https?:/.test(m[1]))continue;const p=m[1].startsWith('/')?m[1].slice(1):path.posix.normalize(base+m[1]);if(!Z.has(p))errs.push(`${name}: destinazione assente ${p}`)}}
  }
  for(const p of over)if(!Z.has(p))errs.push('content type per parte assente: '+p);
  // celle con stringa condivisa valida, nomi delle tabelle unici
  const sst=X.sharedStrings(Z).length;
  for(const[name,buf]of Z)if(/^xl\/worksheets\/sheet/.test(name))for(const m of buf.toString().matchAll(/<c r="([A-Z]+\d+)"[^>]*? t="s"[^>]*><v>(\d+)<\/v>/g))if(+m[2]>=sst){errs.push(name+' '+m[1]+': stringa assente');break}
  const tn=[...Z.keys()].filter(k=>/^xl\/tables\//.test(k)).map(k=>Z.get(k).toString().match(/ name="([^"]+)"/)[1]);
  if(new Set(tn).size!==tn.length)errs.push('nomi di tabella ripetuti');
  return errs;
}
// cambia il valore salvato di una cella (numero o testo) in un foglio
function setCell(Z,sheet,ref,val){
  const p=X.sheetPaths(Z).get(sheet);let x=Z.get(p).toString();
  const re=new RegExp(`<c r="${ref}"([^>]*?)(?:/>|>[\\s\\S]*?</c>)`);
  const s=(x.match(re)||[])[1]?.match(/ s="\d+"/)?.[0]||'';
  const cell=typeof val==='number'?`<c r="${ref}"${s}><v>${val}</v></c>`:`<c r="${ref}"${s} t="inlineStr"><is><t>${val}</t></is></c>`;
  if(re.test(x))x=x.replace(re,cell);else throw new Error('cella assente '+sheet+'!'+ref);
  Z.set(p,Buffer.from(x));
}
function addRow(Z,sheet,r,vals){   // vals: {A: num, D: 'testo', ...}
  const p=X.sheetPaths(Z).get(sheet);let x=Z.get(p).toString();
  const cells=Object.entries(vals).map(([c,v])=>typeof v==='number'?`<c r="${c}${r}"><v>${v}</v></c>`:`<c r="${c}${r}" t="inlineStr"><is><t>${v}</t></is></c>`).join('');
  x=x.replace('</sheetData>',`<row r="${r}">${cells}</row></sheetData>`);Z.set(p,Buffer.from(x));
}
const serial=iso=>{const[Y,M,D]=iso.split('-').map(Number);return(Date.UTC(Y,M-1,D)-Date.UTC(1899,11,30))/864e5};

(async()=>{
  const b=await chromium.launch();const p=await openApp(b,null,'Desktop Chrome');
  // stessa data di LibreOffice (TODAY() delle formule): l'orologio della pagina va sul giorno vero
  await p.clock.setFixedTime(new Date());
  const d=testData();
  await p.evaluate(d=>{state=normalize(d);idxValid=false;year=2026;render()},d);
  const r=await p.evaluate(async()=>{
    const t0=performance.now();const bk=await xlBook();const blob=await buildXlsx(bk.sheets,bk.names);const ms=performance.now()-t0;
    const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
    // numeri dell'app da confrontare
    const T=todayStr(),cm=T.slice(0,4)==='2026'?T.slice(0,7):'2026-12',sum=a=>Math.round(a.reduce((x,y)=>x+y,0)*100)/100;
    const exM=k=>sum(state.expenses.filter(e=>e.date.startsWith(k)).map(e=>e.amount)),inM=k=>sum(state.incomes.filter(e=>e.date.startsWith(k)).map(e=>e.amount));
    const app={today:T,months:{},n:state.expenses.length,
      acc:Object.fromEntries(state.accounts.map(a=>[a.name,accBalance(a)])),
      debts:Object.fromEntries(debtSummary().map(x=>[x.person,x.net])),
      goals:Object.fromEntries(state.goals.map(g=>[g.name,goalSaved(g.id)])),
      loans:state.loans.map(L=>{const I=loanInfo(L);return{name:L.name,res:I.res,intTot:I.intTot,paid:I.paid,rows:I.rows.map(x=>[x.k,x.int,x.cap,x.res,x.tot])}}),
      budgetCur:Object.fromEntries(state.cats.map(c=>[c,sum(state.expenses.filter(e=>e.category===c&&e.date.startsWith(cm)).map(e=>e.amount))])),
      totE:sum(state.expenses.map(e=>e.amount)),totI:sum(state.incomes.map(e=>e.amount))+sum(Object.values(state.salary)),
      // prestito con il TAN cambiato (per il controllo «cambio un parametro»)
      loanTan:(()=>{const L={...state.loans[0],tan:8};const I=loanPlan(L);return{rows:I.rows.length,intTot:I.rows.reduce((t,x)=>t+x.int,0),res10:I.rows[9].res}})()};
    for(const k of['2026-12','2026-11','2025-03'])app.months[k]={sp:exM(k),inc:inM(k),sal:+state.salary[k]||0,n:state.expenses.filter(e=>e.date.startsWith(k)).length};
    app.sheetNames=bk.sheets.map(s=>s.name);
    return{ms,b64:btoa(s),app};
  });
  // velocità con 11.000 spese su PC e con un telefono lento (CPU 4× più lenta)
  const cdp=await p.context().newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  const slow=await p.evaluate(async()=>{const t0=performance.now();const bk=await xlBook();await buildXlsx(bk.sheets,bk.names);return performance.now()-t0});
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});
  console.log(`tempo di creazione: ${Math.round(r.ms)} ms (PC) · ${Math.round(slow)} ms (CPU 4× più lenta) · ${p.errs.length} errori in pagina`);
  ok(r.ms<6000&&slow<25000,'creazione del file in tempo accettabile con 11.000 spese',`${Math.round(r.ms)} ms / ${Math.round(slow)} ms`);
  ok(!p.errs.length,'nessun errore in pagina',p.errs.join(' | '));
  // anche il pulsante dell'app scarica il file
  const dl=await p.evaluate(async()=>{let got=null;const old=download;download=(n,blob)=>{got={n,size:blob.size}};await exportExcel();download=old;return got});
  ok(dl&&/^Budget Flow \d{4}-\d{2}-\d{2}\.xlsx$/.test(dl.n)&&dl.size>100000,'il pulsante Excel scarica il file',JSON.stringify(dl));
  // casi limite: archivio vuoto, e archivio piccolo senza gruppi, conti, mutui né obiettivi
  const small=[];
  for(const kind of['vuoto','piccolo']){
    small.push({kind,b64:await p.evaluate(async kind=>{
      const d=kind==='vuoto'?{}:{cats:['Spesa','Libri','Viaggi'],expenses:[{id:'x1',date:'2026-03-04',amount:20,category:'Spesa',note:'a'},{id:'x2',date:'2026-03-09',amount:-5,category:'Spesa',note:'reso'},{id:'x3',date:'2025-11-30',amount:80,category:'Viaggi',note:'treno'}],
        incomes:[{id:'y1',date:'2026-03-10',amount:100,note:'vendita'}],salary:{'2026-03':1800},budgets:{Libri:30},recurring:[{id:'r1',day:3,amount:9.99,category:'Libri',note:'rivista',start:'2025-01',end:''}]};
      state=normalize(d);idxValid=false;render();const bk=await xlBook();const blob=await buildXlsx(bk.sheets,bk.names);
      const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},kind)});
  }
  ok(!p.errs.length,'casi limite (archivio vuoto o piccolo): nessun errore in pagina',p.errs.join(' | '));
  await b.close();
  const app=r.app,FILE=path.join(OUT,'esempio.xlsx');fs.writeFileSync(FILE,Buffer.from(r.b64,'base64'));
  if(process.env.X1_SAVE)fs.copyFileSync(FILE,process.env.X1_SAVE);
  const Z=X.unzip(fs.readFileSync(FILE));

  // nessuna parola dell'elenco privacy (dev/tests/privacy.local.txt) dentro il file creato
  {const LOC=path.join(__dirname,'privacy.local.txt'),BAN=(process.env.PRIVACY_WORDS?process.env.PRIVACY_WORDS.split(','):fs.existsSync(LOC)?fs.readFileSync(LOC,'utf8').split('\n'):[]).map(x=>x.trim()).filter(Boolean);
    const all=[...Z.values()].map(v=>v.toString()).join('\n'),hit=BAN.map((w,i)=>all.includes(w)?i+1:0).filter(Boolean);
    if(BAN.length)ok(!hit.length,'nessuna parola dell’elenco privacy nel file Excel',hit.length?'parole n. '+hit.join(','):`${BAN.length} parole`)}
  // ---- 1. struttura ----
  const se=structure(Z);ok(!se.length,'XML ben formato, relazioni e content types coerenti, ordine degli elementi dei fogli',se.slice(0,5).join(' | '));
  for(const s of['Indice','Riepilogo','Anni','Categorie','Budget','Movimenti','Ricorrenti','Gruppi','Obiettivi','Versamenti obiettivi','Stipendi','Cedolini','Conti','Spostamenti','Debiti','Mutui e prestiti','Piano Prestito auto','Piano Arredamento','Prossimi 30 giorni','Dic 2026'])
    if(!app.sheetNames.includes(s))ok(false,'foglio presente: '+s);
  ok(['Indice','Riepilogo','Anni','Categorie','Budget','Movimenti','Ricorrenti','Gruppi','Obiettivi','Stipendi','Cedolini','Conti','Spostamenti','Debiti','Mutui e prestiti','Prossimi 30 giorni'].every(s=>app.sheetNames.includes(s)),'tutti i fogli di prima più Conti, Spostamenti, Debiti, Mutui, Piani, Prossimi 30 giorni, Versamenti',app.sheetNames.length+' fogli');
  const wb=Z.get('xl/workbook.xml').toString();
  ok(/<definedName name="ElencoCategorie">Budget!\$A\$5:\$A\$\d+<\/definedName>/.test(wb)&&/ElencoConti/.test(wb),'elenchi per i menu a tendina (categorie, conti, gruppi)');
  const mvx=Z.get(X.sheetPaths(Z).get('Movimenti')).toString();
  ok(/<formula1>&quot;Spesa,Entrata&quot;<\/formula1>/.test(mvx)&&/<formula1>ElencoCategorie<\/formula1>/.test(mvx)&&/<formula1>ElencoConti<\/formula1>/.test(mvx),'Movimenti: menu a tendina per Tipo, Categoria e Conto');
  // le formule di riepilogo leggono colonne intere (righe aggiunte comprese) e non usano funzioni solo-365
  const allF=[...Z.entries()].filter(([k])=>/^xl\/worksheets\/sheet/.test(k)).map(([,v])=>v.toString()).join('');
  ok(!/_xlfn|FILTER\(|LET\(|LAMBDA\(|XLOOKUP|UNIQUE\(|SEQUENCE\(/.test(allF),'nessuna funzione solo-365 (FILTER, LET, XLOOKUP…)');
  const rie=X.cells(Z,'Riepilogo');
  ok(/Movimenti!\$H:\$H/.test(rie.get('F5').f)&&/Stipendi!\$D:\$D/.test(rie.get('C5').f),'Riepilogo legge colonne intere di Movimenti e Stipendi',rie.get('F5').f.slice(0,80));
  const dic=X.cells(Z,'Dic 2026');
  ok(/INDEX\(Movimenti!\$A:\$A/.test(dic.get('A11').f)&&/SUMIFS\(Stipendi/.test(dic.get('B3').f),'i fogli dei mesi leggono elenco, stipendio e totali da Movimenti/Stipendi');

  // ---- 2. confronto con l'app (valori salvati) ----
  const rowOfMonth=M=>4+M;
  ok(near(rie.get('F'+rowOfMonth(12)).v,app.months['2026-12'].sp)&&near(rie.get('D'+rowOfMonth(11)).v,app.months['2026-11'].inc)&&near(rie.get('C'+rowOfMonth(12)).v,app.months['2026-12'].sal),'Riepilogo 2026 = numeri dell’app (spese dic, entrate nov, stipendio dic)');

  if(!X.hasSoffice()){console.log('⚠ LibreOffice non disponibile: salto il ricalcolo delle formule');finish();return}
  // ---- 3. ricalcolo con LibreOffice: ogni formula deve dare il valore salvato dall'app ----
  const recalcCompare=(file,dir)=>{
    const Zf=X.unzip(fs.readFileSync(file)),RCf=X.unzip(fs.readFileSync(X.recalcLO(file,path.join(OUT,dir))));
    const s0=X.sharedStrings(Zf),s1=X.sharedStrings(RCf);let nF=0;const diff=[],errC=[];
    for(const name of X.sheetPaths(Zf).keys()){const a=X.cells(Zf,name,s0),c=X.cells(RCf,name,s1);
      for(const[ref,x]of a){if(x.f==null)continue;nF++;const y=c.get(ref);
        if(y&&y.t==='e'){errC.push(`${name}!${ref}=${y.v}`);continue}
        const good=typeof x.v==='number'?near(x.v,y?.v,0.006):String(x.v??'')===String(y?.v??'');if(!good)diff.push(`${name}!${ref}: app ${JSON.stringify(x.v)} / LO ${JSON.stringify(y?.v)}`)}}
    return{RC:RCf,nF,diff,errC};
  };
  const t0=Date.now();const{RC,nF,diff,errC}=recalcCompare(FILE,'rc0');console.log(`ricalcolo LibreOffice: ${((Date.now()-t0)/1000).toFixed(1)} s`);
  ok(!errC.length,`nessun errore nelle formule ricalcolate (${nF} formule)`,errC.slice(0,5).join(' | '));
  ok(!diff.length,'ogni formula ricalcolata = valore calcolato dall’app',diff.length+' diverse: '+diff.slice(0,5).join(' | '));
  for(const sm of small){const f=path.join(OUT,sm.kind+'.xlsx');fs.writeFileSync(f,Buffer.from(sm.b64,'base64'));
    const se2=structure(X.unzip(fs.readFileSync(f))),c2=recalcCompare(f,'rc_'+sm.kind);
    ok(!se2.length&&!c2.errC.length&&!c2.diff.length,`archivio ${sm.kind}: struttura valida, formule senza errori e = app`,[...se2,...c2.errC,...c2.diff].slice(0,4).join(' | ')||`${c2.nF} formule`)}
  const V=(sheet,ref,Zx=RC)=>X.cells(Zx,sheet).get(ref)?.v;
  // conti, debiti, obiettivi, mutui: formule del file = funzioni dell'app
  const conti=X.cells(RC,'Conti');let accOk=true;for(let r=2;r<=3;r++){const n=conti.get('A'+r).v;if(!near(conti.get('J'+r).v,app.acc[n]))accOk=false}
  ok(accOk,'Conti: saldo oggi = saldo dell’app (movimenti, spostamenti, prestiti e rimborsi)',JSON.stringify(app.acc));
  const deb=X.cells(RC,'Debiti');let dOk=true;for(let r=2;r<=3;r++){const n=deb.get('K'+r).v;if(!near(deb.get('N'+r).v,app.debts[n]))dOk=false}
  ok(dOk,'Debiti: saldo per persona = «Chi deve a chi» dell’app',JSON.stringify(app.debts));
  ok(near(V('Obiettivi','C2'),app.goals['Vacanza estate']),'Obiettivi: messo da parte = app');
  for(const L of app.loans){const pl=X.cells(RC,'Piano '+L.name);let worst=0;
    L.rows.forEach(([k,int,cap,res])=>{const rr=10+k;worst=Math.max(worst,Math.abs(pl.get('E'+rr).v-int),Math.abs(pl.get('F'+rr).v-cap),Math.abs(pl.get('L'+rr).v-res))});
    const extra=pl.get('A'+(11+L.rows.length))?.v;
    ok(worst<0.015&&extra===''&&near(pl.get('E5').v,L.res)&&near(pl.get('E6').v,L.intTot,0.05)&&pl.get('E4').v===L.paid,`Piano ${L.name}: ogni rata (interessi, capitale, residuo) = motore mutuo dell’app`,`${L.rows.length} rate, scarto max ${worst.toFixed(3)} €, residuo ${pl.get('E5').v}`);}
  ok(near(V('Indice','B9'),app.totE)&&near(V('Indice','B10'),app.totI),'Indice: totali calcolati = app');
  {const bu=X.cells(RC,'Budget'),seen=new Set();let good=0,n=0;for(const[ref,c]of bu){const m=ref.match(/^A(\d+)$/);if(m&&app.budgetCur[c.v]!=null&&+m[1]>4&&!seen.has(c.v)){seen.add(c.v);n++;if(near(bu.get('C'+m[1]).v,app.budgetCur[c.v]))good++;else console.log('   budget',c.v,bu.get('C'+m[1]).v,app.budgetCur[c.v])}}
    ok(n>20&&good===n,'Budget: speso nel mese di ogni categoria = app',`${good}/${n}`)}

  // ---- 4. il file è «vivo»: cambio un importo, aggiungo una riga, cambio stipendio, budget e tasso ----
  const mv=X.cells(Z,'Movimenti');let lastRow=1;for(const ref of mv.keys()){const m=ref.match(/^A(\d+)$/);if(m)lastRow=Math.max(lastRow,+m[1])}
  let decRow=0;for(let i=2;i<=lastRow;i++){const t=mv.get('D'+i).v,dd=mv.get('A'+i).v;if(t==='Spesa'&&dd>=serial('2026-12-01')&&mv.get('E'+i).v==='Supermercato'){decRow=i;break}}
  const oldAmt=mv.get('H'+decRow).v, budRows=X.cells(Z,'Budget');let supRow=0,libRow=0;for(const[ref,c]of budRows){if(/^A\d+$/.test(ref)&&c.v==='Supermercato')supRow=+ref.slice(1);if(/^A\d+$/.test(ref)&&c.v==='Libri')libRow=+ref.slice(1)}
  const st=X.cells(Z,'Stipendi');let salRow=0;for(let i=2;i<200;i++)if(st.get('A'+i)?.v===2026&&st.get('B'+i)?.v===11){salRow=i;break}
  const Z1=X.unzip(fs.readFileSync(FILE));
  setCell(Z1,'Movimenti','H'+decRow,oldAmt+1000);                                                     // importo cambiato
  addRow(Z1,'Movimenti',lastRow+1,{A:serial(app.today.slice(0,4)==='2026'?app.today:'2026-12-20'),D:'Spesa',E:'Libri',F:'libro di prova',H:50,K:'Conto corrente'});   // riga nuova in fondo
  setCell(Z1,'Stipendi','D'+salRow,3000);                                                              // stipendio di novembre 2026
  setCell(Z1,'Budget','B'+supRow,999);                                                                 // budget del Supermercato
  setCell(Z1,'Piano Prestito auto','B4',8);                                                            // TAN del prestito
  const F1=path.join(OUT,'modificato.xlsx');fs.writeFileSync(F1,X.zip(Z1));
  const R1=X.unzip(fs.readFileSync(X.recalcLO(F1,path.join(OUT,'rc1'))));
  const W=(s,ref)=>[V(s,ref),V(s,ref,R1)];
  const curMonth=+app.today.slice(5,7),curYear=+app.today.slice(0,4),isDec26=app.today.startsWith('2026-12');
  {const[a,c]=W('Riepilogo','F16');ok(near(c-a,1050),'Riepilogo: spese di dicembre +1.000 € (importo cambiato) +50 € (riga nuova)',`${a} → ${c}`)}
  {const[a,c]=W('Riepilogo','C15');ok(near(c,3000)&&!near(a,3000),'Riepilogo: stipendio di novembre segue il foglio Stipendi',`${a} → ${c}`)}
  {const[a,c]=W('Anni','E9');ok(near(c-a,1050),'Anni: spese 2026 +1.050 €',`${a} → ${c}`)}
  {const[a,c]=W('Indice','B9');ok(near(c-a,1050),'Indice: totale spese +1.050 €',`${a} → ${c}`)}
  const dA=X.cells(RC,'Dic 2026'),dB=X.cells(R1,'Dic 2026'),n0=dA.get('F3').v;
  ok(dB.get('F3').v===n0+1&&near(dB.get('B5').v-dA.get('B5').v,1050),'Dic 2026: totale spese e numero di movimenti aggiornati',`${n0} → ${dB.get('F3').v}`);
  ok(dB.get('D'+(10+n0+1)).v==='Libri'&&near(dB.get('F'+(10+n0+1)).v,50)&&dB.get('E'+(10+n0+1)).v==='libro di prova','Dic 2026: la riga aggiunta in Movimenti compare nell’elenco del mese');
  let supI='';for(const[ref,c]of dB)if(/^H\d+$/.test(ref)&&c.v==='Supermercato')supI=ref.slice(1);
  ok(near(dB.get('K'+supI).v,999)&&near(dB.get('I'+supI).v-dA.get('I'+supI).v,1000),'Dic 2026: categoria Supermercato +1.000 € e budget preso dal foglio Budget');
  let catRow='';const cA=X.cells(RC,'Categorie');for(const[ref,c]of cA)if(/^A\d+$/.test(ref)&&c.v==='Supermercato')catRow=ref.slice(1);
  {const[a,c]=W('Categorie','M'+catRow);ok(near(c-a,1000)&&near(V('Categorie','P'+catRow,R1),999),'Categorie: dicembre +1.000 € e budget mensile dal foglio Budget',`${a} → ${c}`)}
  if(isDec26){
    {const[a,c]=W('Budget','C'+libRow);ok(near(c-a,50),'Budget: speso nel mese (Libri) +50 € con la riga nuova',`${a} → ${c}`)}
    {const[a,c]=W('Conti','J2');ok(near(a-c,50),'Conti: il saldo del conto scende di 50 € con la spesa nuova',`${a} → ${c}`)}
  }else console.log('     (Budget e Conti del mese in corso non controllati: oggi non è dicembre 2026)');
  {const[a,c]=W('Gruppi','N5');const gA=X.cells(RC,'Gruppi'),gB=X.cells(R1,'Gruppi');let row='';for(const[ref,x]of gA)if(/^A\d+$/.test(ref)&&x.v==='Spesa')row=ref.slice(1);
    ok(near(gB.get('N'+row).v-gA.get('N'+row).v,1000),'Gruppi: il gruppo Spesa +1.000 € a dicembre')}
  {const pl=X.cells(R1,'Piano Prestito auto');let n=0,int=0;for(let k=1;k<=200;k++){const e=pl.get('E'+(10+k));if(typeof e?.v==='number'){n++;int+=e.v}}
    ok(n===app.loanTan.rows&&near(int,app.loanTan.intTot,0.05)&&near(pl.get('L20').v,app.loanTan.res10),'Piano: con il TAN cambiato rate, interessi e residuo = motore dell’app',`${n} rate, interessi ${int.toFixed(2)} (app ${app.loanTan.intTot.toFixed(2)})`)}
  // grafici: gli intervalli puntano a celle con formule (si aggiornano con i dati)
  const ch=[...Z.keys()].filter(k=>/^xl\/charts\/chart\d+\.xml$/.test(k)).map(k=>Z.get(k).toString());
  ok(ch.length>10&&ch.every(x=>/<c:f>[^<]+![$A-Z0-9:]+<\/c:f>/.test(x)),'grafici collegati a intervalli di celle',ch.length+' grafici');

  // ---- 5. riga fuori ordine di data: avviso, ma i totali restano giusti ----
  const Z2=X.unzip(fs.readFileSync(FILE));addRow(Z2,'Movimenti',lastRow+1,{A:serial('2025-03-15'),D:'Spesa',E:'Libri',F:'vecchia',H:70});
  const F2=path.join(OUT,'disordinato.xlsx');fs.writeFileSync(F2,X.zip(Z2));
  const R2=X.unzip(fs.readFileSync(X.recalcLO(F2,path.join(OUT,'rc2'))));
  const mar=X.cells(R2,'Mar 2025'),marA=X.cells(RC,'Mar 2025');
  ok(V('Movimenti','O2',R2)>0&&/Ordina/.test(mar.get('F5').v)&&near(mar.get('B5').v-marA.get('B5').v,70)&&mar.get('A11').v==='','riga fuori ordine: avviso «Ordina Movimenti per Data», elenco nascosto, totali giusti');
  finish();
  function finish(){console.log(fails?`\nFALLITI: ${fails}`:'\nTUTTO OK');fs.rmSync(OUT,{recursive:true,force:true});process.exit(fails?1:0)}
})().catch(e=>{console.error(e);process.exit(1)});
