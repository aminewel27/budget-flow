// Crea guide/Guida_completa.pdf da dev/guide/guida.md (+ immagini in dev/guide/img).
// Uso: node dev/guide/build.js            (serve pdftotext per i numeri di pagina dell'indice)
// Il numero di versione viene letto da version.json.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process'),{chromium}=require('playwright');
const DIR=__dirname,ROOT=path.resolve(DIR,'../..'),OUT=path.join(ROOT,'guide/Guida_completa.pdf'),TMP=path.join(DIR,'.build');
const VER=JSON.parse(fs.readFileSync(path.join(ROOT,'version.json'),'utf8')).version;
const MESI=['gennaio','febbraio','marzo','aprile','maggio','giugno','luglio','agosto','settembre','ottobre','novembre','dicembre'];
const [vy,vm]=VER.split('.').map(Number),QUANDO=`${MESI[vm-1]} ${vy}`;

const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const inl=s=>esc(s)
  .replace(/`([^`]+)`/g,'<kbd>$1</kbd>')
  .replace(/\{\{(.+?)\}\}/g,'<span class="btn">$1</span>')
  .replace(/\*\*(.+?)\*\*/g,'<b>$1</b>')
  .replace(/\^(−?\w+)/g,'<sup>$1</sup>');
const img=(f,cap,cls)=>`<figure class="${cls}"><img src="img/${f}"><figcaption>${inl(cap)}</figcaption></figure>`;

function convert(md){
  md=md.replace(/<!--[\s\S]*?-->/g,'');
  // righe che iniziano con due spazi continuano la precedente
  const raw=md.split('\n'),L=[];for(const l of raw){if(/^  \S/.test(l)&&L.length&&L.at(-1).trim())L[L.length-1]+=' '+l.trim();else L.push(l)}
  const chapters=[];let html='',list=null,i=0;
  let key=null;
  const close=()=>{if(list){html+=`</${list}>`;list=null;key=null}};
  const open=t=>{if(key!==t){close();html+=`<${t}>`;key=t;list=t.split(' ')[0]}};
  while(i<L.length){const l=L[i];
    let m;
    if(!l.trim()){close();i++;continue}
    if(m=l.match(/^# (\d+) (.+)/)){close();if(chapters.length)html+='</section>';chapters.push({n:+m[1],t:m[2]});
      html+=`<section class="ch${m[1]==='1'?' first':''}" id="c${m[1]}"><h1><span class="n">${m[1]}</span> ${inl(m[2])}</h1>`;i++;continue}
    if(m=l.match(/^## (.+)/)){close();html+=`<h2>${inl(m[1])}</h2>`;i++;continue}
    if(m=l.match(/^!!\((.+?)\) (.+)/)){close();html+=img(m[1],m[2],'wide');i++;continue}
    if(m=l.match(/^!2\((.+?)\|(.+?)\|(.+?)\|(.+?)\)/)){close();html+=`<div class="pair">${img(m[1],m[2],'')}${img(m[3],m[4],'')}</div>`;i++;continue}
    if(m=l.match(/^!\((.+?)\) (.+)/)){close();html+=img(m[1],m[2],'side');i++;continue}
    if(m=l.match(/^>! (.+)/)){close();html+=`<div class="box warn">${inl(m[1])}</div>`;i++;continue}
    if(m=l.match(/^> (.+)/)){close();html+=`<div class="box">${inl(m[1])}</div>`;i++;continue}
    if(l.startsWith('|')){close();const rows=[];while(i<L.length&&L[i].startsWith('|')){rows.push(L[i].replace(/^\||\|\s*$/g,'').split(' | ').map(c=>c.trim()));i++}
      html+='<table><thead><tr>'+rows[0].map(c=>`<th>${inl(c)}</th>`).join('')+'</tr></thead><tbody>'+rows.slice(1).map(r=>'<tr>'+r.map(c=>`<td>${inl(c)}</td>`).join('')+'</tr>').join('')+'</tbody></table>';continue}
    if(l.startsWith('? ')){close();html+='<div class="ex">';while(i<L.length&&L[i].startsWith('? ')){for(const c of L[i].slice(2).split(' | '))html+=`<span>${inl(c)}</span>`;i++}html+='</div>';continue}
    if(m=l.match(/^\d+\. (.+)/)){open('ol class="steps"');html+=`<li>${inl(m[1])}`;i++;
      // punti elenco subito sotto un passo: dentro il passo
      if(i<L.length&&/^- /.test(L[i])&&/:$/.test(m[1])){html+='<ul>';while(i<L.length&&/^- /.test(L[i])){html+=`<li>${inl(L[i].slice(2))}</li>`;i++}html+='</ul>'}
      html+='</li>';continue}
    if(m=l.match(/^n\) (.+)/)){open('ol');html+=`<li>${inl(m[1])}</li>`;i++;continue}
    if(m=l.match(/^- (.+)/)){open('ul');html+=`<li>${inl(m[1])}</li>`;i++;continue}
    close();html+=`<p>${inl(l)}</p>`;i++;
  }
  close();html+='</section>';
  return{html,chapters};
}

const CSS=`
@page{size:A4;margin:16mm 15mm 16mm 15mm}
@page:first{margin:0}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;font:9.4pt/1.5 Inter,'Noto Color Emoji',sans-serif;color:#1c2030}
b{font-weight:650}
.cover{height:297mm;width:210mm;padding:48mm 20mm 0;color:#fff;background:linear-gradient(160deg,#0f1022 0%,#1f1d4f 55%,#283579 100%);page-break-after:always;position:relative}
.cover img.logo{width:22mm;height:22mm;border-radius:5mm}
.cover h1{font-size:30pt;line-height:1.1;margin:8mm 0 3mm;font-weight:700}
.cover .sub{color:#b9b4ff;font-size:12.5pt;margin:0 0 9mm}
.cover p.intro{font-size:9.5pt;color:#e4e4f3;max-width:150mm}
.cover .qr{display:flex;gap:8mm;align-items:center;background:rgba(255,255,255,.08);border-radius:5mm;padding:6mm;margin-top:10mm;max-width:165mm}
.cover .qr img{width:43mm;border-radius:3mm;background:#fff}
.cover .qr div{font-size:9.5pt;color:#e9e9f7}.cover .qr big{display:block;font-size:12.5pt;font-weight:700;color:#fff;margin-top:1.5mm}
.cover .ver{position:absolute;left:20mm;bottom:52mm;color:#a8a9c8;font-size:9pt}
.toc h1{font-size:15pt;margin:0 0 4mm;padding-bottom:2mm;border-bottom:1.6px solid #6c63ff}
.toc ol{columns:2;column-gap:9mm;list-style:none;padding:0;margin:0 0 8mm;font-size:8.8pt}
.toc li{display:flex;gap:2mm;padding:1.2mm 0;border-bottom:1px solid #e6e7f0;break-inside:avoid}
.toc li .n{color:#6c63ff;width:5mm;font-weight:700}.toc li .t{flex:1;font-weight:600}.toc li .p{color:#555;font-style:italic}
section.ch{break-before:page;display:flow-root}section.ch.first{break-before:auto}
h1{font-size:15pt;margin:0 0 4mm;padding-bottom:2mm;border-bottom:1.6px solid #6c63ff;font-weight:700}
h1 .n{color:#6c63ff}
h2{font-size:10.6pt;margin:5mm 0 2mm;font-weight:700}
p{margin:0 0 2.6mm}
ul,ol{margin:0 0 3mm;padding-left:5.5mm}li{margin:0 0 1.2mm}
ol.steps{list-style:none;padding-left:0;counter-reset:s}
ol.steps>li{counter-increment:s;position:relative;padding-left:8mm;margin-bottom:2.2mm}
ol.steps>li::before{content:counter(s);position:absolute;left:0;top:.1mm;width:5mm;height:5mm;border-radius:50%;background:#6c63ff;color:#fff;font-weight:700;font-size:7.8pt;display:flex;align-items:center;justify-content:center}
ol.steps ul{margin-top:1.4mm}
kbd{font:8.2pt 'DejaVu Sans Mono',monospace;background:#f0f1f6;border:1px solid #d9dbe6;border-radius:1.2mm;padding:0 1.2mm;white-space:nowrap}
.btn{display:inline-block;background:#6c63ff;color:#fff;border-radius:1.6mm;padding:0 1.8mm;font-weight:650;font-size:8.6pt;line-height:1.45;white-space:nowrap}
.box{background:#efeefe;border-left:3px solid #6c63ff;border-radius:2mm;padding:3mm 3.6mm;margin:3mm 0;break-inside:avoid}
.box.warn{background:#fff3e6;border-left-color:#f08c2e}
table{width:100%;border-collapse:collapse;margin:2mm 0 4mm;font-size:8.8pt;break-inside:auto}
th{background:#f0f1f6;text-align:left;padding:1.8mm 2.4mm;font-weight:700}
td{padding:1.8mm 2.4mm;border-bottom:1px solid #e6e7f0;vertical-align:top}tr{break-inside:avoid}
td:first-child{width:32%}
figure{margin:0;break-inside:avoid;text-align:center}
figure img{border-radius:2.6mm;box-shadow:0 1mm 4mm rgba(20,22,60,.18);border:1px solid #e2e3ee}
figcaption{font-size:7.8pt;color:#666a80;margin-top:1.6mm}
figure.side{float:right;width:62mm;margin:0 0 4mm 6mm}figure.side img{width:100%}
figure.wide{clear:both;margin:4mm 0}figure.wide img{max-width:100%;max-height:120mm}
.pair{clear:both;display:flex;gap:8mm;justify-content:center;margin:4mm 0}.pair figure{width:62mm}.pair img{width:100%;max-height:130mm;object-fit:contain}
.ex{display:grid;grid-template-columns:1fr 1fr;gap:1.6mm 4mm;margin:2mm 0 3mm}
.ex span{background:#f4f4fb;border-radius:1.6mm;padding:1.4mm 2.4mm;font-style:italic}
`;

function page(conv,pages){
  const toc=conv.chapters.map(c=>`<li><span class="n">${c.n}</span><span class="t">${inl(c.t)}</span><span class="p">${pages[c.n]||''}</span></li>`).join('');
  return`<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Budget Flow — Guida completa</title><style>${CSS}</style></head><body>
<div class="cover"><img class="logo" src="../../icon-192.png">
<h1>Budget Flow<br>Guida completa</h1><p class="sub">Tutte le funzioni, passo per passo · telefono e computer</p>
<p class="intro">Budget Flow è un'app gratuita per tenere sotto controllo spese, entrate, budget e risparmi. Funziona su Android, iPhone e computer, anche senza connessione. I tuoi dati restano sui tuoi dispositivi e, se vuoi, si sincronizzano cifrati tra telefono e PC.</p>
<div class="qr"><img src="img/qr_card.png"><div><b>Apri l'app:</b> inquadra il codice con la fotocamera del telefono, oppure scrivi nel browser<big>aminewel27.github.io/budget-flow</big></div></div>
<div class="ver">Guida aggiornata alla versione ${VER} · ${QUANDO}</div></div>
<div class="toc"><h1>Indice</h1><ol>${toc}</ol></div>
${conv.html}</body></html>`;
}

// numeri di pagina: si cerca la riga «N Titolo» all'inizio di ogni pagina del PDF
function findPages(pdf,chapters){
  const txt=execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'}).split('\f'),pages={};
  for(const c of chapters){const t=c.t.replace(/[^\p{L}\p{N} ]/gu,'').slice(0,18);
    for(let p=1;p<txt.length;p++){const head=txt[p].split('\n').map(x=>x.trim()).filter(Boolean).slice(0,60).map(x=>x.replace(/[^\p{L}\p{N} ]/gu,''));
      if((c.n===1||p>=2)&&head.some(h=>h.startsWith(c.n+' '+t)||h.startsWith(c.n+t))){pages[c.n]=p+1;break}}}
  return pages;
}

(async()=>{
  const conv=convert(fs.readFileSync(path.join(DIR,'guida.md'),'utf8'));
  fs.mkdirSync(TMP,{recursive:true});
  const b=await chromium.launch(),p=await b.newPage();
  const render=async pages=>{const f=path.join(DIR,'_guida.html');fs.writeFileSync(f,page(conv,pages));
    await p.goto('file://'+f);await p.evaluate(()=>document.fonts.ready);await p.waitForFunction(()=>[...document.images].every(i=>i.complete));
    const out=path.join(TMP,'g.pdf');await p.pdf({path:out,format:'A4',printBackground:true,preferCSSPageSize:true});return out};
  let pages={};for(const c of conv.chapters)pages[c.n]='00';
  let pdf=await render(pages);pages=findPages(pdf,conv.chapters);
  pdf=await render(pages);const again=findPages(pdf,conv.chapters);
  const miss=conv.chapters.filter(c=>!again[c.n]).map(c=>c.n),diff=conv.chapters.filter(c=>again[c.n]!==pages[c.n]).map(c=>c.n);
  if(diff.length){pages=again;pdf=await render(pages)}
  await b.close();
  fs.copyFileSync(pdf,OUT);fs.unlinkSync(path.join(DIR,'_guida.html'));
  const n=execFileSync('pdfinfo',[OUT],{encoding:'utf8'}).match(/Pages:\s+(\d+)/)[1];
  console.log(`✓ ${path.relative(ROOT,OUT)}: ${n} pagine, ${conv.chapters.length} capitoli, versione ${VER}`+(miss.length?` · ATTENZIONE: pagina non trovata per i capitoli ${miss}`:''));
})();
