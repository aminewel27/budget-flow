// Foto e controlli dei dialoghi e dei pannelli su telefono. Uso: node dev/probe/a1_dlg.js OUTDIR [tag]   (CONF=…, ONLY=nome,nome)
const {chromium,open,AUDIT}=require('./a1_lib'),fs=require('fs'),path=require('path');
const OUT=process.argv[2]||'/tmp/a1dlg',TAG=process.argv[3]||'';fs.mkdirSync(OUT,{recursive:true});
const CSV='data;descrizione;importo\n05/12/2026;SUPERMERCATO PROVA;-23,40\n06/12/2026;BAR CENTRALE;-2,10\n07/12/2026;STIPENDIO DITTA;1500,00\n';
// [nome, scheda, azione nella pagina (stringa o funzione async con p), radice da controllare]
const S=[
 ['add','dash',()=>openAdd(todayStr(),true),'.addPanel'],
 ['add_tastiera','dash',async p=>{await p.evaluate(()=>openAdd(todayStr()));await p.waitForTimeout(500);await p.click('.addPanel #aNote').catch(()=>{})},'.addPanel'],
 ['edit','mov',()=>openEdit(state.expenses.filter(e=>e.date<=todayStr()).sort((a,b)=>b.date.localeCompare(a.date))[0].id),'#modal'],
 ['mov_cerca','mov',async p=>{await p.fill('#search','bar');await p.waitForTimeout(600)},'#mov'],
 ['mov_filtri','mov',async p=>{const b=p.locator('#movTools button,[data-mf],.movChips button').nth(1);await b.click().catch(()=>{});await p.waitForTimeout(400)},'#mov'],
 ['mov_selezione','mov',async p=>{await p.evaluate(()=>{const b=[...document.querySelectorAll('#mov button')].find(x=>/Seleziona/.test(x.textContent));b&&b.click()});await p.waitForTimeout(300);
   const it=p.locator('#moves button.item[data-id]');for(let i=0;i<3;i++)await it.nth(i).click().catch(()=>{});await p.waitForTimeout(400)},'#selBar'],
 ['cat_nuova','budget',()=>openCatDialog('ren',state.cats[0]),'#catDlg'],
 ['cat_elimina','budget',()=>openCatDialog('del',state.cats[1]),'#catDlg'],
 ['gruppo','budget',()=>openGroupDialog(state.groups[0]),'#grpDlg'],
 ['ricorrente','budget',async p=>{await p.evaluate(()=>{$('recForm').open=true;$('recForm').scrollIntoView()});await p.waitForTimeout(400)},'#recForm'],
 ['obiettivo','budget',async p=>{await p.click('#btnNewGoal');await p.waitForTimeout(400)},'#goalDlg'],
 ['versa','budget',async p=>{await p.locator('[data-gmove],[data-gin]').first().click().catch(()=>{});await p.waitForTimeout(400)},'#gMoveDlg'],
 ['prestito','budget',()=>openLoan(state.loans[0]),'#loanDlg'],
 ['piano_rate','budget',()=>openLoanPlan(state.loans[0].id),'#lnPlanDlg'],
 ['conto','dati',async p=>{await p.evaluate(()=>$('accNewBtn').click());await p.waitForTimeout(400)},'#accDlg'],
 ['sposta','dati',async p=>{await p.evaluate(()=>{state.accounts.push({id:'acc2',name:'Contanti',icon:'💶',initial:80,since:'2026-12-01',order:2,u:1});save();$('accMoveBtn').click()});await p.waitForTimeout(400)},'#trfDlg'],
 ['debito','dati',async p=>{await p.evaluate(()=>$('debtAddBtn').click());await p.waitForTimeout(400)},'#debtDlg'],
 ['importa_banca','dati',async p=>{await p.setInputFiles('#impFile',{name:'banca.csv',mimeType:'text/csv',buffer:Buffer.from(CSV)});await p.waitForTimeout(1200)},'#impDlg'],
 ['ripristino','dati',async p=>{const j=await p.evaluate(()=>JSON.stringify(state));await p.setInputFiles('#importFile',{name:'backup.json',mimeType:'application/json',buffer:Buffer.from(j)});await p.waitForTimeout(1200)},'body'],
 ['sync_link','dati',()=>openLinkDialog(),'#linkDlg'],
 ['condividi','dati',()=>openShareApp(),'#shareDlg'],
 ['blocco','dati',()=>openLock('set',()=>{}),'body'],
 ['home_edit','dash',()=>openHomeEd(),'#homeDlg'],
 ['riepilogo','dash',()=>openSummary(2026,11),'#sumDlg'],
 ['guida','dash',()=>openTour(),'#tourDlg'],
 ['calendario_ics','dash',async p=>{await p.evaluate(()=>{const b=[...document.querySelectorAll('#upCard button')].find(x=>/calendario/i.test(x.textContent));b&&b.click()});await p.waitForTimeout(400)},'#icsDlg'],
 ['org','budget',()=>openOrg(),'#orgDlg'],
 ['stile','dati',()=>openStyleDialog(state.cats[0]),'#styleDlg'],
 ['toast','dash',()=>toast('Spesa aggiunta: 12,50 € in Bar e caffè',{label:'Annulla',fn:()=>{}}),'#toast'],
 ['errore_campo','dash',async p=>{await p.evaluate(()=>openAdd(todayStr(),true));await p.waitForTimeout(500);await p.evaluate(()=>{const b=document.querySelector('.addPanel .sheetBtns button[type=submit],#aSave');b&&b.click()});await p.waitForTimeout(400)},'.addPanel'],
];
const CONF=(process.env.CONF||'pixel-dark-1-demo,se-light-1.22-demo,se-dark-1-demo').split(',');
(async()=>{const b=await chromium.launch();const rep={};const only=process.env.ONLY?process.env.ONLY.split(','):null;
  for(const cf of CONF){const [dev,theme,scale,data]=cf.split('-');
    for(const [n,tab,act,root] of S){if(only&&!only.includes(n))continue;
      const p=await open(b,{dev,theme,scale,data,dsf:1.5});
      try{await p.evaluate(t=>{show(t);scrollTo(0,0)},tab);await p.waitForTimeout(300);
        if(typeof act==='function'&&act.length===1)await act(p);else await p.evaluate(act);
        await p.waitForTimeout(700);
        const a=await p.evaluate(AUDIT,root);rep[cf+' '+n]=a;
        // dialoghi: anche l'altezza (esce dallo schermo?)
        const dims=await p.evaluate(()=>{const d=document.querySelector('dialog[open]')||document.querySelector('.addSheet.open .addPanel');if(!d)return null;const r=d.getBoundingClientRect();return{top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),vh:innerHeight,vw:innerWidth}});
        if(dims&&(dims.top<-1||dims.bottom>dims.vh+1||dims.left<-1||dims.right>dims.vw+1))a.off.unshift('DIALOGO fuori: '+JSON.stringify(dims));
        await p.screenshot({path:path.join(OUT,`${TAG}${cf}_${n}.png`)});
      }catch(e){rep[cf+' '+n]={err:e.message.slice(0,200)}}
      if(p.errs.length)rep[cf+' '+n+' ERRORI']=p.errs;await p.context().close()}}
  fs.writeFileSync(path.join(OUT,TAG+'dlg.json'),JSON.stringify(rep,null,1));
  for(const[k,v]of Object.entries(rep)){if(Array.isArray(v)||v.err){console.log(k,v);continue}const n=Object.entries(v).filter(([,a])=>a.length);if(!n.length)continue;
    console.log('## '+k);for(const[t,a]of n)console.log('  '+t+': '+a.slice(0,10).join(' | ')+(a.length>10?` (+${a.length-10})`:''))}
  await b.close()})();
