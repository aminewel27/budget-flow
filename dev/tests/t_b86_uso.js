// 2026.12.86 · uso quotidiano (esperto B): «Salva» in vista, riga dei budget, testo grande, gruppo scelto visibile, ricerca vuota, fuoco. Solo dati INVENTATI
// Uso: node dev/tests/t_b86_uso.js   (APP=percorso/index.html per un'altra copia)
const path=require('path');
const {chromium}=require('playwright');
const APP=process.env.APP||path.resolve(__dirname,'../../index.html');
const DATA=JSON.stringify(require('../guide/demo').demo());
let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(c?'':'  → '+JSON.stringify(x).slice(0,400)));if(!c)fail++};
const errs=[];
async function open(b,w,h,touch,scale){
  const c=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch,locale:'it-IT',timezoneId:'Europe/Rome'}),p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T10:00:00+01:00'));p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+APP);await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.evaluate(()=>{local.tourDone=1;writeJSON(LOCAL_KEY,local)});await p.waitForTimeout(950);
  await p.evaluate(([d,s])=>{if($('tourDlg').open)$('tourDlg').close();local.subLimSeen=1;local.orgAsked=1;local.migSalute=1;writeJSON(LOCAL_KEY,local);
    state=normalize(JSON.parse(d));state.meta.lastBackupAt=new Date().toISOString();idxValid=false;save();if(s)setOpt('scale','local',s);show('dash')},[DATA,scale||'']);
  await p.waitForTimeout(300);return p}
const W=(p,t=250)=>p.waitForTimeout(t);
const vis=(p,sel)=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return'manca';const r=e.getBoundingClientRect(),q=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.bottom<=innerHeight+1&&r.top>=0&&!!q&&e.contains(q)||[r.top,r.bottom,innerHeight]},sel);
(async()=>{
  const b=await chromium.launch();
  for(const [w,h,scale] of [[360,740],[412,839],[360,740,'1.22']]){const T=`${w} px${scale?' testo molto grande':''}: `,p=await open(b,w,h,true,scale);
    // 1) finestre lunghe: Salva si vede senza scorrere, e l'ultimo campo non resta coperto dai pulsanti
    const DL=[['modifica spesa',()=>openEdit(state.expenses.find(e=>!e.rec).id),'#btnSave'],['elimina spesa',()=>openEdit(state.expenses.find(e=>!e.rec).id),'#btnDelete'],['documento',()=>openDoc(),'#docDlg .primary'],['mutuo',()=>openLoan(state.loans[0]),'#loanDlg .sheetBtns .primary'],
      ['gruppo',()=>openGroupDialog(state.groups[1]),'#grpDlg .sheetBtns .primary'],['spesa annuale',()=>{openAnnual()},'#pickDlg .sheetBtns .primary']];
    for(const [n,f,sel] of DL){await p.evaluate(f);await W(p,350);const v=await vis(p,sel);ok(T+n+': pulsante in vista senza scorrere',v===true,v);await p.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await W(p,120)}
    await p.evaluate(()=>openEdit(state.expenses.find(e=>!e.rec).id));await W(p,300);
    const all=await p.evaluate(()=>{document.querySelector('#modal .sheet').scrollTop=9999;const d=$('btnDup').getBoundingClientRect(),m=$('btnSave').getBoundingClientRect();return{su:d.bottom<=m.top+1,n:['btnRec','btnAnn','btnDup','btnDelete','btnCancel','btnSave'].filter(i=>$(i).offsetParent).length}});
    ok(T+'modifica spesa: ci sono ancora tutti e sei i pulsanti, nessuno coperto',all.su&&all.n===6,all);await p.evaluate(()=>$('modal').close());
    // 2) Piani: campo del budget e nome della categoria leggibili
    const bud=await p.evaluate(()=>{show('budget');const r=document.querySelector('[data-budget="Animali"]').closest('.budRow'),q=s=>r.querySelector(s).getBoundingClientRect().width;return{campo:q('input'),nome:q('.nm'),riga:r.getBoundingClientRect().width}});
    ok(T+'Piani: campo del budget di una categoria largo almeno 75 px, nome su tutta la riga',bud.campo>=75&&bud.nome>bud.riga*.6,bud);
    // 3) niente testi tagliati o riquadri fuori
    const t=await p.evaluate(()=>{const o={};show('mov');const a=$('msAvgL');o.media=a.scrollWidth<=a.clientWidth;show('cal');const c=$('calDayStats').closest('.card').getBoundingClientRect();
      o.giorno=[...$('calDayStats').children].every(x=>x.getBoundingClientRect().right<=c.right-8);
      const rg=document.createRange();rg.selectNodeContents(document.querySelector('.calHead .mpTxt'));o.mese=Math.max(...[...rg.getClientRects()].map(r=>r.right))<=document.querySelector('.calHead [data-mn="1"]').getBoundingClientRect().left;
      show('dash');const s=document.querySelector('.nsWeek');if(s){const q=s.closest('.card').getBoundingClientRect();o.sfida=[...s.querySelectorAll('i')].every(x=>x.getBoundingClientRect().right<=q.right-4)}
      show('dom');const d=$('dqDay');o.dq=d.getClientRects().length===1;return o});
    ok(T+'Media/giorno intera, caselle del giorno e cerchietti dentro il riquadro, mese non coperto, «giorno 20 di 31» su una riga',Object.values(t).every(Boolean),t);
    // 4) pannello +: gruppo scelto visibile
    const pk=await p.evaluate(async()=>{show('dash');openAdd(todayStr(),true);await new Promise(r=>setTimeout(r,500));const y=scrollY,f=id=>{const c=$(id).getBoundingClientRect(),x=$(id).querySelector('[aria-pressed="true"]')?.getBoundingClientRect();return !!x&&x.left>=c.left-2&&x.right<=c.right+2};const r=[f('catPick'),f('subPick'),y===scrollY,$('aCat').value];closeAdd(true);return r});
    ok(T+'pannello +: gruppo e sottocategoria già scelti si vedono',pk[0]&&pk[1]&&pk[2],pk);
    // 5) numero di oggi leggibile sul tondo
    const col=await p.evaluate(()=>{show('cal');const n=document.querySelector('.bigCal .d.today .n'),x=document.createElement('i');x.style.color='var(--accent-ink)';document.body.append(x);const r=[getComputedStyle(n).color,getComputedStyle(x).color,!!n.closest('.d').getAttribute('style')];x.remove();return r});
    ok(T+'calendario: il numero di oggi ha il colore del tondo anche con spese',col[2]&&col[0]===col[1],col);
    if(w===412){
      // 6) ricerca senza risultati: dice cosa fare e si esce con un tocco
      await p.evaluate(()=>{show('mov');$('search').value='zzz';renderMoves()});
      ok('ricerca vuota: ripete la parola e consiglia cosa fare',/Nessun movimento trovato per «zzz».*parola più corta/.test(await p.textContent('#moves')));
      await p.locator('#moves [data-mov-clr]').tap({timeout:2000}).catch(()=>{});await W(p);
      ok('ricerca vuota: «Cancella la ricerca» torna alla lista del mese',await p.evaluate(()=>$('search').value===''&&document.querySelectorAll('#moves .item').length>20));
      await p.evaluate(()=>{$('search').value='<b>x';renderMoves()});ok('ricerca vuota: il testo cercato non diventa HTML',await p.evaluate(()=>!document.querySelector('#moves .empty b')));
      const inv=await p.evaluate(()=>{$('search').value='';show('budget');const i=document.querySelector('[data-g-budget]');i.value='abc';i.dispatchEvent(new Event('change',{bubbles:true}));return $('toast').textContent});
      ok('budget sbagliato: il messaggio dice cosa scrivere',/scrivi solo la cifra/.test(inv),inv)}
    await p.context().close()}
  // 7) PC: fuoco e posizione dopo modifica ed eliminazione; stesso aspetto della finestra
  {const p=await open(b,1366,768,false);await p.evaluate(()=>show('mov'));await W(p);
    const id=await p.evaluate(()=>{const e=document.querySelectorAll('#moves .item')[30];e.focus();return e.dataset.id});const y0=await p.evaluate(()=>scrollY);
    await p.keyboard.press('Enter');await W(p);await p.fill('#eAmount','9,99');await p.keyboard.press('Enter');await W(p,350);
    const s=await p.evaluate(()=>[document.activeElement.dataset.id,scrollY]);ok('dopo «Salva» il fuoco resta sulla spesa modificata e la pagina non salta',s[0]===id&&Math.abs(s[1]-y0)<5,[id,y0,s]);
    const i0=await p.evaluate(()=>{const L=[...document.querySelectorAll('#moves .item')];if(!L.includes(document.activeElement))L[30].focus();return L.indexOf(document.activeElement)});
    await p.keyboard.press('Enter');await W(p);await p.click('#btnDelete');await W(p,350);
    const i1=await p.evaluate(()=>[...document.querySelectorAll('#moves .item')].indexOf(document.activeElement));ok('dopo «Elimina» il fuoco va sulla spesa vicina, non sulla prima',i1>0&&i1===i0,[i0,i1]);
    await p.evaluate(()=>openEdit(state.expenses.find(e=>!e.rec).id));await W(p);
    const g=await p.evaluate(()=>{const r=i=>$(i).getBoundingClientRect();return r('btnDelete').left<r('btnRec').left&&Math.abs(r('btnDelete').top-r('btnRec').top)<2&&r('btnSave').right>r('btnCancel').right});ok('PC: «Elimina» resta a sinistra e «Salva» a destra',g);
    await p.context().close()}
  // 8) tablet con le dita: pulsanti dei budget da 44 px
  {const p=await open(b,820,1180,true);const r=await p.evaluate(()=>{show('budget');return[...document.querySelectorAll('#budgetList .acts button,#budgetList .tog')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect()).filter(r=>r.width<43.5||r.height<43.5).length});ok('tablet: pulsanti dei budget da almeno 44 px',r===0,r);await p.context().close()}
  ok('nessun errore nella pagina',!errs.length,errs);
  await b.close();console.log(fail?`\nFALLITI: ${fail}`:'\nTUTTO OK');process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
