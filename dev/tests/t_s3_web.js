// S3 · sicurezza web e ingressi (solo dati INVENTATI, nessuna rete esterna: GitHub e cdn.jsdelivr.net sono finti, intercettati qui).
// 1. CSP: nessuna violazione in avvio, schede, finestre, import, Excel, backup, sincronizzazione finta, IA finta, PDF finto, service worker, stampa.
// 2. XSS: carichi malevoli in ogni campo (spese, entrate, categorie, gruppi, conti, debiti, documenti, mutui, obiettivi, cedolini, file importati,
//    dati arrivati dal Gist, testo letto dall'IA, indirizzo): nessun codice eseguito, nessun attributo on…/javascript: nella pagina.
// 3. Iniezione di formule: CSV con apostrofo davanti a = + - @; Excel: testi sempre come testo, mai dentro una formula.
// 4. File malformati o enormi (CSV, xlsx «zip bomb», righe a 1 miliardo, JSON rotto, PDF troppo grande): messaggio chiaro, app viva.
// Uso: node dev/tests/t_s3_web.js   (APP=/percorso/index.html per un'altra copia)
process.env.PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS='1';   // anche le richieste del service worker passano dai filtri qui sotto
const {chromium,devices}=require('playwright');
const http=require('http'),fs=require('fs'),path=require('path'),zlib=require('zlib'),crypto=require('crypto');
const {check:xlsxCheck,unzip}=require('./xlsx_check');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html'),ROOT=path.dirname(APP);
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+String(x).replace(/\s+/g,' ').slice(0,400):''));if(!c)fail++};

// ---------- sito locale (serve per il service worker: su file:// non esiste) ----------
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json','.css':'text/css'};
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);const f=path.join(ROOT,path.normalize(u==='/'?'/index.html':u));
  if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return}
  r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream','cache-control':'no-cache'});fs.createReadStream(f).pipe(r)});

// ---------- carichi malevoli: ognuno, se eseguito, chiama __x(n) ----------
const PAY=['<img src=x onerror=__x(1)>','"><svg onload=__x(2)>',"'><img src=x onerror=__x(3)>",'</title><svg onload=__x(4)>','javascript:__x(5)//',
  '<a href=javascript:__x(6)>a</a>','" onfocus="__x(7)" autofocus x="','<iframe srcdoc="<script>parent.__x(8)</script>">','</textarea><script>__x(9)</script>',
  '<math><a xlink:href=javascript:__x(10)>m','${__x(11)}{{__x(12)}}','<details open ontoggle=__x(13)>'];
const FORM=['=HYPERLINK("http://example.invalid","x")','+1+2','-3+4','@SUM(1,2)','=1+1'];
const P=i=>PAY[i%PAY.length];
function poisonState(){
  const cats=PAY.map((p,i)=>p.slice(0,60)+' c'+i).concat(FORM.map((f,i)=>f+' f'+i));
  const D=(m,d)=>`2026-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
  const expenses=[];let n=0;
  for(let m=1;m<=12;m++)cats.forEach((c,i)=>expenses.push({id:'x'+(n++),date:D(m,1+(i%27)),amount:10+i+m,category:c,note:(i%2?FORM[i%FORM.length]+' ':'')+P(i+m),
    tag:P(i).slice(0,28),u:1,...(i%5===0?{acc:'a1'}:{}),...(i%7===0?{split:{person:P(i+3).slice(0,28),total:40,paid:'me'}}:{})}));
  return{schema:1,expenses,
    incomes:[{id:'in1',date:D(12,3),amount:50,note:P(1),tag:P(2).slice(0,28),u:1},{id:'in2',date:D(11,3),amount:70,note:FORM[0],u:1}],
    recurring:[{id:'r1',day:5,amount:33,category:cats[0],note:P(4),start:'2026-01',end:'',u:1},{id:'r2',day:9,amount:12,category:cats[3],note:FORM[0],start:'2026-03',end:'',u:1}],
    goals:[{id:'g1',name:P(0).slice(0,38),target:1000,deadline:'2027-06',u:1},{id:'g2',name:FORM[0].slice(0,38),target:500,deadline:'',u:1}],
    goalMoves:[{id:'gm1',goal:'g1',date:D(12,2),amount:100,note:P(5),u:1}],
    groups:[{id:'gA',name:P(1).slice(0,28),icon:'<b>',color:'#7B61FF',budget:300,u:1},{id:'gB',name:FORM[0].slice(0,28),icon:'"',color:'#22AA88',budget:0,u:1},{id:'gC',name:'x onerror=__x(31) a',icon:'<img src',color:'" onmouseover="__x(32)',budget:50,u:1}],
    catGroup:Object.fromEntries(cats.map((c,i)=>[c,i%3===2?'gC':i%2?'gA':'gB'])),cats,
    accounts:[{id:'a1',name:P(0).slice(0,28),icon:'<i>',initial:500,since:'2026-01-01',u:1},{id:'a2',name:FORM[1],icon:'',initial:20,since:'2026-01-01',u:1}],
    transfers:[{id:'t1',date:D(12,4),amount:20,from:'a1',to:'a2',note:P(6).slice(0,78),u:1}],
    debts:[{id:'d1',date:D(12,6),amount:15,person:P(2).slice(0,28),dir:'they',note:P(8).slice(0,78),u:1},{id:'d2',date:D(11,6),amount:9,person:FORM[2],dir:'me',note:'',u:1}],
    docs:[{id:'o1',title:P(3).slice(0,58),type:'altro',date:D(12,1),expiry:'2027-01-10',note:P(7).slice(0,190),u:1,file:{fid:'pdf_o1',size:10,name:P(0)+'.pdf',mime:'application/pdf',data:'data:application/pdf;base64,JVBERi0xLjQK'}}],
    loans:[{id:'l1',name:P(1).slice(0,38),icon:'<u>',P:20000,tan:3,n:60,start:'2025-01-15',fee:0,bank:0,ev:[],u:1}],
    salary:{'2026-11':1500,'2026-12':1500},budgets:Object.fromEntries(cats.slice(0,6).map(c=>[c,100])),
    payslips:{'2026-12':{name:P(0)+'.pdf',size:10,addedAt:'2026-12-01T10:00:00Z',fid:'pdf_2026-12_1',data:'data:application/pdf;base64,JVBERi0xLjQK'}},
    prefs:{},catStyle:Object.fromEntries(cats.slice(0,4).map((c,i)=>[c,{c:i?'#112233':'red;}</style><img src=x onerror=__x(30)>',i:i?'<s>':'<img src'}])),stamps:{},tomb:{},meta:{}};
}

// ---------- GitHub e CDN finti ----------
function fakeGitHub(){const G=new Map();let k=0;
  return async route=>{const q=route.request(),u=new URL(q.url()),m=q.method(),j=(s,b)=>route.fulfill({status:s,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-expose-headers':'ETag'},body:JSON.stringify(b)});
    if(m==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE'}});
    if(u.pathname==='/user')return j(200,{login:'utente-prova'});
    if(u.pathname==='/gists'&&m==='GET')return j(200,[...G.values()].map(g=>({id:g.id,description:g.description})));
    if(u.pathname==='/gists'&&m==='POST'){const b=JSON.parse(q.postData()),id='g'+(++k);G.set(id,{id,description:b.description,files:b.files,updated_at:new Date().toISOString()});return j(201,G.get(id))}
    const mm=u.pathname.match(/^\/gists\/(\w+)$/);if(mm&&G.has(mm[1])){const g=G.get(mm[1]);
      if(m==='PATCH'){const b=JSON.parse(q.postData());for(const[f,v]of Object.entries(b.files||{}))if(v===null)delete g.files[f];else g.files[f]={...g.files[f],...v};g.updated_at=new Date().toISOString()}
      return j(200,{...g,files:Object.fromEntries(Object.entries(g.files).map(([f,v])=>[f,{filename:f,content:v.content,truncated:false}]))})}
    return j(404,{message:'Not Found'})}}
const CDN={
  // come tesseract.js vero: worker creato da un blob che carica il codice dal CDN, poi scarica i dati della lingua e compila WebAssembly
  'tesseract.esm.min.js':`export async function createWorker(){const w=new Worker(URL.createObjectURL(new Blob(['importScripts("https://cdn.jsdelivr.net/npm/tesseract.js@v6.0.1/dist/worker.min.js")'],{type:'application/javascript'})));
    await new Promise((res,rej)=>{w.onmessage=e=>e.data==='ok'?res():rej(new Error(e.data));w.onerror=()=>rej(new Error('worker'))});
    return{recognize:async()=>({data:{text:globalThis.__ocrText||'',blocks:[],confidence:90}}),terminate:async()=>w.terminate()}}
    export default{createWorker};`,
  'worker.min.js':`fetch('https://cdn.jsdelivr.net/npm/@tesseract.js-data/ita/4.0.0_best_int/ita.traineddata.gz').then(r=>r.arrayBuffer()).then(()=>WebAssembly.instantiate(new Uint8Array([0,97,115,109,1,0,0,0]))).then(()=>postMessage('ok'),e=>postMessage(String(e)))`,
  // come pdf.js vero (4.x): worker «module» da un blob che importa il codice dal CDN
  'pdf.min.mjs':`export const GlobalWorkerOptions={workerSrc:''};
    export function getDocument(o){return{promise:(async()=>{const w=new Worker(URL.createObjectURL(new Blob(['await import('+JSON.stringify(GlobalWorkerOptions.workerSrc)+');'],{type:'text/javascript'})),{type:'module'});
      await new Promise((res,rej)=>{w.onmessage=e=>res();w.onerror=()=>rej(new Error('pdf worker'))});w.terminate();
      const T=String(globalThis.__pdfText||'');
      return{numPages:1,getPage:async()=>({getViewport:()=>({width:600,height:800}),getTextContent:async()=>({items:T.split('\\n').map((s,i)=>({str:s,hasEOL:true,transform:[1,0,0,10,40,780-i*14],width:s.length*5,height:10}))}),render:()=>({promise:Promise.resolve()})}),destroy(){}}})()}}`,
  'pdf.worker.min.mjs':`postMessage('ok')`,
  'ita.traineddata.gz':'x'};
// pdf.js VERO (se installato qui): prova la CSP con il codice reale e il suo worker
const PDFJS_LOCAL=['/opt/node-tools/node_modules/pdfjs-dist/build/'].find(d=>fs.existsSync(d+'pdf.min.mjs'));
function minimalPdf(lines){const objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',null,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
  const st='BT /F1 12 Tf 50 780 Td 16 TL '+lines.map(l=>'('+l.replace(/[\\()]/g,'\\$&')+') Tj T*').join(' ')+' ET';objs[3]=`<< /Length ${st.length} >>\nstream\n${st}\nendstream`;
  let out='%PDF-1.4\n';const off=[];objs.forEach((o,i)=>{off.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
  const x=out.length;out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+off.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`;
  return Buffer.from(out,'latin1')}
async function fakeCdn(route){const u=new URL(route.request().url()),f=u.pathname.split('/').pop();
  if(route.realPdf&&PDFJS_LOCAL&&/pdfjs-dist/.test(u.pathname)&&fs.existsSync(PDFJS_LOCAL+f))return route.fulfill({status:200,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:fs.readFileSync(PDFJS_LOCAL+f)});
  if(CDN[f]!=null)return route.fulfill({status:200,contentType:f.endsWith('.gz')?'application/octet-stream':'text/javascript',headers:{'access-control-allow-origin':'*'},body:CDN[f]});
  return route.fulfill({status:200,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:'/* finto */'})}

// ---------- pagina con sorveglianza CSP / XSS ----------
async function newPage(b,base,{bypass=false,dev='Pixel 7',gh,realPdf=false}={}){
  const c=await b.newContext({...devices[dev],bypassCSP:bypass,acceptDownloads:true});gh=gh||fakeGitHub();
  await c.route('**/*',route=>{const u=new URL(route.request().url());
    if(u.hostname==='127.0.0.1')return route.continue();
    if(u.hostname==='api.github.com')return gh(route);
    if(u.hostname==='cdn.jsdelivr.net'){route.realPdf=realPdf;return fakeCdn(route)}
    if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))return route.fulfill({status:200,contentType:u.hostname.startsWith('fonts.g')&&u.pathname.startsWith('/css')?'text/css':'font/woff2',headers:{'access-control-allow-origin':'*'},body:''});
    return route.abort()});
  await c.addInitScript(()=>{window.__csp=[];window.__xss=[];window.__x=n=>window.__xss.push(n);
    document.addEventListener('securitypolicyviolation',e=>window.__csp.push(e.effectiveDirective+' '+(e.blockedURI||'')+' '+(e.sample||'').slice(0,60)));
    try{localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1}))}catch{}});
  const p=await c.newPage();p.csp=[];p.errs=[];
  p.on('console',m=>{if(/Content Security Policy|Refused to/i.test(m.text()))p.csp.push(m.text().slice(0,200))});
  p.on('pageerror',e=>p.errs.push(e.message));
  p.on('dialog',d=>{p.lastDialog=d.message();(p.dlgAccept?d.accept():d.type()==='confirm'?d.dismiss():d.accept()).catch(()=>{})});
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  await p.goto(base+'index.html');
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden,null,{timeout:30000});
  await p.waitForTimeout(300);await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close()});
  return p;
}
// tutto quello che è arrivato alla pagina come codice: violazioni CSP, carichi eseguiti, attributi pericolosi nel DOM
async function viol(p){const r=await p.evaluate(()=>{
    const bad=[];for(const el of document.querySelectorAll('*')){for(const a of el.attributes){if(/^on/i.test(a.name))bad.push(el.tagName+' '+a.name);
        if(/^(href|src|xlink:href|action|formaction|srcdoc)$/i.test(a.name)&&/^\s*javascript:/i.test(a.value))bad.push(el.tagName+' '+a.name+'=javascript:');
        if(a.name==='srcdoc')bad.push('srcdoc')}
      if(/^(SCRIPT|IFRAME|OBJECT|EMBED)$/.test(el.tagName)&&!(el.tagName==='SCRIPT'&&el.parentNode&&(el.src.includes('app.js')||el.closest('head')||el===document.body.lastElementChild||!el.src&&el.textContent.includes('APP_VERSION')))&&!(el.tagName==='SCRIPT'&&el.src.includes('cdn.jsdelivr.net')))bad.push(el.tagName)}
    return{csp:window.__csp.slice(),xss:window.__xss.slice(),dom:[...new Set(bad)]}});
  r.console=p.csp.slice();return r}
const clean=v=>!v.csp.length&&!v.xss.length&&!v.dom.length&&!v.console.length;
const show=v=>JSON.stringify(v).slice(0,600);

// clic su tutto quello che si può toccare in ogni scheda e nelle finestre che si aprono (conferme rifiutate: nulla viene cancellato)
async function clickAround(p,max=70){
  return p.evaluate(async max=>{
    window.confirm=()=>false;window.prompt=()=>null;window.alert=()=>{};window.print=()=>{};window.open=()=>null;
    HTMLInputElement.prototype.showPicker=function(){};const fc=HTMLInputElement.prototype.click;HTMLInputElement.prototype.click=function(){if(this.type!=='file')fc.call(this)};
    const SKIP=/reset|elimina tutto|cancella tutto|profil|aggiorna ora|ricarica|btnApplyUpd|demoClear|btnWipe|wipe|esci|logout|lock|blocca|cambia utente/i;
    const vis=el=>el.offsetParent!==null&&!el.disabled;let n=0;const wait=()=>new Promise(r=>setTimeout(r,15));
    const tabs=['dash','cal','dom','graf','budget','anno','mov','dati'];
    for(const t of tabs){show(t);await wait();
      const els=[...document.querySelectorAll(`#${t} button,#${t} [role=button],#${t} summary,#${t} .item,#${t} [data-id],#${t} a[href^="#"]`)].filter(vis).slice(0,max);
      for(const el of els){if(SKIP.test((el.id||'')+' '+(el.textContent||'').slice(0,40)+' '+(el.className||'')))continue;
        try{el.click();n++}catch{}await wait();
        for(const d of document.querySelectorAll('dialog[open]')){
          for(const b of [...d.querySelectorAll('button:not([value=cancel]),summary,[role=tab]')].filter(vis).slice(0,8)){if(SKIP.test((b.id||'')+' '+b.textContent)||/salva|elimina|conferma|aggiungi|importa|^ok$/i.test(b.textContent.trim()))continue;try{b.click();n++}catch{}await wait()}
          try{d.close()}catch{}}
        try{closeAdd(true)}catch{}
        if(curTab!==t)show(t)}}
    return n},max)}

// ---------- file costruiti apposta ----------
function zipStore(entries){   // ZIP minimo: [{name, data(Buffer), method:0|8, usize?}]
  const loc=[],cen=[];let off=0;
  for(const e of entries){const name=Buffer.from(e.name),raw=e.method===8?zlib.deflateRawSync(e.data):e.data,crc=zlib.crc32?zlib.crc32(e.data):0,us=e.usize??e.data.length;
    const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(e.method,8);h.writeUInt32LE(crc>>>0,14);h.writeUInt32LE(raw.length,18);h.writeUInt32LE(us,22);h.writeUInt16LE(name.length,26);
    loc.push(h,name,raw);
    const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(e.method,10);c.writeUInt32LE(crc>>>0,16);c.writeUInt32LE(raw.length,20);c.writeUInt32LE(us,24);c.writeUInt16LE(name.length,28);c.writeUInt32LE(off,42);
    cen.push(c,name);off+=30+name.length+raw.length}
  const cd=Buffer.concat(cen),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(cd.length,12);end.writeUInt32LE(off,16);
  return Buffer.concat([...loc,cd,end])}
const xmlEsc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function xlsxWith(rowsXml,{sheetName='Movimenti',extra=[]}={}){
  const wb=`<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xmlEsc(sheetName)}" sheetId="1" r:id="rId1"/></sheets></workbook>`;
  const rels=`<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`;
  const sh=`<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`;
  return zipStore([{name:'xl/workbook.xml',data:Buffer.from(wb),method:8},{name:'xl/_rels/workbook.xml.rels',data:Buffer.from(rels),method:8},{name:'xl/worksheets/sheet1.xml',data:Buffer.from(sh),method:8},...extra])}
const isRow=(r,cells)=>`<row r="${r}">${cells.map((v,i)=>`<c r="${String.fromCharCode(65+i)}${r}" t="inlineStr"><is><t>${xmlEsc(v)}</t></is></c>`).join('')}</row>`;

(async()=>{
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));const base=`http://127.0.0.1:${srv.address().port}/`;
  const b=await chromium.launch();
  try{
  // ============ 0. la CSP c'è ed è quella giusta ============
  const html=fs.readFileSync(APP,'utf8'),meta=(html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)||[])[1]||'';
  const dir=Object.fromEntries(meta.split(';').map(s=>s.trim().split(/\s+/)).filter(a=>a[0]).map(a=>[a[0],a.slice(1)]));
  ok('CSP nel <meta>, prima di ogni script',!!meta&&html.indexOf('Content-Security-Policy')<html.indexOf('<script'));
  ok('CSP: default-src none, object-src none, base-uri none, form-action none',dir['default-src']?.[0]==="'none'"&&dir['object-src']?.[0]==="'none'"&&dir['base-uri']?.[0]==="'none'"&&dir['form-action']?.[0]==="'none'");
  ok('CSP: niente unsafe-inline/unsafe-eval negli script, niente * o https: generico',!/unsafe-inline|'unsafe-eval'|\s\*|\shttps:\s|\shttps:$|data:/.test(' '+(dir['script-src']||[]).join(' ')+' '));
  ok('CSP: connect-src solo il sito, api.github.com e i dati della lingua del motore di lettura (giudice 73: solo quella cartella)',JSON.stringify((dir['connect-src']||[]).sort())===JSON.stringify(["'self'",'https://api.github.com','https://cdn.jsdelivr.net/npm/@tesseract.js-data/ita/'].sort()),(dir['connect-src']||[]).join(' '));
  {const h=require('../tools/csp_hash');ok('CSP: impronte degli script inline aggiornate (node dev/tools/csp_hash.js)',h.update(html)===html&&h.inlineHashes(html).every(x=>meta.includes(x)))}
  ok('nessun gestore on…="" nell\'HTML (la CSP li bloccherebbe)',!/<[^>]+\son[a-z]+=/i.test(html.replace(/<script>[\s\S]*?<\/script>/g,'')));
  ok('Referrer-Policy no-referrer',/<meta name="referrer" content="no-referrer">/.test(html));
  ok('link esterni con target=_blank hanno rel=noopener',[...html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)].every(m=>/rel="[^"]*noopener/.test(m[0])));
  {const js=fs.readFileSync(path.join(ROOT,'app.js'),'utf8');ok('app.js: nessun eval / new Function / setTimeout con testo',!/\beval\(|new Function\(|setTimeout\(\s*['"`]|setInterval\(\s*['"`]/.test(js))}

  // ============ 1. CSP in tutti i percorsi (dati normali inventati) ============
  {const p=await newPage(b,base);
    ok('avvio senza violazioni CSP né errori',clean(await viol(p))&&!p.errs.length,show(await viol(p))+p.errs);
    await p.evaluate(d=>{state=normalize(d);idxValid=false;save();render()},require('./gen').gen());
    const n=await clickAround(p,60);const v=await viol(p);
    ok(`schede e finestre (${n} tocchi) senza violazioni CSP`,clean(v)&&n>100,show(v));
    // tema chiaro/scuro, stile personalizzato, carattere arrotondato
    await p.evaluate(()=>{for(const t of['light','dark','black']){local.theme=t;applyTheme()}applyTheme()});
    // stampa
    await p.emulateMedia({media:'print'});await p.evaluate(()=>{dispatchEvent(new Event('beforeprint'));dispatchEvent(new Event('afterprint'))});await p.emulateMedia({media:'screen'});
    // Excel, CSV, backup
    const dl=await p.evaluate(async()=>{const got=[];const old=download;download=(n,c)=>got.push(n);try{await exportExcel();exportCsv();await downloadJson()}finally{download=old}return got});
    ok('Excel, CSV e backup creati',dl.length>=2,JSON.stringify(dl));
    // file Excel vero scaricato col clic (Blob + <a download>)
    const [d1]=await Promise.all([p.waitForEvent('download',{timeout:60000}),p.evaluate(()=>exportExcel())]);ok('download del file Excel dal browser',/\.xlsx$/.test(d1.suggestedFilename()),d1.suggestedFilename());
    const v2=await viol(p);ok('stampa, temi, Excel, CSV, backup senza violazioni CSP',clean(v2),show(v2));
    // import CSV e xlsx (file dell'app stessa), backup JSON
    p.dlgAccept=true;
    await p.setInputFiles('#impFile',{name:'banca.csv',mimeType:'text/csv',buffer:Buffer.from('Data;Descrizione;Importo\n01/12/2026;Spesa prova;-12,50\n02/12/2026;Bar prova;-3,00\n')});
    await p.waitForFunction(()=>$('impDlg').open,null,{timeout:10000});await p.evaluate(()=>$('impDlg').close());
    const xb=await p.evaluate(async()=>{let blob;const old=download;download=(n,c)=>{blob=c};await exportExcel();download=old;const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)});
    await p.setInputFiles('#impFile',{name:'budget.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:Buffer.from(xb,'base64')});
    await p.waitForFunction(()=>$('impDlg').open,null,{timeout:20000});await p.evaluate(()=>$('impDlg').close());
    const bk=await p.evaluate(()=>JSON.stringify(state));
    await p.setInputFiles('#importFile',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(bk)});await p.waitForTimeout(800);
    const v3=await viol(p);ok('import CSV, Excel e backup senza violazioni CSP',clean(v3)&&!p.errs.length,show(v3)+p.errs);
    // IA finta (motore di lettura dal CDN: worker da blob + WebAssembly) e PDF finto (pdf.js: worker «module» da blob)
    p.dlgAccept=false;
    const ai=await p.evaluate(async()=>{globalThis.__ocrText='SUPERMERCATO PROVA\nTOTALE EURO 12,34\n';try{await ocrWorker();ocrRelease();return 'ok'}catch(e){return 'err '+e.message}});
    ok('IA finta: motore dal CDN (worker blob + WebAssembly) permesso dalla CSP',ai==='ok',ai);
    const pdf=await p.evaluate(async()=>{globalThis.__pdfText='Bolletta prova\nTotale da pagare 45,60 €\nScadenza 10/01/2027\n'.repeat(2);try{return (await pdfText(new Uint8Array([37,80,68,70]))).slice(0,20)}catch(e){return 'err '+e.message}});
    ok('PDF finto: pdf.js dal CDN (worker module da blob) permesso dalla CSP',/Bolletta/.test(pdf),pdf);
    // sincronizzazione finta su api.github.com
    const sy=await p.evaluate(async()=>{show('dati');$('syncToken').value='ghp_'+'x'.repeat(36);$('syncPass').value='passphrase-di-prova';await connectSync();await syncNow(true);return{ok:!!sync&&!!sync.gistId,err:syncSt.error||''}});
    ok('sincronizzazione finta (api.github.com) permessa dalla CSP',sy.ok&&!sy.err,JSON.stringify(sy));
    const v4=await viol(p);ok('IA, PDF e sincronizzazione senza violazioni CSP',clean(v4),show(v4));
    // QR: il file dal CDN viene rifiutato per l'integrità (qui è finto), ma non dalla CSP
    await p.evaluate(()=>loadScript(QR_URL).catch(()=>{}));await p.waitForTimeout(300);
    ok('libreria del QR dal CDN permessa dalla CSP (bloccata solo dal controllo di integrità)',!(await viol(p)).csp.some(x=>/jsdelivr/.test(x)),show(await viol(p)));
    await p.context().close()}

  // ============ 1b. service worker: cache, aggiornamento, niente dati personali ============
  {const p=await newPage(b,base);
    await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForTimeout(500);
    await p.reload();await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden,null,{timeout:30000});
    const sw=await p.evaluate(async()=>{const out={ctrl:!!navigator.serviceWorker.controller,caches:{}};for(const k of await caches.keys()){const c=await caches.open(k);out.caches[k]=[];
        for(const r of await c.keys()){const res=await c.match(r),t=await res.clone().text().catch(()=>'');const u=r.url.replace(location.origin,'');
          out.caches[k].push({u,pers:/\/__rem$/.test(u)?!/^\{("(on|h|last|shown)":[^,{}]*,?)*\}$/.test(t):/expenses|"amount"|budget_flow_|"note"/.test(t)&&!/app\.js|index\.html|\/$/.test(u)})}}return out});
    const urls=Object.values(sw.caches).flat();
    ok('service worker attivo e pagina servita dalla cache',sw.ctrl&&urls.some(x=>/\/index\.html$|\/$/.test(x.u)),JSON.stringify(sw).slice(0,300));
    ok('in cache solo i file dell\'app (pagina, codice, icone, manifest), niente dati',urls.every(x=>/^(\/(|index\.html|app\.js\?v=[\w.]+|manifest\.webmanifest|icon-[\w-]+\.png|apple-touch-icon\.png|__rem)|https:\/\/fonts\.(googleapis|gstatic)\.com\/.*)$/.test(x.u)&&!x.pers),JSON.stringify(urls));
    ok('version.json e api.github.com mai in cache',!urls.some(x=>/version\.json|github/.test(x.u)));
    // un sito estraneo non può infilare file con «Condividi»: la richiesta cross-site viene respinta
    const st=await p.evaluate(async()=>{const fd=new FormData();fd.append('file',new File(['a;b'],'x.csv'));const r=await fetch('./share-target',{method:'POST',body:fd,redirect:'manual'});return r.type});
    ok('share-target dalla pagina stessa accettato (stesso sito)',st==='opaqueredirect'||st==='basic',st);
    const v=await viol(p);ok('service worker e ricarica senza violazioni CSP',clean(v)&&!p.errs.length,show(v)+p.errs);
    await p.context().close()}

  // ============ 1c. pdf.js vero, riquadro di un altro sito ============
  if(PDFJS_LOCAL){const p=await newPage(b,base,{realPdf:true});
    const r=await p.evaluate(async b64=>{const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));try{return await pdfText(u)}catch(e){return 'ERR '+e.message}},minimalPdf(['Bolletta di prova luce','Totale da pagare 45,60 EUR','Scadenza 10/01/2027','Fornitura energia elettrica kWh']).toString('base64'));
    const v=await viol(p);ok('pdf.js VERO (copia locale servita come cdn.jsdelivr.net) legge il PDF senza violazioni CSP',/Totale da pagare/.test(r)&&clean(v),JSON.stringify(r).slice(0,80)+show(v));
    await p.context().close()}else console.log('--   pdf.js locale assente: provato solo quello finto');
  {const c=await b.newContext();const p=await c.newPage();await c.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
    await p.route('http://127.0.0.1:1/x',r=>r.fulfill({contentType:'text/html',body:'x'}));
    await p.setContent(`<iframe id=f src="${base}index.html" style="width:400px;height:600px"></iframe>`);await p.waitForTimeout(2500);
    const fr=p.frames().find(f=>f.url().includes('index.html'));
    const hid=fr?await fr.evaluate(()=>getComputedStyle(document.documentElement).display).catch(()=>'navigated'):'navigated';
    ok('dentro il riquadro di un altro sito l\'app non si mostra',hid==='none'||hid==='navigated',hid);await c.close()}

  // ============ 2. XSS: carichi in ogni campo, anche senza CSP (bypass) per provare l'escape vero ============
  for(const bypass of[true,false]){const tag=bypass?'senza CSP':'con CSP';
    const p=await newPage(b,base,{bypass,dev:bypass?'Desktop Chrome':'Pixel 7'});
    await p.evaluate(d=>{state=normalize(d);idxValid=false;save();render()},poisonState());
    const n=await clickAround(p,90);
    // finestre con i dati: modifica spesa, gruppo, conto, debito, documento, mutuo, obiettivo, riepilogo del mese, ricerca
    await p.evaluate(async P=>{const w=()=>new Promise(r=>setTimeout(r,30));const C=()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();try{closeAdd(true)}catch{}};
      try{openEdit('x1')}catch{}await w();C();try{editRec('r1')}catch{}await w();C();try{openGroupDialog(state.groups[0])}catch{}await w();C();
      try{openDoc('o1')}catch{}await w();C();try{openLoan(state.loans[0])}catch{}await w();C();try{openLoanPlan('l1')}catch{}await w();C();
      try{openSummary(2026,12)}catch{}await w();C();try{openOrg()}catch{}await w();C();try{openStyleDialog(state.cats[0])}catch{}await w();C();
      try{show('mov');$('search').value=P;$('search').dispatchEvent(new Event('input'));await new Promise(r=>setTimeout(r,400))}catch{}
      try{show('dom');if(typeof go==='function')go(P)}catch{}await w();
      try{show('dash');openAdd();$('aNote').value=P;$('aNote').dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,400));C()}catch{}
      try{toast(P)}catch{}},PAY[0]+PAY[1]);
    const v=await viol(p);ok(`XSS ${tag}: carichi in tutti i campi, ${n} tocchi: nessun codice eseguito`,!v.xss.length&&!v.dom.length&&!v.csp.length,show(v));
    // testo letto dall'IA (scontrino) e dal PDF (bolletta, cedolino) con carichi
    await p.evaluate(()=>{local.ai={on:true,ready:1};writeJSON(LOCAL_KEY,local)});
    const r=await p.evaluate(async P=>{globalThis.__ocrText=P.join('\n')+'\nTOTALE EURO 12,34\n';globalThis.__pdfText=P.join('\n')+'\nTotale da pagare 45,60 €\nScadenza 10/01/2027\nNETTO DEL MESE 1.234,00\n';
      const out=[];const png=await new Promise(res=>{const c=document.createElement('canvas');c.width=40;c.height=40;c.toBlob(res,'image/png')});
      show('dash');openAdd(null,true);
      try{await scanReceipt(new File([png],P[0]+'.png',{type:'image/png'}))}catch(e){out.push('scan '+e.message)}await new Promise(r=>setTimeout(r,300));
      try{await scanBill(new File([new Uint8Array([37,80,68,70,45])],P[1]+'.pdf',{type:'application/pdf'}))}catch(e){out.push('bill '+e.message)}await new Promise(r=>setTimeout(r,300));
      for(const d of document.querySelectorAll('dialog[open]'))d.close();try{closeAdd(true)}catch{}
      return out},PAY);
    const v2=await viol(p);ok(`XSS ${tag}: testo letto da scontrino/bolletta (IA e PDF finti) senza esecuzione`,!v2.xss.length&&!v2.dom.length&&!v2.csp.length,show(v2)+JSON.stringify(r));
    // file importati con carichi: CSV (note, categorie, nome del file), xlsx (celle, nome del foglio, commento), HTML travestito da .xls, backup JSON
    p.dlgAccept=true;
    const csv='Data;Descrizione;Categoria;Importo\n'+PAY.map((x,i)=>`0${1+i%9}/12/2026;"${x.replace(/"/g,'""')}";"${PAY[(i+3)%PAY.length].replace(/"/g,'""')}";-${i+1},50`).join('\n');
    await p.setInputFiles('#impFile',{name:PAY[0]+'.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
    await p.waitForFunction(()=>$('impDlg').open,null,{timeout:10000});
    await p.evaluate(async()=>{for(const b of[...$('impDlg').querySelectorAll('button,summary')].filter(b=>b.offsetParent&&!/importa/i.test(b.textContent)).slice(0,25)){try{b.click()}catch{}await new Promise(r=>setTimeout(r,20))}});
    await p.evaluate(()=>{try{doImport()}catch{}for(const d of document.querySelectorAll('dialog[open]'))d.close();show('mov');renderMoves()});
    const xl=xlsxWith([isRow(1,['Data','Descrizione','Importo']),...PAY.map((x,i)=>isRow(i+2,['0'+(1+i%9)+'/11/2026',x,'-'+(i+2)+',00']))].join(''),{sheetName:'<img src=x onerror=__x(40)>'.slice(0,31).replace(/[\[\]:*?\/\\]/g,'')});
    await p.setInputFiles('#impFile',{name:'"><svg onload=__x(41)>.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer:xl});
    await p.waitForFunction(()=>$('impDlg').open,null,{timeout:10000});
    await p.evaluate(()=>{try{doImport()}catch{}for(const d of document.querySelectorAll('dialog[open]'))d.close();show('mov');renderMoves()});
    const fakeXls=`<html><body><table><tr><td>Data</td><td>Descrizione</td><td>Importo</td></tr>${PAY.map((x,i)=>`<tr><td>0${1+i%9}/10/2026</td><td>${xmlEsc(x)}</td><td>-${i+1},00</td></tr>`).join('')}<tr><td><img src=x onerror=__x(42)></td><td><script>__x(43)</script></td><td>1</td></tr></table></body></html>`;
    await p.setInputFiles('#impFile',{name:'estratto.xls',mimeType:'application/vnd.ms-excel',buffer:Buffer.from(fakeXls)});
    await p.waitForFunction(()=>$('impDlg').open,null,{timeout:10000});
    await p.evaluate(()=>{try{doImport()}catch{}for(const d of document.querySelectorAll('dialog[open]'))d.close()});
    const bk=poisonState();bk.expenses.forEach(e=>e.note+=' '+PAY[2]);
    await p.setInputFiles('#importFile',{name:PAY[1]+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bk))});await p.waitForTimeout(800);
    const n2=await clickAround(p,40);
    const v3=await viol(p);ok(`XSS ${tag}: CSV, xlsx, HTML-.xls e backup con carichi (+${n2} tocchi) senza esecuzione`,!v3.xss.length&&!v3.dom.length&&!v3.csp.length,show(v3));
    p.dlgAccept=false;
    // indirizzo: ?do=… e #/collega/… con carichi
    await p.goto(base+'index.html?do='+encodeURIComponent(PAY[0])+'#/collega/'+encodeURIComponent(PAY[1]));
    await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden,null,{timeout:30000});await p.waitForTimeout(500);
    await p.evaluate(h=>{location.hash=h},'#/'+PAY[3]);await p.waitForTimeout(200);
    const v4=await viol(p);ok(`XSS ${tag}: parametri dell'indirizzo (?do=, #/collega/, #/…) senza esecuzione`,!v4.xss.length&&!v4.dom.length&&!v4.csp.length,show(v4));
    await p.context().close()}

  // ============ 2b. dati arrivati dal Gist (altro dispositivo) con carichi ============
  {const gh=fakeGitHub();const A=await newPage(b,base,{gh});
    await A.evaluate(d=>{state=normalize(d);idxValid=false;save();render()},poisonState());
    const a=await A.evaluate(async()=>{show('dati');$('syncToken').value='ghp_'+'y'.repeat(36);$('syncPass').value='passphrase-di-prova';await connectSync();return{ok:!!sync?.gistId,err:syncSt.error}});
    const B=await newPage(b,base,{gh,bypass:true,dev:'Desktop Chrome'});B.dlgAccept=true;
    await B.evaluate(()=>{state.expenses=[];state.incomes=[];save()});
    const r=await B.evaluate(async()=>{show('dati');$('syncToken').value='ghp_'+'y'.repeat(36);$('syncPass').value='passphrase-di-prova';await connectSync();return{n:state.expenses.length,err:syncSt.error}});
    const n=await clickAround(B,60);const v=await viol(B);
    ok(`Gist con carichi arrivato sull'altro dispositivo (${r.n} spese, ${n} tocchi, senza CSP) senza esecuzione`,a.ok&&r.n>100&&!v.xss.length&&!v.dom.length,show(v)+JSON.stringify([a,r]));
    await A.context().close();await B.context().close()}

  // ============ 3. iniezione di formule: CSV ed Excel ============
  {const p=await newPage(b,base,{dev:'Desktop Chrome'});
    await p.evaluate(d=>{state=normalize(d);idxValid=false;save();render()},poisonState());
    const out=await p.evaluate(async()=>{let csv='',blob=null;const old=download;download=(n,c)=>{if(/\.csv$/.test(n))csv=c;else blob=c};exportCsv();await exportExcel();download=old;
      const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return{csv,x:btoa(s)}});
    const cells=out.csv.replace(/^\uFEFF/,'').split('\r\n').slice(1).flatMap(l=>[...l.matchAll(/"((?:[^"]|"")*)"/g)].map(m=>m[1].replace(/""/g,'"')));
    const textCols=out.csv.replace(/^\uFEFF/,'').split('\r\n').slice(1).map(l=>[...l.matchAll(/"((?:[^"]|"")*)"/g)].map(m=>m[1].replace(/""/g,'"')));
    const bad=textCols.flatMap(r=>[r[2],r[3],r[5],r[6]]).filter(c=>c&&/^[=+\-@\t\r]/.test(c));
    ok('CSV: nessuna cella di testo inizia con = + - @ (apostrofo davanti)',!bad.length&&cells.some(c=>c.startsWith("'=HYPERLINK")),JSON.stringify(bad.slice(0,5)));
    ok('CSV: importi restano numeri (nessun apostrofo)',textCols.every(r=>/^-?[\d.]+(,\d+)?$/.test(r[4])),JSON.stringify(textCols.find(r=>!/^-?[\d.]+(,\d+)?$/.test(r[4]))));
    const buf=Buffer.from(out.x,'base64'),Z=unzip(buf),chk=xlsxCheck(buf);
    ok('Excel con nomi e note malevoli: valido per le regole di Excel',!chk.errors.length,chk.errors.slice(0,3).join(' | '));
    let fx=[],strCells=0,leak=[];
    for(const[n,d]of Z)if(/^xl\/worksheets\/sheet\d+\.xml$/.test(n)){const s=d.toString('utf8');
      for(const m of s.matchAll(/<f>([^<]*)<\/f>/g)){fx.push(m[1]);if(/HYPERLINK|__x|onerror|javascript|SUM\(1,2\)|example\.invalid/i.test(m[1].replace(/&quot;/g,'"').replace(/'[^']*'!/g,'')))leak.push(n+': '+m[1].slice(0,80))}}
    const sst=(Z.get('xl/sharedStrings.xml')||Buffer.from('')).toString('utf8');strCells=(sst.match(/HYPERLINK/g)||[]).length;
    ok(`Excel: ${fx.length} formule vere, nessun testo dell'utente dentro una formula (salvo i nomi dei fogli tra apostrofi)`,fx.length>100&&!leak.length,leak.slice(0,3).join(' | '));
    ok('Excel: le note «=HYPERLINK(…)» sono celle di testo (mai eseguite)',strCells>0);
    const wb=Z.get('xl/workbook.xml').toString('utf8');
    {const bad=[...wb.matchAll(/<sheet name="([^"]*)"/g)].map(m=>m[1].replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')).filter(n=>/[\[\]:*?\/\\'"]/.test(n)||n.length>31);
      ok('Excel: nomi dei fogli senza caratteri vietati né virgolette',!bad.length,JSON.stringify(bad))}
    await p.context().close()}

  // ============ 4. file malformati o enormi ============
  {const p=await newPage(b,base);p.dlgAccept=true;
    const tryImp=async(sel,f,wait=8000)=>{p.lastDialog='';const t0=Date.now();await p.setInputFiles(sel,f);
      for(let i=0;i<Math.ceil(wait/50)&&!p.lastDialog&&!(await p.evaluate(()=>$('impDlg').open));i++)await p.waitForTimeout(50);
      const open=await p.evaluate(()=>{const o=$('impDlg').open;if(o)$('impDlg').close();return o});
      const alive=await p.evaluate(()=>{show('dash');render();return!!state&&document.querySelectorAll('#main section').length>0}).catch(()=>false);
      return{msg:p.lastDialog,open,alive,ms:Date.now()-t0}};
    // zip bomb: 1 GB di zeri dichiarati come foglio
    const big=Buffer.alloc(64*1048576);   // 64 MB di zeri → ~64 KB compressi
    const bomb=zipStore([{name:'xl/workbook.xml',data:Buffer.from('<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets/></workbook>'),method:8},{name:'xl/worksheets/sheet1.xml',data:big,method:8,usize:100}]);
    const heap0=await p.evaluate(()=>performance.memory?.usedJSHeapSize||0);
    let r=await tryImp('#impFile',{name:'bomba.xlsx',mimeType:'application/zip',buffer:bomb},15000);
    ok('xlsx «zip bomb» (64 MB di zeri, dimensione falsa): rifiutato con un messaggio, app viva',r.alive&&!r.open&&/troppo grande|danneggiato/i.test(r.msg),JSON.stringify(r)+' compresso '+bomb.length);
    r=await tryImp('#impFile',{name:'righe.xlsx',mimeType:'application/zip',buffer:xlsxWith(isRow(1,['Data','Descrizione','Importo'])+isRow(1000000000,['01/12/2026','prova','-1,00']))});
    ok('xlsx con riga n. 1.000.000.000: nessun blocco, messaggio o import normale',r.alive&&r.ms<8000,JSON.stringify(r));
    r=await tryImp('#impFile',{name:'rotto.xlsx',mimeType:'application/zip',buffer:Buffer.concat([Buffer.from('PK'),crypto.randomBytes(4000)])});
    ok('xlsx rotto: messaggio chiaro, app viva',r.alive&&!r.open&&/leggere|danneggiato/i.test(r.msg),JSON.stringify(r));
    r=await tryImp('#impFile',{name:'enorme.csv',mimeType:'text/csv',buffer:Buffer.alloc(30*1048576,'a;')});
    ok('CSV oltre il limite (30 MB): rifiutato subito con un messaggio',r.alive&&!r.open&&/troppo grande/i.test(r.msg)&&r.ms<5000,JSON.stringify(r));
    r=await tryImp('#impFile',{name:'binario.csv',mimeType:'text/csv',buffer:crypto.randomBytes(200000)});
    ok('CSV con byte casuali: nessun blocco',r.alive&&r.ms<8000,JSON.stringify(r));
    r=await tryImp('#impFile',{name:'virgolette.csv',mimeType:'text/csv',buffer:Buffer.from('Data;Importo\n"'+'x'.repeat(2e6))});
    ok('CSV con virgolette mai chiuse (2 MB): nessun blocco',r.alive&&r.ms<8000,JSON.stringify(r));
    r=await tryImp('#impFile',{name:'virgolette2.csv',mimeType:'text/csv',buffer:Buffer.from('Data;Nota\n01/12/2026;'+'x"'.repeat(500000))},20000);
    ok('CSV con 500.000 virgolette dentro un campo (1 MB): letto in pochi secondi (prima: minuti, lavoro quadratico)',r.alive&&r.ms<4000,JSON.stringify(r));
    p.lastDialog='';await p.setInputFiles('#importFile',{name:'rotto.json',mimeType:'application/json',buffer:Buffer.from('{"expenses":[{"id":1,')});await p.waitForTimeout(500);
    ok('backup JSON rotto: messaggio, dati intatti',/non valido/i.test(p.lastDialog)&&await p.evaluate(()=>state.expenses.length>0),p.lastDialog);
    p.lastDialog='';await p.setInputFiles('#importFile',{name:'strano.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({expenses:[{id:'__proto__',date:'2026-12-01',amount:'1e400',category:{a:1},note:['x']}],__proto__:{polluted:1},constructor:{prototype:{polluted:1}}}))})
    await p.waitForTimeout(500);
    ok('backup JSON con __proto__/constructor: nessun inquinamento degli oggetti',await p.evaluate(()=>({}).polluted===undefined&&Object.prototype.polluted===undefined));
    const pdfBig=await p.evaluate(async()=>{let msg='';const ot=toast;toast=m=>{msg=String(m)};try{await scanBill(new File([new Uint8Array(9*1048576)],'grande.pdf',{type:'application/pdf'}))}catch(e){msg='err '+e.message}toast=ot;for(const d of document.querySelectorAll('dialog[open]'))d.close();return msg});
    ok('PDF oltre 8 MB: rifiutato con un messaggio',/troppo grande/i.test(pdfBig),pdfBig);
    const heap1=await p.evaluate(()=>performance.memory?.usedJSHeapSize||0);
    ok('memoria dopo i file malformati sotto controllo (< +150 MB)',!heap0||heap1-heap0<150*1048576,((heap1-heap0)/1048576).toFixed(0)+' MB');
    ok('nessun errore della pagina con i file malformati',!p.errs.length,p.errs.join(' | '));
    await p.context().close()}
  }finally{await b.close();srv.close()}
  console.log(fail?`\nFALLITI: ${fail}`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
