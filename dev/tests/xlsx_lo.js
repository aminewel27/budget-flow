// LibreOffice headless con un profilo apposito: lingua italiana (1.234,56 €) e ricalcolo di tutte le formule all'apertura.
// lo(file, 'pdf'|'csv'|'xlsx', cartella) → percorso del file convertito. Se LibreOffice manca restituisce null.
const {execFileSync}=require('child_process'),fs=require('fs'),path=require('path'),os=require('os');
const PROF=path.join(os.tmpdir(),'bf_lo_profile');
function profile(){
  const f=path.join(PROF,'user','registrymodifications.xcu');if(fs.existsSync(f))return;
  fs.mkdirSync(path.dirname(f),{recursive:true});
  fs.writeFileSync(f,`<?xml version="1.0" encoding="UTF-8"?>
<oor:items xmlns:oor="http://openoffice.org/2001/registry" xmlns:xs="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<item oor:path="/org.openoffice.Setup/L10N"><prop oor:name="ooSetupSystemLocale" oor:op="fuse"><value>it-IT</value></prop></item>
<item oor:path="/org.openoffice.Setup/L10N"><prop oor:name="ooLocale" oor:op="fuse"><value>it</value></prop></item>
<item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="OOXMLRecalcMode" oor:op="fuse"><value>0</value></prop></item>
<item oor:path="/org.openoffice.Office.Calc/Formula/Load"><prop oor:name="ODFRecalcMode" oor:op="fuse"><value>0</value></prop></item>
</oor:items>`);
}
function which(){for(const p of['/usr/bin/soffice','/usr/local/bin/soffice','/usr/bin/libreoffice','/Applications/LibreOffice.app/Contents/MacOS/soffice'])if(fs.existsSync(p))return p;return null}
function lo(file,fmt,outdir){
  const bin=which();if(!bin)return null;profile();fs.mkdirSync(outdir,{recursive:true});
  const out=execFileSync(bin,['-env:UserInstallation=file://'+PROF,'--headless','--norestore','--convert-to',fmt,'--outdir',outdir,file],{encoding:'utf8',timeout:300000,stdio:['ignore','pipe','pipe']});
  const target=path.join(outdir,path.basename(file).replace(/\.[^.]+$/,'')+'.'+fmt.split(':')[0]);
  if(!fs.existsSync(target))throw new Error('LibreOffice non ha creato '+target+'\n'+out);
  return target;
}
module.exports={lo,which};
