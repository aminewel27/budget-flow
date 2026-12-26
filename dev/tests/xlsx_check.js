// Validatore del file .xlsx di Budget Flow: controlla le regole che Microsoft Excel applica all'apertura
// (se una non è rispettata Excel dice «Abbiamo riscontrato un problema… vuoi recuperare il contenuto?»).
// Senza librerie: legge lo ZIP con zlib e l'XML con un piccolo parser rigoroso.
// Uso: node dev/tests/xlsx_check.js file.xlsx   → elenco degli errori (esce con 1 se ce ne sono)
//      require('./xlsx_check').check(buffer)     → {errors:[...], info:{...}}
const zlib=require('zlib'),path=require('path');

// ---------- ZIP ----------
function unzip(buf){
  let e=buf.length-22;while(e>=0&&buf.readUInt32LE(e)!==0x06054b50)e--;
  if(e<0)throw new Error('ZIP: fine dell\'archivio non trovata');
  const n=buf.readUInt16LE(e+10);let p=buf.readUInt32LE(e+16);const out=new Map();
  for(let i=0;i<n;i++){
    if(buf.readUInt32LE(p)!==0x02014b50)throw new Error('ZIP: directory centrale rovinata');
    const method=buf.readUInt16LE(p+10),csize=buf.readUInt32LE(p+20),nl=buf.readUInt16LE(p+28),xl=buf.readUInt16LE(p+30),cl=buf.readUInt16LE(p+32),off=buf.readUInt32LE(p+42);
    const name=buf.toString('utf8',p+46,p+46+nl);p+=46+nl+xl+cl;
    if(buf.readUInt32LE(off)!==0x04034b50)throw new Error('ZIP: intestazione locale rovinata per '+name);
    const ds=off+30+buf.readUInt16LE(off+26)+buf.readUInt16LE(off+28),raw=buf.subarray(ds,ds+csize);
    if(out.has(name))throw new Error('ZIP: parte doppia '+name);
    out.set(name,method===8?zlib.inflateRawSync(raw):method===0?raw:(()=>{throw new Error('ZIP: compressione '+method)})());
  }
  return out;
}

// ---------- XML (rigoroso: tag chiusi, attributi tra virgolette e non ripetuti, entità valide, caratteri ammessi) ----------
function parseXml(s,name){
  let i=0;const err=m=>{throw new Error(`${name}: XML non valido (${m}) vicino a «${s.slice(Math.max(0,i-40),i+40).replace(/\s+/g,' ')}»`)};
  if(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/.test(s))err('carattere vietato in XML');
  const ent=t=>{if(/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(t))err('entità non valida');return t.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g,(m,e)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[e]??String.fromCodePoint(e[1]==='x'?parseInt(e.slice(2),16):+e.slice(1))))};
  if(s.charCodeAt(0)===0xFEFF)i=1;
  if(s.startsWith('<?xml',i)){const e=s.indexOf('?>',i);if(e<0)err('dichiarazione');i=e+2}
  const NAME=/[A-Za-z_][\w.\-]*(?::[A-Za-z_][\w.\-]*)?/y, ATTR=/\s+([A-Za-z_][\w.\-]*(?::[A-Za-z_][\w.\-]*)?)\s*=\s*("([^"<]*)"|'([^'<]*)')/y;
  const root={n:'#doc',c:[]},stack=[root];
  while(i<s.length){
    const lt=s.indexOf('<',i);
    const text=lt<0?s.slice(i):s.slice(i,lt);
    if(text){if(stack.length===1){if(text.trim())err('testo fuori dalla radice')}else{const t=ent(text);const top=stack[stack.length-1];top.t=(top.t||'')+t}}
    if(lt<0)break;i=lt;
    if(s.startsWith('<!--',i)){const e=s.indexOf('-->',i);if(e<0)err('commento');i=e+3;continue}
    if(s.startsWith('<![CDATA[',i)){const e=s.indexOf(']]>',i);if(e<0)err('CDATA');const top=stack[stack.length-1];top.t=(top.t||'')+s.slice(i+9,e);i=e+3;continue}
    if(s.startsWith('<?',i)){const e=s.indexOf('?>',i);if(e<0)err('istruzione');i=e+2;continue}
    if(s[i+1]==='/'){NAME.lastIndex=i+2;const m=NAME.exec(s);if(!m)err('tag di chiusura');const top=stack.pop();if(!top||top.n!==m[0])err(`chiuso ${m[0]} ma era aperto ${top&&top.n}`);i=NAME.lastIndex;while(/\s/.test(s[i]))i++;if(s[i]!=='>')err('>');i++;continue}
    NAME.lastIndex=i+1;const m=NAME.exec(s);if(!m)err('nome del tag');i=NAME.lastIndex;
    const el={n:m[0],a:{},c:[]};
    for(;;){ATTR.lastIndex=i;const a=ATTR.exec(s);if(!a)break;if(a[1] in el.a)err('attributo ripetuto '+a[1]);el.a[a[1]]=ent(a[3]??a[4]);i=ATTR.lastIndex}
    while(/\s/.test(s[i]))i++;
    const parent=stack[stack.length-1];if(parent===root&&root.c.length)err('due radici');parent.c.push(el);
    if(s.startsWith('/>',i)){i+=2}else if(s[i]==='>'){i++;stack.push(el)}else err('fine del tag '+el.n);
  }
  if(stack.length!==1)err('tag non chiuso '+stack[stack.length-1].n);
  if(root.c.length!==1)err('radice mancante');
  return root.c[0];
}
const kids=(el,n)=>el?el.c.filter(x=>x.n===n):[];
const kid=(el,n)=>el?el.c.find(x=>x.n===n):undefined;
const local=n=>n.replace(/^.*:/,'');

// ordine dei figli secondo lo schema OOXML (un nome può ripetersi solo se consecutivo)
function order(el,seq,where,errors,{required=[]}={}){
  let last=-1,prev=null;const seen=new Set();
  for(const c of el.c){const n=local(c.n),k=seq.indexOf(n);
    if(k<0){errors.push(`${where}: elemento <${c.n}> non previsto dentro <${el.n}>`);continue}
    if(k<last)errors.push(`${where}: <${c.n}> dopo <${prev}> (ordine sbagliato dentro <${el.n}>)`);
    if(k===last&&!REPEAT.has(n))errors.push(`${where}: <${c.n}> ripetuto dentro <${el.n}>`);
    last=k;prev=c.n;seen.add(n)}
  for(const r of required)if(!seen.has(r))errors.push(`${where}: manca <${r}> dentro <${el.n}>`);
}
const REPEAT=new Set(['conditionalFormatting','sheet','definedName','row','c','col','mergeCell','cfRule','dataValidation','hyperlink','tablePart','ser','axId','dPt','pt','cfvo','color','tableColumn','font','fill','border','xf','numFmt','dxf','cellStyle','Relationship','Override','Default','si','r','p','dLbl','legendEntry','valAx','catAx','dateAx','serAx','twoCellAnchor','oneCellAnchor','absoluteAnchor','pane','selection','barChart','lineChart','pieChart','doughnutChart','areaChart','scatterChart','radarChart','formula']);
const SEQ={
  worksheet:['sheetPr','dimension','sheetViews','sheetFormatPr','cols','sheetData','sheetCalcPr','sheetProtection','protectedRanges','scenarios','autoFilter','sortState','dataConsolidate','customSheetViews','mergeCells','phoneticPr','conditionalFormatting','dataValidations','hyperlinks','printOptions','pageMargins','pageSetup','headerFooter','rowBreaks','colBreaks','customProperties','cellWatches','ignoredErrors','smartTags','drawing','legacyDrawing','legacyDrawingHF','picture','oleObjects','controls','webPublishItems','tableParts','extLst'],
  workbook:['fileVersion','fileSharing','workbookPr','workbookProtection','bookViews','sheets','functionGroups','externalReferences','definedNames','calcPr','oleSize','customWorkbookViews','pivotCaches','smartTagPr','smartTagTypes','webPublishing','fileRecoveryPr','webPublishObjects','extLst'],
  styleSheet:['numFmts','fonts','fills','borders','cellStyleXfs','cellXfs','cellStyles','dxfs','tableStyles','colors','extLst'],
  sheetPr:['tabColor','outlinePr','pageSetUpPr'],sheetView:['pane','selection','pivotSelection','extLst'],
  border:['left','start','right','end','top','bottom','diagonal','vertical','horizontal'],dxf:['font','numFmt','fill','alignment','border','protection','extLst'],xf:['alignment','protection','extLst'],
  cfRule:['formula','colorScale','dataBar','iconSet','extLst'],dataBar:['cfvo','color','extLst'],colorScale:['cfvo','color'],
  table:['autoFilter','sortState','tableColumns','tableStyleInfo','extLst'],
  chartSpace:['date1904','lang','roundedCorners','AlternateContent','style','clrMapOvr','pivotSource','protection','chart','spPr','txPr','externalData','printSettings','userShapes','extLst'],
  chart:['title','autoTitleDeleted','pivotFmts','view3D','floor','sideWall','backWall','plotArea','legend','plotVisOnly','dispBlanksAs','showDLblsOverMax','extLst'],
  barChart:['barDir','grouping','varyColors','ser','dLbls','gapWidth','overlap','serLines','axId','extLst'],
  lineChart:['grouping','varyColors','ser','dLbls','dropLines','hiLowLines','upDownBars','marker','smooth','axId','extLst'],
  pieChart:['varyColors','ser','dLbls','firstSliceAng','extLst'],doughnutChart:['varyColors','ser','dLbls','firstSliceAng','holeSize','extLst'],
  barSer:['idx','order','tx','spPr','invertIfNegative','pictureOptions','dPt','dLbls','trendline','errBars','cat','val','shape','extLst'],
  lineSer:['idx','order','tx','spPr','marker','dPt','dLbls','trendline','errBars','cat','val','smooth','extLst'],
  pieSer:['idx','order','tx','spPr','explosion','dPt','dLbls','cat','val','extLst'],
  dPt:['idx','invertIfNegative','marker','bubble3D','explosion','spPr','pictureOptions','extLst'],
  dLbls:['dLbl','delete','numFmt','spPr','txPr','dLblPos','showLegendKey','showVal','showCatName','showSerName','showPercent','showBubbleSize','separator','showLeaderLines','leaderLines','extLst'],
  catAx:['axId','scaling','delete','axPos','majorGridlines','minorGridlines','title','numFmt','majorTickMark','minorTickMark','tickLblPos','spPr','txPr','crossAx','crosses','crossesAt','auto','lblAlgn','lblOffset','tickLblSkip','tickMarkSkip','noMultiLvlLbl','extLst'],
  valAx:['axId','scaling','delete','axPos','majorGridlines','minorGridlines','title','numFmt','majorTickMark','minorTickMark','tickLblPos','spPr','txPr','crossAx','crosses','crossesAt','crossBetween','majorUnit','minorUnit','dispUnits','extLst'],
  legend:['legendPos','legendEntry','layout','overlay','spPr','txPr','extLst'],title:['tx','layout','overlay','spPr','txPr','extLst'],
  marker:['symbol','size','spPr','extLst'],
  dLbl:['idx','delete','layout','tx','numFmt','spPr','txPr','dLblPos','showLegendKey','showVal','showCatName','showSerName','showPercent','showBubbleSize','separator','extLst'],
};
// funzioni recenti che nel file vanno scritte con il prefisso _xlfn. (altrimenti Excel mostra #NOME?)
const NEWFN=['IFS','MAXIFS','MINIFS','SWITCH','XLOOKUP','XMATCH','TEXTJOIN','CONCAT','FILTER','SORT','SORTBY','UNIQUE','SEQUENCE','LET','LAMBDA','IFNA','DAYS','STDEV.S','STDEV.P','AGGREGATE','FORECAST.LINEAR','CEILING.MATH','FLOOR.MATH','ISOWEEKNUM','RANDARRAY','TEXTBEFORE','TEXTAFTER','VSTACK','HSTACK'];
const cellRC=ref=>{const m=/^\$?([A-Z]{1,3})\$?(\d+)$/.exec(ref);if(!m)return null;let c=0;for(const ch of m[1])c=c*26+ch.charCodeAt(0)-64;return{c:c-1,r:+m[2]-1}};
const rangeBox=ref=>{const[a,b=a]=ref.split(':');const p=cellRC(a),q=cellRC(b);return p&&q?{c1:Math.min(p.c,q.c),r1:Math.min(p.r,q.r),c2:Math.max(p.c,q.c),r2:Math.max(p.r,q.r)}:null};
const colName=n=>{let s='';n++;while(n){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s};
const overlap=(x,y)=>x.c1<=y.c2&&y.c1<=x.c2&&x.r1<=y.r2&&y.r1<=x.r2;
const resolve=(from,t)=>t.startsWith('/')?t.slice(1):path.posix.normalize(path.posix.join(path.posix.dirname(from),t));
const relsOf=p=>path.posix.join(path.posix.dirname(p),'_rels',path.posix.basename(p)+'.rels');
// nomi di foglio citati in una formula ('Nome con spazi'!A1 oppure Nome!A1), fuori dalle stringhe
function sheetRefs(f){const out=[];const s=f.replace(/"(?:[^"]|"")*"/g,'""');
  for(const m of s.matchAll(/'((?:[^']|'')+)'!|(?<![\w.'])([A-Za-z_][\w.]*)!/g))out.push(m[1]?m[1].replace(/''/g,"'"):m[2]);return out}

function check(buf){
  const errors=[],warnings=[],info={sheets:[],charts:0,tables:0,cf:0,cells:0,formulas:0,definedNames:[]};
  let Z;try{Z=unzip(buf)}catch(e){return{errors:[e.message],info}}
  const X=new Map(),get=p=>{if(X.has(p))return X.get(p);const b=Z.get(p);if(!b)return null;let el=null;try{el=parseXml(b.toString('utf8'),p)}catch(e){errors.push(e.message)}X.set(p,el);return el};
  for(const p of Z.keys())if(/\.(xml|rels)$/.test(p))get(p);
  // content types
  const CT=get('[Content_Types].xml');if(!CT){errors.push('manca [Content_Types].xml');return{errors,info}}
  const defs=new Map(kids(CT,'Default').map(d=>[d.a.Extension.toLowerCase(),d.a.ContentType])),ovr=new Map(kids(CT,'Override').map(o=>[o.a.PartName.slice(1),o.a.ContentType]));
  for(const p of ovr.keys())if(!Z.has(p))errors.push(`[Content_Types]: ${p} dichiarata ma assente`);
  for(const p of Z.keys())if(!p.endsWith('/')&&!ovr.has(p)&&!defs.has(p.split('.').pop().toLowerCase()))errors.push(`[Content_Types]: tipo mancante per ${p}`);
  // relazioni
  const rels=new Map();
  for(const p of Z.keys())if(p.endsWith('.rels')){const el=get(p);if(!el)continue;const src=p==='_rels/.rels'?'':p.replace(/_rels\/([^/]+)\.rels$/,'$1');const ids=new Set(),m=new Map();
    for(const r of kids(el,'Relationship')){if(ids.has(r.a.Id))errors.push(`${p}: Id ripetuto ${r.a.Id}`);ids.add(r.a.Id);
      if(r.a.TargetMode==='External')continue;const t=src?resolve(src,r.a.Target):r.a.Target.replace(/^\//,'');if(!Z.has(t))errors.push(`${p}: destinazione assente ${r.a.Target}`);m.set(r.a.Id,{type:r.a.Type.replace(/^.*\//,''),target:t})}
    rels.set(src,m)}
  const wbPath=[...(rels.get('')||new Map()).values()].find(r=>r.type==='officeDocument')?.target;
  const WB=wbPath&&get(wbPath);if(!WB){errors.push('workbook mancante');return{errors,info}}
  order(WB,SEQ.workbook,'workbook',errors,{required:['sheets']});
  const wbRels=rels.get(wbPath)||new Map();
  const sheets=kids(kid(WB,'sheets'),'sheet'),names=new Set(),ids=new Set();
  sheets.forEach(s=>{const n=s.a.name||'';
    if(!n||n.length>31)errors.push(`foglio «${n}»: nome vuoto o più lungo di 31 caratteri`);
    if(/[\\\/?*\[\]:]/.test(n)||/^'|'$/.test(n))errors.push(`foglio «${n}»: caratteri vietati nel nome`);
    if(n.toLowerCase()==='history')errors.push('foglio «History»: nome riservato');
    if(names.has(n.toLowerCase()))errors.push(`foglio «${n}»: nome ripetuto`);names.add(n.toLowerCase());
    if(ids.has(s.a.sheetId))errors.push(`foglio «${n}»: sheetId ripetuto`);ids.add(s.a.sheetId);
    const r=wbRels.get(s.a['r:id']);if(!r||r.type!=='worksheet')errors.push(`foglio «${n}»: relazione r:id mancante`);});
  const sheetNames=new Set(sheets.map(s=>s.a.name.toLowerCase()));
  const bv=kid(kid(WB,'bookViews'),'workbookView');if(bv&&+(bv.a.activeTab||0)>=sheets.length)errors.push('workbookView: activeTab fuori dai fogli');
  const dn=new Set();
  for(const d of kids(kid(WB,'definedNames'),'definedName')){const k=(d.a.localSheetId??'')+'|'+d.a.name.toLowerCase();
    if(dn.has(k))errors.push(`nome definito ripetuto ${d.a.name}`);dn.add(k);info.definedNames.push(d.a.name+(d.a.localSheetId!=null?'@'+d.a.localSheetId:''));
    if(!/^(_xlnm\.)?[A-Za-z_\\][\w.\\]*$/.test(d.a.name))errors.push(`nome definito non valido ${d.a.name}`);
    if(d.a.localSheetId!=null&&+d.a.localSheetId>=sheets.length)errors.push(`nome definito ${d.a.name}: localSheetId fuori dai fogli`);
    for(const sn of sheetRefs(d.t||''))if(!sheetNames.has(sn.toLowerCase()))errors.push(`nome definito ${d.a.name}: foglio inesistente ${sn}`)}
  // stili
  const stP=[...wbRels.values()].find(r=>r.type==='styles')?.target,ST=stP&&get(stP);let nXf=0,nDxf=0;
  if(!ST)errors.push('styles.xml mancante');else{
    order(ST,SEQ.styleSheet,'styles',errors);
    for(const[g,ch]of[['numFmts','numFmt'],['fonts','font'],['fills','fill'],['borders','border'],['cellStyleXfs','xf'],['cellXfs','xf'],['cellStyles','cellStyle'],['dxfs','dxf']]){const e=kid(ST,g);if(e&&e.a.count!=null&&+e.a.count!==kids(e,ch).length)errors.push(`styles: ${g} count=${e.a.count} ma gli elementi sono ${kids(e,ch).length}`)}
    const fmts=new Set(kids(kid(ST,'numFmts'),'numFmt').map(f=>{if(+f.a.numFmtId<164)errors.push(`styles: numFmt personalizzato con id ${f.a.numFmtId} (<164)`);return+f.a.numFmtId}));
    const nF=kids(kid(ST,'fonts'),'font').length,nFi=kids(kid(ST,'fills'),'fill').length,nB=kids(kid(ST,'borders'),'border').length,nCSX=kids(kid(ST,'cellStyleXfs'),'xf').length;
    if(nFi<2)errors.push('styles: servono almeno 2 fill (none e gray125)');
    kids(kid(ST,'cellXfs'),'xf').forEach((x,i)=>{const id=+x.a.numFmtId||0;if(id>=164&&!fmts.has(id)||id>49&&id<164)errors.push(`styles: cellXfs ${i} usa numFmt ${id} inesistente`);
      if(+x.a.fontId>=nF||+x.a.fillId>=nFi||+x.a.borderId>=nB||+(x.a.xfId||0)>=nCSX)errors.push(`styles: cellXfs ${i} rimanda a font/fill/border/xf inesistente`);order(x,SEQ.xf,'styles xf '+i,errors)});
    kids(kid(ST,'borders'),'border').forEach((b,i)=>order(b,SEQ.border,'styles border '+i,errors));
    kids(kid(ST,'dxfs'),'dxf').forEach((b,i)=>order(b,SEQ.dxf,'styles dxf '+i,errors));
    nXf=kids(kid(ST,'cellXfs'),'xf').length;nDxf=kids(kid(ST,'dxfs'),'dxf').length;
    if(!kids(kid(ST,'cellStyles'),'cellStyle').length)errors.push('styles: manca lo stile «Normal»');}
  // stringhe condivise
  const ssP=[...wbRels.values()].find(r=>r.type==='sharedStrings')?.target,SS=ssP&&get(ssP);const nSi=SS?kids(SS,'si').length:0;
  if(SS){if(SS.a.uniqueCount!=null&&+SS.a.uniqueCount!==nSi)errors.push(`sharedStrings: uniqueCount=${SS.a.uniqueCount} ma le stringhe sono ${nSi}`);if(SS.a.count!=null&&+SS.a.count<nSi)errors.push('sharedStrings: count minore di uniqueCount');
    kids(SS,'si').forEach((s,i)=>{const t=kid(s,'t');if(t&&(t.t||'').length>32767)errors.push(`sharedStrings ${i}: più di 32.767 caratteri`)})}
  const sst=SS?kids(SS,'si').map(s=>{const t=kid(s,'t');return t?t.t||'':kids(s,'r').map(r=>kid(r,'t')?.t||'').join('')}):[];
  // fogli
  const tableNames=new Set(),tableIds=new Set();
  sheets.forEach((s,si)=>{
    const sp=wbRels.get(s.a['r:id'])?.target,W=sp&&get(sp),nm=s.a.name,where=`foglio «${nm}»`;if(!W)return;
    const sInfo={name:nm,tab:kid(kid(W,'sheetPr'),'tabColor')?.a.rgb||null,charts:0,tables:0,cf:kids(W,'conditionalFormatting').length,rows:0,links:[],merges:0,fitToPage:false,printTitles:false,frozen:false,zoom:null,hidden:[],selected:false};
    info.sheets.push(sInfo);info.cf+=sInfo.cf;
    order(W,SEQ.worksheet,where,errors,{required:['sheetData']});
    const pr=kid(W,'sheetPr');if(pr)order(pr,SEQ.sheetPr,where+' sheetPr',errors);sInfo.fitToPage=kid(pr,'pageSetUpPr')?.a.fitToPage==='1';
    for(const v of kids(kid(W,'sheetViews'),'sheetView')){order(v,SEQ.sheetView,where+' sheetView',errors);sInfo.zoom=v.a.zoomScale||null;sInfo.selected=v.a.tabSelected==='1';const pane=kid(v,'pane');sInfo.frozen=pane?.a.state==='frozen';
      if(pane&&pane.a.topLeftCell&&!cellRC(pane.a.topLeftCell))errors.push(where+': pane con topLeftCell non valida');
      for(const sel of kids(v,'selection'))if(sel.a.pane&&(!pane||sel.a.pane!==pane.a.activePane&&!['topLeft','topRight','bottomLeft','bottomRight'].includes(sel.a.pane)))errors.push(where+': selection riferita a un riquadro inesistente')}
    // colonne
    let lastMax=0;for(const c of kids(kid(W,'cols'),'col')){if(+c.a.min<=lastMax||+c.a.max<+c.a.min)errors.push(where+': colonne <col> sovrapposte o non in ordine');lastMax=+c.a.max;if(c.a.hidden==='1')sInfo.hidden.push(+c.a.min)}
    // righe e celle
    let lastR=0;const header=new Map();
    for(const row of kids(kid(W,'sheetData'),'row')){const r=+row.a.r;if(!(r>lastR))errors.push(`${where}: riga ${r} fuori ordine o ripetuta`);lastR=r;sInfo.rows++;
      if(row.a.ht&&!(+row.a.ht>0&&+row.a.ht<=409))errors.push(`${where}: altezza riga ${r} non valida`);
      let lastC=-1;
      for(const c of kids(row,'c')){const rc=cellRC(c.a.r||'');info.cells++;
        if(!rc||rc.r+1!==r){errors.push(`${where}: cella ${c.a.r} nella riga ${r}`);continue}
        if(rc.c<=lastC)errors.push(`${where}: cella ${c.a.r} fuori ordine`);lastC=rc.c;
        if(c.a.s!=null&&+c.a.s>=nXf)errors.push(`${where}: cella ${c.a.r} con stile ${c.a.s} inesistente (cellXfs ${nXf})`);
        const t=c.a.t||'n';if(!['n','s','str','b','e','inlineStr'].includes(t))errors.push(`${where}: cella ${c.a.r} con tipo ${t}`);
        const v=kid(c,'v'),f=kid(c,'f');order(c,['f','v','is','extLst'],where+' '+c.a.r,errors);
        if(t==='s'){const k=+(v?.t);if(!(Number.isInteger(k)&&k>=0&&k<nSi))errors.push(`${where}: cella ${c.a.r} con stringa condivisa ${v?.t} inesistente`);else header.set(c.a.r,sst[k])}
        else if(t==='n'&&v&&!/^-?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(v.t||''))errors.push(`${where}: cella ${c.a.r} numerica con valore «${v.t}»`);
        else if(t==='str'&&v)header.set(c.a.r,v.t||'');
        if(t==='str'&&!f)errors.push(`${where}: cella ${c.a.r} t="str" senza formula`);
        if(f){info.formulas++;const ft=f.t||'';if(ft.startsWith('='))errors.push(`${where}: formula di ${c.a.r} inizia con «=»`);if(ft.length>8192)errors.push(`${where}: formula di ${c.a.r} più lunga di 8192 caratteri`);
          for(const sn of sheetRefs(ft))if(!sheetNames.has(sn.toLowerCase()))errors.push(`${where}: formula di ${c.a.r} cita il foglio inesistente «${sn}»`);
          const fs=ft.replace(/"(?:[^"]|"")*"/g,'""');for(const fn of NEWFN)if(new RegExp(`(?<![\\w.])${fn.replace('.','\\.')}\\(`,'i').test(fs))errors.push(`${where}: formula di ${c.a.r} usa ${fn} senza prefisso _xlfn.`);
          if((fs.match(/\(/g)||[]).length!==(fs.match(/\)/g)||[]).length)errors.push(`${where}: formula di ${c.a.r} con parentesi non bilanciate`)}}}
    // celle unite
    const merges=kids(kid(W,'mergeCells'),'mergeCell').map(m=>({ref:m.a.ref,b:rangeBox(m.a.ref||'')}));sInfo.merges=merges.length;
    const mc=kid(W,'mergeCells');if(mc&&mc.a.count!=null&&+mc.a.count!==merges.length)errors.push(where+': mergeCells count sbagliato');
    merges.forEach((m,i)=>{if(!m.b||m.b.c1===m.b.c2&&m.b.r1===m.b.r2)errors.push(`${where}: cella unita non valida ${m.ref}`);for(let j=0;j<i;j++)if(m.b&&merges[j].b&&overlap(m.b,merges[j].b))errors.push(`${where}: celle unite sovrapposte ${m.ref} e ${merges[j].ref}`)});
    // formattazione condizionale
    const prios=new Set();
    for(const cf of kids(W,'conditionalFormatting')){if(!cf.a.sqref||cf.a.sqref.split(' ').some(r=>!rangeBox(r)))errors.push(where+': conditionalFormatting con sqref non valido '+cf.a.sqref);
      for(const r of kids(cf,'cfRule')){order(r,SEQ.cfRule,where+' cfRule',errors);if(prios.has(r.a.priority))errors.push(`${where}: priorità ${r.a.priority} ripetuta nella formattazione condizionale`);prios.add(r.a.priority);
        if(!(+r.a.priority>=1))errors.push(where+': cfRule senza priorità');
        if(r.a.dxfId!=null&&+r.a.dxfId>=nDxf)errors.push(`${where}: cfRule con dxfId ${r.a.dxfId} inesistente`);
        if(['cellIs','expression'].includes(r.a.type)&&r.a.dxfId==null)errors.push(where+': cfRule senza dxfId');
        if(r.a.type==='cellIs'&&!r.a.operator)errors.push(where+': cfRule cellIs senza operatore');
        if(['cellIs','expression'].includes(r.a.type)&&!kids(r,'formula').length)errors.push(where+': cfRule senza formula');
        const db=kid(r,'dataBar');if(r.a.type==='dataBar'&&(!db||kids(db,'cfvo').length!==2||kids(db,'color').length!==1))errors.push(where+': dataBar incompleta');if(db)order(db,SEQ.dataBar,where+' dataBar',errors);
        const cs=kid(r,'colorScale');if(r.a.type==='colorScale'&&(!cs||kids(cs,'cfvo').length<2||kids(cs,'cfvo').length!==kids(cs,'color').length))errors.push(where+': colorScale incompleta');if(cs)order(cs,SEQ.colorScale,where+' colorScale',errors)}}
    const dvs=kid(W,'dataValidations');if(dvs){if(dvs.a.count!=null&&+dvs.a.count!==kids(dvs,'dataValidation').length)errors.push(where+': dataValidations count sbagliato');
      for(const d of kids(dvs,'dataValidation')){const f1=kid(d,'formula1')?.t||'';if(d.a.type==='list'&&/^".*"$/.test(f1)&&f1.length-2>255)errors.push(where+': elenco della convalida più lungo di 255 caratteri');if(!d.a.sqref)errors.push(where+': convalida senza sqref')}}
    // collegamenti
    const sRels=rels.get(sp)||new Map();
    for(const h of kids(kid(W,'hyperlinks'),'hyperlink')){if(!cellRC((h.a.ref||'').split(':')[0]))errors.push(where+': collegamento con ref non valido');
      if(h.a['r:id']){if(!sRels.get(h.a['r:id']))errors.push(where+': collegamento con r:id inesistente')}
      else if(h.a.location){const m=/^(?:'((?:[^']|'')+)'|([^!]+))!/.exec(h.a.location);const sn=m&&(m[1]?m[1].replace(/''/g,"'"):m[2]);if(!sn||!sheetNames.has(sn.toLowerCase()))errors.push(`${where}: collegamento verso foglio inesistente ${h.a.location}`);sInfo.links.push({ref:h.a.ref,loc:h.a.location,text:header.get(h.a.ref)||''})}
      else errors.push(where+': collegamento senza destinazione')}
    const ps=kid(W,'pageSetup');if(ps&&(ps.a.fitToWidth||ps.a.fitToHeight)&&!sInfo.fitToPage)warnings.push(where+': fitToWidth/Height senza <pageSetUpPr fitToPage="1"> (Excel ignora l\'adattamento alla pagina)');
    sInfo.orientation=ps?.a.orientation;sInfo.footer=kid(kid(W,'headerFooter'),'oddFooter')?.t||'';
    sInfo.printTitles=info.definedNames.includes('_xlnm.Print_Titles@'+si);
    // autofiltro del foglio
    const af=kid(W,'autoFilter');const boxes=[];if(af){const b=rangeBox(af.a.ref||'');if(!b)errors.push(where+': autoFilter non valido');else boxes.push({b,what:'autoFilter '+af.a.ref});
      if(!info.definedNames.includes('_xlnm._FilterDatabase@'+si))warnings.push(where+': autoFilter senza nome _xlnm._FilterDatabase (Excel lo ricrea)')}
    merges.forEach(m=>m.b&&boxes.push({b:m.b,what:'unione '+m.ref,merge:true}));
    // disegni (grafici)
    const dr=kid(W,'drawing');if(dr){const r=sRels.get(dr.a['r:id']);if(!r||r.type!=='drawing')errors.push(where+': drawing senza relazione');else{
      const D=get(r.target),dRels=rels.get(r.target)||new Map();
      for(const a of D?D.c:[]){if(local(a.n)!=='twoCellAnchor')continue;const fr=kid(a,'xdr:from'),to=kid(a,'xdr:to');const n=e=>+(kid(e,'xdr:col')?.t),m=e=>+(kid(e,'xdr:row')?.t);
        if(!(n(to)>=n(fr)&&m(to)>=m(fr)))errors.push(where+': grafico con ancoraggio rovesciato');
        const ch=kid(kid(kid(kid(a,'xdr:graphicFrame'),'a:graphic'),'a:graphicData'),'c:chart');const cr=ch&&dRels.get(ch.a['r:id']);
        if(!cr)errors.push(where+': grafico senza relazione');else{sInfo.charts++;info.charts++;checkChart(get(cr.target),cr.target,sheetNames,errors,sInfo)}}}}
    // tabelle
    const tp=kid(W,'tableParts');if(tp){if(tp.a.count!=null&&+tp.a.count!==kids(tp,'tablePart').length)errors.push(where+': tableParts count sbagliato');
      for(const t of kids(tp,'tablePart')){const r=sRels.get(t.a['r:id']);if(!r||r.type!=='table'){errors.push(where+': tabella senza relazione');continue}
        const T=get(r.target);if(!T)continue;sInfo.tables++;info.tables++;order(T,SEQ.table,r.target,errors);
        const tn=T.a.name||'';if(tableNames.has(tn.toLowerCase()))errors.push(`tabella ${tn}: nome ripetuto`);tableNames.add(tn.toLowerCase());
        if(tableIds.has(T.a.id))errors.push(`tabella ${tn}: id ripetuto`);tableIds.add(T.a.id);
        if(!/^[A-Za-z_\\][\w.\\]{0,254}$/.test(tn)||cellRC(tn)||/^[rc]\d*$/i.test(tn)||/^R\d+C\d+$/i.test(tn))errors.push(`tabella ${tn}: nome non valido`);
        if(T.a.displayName&&T.a.displayName!==tn)errors.push(`tabella ${tn}: displayName diverso dal nome`);
        if(sheetNames.has(tn.toLowerCase())||info.definedNames.some(d=>d.toLowerCase()===tn.toLowerCase()))errors.push(`tabella ${tn}: nome uguale a un foglio o a un nome definito`);
        const b=rangeBox(T.a.ref||'');if(!b){errors.push(`tabella ${tn}: ref non valido`);continue}
        if(b.r2<=b.r1)errors.push(`tabella ${tn}: serve almeno una riga oltre all'intestazione`);
        const cols=kids(kid(T,'tableColumns'),'tableColumn');if(cols.length!==b.c2-b.c1+1)errors.push(`tabella ${tn}: ${cols.length} colonne ma l'intervallo ne ha ${b.c2-b.c1+1}`);
        const seen=new Set();cols.forEach((c,k)=>{const n=c.a.name||'';if(seen.has(n.toLowerCase()))errors.push(`tabella ${tn}: colonna ripetuta ${n}`);seen.add(n.toLowerCase());
          const ref=colName(b.c1+k)+(b.r1+1),h=header.get(ref);if(h!==n)errors.push(`tabella ${tn}: intestazione ${ref} «${h}» diversa dalla colonna «${n}»`)});
        if(kid(T,'autoFilter')&&kid(T,'autoFilter').a.ref!==T.a.ref)errors.push(`tabella ${tn}: autoFilter diverso dall'intervallo`);
        for(const o of boxes)if(overlap(o.b,b))errors.push(`tabella ${tn}: si sovrappone a ${o.what}`);boxes.push({b,what:'tabella '+tn})}}
  });
  return{errors:[...new Set(errors)],warnings,info};
}
function checkChart(C,p,sheetNames,errors,sInfo){
  if(!C)return;if(local(C.n)!=='chartSpace'){errors.push(p+': radice diversa da c:chartSpace');return}
  order(C,SEQ.chartSpace,p,errors,{required:['chart']});const ch=kid(C,'c:chart');order(ch,SEQ.chart,p+' chart',errors,{required:['plotArea']});
  const t=kid(ch,'c:title');if(t)order(t,SEQ.title,p+' title',errors);const lg=kid(ch,'c:legend');if(lg)order(lg,SEQ.legend,p+' legend',errors);
  const pa=kid(ch,'c:plotArea');const axes=new Map();
  pa.c.forEach((e,i)=>{const n=local(e.n);if(n==='layout'&&i!==0)errors.push(p+': c:layout non è il primo dentro plotArea');if(n==='spPr'&&i!==pa.c.length-1)errors.push(p+': c:spPr non è l\'ultimo dentro plotArea');
    if(/Ax$/.test(n)){order(e,SEQ[n]||SEQ.catAx,p+' '+n,errors,{required:['axId','scaling','axPos','crossAx']});axes.set(kid(e,'c:axId').a.val,kid(e,'c:crossAx').a.val)}});
  for(const[id,cross]of axes)if(!axes.has(cross))errors.push(`${p}: l'asse ${id} incrocia un asse inesistente ${cross}`);
  const types=pa.c.filter(e=>/Chart$/.test(local(e.n)));if(!types.length)errors.push(p+': nessun tipo di grafico');
  for(const g of types){const n=local(g.n);sInfo.types=(sInfo.types||[]).concat(n);
    if(SEQ[n])order(g,SEQ[n],p+' '+n,errors);
    const ax=kids(g,'c:axId').map(a=>a.a.val),needAx=['barChart','lineChart','areaChart','scatterChart','radarChart'].includes(n);
    if(needAx&&ax.length!==2)errors.push(`${p}: ${n} deve avere 2 c:axId`);if(!needAx&&ax.length)errors.push(`${p}: ${n} non deve avere assi`);
    for(const a of ax)if(!axes.has(a))errors.push(`${p}: ${n} usa l'asse ${a} che non esiste`);
    const grouping=kid(g,'c:grouping')?.a.val,serSeq=n==='barChart'?SEQ.barSer:n==='lineChart'?SEQ.lineSer:SEQ.pieSer;
    if(!kids(g,'c:ser').length)errors.push(`${p}: ${n} senza serie`);
    for(const s of kids(g,'c:ser')){order(s,serSeq,p+' ser',errors,{required:['idx','order']});
      for(const d of kids(s,'c:dPt'))order(d,SEQ.dPt,p+' dPt',errors);
      const mk=kid(s,'c:marker');if(mk&&n==='lineChart')order(mk,SEQ.marker,p+' marker',errors);
      // anche le etichette dei singoli punti (<c:dLbl>): stesso controllo dell'ordine e della posizione
      const dls=[kid(s,'c:dLbls'),kid(g,'c:dLbls')].filter(Boolean);for(const dl of dls)for(const one of kids(dl,'c:dLbl')){order(one,SEQ.dLbl,p+' dLbl',errors,{required:['idx']});dls.push(one)}
      for(const dl of dls){if(local(dl.n)==='dLbls')order(dl,SEQ.dLbls,p+' dLbls',errors);const pos=kid(dl,'c:dLblPos')?.a.val;
        if(pos){const ok=n==='doughnutChart'?[]:n==='pieChart'?['bestFit','outEnd','inEnd','ctr']:n==='lineChart'?['t','b','l','r','ctr']:n==='barChart'?(grouping==='clustered'?['outEnd','inEnd','ctr','inBase']:['inEnd','ctr','inBase']):null;
          if(ok&&!ok.includes(pos))errors.push(`${p}: posizione etichette «${pos}» non ammessa in ${n}${grouping?' '+grouping:''}`)}}
      for(const f of [kid(kid(kid(s,'c:cat'),'c:strRef'),'c:f'),kid(kid(kid(s,'c:cat'),'c:numRef'),'c:f'),kid(kid(kid(s,'c:val'),'c:numRef'),'c:f')].filter(Boolean)){
        const refs=sheetRefs(f.t||'');if(!refs.length)errors.push(`${p}: riferimento senza foglio ${f.t}`);for(const sn of refs)if(!sheetNames.has(sn.toLowerCase()))errors.push(`${p}: la serie legge il foglio inesistente «${sn}»`);
        sInfo.series=(sInfo.series||[]).concat(f.t)}
      for(const cache of [kid(kid(kid(s,'c:cat'),'c:strRef'),'c:strCache'),kid(kid(kid(s,'c:val'),'c:numRef'),'c:numCache')].filter(Boolean)){const n=+kid(cache,'c:ptCount')?.a.val;for(const pt of kids(cache,'c:pt'))if(!(+pt.a.idx<n))errors.push(`${p}: punto in cache oltre ptCount`)}}}
}
module.exports={check,unzip,parseXml};
if(require.main===module){const fs=require('fs');const f=process.argv[2];if(!f){console.log('uso: node xlsx_check.js file.xlsx');process.exit(2)}
  const r=check(fs.readFileSync(f));console.log(`${r.info.sheets.length} fogli, ${r.info.cells} celle, ${r.info.formulas} formule, ${r.info.charts} grafici, ${r.info.tables} tabelle, ${r.info.cf} formattazioni condizionali`);
  if(r.warnings.length)console.log(`${r.warnings.length} avvisi (non bloccanti), es.: ${r.warnings[0]}`);
  if(r.errors.length){console.log(`${r.errors.length} ERRORI:`);r.errors.slice(0,200).forEach(e=>console.log(' - '+e));process.exit(1)}else console.log('Nessun errore: il file rispetta le regole controllate.')}
