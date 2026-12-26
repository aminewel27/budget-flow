// Genera il file Excel dall'app con dati INVENTATI e lo salva.
// Uso: node dev/tests/xlsx_gen.js uscita.xlsx [demo|gen|esempio]   (APP=... per un'altra copia)
//   demo = archivio di dev/guide/demo.js (11.000 spese, gruppi, budget, obiettivi, conto); gen = dev/tests/gen.js; esempio = dati di esempio dell'app
const {chromium,openApp}=require('./lib');
const fs=require('fs');
const dataOf=kind=>kind==='esempio'?null:kind==='gen'?require('./gen').gen():kind==='demo'?require('../guide/demo').demo():kind;
// makeXlsx(browser, 'demo'|'gen'|'esempio'|oggetto con i dati) → {buf, ms, n, errs, page?}
async function makeXlsx(b,kind='demo',{keep=false}={}){
  const p=await openApp(b,null,'Desktop Chrome');
  const r=await p.evaluate(async d=>{
    if(d){state=normalize(d);idxValid=false;render()}
    let blob=null;const orig=window.download;window.download=(n,c)=>{blob=c};
    const t0=performance.now();await exportExcel();const ms=performance.now()-t0;window.download=orig;
    if(!blob)return{err:'nessun file'};
    const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));
    return{b64:btoa(s),ms,n:state.expenses.length};
  },dataOf(kind));
  if(!keep)await p.context().close();
  if(r.err)throw new Error(r.err);
  return{buf:Buffer.from(r.b64,'base64'),ms:r.ms,n:r.n,errs:p.errs,page:keep?p:null};
}
module.exports={makeXlsx};
if(require.main===module)(async()=>{const b=await chromium.launch();const r=await makeXlsx(b,process.argv[3]||'demo');
  fs.writeFileSync(process.argv[2]||'out.xlsx',r.buf);console.log(`${r.n} spese, ${(r.ms/1000).toFixed(2)} s, ${r.buf.length} byte, errori pagina: ${JSON.stringify(r.errs)}`);await b.close()})();
