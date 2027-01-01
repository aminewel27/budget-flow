// 87 · «Guida rapida» mostra le ultime novità e poi la guida di sempre. A ogni versione la prima voce di NEWS deve essere quella nuova.
const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),R=path.resolve(__dirname,'../..');
(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,t,x='')=>{console.log((c?'✓ ':'    FAIL ')+t+(c?'':'  '+JSON.stringify(x)));if(!c)bad++};
const open=async(o,scale)=>{const c=await b.newContext({locale:'it-IT',timezoneId:'Europe/Rome',...o}),p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));await p.clock.setFixedTime(new Date('2026-12-20T10:00:00'));
  await p.goto('file://'+R+'/index.html');await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);await p.waitForTimeout(1500);return p};
const tel={viewport:{width:360,height:640},isMobile:true,hasTouch:true};let p=await open(tel);
ok(await p.evaluate(()=>$('tourDlg').open&&!/Novità/.test($('tourTitle').textContent)&&/di 4/.test($('tourStep').textContent)),'primo avvio: solo la guida di 4 schermate');
await p.click('#tourSkip');await p.waitForTimeout(300);
const v=JSON.parse(fs.readFileSync(R+'/version.json')).version,n=await p.evaluate(()=>({v:NEWS[0].v,a:APP_VERSION,n:NEWS.length,vs:NEWS.map(x=>x.v),it:NEWS.every(x=>x.i.length&&x.i.every(i=>i[0]&&i[1]&&!i[2]===!i[3]))}));
ok(n.v===v&&n.a===v,'la prima novità è la versione attuale: aggiorna NEWS in app.js',[n.v,n.a,v]);ok(n.n<=5&&n.it&&[...n.vs].sort().reverse().join()===n.vs.join(),'novità complete, dalla più recente, al massimo cinque versioni',n);
const apri=async()=>{await p.evaluate(()=>{show('dati');$('btnTour').scrollIntoView({block:'center'})});await p.click('#btnTour');await p.waitForTimeout(250)};
for(const[w,h,sc]of[[360,640,'1'],[360,640,'1.3'],[412,839,'1']]){await p.setViewportSize({width:w,height:h});await p.evaluate(s=>{local.scale=s;applyTheme()},sc);await apri();
  const r=await p.evaluate(()=>{const s=$('tourDlg').querySelector('.sheet'),q=e=>e.getBoundingClientRect(),n=q($('tourNext'));document.querySelectorAll('#tourBody details').forEach(d=>d.open=true);
    return{t:$('tourTitle').textContent,st:$('tourStep').textContent,lato:s.scrollWidth-s.clientWidth,vis:n.top>=0&&q($('tourNext')).bottom<=innerHeight+1,sov:q($('tourSkip')).right<=n.left,alt:[...document.querySelectorAll('#tourBody button,#tourBody summary')].every(e=>q(e).height>=43.5),top:s.scrollTop}});
  ok(r.t==='Novità'&&/1 di 5/.test(r.st)&&r.lato<=0&&r.vis&&r.sov&&r.alt&&r.top===0,`${w}×${h} testo ${sc}: novità in cima, pulsanti sempre visibili, niente di lato`,r);await p.keyboard.press('Escape');await p.waitForTimeout(150)}
await p.evaluate(()=>{local.scale='1';applyTheme()});await apri();
for(const[t,x]of[['Benvenuto in Budget Flow','Avanti'],['Aggiungi una spesa','Avanti'],['Quanto puoi spendere','Avanti'],['Non perdere i dati','Fine']]){await p.click('#tourNext');const r=await p.evaluate(()=>[$('tourTitle').textContent,$('tourNext').textContent]);ok(r[0]===t&&r[1]===x,'poi la guida di sempre: '+t,r)}
await p.click('#tourNext');await p.waitForTimeout(200);ok(await p.evaluate(()=>!$('tourDlg').open&&document.activeElement.id==='btnTour'),'«Fine» chiude e torna al pulsante');
const go=await p.evaluate(()=>NEWS.flatMap((x,k)=>x.i.map((i,j)=>i[2]?k+'.'+j:0)).filter(Boolean));
for(const g of go){await apri();await p.evaluate(g=>{const e=document.querySelector(`[data-news="${g}"]`);e.closest('details').open=true},g);await p.click(`[data-news="${g}"]`);await p.waitForTimeout(900);
  const r=await p.evaluate(g=>{const[k,j]=g.split('.'),s=String(NEWS[k].i[j][3]),l=NEWS[k].i[j][2],id={'Apri Aspetto':'lookCard','Apri Sincronizzazione':'syncCard','Apri Sicurezza':'secCard'}[l],tab={'Apri Piani':'budget','Apri Movimenti':'mov','Apri la Home':'dash'}[l]||'dati',e=id&&$(id).getBoundingClientRect();return{l,tab:curTab===tab,chiusa:!$('tourDlg').open,y:e?e.top>=-5&&e.top<innerHeight*.5:true,top:e&&e.top}},g);
  ok(r.tab&&r.chiusa&&r.y,'«'+r.l+'» porta al posto giusto',r)}
ok(!p.errs.length,'nessun errore',p.errs);await b.close();console.log(bad?'FALLITI: '+bad:'TUTTO OK');process.exit(bad?1:0)})();
