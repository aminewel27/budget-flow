// A3 · grafica e comodità del file Excel (2026.12.70): nome del file, proprietà del documento, mesi brevi sotto i grafici,
// linee senza pallini quando i punti sono tanti, etichette leggibili sulla ciambella, celle gialle = da compilare nel Budget,
// colonne di calcolo raggruppate e chiuse, stampa del piano dei mutui senza le righe vuote, dati tecnici dei fogli mensili in grigio.
// Con LibreOffice: ricalcolo = valori salvati (0 differenze, 0 errori) e il budget scritto nella cella gialla arriva alla Dashboard.
// Solo dati INVENTATI (dev/guide/demo.js). Uso: node dev/tests/t_a3_excel.js
const fs=require('fs'),path=require('path'),os=require('os');
const {chromium,openApp}=require('./lib');const {check}=require('./xlsx_check');const {demo}=require('../guide/demo');const X=require('./xl_tools');
const OUT=fs.mkdtempSync(path.join(os.tmpdir(),'bf-a3-'));
let fails=0;const ok=(c,msg,extra='')=>{console.log(`${c?'OK  ':'FAIL'} ${msg}${extra?' · '+extra:''}`);if(!c)fails++};

(async()=>{
  const b=await chromium.launch();const p=await openApp(b,null,'Desktop Chrome');
  await p.evaluate(d=>{state=normalize(d);idxValid=false;year=2026;render()},demo());
  const r=await p.evaluate(async()=>{
    let got=null;const old=download;download=(n,blob)=>{got={n,blob}};const t0=performance.now();await exportExcel();const ms=performance.now()-t0;download=old;
    const u=new Uint8Array(await got.blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
    return{name:got.n,b64:btoa(s),ms,today:todayStr()};
  });
  ok(!p.errs.length,'nessun errore in pagina',p.errs.join(' | '));
  await b.close();
  const buf=Buffer.from(r.b64,'base64'),FILE=path.join(OUT,'demo.xlsx');fs.writeFileSync(FILE,buf);
  console.log(`file: «${r.name}», ${buf.length} byte, ${Math.round(r.ms)} ms`);
  ok(r.name===`Budget Flow ${r.today}.xlsx`,'nome del file chiaro: «Budget Flow AAAA-MM-GG.xlsx»',r.name);
  const V=check(buf);ok(!V.errors.length,'validatore delle regole di Excel: 0 errori',V.errors.slice(0,3).join(' | '));
  const Z=X.unzip(buf),part=n=>Z.get(X.sheetPaths(Z).get(n)).toString();
  // proprietà del documento
  const core=Z.get('docProps/core.xml').toString(),app=Z.get('docProps/app.xml').toString(),wb=Z.get('xl/workbook.xml').toString();
  ok(/<dc:title>Budget Flow — i tuoi dati al \d{2}\/\d{2}\/\d{4}<\/dc:title>/.test(core)&&/<dc:creator>Budget Flow<\/dc:creator>/.test(core)&&/<cp:lastModifiedBy>Budget Flow<\/cp:lastModifiedBy>/.test(core)&&/<dcterms:modified /.test(core)&&/<dc:description>/.test(core),'proprietà: titolo con la data, autore e ultimo autore «Budget Flow», descrizione');
  ok(/<Application>Budget Flow<\/Application>/.test(app)&&!/AppVersion/.test(app),'proprietà dell’applicazione senza numeri di versione che Excel potrebbe rifiutare');
  ok(/tabRatio="780"/.test(wb),'più spazio alle schede dei fogli in basso (tabRatio)');
  // grafici
  const charts=[...Z.keys()].filter(k=>/^xl\/charts\/chart\d+\.xml$/.test(k)).map(k=>Z.get(k).toString());
  const monthCh=charts.filter(x=>/Categorie!\$B\$4:\$M\$4/.test(x)&&/<c:lineChart>|<c:barChart>/.test(x)&&!/Gruppi!/.test(x));
  ok(monthCh.length>=4&&monthCh.every(x=>!/<c:catAx>[\s\S]*?rot="-2700000"[\s\S]*?<\/c:catAx>/.test(x)),`grafici dei 12 mesi con le etichette brevi Gen…Dic, dritte (${monthCh.length} grafici)`);
  const cat=X.cells(Z,'Categorie');ok(['B4','M4'].every(k=>cat.has(k))&&cat.get('B4').v==='Gen'&&cat.get('M4').v==='Dic','le etichette dei mesi sono le intestazioni del foglio Categorie');
  const longLines=charts.filter(x=>/<c:lineChart>/.test(x)&&[...x.matchAll(/<c:val>[\s\S]*?<c:ptCount val="(\d+)"/g)].some(m=>+m[1]>24));
  ok(longLines.length>0&&longLines.every(x=>/<c:symbol val="none"\/>/.test(x)&&/<c:tickLblSkip val="\d+"\/>/.test(x)),`linee con più di 24 punti (debito residuo) senza pallini e con un’etichetta ogni anno (${longLines.length})`);
  const short=charts.filter(x=>/<c:lineChart>/.test(x)&&!longLines.includes(x));
  ok(short.every(x=>/<c:symbol val="circle"\/><c:size val="5"\/>/.test(x)),'linee corte con pallini piccoli');
  const dough=charts.filter(x=>/<c:doughnutChart>/.test(x));
  ok(dough.length&&dough.every(x=>/<c:dLbls><c:dLbl><c:idx val="\d+"\/>[\s\S]*?srgbClr val="0B1433"/.test(x)),'ciambella: sulle fette chiare (giallo, grigio, corallo) la percentuale è scura e si legge');
  // Budget: celle gialle e dettaglio raggruppato
  const bx=part('Budget'),bc=X.cells(Z,'Budget'),yellowB=[...bx.matchAll(/<c r="B(\d+)" s="(\d+)"/g)].filter(m=>+m[1]>=5&&+m[1]<=20);
  ok(yellowB.length>=10&&yellowB.every(m=>m[2]==='43'),'Budget: la colonna B (budget) è gialla = da compilare, anche nelle righe vuote');
  ok([...bx.matchAll(/<c r="H(\d+)" s="(\d+)"/g)].filter(m=>+m[1]>=5&&+m[1]<=20).every(m=>m[2]==='44'),'Budget: la colonna H (gruppo) è gialla');
  const colsJ=[...bx.matchAll(/<col min="(\d+)"[^>]*?\/>/g)].map(m=>m[0]);
  ok(colsJ.filter(c=>/outlineLevel="1"/.test(c)&&/hidden="1"/.test(c)).length===12&&colsJ.some(c=>/min="22"[^>]*collapsed="1"/.test(c))&&/outlineLevelCol="1"/.test(bx),'Budget: il dettaglio dei 12 mesi (J-U) è raggruppato e chiuso, si apre con «+»');
  ok(/«\+»/.test(bc.get('D3')?.v||''),'Budget: la nota spiega celle gialle e come aprire il dettaglio');
  // Piano del mutuo: stampa senza le righe di riserva, colonne di calcolo raggruppate, «← Indice» visibile
  const pName=[...X.sheetPaths(Z).keys()].find(n=>n.startsWith('Piano '));
  if(pName){const px=part(pName),pc=X.cells(Z,pName),nRates=+pc.get('B5').v;
    const area=(wb.match(new RegExp(`<definedName name="_xlnm.Print_Area" localSheetId="\\d+">'?${pName.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}'?!\\$A\\$1:\\$N\\$(\\d+)</definedName>`))||[])[1];
    ok(area&&+area<=10+nRates+2,`${pName}: si stampano solo le ${nRates} rate (fino alla riga ${area}), non le 120 righe di riserva`);
    ok([...px.matchAll(/<col min="(13|14)"[^>]*?\/>/g)].every(m=>/outlineLevel="1"/.test(m[0])&&/hidden="1"/.test(m[0])),`${pName}: «Rate totali» e «Rata di base» (calcolo) raggruppate e chiuse`);
    const link=[...pc.entries()].find(([k,v])=>/^[A-Z]+1$/.test(k)&&v.v==='← Indice');ok(link&&!['M1','N1'].includes(link[0]),`${pName}: «← Indice» in una colonna visibile (${link&&link[0]})`);
  }else ok(false,'manca il piano del mutuo nei dati inventati');
  // fogli dei mesi: dati tecnici in grigio, intestazione della colonna M
  const mName=[...X.sheetPaths(Z).keys()].find(n=>/^[A-Z][a-z]{2} \d{4}$/.test(n)),mx=part(mName),mc=X.cells(Z,mName);
  ok(/<c r="F4" s="38"/.test(mx)&&/<c r="F5" s="38"/.test(mx)&&/<c r="E4" s="9"/.test(mx),`${mName}: «Da riga di Movimenti» ed «Elenco» in grigio (dati tecnici)`);
  ok(mc.get('M10')?.v==='Tipo','fogli dei mesi: la colonna M (sotto-limite) ha l’intestazione «Tipo»');
  const dsh=X.cells(Z,'Dashboard');ok(/celle gialle/.test(dsh.get('J4')?.v||'')&&(dsh.get('J4').v.length<=80),'Dashboard: indicazione breve sulle celle gialle (non esce dalla pagina stampata)');
  if(!X.hasSoffice()){console.log('⚠ LibreOffice non disponibile: salto il ricalcolo');return end()}
  // ---- ricalcolo con LibreOffice: valori salvati = valori ricalcolati, nessun errore ----
  const RZ=X.unzip(fs.readFileSync(X.recalcLO(FILE,path.join(OUT,'rc'))));let diff=[],errs=[],n=0;
  for(const sh of ['Dashboard','Riepilogo','Categorie','Budget',pName,mName]){const a=X.cells(Z,sh),c=X.cells(RZ,sh);
    for(const[k,v]of a){if(v.f==null)continue;const w=c.get(k);n++;
      if(w&&typeof w.v==='string'&&/^#(N\/A|VALUE|REF|DIV|NAME|NUM|NULL)/.test(w.v))errs.push(sh+'!'+k+' '+w.v);
      else if(typeof v.v==='number'&&!(w&&typeof w.v==='number'&&Math.abs(w.v-v.v)<=0.011))diff.push(`${sh}!${k} ${v.v}→${w&&w.v}`)}}
  ok(!diff.length&&!errs.length,`ricalcolo LibreOffice: ${n} formule, 0 differenze e 0 errori`,diff.slice(0,4).concat(errs.slice(0,4)).join(' | '));
  // ---- la cella gialla del Budget è davvero «viva»: nuovo budget → Dashboard ----
  const Z1=X.unzip(buf),bp=X.sheetPaths(Z1).get('Budget');let x=Z1.get(bp).toString();
  const row=[...x.matchAll(/<c r="B(\d+)" s="43"><v>([\d.]+)<\/v><\/c>/g)][0];
  x=x.replace(`<c r="B${row[1]}" s="43"><v>${row[2]}</v></c>`,`<c r="B${row[1]}" s="43"><v>${+row[2]+100}</v></c>`);Z1.set(bp,Buffer.from(x));
  const F1=path.join(OUT,'budget.xlsx');fs.writeFileSync(F1,X.zip(Z1));const R1=X.unzip(fs.readFileSync(X.recalcLO(F1,path.join(OUT,'rc1'))));
  const findTot=Zx=>{const d=X.cells(Zx,'Dashboard');const k=[...d.entries()].find(([,v])=>v.v==='Totale'&&v.t)?.[0];return k?d.get('M'+k.slice(1)).v:null};
  const t0=findTot(RZ),t1=findTot(R1);ok(typeof t0==='number'&&Math.abs(t1-t0-100)<0.011,`budget +100 € nella cella gialla → totale dei budget della Dashboard ${t0} → ${t1}`);
  end();
})().catch(e=>{console.error(e);process.exit(1)});
function end(){console.log(fails?`\nFALLITI: ${fails}`:'\nTUTTO OK');process.exit(fails?1:0)}
