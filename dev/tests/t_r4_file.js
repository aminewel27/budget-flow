// R4 (affidabilità 2026.12.73) · file che entrano ed escono dall'app. Solo dati INVENTATI. Esce con 1 se qualcosa non va.
//  A) estratti conto inventati di «banche» diverse (CSV ; e , anche senza virgolette, Windows-1252, UTF-8 con BOM, UTF-16, HTML .xls, xlsx con date
//     numeriche/testo/t="d", Dare/Avere, segno D/A, meno tipografico, anno a 2 cifre, righe di saldo) → stessi movimenti; nome corto del negozio non perso
//  B) doppioni, «Annulla» e stesso file ricaricato (prima: tutto spento come «importato e poi eliminato»), file vuoti/rotti/troppo grandi,
//     5 anni di movimenti (CSV e xlsx) sotto i limiti di S3 e in tempi accettabili
//  C) backup completo / leggero / protetto → app vuota → importa: stato identico e allegati (scontrini, cedolini, DOCUMENTI) uguali
//  D) CSV esportato: BOM, «;», decimali con la virgola, formule neutralizzate, reimportato = stessi totali
//  E) Excel: nomi con = * ? ~ emoji e lunghi, mese con solo lo stipendio (prima: riferimento circolare) → LibreOffice 0 errori e valori = app;
//     Excel di Budget Flow reimportato: tornano anche gli stipendi
//  F) scontrino con data 2026-11-12, bolletta che non è un PDF (non resta allegata), stampa del mese senza «NaN», calendario .ics con righe ≤ 75 byte
const {chromium,openApp}=require('./lib');const {gen}=require('./gen');const X=require('./xl_tools');const {check}=require('./xlsx_check');
const fs=require('fs'),path=require('path'),os=require('os');
let bad=0;const ok=(c,m,x='')=>{console.log((c?'OK   ':'FAIL ')+m+(x&&!c?'  → '+String(x).slice(0,400):''));if(!c)bad++};
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'bf_r4_'));process.on('exit',()=>{try{fs.rmSync(TMP,{recursive:true,force:true})}catch{}});
const cp1252=s=>Buffer.from([...s].map(ch=>ch==='€'?0x80:ch.charCodeAt(0)));
const serial=d=>Math.round(Date.parse(d+'T00:00:00Z')/864e5+25569);
function xlsx(rows,{sst=true,name='Movimenti'}={}){
  const ss=[],col=i=>String.fromCharCode(65+i);
  const sd=rows.map((r,ri)=>`<row r="${ri+1}">`+r.map((v,ci)=>{const ref=col(ci)+(ri+1);if(v===''||v==null)return'';if(typeof v==='number')return`<c r="${ref}"><v>${v}</v></c>`;
    if(typeof v==='object'&&v.d)return`<c r="${ref}" t="d"><v>${v.d}</v></c>`;
    const e=String(v).replace(/&/g,'&amp;').replace(/</g,'&lt;');if(sst){ss.push(e);return`<c r="${ref}" t="s"><v>${ss.length-1}</v></c>`}return`<c r="${ref}" t="inlineStr"><is><t>${e}</t></is></c>`}).join('')+'</row>').join('');
  const m=new Map([
    ['[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/></Types>'],
    ['xl/workbook.xml',`<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml',`<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${sd}</sheetData></worksheet>`]]);
  if(sst)m.set('xl/sharedStrings.xml',`<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${ss.map(s=>`<si><t xml:space="preserve">${s}</t></si>`).join('')}</sst>`);
  return X.zip(m);
}
// tre movimenti attesi in ogni file della «banca»
const EXP='2026-11-07 inc 1800 | 2026-11-06 exp 2.5 | 2026-11-05 exp 1234.56';
const S=n=>serial('2026-11-0'+n);
const BANKS=[
  ['punto e virgola, Windows-1252, righe di intestazione e saldo',cp1252(`Estratto conto;;;\nConto n. 000;;;\nData operazione;Data valuta;Descrizione;Importo\n05/11/2026;05/11/2026;PAGAMENTO POS SUPERMERCATO CASTAGNA;-1.234,56 €\n06/11/2026;06/11/2026;Caffè Ò Sole;-2,50\n07/11/2026;07/11/2026;BONIFICO STIPENDIO;1.800,00\nSaldo finale;;;564,44\n`),'csv'],
  ['virgola, UTF-8 con BOM, date aaaa-mm-gg, punto decimale, virgolette',Buffer.concat([Buffer.from([0xEF,0xBB,0xBF]),Buffer.from(`Date,Description,Amount\n2026-11-05,Supermercato Castagna,-1234.56\n2026-11-06,"Bar ""Il Sole"", centro",-2.50\n2026-11-07,Stipendio,1800.00\n`)]),'csv'],
  ['virgola come separatore e importi «-2,50» SENZA virgolette',Buffer.from(`Data,Descrizione,Importo\n05/11/2026,Supermercato,-1.234,56\n06/11/2026,Bar,-2,50\n07/11/2026,Stipendio,1800,00\n`),'csv'],
  ['colonne Dare / Avere',Buffer.from(`Data contabile;Data valuta;Dare;Avere;Descrizione operazione\n05/11/2026;05/11/2026;1.234,56;;Supermercato\n06/11/2026;06/11/2026;2,50;;Bar\n07/11/2026;07/11/2026;;1.800,00;Accredito stipendio\n`),'csv'],
  ['colonna Segno D/A',Buffer.from(`Data;Descrizione;Importo;Segno\n05/11/2026;Supermercato;1.234,56;D\n06/11/2026;Bar;2,50;D\n07/11/2026;Stipendio;1.800,00;A\n`),'csv'],
  ['UTF-16 con tabulazioni e anno a due cifre',Buffer.concat([Buffer.from([0xFF,0xFE]),Buffer.from(`Data\tDescrizione\tImporto\n05/11/26\tSupermercato\t-1234,56\n06/11/26\tBar\t-2,5\n07/11/26\tStipendio\t1800\n`,'utf16le')]),'txt'],
  ['pagina HTML salvata come .xls (Windows-1252) col meno tipografico',cp1252(`<html><body><table><tr><td>Lista movimenti</td></tr></table><table><tr><th>Data</th><th>Descrizione</th><th>Importo</th></tr><tr><td>05/11/2026</td><td>Caffè Ò</td><td>\u22121.234,56</td></tr><tr><td>06/11/2026</td><td>Bar</td><td>\u2013 2,50</td></tr><tr><td>07/11/2026</td><td>Stipendio</td><td>1.800,00</td></tr></table></body></html>`.replace(/[\u2212\u2013]/g,c=>c==='\u2212'?'-':'\u0096')),'xls'],
  ['meno tipografico U+2212 in un CSV UTF-8',Buffer.from(`Data;Descrizione;Importo\n05/11/2026;Supermercato;\u22121.234,56\n06/11/2026;Bar;\u22122,50\n07/11/2026;Stipendio;1.800,00\n`),'csv'],
  ['xlsx con date numeriche, righe sopra e saldo sotto',xlsx([['Movimenti conto'],[],['Data operazione','Data valuta','Descrizione','Importo'],[S(5),S(5),'Supermercato',-1234.56],[S(6),S(6),'Bar',-2.5],[S(7),S(7),'Stipendio',1800],['','','Saldo contabile',563.44]]),'xlsx'],
  ['xlsx con testo «1.234,56» e celle inlineStr',xlsx([['Data','Descrizione','Importo'],['05/11/2026','Supermercato','-1.234,56'],['06/11/2026','Bar','-2,50'],['07/11/2026','Stipendio','1.800,00']],{sst:false}),'xlsx'],
  ['xlsx con celle data t="d" (ISO)',xlsx([['Data','Descrizione','Importo'],[{d:'2026-11-05T00:00:00'},'Supermercato',-1234.56],[{d:'2026-11-06T00:00:00'},'Bar',-2.5],[{d:'2026-11-07T00:00:00'},'Stipendio',1800]]),'xlsx'],
];
(async()=>{
  const b=await chromium.launch();const p=await openApp(b);
  const imp1=(buf,name)=>p.evaluate(async([u,name])=>{let al='';const oa=window.alert;window.alert=m=>al=m;try{await startImport(new File([new Uint8Array(u)],name))}finally{window.alert=oa}
    if($('impDlg').open)$('impDlg').close();return{al,tx:imp.txs.map(t=>`${t.date} ${t.kind} ${t.amount}`).join(' | '),notes:imp.txs.map(t=>t.note),sel:imp.txs.map(t=>t.sel),dup:imp.txs.map(t=>t.dup)}},[[...buf],name]);

  // ---------- A) formati delle banche ----------
  for(const[label,buf,ext]of BANKS){const r=await imp1(buf,'estratto.'+ext);ok(!r.al&&r.tx===EXP,'A) '+label,r.al||r.tx)}
  {const r=await imp1(Buffer.from(`Data contabile;Causale;Descrizione;Importo\n05/11/2026;PAGAMENTO POS;Supermercato;-34,56\n06/11/2026;PAGAMENTO POS;Bar;-2,50\n07/11/2026;PAGAMENTO POS;Eni;-40,00\n`),'c.csv');
    ok(JSON.stringify(r.notes)==='["Eni","Bar","Supermercato"]','A) nome corto del negozio («Bar», «Eni») tenuto, non sostituito da «Pagamento POS»',JSON.stringify(r.notes))}
  {const r=await imp1(Buffer.from(`Data;Descrizione;Importo\n31/12/99;Vecchio movimento;-1,00\n05/11/26;Bar;-2,50\n`),'y.csv');ok(/1999-12-31/.test(r.tx),'A) anno a due cifre «99» = 1999 (prima 2099, «data futura»)',r.tx)}

  // ---------- B) doppioni, annulla, file strani, file grandi ----------
  const B=await p.evaluate(async()=>{const out={};const csv='Data;Descrizione;Importo\n05/11/2026;Supermercato prova;-34,56\n06/11/2026;Bar prova;-2,50\n07/11/2026;Farmacia prova;-12,00\n';
    state.expenses.push({id:'man1',date:'2026-11-04',amount:12,category:state.cats[0],note:'farmacia a mano',u:now()});idxValid=false;
    const n0=state.expenses.length;await startImport(new File([csv],'a.csv'));out.manual=imp.txs.find(t=>t.amount===12)?.dup||'';out.sel1=imp.txs.filter(t=>t.sel).length;
    doImport();out.added=state.expenses.length-n0;
    await startImport(new File([csv],'a.csv'));out.again=imp.txs.map(t=>t.dup);$('impDlg').close();
    // Annulla dal messaggio, poi lo stesso file
    await startImport(new File([csv.replace(/prova/g,'prova2').replace(/2026/g,'2025')],'b.csv'));doImport();const n1=state.expenses.length;
    document.querySelector('#toast button').click();out.undone=n1-state.expenses.length;
    await startImport(new File([csv.replace(/prova/g,'prova2').replace(/2026/g,'2025')],'b.csv'));out.afterUndo=imp.txs.map(t=>t.sel+' '+t.dup);doImport();out.reAdded=state.expenses.length-(n1-out.undone);
    // dopo la ricarica della pagina la memoria dell'«Annulla» resta (local)
    out.persist=(local.impUndo||[]).length;
    return out});
  ok(/Forse già inserita/.test(B.manual)&&B.sel1===2,'B) spesa inserita a mano (12 € il giorno prima) riconosciuta come forse doppia',JSON.stringify(B));
  ok(B.added===2&&B.again.filter(d=>d==='Già importato').length===2&&/Forse già inserita/.test(B.again.find(d=>d!=='Già importato')||''),'B) stesso file importato due volte: «Già importato» (e la spesa doppia di quella a mano resta segnalata)',JSON.stringify(B.again));
  ok(B.undone===3&&B.afterUndo.every(x=>x==='true ')&&B.reAdded===3,'B) «Annulla» e poi lo stesso file: i movimenti tornano proposti e si importano (prima: tutti spenti «importati e poi eliminati»)',JSON.stringify(B.afterUndo));
  ok(B.persist>=3,'B) la memoria dell\'«Annulla» resta anche dopo la chiusura dell\'app');
  // giudice 74: una finestra appena chiusa toglie il suo passo dalla cronologia (tasto Indietro, R6): si lascia finire prima di ricaricare
  {await p.waitForTimeout(400);await p.reload();await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
    const r=await p.evaluate(()=>[typeof impUndone!=='undefined'?impUndone.size:0,state.expenses.filter(e=>/prova2/.test(e.note)).length]);ok(r[0]>=3&&r[1]===3,'B) dopo la ricarica: movimenti reimportati ancora presenti e memoria letta',JSON.stringify(r))}
  for(const[label,buf,name,re]of[
    ['file vuoto',Buffer.alloc(0),'v.csv',/vuoto/],['xlsx rovinato',Buffer.from('PK\x03\x04rotto rotto'),'r.xlsx',/danneggiato/],
    ['.xls vecchio formato',Buffer.from([0xD0,0xCF,0x11,0xE0,1,2,3]),'o.xls',/vecchio formato/],['PDF al posto del CSV',Buffer.from('%PDF-1.4 x'),'p.csv',/PDF/]]){
    const r=await imp1(buf,name);ok(re.test(r.al),'B) '+label+' → messaggio chiaro',r.al)}
  {const r=await p.evaluate(async()=>{let al='';window.alert=m=>al=m;await startImport(new File([new Uint8Array(21*1048576)],'enorme.csv'));return al});ok(/20 MB/.test(r),'B) file oltre 20 MB rifiutato con il limite scritto',r)}
  // 5 anni di movimenti (~9.000 righe) e 50.000 righe: CSV e xlsx, sotto i limiti, nessun errore
  const shops=['Supermercato Castagna','Bar Sole','Farmacia Riva','Benzina Q8','Ristorante Mare','Libreria Verde','Abbonamento treno','Palestra Fit'];
  const rowsN=n=>{const o=[];const d0=Date.parse('2022-01-01');for(let i=0;i<n;i++){const d=new Date(d0+Math.floor(i*1826/n)*864e5).toISOString().slice(0,10);o.push([d,shops[i%8]+' '+(i%97),i%30===0?1500+i%3:-(((i*37)%9000)/100+1)])}return o};
  for(const[n,kind]of[[9000,'csv'],[9000,'xlsx'],[50000,'csv']]){
    const R=rowsN(n);const buf=kind==='csv'?Buffer.from('Data operazione;Descrizione;Importo\n'+R.map(([d,s,a])=>`${d.slice(8)}/${d.slice(5,7)}/${d.slice(0,4)};PAGAMENTO POS ${s.toUpperCase()};${String(a).replace('.',',')}`).join('\n'))
      :xlsx([['Data','Descrizione','Importo','Saldo'],...R.map(([d,s,a],i)=>[serial(d),s,a,1000+i])]);
    const f=path.join(TMP,`grande_${n}.${kind}`);fs.writeFileSync(f,buf);
    const r=await p.evaluate(async()=>{window.__t0=performance.now();let al='';window.alert=m=>al=m;window.__al=()=>al;return 1});
    await p.setInputFiles('#impFile',f);
    await p.waitForFunction(()=>$('impDlg').open||window.__al(),null,{timeout:120000});
    const q=await p.evaluate(()=>{const ms=performance.now()-window.__t0,n=imp.txs.length,tot=Math.round(imp.txs.reduce((a,t)=>a+(t.kind==='exp'?-t.amount:t.amount),0)*100);const t1=performance.now();doImport();return{al:window.__al(),n,ms:Math.round(ms),imp:Math.round(performance.now()-t1),tot}});
    const exp=Math.round(R.reduce((a,x)=>a+x[2],0)*100);
    ok(!q.al&&q.n===n&&q.tot===exp&&q.ms<30000,`B) ${n} movimenti in ${kind.toUpperCase()} (${(buf.length/1048576).toFixed(1)} MB): letti tutti, totale giusto, ${q.ms} ms lettura + ${q.imp} ms importazione`,JSON.stringify(q)+' atteso '+exp);
    await p.evaluate(()=>{state.expenses=state.expenses.filter(e=>!String(e.id).startsWith('bk_'));state.incomes=state.incomes.filter(e=>!String(e.id).startsWith('bk_'));idxValid=false;save()});
  }
  ok(!p.errs.length,'A/B) nessun errore nella pagina',JSON.stringify(p.errs));
  await p.context().close();

  // ---------- C) backup completo / leggero / protetto e ripristino ----------
  const IMG='data:image/jpeg;base64,'+Buffer.from('finta foto inventata '.repeat(40)).toString('base64');
  const PDF='data:application/pdf;base64,'+Buffer.from('%PDF-1.4 finto documento inventato').toString('base64');
  const P=await openApp(b);
  const src=await P.evaluate(async([d,IMG,PDF])=>{state=normalize(d);idxValid=false;
    state.expenses[0].receipt={fid:'img_r4a',size:10,data:IMG};state.expenses[5].receipt={fid:'img_r4b',size:10,data:PDF,pdf:1};
    state.payslips['2026-11']={name:'cedolino.pdf',size:5,addedAt:'2026-11-27',fid:'pdf_r4ps',data:PDF};
    state.docs.push({id:'doc1',title:'Bolletta luce inventata',type:'altro',date:'2026-11-03',expiry:'',exp:'',note:'nota 🧾 "x"',u:now(),file:{fid:'pdf_doc_doc1_1',size:5,name:'b.pdf',mime:'application/pdf',data:PDF}});
    state.docs.push({id:'doc2',title:'Garanzia foto',type:'altro',date:'2026-10-03',expiry:'',exp:'',note:'',u:now(),file:{fid:'pdf_doc_doc2_1',size:5,name:'g.jpg',mime:'image/jpeg',data:IMG}});
    save();await migratePdfs();render();
    const dl=[];window.download=(n,c)=>{dl.push([n,c])};
    await downloadJson(false);await downloadJson(true);await downloadJson(false,'password lunga inventata');
    const att={};for(const a of attachments())att[a.fid]=await pdfData(a);
    return{dl,att}},[gen(),IMG,PDF]);
  // stato «di sostanza» (senza orari di modifica, lapidi e timbri della sincronizzazione)
  const sub=()=>{const strip=o=>JSON.parse(JSON.stringify(o,(k,v)=>k==='u'||k==='data'?undefined:v));const s=normalize(structuredClone(state));delete s.stamps;delete s.tomb;delete s.meta;delete s.appVersion;return JSON.stringify(strip(s))};
  const want=await P.evaluate(`(${sub})()`);await P.context().close();
  for(const[name,text]of src.dl){
    const q=await openApp(b);await q.evaluate(()=>{state=normalize({expenses:[],incomes:[]});idxValid=false;save();render()});
    const f=path.join(TMP,name);fs.writeFileSync(f,text);await q.setInputFiles('#importFile',f);
    if(/protetto/.test(name)){await q.waitForSelector('#bkInDlg[open]');await q.fill('#bkInPass','password lunga inventata');await q.click('#bkInGo')}
    await q.waitForFunction(()=>state.expenses.length>1000,null,{timeout:60000}).catch(()=>{});await q.waitForTimeout(800);
    const got=await q.evaluate(`(${sub})()`);
    const att=await q.evaluate(async()=>{const o={};for(const a of attachments())o[a.fid]=await pdfData(a);return o});
    const light=/leggero/.test(name);
    const attOk=Object.entries(src.att).every(([k,v])=>light&&k.startsWith('img_')?att[k]==null:att[k]===v);
    ok(got===want,`C) ${name}: dopo il ripristino in un'app vuota lo stato è identico (${got.length} caratteri)`,got===want?'':[...got].findIndex((c,i)=>c!==want[i])+': '+got.slice([...got].findIndex((c,i)=>c!==want[i])-80,[...got].findIndex((c,i)=>c!==want[i])+80));
    ok(attOk,`C) ${name}: allegati uguali (scontrini${light?' assenti, come previsto nel leggero':''}, cedolino e i 2 file dei Documenti)`,JSON.stringify(Object.fromEntries(Object.entries(att).map(([k,v])=>[k,v?v.length:v]))));
    ok(!q.errs.length,`C) ${name}: nessun errore`,JSON.stringify(q.errs));await q.context().close();
  }

  // ---------- D) CSV esportato ----------
  {const q=await openApp(b);
    const r=await q.evaluate(async d=>{state=normalize(d);idxValid=false;
      state.expenses.push({id:'w1',date:'2026-12-03',amount:12.5,category:state.cats[0],note:'=1+1 "virgolette"; punto e virgola 🍕',u:1,tag:'@x'});
      state.incomes.push({id:'w2',date:'2026-12-03',amount:0.1,note:'-reso',u:1});render();
      let csv='';window.download=(n,c)=>{csv=c};exportCsv();
      const tot=s=>Math.round(s.reduce((a,e)=>a+e.amount,0)*100),sal=()=>Math.round(Object.values(state.salary).reduce((a,v)=>a+v,0)*100);
      const before=[state.expenses.length,state.incomes.length,tot(state.expenses),tot(state.incomes),sal()];
      state=normalize({expenses:[],incomes:[],cats:[]});idxValid=false;render();
      await startImport(new File([csv],'budget.csv'));doImport();
      const after=[state.expenses.length,state.incomes.length,tot(state.expenses),tot(state.incomes),sal()];
      return{before,after,bom:csv.charCodeAt(0)===0xFEFF,line:csv.split('\r\n').find(l=>l.includes('virgolette')),head:csv.split('\r\n')[0]}},gen());
    ok(r.bom&&r.head.slice(1)==='"Tipo";"Data";"Categoria";"Nota";"Importo";"Etichetta";"Conto"','D) CSV: BOM UTF-8 e «;» (si apre bene in Excel italiano)',r.head);
    ok(r.line==='"Spesa";"03/12/2026";"'+r.line.split('";"')[2]+'";"\'=1+1 ""virgolette""; punto e virgola 🍕";"12,5";"\'@x";""','D) CSV: decimali con la virgola, virgolette raddoppiate, «=» e «@» neutralizzati con l\'apostrofo',r.line);
    ok(JSON.stringify(r.before)===JSON.stringify(r.after),'D) CSV reimportato in un\'app vuota: stesse spese, entrate, stipendi e totali',JSON.stringify(r));
    await q.context().close()}

  // ---------- E) Excel ----------
  const L='Categoria lunga 🍕🚗 àèìòù fine';
  const weird={expenses:[
    {id:'w1',date:'2026-12-03',amount:0.1,category:'=Varie',note:'=1+1',u:1},{id:'w2',date:'2026-12-03',amount:0.2,category:'=Varie',note:'+39 333',u:1},
    {id:'w3',date:'2026-12-04',amount:123.45,category:L,note:'@cmd 🧾 "virgolette" e \'apici\'',u:1},
    {id:'w4',date:'2026-12-05',amount:10,category:'Casa*',note:'x',u:1},{id:'w5',date:'2026-12-05',amount:20,category:'Casa e bollette',note:'y',u:1},
    {id:'w6',date:'2026-12-06',amount:3,category:'Bar?',note:'z',u:1},{id:'w7',date:'2026-12-06',amount:4,category:'Bar1',note:'z',u:1},
    {id:'w8',date:'2026-12-07',amount:5,category:'~Tilde',note:'',u:1},{id:'w9',date:'2026-02-28',amount:19.99,category:'Caffè 🍵',note:'a'.repeat(300),u:1,tag:'#viaggio 🏖'},
    {id:'w10',date:'2025-01-01',amount:-3.33,category:'Caffè 🍵',note:'reso',u:1}],
    incomes:[{id:'i1',date:'2026-12-10',amount:250.5,note:'=HYPERLINK("http://x")',u:1}],
    cats:['=Varie',L,'Casa*','Casa e bollette','Bar?','Bar1','~Tilde','Caffè 🍵'],
    groups:[{id:'g1',name:'Svago 🎉 & "altro"',icon:'🎉',color:'#123456',budget:100,order:1,u:1},{id:'g2',name:'Casa*',icon:'',color:'#654321',budget:50,order:2,u:1}],
    catGroup:{'=Varie':'g1','Caffè 🍵':'g1','Casa e bollette':'g2'},budgets:{'Caffè 🍵':20,[L]:5,'Casa*':15,'Bar?':2},salary:{'2026-12':1000.1,'2026-11':999.99},
    accounts:[{id:'a1',name:'Conto 💳 *principale*',icon:'',initial:100,since:'2020-01-01',order:0,u:1}],
    goals:[{id:'o1',name:'Vacanza? estate',target:1000,u:1}],goalMoves:[{id:'m1',goal:'o1',date:'2026-11-02',amount:50,u:1}]};
  const hasLO=X.hasSoffice();if(!hasLO)console.log('⚠ LibreOffice non trovato: ricalcolo saltato');
  for(const[label,data]of[['nomi con = * ? ~ emoji e lunghi, mese con solo lo stipendio',weird],['app vuota',{expenses:[],incomes:[]}],['archivio grande inventato (gen.js)','gen']]){
    const q=await openApp(b,null,'Desktop Chrome');
    const r=await q.evaluate(async d=>{if(d==='gen')d=null;if(d){state=normalize(d);idxValid=false;render()}
      let blob=null;window.download=(n,c)=>{blob=c};await exportExcel();const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));
      const cat={};for(const e of state.expenses)if(e.date.startsWith('2026-'))cat[e.category]=Math.round(((cat[e.category]||0)+e.amount)*100)/100;
      return{b64:btoa(s),cat}},data==='gen'?(await q.evaluate(()=>1),require('./gen').gen()):data);
    await q.context().close();
    const buf=Buffer.from(r.b64,'base64'),v=check(buf);ok(v.errors.length===0,`E) Excel (${label}): validatore delle regole di Excel senza errori`,v.errors.slice(0,4).join(' | '));
    if(!hasLO)continue;
    const f=path.join(TMP,'x_'+label.replace(/\W+/g,'_').slice(0,20)+'.xlsx');fs.writeFileSync(f,buf);
    const z0=X.unzip(buf),s0=X.sharedStrings(z0),z=X.unzip(fs.readFileSync(X.recalcLO(f,path.join(TMP,'lo')))),s1=X.sharedStrings(z);
    const errs=[],diff=[];
    for(const[name]of X.sheetPaths(z0)){const a=X.cells(z0,name,s0),c=X.cells(z,name,s1);
      for(const[ref,x]of c)if(x.t==='e'||/^(#(VALUE|REF|NAME|DIV|N\/A|NUM|NULL)|Err:)/.test(String(x.v)))errs.push(name+'!'+ref+' '+x.v);
      for(const[ref,x]of a)if(x.f!=null&&typeof x.v==='number'){const y=c.get(ref);if(!y||typeof y.v!=='number'||Math.abs(y.v-x.v)>0.006)diff.push(`${name}!${ref} ${x.v}→${y&&y.v}`)}}
    ok(!errs.length,`E) Excel (${label}): LibreOffice ricalcola senza errori (prima: riferimento circolare nel mese con solo lo stipendio)`,errs.slice(0,5).join(' | '));
    ok(!diff.length,`E) Excel (${label}): ogni formula ricalcolata = valore dell'app salvato nel file`,diff.slice(0,6).join(' | '));
    if(data===weird){const C=X.cells(z,'Categorie',s1),byName={};for(const[ref,x]of C)if(/^A\d+$/.test(ref)&&+ref.slice(1)>=5){const t=C.get('N'+ref.slice(1));if(t&&typeof t.v==='number')byName[x.v]=t.v}
      const keys=['=Varie','Casa*','Casa e bollette','Bar?','Bar1','~Tilde',L];
      ok(keys.every(k=>Math.abs((byName[k]??-1)-(r.cat[k]||0))<0.006),'E) Categorie dopo il ricalcolo: «=Varie», «Casa*», «Bar?», «~Tilde» contano solo le proprie spese (prima «Casa*» prendeva anche «Casa e bollette»)',JSON.stringify(byName)+' / '+JSON.stringify(r.cat))}
  }
  // Excel di Budget Flow reimportato in un'app vuota: anche gli stipendi
  {const q=await openApp(b);const r=await q.evaluate(async d=>{state=normalize(d);idxValid=false;render();let blob=null;window.download=(n,c)=>{blob=c};await exportExcel();
      const sal=()=>Math.round(Object.values(state.salary).reduce((a,v)=>a+v,0)*100),tot=s=>Math.round(s.reduce((a,e)=>a+e.amount,0)*100);
      const before=[state.expenses.length,state.incomes.length,tot(state.expenses),tot(state.incomes),sal(),Object.keys(state.salary).length];
      state=normalize({expenses:[],incomes:[]});idxValid=false;render();await startImport(new File([blob],'Budget Flow.xlsx'));doImport();
      const after=[state.expenses.length,state.incomes.length,tot(state.expenses),tot(state.incomes),sal(),Object.keys(state.salary).length];
      // seconda volta: nessun doppione (stipendi compresi)
      await startImport(new File([blob],'Budget Flow.xlsx'));const again=imp.txs.filter(t=>t.sel).length;$('impDlg').close();
      return{before,after,again}},gen());
    ok(JSON.stringify(r.before)===JSON.stringify(r.after),'E) Excel di Budget Flow reimportato: spese, entrate e STIPENDI tornano tutti (prima gli stipendi si perdevano)',JSON.stringify(r));
    ok(r.again===0,'E) stesso Excel reimportato una seconda volta: niente doppioni, stipendi compresi',r.again);
    ok(!q.errs.length,'E) nessun errore',JSON.stringify(q.errs));await q.context().close()}

  // ---------- F) scontrini, bollette, stampa ----------
  {const q=await openApp(b);await q.context().route(/^https?:\/\/(?!localhost)/,r=>r.abort());   // niente rete: nessun motore va scaricato per questi controlli
    const r=await q.evaluate(async()=>{const out={};
      out.iso=parseReceiptText('NEGOZIO INVENTATO\nTOTALE 9,99\n2026-11-12 10:00').date;
      out.it=parseReceiptText('BAR INVENTATO\nTOTALE 2,50\n06/11/26').date;
      const msgs=[];const o=window.toast;window.toast=(m,a)=>{msgs.push(m);return o(m,a)};
      await scanBill(new File(['non sono un pdf'],'finto.pdf',{type:'application/pdf'}));out.notPdf=[msgs.pop()||'',!!pendingReceipt];
      await scanBill(new File([],'vuoto.pdf',{type:'application/pdf'}));out.empty=[msgs.pop()||'',!!pendingReceipt];
      window.toast=o;if($('modal').open)$('modal').close();
      // stampa del mese (riepilogo): numeri leggibili anche per un mese vuoto
      const pr=[];for(const[Y,M]of[[2026,12],[2031,1]]){openSummary(Y,M);window.print=()=>{};$('sumPdf').click();pr.push($('printArea').textContent);dispatchEvent(new Event('afterprint'));if($('sumDlg').open)$('sumDlg').close()}
      out.print=pr;
      // calendario (.ics) delle scadenze: righe di al massimo 75 byte senza spezzare emoji e lettere accentate
      const title='Àèìòù caffè '.repeat(5)+'🍕🍕🍕 pizza 🚗 auto «è» '.repeat(3);
      state.recurring.push({id:'rc_r4',note:title,category:state.cats[0],amount:12.5,day:28,start:'2026-12',u:now()});
      const ics=buildIcs(2,'none').text;const bytes=ics.split('\r\n').map(l=>new TextEncoder().encode(l).length);
      const unf=ics.replace(/\r\n /g,'');out.ics={max:Math.max(...bytes),bad:/\uFFFD/.test(new TextDecoder().decode(new TextEncoder().encode(ics)))||/[\uD800-\uDFFF]/.test(ics.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g,'')),ok:unf.includes('SUMMARY:'+title.replace(/[,;]/g,c=>'\\'+c))};
      return out});
    ok(r.iso==='2026-11-12'&&r.it==='2026-11-06','F) scontrino: data anche nel formato 2026-11-12',JSON.stringify([r.iso,r.it]));
    ok(/non è un PDF/.test(r.notPdf[0])&&!r.notPdf[1]&&/non è un PDF/.test(r.empty[0])&&!r.empty[1],'F) bolletta: un file che non è un PDF (o vuoto) non resta allegato alla spesa',JSON.stringify([r.notPdf,r.empty]));
    ok(r.print.every(t=>t.length>40&&/€/.test(t)&&!/NaN|undefined|Infinity/.test(t)),'F) stampa del riepilogo del mese (anche un mese vuoto) senza NaN/undefined',r.print.map(t=>t.slice(0,80)).join(' || '));
    ok(r.ics.max<=75&&!r.ics.bad&&r.ics.ok,'F) calendario .ics: righe ≤ 75 byte, emoji e accenti interi (prima il taglio a 74 caratteri poteva spezzare un\'emoji)',JSON.stringify(r.ics));
    ok(!q.errs.length,'F) nessun errore',JSON.stringify(q.errs));await q.context().close()}

  await b.close();
  console.log(bad?`\n${bad} controlli FALLITI`:'\nTUTTO OK');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
