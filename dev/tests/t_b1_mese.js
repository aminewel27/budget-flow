// B1 (2026.12.72): selettore rapido di mese e giorno dal nome del mese (Home, Movimenti, Calendario, Analisi › Domande).
// Solo dati inventati (gen.js, ~11.000 spese). Esce con 1 se qualcosa non va.
const {chromium,devices,APP}=require('./lib');const {gen}=require('./gen');
let bad=0;const ok=(c,m)=>{console.log((c?'OK   ':'FAIL ')+m);if(!c)bad++};
async function open(b,vp,theme='dark',scale='1'){
  const c=await b.newContext({...devices['Pixel 7'],viewport:vp});const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(900);
  await p.evaluate(([d,theme,scale])=>{local.theme=theme;local.scale=scale;local.subLimSeen=1;local.orgAsked=1;local.migSalute=1;writeJSON(LOCAL_KEY,local);applyTheme();
    state=normalize(d);idxValid=false;save();document.querySelectorAll('dialog[open]').forEach(x=>x.close());show('dash');render();scrollTo(0,0)},[gen(),theme,scale]);
  await p.waitForTimeout(500);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(x=>x.close()));
  return p;
}
const st=p=>p.evaluate(()=>({open:$('mpDlg').open,y,m,sel,mode:MP.mode,mpy:MP.y,mpm:MP.m,act:document.activeElement?.id||document.activeElement?.dataset?.k||document.activeElement?.tagName,inDlg:$('mpDlg').contains(document.activeElement)}));
// nessun elemento visibile della finestra esce dallo schermo
const offscreen=p=>p.evaluate(()=>{const W=document.documentElement.clientWidth,H=innerHeight,out=[];
  for(const e of $('mpDlg').querySelectorAll('button,h3,.mpGrid,.mpNav,.mpTop,.sheetBtns')){if(!e.getClientRects().length||getComputedStyle(e).visibility==='hidden')continue;const r=e.getBoundingClientRect();
    if(r.left<-1||r.right>W+1||r.bottom>H+1||r.top<-1)out.push((e.id||e.dataset.k||e.className)+' '+[r.left,r.right,r.top,r.bottom].map(Math.round))}
  const s=$('mpDlg').querySelector('.sheet');if(s.scrollWidth>s.clientWidth+1)out.push('scorrimento orizzontale');return out});
(async()=>{const b=await chromium.launch();
 const p=await open(b,{width:412,height:915});
 // 1. il titolo è un pulsante con l'indicazione per i lettori di schermo
 const a=await p.evaluate(()=>{const h=$('mpHome');return{tag:h.tagName,pop:h.getAttribute('aria-haspopup'),lab:h.getAttribute('aria-label'),txt:$('monthLabel').textContent,caret:!!h.querySelector('.mpCaret')}});
 ok(a.tag==='BUTTON'&&a.pop==='dialog'&&/^Dicembre 2026: scegli/.test(a.lab)&&a.txt==='Dicembre 2026'&&a.caret,'Home: «Dicembre 2026» è un pulsante con freccina e aria-haspopup '+JSON.stringify(a));
 // 2. velocità: aprire (mesi e anni) non scorre le spese (11.000), usa gli indici
 const sp=await p.evaluate(()=>{ensureIdx();const real=state.expenses;let n=0;state.expenses=new Proxy(real,{get(t,k){if(typeof k==='string'&&/^\d+$/.test(k))n++;return t[k]}});
   const t0=performance.now();openMP($('mpHome'));const t1=performance.now();MP.mode='y';mpRender();MP.mode='d';mpRender();const t2=performance.now();$('mpDlg').close();
   const t3=performance.now();openMP($('mpHome'));const t4=performance.now();$('mpDlg').close();state.expenses=real;
   return{n,len:real.length,open:+(t1-t0).toFixed(1),views:+(t2-t1).toFixed(1),again:+(t4-t3).toFixed(1)}});
 ok(sp.n===0&&sp.len>10000&&sp.open<60&&sp.again<30,`velocità: apertura ${sp.open} ms, anni+giorni ${sp.views} ms, seconda apertura ${sp.again} ms, spese lette una per una: ${sp.n} su ${sp.len}`);
 // 3. tocco sul titolo → mesi dell'anno, mese mostrato evidenziato e con il focus
 await p.click('#mpHome');await p.waitForTimeout(250);let s=await st(p);
 const g=await p.evaluate(()=>({n:$('mpGrid').querySelectorAll('button').length,on:$('mpGrid').querySelector('.on')?.dataset.k,now:$('mpGrid').querySelector('[aria-current="date"]')?.dataset.k,
   lab:$('mpGrid').querySelector('.on')?.getAttribute('aria-label'),dec:$('mpGrid').querySelector('.on small').textContent,tot:euroInt(totalMonth(2026,12))}));
 ok(s.open&&s.mode==='m'&&g.n===12&&g.on==='12'&&g.now==='12'&&s.act==='12'&&g.dec===g.tot,'apertura: 12 mesi, dicembre evidenziato e col focus, importo leggero = totale del mese '+JSON.stringify(g));
 // 4. anno lontano: 2023 dall'elenco degli anni, poi marzo → la Home mostra marzo 2023 con i numeri giusti
 await p.click('#mpYearBtn');await p.waitForTimeout(150);s=await st(p);
 const yrs=await p.evaluate(()=>[...$('mpGrid').querySelectorAll('button')].map(b=>+b.dataset.k));
 ok(s.mode==='y'&&yrs.includes(2023)&&yrs.includes(2026)&&yrs.length%4===0,'elenco degli anni: '+yrs.join(','));
 await p.click('#mpGrid button[data-k="2023"]');await p.waitForTimeout(150);s=await st(p);ok(s.mode==='m'&&s.mpy===2023,'scelto il 2023: torna ai mesi del 2023');
 await p.click('#mpGrid button[data-k="3"]');await p.waitForTimeout(300);s=await st(p);
 const h=await p.evaluate(()=>{const ex=state.expenses.filter(e=>e.date.startsWith('2023-03'));return{lbl:$('monthLabel').textContent,tot:$('tot').textContent,want:euro(round2(ex.reduce((a,e)=>a+e.amount,0))),n:ex.length}});
 ok(!s.open&&s.y===2023&&s.m===3&&s.sel==='2023-03-01'&&h.lbl==='Marzo 2023'&&h.tot===h.want&&h.n>0,`2023-03: finestra chiusa, Home «${h.lbl}», spese del mese ${h.tot} (calcolate da zero ${h.want}, ${h.n} spese)`);
 ok(s.act==='mpHome','focus restituito al nome del mese ('+s.act+')');
 // 5. data precisa: vista Giorno, 15 marzo 2023
 await p.click('#mpHome');await p.click('#mpModeD');await p.waitForTimeout(150);
 const dv=await p.evaluate(()=>({t:$('mpYearTxt').textContent,n:$('mpGrid').querySelectorAll('button').length,first:getComputedStyle($('mpGrid').querySelector('button')).gridColumnStart,dots:$('mpGrid').querySelectorAll('i:not(.no)').length,days:new Set(state.expenses.filter(e=>e.date.startsWith('2023-03')).map(e=>e.date)).size,wd:!$('mpWd').hidden}));
 ok(dv.t==='Marzo 2023'&&dv.n===31&&dv.first==='3'&&dv.dots===dv.days&&dv.wd,'vista Giorno: marzo 2023, 31 giorni, il 1° è mercoledì (colonna 3), puntini = giorni con spese '+JSON.stringify(dv));
 await p.click('#mpGrid button[data-k="15"]');await p.waitForTimeout(300);s=await st(p);
 ok(!s.open&&s.sel==='2023-03-15'&&s.y===2023&&s.m===3,'data precisa: 15 marzo 2023 scelto (sel = '+s.sel+')');
 // 6. Oggi
 await p.click('#mpHome');await p.click('#mpToday');await p.waitForTimeout(300);s=await st(p);
 ok(!s.open&&s.sel==='2026-12-20'&&s.y===2026&&s.m===12,'«Oggi» riporta al 20 dicembre 2026');
 // 7. Esc chiude senza cambiare nulla; tocco fuori chiude
 await p.click('#mpHome');await p.click('#mpNext');await p.keyboard.press('Escape');await p.waitForTimeout(200);s=await st(p);
 ok(!s.open&&s.y===2026&&s.m===12&&s.act==='mpHome','Esc: chiusa, mese invariato, focus sul titolo');
 await p.click('#mpHome');await p.mouse.click(5,5);await p.waitForTimeout(200);s=await st(p);ok(!s.open&&s.m===12,'tocco fuori dalla finestra: chiusa');
 // 8. tastiera: Invio sul titolo, frecce (anche oltre l'anno), Pagina giù, Invio; focus intrappolato
 await p.focus('#mpHome');await p.keyboard.press('Enter');await p.waitForTimeout(200);s=await st(p);ok(s.open&&s.act==='12','Invio sul titolo apre la finestra col focus sul mese mostrato');
 await p.keyboard.press('ArrowRight');s=await st(p);ok(s.mpy===2027&&s.act==='1','→ su dicembre: gennaio 2027');
 await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowUp');s=await st(p);ok(s.mpy===2026&&s.act==='8','← e ↑: agosto 2026');
 await p.keyboard.press('PageUp');s=await st(p);ok(s.mpy===2025&&s.act==='8','Pagina su: agosto 2025');
 let trap=true;for(let i=0;i<14;i++){await p.keyboard.press('Tab');if(!(await st(p)).inDlg)trap=false}
 for(let i=0;i<14;i++){await p.keyboard.press('Shift+Tab');if(!(await st(p)).inDlg)trap=false}ok(trap,'Tab e Maiusc+Tab restano nella finestra');
 await p.evaluate(()=>$('mpGrid').querySelector('[tabindex="0"]').focus());await p.keyboard.press('Enter');await p.waitForTimeout(250);s=await st(p);
 ok(!s.open&&s.y===2025&&s.m===8&&s.act==='mpHome','Invio su agosto 2025: Home su agosto 2025, focus restituito');
 await p.keyboard.press('Enter');await p.click('#mpModeD');await p.evaluate(()=>$('mpGrid').querySelector('[tabindex="0"]').focus());
 s=await st(p);const d0=s.act;await p.keyboard.press('ArrowDown');s=await st(p);const d1=s.act;await p.keyboard.press('PageDown');s=await st(p);
 ok(d0==='1'&&d1==='8'&&s.mpm===9&&s.act==='8','giorni: ↓ = +7 giorni, Pagina giù = mese dopo ('+[d0,d1,s.mpm+'/'+s.act]+')');
 await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowLeft');await p.keyboard.press('ArrowLeft');
 s=await st(p);ok(s.mpm===8&&s.act==='31','← oltre il 1° settembre: 31 agosto');
 await p.keyboard.press(' ');await p.waitForTimeout(250);s=await st(p);ok(!s.open&&s.sel==='2025-08-31','Spazio sceglie il giorno (sel = '+s.sel+')');
 // 9. stesso comportamento in Movimenti (Lista e Calendario) e Analisi › Domande
 for(const [tab,id,lbl] of [['mov','mpMov','movMonth'],['cal','mpCal','calMonth'],['dom','mpDq','dqLabel']]){
   await p.evaluate(t=>{setSel('2026-12-20');show(t);scrollTo(0,0)},tab);await p.waitForTimeout(200);
   await p.click('#'+id);await p.click('#mpPrev');await p.click('#mpGrid button[data-k="6"]');await p.waitForTimeout(250);
   const r=await p.evaluate(l=>[$(l).textContent.trim(),curTab,y,m],lbl);ok(r[0].startsWith('Giugno 2025')&&r[1]===tab,`${tab}: dal titolo a giugno 2025 → «${r[0]}», scheda ${r[1]}`)}
 ok(!p.errs.length,'nessun errore ('+p.errs.join(' | ')+')');await p.context().close();
 // 10. telefono 375 px (anche testo grande), chiaro e scuro, PC: niente fuori schermo, titolo su una riga, area di tocco
 for(const [vp,sc,th,nm] of [[{width:375,height:667},'1','dark','375 scuro'],[{width:375,height:667},'1','light','375 chiaro'],[{width:375,height:667},'1.22','dark','375 testo grande'],[{width:360,height:740},'1','light','360'],[{width:1366,height:768},'1','light','PC 1366']]){
   const q=await open(b,vp,th,sc);
   const t=await q.evaluate(()=>{const h=$('monthLabel'),r=$('mpHome').getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,hit=yy=>{const e=document.elementFromPoint(cx,yy);return e&&$('mpHome').contains(e)};
     return{one:h.getBoundingClientRect().height<=parseFloat(getComputedStyle(h).fontSize)*1.6,tap:hit(cy-21)&&hit(cy+21)}});
   const out=[];for(const md of ['m','y','d']){await q.click('#mpHome');await q.evaluate(md=>{MP.mode=md;mpRender()},md);await q.waitForTimeout(350);out.push(...(await offscreen(q)).map(x=>md+':'+x));await q.keyboard.press('Escape')}
   const on=await q.evaluate(()=>{openMP($('mpHome'));const e=$('mpGrid').querySelector('.on'),c=getComputedStyle(e);const r=[c.color,c.backgroundImage.slice(0,40)];$('mpDlg').close();return r});
   ok(!out.length&&(sc!=='1'||t.one)&&(vp.width>800||t.tap),`${nm}: mesi/anni/giorni dentro lo schermo${out.length?' → '+out.join(', '):''}; titolo su una riga ${t.one}; tocco ±21 px ${t.tap}; mese scelto ${on.join(' ')}`);
   ok(!q.errs.length,nm+': nessun errore '+q.errs.join(' | '));await q.context().close()}
 // 11. app vuota e anni senza dati
 {const q=await open(b,{width:412,height:915});
  const r=await q.evaluate(()=>{state.expenses=[];state.incomes=[];state.recurring=[];idxValid=false;render();openMP($('mpHome'));const mm=[...$('mpGrid').querySelectorAll('small')].every(s=>s.textContent==='—');
    MP.mode='y';mpRender();const ys=[...$('mpGrid').querySelectorAll('button')].map(b=>+b.dataset.k);MP.mode='m';MP.y=1999;mpRender();MP.mode='d';MP.m=2;mpRender();const n=$('mpGrid').querySelectorAll('button').length;$('mpGrid').querySelector('[data-k="28"]').click();
    return{mm,ys:ys[0]+'-'+ys[ys.length-1],n,sel,lbl:$('monthLabel').textContent}});
  ok(r.mm&&r.n===28&&r.sel==='1999-02-28'&&r.lbl==='Febbraio 1999','app vuota: mesi senza importo, anni '+r.ys+', febbraio 1999 (28 giorni) scelto → «'+r.lbl+'»');
  ok(!q.errs.length,'app vuota: nessun errore '+q.errs.join(' | '));await q.context().close()}
 await b.close();console.log(bad?`${bad} PROBLEMI`:'TUTTO OK');process.exit(bad?1:0)})();
