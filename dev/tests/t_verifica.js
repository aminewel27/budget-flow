// Verifiche del giudice (solo dati inventati). Uso: node j_verifica.js [percorso index.html]
// Lapidi + sincronizzazione senza patch, nomi, B1-3, B1-4, icona «(senza gruppo)», equivalenza Collator.
if(process.argv[2])process.env.APP=require('path').resolve(process.argv[2]);
const {chromium,boot,collect}=require('./lib');
const ok=(n,c,x='')=>console.log((c?'OK   ':'FALLITO ')+n+(x?'  '+x:''));
(async()=>{const b=await chromium.launch();
// 1. eliminazione vera + unione con un dispositivo che ha ancora la categoria in elenco ma senza spese
{const p=await boot(b);
  await p.evaluate(()=>{window.B=structuredClone(state)});
  await p.evaluate(()=>openCatDialog('del','Viaggi'));await p.selectOption('#catMove','Extra');await p.click('#catOk');await p.waitForTimeout(200);
  let r=await p.evaluate(()=>{idxValid=false;buildIndex();return state.cats.includes('Viaggi')});ok('1a eliminata non torna da sola',!r);
  // B ha le stesse spese (orario vecchio): l'eliminazione le ha spostate, quindi Viaggi non è più usata
  r=await p.evaluate(()=>{state=mergeStates(state,B);idxValid=false;buildIndex();return state.cats.includes('Viaggi')});ok('1b unione con B vecchio: resta eliminata',!r);
  // B aggiunge una spesa in Viaggi con orario VECCHIO (non vista dall'eliminazione)
  r=await p.evaluate(()=>{B.expenses.push({id:'b1',date:'2026-12-18',amount:55,category:'Viaggi',note:'treno',u:1});state=mergeStates(state,B);idxValid=false;buildIndex();save();return state.cats.includes('Viaggi')});
  ok('1c spesa arrivata dopo l\u2019eliminazione: Viaggi torna',r);
  const o=await collect(p);const homeTot=Object.values(o.home).reduce((a,v)=>a+parseFloat(v.replace(/\./g,'').replace(',','.')),0);
  ok('1d Analisi mese = somma Home',o.an_m_tot===homeTot.toFixed(2).replace('.',',')+' €',o.an_m_tot+' / '+homeTot);
  // ciclo di sincronizzazione simulato: remote passa da shared+fromShared (come il gist)
  const w=await p.evaluate(()=>{let remote=fromShared(JSON.parse(stable(shared(B)))),writes=0;
    for(let i=0;i<5;i++){state=mergeStates(state,remote);idxValid=false;buildIndex();const mine=stable(shared(state));if(mine!==stable(shared(remote))){writes++;remote=fromShared(JSON.parse(mine))}}
    return writes});
  ok('1e scritture del gist su 5 sincronizzazioni <= 1',w<=1,'scritture='+w);
  ok('1f nessun errore',!p.errs.length,p.errs.join('; '));await p.context().close()}
// 2. nomi strani nei dati della sessione
{const p=await boot(b);
  const r=await p.evaluate(()=>{const L='Spese '+'x'.repeat(90);
    for(const[i,c]of['   ','__proto__',L].entries())state.expenses.push({id:'w'+i,date:'2026-12-0'+(i+1),amount:10,category:c,note:'x',u:now()});
    idxValid=false;buildIndex();
    return{bad:state.cats.filter(c=>!c.trim()||c==='__proto__'||c.length>80),orfane:state.expenses.filter(e=>!state.cats.includes(e.category)).length,
      dopoNorm:normalize(JSON.parse(JSON.stringify(state))).cats.filter(c=>!c.trim()||c==='__proto__'||c.length>80).length}});
  ok('2a nessun nome non valido in elenco',!r.bad.length&&!r.dopoNorm,JSON.stringify(r));ok('2b nessuna spesa fuori elenco',r.orfane===0);
  await p.context().close()}
// 3. B1-3: nuovo gruppo con il nome di una categoria senza gruppo
{const p=await boot(b);
  await p.evaluate(()=>{show('budget');openGroupDialog(null)});await p.fill('#grpName','viaggi');
  let pr=await p.evaluate(()=>$('grpSubs').querySelector('[data-gsub="Viaggi"]').getAttribute('aria-pressed'));ok('3a chip Viaggi acceso scrivendo «viaggi»',pr==='true');
  await p.fill('#grpName','Viaggio estate');pr=await p.evaluate(()=>$('grpSubs').querySelector('[data-gsub="Viaggi"]').getAttribute('aria-pressed'));ok('3b cambiando nome si spegne',pr==='false');
  await p.fill('#grpName','Viaggi');await p.click('[data-gsub="Viaggi"]');await p.fill('#grpName','Viaggi ');
  pr=await p.evaluate(()=>$('grpSubs').querySelector('[data-gsub="Viaggi"]').getAttribute('aria-pressed'));ok('3c spento a mano resta spento',pr==='false');
  await p.click('[data-gsub="Viaggi"]');await p.click('#grpForm .primary');await p.waitForTimeout(200);
  const o=await collect(p);ok('3d nessuna riga «Viaggi (senza gruppo)»',!Object.keys(o.an_y).some(k=>/senza gruppo/.test(k)),Object.keys(o.an_y).join(','));
  // modifica di un gruppo esistente: nessuna preselezione
  await p.evaluate(()=>{state.cats.push('Libri2');openGroupDialog(state.groups.find(g=>g.name==='Per me'))});await p.fill('#grpName','Libri2');
  pr=await p.evaluate(()=>$('grpSubs').querySelector('[data-gsub="Libri2"]').getAttribute('aria-pressed'));ok('3e gruppo esistente: nessuna preselezione',pr==='false');
  await p.evaluate(()=>$('grpDlg').close());ok('3f nessun errore',!p.errs.length,p.errs.join('; '));await p.context().close()}
// 4. B1-4: rinomino «extra» in «Extra» → unione
{const p=await boot(b);
  await p.evaluate(()=>{state.expenses.push({id:'x1',date:'2026-12-10',amount:30,category:'extra',note:'x',u:now()});idxValid=false;buildIndex();save()});
  const before=await p.evaluate(()=>({n:state.expenses.length,tot:state.expenses.reduce((a,e)=>a+e.amount,0)}));
  await p.evaluate(()=>{show('budget');openCatDialog('ren','extra')});await p.fill('#catName','Extra');await p.click('#catOk');await p.waitForTimeout(200);
  const r=await p.evaluate(()=>({cats:state.cats.filter(c=>/^extra$/i.test(c)),n:state.expenses.length,tot:state.expenses.reduce((a,e)=>a+e.amount,0),x1:state.expenses.find(e=>e.id==='x1').category,open:$('catDlg').open}));
  ok('4a unite in «Extra», spese e totale invariati',r.cats.join()==='Extra'&&r.n===before.n&&r.tot===before.tot&&r.x1==='Extra'&&!r.open,JSON.stringify(r));
  // annullando la domanda non cambia nulla
  await p.evaluate(()=>{state.expenses.push({id:'x2',date:'2026-12-11',amount:5,category:'regali',note:'x',u:now()});idxValid=false;buildIndex();save()});
  p.removeAllListeners('dialog');p.on('dialog',d=>d.dismiss());
  await p.evaluate(()=>openCatDialog('ren','regali'));await p.fill('#catName','Regali');await p.click('#catOk');await p.waitForTimeout(200);
  const r2=await p.evaluate(()=>({cats:state.cats.filter(c=>/^regali$/i.test(c)),open:$('catDlg').open}));ok('4b «Annulla»: niente unione, finestra aperta',r2.cats.length===2&&r2.open,JSON.stringify(r2));
  await p.evaluate(()=>$('catDlg').close());
  // rinomina solo maiuscole della stessa categoria: funziona ancora
  p.removeAllListeners('dialog');p.on('dialog',d=>d.accept());
  await p.evaluate(()=>openCatDialog('ren','Libri'));await p.fill('#catName','LIBRI');await p.click('#catOk');await p.waitForTimeout(200);
  ok('4c «Libri» → «LIBRI» rinomina normale',await p.evaluate(()=>state.cats.includes('LIBRI')&&!state.cats.includes('Libri')));
  ok('4d nessun errore',!p.errs.length,p.errs.join('; '));await p.context().close()}
// 5. icona della riga «(senza gruppo)» e avvisi
{const p=await boot(b);
  const r=await p.evaluate(()=>{state.cats.push('Altre spese');state.catStyle['Altre spese']={c:'#FF0000',i:'🎈'};state.expenses.push({id:'q',date:'2026-12-10',amount:300,category:'Altre spese',note:'x',u:now()});
    idxValid=false;save();gPer='y';show('graf');renderGraphs();const row=[...document.querySelectorAll('#gStoryBars .gsRow')].find(r=>/senza gruppo/.test(r.textContent));
    return{ic:row.querySelector('.av').textContent,col:row.querySelector('.av').style.getPropertyValue('--c'),dis:row.disabled}});
  ok('5a icona e colore della categoria vera',r.ic==='🎈'&&/ff0000/i.test(r.col)&&!r.dis,JSON.stringify(r));await p.context().close()}
// 6. Collator = localeCompare su tante coppie
{const p=await boot(b);
  const d=await p.evaluate(()=>{const w=['extra','Extra','EXTRA','èxtra','Èxtra','extra ','per  me','Per me','Altre spese','altre Spese','ALTRE SPESE','Caffè','caffe','Cafe\u0301','ß','ss','Œuvre','oeuvre','İ','i','🎁 Regali','🎁 regali','','  ','a"b','straße','strasse'];
    let n=0,diff=[];for(const a of w)for(const c of w){n++;if((a.localeCompare(c,'it',{sensitivity:'base'})===0)!==sameCat(a,c))diff.push(a+'|'+c)}return{n,diff}});
  ok('6 sameCat identico a localeCompare',!d.diff.length,d.n+' coppie, differenze: '+d.diff.join(','));await p.context().close()}
await b.close()})();
