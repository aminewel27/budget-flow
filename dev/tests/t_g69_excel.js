// Giudice 69 · file Excel unito (formule di X1 + grafica e Dashboard di X2): anno e mese si scelgono SOLO nella Dashboard.
// Controlla che cambiando anno/mese nella Dashboard seguano Riepilogo, Categorie, Gruppi, Budget e Dashboard (= numeri dell'app),
// che una riga aggiunta in Movimenti arrivi alla Dashboard e che ogni grafico legga celle con formule (si aggiorna con i dati).
// Solo dati INVENTATI (dev/guide/demo.js). Uso: node dev/tests/t_g69_excel.js   (senza LibreOffice salta il ricalcolo)
const fs=require('fs'),path=require('path'),os=require('os');
const {chromium,openApp}=require('./lib');const {makeXlsx}=require('./xlsx_gen');const {check}=require('./xlsx_check');const {demo}=require('../guide/demo');const X=require('./xl_tools');
const OUT=fs.mkdtempSync(path.join(os.tmpdir(),'bf-g69-'));
let fails=0;const ok=(c,msg,extra='')=>{console.log(`${c?'OK  ':'FAIL'} ${msg}${extra?' · '+extra:''}`);if(!c)fails++};
const near=(a,b,t=0.011)=>typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=t;
const serial=iso=>{const[Y,M,D]=iso.split('-').map(Number);return(Date.UTC(Y,M-1,D)-Date.UTC(1899,11,30))/864e5};
function setCell(Z,sheet,ref,val){
  const p=X.sheetPaths(Z).get(sheet);let x=Z.get(p).toString();
  const re=new RegExp(`<c r="${ref}"([^>]*?)(?:/>|>[\\s\\S]*?</c>)`);const s=(x.match(re)||[])[1]?.match(/ s="\d+"/)?.[0]||'';
  if(!re.test(x))throw new Error('cella assente '+sheet+'!'+ref);
  x=x.replace(re,typeof val==='number'?`<c r="${ref}"${s}><v>${val}</v></c>`:`<c r="${ref}"${s} t="inlineStr"><is><t>${val}</t></is></c>`);Z.set(p,Buffer.from(x));
}
function addRow(Z,sheet,r,vals){const p=X.sheetPaths(Z).get(sheet);let x=Z.get(p).toString();
  x=x.replace('</sheetData>',`<row r="${r}">${Object.entries(vals).map(([c,v])=>typeof v==='number'?`<c r="${c}${r}"><v>${v}</v></c>`:`<c r="${c}${r}" t="inlineStr"><is><t>${v}</t></is></c>`).join('')}</row></sheetData>`);Z.set(p,Buffer.from(x))}

(async()=>{
  const b=await chromium.launch();const p=await openApp(b,null,'Desktop Chrome');
  await p.clock.setFixedTime(new Date());
  await p.evaluate(d=>{state=normalize(d);idxValid=false;year=2026;render()},demo());
  const r=await p.evaluate(async()=>{
    const bk=await xlBook();const blob=await buildXlsx(bk.sheets,bk.names);
    const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));
    const sum=a=>Math.round(a.reduce((x,y)=>x+y,0)*100)/100, ex=f=>sum(state.expenses.filter(f).map(e=>e.amount));
    const by={};for(const e of state.expenses)if(e.date.startsWith('2025-'))by[e.category]=(by[e.category]||0)+e.amount;
    return{b64:btoa(s),today:todayStr(),app:{y25:ex(e=>e.date.startsWith('2025-')),mar25:ex(e=>e.date.startsWith('2025-03')),
      sup25:ex(e=>e.date.startsWith('2025-03')&&e.category==='Supermercato'),cur:ex(e=>e.date.startsWith(todayStr().slice(0,7))),
      top25:Object.entries(by).sort((a,b)=>b[1]-a[1])[0][0]}};
  });
  ok(!p.errs.length,'nessun errore in pagina',p.errs.join(' | '));
  await b.close();
  const FILE=path.join(OUT,'demo.xlsx');fs.writeFileSync(FILE,Buffer.from(r.b64,'base64'));const Z=X.unzip(fs.readFileSync(FILE)),app=r.app;
  // ---- scelta di anno e mese in un posto solo ----
  const dsh=X.cells(Z,'Dashboard'),rie=X.cells(Z,'Riepilogo'),bud=X.cells(Z,'Budget');
  ok(dsh.get('C4').f==null&&typeof dsh.get('C4').v==='number'&&dsh.get('G4').f==null,'Dashboard: anno (C4) e mese (G4) sono celle da compilare');
  ok(rie.get('B2').f==='Dashboard!$C$4'&&/Dashboard!\$C\$4/.test(bud.get('B2').f)&&/Dashboard!\$R\$4/.test(bud.get('B2').f),'Riepilogo e Budget seguono anno e mese della Dashboard',`${rie.get('B2').f} · ${bud.get('B2').f}`);
  const shx=n=>Z.get(X.sheetPaths(Z).get(n)).toString();
  ok(/sqref="C4"><formula1>&quot;\d{4}(,\d{4})*&quot;/.test(shx('Dashboard').replace(/"/g,'&quot;'))||/sqref="C4"><formula1>"\d{4}/.test(shx('Dashboard')),'Dashboard: menu a tendina dell’anno');
  ok(!/<dataValidation[^>]*sqref="B2"/.test(shx('Riepilogo'))&&!/<dataValidation[^>]*sqref="B2"/.test(shx('Budget')),'nessun menu doppio: Riepilogo e Budget non hanno più una propria scelta');
  // ---- ogni grafico legge celle esistenti con formule (quindi si aggiorna) ----
  const charts=[...Z.keys()].filter(k=>/^xl\/charts\/chart\d+\.xml$/.test(k));let badRef=[];
  const cellCache=new Map(),cellsOf=n=>{if(!cellCache.has(n))cellCache.set(n,X.cells(Z,n));return cellCache.get(n)};
  for(const k of charts)for(const m of Z.get(k).toString().matchAll(/<c:val>[\s\S]*?<c:f>([^<]+)<\/c:f>/g)){
    const f=X.unesc(m[1]),mm=f.match(/^'?(.+?)'?!\$([A-Z]+)\$(\d+):\$([A-Z]+)\$(\d+)$/);if(!mm){badRef.push(f);continue}
    const name=mm[1].replace(/''/g,"'"),c=cellsOf(name),ref=mm[2]+mm[3];if(!c.get(ref)?.f)badRef.push(f);
  }
  ok(!badRef.length,`grafici: tutte le serie (${charts.length} grafici) partono da celle con formule`,badRef.slice(0,4).join(' | '));
  if(!X.hasSoffice()){console.log('⚠ LibreOffice non disponibile: salto il ricalcolo');return finish()}
  // ---- anno 2025, mese Marzo scelti nella Dashboard ----
  const Z1=X.unzip(fs.readFileSync(FILE));setCell(Z1,'Dashboard','C4',2025);setCell(Z1,'Dashboard','G4','Marzo');
  const F1=path.join(OUT,'anno.xlsx');fs.writeFileSync(F1,X.zip(Z1));const R1=X.unzip(fs.readFileSync(X.recalcLO(F1,path.join(OUT,'rc1'))));
  const c=n=>X.cells(R1,n);const D1=c('Dashboard'),R1c=c('Riepilogo'),B1=c('Budget'),C1=c('Categorie'),G1=c('Gruppi');
  ok(R1c.get('B2').v===2025&&near(R1c.get('F17').v,app.y25)&&near(R1c.get('F7').v,app.mar25),'Riepilogo segue l’anno 2025 = app',`${R1c.get('F17').v} / ${app.y25}`);
  let tot='';for(const[ref,x]of C1)if(/^A\d+$/.test(ref)&&x.v==='Totale')tot=ref.slice(1);
  ok(C1.get('B2').v===2025&&near(C1.get('N'+tot).v,app.y25)&&G1.get('B2').v===2025,'Categorie e Gruppi seguono l’anno 2025');
  let sup='';for(const[ref,x]of B1)if(/^A\d+$/.test(ref)&&x.v==='Supermercato'&&!sup)sup=ref.slice(1);
  ok(B1.get('B2').v===serial('2025-03-01')&&near(B1.get('C'+sup).v,app.sup25),'Budget mostra marzo 2025 (Supermercato = app)',`${B1.get('C'+sup).v} / ${app.sup25}`);
  ok(near(D1.get('B8').v,app.mar25)&&near(D1.get('B13').v,app.y25)&&/Marzo 2025/.test(D1.get('B6').v)&&D1.get('C38').v===app.top25,'Dashboard: mese, anno, titolo e categoria più cara del 2025 = app',`${D1.get('B8').v} · ${D1.get('B6').v} · ${D1.get('C38').v}`);
  let bOk=0,bN=0;for(let rr=38;rr<60;rr++){const nm=D1.get('J'+rr)?.v;if(nm==='Totale')break;if(!nm||typeof nm!=='string')continue;let row='';for(const[ref,x]of B1)if(/^A\d+$/.test(ref)&&x.v===nm)row=ref.slice(1);bN++;if(row&&near(D1.get('O'+rr).v,B1.get('C'+row)?.v||0))bOk++;else console.log('   ?',rr,nm,row)}
  ok(bN>3&&bOk===bN,'Dashboard: speso del budget = foglio Budget dello stesso mese',`${bOk}/${bN}`);
  // ---- riga nuova in fondo a Movimenti (oggi): arriva fino alla Dashboard ----
  const Z2=X.unzip(fs.readFileSync(FILE));const mv=X.cells(Z2,'Movimenti');let last=1;for(const ref of mv.keys()){const m=ref.match(/^A(\d+)$/);if(m)last=Math.max(last,+m[1])}
  addRow(Z2,'Movimenti',last+1,{A:serial(r.today),D:'Spesa',E:'Libri',F:'libro di prova',H:50});
  const F2=path.join(OUT,'riga.xlsx');fs.writeFileSync(F2,X.zip(Z2));const R2=X.unzip(fs.readFileSync(X.recalcLO(F2,path.join(OUT,'rc2'))));
  const D0=X.cells(X.unzip(fs.readFileSync(X.recalcLO(FILE,path.join(OUT,'rc0')))),'Dashboard'),D2=X.cells(R2,'Dashboard');
  if(r.today.startsWith('2026-'))ok(near(D2.get('B8').v-D0.get('B8').v,50)&&near(D2.get('B13').v-D0.get('B13').v,50),'riga aggiunta in Movimenti → Dashboard (mese e anno) +50 €',`${D0.get('B8').v} → ${D2.get('B8').v}`);
  else console.log('     (riga di oggi non nel 2026: controllo della Dashboard saltato)');
  // ---- nomi strani anche in conti, prestiti (nome del foglio «Piano …»), debiti, obiettivi; una categoria con totale negativo ----
  {const W='Caffè & "bar" l\'altro <x>';
   const d={expenses:[{id:'w1',date:'2026-12-03',amount:12.5,category:W,note:'nota <con> & "virgolette"',acc:'a1',u:1},{id:'w2',date:'2026-11-03',amount:-4,category:'Libri',note:'reso',u:1}],
    incomes:[{id:'i1',date:'2026-12-01',amount:100,note:'x & y',acc:'a1'}],cats:[W,'Libri'],groups:[{id:'g1',name:'Svago & "altro"',icon:'',color:'#123456',budget:100,order:1,u:1}],catGroup:{[W]:'g1','Libri':'g1'},budgets:{Libri:20,[W]:15},salary:{'2026-12':1000},
    accounts:[{id:'a1',name:'Conto "A" & <B> l\'uno',icon:'🏦',initial:100,since:'2026-01-01',order:1,u:1}],
    debts:[{id:'d1',date:'2026-12-02',amount:10,person:'Zoë "Z" & <k>',dir:'they',note:'',acc:'a1',exp:'',settled:'',settleAcc:'',u:1}],
    loans:[{id:'l1',name:'Prestito [prova] l\'altro: & "x"',icon:'',P:3000,tan:3,n:24,start:'2026-01-15',fee:0,bank:0,ev:[],u:1}],
    goals:[{id:'o1',name:'Bici & "sella"',target:500,deadline:'',u:1}],goalMoves:[{id:'m1',goal:'o1',date:'2026-10-01',amount:50,note:'<a>'}]};
   const b2=await chromium.launch();const g=await makeXlsx(b2,d);await b2.close();const v=check(g.buf);
   const f=path.join(OUT,'strani.xlsx');fs.writeFileSync(f,g.buf);const Zw=X.unzip(g.buf),RCw=X.unzip(fs.readFileSync(X.recalcLO(f,path.join(OUT,'rcw'))));
   let n=0;const bad=[];for(const name of X.sheetPaths(Zw).keys()){const a=X.cells(Zw,name),cc=X.cells(RCw,name);for(const[ref,x]of a){if(x.f==null)continue;n++;const y=cc.get(ref);
     if((y&&y.t==='e')||!(typeof x.v==='number'?near(x.v,y?.v,0.006):String(x.v??'')===String(y?.v??'')))bad.push(`${name}!${ref} ${JSON.stringify(x.v)}/${JSON.stringify(y?.v)}`)}}
   ok(!g.errs.length&&!v.errors.length&&!bad.length,`nomi strani (conto, prestito, persona, obiettivo con & " ' < > [ ] :): validatore 0 errori, ${n} formule ricalcolate = app`,[...v.errors,...bad].slice(0,4).join(' | '))}
  finish();
  function finish(){console.log(fails?`\nFALLITI: ${fails}`:'\nTUTTO OK');fs.rmSync(OUT,{recursive:true,force:true});process.exit(fails?1:0)}
})().catch(e=>{console.error(e);process.exit(1)});
