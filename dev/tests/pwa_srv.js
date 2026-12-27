// Piccolo server locale per provare il service worker (solo per i test R6): serve la cartella dell'app su http://127.0.0.1,
// può "spegnere la rete" (connessione chiusa), sostituire file (nuova versione) e far fallire singoli file.
const http=require('http'),fs=require('fs'),path=require('path');
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.css':'text/css'};
function start(root){
  const S={root,down:false,over:{},fail:new Set(),log:[],delay:{}};
  S.server=http.createServer(async(req,res)=>{
    const u=new URL(req.url,'http://x');S.log.push(req.method+' '+u.pathname+u.search);
    if(S.down){req.socket.destroy();return}
    const p=u.pathname.replace(/^\/app/,'')||'/';
    if(S.fail.has(p)){req.socket.destroy();return}
    if(S.delay[p])await new Promise(r=>setTimeout(r,S.delay[p]));
    if(req.method==='POST'){res.writeHead(404);res.end();return}
    const f=p.endsWith('/')?p+'index.html':p;
    let body=S.over[f];
    if(body===undefined){const fp=path.join(S.root,f);if(!fp.startsWith(S.root)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){res.writeHead(404,{'content-type':'text/plain'});res.end('404');return}body=fs.readFileSync(fp)}
    res.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream','cache-control':'no-cache'});res.end(body);
  });
  return new Promise(r=>S.server.listen(0,'127.0.0.1',()=>{S.url=`http://127.0.0.1:${S.server.address().port}/app/`;r(S)}));
}
// copia «nuova versione»: stessa app con numero di versione diverso (pagina, codice e version.json)
function bump(S,ver){const root=S.root,old=/APP_VERSION='([^']+)'/.exec(fs.readFileSync(path.join(root,'app.js'),'utf8'))[1];
  S.over['/index.html']=fs.readFileSync(path.join(root,'index.html'),'utf8').split('app.js?v='+old).join('app.js?v='+ver);
  S.over['/app.js']=fs.readFileSync(path.join(root,'app.js'),'utf8').replace(`APP_VERSION='${old}'`,`APP_VERSION='${ver}'`);
  S.over['/version.json']=JSON.stringify({version:ver,date:'01/01/2027',notes:['prova']});return old}
module.exports={start,bump};
