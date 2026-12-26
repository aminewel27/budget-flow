// Esegue tutta la suite e controlla i risultati. Uso: node dev/tests/run_all.js   (APP=percorso/index.html per un'altra copia)
// Tutti i test usano solo dati inventati. Alla fine controlla che nei file pubblicati non ci siano dati personali.
const {execFileSync}=require('child_process'),fs=require('fs'),path=require('path');
const ROOT=path.resolve(__dirname,'../..');
const run=f=>{try{return{out:execFileSync('node',[path.join(__dirname,f)],{encoding:'utf8',timeout:600000,env:process.env}),code:0}}catch(e){return{out:(e.stdout||'')+(e.stderr||''),code:e.status||1}}};
const amounts=s=>[...s.matchAll(/(\d{1,3}(?:\.\d{3})*,\d{2})[\s\u00a0\u202f]*€/g)].map(m=>m[1]);
const T=[
 ['t_consigli.js','avvisi e consigli in memoria = calcolo da zero (11.000 spese inventate)',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_funzioni.js','funzioni principali (mutuo, frasi, domande, backup, sync, ricorrenti)',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_smoke.js','schede, aggiunta e modifica, ricarica (telefono e PC)',r=>/TUTTO OK/.test(r.out)&&!/\bFAIL|\bKO\b/.test(r.out)],
 ['t_verifica.js','controlli del giudice 2026.12.64',r=>!/^FAIL/m.test(r.out)&&(r.out.match(/^OK/gm)||[]).length>=20],
 ['t_bug64_casi.js','sottocategoria spostata: il gruppo di prima scende (4 casi)',r=>(r.out.match(/^### /gm)||[]).length===4&&!/dopo:.*✨Altre spese\d/.test(r.out)&&/errs \[\]/.test(r.out)],
 ['t_bug64_periodo.js','barra toccata → Movimenti del periodo, avviso categorie',r=>{const L=r.out.split('\n').filter(l=>l.includes('| barra:'));return L.length===4&&L.every(l=>{const a=amounts(l);return a.length>=2&&a[0]===a[1]&&/bottone: true/.test(l)})&&/errs \[\]/.test(r.out)&&(r.out.match(/toast: Categoria tornata/g)||[]).length===2}],
 ['t_sync_rinomina.js','rinomina mentre l\'altro dispositivo è offline',r=>{const m=r.out.match(/"barPerMe":([\d.]+),"groupSpentPerMe":([\d.]+).*"patchSu5Sync":0/);return!!m&&m[1]===m[2]}],
 ['t_sync_ripristino.js','backup ripristinato e poi sincronizzato',r=>/"dopoSync":\[[^\]]*"Hobby"/.test(r.out)&&/"patchSu4":0/.test(r.out)],
 ['t_monkey.js','250 azioni casuali × 3: barre = budget del gruppo',r=>{const L=r.out.match(/\{"catNonInElenco".*?\}/g)||[];return L.length>=2&&L.every(x=>/"barreVsBudgetGruppo":0/.test(x)&&/"errori":0/.test(x))}],
 ['t_avvisi.js','etichette degli avvisi uguali alle barre',r=>/"avvisi":\[[^\]]*\(senza gruppo\)/.test(r.out)&&/\[\]\s*$/.test(r.out)],
 ['t_nomi.js','nomi di categoria strani',r=>!/"__proto__"/.test(r.out)&&/\[\]\s*$/.test(r.out)],
 ['t_b1_dati.js','dati: ricorrenti saltate e pagate in anticipo, note del CSV, ripristino dei mutui, «ieri» col cambio d\'ora',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_b2_ui.js','interfaccia: testo grande (pannello + e finestre), nome del mese in Analisi',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_csv_bf.js','CSV di Budget Flow reimportato: rimborsi, note, etichette, conto esistente; file delle banche come prima',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_d1_grafica.js','grafica su telefono: aree di tocco, contrasto delle iniziali, tastierino intero (anche con testo grande), Movimenti vuoto, mese su una riga, emoji delle categorie',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_b3_equiv.js','velocità: risultati identici alle versioni di prima (sincronizzazione, Home, Analisi, ricerca)',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_d2_grafica.js','grafica: «Altre» distinta, confronto annuale, tacche tonde, PC largo centrato, stampa, contrasto ed etichette',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_e1_design.js','design «E» tappa 1: «Oggi puoi spendere» = logica dell\'app, In arrivo / Da guardare, tessere con Annulla, filtri di Movimenti come prima, elenco di funzioni',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_g67_frase.js','giudice 67: frase di «Oggi» (sole spese fisse, ultimo giorno), «In arrivo» non tagliato, striscia e stipendio sotto il riquadro blu, «Nel mese»',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_e2_design.js','design «E» tappa 2: Analisi › Domande (budget, risparmio, anno scorso) e Piani (quota del giorno, Prossimi 30 giorni, obiettivi) = funzioni dell\'app, casi limite, elenco dei comandi di Analisi e Piani',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_g68_giudice.js','giudice 68: rata del prestito e stipendio non contati due volte nei Prossimi 30 giorni, quota del giorno di Piani = riga del budget («da domani»), fine mese e fuso, testo non tagliato',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_x1_excel.js','Excel «vivo»: XML valido, formule ricalcolate con LibreOffice = numeri dell\'app, se cambi importo/riga/stipendio/budget/tasso i riepiloghi cambiano, mutui rata per rata, conti, debiti',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_g69_excel.js','giudice 69: anno e mese scelti nella Dashboard (Riepilogo, Categorie, Gruppi, Budget seguono = app), riga nuova fino alla Dashboard, grafici su celle con formule',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_x2_excel.js','Excel (grafica): validatore delle regole di Microsoft Excel, dashboard con formule = app, file «vivo» (importo, mese, budget), grafici, stampa, LibreOffice',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_a1_tel.js','designer A1: telefono (375 e 412 px, chiaro/scuro, testo grande): Piani leggibili (ricorrenti, gruppi, obiettivi), niente fuori schermo, contrasto del tema scuro, aree di tocco 44 px, data dell\'import, Home vuota col pulsante',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_a2_pc.js','A2 PC e tablet: «mese dopo» e «Oggi» accanto al mese, riepilogo 3+3, variabili di raggi e ombre (angoli piccoli/grandi), contrasto AA, Tab con anello, niente scorrimento orizzontale, stampa con finestra aperta, grafici con testo alternativo',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_a3_excel.js','A3 · grafica del file Excel: nome del file, proprietà, mesi brevi nei grafici, linee del mutuo senza pallini, ciambella leggibile, celle gialle del Budget vive, colonne di calcolo raggruppate, stampa del piano senza righe vuote, ricalcolo = valori salvati',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_b4_excel.js','B4 · Excel come l\'Analisi dell\'app: categorie e gruppi a 0 € in grigio (vivo, segue anno e mese), zero = «–», niente «0 €»/«0%» nei grafici, classifica senza posti vuoti numerati, righe libere di Conti e Debiti senza bordo, ricalcolo = valori salvati',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_g71_scelte.js','scelte dell\'utente 71: tocco sulla striscia dei giorni → giorno più vicino; tema scuro «Da guardare» ambra con bordo',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_g70_giudice.js','giudice 70: una sola regola per il contrasto del tema scuro (A1+A2), regole del telefono e del PC separate, raggi in variabili, menu prima del contenuto, nome del file Excel = guida, stessi comandi di prima',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_b1_mese.js','B1 72: tocco sul nome del mese (Home, Movimenti, Calendario, Domande) → selettore rapido di mesi, anni e giorni; numeri giusti, Oggi, Esc, tastiera, 375 px, app vuota, senza scorrere le spese',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_b2_analisi.js','B2 · Analisi: solo gruppi e categorie con spese nel periodo (budget a 0 €, solo l\'anno scorso, rimborsi, sottocategorie, mese e app vuoti), totali e Piani invariati',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_b3_ui.js','B3 interfaccia 71: titoli interi col testo grande sul telefono, «scheda Piani», spazio 0 KB/GB, ciambella vuota leggibile, obiettivo senza frase doppia, riepilogo del mese con media negativa',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_b5_velocita.js','velocità B5: Excel senza blocchi lunghi e identico byte per byte, CRC e testo XML veloci = prima, «spese fuori dal solito» veloce = prima, spesa salvata anche chiudendo subito l\'app',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_g72_giudice.js','giudice 72: selettore del mese col dito e con la tastiera, app vuota e anni senza dati; testo molto grande a 360/375 px («Oggi» sulla riga, «Dicembre 2026» intero, titoli interi); Analisi senza voci a 0 €, «gli 8 budget», «da risparmiare»; misure di riserva di Movimenti',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_s2_qr.js','S2 sicurezza: QR di collegamento cifrato + codice a parte (foto del QR da sola inutile), codice sbagliato/scaduto, vecchi link rifiutati, «Cambia token» e «Rinnova la cifratura», sincronizzazione della versione vecchia che continua, Gist alterato, nessun segreto in log/diagnostica/backup/Excel',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_s1_dati.js','S1 sicurezza: backup protetto da password (AES-GCM, PBKDF2 600.000; password sbagliata, annulla, file manomesso, backup vecchi in chiaro), blocco con PIN non aggirabile (avvio, ?do=add, indirizzi, tasti, Indietro, altra scheda, tentativi tra schede, inattività) e nessun importo nella pagina quando è bloccata',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_s3_web.js','S3 sicurezza web: CSP senza violazioni in tutti i percorsi (schede, finestre, import, Excel, backup, sincronizzazione e IA finte, pdf.js, service worker, stampa), carichi XSS in ogni campo e nei file importati senza esecuzione, iniezione di formule neutralizzata (CSV/Excel), file enormi o malformati gestiti',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_g73_sicurezza.js','giudice 73 sicurezza da attaccante: foto del QR nei vari momenti, link copiato, codici a caso, QR+codice senza passphrase, token revocato; PIN attivo + link di collegamento; app bloccata (pagina, campi, finestre, indirizzi); backup protetto (password sbagliata, manomesso, malevolo, vecchio in chiaro); Gist alterato e rollback; vecchia→nuova; motori VERI con la CSP (se ci sono i file npm)',r=>r.code===0&&/TUTTO OK/.test(r.out)],
 ['t_b3_confronto.js','velocità: schede e dati uguali alla copia vecchia (se presente, OLD=...)',r=>r.code===0&&/TUTTO OK/.test(r.out)],
];
let fail=0;const t0=Date.now();
for(const[f,d,chk]of T){const s=Date.now(),r=run(f),ok=chk(r);if(!ok)fail++;
  console.log(`${ok?'✓':'✗'} ${f.padEnd(22)} ${d}  (${((Date.now()-s)/1000).toFixed(0)} s)`);
  if(!ok)console.log(r.out.split('\n').slice(-15).map(l=>'    '+l.slice(0,220)).join('\n'));}
// dati personali: le parole da cercare stanno in dev/tests/privacy.local.txt (una per riga), file escluso da git,
// oppure nella variabile PRIVACY_WORDS (separate da virgola). Così l'elenco non finisce mai nel repository.
const LOCAL=path.join(__dirname,'privacy.local.txt');
const BAN=(process.env.PRIVACY_WORDS?process.env.PRIVACY_WORDS.split(','):fs.existsSync(LOCAL)?fs.readFileSync(LOCAL,'utf8').split('\n'):[]).map(x=>x.trim()).filter(Boolean);
const FILES=['index.html','app.js','README.md','version.json','dev/guide/guida.md'];
if(!BAN.length)console.log('⚠ privacy                 elenco non configurato: crea dev/tests/privacy.local.txt (controllo saltato)');
else{const hits=[];for(const f of FILES){const s=fs.readFileSync(path.join(ROOT,f),'utf8');BAN.forEach((k,n)=>{if(s.includes(k))hits.push(f+': parola n. '+(n+1))})}
  console.log(`${hits.length?'✗':'✓'} privacy                 nessun dato personale nei file pubblicati (${BAN.length} parole)${hits.length?'  → '+hits.join(', '):''}`);if(hits.length)fail++}
console.log(fail?`\nFALLITI: ${fail}`:`\nTUTTO OK (${T.length+1} gruppi di test, ${((Date.now()-t0)/1000).toFixed(0)} s)`);process.exit(fail?1:0);
