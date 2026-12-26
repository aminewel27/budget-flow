// Confronto con la copia di prima (esperto B3): stessa sequenza di azioni sull'archivio inventato (~11.000 spese)
// nella versione nuova e in quella vecchia; dopo ogni azione l'HTML delle schede e i dati devono essere identici.
// Uso: OLD=/percorso/vecchia/index.html node dev/tests/t_b3_confronto.js   (senza copia vecchia: controllo saltato)
const {chromium,devices}=require('playwright'),path=require('path'),fs=require('fs'),{gen}=require('./gen');
const NEW=process.env.APP||path.resolve(__dirname,'../../index.html'),OLD=process.env.OLD||path.resolve(__dirname,'../../../old/index.html');
if(!fs.existsSync(OLD)){console.log('copia vecchia non trovata ('+OLD+'): confronto saltato\nTUTTO OK');process.exit(0)}
async function open(b,file){
  const c=await b.newContext(devices['Pixel 7']);const p=await c.newPage();
  await p.clock.setFixedTime(new Date('2026-12-20T12:00:00'));
  // identificativi prevedibili, uguali nelle due copie
  await p.addInitScript(()=>{let n=0;crypto.randomUUID=()=>'b3-'+(++n).toString(36);let s=11;Math.random=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff}});
  p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',d=>d.accept());
  await p.goto('file://'+file);
  await p.waitForFunction(()=>typeof state!=='undefined'&&state&&document.getElementById('boot').hidden);
  await p.waitForTimeout(800);await p.evaluate(()=>{if($('tourDlg').open)$('tourDlg').close()});
  return p;
}
(async()=>{const b=await chromium.launch();let fail=0;const ok=(n,c,x='')=>{console.log((c?'OK  ':'FAIL')+' '+n+(x?'  '+x:''));if(!c)fail++};
  const P=[await open(b,NEW),await open(b,OLD)],d=gen();
  // 2026.12.66 (giudice): la copia nuova riconosce più emoji di categoria (regole aggiunte in fondo a CAT_EMOJI); le stesse regole
  // si aggiungono alla copia vecchia, così il confronto resta su tutto il resto (le emoji vecchie non cambiano: lo controlla t_d1_grafica.js)
  {const ne=await P[0].evaluate(()=>CAT_EMOJI.map(([r,e])=>[r.source,r.flags,e]));
   await P[1].evaluate(ne=>{const n0=CAT_EMOJI.length;for(const[src,fl,e]of ne.slice(n0))CAT_EMOJI.push([new RegExp(src,fl),e])},ne)}
  for(const p of P)await p.evaluate(async d=>{state=normalize(d);idxValid=false;show('dash');render()},d);
  // fotografia: HTML delle schede principali + dati serializzati come per la sincronizzazione
  const snap=p=>p.evaluate(()=>{const o={};const H=id=>{const e=$(id);return e?e.innerHTML.replace(/\s+/g,' '):''};
    const cur=curTab;
    show('dash');renderTips();
    // Design «E» tappa 1 (voluto): cambiano il riquadro principale (cifra di oggi, frase, barra, caselle), l'aspetto di «In arrivo»
    // (schede in fila), «Da guardare» (2 avvisi invece di 3) e l'ordine In arrivo/Da guardare. Si confronta tutto il resto della Home
    // per intero e, di quei riquadri, ogni dato: mese, didascalia, striscia dei giorni, stipendio, «Oggi puoi spendere» (il riquadro resta
    // calcolato come prima, solo nascosto quando la cifra è in alto), voci e totale di «In arrivo», testi degli avvisi mostrati.
    {const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';const c=$('dash').cloneNode(true);
     for(const sel of['.hero','#monthCard','#upCard','#tipsCard'])c.querySelector(sel)?.remove();
     // tolto #monthCard (in cima), gli altri riquadri hanno «order» spostato di uno: si rinumerano mantenendo l'ordine relativo
     {const ch=[...c.children].filter(e=>e.style.order!=='').sort((x,y)=>x.style.order-y.style.order);ch.forEach((e,i)=>e.style.order=String(i+1))}   // giudice 67: striscia e stipendio in #monthCard (confrontati in homeHero)
     const tc=c.querySelector('#todayCard');if(tc)tc.removeAttribute('hidden');
     o.home=c.innerHTML.replace(/\s+/g,' ').replace('In «Da guardare», nella Home, trovi dove tagliare.','Negli «Avvisi e consigli» trovi dove tagliare.');
     o.homeHero=[T($('monthLabel')),T($('gaugeCaption')),$('mStrip').innerHTML,T($('mAxT')),T($('mAxE')),$('salary').value,T($('tot')),T($('avgDay')),T($('forecast')),T($('vsPrev'))].join('|');
     o.homeUp=$('upCard').hidden+'|'+T($('upTotal'))+'|'+[...$('upList').querySelectorAll('.item')].map(i=>T(i.querySelector('.t'))+' '+T(i.querySelector('b'))+' '+(/ricorrente/.test(i.textContent)?'R':'P')+' '+(i.dataset.id||'')).join('§');
     o.homeTips=$('tipsCard').hidden+'|'+[...$('tipsList').querySelectorAll('p')].slice(0,2).map(T).join('§')}
    show('mov');
    // Movimenti: si confrontano le voci (HTML completo di ogni movimento, nello stesso ordine), il riepilogo e i giorni con i totali;
    // cambiano di proposito la barretta dei giorni, la cornice e le ricorrenti in arrivo dentro «In programma»
    {const T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
     // G72 (scelta dell'utente): dentro lo stesso giorno l'ordine è cambiato di proposito (ultima aggiunta/modificata in cima): si confrontano le voci di ogni giorno in ordine fisso
     const grp=[];for(const e of $('moves').children){if(e.matches('.dayHead')||!grp.length)grp.push([]);if(e.matches('.item'))grp[grp.length-1].push(e.outerHTML.replace(/\s+/g,' '))}
     if($('moves').querySelector('[data-more]')&&grp.length)grp[grp.length-1]=[String(grp[grp.length-1].length)];   // pagina tagliata: l'ultimo giorno si confronta solo nel numero di voci
     o.mov=grp.map(g=>g.sort().join('')).join('¦')+'|'+$('movSummary').textContent+'|'+[...$('moves').querySelectorAll('.dayHead')].map(T).join('§')+'|'+[...$('moves').querySelectorAll('.more,[data-mov-all],[data-mov-add],.empty')].map(T).join('§')}
    // D2 (giudice): il disegno dei grafici cambia di proposito (tacche tonde, «Altre» a righe, 8 voci nella ciambella).
    // Di ogni <svg> si confrontano ancora l'etichetta (aria-label) e il totale al centro della ciambella; della legenda della ciambella
    // le prime 7 voci (nome, importo, percentuale), uguali in tutte e due le versioni; i numeri dei grafici restano nelle tabelle «Vedi i numeri in tabella».
    const G=id=>H(id).replace(/<svg([^>]*)>([^]*?)<\/svg>/g,(s,a,b)=>'<svg '+((a.match(/aria-label="[^"]*"/)||[''])[0])+'>'+[...b.matchAll(/<text class="ctr\d"[^>]*>([^<]*)<\/text>/g)].map(x=>x[1]).join('|')+'</svg>')
      .replace(/<i( class="swOther"| style="background:var\(--faint\)")><\/i>/g,'<i></i>').replace(/<i( class="lgPrevSw"| style="background:var\(--surface-3\)")><\/i>/g,'<i></i>')
      .replace(/(<div id="gDonutLeg"[^>]*>)((?:<div class="r"[^]*?<\/div>)*)/,(s,o,rows)=>o+(rows.match(/<div class="r"[^]*?<\/div>/g)||[]).slice(0,7).join('')+'#'+(rows.match(/<div class="r"/g)||[]).length);
    // Design «E» tappa 2 (voluto): in Grafici e Anno il selettore in alto ha in più il pulsante «Domande» (tolto qui, il resto si confronta per intero).
    // In Piani cambiano il riepilogo dei budget (barra con il segno di oggi, frase «in linea / rallenta / superato», quota del giorno in cima),
    // si aggiungono «Prossimi 30 giorni» e la riga 🗓️ della data d'arrivo degli obiettivi: tutto il resto di Piani si confronta per intero;
    // del riepilogo si confrontano ancora titolo, numero di righe e, riga per riga, nome, speso «di» budget, percentuale della barra e sotto-limiti superati.
    // G72 (scelta dell'utente): il titolo di Grafici e di Anno è un pulsante che apre il selettore; si confronta il suo testo
    const noDom=h=>h.replace('<button data-sub="dom" aria-pressed="false">Domande</button>','').replace(/<button id="mp(?:Graf|Anno)"[^>]*>([^]*?)<\/button>/g,(x,t)=>t.replace(/<[^>]*>/g,''));
    const PI=()=>{const c=$('budget').cloneNode(true),T=e=>e?e.textContent.replace(/\s+/g,' ').trim():'';
      const bs=c.querySelector('#budSum'),num=t=>t.replace(/[^\d,]/g,'').replace(',','.');
      // stato: «superato di X» (vecchia: «Budget superato di X», nuova: «Superato di X») oppure la previsione a fine mese (vecchia: nel testo, nuova: data-proj)
      const st=r=>{const t=[...r.querySelectorAll('small')].map(T).join(' ');const ov=t.match(/[Ss]uperato di ([\d.,]+)/);if(ov)return'over '+num(ov[1]);
        if(r.dataset.proj!=null)return'proj '+(+r.dataset.proj).toFixed(2);const pr=t.match(/Previsione(?: a fine mese)? ([\d.,]+)/);return pr?'proj '+(+num(pr[1])).toFixed(2):'-'};
      const rows=[...bs.querySelectorAll('.bsRow')].map(r=>[T(r.querySelector('.bsHd')),r.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow'),st(r),[...r.querySelectorAll('small.w')].map(T).filter(x=>x.startsWith('⚠')).join('/')].join('#'));
      const sum=T(bs.querySelector('#bsTitle'))+'|'+rows.join('§')+'|'+T(bs.querySelector('.empty'));
      bs.querySelector('#bsList').innerHTML='';[...c.children].forEach(e=>{e.classList.remove('pcL','pcR');e.style.removeProperty('--pcRows')});   // giudice 68: solo impaginazione a due colonne del PC
      bs.querySelector('#bsDay')?.remove();c.querySelector('#n30Card')?.remove();c.querySelectorAll('.gEta').forEach(e=>e.remove());
      {const ch=[...c.children].filter(e=>e.style.order!=='').sort((x,y)=>x.style.order-y.style.order);ch.forEach((e,i)=>e.style.order=String(i+1))}   // tolto «Prossimi 30 giorni», gli altri riquadri si rinumerano mantenendo l'ordine
      return sum+'|'+c.innerHTML.replace(/\s+/g,' ')};
    show('graf');o.graf=noDom(G('graf'));show('anno');o.anno=noDom(G('anno'));show('budget');o.piani=PI();show(cur);
    o.dati=stable(shared(state));o.tips=(renderTips.tips||[]).map(t=>t.text).join('§');return o});
  const steps=[
    ['apertura',()=>{}],
    ['spesa aggiunta (pannello +)',async()=>{show('dash');openAdd(undefined,true);$('aAmount').value='23,40';$('aNote').value='pizzeria b3';await addQuick()}],
    ['spesa modificata',()=>{const e=state.expenses[state.expenses.length-40];openEdit(e.id);$('eAmount').value='77,70';$('eNote').value='modificata b3';saveExpense()}],
    ['spesa eliminata',()=>{removeItem(state.expenses[state.expenses.length-60].id,true)}],
    ['ricerca in Movimenti',()=>{show('mov');$('search').value='pizza';renderMoves()}],
    ['ricerca svuotata e mese precedente',()=>{$('search').value='';goMonth(-1)}],
    ['ritorno al mese corrente',()=>{goMonth(1);show('dash')}],
    ['anno precedente in Analisi',()=>{year--;show('anno')}],
    ['unione con un altro dispositivo',()=>{const r=structuredClone(shared(state));r.expenses=r.expenses.slice(0,-3);r.expenses.push({id:'rem-b3',date:'2026-12-19',amount:12.5,category:'Varie',note:'remota',u:now()});
      const rem=fromShared(JSON.parse(JSON.stringify(r)));const before=stable(shared(state));state=mergeStates(state,rem);applyRecurring();const mine=stable(shared(state));persistLocal();
      window.__sync=[mine!==before,mine===stable(shared(rem)),mine.length].join('|');year++;render()}],
    ['spesa in data futura',async()=>{show('dash');openAdd('2026-12-28',true);$('aAmount').value='5,10';$('aNote').value='futura b3';await addQuick()}],
  ];
  for(const[n,f]of steps){
    for(const p of P){await p.evaluate(`(async()=>{await (${f.toString()})()})()`);await p.waitForTimeout(250)}
    const[a,o]=await Promise.all(P.map(snap));
    const diff=Object.keys(o).filter(k=>a[k]!==o[k]);
    ok(n+': schede e dati uguali alla versione di prima',!diff.length,diff.join(', ')||`(${Object.keys(o).length} parti, dati ${o.dati.length} caratteri)`);
  }
  const sy=await Promise.all(P.map(p=>p.evaluate(()=>window.__sync)));ok('sincronizzazione: stesse decisioni (cambiato, da caricare) e stesso testo',sy[0]===sy[1],sy.join(' / '));
  ok('nessun errore di pagina',!P[0].errs.length&&!P[1].errs.length,P[0].errs.concat(P[1].errs).join(' | '));
  console.log(fail?`FALLITI: ${fail}`:'TUTTO OK');await b.close();process.exit(fail?1:0)})();
