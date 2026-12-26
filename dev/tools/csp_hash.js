// S3 · CSP di index.html: ricalcola le impronte (sha256) degli script scritti dentro la pagina e le aggiorna nel <meta>.
// Va lanciato dopo ogni modifica a uno <script> inline:   node dev/tools/csp_hash.js        (--check: controlla soltanto)
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const F=path.resolve(__dirname,'../../index.html');
function inlineHashes(html){return[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+crypto.createHash('sha256').update(m[1],'utf8').digest('base64')+"'")}
function update(html){const h=inlineHashes(html).join(' ');
  return html.replace(/(<meta http-equiv="Content-Security-Policy" content="[^"]*?script-src 'self')( 'sha256-[^']+')*/,(_,a)=>a+' '+h)}
if(require.main===module){const html=fs.readFileSync(F,'utf8'),nw=update(html);
  if(process.argv.includes('--check')){console.log(nw===html?'CSP: impronte giuste':'CSP: impronte da aggiornare');process.exit(nw===html?0:1)}
  if(nw!==html){fs.writeFileSync(F,nw);console.log('CSP aggiornata:',inlineHashes(nw).join(' '))}else console.log('CSP già giusta')}
module.exports={inlineHashes,update};
