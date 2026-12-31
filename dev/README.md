# Strumenti di sviluppo di Budget Flow

Questi file non servono all'app: servono a provarla e a rifare la guida.
Usano **solo dati inventati**. Per farli funzionare servono Node.js e Playwright con Chromium:

```
npm i -D playwright
npx playwright install chromium
```

## Test: `dev/tests`

```
node dev/tests/run_all.js
```

- Esegue 60 gruppi di test con Chromium, su telefono (Pixel 7) e su PC:
- I test `t_x1_excel.js`, `t_x2_excel.js` e `t_g69_excel.js` scaricano il file Excel dall'app, lo controllano con `xlsx_check.js` (regole di Microsoft Excel) e lo ricalcolano con LibreOffice (`soffice`): se manca, quella parte salta con un avviso.
  - funzioni principali;
  - schede;
  - aggiunta e modifica;
  - gruppi e sottocategorie;
  - sincronizzazione;
  - backup;
  - 750 azioni casuali;
  - affidabilità (`t_r1`…`t_r7`, `t_g74_giudice.js`): sicurezza della sincronizzazione, integrità dei dati, calcoli, file importati ed esportati, velocità, app installata e aggiornamenti (`pwa_srv.js`, server locale per il service worker), fuzz (`fuzz_lib.js`; esplorazione lunga: `SEEDS=1-20 STEPS=1500 node dev/tests/fuzz_explore.js`).
- Poi controlla che i file pubblicati non contengano dati personali. Le parole da cercare vanno in `dev/tests/privacy.local.txt` (una per riga): il file è escluso da git, quindi l'elenco resta solo sul tuo computer.
- Ci mette circa 20 minuti. Alla fine scrive `TUTTO OK`, oppure quali test sono falliti e perché.
- Per provare un'altra copia dell'app: `APP=/percorso/index.html node dev/tests/run_all.js`.
- Ogni file `t_*.js` si può lanciare anche da solo.
- Misure di velocità (non fanno parte della suite): `dev/tests/b3_bench.js` (lavoro del processore per azione) e `dev/tests/b5_bench.js` (dal gesto al disegno: schede, mesi, aggiunta, ricerca, scorrimento, sincronizzazione, Excel, backup, memoria, avvio). Uso: `MODE=phone|pc DATA=11k|30k|small RUNS=5 node dev/tests/b5_bench.js`. Telefono lento con archivi grandi: `APP=… DATA=11k|50k RATE=4 ONLY=boot,sync,file node dev/tests/r5_bench.js`; confronto A/B: `dev/tests/r5_ab.js`.

## Guida PDF: `dev/guide`

```
node dev/guide/shots.js
node dev/guide/build.js
```

- `guida.md` è il testo della guida. Le regole di scrittura sono in cima al file.
- `img/` contiene le schermate.
- `shots.js` rifà dall'app le schermate che cambiano tra una versione e l'altra (Home, «Oggi», In arrivo, aggiunta, Analisi, Piani, mutuo) con i dati inventati di `demo.js`. Per aggiungerne altre, inserisci una scena nell'elenco `SCENES`.
- `build.js` crea `guide/Guida_completa.pdf` con copertina e indice, e prende il numero di versione da `version.json`. Richiede `pdftotext` e `pdfinfo` (pacchetto poppler-utils).
