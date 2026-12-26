// Strumenti per controllare il file Excel scaricato dall'app (solo Node, nessuna dipendenza):
// leggere/scrivere lo zip, leggere le celle di un foglio, ricalcolare con LibreOffice headless.
const zlib=require('zlib'),fs=require('fs'),path=require('path'),os=require('os'),{execFileSync}=require('child_process');

function unzip(buf){
  const out=new Map();let e=buf.length-22;while(e>=0&&buf.readUInt32LE(e)!==0x06054b50)e--;
  if(e<0)throw new Error('zip senza directory centrale');
  const n=buf.readUInt16LE(e+10);let q=buf.readUInt32LE(e+16);
  for(let i=0;i<n;i++){
    if(buf.readUInt32LE(q)!==0x02014b50)throw new Error('directory centrale rovinata');
    const method=buf.readUInt16LE(q+10),csize=buf.readUInt32LE(q+20),nl=buf.readUInt16LE(q+28),xl=buf.readUInt16LE(q+30),cl=buf.readUInt16LE(q+32),lho=buf.readUInt32LE(q+42);
    const name=buf.toString('utf8',q+46,q+46+nl);q+=46+nl+xl+cl;
    const start=lho+30+buf.readUInt16LE(lho+26)+buf.readUInt16LE(lho+28),data=buf.subarray(start,start+csize);
    out.set(name,method===8?zlib.inflateRawSync(data):Buffer.from(data));
  }
  return out;
}
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zip(files){
  const parts=[],central=[];let off=0;
  for(const[name,content]of files){
    const nm=Buffer.from(name),raw=Buffer.isBuffer(content)?content:Buffer.from(content),data=zlib.deflateRawSync(raw),crc=crc32(raw);
    const h=Buffer.alloc(30);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(20,4);h.writeUInt16LE(0x0800,6);h.writeUInt16LE(8,8);h.writeUInt32LE(crc,14);h.writeUInt32LE(data.length,18);h.writeUInt32LE(raw.length,22);h.writeUInt16LE(nm.length,26);
    parts.push(h,nm,data);
    const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(0x0800,8);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(data.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(nm.length,28);c.writeUInt32LE(off,42);
    central.push(c,nm);off+=30+nm.length+data.length;
  }
  const size=central.reduce((s,p)=>s+p.length,0),e=Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(files.size??files.length,8);e.writeUInt16LE(files.size??files.length,10);e.writeUInt32LE(size,12);e.writeUInt32LE(off,16);
  return Buffer.concat([...parts,...central,e]);
}
const unesc=s=>s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&amp;/g,'&');
// nome del foglio → percorso della parte
function sheetPaths(z){
  const wb=z.get('xl/workbook.xml').toString(),rels=z.get('xl/_rels/workbook.xml.rels').toString(),m=new Map(),R={};
  for(const x of rels.matchAll(/<Relationship [^>]*?Id="([^"]+)"[^>]*?Target="([^"]+)"/g))R[x[1]]=x[2];
  for(const x of rels.matchAll(/<Relationship [^>]*?Target="([^"]+)"[^>]*?Id="([^"]+)"/g))R[x[2]]=x[1];
  for(const x of wb.matchAll(/<sheet [^>]*?name="([^"]+)"[^>]*?r:id="([^"]+)"/g)){const t=R[x[2]];m.set(unesc(x[1]),'xl/'+t.replace(/^\/?xl\//,''))}
  return m;
}
function sharedStrings(z){
  const s=z.get('xl/sharedStrings.xml');if(!s)return[];
  return[...s.toString().matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>unesc([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t=>t[1]).join('')));
}
// celle di un foglio: Map ref → {v, f, t}
function cells(z,sheet,sst=sharedStrings(z)){
  const p=sheetPaths(z).get(sheet);if(!p)throw new Error('foglio assente: '+sheet);
  const xml=z.get(p).toString(),out=new Map();
  for(const m of xml.matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
    const at=m[2],body=m[3]||'',t=(at.match(/ t="(\w+)"/)||[])[1]||'n';
    const fm=body.match(/<f(?: [^>]*)?>([\s\S]*?)<\/f>|<f [^>]*\/>/),vm=body.match(/<v>([\s\S]*?)<\/v>/),im=body.match(/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/);
    let v=vm?unesc(vm[1]):im?unesc(im[1]):null;
    if(v!=null){if(t==='s')v=sst[+v];else if(t==='n')v=Number(v);else if(t==='b')v=v==='1'}
    out.set(m[1],{v,f:fm?unesc(fm[1]||''):null,t});
  }
  return out;
}
// ricalcolo con LibreOffice: restituisce il percorso del file ricalcolato (xlsx) o null se LibreOffice non c'è
let PROFILE=null;
function hasSoffice(){try{execFileSync('soffice',['--version'],{stdio:'pipe',timeout:60000});return true}catch{return false}}
function recalcLO(file,outDir){
  if(!PROFILE){
    PROFILE=fs.mkdtempSync(path.join(os.tmpdir(),'bf-lo-'));fs.mkdirSync(path.join(PROFILE,'user'),{recursive:true});
    // ricalcola sempre le formule all'apertura dei file .xlsx (di base LibreOffice si fida dei valori salvati)
    fs.writeFileSync(path.join(PROFILE,'user','registrymodifications.xcu'),`<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="OOXMLRecalcMode" oor:op="fuse"><value>0</value></prop></item>
<item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="ODFRecalcMode" oor:op="fuse"><value>0</value></prop></item>
</oor:items>`);
  }
  fs.mkdirSync(outDir,{recursive:true});
  execFileSync('soffice',['-env:UserInstallation=file://'+PROFILE,'--headless','--calc','--convert-to','xlsx:Calc MS Excel 2007 XML','--outdir',outDir,file],{stdio:'pipe',timeout:600000});
  const out=path.join(outDir,path.basename(file));if(!fs.existsSync(out))throw new Error('LibreOffice non ha prodotto il file');
  return out;
}
module.exports={unzip,zip,sheetPaths,sharedStrings,cells,recalcLO,hasSoffice,unesc};
