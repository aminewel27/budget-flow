// R7 · Monkey testing riproducibile (solo dati INVENTATI, GitHub finto in memoria: nessuna rete reale).
// Uso: const {runFuzz}=require('./fuzz_lib'); await runFuzz(browser,{seed,steps,phone,data:'gen'|'vuoto',pin,sync,net})
// Ogni passo è deciso solo dal seme: stesso seme = stessa sequenza di azioni (a parità di app).
const {devices}=require('playwright');
const fs=require('fs'),path=require('path');
const ROOT=process.env.APP?path.dirname(path.resolve(process.env.APP)):path.resolve(__dirname,'../..');
const ORIGIN='https://bf.test';
const TOK='ghp_FINTOtokenFuzz00000000000000000000001',PASS='fuzz-prova-segreta-77',PIN='2468';

// ---------- GitHub finto (come t_s2_qr.js), con guasti a comando ----------
function makeGH(){
  const GH={gists:new Map(),seq:0,fail:0,n:0};
  const J=(route,status,body)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:body===undefined?'':JSON.stringify(body)});
  GH.route=async route=>{
    const req=route.request(),u=new URL(req.url()),m=req.method(),auth=(req.headers().authorization||'').replace(/^Bearer /,'');GH.n++;
    if(m==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
    if(GH.fail===1)return J(route,500,{message:'errore finto'});
    if(GH.fail===2)return route.abort('failed');
    if(GH.fail===3)return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:'{rotto'});
    if(auth&&auth!==TOK)return J(route,401,{message:'Bad credentials'});
    const view=g=>({id:g.id,description:g.description,public:false,files:Object.fromEntries(Object.entries(g.files).map(([k,v])=>[k,{filename:k,content:v,truncated:false}]))});
    if(u.pathname==='/user')return auth?J(route,200,{login:'utente-finto'}):J(route,401,{});
    if(u.pathname==='/gists'&&m==='GET')return J(route,200,[...GH.gists.values()].map(g=>({id:g.id,description:g.description})));
    if(u.pathname==='/gists'&&m==='POST'){const b=JSON.parse(req.postData());const id='g'+(++GH.seq).toString(16).padStart(8,'0');
      const g={id,description:b.description,files:{}};for(const[k,v]of Object.entries(b.files||{}))g.files[k]=v.content;GH.gists.set(id,g);return J(route,201,view(g))}
    const mm=u.pathname.match(/^\/gists\/(\w+)$/);
    if(mm){const g=GH.gists.get(mm[1]);if(!g)return J(route,404,{message:'Not Found'});
      if(m==='GET')return J(route,200,view(g));
      if(m==='PATCH'){const b=JSON.parse(req.postData());for(const[k,v]of Object.entries(b.files||{})){if(v===null)delete g.files[k];else g.files[k]=v.content}return J(route,200,view(g))}
      if(m==='DELETE'){GH.gists.delete(g.id);return route.fulfill({status:204,headers:{'access-control-allow-origin':'*'}})}}
    return J(route,404,{message:'Not Found'});
  };
  return GH;
}

// ---------- generatore riproducibile ----------
function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const WEIRD=['','   ','0','-0','1e309','-1e309','NaN','Infinity','12,345.6','12.345,67','1.234.567,89','٣','٣٤٫٥','０１２','1/0','0x1F','  7,5  ','€ 12','12€','-5','999999999999','0,001','.5',',5','1,2,3','1..2','+3','١٢٣٤',
  '😀💸🏠','👨‍👩‍👧‍👦','\u202eabc','<img src=x onerror=alert(1)>','"\'`;--','=SUM(A1)','__proto__','constructor','toString','\n\n','\t','2026-02-30','31/02/2026','0000-00-00','9999-12-31',
  'x'.repeat(5000),'€'.repeat(300),'a b c d e f g h i j k l m n o p q r s t u v w x y z'];
function randText(r){const k=r();if(k<.55)return WEIRD[Math.floor(r()*WEIRD.length)];if(k<.8)return String(Math.round((r()*2000-200)*100)/100).replace('.',',');
  let s='';const n=Math.floor(r()*30);const A='abcàèìòù €,.-+/0123456789😀\'"<>&';for(let i=0;i<n;i++)s+=A[Math.floor(r()*A.length)];return s}
function randFile(r,backup){
  const k=Math.floor(r()*8);
  if(k===0)return{name:'vuoto.json',mimeType:'application/json',buffer:Buffer.from('')};
  if(k===1)return{name:'rotto.json',mimeType:'application/json',buffer:Buffer.from('{"expenses":[{"date":"2026-13-40","amount":"1e309"},null,7],"cats":{"a":1}')};
  if(k===2)return{name:'strano.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({expenses:[{id:'x',date:'2026-12-01',amount:'-0',category:'__proto__'},{date:'05/03/2019',amount:'12,50',category:'😀'.repeat(50)}],incomes:'no',groups:[{name:'G',budget:'1e309'}],catGroup:{a:'<b>'},salary:{'2026-1':'1.234,5'},prefs:{theme:{}},loans:[{P:1e308,n:1e9,start:'2026-01-01',tan:-4}]}))};
  if(k===3&&backup)return{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(backup)};
  if(k===4)return{name:'banca.csv',mimeType:'text/csv',buffer:Buffer.from('Data;Descrizione;Importo\n01/12/2026;Spesa 😀;-12,50\n02/12/2026;=HYPERLINK("x");1e309\n;;\n31/02/2026;x;-0\n03/12/2026;"a;b";"1.234,56"\n')};
  if(k===5)return{name:'casuale.bin',mimeType:'application/octet-stream',buffer:Buffer.from(Array.from({length:600},()=>Math.floor(r()*256)))};
  if(k===6)return{name:'foto.png',mimeType:'image/png',buffer:fs.readFileSync(path.join(ROOT,'icon-192.png'))};
  return{name:'calendario.ics',mimeType:'text/calendar',buffer:Buffer.from('BEGIN:VCALENDAR\nBEGIN:VEVENT\nDTSTART:20261301\nSUMMARY:x\nEND:VEVENT\n')};
}

// ---------- controlli eseguiti nella pagina ----------
const INV=()=>{
  const v=[];if(typeof state==='undefined'||!document.getElementById('boot')?.hidden||typeof LK!=='undefined'&&LK.locked)return v;if(!state)return['stato assente'];
  const S=state,ids=new Set(),realDate=d=>{if(!DATE_RE.test(d))return false;const[Y,M,D]=d.split('-').map(Number),x=new Date(Y,M-1,D);return x.getDate()===D&&x.getMonth()===M-1};
  const cents=a=>Number.isFinite(a)&&Math.abs(a*100-Math.round(a*100))<1e-6;
  for(const k of['expenses','incomes','recurring','groups','accounts','transfers','debts','docs','loans','goals','goalMoves']){
    if(!Array.isArray(S[k])){v.push(k+' non è un elenco');continue}
    for(const e of S[k]){if(!e||typeof e!=='object'){v.push(k+': elemento non valido');continue}
      if(ids.has(e.id))v.push(k+': id doppio '+e.id);ids.add(e.id);
      if('amount'in e&&!cents(e.amount))v.push(k+': importo non valido '+e.amount);
      if('date'in e&&k!=='docs'&&!realDate(e.date))v.push(k+': data non valida '+e.date)}}
  const cats=new Set(S.cats);
  if(S.cats.length!==cats.size)v.push('categorie doppie');
  for(const e of S.expenses)if(!cats.has(e.category)){v.push('spesa con categoria inesistente: '+e.category);break}
  for(const r of S.recurring)if(!cats.has(r.category)){v.push('ricorrente con categoria inesistente: '+r.category);break}
  const accs=new Set(S.accounts.map(a=>a.id)),goals=new Set(S.goals.map(g=>g.id));
  for(const t of S.transfers)if(!accs.has(t.from)||!accs.has(t.to)){v.push('giroconto verso conto inesistente');break}
  for(const g of S.goalMoves)if(!goals.has(g.goal)){v.push('movimento di obiettivo senza obiettivo');break}
  for(const[k,x]of Object.entries(S.salary))if(!YM_RE.test(k)||!cents(x))v.push('stipendio non valido '+k);
  for(const[k,x]of Object.entries(S.budgets))if(!cents(x))v.push('budget non valido '+k);
  for(const g of S.groups)if(!cents(g.budget))v.push('budget di gruppo non valido');
  // totali: indice dell'app = somma diretta (mese mostrato)
  try{const K=ym(y,m),direct=Math.round(S.expenses.filter(e=>e.date.slice(0,7)===K).reduce((a,e)=>a+e.amount,0)*100)/100;
    if(Math.abs(totalMonth(y,m)-direct)>.005)v.push(`totale del mese ${K}: indice ${totalMonth(y,m)} ≠ somma ${direct}`)}catch(err){v.push('totale: '+err.message)}
  // normalize su una copia non deve cambiare nulla (stato già pulito)
  try{const a=stable(shared(S)),b=stable(shared(normalize(JSON.parse(JSON.stringify(S)))));if(a!==b){let i=0;while(a[i]===b[i])i++;v.push('normalize cambia lo stato: …'+a.slice(Math.max(0,i-60),i+40)+' ⇒ '+b.slice(Math.max(0,i-60),i+40))}}catch(err){v.push('normalize: '+err.message)}
  // finestre
  const modal=[...document.querySelectorAll('dialog')].filter(d=>d.matches(':modal'));
  if(modal.length>2)v.push('finestre impilate: '+modal.map(d=>d.id).join('+'));
  return v;
};

// ---------- azioni ----------
const PICK=(seedVal)=>{   // sceglie un elemento visibile e attivo (nella finestra in primo piano, o nel blocco PIN); lo marca con data-fz
  document.querySelectorAll('[data-fz]').forEach(e=>e.removeAttribute('data-fz'));
  const lock=document.getElementById('lockScr');
  const modal=[...document.querySelectorAll('dialog')].filter(d=>d.matches(':modal')).pop();
  const root=lock&&!lock.hidden?lock:modal||document.body;
  const vis=e=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return false;const cs=getComputedStyle(e);return cs.visibility!=='hidden'&&cs.display!=='none'&&!e.closest('[hidden],[inert]')&&(!e.closest('dialog')||e.closest('dialog').open)};
  const all=[...root.querySelectorAll('button,a[href],input,select,textarea,summary,[role=button],[role=tab],[role=switch],[tabindex="0"],label')]
    .filter(e=>!e.disabled&&vis(e)&&!(e.tagName==='A'&&/^https?:/.test(e.getAttribute('href')||'')&&!e.href.startsWith(location.origin)));
  if(!all.length)return null;const e=all[Math.floor(seedVal*all.length)];e.setAttribute('data-fz','1');
  return{tag:e.tagName,type:e.type||'',id:e.id||'',txt:(e.textContent||e.getAttribute('aria-label')||'').replace(/\s+/g,' ').trim().slice(0,30),n:all.length};
};

async function newDevice(b,GH,{phone}){
  const c=await b.newContext({...(phone?devices['Pixel 7']:{viewport:{width:1280,height:860}}),serviceWorkers:'block',acceptDownloads:true});
  await c.route('**/*',async route=>{const u=new URL(route.request().url());
    if(u.origin===ORIGIN){const f=path.join(ROOT,decodeURIComponent(u.pathname==='/'?'/index.html':u.pathname));
      if(fs.existsSync(f)&&fs.statSync(f).isFile()){const ext=path.extname(f);return route.fulfill({status:200,body:fs.readFileSync(f),contentType:{'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webmanifest':'application/manifest+json'}[ext]||'application/octet-stream'})}
      return route.fulfill({status:404,body:''})}
    if(u.host==='api.github.com')return GH.route(route);
    return route.abort()});
  await c.addInitScript(()=>{if(location.origin!=='https://bf.test')return;if(!localStorage.getItem('budget_flow_local_v1'))localStorage.setItem('budget_flow_local_v1',JSON.stringify({tourDone:1,subLimSeen:1,orgAsked:1,migSalute:1,syncSnooze:Date.now()+9e9}));
    window.__lt=[];window.__rej=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.duration>2000)window.__lt.push([Math.round(e.duration),Math.round(performance.timeOrigin+e.startTime)])}).observe({type:'longtask',buffered:true})}catch{}
    window.__ael=new Map();window.__aelOn=0;setTimeout(()=>{window.__aelOn=1},4000);{const f=EventTarget.prototype.addEventListener;EventTarget.prototype.addEventListener=function(t,fn,o){
      if(window.__aelOn&&(this===window||this===document||this===document.body||this.id)){const k=(this===window?'window':this===document?'document':this===document.body?'body':'#'+this.id)+':'+t;window.__ael.set(k,(window.__ael.get(k)||0)+1)}
      return f.call(this,t,fn,o)}}
    window.addEventListener('unhandledrejection',e=>window.__rej.push(String(e.reason&&e.reason.message||e.reason).slice(0,200)));
    window.qrcode=()=>({addData(){},make(){},createSvgTag(){return'<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'}})});
  return c;
}
const ready=p=>p.waitForFunction(()=>typeof state!=='undefined'&&(state&&document.getElementById('boot').hidden||typeof LK!=='undefined'&&LK.locked&&!document.getElementById('lockScr').hidden),null,{timeout:20000});

/* Un dispositivo che riceve azioni casuali. Più dispositivi possono condividere lo stesso GitHub finto (gemelli). */
async function device(b,GH,o,r,add,trail,times,name){
  const {seed=1,phone=true,data='gen',pin=false,sync=false,net=false}=o;
  const c=await newDevice(b,GH,{phone});const p=await c.newPage();const D={p,c,name,pin,sync,net};
  const tag=m=>name?name+': '+m:m;
  p.on('pageerror',e=>add('pageerror',tag(e.message+' @'+String(e.stack||'').split('\n')[1])));
  p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource|net::ERR_|ERR_FAILED/.test(m.text()))add('console.error',tag(m.text()))});
  p.on('dialog',d=>{const k=r();if(d.type()==='prompt')return k<.5?d.accept(randText(r)):d.dismiss();return k<.7?d.accept():d.dismiss()});
  p.on('filechooser',fc=>{if(r()<.2)return;fc.setFiles(randFile(r,p.__backup)).catch(()=>{})});
  p.on('download',d=>d.cancel().catch(()=>{}));
  p.on('popup',x=>x.close().catch(()=>{}));
  await p.goto(ORIGIN+'/index.html');await ready(p);await p.waitForTimeout(300);
  if(data==='gen'){const {gen}=require('./gen');const d=gen(seed);await p.evaluate(d=>{state=normalize(d);idxValid=false;save();render()},d)}
  if(sync){await p.evaluate(()=>show('dati'));await p.fill('#syncToken',TOK);await p.fill('#syncPass',PASS);await p.click('#btnConnect');
    await p.waitForFunction(()=>sync&&!syncSt.busy||$('pickDlg').open,null,{timeout:30000}).catch(()=>{});
    if(await p.evaluate(()=>$('pickDlg').open))await p.click('#pickBtns button.primary');   // «Unisci»
    await p.waitForFunction(()=>sync&&!syncSt.busy,null,{timeout:30000}).catch(()=>add('sync',tag('collegamento non riuscito')))}
  if(pin){await p.evaluate(async P=>{const salt=b64e(crypto.getRandomValues(new Uint8Array(16)));local.lock={hash:await pinHash(P,salt),salt,len:4,fails:0,until:0,timeout:1};saveLocal()},PIN)}
  p.__backup=await p.evaluate(()=>JSON.stringify(shared(state))).catch(()=>null);
  const ev=D.ev=async(fn,arg,ms=8000)=>{let t;const res=await Promise.race([p.evaluate(fn,arg),new Promise(res=>t=setTimeout(()=>res('__HANG__'),ms))]).finally(()=>clearTimeout(t));if(res==='__HANG__')add('blocco',tag('la pagina non risponde da '+ms/1000+' s'));return res};
  D.step=async()=>{
    let k=r();const x=r();let act='';times.push(Date.now());
    if(k>=.83&&k<.92&&!(k<.88?pin:k<.90?sync:net))k=(k-.83)*5;   // azioni che non valgono qui (niente PIN, niente sincronizzazione): diventano tocchi
    try{
      if(k<.50){const t=await ev(PICK,x);if(!t){act='nessun elemento';}else{act=`clic ${t.tag}${t.id?'#'+t.id:''} «${t.txt}»`;
          if(t.tag==='INPUT'&&/^(text|search|number|tel|email|password|date|month|time|)$/.test(t.type)||t.tag==='TEXTAREA'){const s=randText(r);act=`scrivi ${t.tag}#${t.id} «${s.slice(0,20)}»`;
            await p.locator('[data-fz]').fill(s,{timeout:700}).catch(()=>p.evaluate(s=>{const e=document.querySelector('[data-fz]');if(!e)return;try{e.value=s}catch{}e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))},s));
            if(r()<.4)await p.keyboard.press('Enter').catch(()=>{})}
          else if(t.tag==='SELECT'){const n=await p.locator('[data-fz]').evaluate(e=>e.options.length).catch(()=>0);const j=Math.floor(r()*n);act+=' opzione '+j;
            await p.locator('[data-fz]').selectOption({index:j},{timeout:700}).catch(()=>{})}
          else await p.locator('[data-fz]').click({timeout:700}).catch(()=>{act+=' (coperto)'})}}
      else if(k<.58){act='Esc';await p.keyboard.press('Escape')}
      else if(k<.62){act='Indietro';await p.goBack({timeout:3000}).catch(()=>{});if(!p.url().startsWith(ORIGIN)){act+=' (uscita: rientro)';await p.goForward({timeout:3000}).catch(()=>{});if(!p.url().startsWith(ORIGIN))await p.goto(ORIGIN+'/index.html');await ready(p).catch(()=>add('blocco',tag('avvio non finito al rientro')))}}
      else if(k<.64){act='Avanti';await p.goForward({timeout:3000}).catch(()=>{})}
      else if(k<.655){act='ricarica';await p.reload();await ready(p).catch(()=>add('blocco',tag('avvio non finito dopo la ricarica')))}
      else if(k<.67){act='ruota';const vp=p.viewportSize();await p.setViewportSize({width:vp.height,height:vp.width})}
      else if(k<.72){act='scorri';await p.mouse.wheel(0,(x-.4)*2000)}
      else if(k<.76){act='Tab';await p.keyboard.press(x<.8?'Tab':'Shift+Tab');if(r()<.5){act+='+Invio';await p.keyboard.press(r()<.5?'Enter':'Space')}}
      else if(k<.80){const tab=['dash','mov','graf','budget','dati','cal','anno','dom'][Math.floor(x*8)];act='scheda '+tab;await ev(t=>{location.hash='#/'+t},tab)}
      else if(k<.83){const d=Math.floor(x*7)-3;act='mese '+d;await ev(d=>{if(typeof goMonth==='function'&&!BF_LOCKED)goMonth(d)},d)}
      else if(k<.86&&pin){act='PIN giusto';await ev(P=>{if(!LK.locked)return;for(const d of P)document.querySelector(`#lockPad button[data-k="${d}"]`)?.click()},PIN)}
      else if(k<.88&&pin){act='blocca';await ev(()=>{if(!BF_LOCKED&&local.lock)$('lockNow')?.click()})}
      else if(k<.90&&sync){act='sincronizza';await ev(()=>{if(sync&&!BF_LOCKED)syncNow(true)})}
      else if(k<.92&&net){GH.fail=Math.floor(x*4);act='rete '+['ok','500','assente','JSON rotto'][GH.fail]}
      else if(k<.94){act='nascondi/mostra';await ev(h=>{Object.defineProperty(document,'visibilityState',{value:h?'hidden':'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'));if(!h)window.dispatchEvent(new Event('focus'))},x<.5)}
      else if(k<.96){act='tocco a caso';const vp=p.viewportSize();await p.mouse.click(Math.floor(x*vp.width),Math.floor(r()*vp.height))}
      else{act='attesa';await p.waitForTimeout(Math.floor(x*400))}
    }catch(err){if(!/Target closed|has been closed|Execution context was destroyed|navigation/i.test(err.message))add('azione',tag(act+': '+err.message.split('\n')[0]))}
    trail.push(tag(act));
  };
  D.check=async()=>{
    await p.waitForTimeout(60);
    const res=await ev(INV,undefined,15000).catch(e=>['(controllo non eseguito: '+e.message.split('\n')[0]+')']);
    if(Array.isArray(res))for(const m of res)if(!/controllo non eseguito.*(destroyed|navigation)/.test(m))add('invariante',tag(m));
    const extra=await p.evaluate(()=>{const e=JSON.parse(localStorage.getItem(ERR_KEY)||'[]');localStorage.removeItem(ERR_KEY);const lt=window.__lt.splice(0),rj=window.__rej.splice(0);return{e,lt,rj}}).catch(()=>null);
    if(extra){for(const e of extra.e)if(!/Failed to fetch dynamically imported module: https:\/\/cdn\.|^Il file è vuoto$/.test(e.m))add('registro errori',tag(e.w+': '+e.m+' '+e.s));
      for(const[d,at]of extra.lt){let j=times.length-1;while(j>0&&times[j]>at)j--;add('lungo',tag(`compito lungo ${d} ms durante «${trail[j]}» (passo ${j})`))}
      for(const m of extra.rj)add('unhandledrejection',tag(m))}
  };
  D.finish=async steps=>{
    const ael=await p.evaluate(()=>[...window.__ael].filter(([k,n])=>n>=15).map(([k,n])=>k+'×'+n)).catch(()=>[]);
    for(const k of ael)add('ascoltatori',tag(k+' in '+steps+' passi'));
    if(!p.url().startsWith(ORIGIN)){await p.goto(ORIGIN+'/index.html');await ready(p).catch(()=>{})}
    if(pin)await ev(P=>{if(LK.locked)for(const d of P)document.querySelector(`#lockPad button[data-k="${d}"]`)?.click()},PIN);
    await p.waitForTimeout(300);
    for(let j=0;j<6;j++)await p.keyboard.press('Escape');
    const left=await ev(()=>[...document.querySelectorAll('dialog[open]')].map(d=>d.id)).catch(()=>null);
    if(left&&left.length)add('finestra',tag('resta aperta dopo 6 Esc: '+left.join(',')));
    const alive=await ev(()=>{if(LK.locked)return true;show('dash');return document.body.dataset.tab==='dash'});
    if(alive!==true)add('blocco',tag('Home non raggiungibile alla fine'));
  };
  return D;
}
/* Esegue una sessione (twin: due dispositivi, telefono e PC, sincronizzati sullo stesso GitHub finto; alla fine devono avere
   gli stessi dati). Ritorna {problems:[{step,kind,msg,trail}], trail} */
async function runFuzz(b,o){
  const {seed=1,steps=300,twin=false,log=false}=o;
  const r=rng(seed),GH=makeGH(),problems=[],trail=[],times=[];
  const add=(kind,msg)=>{msg=String(msg).slice(0,400);if(!problems.some(x=>x.kind===kind&&x.msg===msg))problems.push({step:trail.length,kind,msg,trail:trail.slice(-12)});if(log)console.log('  !',kind,msg)};
  const devs=[await device(b,GH,twin?{...o,sync:true}:o,r,add,trail,times,twin?'A':'')];
  if(twin)devs.push(await device(b,GH,{...o,sync:true,phone:!o.phone,data:'vuoto',pin:false},r,add,trail,times,'B'));
  for(let i=0;i<steps;i++){
    const D=devs.length>1&&r()<.4?devs[1]:devs[0];
    await D.step();
    if(log&&i%50===0)console.log('  passo',i,trail.at(-1));
    if(i%8===7||i===steps-1)for(const d of devs)await d.check();
  }
  for(const d of devs)await d.finish(steps);
  if(twin){   // rete a posto, tre giri di sincronizzazione: stessi dati sui due dispositivi
    GH.fail=0;
    const snap=[];
    for(const d of [devs[0],devs[1],devs[0],devs[1]]){await d.ev(()=>{if(sync)return syncNow()},undefined,30000);await d.p.waitForFunction(()=>!sync||!syncSt.busy,null,{timeout:30000}).catch(()=>add('sync',d.name+': sincronizzazione ferma'))}
    for(const d of devs)snap.push(await d.ev(()=>sync?{st:stable({...shared(state),prefs:{},stamps:{}}),err:syncSt.error,n:state.expenses.length}:null));
    if(snap[0]&&snap[1]){if(snap[0].st!==snap[1].st){const a=snap[0].st,bb=snap[1].st;let q=0;while(a[q]===bb[q])q++;add('sync',`dati diversi dopo la sincronizzazione (spese ${snap[0].n} / ${snap[1].n}): …${a.slice(Math.max(0,q-80),q+60)} ⇔ …${bb.slice(Math.max(0,q-80),q+60)}`)}
      for(const[x,s]of snap.entries())if(s.err)add('sync',devs[x].name+': errore '+s.err)}
  }
  for(const d of devs)await d.c.close();
  return{problems,trail};
}
module.exports={runFuzz,INV,rng};
