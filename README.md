# Budget Flow

App gratuita per gestire spese, entrate, budget, scontrini e cedolini, su **PC, Android e iPhone**, con i dati sincronizzati e cifrati tra i dispositivi.

**👉 Apri l'app: https://aminewel27.github.io/budget-flow/**

![Codice QR per aprire l'app](guide/QR_app.png)

## Installazione

| Dispositivo | Come installarla |
|---|---|
| **Android** (Chrome) | Apri l'indirizzo → tocca **Installa** nel riquadro in cima, oppure ⋮ → **Aggiungi a schermata Home** → **Installa** |
| **iPhone** (Safari) | Apri l'indirizzo → **Condividi** → **Aggiungi alla schermata Home** → **Aggiungi** |
| **PC** (Chrome / Edge) | Apri l'indirizzo → icona **Installa** nella barra dell'indirizzo |

Guide passo per passo: [📖 Guida completa (tutte le funzioni)](guide/Guida_completa.pdf) · [Installazione completa](guide/Installazione.pdf) · [Installazione su Android](guide/Installazione_Android.pdf)

## Cosa fa

- Dashboard del mese con saldo, proiezione, grafico e calendario
- Scheda **Calendario** con cursore per scorrere tra i giorni
- Budget per categoria, categorie personalizzabili, spese ricorrenti
- Foto degli scontrini lette sul dispositivo (gratis, la foto non esce dal telefono)
- Cedolini PDF, export **Excel** completo con grafici, CSV, backup
- Sincronizzazione automatica tra i dispositivi, anche dopo essere stati offline
- Funziona offline, tema chiaro/scuro e aspetto personalizzabile

## Dove sono i dati

Il repository contiene **solo il programma**. I dati restano sui tuoi dispositivi e, se attivi la sincronizzazione, in un Gist segreto del tuo account GitHub **cifrati con la tua passphrase**: nessun altro può leggerli.

## Aggiornare l'app

1. Cambia il numero di versione in `app.js` (`APP_VERSION`), in `index.html` (`app.js?v=…`) e in `version.json`. Aggiungi le novità in cima a `NEWS` in `app.js`: le mostra la Guida rapida.
2. Carica i file modificati qui, sempre `index.html` e `app.js` insieme (Add file → Upload files → Commit changes).
3. Dopo 1–2 minuti su ogni dispositivo compare **"Nuova versione disponibile → Aggiorna ora"**.

Dettagli e regole per chi modifica il codice: [LEGGIMI-AGGIORNAMENTI.txt](LEGGIMI-AGGIORNAMENTI.txt)

## Versioni

| Versione | Novità |
|---|---|
| **2026.12.88** | **Sincronizzazione più leggera** dopo ogni spesa (l'app non rielabora più ciò che ha appena inviato); **«Annulla»** quando cambi o togli un budget; «÷100» corregge anche la parte dell'altra persona nelle spese divise; «Duplica» copia quello che vedi nella finestra |
| **2026.12.87** | **Guida rapida** con le **novità**: in Impostazioni → Versione e aggiornamenti il pulsante mostra prima le ultime funzioni, con dove trovarle e un pulsante che ti ci porta, poi la guida di sempre. Funziona anche senza rete |
| **2026.12.86** | 2 esperti + giudice: **«Annulla»** disfa solo la tua azione (prima, dopo «Organizza in gruppi», un'importazione o una selezione multipla, poteva cancellare ciò che era arrivato da un altro dispositivo); spese divise coi saldi giusti dalla selezione multipla; **riporto** uguale in Home, avvisi, Salute e chiusura del mese; **«Salva» sempre visibile** in basso sul telefono; budget in Piani leggibili con testo grande; ricerca vuota più utile; stampa col titolo al suo posto |
| **2026.12.85** | Controllo generale: riquadro del saldo **«Pieno»** leggibile con ogni colore (prima con oro, verde e turchese il bianco si leggeva poco); dopo un cambio di token **«Sincronizza ora»** prende subito quello nuovo, senza aspettare un minuto; aprendo una finestra il cursore non ti sposta più dal campo che hai già toccato |
| **2026.12.84** | Nuovo design: **immagine a tutto schermo** (montagne di giorno e di notte, disegnata nell'app, senza rete), **vetro a tre livelli**, gerarchia visiva più chiara, spazi su griglia da 8 punti, caratteri su 8 misure. Le scelte già fatte in Aspetto restano. Col PIN a tempo anche le finestre aperte si nascondono in secondo piano. Cambiando scheda subito dopo aver chiuso una finestra non si torna più a quella di prima |
| **2026.12.83** | «Oggi puoi spendere» parte dal **totale dei budget** e non dipende più dallo stipendio: budget − spese fisse − quota annuale − già speso, diviso i giorni rimasti. Il pulsante «i» mostra il conto passo per passo |
| **2026.12.82** | Spese annuali: la spesa esce per intero nel suo mese e si **recupera** a quote fino alla scadenza, poi finisce; niente «da pagare» e **nessun rinnovo** se non lo scegli tu. Unione tra dispositivi più sicura anche per riporto e budget, «Annulla» delle modifiche multiple sempre efficace |
| **2026.12.81** | Controllo generale: messaggi di errore visibili sopra le finestre, spese annuali aggiunte su due dispositivi offline tutte conservate, foto degli scontrini protette in «Ottimizza» e «Libera spazio», conti delle annuali corretti con durate particolari e rinnovi in anticipo o in ritardo |
| **2026.12.80** | Spese annuali: si scrivono **data della spesa** e **scadenza** e la quota si divide sui mesi tra le due (il conto si vede nella finestra); rinnovo anche ogni 6, 24… mesi; le voci create da una spesa già fatta si aggiornano da sole |
| **2026.12.79** | Spese annuali: l'accantonamento si vede in Home, riepilogo del mese, tabella Anno ed Excel (stesso conto dappertutto); campo facoltativo «Già messo da parte»; un pagamento vale per una sola spesa annuale anche nella stessa categoria; spese fisse, proiezione e mesi passati corretti; più veloce con tante spese |
| **2026.12.78** | Secondo controllo (2 agenti + giudice): sincronizzazione che converge anche con due versioni diverse dello stesso momento; backup vecchi con importi «12,50» letti in tutte le sezioni; spesa divisa senza conto non riscritta a ogni salvataggio; vista Oggi «spesi» come la Home; spiegazione con la quota annuale; niente consiglio doppio per spese già annuali; mese futuro «non ancora iniziato» in Domande e Grafici; ricerca con date senza anno a gennaio e «media al giorno»; calendario .ics più veloce |
| **2026.12.77** | Controllo di 2 agenti + giudice: spesa annuale pagata in anticipo non tolta due volte; la spesa annuale segue la categoria rinominata/unita; testi e percentuali con budget 0 o riporto negativo (niente NaN%); selezione multipla molto più veloce con tante spese; «Duplica al mese dopo» senza foto/divisione condivise; «Rendi ricorrente» e «Spesa annuale» salvano prima le modifiche della finestra |
| **2026.12.76** | Spese annuali: prossima scadenza con mese e anno (pagata a novembre 2026 → novembre 2027); una spesa già fatta diventa spesa annuale dalla finestra della spesa (📅 Spesa annuale) o dalla selezione multipla (📅 Annuale), collegata come ultimo pagamento; 📅 nei movimenti |
| **2026.12.75** | Riporto del budget al mese dopo (per categoria o gruppo: solo avanzo o anche sforamento, limite in mesi, azzeramento a gennaio); spese annuali (bollo, assicurazione…) con quota mensile accantonata, «Oggi puoi spendere» che la tiene da parte, pagamento coperto dall'accantonato, avviso e Prossimi 30 giorni |
| **2026.12.74** | Affidabilità: sincronizzazione che riprova con calma e resiste a token cambiati o revocati, nessuna spesa persa se l'app si chiude mentre salva, calcoli corretti (rate, «ultimo mese», «al mese»), backup con i Documenti, Excel e CSV più precisi, sincronizzazione ed Excel senza blocchi, tasto Indietro che chiude le finestre, aggiornamenti più sicuri; proposta della ricorrente per la rata dei prestiti; «A rischio» per i budget superati solo da spese future |
| **2026.12.73** | Sicurezza: QR di collegamento cifrato con codice separato (validità 10 min) e passphrase, «Cambia token» e «Rinnova la cifratura»; backup protetto da password; nessun dato nella pagina con app bloccata, blocco per inattività; CSP stretta; importazioni robuste a file malformati |
| **2026.12.72** | Selettore rapido di mese/anno/giorno toccando il nome del mese (anche in Grafici e Anno); Analisi senza gruppi e categorie a 0 €; Movimenti con «Altre entrate» e spesa nuova in cima; Excel con righe a zero in grigio e preparazione a pezzi senza blocchi; ritocchi di interfaccia |
| **2026.12.71** | Grafica e interfaccia (3 esperti + giudice): telefono più leggibile (ricorrenti, gruppi, obiettivi, tocco 44 px, contrasto scuro), striscia dei giorni più facile da toccare, «Da guardare» ambra nel tema scuro, PC/tablet più ordinati, Excel più pulito (grafici, celle gialle, colonne raggruppate, nome del file) |
| **2026.12.70** | Excel completo rifatto: Dashboard con anno e mese a scelta, tutto a formule (si aggiorna se cambi o aggiungi dati), fogli nuovi Mutui e prestiti con piano ricalcolabile, Conti, Spostamenti, Debiti, Prossimi 30 giorni; menu a tendina, grafici e stampa migliorati |
| **2026.12.69** | Nuovo design, tappa 2: Analisi «Domande» (budget, dove risparmiare, anno scorso), Piani con cifra al giorno nei budget, obiettivi con data d'arrivo e «Prossimi 30 giorni» con il punto più basso del saldo; due colonne su PC |
| **2026.12.68** | Nuovo design, tappa 1: Home «Oggi puoi spendere», riquadro del mese con stipendio, In arrivo e Da guardare; pannello + con tessere «Ripeti con un tocco» e suggerimenti; Movimenti con pastiglie e giorni raggruppati |
| **2026.12.67** | Grafica: pannello + con tastierino sempre visibile (anche con testo grande), più emoji automatiche, pulsanti da 44 px, grafici di Analisi più chiari, PC centrato, stampa funzionante; revisione di 2 designer e un giudice |
| **2026.12.66** | Revisione di 3 esperti e un giudice: ricorrenti eliminate o pagate in anticipo contate giuste, backup con i mutui, «ieri» nel cambio d'ora, CSV reimportato con note, rimborsi, etichette e conto, pannelli dentro lo schermo con testo grande, sincronizzazione circa il 30% più veloce |
| **2026.12.65** | Più veloce: Home senza ricalcolare i consigli se nulla è cambiato (circa il 30% più rapida con molte spese), Analisi che non rimisura i grafici a ogni apertura |
| **2026.12.64** | «Dove vanno i soldi» corretto: spostando una sottocategoria il gruppo di prima scende sempre (anche in Anno/12 mesi e dopo la sincronizzazione), categorie con spese sempre visibili in Piani, Movimenti limitato al periodo della barra toccata, unione di categorie con lo stesso nome, Analisi più veloce con molte spese |
| **2026.12.63** | Chiusura del mese con i budget del mese nuovo (proposte da accettare con un tocco, totale confrontato con le entrate, riepilogo che ricorda i budget di allora), backup automatico in cartella più visibile, guida rapida alla prima apertura; revisione di 3 esperti e un giudice. |
| **2026.12.62** | Impostazioni riordinate (Backup in cima, «Usa su più dispositivi», AI in fondo), «Gruppi» al posto di «Macrocategorie», sotto-limiti nei gruppi con budget, scorciatoie da tastiera sul computer, Analisi e Piani più corti con parti richiudibili; revisione di 3 esperti e un giudice (ricorrenti non più sovrascritte, avvisi del gruppo, totali Excel, testo grande). |
| **2026.12.61** | Revisione con 7 esperti in confronto e un giudice: sincronizzazione che non cancella più i dati con «Annulla», copie d'emergenza unite, ripristino con allegati, avviso a spazio pieno, frasi veloci con quantità («pizza 4 persone 60»), date impossibili rifiutate, numeri coerenti tra Home, domande ed Excel, avvisi più giusti, accessibilità sul telefono |
| **2026.12.60** | Revisione con 5 esperti: due schede e salvataggi senza perdite, importazione e azzeramento annullabili per 7 giorni, categoria non più persa in modifica, tastierino sempre visibile, frasi veloci e domande capite meglio, avvisi più giusti, «In programma» nei Movimenti, accessibilità (tabelle dei grafici, testo grande, contrasto) |
| **2026.12.59** | Revisione con 7 esperti: niente perdita di dati (salvataggi, due schede, backup vecchi), esempi riconosciuti con certezza, tasto Indietro, avvisi più precisi, grafici e accessibilità |
| **2026.12.58** | Spese annuali da accantonare, abbonamenti nuovi, obiettivi realistici, correzioni dalla revisione (categoria proposta, esempi, mese nei Movimenti) |
| **2026.12.57** | Spese fuori dal solito, budget che si adattano, il mese in una frase, confronto versamenti nel mutuo |
| **2026.12.56** | Avvio più veloce: codice in app.js, già compilato dal telefono a ogni apertura |
| **2026.12.55** | Analisi: medie anche in «Entrate e spese» e «Categorie mese per mese» |
| **2026.12.54** | Analisi: media del risparmio mensile nel grafico «Quanto hai risparmiato» |
| **2026.12.53** | Mutui: controllo della rata della banca sulla rata attuale |
| **2026.12.52** | Mutui: debito residuo allineato a quello della banca, controllo della rata più preciso |
| **2026.12.51** | Apertura istantanea anche con poco segnale, aggiornamenti scaricati in sottofondo |
| **2026.12.50** | Grafico del totale sui conti, avviso per abbonamenti e spese fisse che costano di più |
| **2026.12.49** | Ottimizzazione: ricerca, Home, Movimenti, Impostazioni e Analisi più veloci |
| **2026.12.48** | Mutui: spese di incasso, inizio e fine, versamento di capitale con rata ricalcolata |
| **2026.12.47** | Mutui e prestiti (rata = capitale + interessi, piano, anticipi), Entrata più semplice |
| **2026.12.46** | Recenti, gesti in Movimenti, promemoria serale, intestazione più pulita, più veloce |
| **2026.12.45** | Aggiungi con macro e sottocategorie, Analisi e Piani rinnovati |
| **2026.12.44** | Più veloce: Home, cambio mese e grafici |
| **2026.12.43** | Nuova struttura: menu con +, Home con striscia dei giorni, sotto-schede |
| **2026.12.42** | Avviso «più del solito» coerente con la stagione |
| **2026.12.41** | Importi nascosti anche nel punteggio salute, impostazioni della sfida più ordinate, Dashboard più veloce |
| **2026.12.40** | Previsioni stagionali, punteggio «Salute delle tue finanze», sfida «giorni senza spese extra» |
| **2026.12.39** | Privacy: spese di esempio inventate per i nuovi utenti; le vecchie vengono sostituite in automatico dove non ci sono altri dati |
| 2026.12.38 | Dividi: spesa pagata tutta da un'altra persona per te (sua parte 0), messaggi di errore più chiari |
| 2026.12.37 | Apertura rapida anche con segnale debole (massimo 3 s di attesa della rete); avvisi e Dashboard più veloci |
| 2026.12.36 | Controllo di coerenza dei conti: riepilogo del mese in corso e confronto annuale sullo stesso periodo, ricorrenti in arrivo con regola unica, aggiornamento automatico dopo mezzanotte |
| 2026.12.35 | Media al giorno e confronto col mese prima calcolati allo stesso modo in Dashboard, Grafici e Riepilogo; le spese con data futura non li alterano |
| 2026.12.34 | «Media al giorno» calcolata su tutto lo speso (con la media senza spese fisse in piccolo); mutuo e affitto riconosciuti come fissi già dal primo mese |
| 2026.12.33 | Riepilogo del mese come immagine; «Condividi l’app» con codice QR; spese fisse inserite a mano (mutuo, affitto) escluse da medie e proiezioni; colori più leggibili |
| 2026.12.32 | Corretto l'avviso sul budget del Mutuo: le spese mensili uniche (mutuo, affitto…) non vengono più moltiplicate né contate due volte |
| 2026.12.31 | Previsione dei budget più realistica a inizio mese (una spesa sola non viene moltiplicata per tutto il mese); avviso più chiaro |
| 2026.12.30 | Dopo la lettura di uno scontrino: ✓ se il totale è confermato, ⚠ con le altre cifre lette se va controllato |
| 2026.12.29 | Scontrini letti meglio: il totale è confrontato con pagamento e somma degli articoli; ignorate righe come «TOTALE SPESE SANITARIE»; date con il mese in lettere |
| 2026.12.28 | Corretto: categorie che dopo la sincronizzazione perdevano la macrocategoria e finivano in «Altre categorie»; avviso in Dashboard con «Collega» per sistemarle |
| 2026.12.27 | Selezione multipla dei movimenti (categoria, conto, etichetta, data, duplica, elimina); pannello «Personalizza la Home» con riquadri nuovi: Ultimi movimenti, Budget in evidenza, Torta delle spese |
| 2026.12.26 | AI gratuita e facoltativa (spenta di base) per scontrini e cedolini, tutta sul dispositivo; frasi veloci e dettatura; pagina «Oggi» per la schermata Home; archivio documenti con scadenze; importi nascosti; statistiche per negozio |
| 2026.12.25 | Riquadri spostabili e nascondibili in ogni scheda (trascinando o con le frecce), ordine per dispositivo |
| 2026.12.24 | Importazione del tuo Excel delle spese (un foglio per mese o un elenco), note delle celle, stipendi e budget, domande quando l'app ha un dubbio |
| 2026.12.23 | Conti e contanti, chi deve a chi (spese divise), eventi ed etichette, confronto annuale per macrocategoria, scorciatoie dall'icona e Condividi verso l'app, Dashboard più ordinata, guida aggiornata |
| 2026.12.22 | Macrocategoria Salute, creazione delle tue macrocategorie con scelta delle sottocategorie, suggerimenti per farmacia, dentista e analisi |
| 2026.12.21 | Correzioni: macrocategorie non più doppie con la sincronizzazione, Annulla organizzazione su tutti i dispositivi, pulsanti in alto sicuri durante l'apertura |
| 2026.12.20 | Macrocategorie con sottocategorie e budget proprio, organizzazione guidata, grafici, riepilogo ed Excel per macrocategoria |
| 2026.12.19 | Nuovo logo e icone, logo e nome a scelta, stili pronti, sfondi, riquadri, caratteri, tema Nero, Dashboard personalizzabile |
| 2026.12.18 | Spese frequenti a un tocco, controllo spese strane, previsione per categoria, avvisi e consigli di risparmio |
| 2026.12.17 | Guida completa in PDF, raggiungibile anche dall'app (Dati → Versione e aggiornamenti) |
| 2026.12.16 | Scadenze in arrivo + calendario del telefono, riepilogo di fine mese in PDF, ricerca più veloce |
| 2026.12.15 | "Oggi puoi spendere", domande in italiano, bollette PDF, backup automatico in una cartella |
| 2026.12.14 | Ottimizzazione: Excel 2× più veloce e senza blocchi, import 3× più veloce, niente salti all'apertura, contrasto migliore |
| 2026.12.13 | Blocco con PIN e impronta / Face ID; profili separati sullo stesso dispositivo |
| 2026.12.12 | Importazione movimenti dalla banca, categoria suggerita, obiettivi di risparmio, avviso backup più intelligente |
| 2026.12.11 | Scheda Grafici con 6 grafici interattivi; "Inizia da zero" per i nuovi utenti |
| 2026.12.10 | Avviso "non sincronizzato" e collegamento del telefono con codice QR |
| 2026.12.9 | Avvio protetto: schermata di caricamento, motivo esatto degli errori con "Riprova", mai dati di esempio al posto dei tuoi |
| 2026.12.8 | Niente blocchi con le foto degli scontrini; protezione dal doppio tocco; sezione Diagnostica |
| 2026.12.7 | L'app si apre subito anche con rete lenta o filtrata |
| 2026.12.6 | Avviso "Installa" ben visibile in cima alla Dashboard |
| 2026.12.5 | Pulsante Excel sempre visibile; Excel con indice, anni, budget, ricorrenti e cedolini |
| 2026.12.4 | Scheda Calendario e cursore per scorrere i giorni |
| 2026.12.3 | Prima pubblicazione: sincronizzazione continua, aggiornamenti automatici |
