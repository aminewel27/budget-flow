// B4 · file Excel (2026.12.71, 5 esperti): come l'app, che in Analisi non mostra le voci a 0 €, il file non mette in evidenza
// le righe senza spese: categorie e gruppi a zero in grigio chiaro (formattazione condizionale «viva», segue anno e mese scelti),
// zero scritto «–», nessuna etichetta «0 €» / «0%» nei grafici, classifica della Dashboard senza numeri sui posti vuoti,
// «Altre categorie» a zero senza «0,0%», righe libere di Conti e Debiti senza il bordo del totale.
// Con LibreOffice: ricalcolo = valori salvati (0 differenze, 0 errori) e, cambiando le categorie in Movimenti, le righe a zero
// e la classifica cambiano da sole. Solo dati INVENTATI (dev/guide/demo.js e dati di esempio dell'app).
// Uso: node dev/tests/t_b4_excel.js
const fs=require('fs'),path=require('path'),os=require('os');
const {chromium}=require('./lib');const {check}=require('./xlsx_check');const {makeXlsx}=require('./xlsx_gen');const X=require('./xl_tools');
const OUT=fs.mkdtempSync(path.join(os.tmpdir(),'bf-b4-'));
let fails=0;const ok=(c,msg,extra='')=>{console.log(`${c?'OK  ':'FAIL'} ${msg}${extra?' · '+extra:''}`);if(!c)fails++};
const MONEYZ='28',MONEY='3',MONEYT='4';

(async()=>{
  const b=await chromium.launch();
  const D=await makeXlsx(b,'demo'),E=await makeXlsx(b,'esempio');await b.close();
  ok(!D.errs.length&&!E.errs.length,'nessun errore in pagina',[...D.errs,...E.errs].join(' | '));
  console.log(`demo: ${D.buf.length} byte, ${Math.round(D.ms)} ms · esempio: ${E.buf.length} byte`);
  for(const[n,x]of[['demo',D],['esempio',E]]){const V=check(x.buf);ok(!V.errors.length&&!(V.warnings||[]).length,`validatore delle regole di Excel (${n}): 0 errori, 0 avvisi`,V.errors.slice(0,3).join(' | '))}
  const FD=path.join(OUT,'demo.xlsx'),FE=path.join(OUT,'esempio.xlsx');fs.writeFileSync(FD,D.buf);fs.writeFileSync(FE,E.buf);
  const Z=X.unzip(D.buf),part=n=>Z.get(X.sheetPaths(Z).get(n)).toString(),styleOf=(xml,ref)=>(xml.match(new RegExp(`<c r="${ref}"(?: s="(\\d+)")?`))||[])[1]||'0';
  const styles=Z.get('xl/styles.xml').toString();
  const dx=[...styles.matchAll(/<dxf>([\s\S]*?)<\/dxf>/g)].map(m=>m[1]);
  ok(dx.length===6&&/<font><color rgb="FFA3ABC4"\/><\/font>/.test(dx[5])&&!/<b\/>|<fill>/.test(dx[5]),'stili: formato condizionale n. 5 = testo grigio chiaro (senza grassetto né sfondo)');
  const zeroRules=xml=>[...xml.matchAll(/<conditionalFormatting sqref="([^"]+)"><cfRule type="expression" dxfId="5"[^>]*><formula>([^<]+)<\/formula>/g)].map(m=>({sq:m[1],f:X.unesc(m[2])}));

  // ---- Categorie: righe a zero nell'anno scelto in grigio, totale e media a zero = «–» ----
  const cx=part('Categorie'),cc=X.cells(Z,'Categorie');
  let oR=5;while(cc.get('A'+oR)&&cc.get('A'+oR).v!=='Altre categorie (non in elenco)')oR++;
  const cz=zeroRules(cx);
  ok(cz.some(r=>r.sq===`A5:A${oR}`&&r.f==='ROUND($N5,2)=0')&&cz.some(r=>r.sq===`R5:S${oR}`),`Categorie: nome, tipo e gruppo in grigio quando il totale dell’anno scelto è 0 (A5:A${oR}, R:S)`,JSON.stringify(cz));
  ok(['N','O'].every(c=>[5,6,oR].every(r=>styleOf(cx,c+r)===MONEYZ)),'Categorie: «Totale anno» e «Media mensile» scrivono «–» per lo zero, come i mesi');
  const zeroCats=[...cc.entries()].filter(([k,v])=>/^N\d+$/.test(k)&&+k.slice(1)>=5&&+k.slice(1)<oR&&v.v===0).length;
  console.log(`     categorie a zero nell’anno della demo: ${zeroCats}`);

  // ---- Budget: categorie e gruppi senza budget e senza spese nel mese in grigio; speso e media a zero = «–» ----
  const bx=part('Budget'),bc=X.cells(Z,'Budget'),bz=zeroRules(bx);
  ok(bz.some(r=>/^A5:A\d+$/.test(r.sq)&&r.f==='AND(N($B5)=0,ROUND(N($C5),2)=0)'),'Budget: categoria senza budget e senza spese nel mese scelto in grigio (resta nell’elenco dei menu)',JSON.stringify(bz));
  const gHead=[...bc.entries()].find(([k,v])=>/^A\d+$/.test(k)&&v.v==='Gruppo')?.[0];
  if(gHead){const g1=+gHead.slice(1)+1;ok(bz.some(r=>r.sq.startsWith(`A${g1}:A`)&&r.f===`AND(N($B${g1})=0,ROUND(N($C${g1}),2)=0)`),`Budget: anche i gruppi senza budget e senza spese (da A${g1})`)}
  ok(['C','E'].every(c=>[5,6,7].every(r=>styleOf(bx,c+r)===MONEYZ))&&styleOf(bx,'J5')===MONEY,'Budget: «Speso nel mese» e «Media» scrivono «–» per lo zero (il dettaglio J-U resta com’era)');

  // ---- Gruppi ----
  const gx=part('Gruppi'),gz=zeroRules(gx);
  ok(gz.some(r=>/^A5:B\d+$/.test(r.sq)&&r.f==='ROUND(N($O5),2)=0'),'Gruppi: gruppo senza spese nell’anno scelto in grigio');

  // ---- grafici: niente «0 €» / «0%» sulle barre vuote ----
  const charts=[...Z.keys()].filter(k=>/^xl\/charts\/chart\d+\.xml$/.test(k)).map(k=>Z.get(k).toString());
  const fmts=charts.flatMap(x=>[...x.matchAll(/<c:dLbls?>(?:<c:idx val="\d+"\/>)?<c:numFmt formatCode="([^"]+)"/g)].map(m=>X.unesc(m[1])));
  ok(fmts.length>=60&&fmts.every(f=>/^(#,##0 "€";-#,##0 "€";|0%;;)$/.test(f)),`etichette dei grafici: lo zero non si scrive (${fmts.length} etichette, formati ${[...new Set(fmts)].join(' | ')})`);

  // ---- Dashboard: classifica, «Altre categorie», speso dei budget ----
  const dx2=part('Dashboard'),dc=X.cells(Z,'Dashboard');
  ok([38,39,45].every(r=>dc.get('B'+r)?.f===`IF($S${r}=0,"",${r-37})`),'Dashboard: il numero della classifica (1-8) compare solo se c’è la categoria');
  ok(styleOf(dx2,'F46')===MONEYZ&&/F46<0.005/.test(dc.get('G46')?.f||'')&&styleOf(dx2,'H46')===MONEYZ,'Dashboard: «Altre categorie» a zero = «–» senza «0,0%»');
  const bRow=[...dc.entries()].find(([k,v])=>/^J\d+$/.test(k)&&+k.slice(1)>=38&&v.f&&/^Budget!/.test(v.f))?.[0];
  ok(bRow&&styleOf(dx2,'O'+bRow.slice(1))===MONEYZ,'Dashboard: «Speso» del budget a zero = «–»');

  // ---- foglio del mese: «Altre categorie» ----
  const mName=[...X.sheetPaths(Z).keys()].find(n=>/^[A-Z][a-z]{2} \d{4}$/.test(n)),mx=part(mName),mc=X.cells(Z,mName);
  const oc=[...mc.entries()].find(([k,v])=>/^H\d+$/.test(k)&&v.v==='Altre categorie')?.[0].slice(1);
  ok(oc&&styleOf(mx,'I'+oc)===MONEYZ&&mc.get('J'+oc).f===`IF(I${oc}*$B$5,I${oc}/$B$5,"")`&&mc.get('J'+oc).v==null,`${mName}: «Altre categorie» a zero = «–» e niente «0,0%»`);

  // ---- Conti e Debiti: le righe libere non hanno il bordo del totale ----
  const ox=part('Conti'),oc2=X.cells(Z,'Conti');let lastAcc=2;while(oc2.get('A'+(lastAcc+1))?.v)lastAcc++;
  ok(styleOf(ox,'J2')===MONEYT&&[1,2,3].every(i=>styleOf(ox,'J'+(lastAcc+i))===MONEY),`Conti: «Saldo oggi» in evidenza solo sui conti veri, righe libere ${lastAcc+1}-${lastAcc+3} senza bordo`);
  if(X.sheetPaths(Z).has('Debiti')){const qx=part('Debiti'),qc=X.cells(Z,'Debiti');const free=[...qc.entries()].filter(([k,v])=>/^N\d+$/.test(k)&&v.f&&/^IF\(\$K/.test(v.f)&&!qc.get('K'+k.slice(1))?.v).map(([k])=>k);
    ok(free.length>=3&&free.every(k=>styleOf(qx,k)===MONEY),`Debiti: righe libere del riepilogo per persona senza bordo (${free.join(',')})`)}

  // ---- esempio (5 categorie): posti 6-8 vuoti, senza numero ----
  const ZE=X.unzip(E.buf),de=X.cells(ZE,'Dashboard');
  ok([43,44,45].every(r=>de.get('B'+r)?.v===''&&de.get('C'+r)?.v==='')&&de.get('B42')?.v===5,'esempio: classifica con 5 categorie, posti 6-8 senza numero');

  if(!X.hasSoffice()){console.log('⚠ LibreOffice non disponibile: salto il ricalcolo');return end()}
  // ---- ricalcolo: valori salvati = ricalcolati ----
  const RZ=X.unzip(fs.readFileSync(X.recalcLO(FD,path.join(OUT,'rc'))));let diff=[],errs=[],n=0;
  for(const sh of['Dashboard','Categorie','Budget','Gruppi','Conti','Debiti',mName]){if(!X.sheetPaths(Z).has(sh))continue;const a=X.cells(Z,sh),c=X.cells(RZ,sh);
    for(const[k,v]of a){if(v.f==null)continue;const w=c.get(k);n++;
      if(w&&typeof w.v==='string'&&/^#(N\/A|VALUE|REF|DIV|NAME|NUM|NULL)/.test(w.v))errs.push(sh+'!'+k+' '+w.v);
      else if(typeof v.v==='number'&&!(w&&typeof w.v==='number'&&Math.abs(w.v-v.v)<=0.011))diff.push(`${sh}!${k} ${v.v}→${w&&w.v}`);
      else if(v.v==null||v.v===''){if(w&&w.v!=null&&w.v!==''&&w.v!==0)diff.push(`${sh}!${k} vuoto→${w.v}`)}}}
  ok(!diff.length&&!errs.length,`ricalcolo LibreOffice (demo): ${n} formule, 0 differenze e 0 errori`,diff.slice(0,4).concat(errs.slice(0,4)).join(' | '));
  // ---- file «vivo»: cambio le categorie in Movimenti (esempio) ----
  // «Bar e caffè» (2 righe) → «Supermercato»: la categoria va a zero; una spesa «Extra» → «Ristorante» (non in elenco) → «Altre categorie»
  const Z1=X.unzip(E.buf),mp=X.sheetPaths(Z1).get('Movimenti'),mv=X.cells(Z1,'Movimenti');let x=Z1.get(mp).toString();
  const setStr=(ref,t)=>{const re=new RegExp(`<c r="${ref}"([^>]*?) t="s"><v>\\d+</v></c>`);if(!re.test(x))throw new Error('cella '+ref);x=x.replace(re,`<c r="${ref}"$1 t="inlineStr"><is><t>${t}</t></is></c>`)};
  const rowsBar=[...mv.entries()].filter(([k,v])=>/^E\d+$/.test(k)&&v.v==='Bar e caffè').map(([k])=>k),rowExtra=[...mv.entries()].find(([k,v])=>/^E\d+$/.test(k)&&v.v==='Extra')[0];
  const amtExtra=mv.get('H'+rowExtra.slice(1)).v;
  rowsBar.forEach(k=>setStr(k,'Supermercato'));setStr(rowExtra,'Ristorante');Z1.set(mp,Buffer.from(x));
  const F1=path.join(OUT,'vivo.xlsx');fs.writeFileSync(F1,X.zip(Z1));const R1=X.unzip(fs.readFileSync(X.recalcLO(F1,path.join(OUT,'rc1'))));
  const c1=X.cells(R1,'Categorie'),barRow=[...c1.entries()].find(([k,v])=>/^A\d+$/.test(k)&&v.v==='Bar e caffè')?.[0].slice(1);
  const ez=zeroRules(X.unzip(E.buf).get(X.sheetPaths(ZE).get('Categorie')).toString());
  ok(barRow&&c1.get('N'+barRow).v===0&&ez.some(r=>r.f==='ROUND($N5,2)=0'),`Categorie: «Bar e caffè» ora a 0 → la regola del grigio (ROUND($N${barRow},2)=0) è vera`,barRow&&JSON.stringify(c1.get('N'+barRow)));
  const d1=X.cells(R1,'Dashboard'),names=[38,39,40,41,42].map(r=>d1.get('C'+r)?.v),ranks=[38,39,40,41,42].map(r=>d1.get('B'+r)?.v);
  ok(!names.includes('Bar e caffè')&&ranks.slice(0,4).join()==='1,2,3,4'&&(ranks[4]===''||ranks[4]==null)&&(names[4]===''||names[4]==null),`Dashboard: la classifica scende a 4 categorie e il 5° posto resta senza numero (${names.join(', ')} · ${ranks.join(',')})`);
  const tot=d1.get('F47').v,alt=d1.get('F46').v,altP=d1.get('G46').v;
  ok(Math.abs(alt-amtExtra)<0.011&&Math.abs(altP-amtExtra/tot)<1e-6,`Dashboard: la spesa spostata in una categoria nuova finisce in «Altre categorie» (${alt} €, ${(altP*100).toFixed(1)}%)`);
  const m1=X.cells(R1,'Dic 2026'),oc1=[...m1.entries()].find(([k,v])=>/^H\d+$/.test(k)&&v.v==='Altre categorie')?.[0].slice(1);
  ok(oc1&&Math.abs(m1.get('I'+oc1).v-amtExtra)<0.011&&Math.abs(m1.get('J'+oc1).v-amtExtra/m1.get('B5').v)<1e-6,`Dic 2026: «Altre categorie» ${m1.get('I'+oc1)?.v} € e la percentuale ricompare (${(m1.get('J'+oc1)?.v*100).toFixed(1)}%)`);
  end();
})().catch(e=>{console.error(e);process.exit(1)});
function end(){console.log(fails?`\nFALLITI: ${fails}`:'\nTUTTO OK');process.exit(fails?1:0)}
