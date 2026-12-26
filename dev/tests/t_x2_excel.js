// Esperto X2 (2026.12.69): file Excel — grafica, grafici, dashboard, stampa e compatibilità con Microsoft Excel.
// 1) genera il file dall'app (archivio inventato di dev/guide/demo.js, dati di esempio, archivio vuoto, nomi strani)
// 2) lo passa al validatore dev/tests/xlsx_check.js (regole che Excel applica all'apertura) e controlla che il validatore
//    scopra davvero gli errori (5 file rovinati apposta)
// 3) controlla stili, grafici, dashboard, collegamenti «← Indice», stampa
// 4) lo apre con LibreOffice headless (PDF e ricalcolo delle formule): la dashboard deve dare gli stessi numeri dell'app,
//    e cambiando un importo, il mese scelto o un budget i numeri della dashboard devono cambiare di conseguenza
// 5) misura il tempo di creazione con 11.000 spese. Solo dati inventati. Esce con 1 se qualcosa non va.
const {chromium}=require('./lib'),{makeXlsx}=require('./xlsx_gen'),{check,unzip}=require('./xlsx_check'),{lo,which}=require('./xlsx_lo');
const fs=require('fs'),path=require('path'),os=require('os'),zlib=require('zlib');
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
const TMP=fs.mkdtempSync(path.join(os.tmpdir(),'bf_x2_'));
// ZIP minimale (senza compressione) per riscrivere un file dopo una modifica
const crc=b=>zlib.crc32?zlib.crc32(b):(()=>{let c=~0;for(const x of b){c^=x;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1}return ~c>>>0})();
function rezip(map){const parts=[],cen=[];let off=0;
  for(const[name,data]of map){const nm=Buffer.from(name),h=Buffer.alloc(30),c=Buffer.alloc(46),k=crc(data);
    h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(0x0800,6);h.writeUInt32LE(k,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(nm.length,26);
    c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x0800,8);c.writeUInt32LE(k,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(nm.length,28);c.writeUInt32LE(off,42);
    parts.push(h,nm,data);cen.push(c,nm);off+=30+nm.length+data.length}
  const cs=Buffer.concat(cen),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(map.size,8);e.writeUInt16LE(map.size,10);e.writeUInt32LE(cs.length,12);e.writeUInt32LE(off,16);
  return Buffer.concat([...parts,cs,e])}
const edit=(buf,part,fn)=>{const m=unzip(buf);m.set(part,Buffer.from(fn(m.get(part).toString('utf8'))));return rezip(m)};
const csvRows=t=>{const rows=[];let row=[],cur='',q=false;for(let i=0;i<t.length;i++){const ch=t[i];
  if(q){if(ch==='"'){if(t[i+1]==='"'){cur+='"';i++}else q=false}else cur+=ch}
  else if(ch==='"')q=true;else if(ch===','){row.push(cur);cur=''}else if(ch==='\n'){row.push(cur);rows.push(row);row=[];cur=''}else if(ch!=='\r')cur+=ch}
  if(cur||row.length){row.push(cur);rows.push(row)}return rows};
const num=s=>s==null||s===''?NaN:+String(s).replace(/[€\s%]/g,'').replace(/\./g,'').replace(',','.');
// valori della Dashboard dopo il ricalcolo di LibreOffice (la Dashboard è il primo foglio: è quello che esce nel CSV)
const dash=(buf,name)=>{const f=path.join(TMP,name+'.xlsx');fs.writeFileSync(f,buf);const c=lo(f,'csv',path.join(TMP,'csv'));const R=csvRows(fs.readFileSync(c,'utf8'));return ref=>{const m=/^([A-Z])(\d+)$/.exec(ref);return(R[+m[2]-1]||[])[m[1].charCodeAt(0)-65]??''}};
const near=(a,b)=>Math.abs(a-b)<0.015;

(async()=>{
  const b=await chromium.launch();
  // ---------- 1. file d'esempio con l'archivio inventato ----------
  const A=await makeXlsx(b,'demo',{keep:true}),p=A.page;
  fs.writeFileSync(path.join(TMP,'demo.xlsx'),A.buf);
  ok(!A.errs.length,'nessun errore nella pagina durante la creazione '+JSON.stringify(A.errs));
  const app=await p.evaluate(()=>{const s=(Y,M)=>round2(expMonth(Y,M).reduce((t,e)=>t+e.amount,0));
    const grp=state.groups.find(g=>g.name==='Spesa'),cs=groupCats(grp.id);
    return{dic:s(2026,12),gen:s(2026,1),yr:round2([...Array(12)].reduce((t,_,i)=>t+s(2026,i+1),0)),spesaDic:round2(expMonth(2026,12).filter(e=>cs.includes(e.category)).reduce((t,e)=>t+e.amount,0)),spesaBud:grp.budget,
      top1:(()=>{const m={};for(const e of state.expenses)if(e.date.startsWith('2026-'))m[e.category]=(m[e.category]||0)+e.amount;return Object.entries(m).sort((a,b)=>b[1]-a[1])[0]})()}});
  await p.context().close();

  // ---------- 2. validatore ----------
  const V=check(A.buf);
  ok(V.errors.length===0,`validatore: nessun errore (${V.info.sheets.length} fogli, ${V.info.charts} grafici, ${V.info.tables} tabelle, ${V.info.cf} formattazioni condizionali)`+(V.errors.length?'\n      '+V.errors.slice(0,8).join('\n      '):''));
  ok(V.warnings.length===0,'validatore: nessun avviso (adattamento alla pagina e filtri dichiarati) '+V.warnings.slice(0,3).join(' | '));
  // il validatore deve accorgersi dei problemi veri: 5 file rovinati apposta
  const sheetPart=name=>{const m=unzip(A.buf);const wb=m.get('xl/workbook.xml').toString();const id=[...wb.matchAll(/<sheet name="([^"]+)" sheetId="(\d+)"/g)].find(x=>x[1]===name)[2];return `xl/worksheets/sheet${id}.xml`};
  const mustFail=[
    ['ordine sbagliato in <worksheet>',edit(A.buf,sheetPart('Riepilogo'),x=>{const pm=x.match(/<pageMargins[^>]*\/>/)[0];return x.replace(pm,'').replace('<sheetData>',pm+'<sheetData>')})],
    ['intestazione della tabella diversa',edit(A.buf,[...unzip(A.buf)].find(([k,v])=>/^xl\/tables\//.test(k)&&v.toString().includes('name="Importo"'))[0],x=>x.replace('name="Importo"','name="Importi"'))],
    ['posizione delle etichette vietata nella ciambella',edit(A.buf,'xl/charts/chart'+(()=>{const m=unzip(A.buf);for(const[k,v]of m)if(/charts\/chart\d+\.xml$/.test(k)&&v.toString().includes('doughnutChart'))return k.match(/\d+/)[0]})()+'.xml',x=>x.replace('<c:showLegendKey','<c:dLblPos val="outEnd"/><c:showLegendKey'))],
    ['priorità ripetuta nella formattazione condizionale',edit(A.buf,sheetPart('Riepilogo'),x=>x.replace(/priority="2"/,'priority="1"'))],
    ['stile di cella inesistente',edit(A.buf,sheetPart('Dashboard'),x=>x.replace('s="1"','s="999"'))],
  ];
  for(const[what,buf]of mustFail){const r=check(buf);ok(r.errors.length>0,`validatore: scopre «${what}» → ${r.errors[0]||'(niente)'}`)}

  // ---------- 3. grafica, grafici, navigazione, stampa ----------
  const S=V.info.sheets,by=n=>S.find(s=>s.name===n),unz=unzip(A.buf),styles=unz.get('xl/styles.xml').toString(),wb=unz.get('xl/workbook.xml').toString();
  ok(S[0].name==='Dashboard'&&S[0].selected&&/activeTab="0"/.test(wb),'la Dashboard è il primo foglio e si apre per prima');
  ok(S[1].name==='Indice','l\'Indice è il secondo foglio');
  const D=by('Dashboard');
  ok(D.charts>=4&&['barChart','lineChart','doughnutChart'].every(t=>D.types.includes(t)),`Dashboard: ${D.charts} grafici (colonne+linea, ciambella, anni, budget): ${[...new Set(D.types)].join(', ')}`);
  ok(D.series.every(f=>/^(Riepilogo|Anni|Dashboard|Categorie)!\$/.test(f)),'Dashboard: i grafici leggono intervalli del file (si aggiornano con i dati)');
  ok(D.hidden.length===2&&D.zoom==='90','Dashboard: colonne di appoggio nascoste, zoom 90%');
  const dashXml=unz.get(sheetPart('Dashboard')).toString();
  ok(/<c r="G4" s="8" t="s">/.test(dashXml)&&/<dataValidation type="list"[^>]*sqref="G4:H4"><formula1>"Gennaio,Febbraio/.test(dashXml),'Dashboard: mese scelto con un menu (cella gialla G4)');
  ok((dashXml.match(/<c r="[BFJN](8|13)"[^>]*><f>/g)||[]).length>=7,'Dashboard: le tessere sono formule, non numeri fissi');
  ok(S.filter(s=>s.name!=='Indice').every(s=>s.links.some(l=>l.loc==='Indice!A1'&&/Indice/.test(l.text))),'ogni foglio ha il collegamento «← Indice»');
  ok(by('Indice').links.length>=S.length-1,`Indice: un collegamento per ogni foglio (${by('Indice').links.length})`);
  ok(S.every(s=>s.tab),'ogni scheda ha un colore');
  ok(S.every(s=>s.fitToPage&&/&P/.test(s.footer)),'stampa: tutti i fogli larghi una pagina, piè di pagina con nome e numero di pagina');
  ok(['Movimenti','Riepilogo','Categorie','Dic 2026'].every(n=>by(n).printTitles),'stampa: intestazioni ripetute su ogni pagina (Movimenti, Riepilogo, Categorie, mesi)');
  ok(S.filter(s=>/^(Riepilogo|Categorie|Anni|Budget|Movimenti|Dic 2026)$/.test(s.name)).every(s=>s.frozen),'intestazioni bloccate nei fogli lunghi');
  ok(/<fgColor rgb="FF3B4FD8"\/>/.test(styles)&&/#,##0\.00\\ &quot;€&quot;/.test(styles)&&/dd\/mm\/yyyy/.test(styles),'stili: intestazioni indaco come l\'app, euro e date italiane');
  ok(/<dxfs count="6">/.test(styles),'stili: 6 formati condizionali (negativo, oltre budget, righe alternate, OK, attenzione, riga a zero)');
  const dic=by('Dic 2026'),dicXml=unz.get(sheetPart('Dic 2026')).toString();
  ok(dic.types.includes('barChart')&&/operator="equal"><formula>"Attenzione"/.test(dicXml)&&/<hyperlink ref="A2" location="'Nov 2026'!A1"/.test(dicXml),'foglio del mese: barre per categoria, stato colorato, collegamento al mese prima');
  const chartXml=[...unz].filter(([k])=>/charts\/chart\d+\.xml$/.test(k)).map(([,v])=>v.toString());
  ok(chartXml.every(x=>/<c:title>/.test(x)&&/<c:lang val="it-IT"\/>/.test(x)),'tutti i grafici hanno un titolo e la lingua italiana');
  ok(!chartXml.some(x=>(x.match(/<c:ser>/g)||[]).length>12),'nessun grafico con più di 12 serie (prima: 31 categorie impilate)');

  // ---------- 4. altri archivi: dati di esempio, vuoto, nomi strani ----------
  const weird={expenses:[{id:'w1',date:'2026-12-03',amount:12.5,category:'Caffè & "bar" l\'altro <x>',note:'nota <con> & "virgolette" \u0007',u:1},{id:'w2',date:'2026-11-03',amount:-4,category:'Libri',note:'reso',u:1}],
    incomes:[],cats:['Caffè & "bar" l\'altro <x>','Libri'],groups:[{id:'g1',name:'Svago & "altro"',icon:'',color:'#123456',budget:100,order:1,u:1}],catGroup:{'Caffè & "bar" l\'altro <x>':'g1','Libri':'g1'},budgets:{Libri:20},salary:{'2026-12':1000}};
  for(const[kind,label]of[['esempio','dati di esempio dell\'app'],[{expenses:[],incomes:[]},'archivio vuoto'],[weird,'nomi con & " \' < > e caratteri di controllo']]){
    const r=await makeXlsx(b,kind),v=check(r.buf);ok(!r.errs.length&&v.errors.length===0,`validatore: ${label} → ${v.errors.length} errori ${v.errors.slice(0,3).join(' | ')}`);
    if(kind===weird)fs.writeFileSync(path.join(TMP,'strani.xlsx'),r.buf);
  }

  // ---------- 5. LibreOffice: si apre, si stampa e le formule danno i numeri dell'app ----------
  if(!which())console.log('⚠ LibreOffice non trovato: controlli con LibreOffice saltati');
  else{
    const pdf=lo(path.join(TMP,'demo.xlsx'),'pdf',path.join(TMP,'pdf'));ok(fs.statSync(pdf).size>100000,'LibreOffice apre il file e lo converte in PDF');
    const strani=lo(path.join(TMP,'strani.xlsx'),'pdf',path.join(TMP,'pdf'));ok(fs.existsSync(strani),'LibreOffice apre anche il file con i nomi strani');
    const d0=dash(A.buf,'d0');
    ok(near(num(d0('B8')),app.dic),`Dashboard «Speso nel mese» = app (${d0('B8')} / ${app.dic})`);
    ok(near(num(d0('B13')),app.yr),`Dashboard «Spese dell'anno» = app (${d0('B13')} / ${app.yr})`);
    ok(d0('C38')===app.top1[0]&&near(num(d0('F38')),round(app.top1[1])),`Dashboard: categoria più cara = app (${d0('C38')} ${d0('F38')})`);
    const rowSpesa=[...Array(12)].map((_,i)=>38+i).find(r=>d0('J'+r)==='Spesa');
    ok(rowSpesa&&near(num(d0('O'+rowSpesa)),app.spesaDic)&&near(num(d0('M'+rowSpesa)),app.spesaBud),`Dashboard: budget del gruppo «Spesa» = app (${d0('M'+rowSpesa)} / speso ${d0('O'+rowSpesa)} = ${app.spesaDic})`);
    // file «vivo»: +1000 € all'ultima spesa (dicembre 2026) nel foglio Movimenti
    const mvPart=sheetPart('Movimenti');let lastRow=0;
    const b1=edit(A.buf,mvPart,x=>{const rows=[...x.matchAll(/<row r="(\d+)"[^>]*>(?:(?!<\/row>).)*?<c r="D\1"[^>]*t="s"><v>(\d+)<\/v><\/c>(?:(?!<\/row>).)*?<\/row>/g)];
      const sst=unzip(A.buf).get('xl/sharedStrings.xml').toString().split('<si>').slice(1).map(s=>s.replace(/<[^>]+>/g,''));
      const last=rows.filter(m=>sst[+m[2]]==='Spesa').pop();lastRow=+last[1];
      return x.replace(new RegExp(`(<c r="H${lastRow}"[^>]*>)<v>([\\d.]+)</v>`),(m,a,v)=>`${a}<v>${+v+1000}</v>`)});
    const d1=dash(b1,'d1');
    ok(near(num(d1('B8')),app.dic+1000)&&near(num(d1('B13')),app.yr+1000),`modifica in Movimenti (riga ${lastRow} +1000 €) → Dashboard «Speso nel mese» ${d1('B8')} e «Spese dell'anno» ${d1('B13')}`);
    // mese scelto: gennaio
    const b2=edit(A.buf,sheetPart('Dashboard'),x=>x.replace(/<c r="G4" s="8" t="s"><v>\d+<\/v><\/c>/,'<c r="G4" s="8" t="inlineStr"><is><t>Gennaio</t></is></c>'));
    const d2=dash(b2,'d2');
    ok(near(num(d2('B8')),app.gen)&&/gennaio/i.test(d2('B6')),`mese scelto «Gennaio» → «Speso nel mese» ${d2('B8')} (app ${app.gen}), titolo «${d2('B6')}»`);
    // budget cambiato nel foglio Budget → la Dashboard lo segue
    const buPart=sheetPart('Budget');
    const b3=edit(A.buf,buPart,x=>{const sst=unzip(A.buf).get('xl/sharedStrings.xml').toString().split('<si>').slice(1).map(s=>s.replace(/<[^>]+>/g,''));
      const id=sst.indexOf('Spesa');const m=[...x.matchAll(new RegExp(`<c r="A(\\d+)"[^>]*t="s"><v>${id}</v></c>`,'g'))].pop();
      return x.replace(new RegExp(`(<c r="B${m[1]}"[^>]*>)<v>[\\d.]+</v>`),'$1<v>1500</v>')});
    const d3=dash(b3,'d3');
    ok(near(num(d3('M'+rowSpesa)),1500)&&near(num(d3('M'+(rowSpesa+[...Array(12)].map((_,i)=>i).find(i=>d0('J'+(rowSpesa+i))==='Totale')))),num(d0('M'+(rowSpesa+[...Array(12)].map((_,i)=>i).find(i=>d0('J'+(rowSpesa+i))==='Totale'))))+300),`budget di «Spesa» portato a 1500 € nel foglio Budget → Dashboard ${d3('M'+rowSpesa)}, totale aggiornato`);
  }

  // ---------- 6. velocità con 11.000 spese ----------
  const G=await makeXlsx(b,'gen');
  let oldMs=null;const OLD=process.env.OLD||path.resolve(__dirname,'../../../old/index.html');
  if(fs.existsSync(OLD)){const {execFileSync}=require('child_process');try{const out=execFileSync('node',[path.join(__dirname,'xlsx_gen.js'),path.join(TMP,'old.xlsx'),'gen'],{env:{...process.env,APP:OLD},encoding:'utf8'});oldMs=+out.match(/, ([\d.]+) s,/)[1]*1000}catch(e){}}
  ok(G.ms<6000&&(oldMs==null||G.ms<oldMs*1.6+400),`creazione con ${G.n} spese: ${(G.ms/1000).toFixed(2)} s${oldMs!=null?` (versione di prima ${(oldMs/1000).toFixed(2)} s)`:''}`);
  await b.close();
  fs.rmSync(TMP,{recursive:true,force:true});
  console.log(bad?`\nFALLITI: ${bad}`:'\nTUTTO OK');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
function round(x){return Math.round(x*100)/100}
