// S1 · dati sul telefono, blocco con PIN e backup (solo dati INVENTATI).
// Backup protetto da password (cifra, ripristino, password sbagliata, annulla, backup vecchi in chiaro, file manomesso);
// blocco non aggirabile (avvio, ?do=add, ?view=oggi, indirizzi, tasti, Indietro, altra scheda, tentativi tra schede, inattività,
// uscita dall'app) e nessun importo/nota nella pagina quando è bloccata. Uso: node t_s1_dati.js  (APP=... per un'altra copia)
const {chromium,devices}=require('playwright');const path=require('path'),fs=require('fs'),os=require('os');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
const SECRET='Nota-inventata-S1-zebra',AMT='4.321,55';
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
const ready=p=>p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden,null,{timeout:20000});
const lockReady=p=>p.waitForFunction(()=>typeof LK!=='undefined'&&LK.locked&&!document.getElementById('lockScr').hidden,null,{timeout:20000});
// cosa c'è nella pagina fuori dalla schermata del PIN
const leak=p=>p.evaluate(([SECRET])=>{let h='',vals=[];
  let tx='';for(const el of document.body.children){if(el.id==='lockScr'||el.tagName==='SCRIPT'||el.tagName==='STYLE')continue;h+=el.outerHTML;tx+=' '+el.textContent;
    for(const i of el.querySelectorAll?.('input,textarea')||[])if(i.value&&!/^(checkbox|radio|hidden|button|submit|color|file|range)$/.test(i.type))vals.push(i.id+'='+i.value)}
  const eur=[...(tx.match(/\d,\d\d|\d[\s\u00a0\u202f]*€/g)||[]),...(h.match(/data-(?:tot|v)="[^"]*\d[^"]*"/g)||[]),...(h.match(/\d[\d.]*(?:,\d\d)?[\s\u00a0\u202f]*€|€[\s\u00a0\u202f]*\d[\d.]*(?:,\d\d)?/g)||[])];
  return{eur:eur.length,sample:eur.slice(0,3),secret:h.includes(SECRET),vals,dlg:[...document.querySelectorAll('dialog[open]')].map(d=>d.id),add:typeof addIsOpen==='function'&&addIsOpen(),title:document.title}},[SECRET]);
const typePin=async(p,pin)=>{for(const d of pin){await p.locator(`#lockPad button[data-k="${d}"]`).click()}};
(async()=>{
const b=await chromium.launch();const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'s1-'));
const c=await b.newContext({...devices['Pixel 7'],acceptDownloads:true});
const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('file://'+APP);await ready(p);
await p.evaluate(([SECRET])=>{local.tourDone=1;writeJSON(LOCAL_KEY,local);if($('tourDlg').open)$('tourDlg').close();
  state.expenses.push({id:'s1x',date:todayStr(),amount:4321.55,category:state.cats[0],note:SECRET,u:now()});idxValid=false;save();render()},[SECRET]);
await p.waitForTimeout(300);

// ===== 1. Backup protetto =====
await p.click('#btnJson2',{force:true}).catch(async()=>{await p.evaluate(()=>{show('dati');$('btnJson2').click()})});
await p.waitForTimeout(200);
ok('backup: si apre la finestra «Proteggi con una password» (proposta di default)',await p.evaluate(()=>$('bkDlg').open&&document.activeElement===$('bkPass1')&&$('bkGo').classList.contains('primary')));
await p.fill('#bkPass1','corta');await p.fill('#bkPass2','corta');await p.click('#bkGo');
ok('backup: password troppo corta → messaggio, nessun file',await p.evaluate(()=>new RegExp('almeno '+BK_MIN).test($('bkMsg').textContent)&&$('bkDlg').open)   /* giudice 73: minimo letto dall'app (ora 12) */);
await p.fill('#bkPass1','Password-di-prova-1');await p.fill('#bkPass2','Password-di-prova-2');await p.click('#bkGo');
ok('backup: password diverse → messaggio',await p.evaluate(()=>/non coincidono/.test($('bkMsg').textContent)&&$('bkDlg').open));
await p.fill('#bkPass2','Password-di-prova-1');
let t0=Date.now();
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#bkGo')]);
const encPath=path.join(tmp,dl.suggestedFilename());await dl.saveAs(encPath);const encMs=Date.now()-t0;
const encTxt=fs.readFileSync(encPath,'utf8'),enc=JSON.parse(encTxt);
ok('backup protetto: nome «_protetto», formato AES-GCM + PBKDF2 ≥ 310.000',/_protetto\.json$/.test(dl.suggestedFilename())&&enc.format==='budget-flow-backup-protetto'&&enc.enc.name==='AES-GCM'&&enc.kdf.iter>=310000&&enc.kdf.salt&&enc.enc.iv,dl.suggestedFilename()+' iter '+enc.kdf.iter+' · '+encMs+' ms');
ok('backup protetto: nel file nessuna nota, importo o categoria in chiaro',!encTxt.includes(SECRET)&&!encTxt.includes('4321.55')&&!/"expenses"/.test(encTxt)&&!encTxt.includes('Supermercato'));
ok('backup: la finestra si chiude e le password vengono cancellate dai campi',await p.evaluate(()=>!$('bkDlg').open&&!$('bkPass1').value&&!$('bkPass2').value));
// verifica indipendente (Node, Web Crypto): il file si decifra con la password e contiene la spesa
{const {webcrypto:wc}=require('crypto'),zlib=require('zlib');const B=s=>Buffer.from(s,'base64');
  const head=JSON.stringify({format:enc.format,v:enc.v,kdf:{name:enc.kdf.name,hash:enc.kdf.hash,iter:enc.kdf.iter,salt:enc.kdf.salt},enc:{name:enc.enc.name,iv:enc.enc.iv},zip:enc.zip||''});
  const k0=await wc.subtle.importKey('raw',new TextEncoder().encode('Password-di-prova-1'),'PBKDF2',false,['deriveKey']);
  const k=await wc.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:B(enc.kdf.salt),iterations:enc.kdf.iter},k0,{name:'AES-GCM',length:256},false,['decrypt']);
  let pt=Buffer.from(await wc.subtle.decrypt({name:'AES-GCM',iv:B(enc.enc.iv),additionalData:new TextEncoder().encode(head)},k,B(enc.data)));
  if(enc.zip==='gzip')pt=zlib.gunzipSync(pt);const j=JSON.parse(pt.toString('utf8'));
  ok('backup protetto: decifrato fuori dall\'app (Node) = dati completi',j.expenses.some(e=>e.note===SECRET&&e.amount===4321.55)&&j.schema>=1);
  let bad=false;try{const k2=await wc.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:B(enc.kdf.salt),iterations:enc.kdf.iter},await wc.subtle.importKey('raw',new TextEncoder().encode('sbagliata!!'),'PBKDF2',false,['deriveKey']),{name:'AES-GCM',length:256},false,['decrypt']);
    await wc.subtle.decrypt({name:'AES-GCM',iv:B(enc.enc.iv),additionalData:new TextEncoder().encode(head)},k2,B(enc.data))}catch{bad=true}
  ok('backup protetto: con un\'altra password non si decifra',bad);}
// backup in chiaro («Scarica senza password»), come i backup di prima
await p.evaluate(()=>$('btnJson2').click());await p.waitForTimeout(150);
const [dl2]=await Promise.all([p.waitForEvent('download'),p.click('#bkPlain')]);const plainPath=path.join(tmp,'plain_'+dl2.suggestedFilename());await dl2.saveAs(plainPath);
ok('backup senza password: file in chiaro come prima',JSON.parse(fs.readFileSync(plainPath,'utf8')).expenses.some(e=>e.note===SECRET)&&!/_protetto/.test(dl2.suggestedFilename()));
ok('Excel: l\'interfaccia dice che non è protetto',await p.evaluate(()=>/non è protetto/.test($('xlsNote').textContent)&&/non sono protetti/.test($('bkNote').textContent)));
// ripristino: password sbagliata, annulla, giusta
const del=async()=>p.evaluate(()=>{state.expenses=state.expenses.filter(e=>e.id!=='s1x');idxValid=false;save();render();return state.expenses.length});
const n0=await del();
await p.setInputFiles('#importFile',encPath);await p.waitForFunction(()=>$('bkInDlg').open);
ok('ripristino: un backup protetto chiede la password',true);
await p.fill('#bkInPass','password-sbagliata');await p.click('#bkInGo');await p.waitForFunction(()=>/sbagliata/.test($('bkInMsg').textContent),null,{timeout:15000});
ok('ripristino: password sbagliata → messaggio, finestra aperta, dati invariati',await p.evaluate(n=>$('bkInDlg').open&&state.expenses.length===n&&!state.expenses.some(e=>e.id==='s1x'),n0));
await p.click('#bkInCancel');await p.waitForTimeout(200);
ok('ripristino: Annulla → nessun cambio e avviso',await p.evaluate(n=>!$('bkInDlg').open&&state.expenses.length===n&&/annullata/.test($('toast').textContent),n0));
await p.setInputFiles('#importFile',encPath);await p.waitForFunction(()=>$('bkInDlg').open);
await p.fill('#bkInPass','Password-di-prova-1');await p.click('#bkInGo');
await p.waitForFunction(()=>state.expenses.some(e=>e.id==='s1x'),null,{timeout:20000});
ok('ripristino: password giusta → spesa tornata, campo password svuotato',await p.evaluate(([S])=>state.expenses.some(e=>e.note===S&&e.amount===4321.55)&&!$('bkInPass').value&&!$('bkInDlg').open,[SECRET]));
await del();
await p.setInputFiles('#importFile',plainPath);await p.waitForFunction(()=>state.expenses.some(e=>e.id==='s1x'),null,{timeout:20000});
ok('ripristino: backup vecchio in chiaro → si importa come prima, senza password',await p.evaluate(()=>!$('bkInDlg').open));
// file manomesso (intestazione cambiata) → non si apre, dati invariati
{const t=JSON.parse(encTxt);t.kdf.iter=310001;const f=path.join(tmp,'manomesso.json');fs.writeFileSync(f,JSON.stringify(t));
  const n1=await p.evaluate(()=>state.expenses.length);
  await p.setInputFiles('#importFile',f);await p.waitForFunction(()=>$('bkInDlg').open);await p.fill('#bkInPass','Password-di-prova-1');await p.click('#bkInGo');
  await p.waitForFunction(()=>/sbagliata/.test($('bkInMsg').textContent),null,{timeout:15000});await p.click('#bkInCancel');
  ok('ripristino: file con intestazione modificata non si apre, dati invariati',await p.evaluate(n=>state.expenses.length===n,n1));
  const t2=JSON.parse(encTxt);t2.v=2;fs.writeFileSync(f,JSON.stringify(t2));const al=[];const h=d=>al.push(d.message());p.on('dialog',h);
  await p.setInputFiles('#importFile',f);await p.waitForTimeout(800);p.off('dialog',h);
  ok('ripristino: backup protetto di una versione futura → «aggiorna l\'app»',al.some(m=>/più recente/.test(m)),al.join('|').slice(0,120));}

// ===== 2. Blocco: nessun dato nella pagina, nessun aggiramento =====
await p.evaluate(async()=>{const salt=b64e(crypto.getRandomValues(new Uint8Array(16)));local.lock={hash:await pinHash('2468',salt),salt,len:4,fails:0,until:0,timeout:1};saveLocal();renderSecurity()});
for(const q of ['','?do=add','?view=oggi','#/mov']){
  await p.goto('file://'+APP+q);await lockReady(p);await p.waitForTimeout(1300);
  const L=await leak(p);
  ok(`avvio bloccato «${q||'/'}»: nessun importo, nota, campo o finestra nella pagina`,L.eur===0&&!L.secret&&!L.vals.length&&!L.dlg.length&&!L.add,JSON.stringify(L).slice(0,200));
}
// a pagina bloccata: indirizzi, tasti, Indietro, disegni, finestre e avvisi del codice
await p.goto('file://'+APP);await lockReady(p);await p.waitForTimeout(500);
await p.evaluate(()=>{location.hash='#/graf'});await p.waitForTimeout(200);
for(const k of['n','/','Escape','Tab','a','?','ArrowLeft'])await p.keyboard.press(k);
await p.goBack().catch(()=>{});await p.waitForTimeout(300);
await p.evaluate(()=>{try{show('mov')}catch{}try{render()}catch{}toast('Prova 1.234,56 €');$('sumDlg').showModal()});await p.waitForTimeout(200);
{const L=await leak(p);ok('bloccata: indirizzi, tasti, Indietro, render(), avvisi e finestre non mostrano dati',L.eur===0&&!L.secret&&!L.dlg.length&&await p.evaluate(()=>LK.locked&&!$('lockScr').hidden),JSON.stringify(L).slice(0,200))}
await typePin(p,'1357');await p.waitForTimeout(400);
ok('PIN sbagliato: resta bloccata',await p.evaluate(()=>LK.locked&&/sbagliato/i.test($('lockMsg').textContent)));
await typePin(p,'2468');await ready(p);await p.waitForTimeout(500);
ok('PIN giusto: l\'app si apre (la finestra chiesta durante il blocco si apre solo ora)',await p.evaluate(()=>!LK.locked&&$('lockScr').hidden&&$('sumDlg').open));
await p.evaluate(()=>{$('sumDlg').close();show('mov')});await p.waitForTimeout(300);
const before=await p.evaluate(([S])=>({sec:document.querySelector('main').innerHTML.includes(S),txt:document.querySelector('main').innerText.length,lab:$('pageTitle').textContent,sal:$('salary')?.value}),[SECRET]);
ok('sbloccata: la spesa inventata è visibile in Movimenti',before.sec,JSON.stringify(before));
// blocco a app aperta («Blocca adesso») → pagina svuotata; sblocco → tutto come prima
let tl=Date.now();await p.evaluate(()=>$('lockNow').click());const lockMs=Date.now()-tl;
{const L=await leak(p);ok('«Blocca adesso»: nessun importo, nota o valore nei campi (prima restavano dietro la schermata)',L.eur===0&&!L.secret&&!L.vals.length,JSON.stringify(L).slice(0,200)+' · '+lockMs+' ms')}
await typePin(p,'2468');await p.waitForTimeout(500);
{const a=await p.evaluate(([S])=>({sec:document.querySelector('main').innerHTML.includes(S),txt:document.querySelector('main').innerText.length,lab:$('pageTitle').textContent,sal:$('salary')?.value}),[SECRET]);
  ok('sblocco: testi, campi ed etichette tornano uguali',a.sec&&a.lab===before.lab&&a.sal===before.sal&&Math.abs(a.txt-before.txt)<=Math.max(40,before.txt*.05),JSON.stringify([before,a]))}
// uscita dall'app con «Subito»
await p.evaluate(()=>{local.lock.timeout=0;saveLocal();Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
{const L=await leak(p);ok('uscita dall\'app (Subito): bloccata e pagina svuotata subito',L.eur===0&&!L.secret&&await p.evaluate(()=>LK.locked),JSON.stringify(L).slice(0,120))}
await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'visible',configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
await typePin(p,'2468');await p.waitForTimeout(300);
// inattività
await p.evaluate(()=>{local.lock.timeout=1;saveLocal();LK.lastAct=Date.now()-6*60e3});await p.waitForFunction(()=>LK.locked,null,{timeout:20000}).catch(()=>{});
ok('app aperta e non toccata per più di 5 minuti → si blocca da sola',await p.evaluate(()=>LK.locked));
await typePin(p,'2468');await p.waitForTimeout(300);
// altra scheda: «Blocca adesso» blocca anche l'altra; i tentativi sbagliati contano in tutte le schede
const p2=await c.newPage();p2.on('dialog',d=>d.accept());await p2.goto('file://'+APP);await lockReady(p2);await typePin(p2,'2468');await ready(p2);
await p.evaluate(()=>$('lockNow').click());await p2.waitForFunction(()=>LK.locked,null,{timeout:5000}).catch(()=>{});
ok('altra scheda aperta: «Blocca adesso» blocca anche quella',await p2.evaluate(()=>LK.locked));
for(let i=0;i<5;i++){await typePin(p,'1111');await p.waitForTimeout(350)}
ok('5 PIN sbagliati → attesa',await p.evaluate(()=>local.lock.until>Date.now()&&/Troppi tentativi/.test($('lockMsg').textContent)));
await p2.evaluate(()=>{const st=JSON.parse(localStorage.getItem(LOCAL_KEY));local=st;});   // come se l'evento «storage» non fosse arrivato: copia vecchia
await p2.evaluate(()=>{local.lock.fails=0;local.lock.until=0});
await typePin(p2,'2468');await p2.waitForTimeout(400);
ok('altra scheda con il conteggio vecchio: durante l\'attesa nemmeno il PIN giusto apre',await p2.evaluate(()=>LK.locked&&/Troppi tentativi/.test($('lockMsg').textContent)));
await p2.reload();await lockReady(p2);await typePin(p2,'2468');await p2.waitForTimeout(400);
ok('ricaricando la pagina l\'attesa resta',await p2.evaluate(()=>LK.locked&&/Troppi tentativi/.test($('lockMsg').textContent)));
await p2.close();
// velocità con l'archivio grande (11.000 spese inventate): blocco e sblocco
{const {gen}=require('./gen');const d=gen();
  await p.evaluate(()=>{local.lock.fails=0;local.lock.until=0;saveLocal()});await p.reload();await lockReady(p);await typePin(p,'2468');await ready(p);
  await p.evaluate(d=>{state=normalize(d);idxValid=false;show('mov');render()},d);await p.waitForTimeout(300);
  const ms=await p.evaluate(()=>{const a=performance.now();openLock('unlock');const b=performance.now();lksOff();closeLock();const c=performance.now();return[Math.round(b-a),Math.round(c-b)]});
  ok('11.000 spese: blocco e sblocco veloci (< 400 ms)',ms[0]<400&&ms[1]<400,'blocco '+ms[0]+' ms, sblocco '+ms[1]+' ms');}
ok('nessun errore JavaScript',!errs.length,errs.join(' | ').slice(0,300));
await b.close();fs.rmSync(tmp,{recursive:true,force:true});
console.log(fail?`\nFALLITI: ${fail}`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
