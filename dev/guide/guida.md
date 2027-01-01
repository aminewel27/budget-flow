<!--
Sorgente della «Guida completa» di Budget Flow. Si trasforma in guide/Guida_completa.pdf con: node dev/guide/build.js
Regole di scrittura (vedi dev/README.md):
  # N Titolo            capitolo (pagina nuova)          ## Titolo        sottotitolo
  1. testo              passo numerato (cerchio viola)   n) testo         elenco numerato semplice
  - testo               punto elenco                     > testo          riquadro viola   >! testo  riquadro arancione
  | a | b |             tabella (prima riga = intestazione)
  ? a | b               esempi su due colonne
  !(file) didascalia    immagine a destra del testo      !!(file) didascalia   immagine a tutta larghezza
  **grassetto**   {{Pulsante}}   `tasto o testo`
  Le righe che iniziano con due spazi continuano la riga sopra.
Solo dati inventati nelle immagini e negli esempi.
-->

# 1 Le schede dell'app
Sul telefono il menu è in basso: **Home**, **Movimenti**, il pulsante **＋** al centro per aggiungere, **Analisi** e **Piani**. Le **Impostazioni** si aprono con la rotella ⚙ in alto a destra; lì trovi anche il tema e lo spostamento dei riquadri, per lasciare più spazio in alto. Sul computer tutto è nel menu a sinistra.

| Scheda | A cosa serve |
| **Home** | Quanto ti resta nel mese, la striscia colorata dei giorni, quanto puoi spendere oggi, avvisi e consigli, scadenze, ultimi movimenti e i riquadri che scegli tu. |
| **＋ Aggiungi** | Si apre un pannello dal basso con l'aggiunta rapida: importo, nota, categoria, scontrino, bolletta, voce, ricorrenza, divisione con altri. |
| **Movimenti** | In alto scegli **Lista** (tutte le spese ed entrate, ricerca, domande, importazione dalla banca) o **Calendario** (il mese giorno per giorno, con le spese previste). |
| **Analisi** | In alto scegli **Domande** (tre risposte: budget, dove risparmiare, confronto con l'anno scorso), **Grafici** (sei grafici per mese, anno o 12 mesi) o **Anno** (tabella dei 12 mesi, stipendi, cedolini, confronto con l'anno prima, eventi). Dal menu Analisi si apre su Domande; se passi a Grafici o Anno, il menu ti riporta lì finché non chiudi l'app. |
| **Piani** | Quanto puoi spendere al giorno restando nei budget, budget dei gruppi e sottocategorie, i prossimi 30 giorni (entrate, uscite e saldo previsti), obiettivi di risparmio con la data d'arrivo, spese ricorrenti, mutui e prestiti. |
| **Impostazioni** | In ordine di importanza: **backup** per primo, poi uso su più dispositivi, sicurezza, conti, banca, documenti, Excel, aspetto, spazio, versione e, in fondo, l'AI facoltativa. Un indice in alto porta a ogni sezione. |

# 2 Primi passi
1. **Apri l'app** all'indirizzo `aminewel27.github.io/budget-flow` (o con il codice QR in copertina).
2. **Installala**, così ha la sua icona e funziona anche offline (con segnale debole si apre comunque entro pochi secondi dalla copia salvata sul telefono):
- **Android** (Chrome): tocca {{Installa}} nella scheda che compare in basso, oppure menu ⋮ → **Installa app**.
- **iPhone** (Safari): pulsante Condividi → **Aggiungi alla schermata Home**.
- **Computer** (Chrome o Edge): icona di installazione nella barra degli indirizzi, oppure il pulsante nella scheda in basso.
3. Per farla installare ad amici e parenti: **Impostazioni → App su telefono e computer → 📲 Condividi l'app**. Compare un **codice QR** da inquadrare, con il link da copiare o mandare. Ognuno ha i suoi dati: le tue spese non vengono condivise.
4. Al primo avvio una **guida rapida** in 4 schermate ti mostra le cose principali (puoi saltarla e rivederla da **Impostazioni → Versione e aggiornamenti → 👋 Guida rapida**, dove trovi prima anche le **ultime novità**, con un pulsante che ti porta alla funzione o all'impostazione). Vedi anche alcune **spese di esempio**: tocca {{Inizia da zero}} nel riquadro "Benvenuto!" per partire con l'app vuota. Se aggiungi subito una spesa o un'entrata tua, gli esempi spariscono da soli (con **Annulla** puoi tenerli). Vengono tolte solo le 8 spese di esempio originali: i tuoi dati non vengono mai toccati. Se hai scelto di tenerle, finché restano nei totali la Home lo ricorda con il pulsante {{Toglile}}.
5. Sul telefono il tasto **Indietro** chiude la finestra aperta (come ✕ o Esc: quello che non hai salvato non viene salvato) e il pannello «Aggiungi»; dalle altre schede ti riporta alla Home.
6. Scrivi lo **stipendio del mese** nel campo della Home (riquadro «Il mese giorno per giorno», sotto il riquadro blu): serve per il saldo e il risparmio. Per sapere quanto puoi spendere ogni giorno metti i **budget** in Piani (capitolo 4).
7. Se usi l'app anche su un altro dispositivo, collega la **sincronizzazione** (capitolo 17).

> **Aggiornamenti.** Quando esce una nuova versione compare la scheda **"Nuova versione disponibile"**: tocca {{Aggiorna ora}}. I tuoi dati restano dove sono. L'app si apre subito dalla copia salvata sul telefono, anche con poco segnale: la versione nuova si scarica in sottofondo, quindi se non tocchi «Aggiorna ora» la trovi comunque alla prossima apertura. Puoi controllare anche da **Impostazioni → Versione e aggiornamenti → Controlla aggiornamenti**. Se la connessione cade mentre scarica, l'app non si ricarica e scrive «Aggiornamento non completato»: continui con la versione di prima, intera; riprova più tardi.

# 3 La Home
!(home.jpg) Home sul telefono
È la pagina principale e risponde subito alla domanda di ogni giorno: **quanto posso spendere oggi?** Dall'alto verso il basso trovi:
- Il **riquadro blu**, con il **mese** e le frecce ‹ › per cambiarlo ({{Oggi}} torna al mese corrente). Per andare lontano (es. marzo 2023) **tocca il nome del mese**: si apre **Vai a…** con i 12 mesi dell'anno e la spesa di ciascuno; tocca l'anno per scegliere un altro anno, {{Giorno}} per scegliere una data precisa (il puntino indica i giorni con spese). Lo stesso vale per il nome del mese in Movimenti, nel Calendario e in Analisi (Domande, Grafici e Anno: lì si sceglie il mese o l'anno, senza il giorno). Sul computer funziona anche con la tastiera (Invio per aprire, frecce per spostarsi, Esc per chiudere). Nel mese corrente la cifra grande è **Oggi puoi spendere ancora** (capitolo 4); sotto, una frase dice quanto hai già speso oggi e come finirà il mese al ritmo di adesso (es. «Se resti sotto i 51 € al giorno, a fine mese ti avanzano circa 120 €»). Il pulsante **i** accanto alla cifra spiega come è calcolata.
- La **barra del mese**: quanto del disponibile hai già usato («Usati … di …»). La lineetta bianca è **oggi**: se la barra la supera stai spendendo più in fretta del mese; le piccole icone sopra la barra sono le **bollette e le ricorrenti in arrivo** nei giorni in cui scadono (tienici sopra il dito o il mouse per nome e importo).
- Tre caselle: **Entrate** (tocca per cambiare lo stipendio), **Spese** (apre Movimenti) e **Nel mese** (quello che deve ancora arrivare fino a fine mese: ricorrenti ancora da registrare più le spese in programma; il riquadro «In arrivo» più sotto mostra solo i prossimi 7 giorni). Nelle caselle le cifre sopra i mille euro sono arrotondate all'euro; quelle esatte sono nel resto della Home.
- Subito sotto, il riquadro **Il mese giorno per giorno** con la **striscia dei giorni**: una barretta per ogni giorno del mese, colorata dal blu (giorno tranquillo) al rosso (giorno caro) rispetto a quanto spendi di solito in un giorno, senza le spese fisse. I giorni futuri sono tratteggiati e il puntino indica oggi. Tocca una barretta per aprire quel giorno nel calendario.
- **Stipendio del mese**: il campo dove inserirlo, in fondo al riquadro «Il mese giorno per giorno». Questo riquadro si può spostare ({{Sposta i riquadri}} o «Personalizza la Home») ma non nascondere, perché contiene lo stipendio. Lo stipendio si può cambiare anche in Analisi → Anno.
- Se guardi un **altro mese**, o se non hai ancora inserito stipendio, entrate o budget, il riquadro mostra come prima il **saldo del mese** (Ti restano / Speso questo mese) con l'invito a inserire lo stipendio.
- **Aggiunta rapida** di spese ed entrate (capitolo 5), se l'hai fissata nella Home.
- **Com'è andato…?**: nei primi 10 giorni del mese, il riepilogo del mese appena finito (capitolo 15).
- **In arrivo**: le bollette, le rate, gli abbonamenti e le spese in programma dei prossimi 7 giorni, come schede in fila da scorrere; la più vicina (entro 3 giorni) è in rosso con «tra 3 gg» (capitolo 7).
- **Da guardare**: i **2 avvisi più importanti** (budget a rischio, spese strane, consigli), ognuno con i suoi pulsanti; in alto a destra «2 di 13» e in fondo {{Vedi tutti}} per gli altri (capitolo 23).
- Quattro numeri: **Spese del mese**, **Media al giorno** (tutto lo speso fino a oggi diviso i giorni trascorsi; sotto, in piccolo, la media senza spese fisse come mutuo e affitto), **Proiezione fine mese** (stima di quanto avrai speso alla fine del mese), **Rispetto al mese prima** (confronto sullo stesso periodo).
- **Chiedi**: fai una domanda sulle tue spese (capitolo 14).
- **Andamento giornaliero**: un grafico a barre del mese. Tocca una barra per vedere quel giorno.
- **Calendario piccolo** e **Dettaglio giorno** con un cursore per scorrere i giorni.
- **Ripartizione per categoria** con i budget e il pulsante {{Riepilogo del mese}}.
- **Obiettivi di risparmio**, se ne hai creati.
- **I tuoi conti** e **Chi deve a chi**, se li usi (capitoli 24 e 25).

Spegnendo **Oggi puoi spendere** in **✎ Personalizza la Home** il riquadro blu torna a mostrare il saldo del mese come cifra grande. Alcuni riquadri (quattro numeri, andamento, calendario piccolo, ripartizione, Chiedi) partono nascosti per tenere la Home leggera: riattivali in **✎ Personalizza la Home** (capitolo 36). L'ordine si cambia anche con ✥ in alto sul computer, o da **Impostazioni → Aspetto → Sposta o nascondi i riquadri** (capitolo 20).

> Il pulsante **＋** al centro del menu apre l'aggiunta rapida da qualsiasi scheda; si chiude da solo dopo aver aggiunto, con ✕, con `Esc` o toccando fuori. Se preferisci averla fissa nella Home come prima: **✎ Personalizza la Home → Aggiunta rapida fissa nella Home**.

# 4 Oggi puoi spendere
!(oggi.jpg) Quota del giorno
La cifra grande della Home (nel mese corrente) ti dice **quanto puoi spendere oggi** per restare nei tuoi budget fino a fine mese. **Non dipende dallo stipendio.** Si ricalcola ogni giorno: se ieri hai speso poco, oggi hai un po' di più.

## Come viene calcolato
Parte dal **totale dei budget** del mese (la somma dei budget delle categorie) e toglie:
- le **spese fisse** che devono ancora arrivare (bollette, abbonamenti, affitto…);
- la **quota del mese delle spese annuali** (bollo, assicurazione…, capitolo 7);
- le spese già fatte nei giorni precedenti e quelle già inserite con una data futura.

Quello che resta viene diviso per i giorni che mancano alla fine del mese, oggi compreso.

**Esempio.** Budget 1.000 €, spese fisse 250 €, quota annuale 60 €: restano 690 €. In un mese di 30 giorni sono **23 € al giorno**. Il giorno 11, se hai già speso 200 €, restano 490 € per 20 giorni: **24,50 €**.

Da sapere:
- Contano solo le categorie **con un budget**. Se il mutuo non ha un budget, i suoi soldi non sono nel totale e la rata non viene tolta.
- Il pagamento di una **spesa annuale** conta sempre, per intero, nel mese in cui la paghi.
- Gli **obiettivi di risparmio** non cambiano la cifra: li copri con quello che resta fuori dai budget.
- Quando arriva una bolletta già prevista la cifra non cambia: era già tolta.

Il pulsante **i** accanto alla cifra mostra **il conto passo per passo**, con il nome di ogni spesa fissa in arrivo. «Di solito il 12» vuol dire che l'app l'ha riconosciuta dai mesi scorsi: l'hai pagata una volta al mese a cifra quasi uguale, quindi la aspetta anche questo mese. Ti dice anche quanto hai speso in categorie senza budget, se budget e quota annuale superano le entrate del mese, e quanto ti avanza al ritmo di adesso.

!(in_arrivo.jpg) Scadenze dei prossimi 7 giorni
- Se superi la quota, il numero diventa rosso e l'app ti dice a **quanto scende la quota da domani**.
- **Se non hai nessun budget**, il conto parte dalle entrate del mese (stipendio più altre entrate) e toglie anche quanto mettere da parte per gli obiettivi con una scadenza. In questo caso la frase sotto la cifra ti dice quanto ti avanza a fine mese. Senza budget né entrate l'app ti invita a inserirli.
- La cifra di oggi compare solo quando guardi il mese corrente; negli altri mesi il riquadro blu mostra il riepilogo del mese.

# 5 Aggiungere spese ed entrate
!(aggiunta.jpg) Aggiunta rapida
1. Tocca **＋** al centro del menu (sul computer **＋ Aggiungi** in alto a sinistra) e scegli **Spesa** o **Entrata**.
2. Scrivi l'**importo**, grande in alto: sul telefono con il **tastierino** sotto (⌫ cancella, la virgola per i centesimi, es. `12,50`).
3. Tocca un **gruppo** (es. 🚗 Trasporto): sotto compaiono le sue **sottocategorie** (Carburante, Pedaggi…). Tocca quella giusta. Con **＋ Nuova** ne crei una dentro quel gruppo. Se non hai gruppi vedi le categorie più usate e **Tutte**. Più veloce: la riga **Recenti** mostra le ultime 4 sottocategorie che hai scelto, basta un tocco; quando hai abbastanza storico, una riga azzurra sopra suggerisce le categorie **tipiche di quel giorno** (es. «🕘 Di domenica di solito: Pizzeria»; se inserisci spese il giorno stesso, anche per fascia oraria: «Domenica sera di solito…»). Sotto l'importo, una riga discreta dice quanto spendi **di solito** in quella categoria (es. «di solito per Pizzeria spendi 15–30 €»): utile per accorgersi di una cifra sbagliata. Sono solo conteggi delle tue spese, senza IA.
4. Controlla la **data** (di solito è già quella giusta).
5. Scrivi una **nota**, per esempio il nome del negozio: la **categoria si sceglie da sola**. L'app impara dalle spese che hai già inserito (se "Esselunga" era Supermercato, la prossima volta lo propone) e riconosce molti nomi noti (Eni → Carburante, Enel → Bollette…). Se scegli tu la categoria, non la cambia più. Puoi anche saltare il passo 3 e scrivere solo la nota.
6. Premi {{Aggiungi spesa · oggi}} (il pulsante dice anche il giorno scelto).

Per una nuova categoria scegli **＋ Nuova categoria…** nel menu delle categorie.

Il **tastierino** resta sempre intero sopra il pulsante {{Aggiungi}}, anche con il testo grande. Sotto il tastierino trovi data e nota, poi {{Bolletta PDF}}, {{Scatta foto}}, {{Carica foto}} e ✨ AI (se l'hai accesa), {{🏷 Etichetta}} e {{👥 Dividi}}, e in fondo **Ripeti con un tocco**: le tessere grandi delle spese che fai più spesso (capitolo 23). Una tessera con l'importo fisso aggiunge subito la spesa, con **Annulla** nel messaggio in basso.

## Altri dettagli (facoltativi)
- **Pagato con**: se hai creato dei conti, scegli con cosa hai pagato (capitolo 24). L'app ricorda l'ultimo scelto.
- {{🏷 Etichetta}}: raggruppa le spese di un evento, per esempio un viaggio (capitolo 26).
- {{👥 Dividi}}: una spesa divisa con un'altra persona (capitolo 25).

> **Promemoria serale.** In **Impostazioni → Promemoria serale** scegli un'ora (19–23): nei giorni in cui non hai segnato niente l'app ti chiede «Hai speso qualcosa oggi?». Ad app chiusa la notifica arriva su Android con l'app installata sulla schermata Home; altrimenti (e su iPhone) l'avviso compare quando apri l'app. La notifica non mostra mai importi.

> **Avvisi di budget.** Se la categoria ha un budget mensile, quando aggiungi una spesa l'app ti avvisa all'80% e quando lo superi.

## Modificare o eliminare
Tocca un movimento in qualsiasi elenco (Home, Calendario, Movimenti): si apre **Modifica spesa**. Puoi cambiare tutto, aggiungere o sostituire la foto dello scontrino, **eliminare** la spesa oppure premere {{Rendi ricorrente}} per farla ripetere ogni mese.
Sul telefono {{Elimina}}, {{Annulla}} e {{Salva}} restano sempre visibili in basso; gli altri pulsanti si trovano scorrendo la finestra.


## Entrate
Lo **stipendio** va nel campo della Home, nel riquadro «Il mese giorno per giorno» (o in Analisi → Anno). Le **altre entrate** (rimborsi, tredicesima, regali…) si aggiungono con **Entrata** nell'aggiunta rapida: vengono sommate allo stipendio in tutti i calcoli. Toccando **Entrata** il pannello si semplifica: spariscono foto e bollette e compaiono le **entrate frequenti** (es. 💼 Stipendio 1.860 €): un tocco compila descrizione e ultimo importo.

# 6 Scontrini e bollette in PDF
!(bolletta.jpg) Bolletta letta dal PDF
## Foto degli scontrini
- {{Scatta foto}} usa la fotocamera del telefono o la webcam del PC; {{Carica foto}} prende un'immagine dalla galleria o dal computer. Sul PC puoi anche **trascinare** l'immagine nel riquadro o incollarla con `Ctrl` + `V`.
- L'app **legge lo scontrino sul dispositivo**, senza inviarlo a nessuno: compila totale, data e negozio. Il totale viene **controllato con il pagamento** (carta, contanti meno resto) e **con la somma degli articoli**: se una cifra è letta male, le altre fonti la correggono. Se il totale non è confermato compare **⚠ Totale letto una sola volta: controllalo**, con le altre cifre lette. Al primo utilizzo scarica il motore di lettura (serve internet una volta).
- La foto resta allegata alla spesa: tocca la miniatura per vederla. Le foto vengono ridotte e compresse, così l'app resta leggera.

## Bollette in PDF
1. Premi {{Bolletta PDF}} e scegli il file (o trascinalo nel riquadro).
2. L'app legge **importo da pagare, scadenza, fornitore** (Enel, Hera, A2A, Iren, Acea, TIM, Vodafone, WindTre, Fastweb, Iliad…) e **tipo** (luce, gas, acqua, telefono) e propone la categoria Bollette.
3. Come data mette la **scadenza**: cambiala se l'hai pagata in un altro giorno.
4. Premi {{＋ Aggiungi spesa}}. Il PDF resta allegato e si apre toccando la miniatura.

Le bollette scansionate (solo immagine) vengono lette come una foto.

>! Controlla sempre i dati letti prima di aggiungere: con scontrini sbiaditi o bollette insolite qualche numero può sfuggire.

# 7 Spese ricorrenti e scadenze
!(calendario_ics.jpg) Aggiungi al calendario
## Spese ricorrenti
Mutuo, affitto, bollette fisse, abbonamenti: impostale una volta e l'app le registra da sola ogni mese.
1. Vai in **Piani → Spese ricorrenti** e tocca {{＋ Nuova spesa ricorrente}}.
2. Indica importo, **giorno del mese**, categoria, nota, **dal mese** e, se serve, **fino al mese**.
3. Premi {{Aggiungi ricorrente}}.

Nei mesi più corti una spesa del giorno 31 cade l'ultimo giorno del mese. Ogni spesa generata si può modificare o eliminare come le altre. In alternativa usa **Rendi ricorrente** su una spesa esistente.

Se restringi il periodo di una ricorrente, le spese dei mesi tolti spariscono; se poi lo riallarghi, tornano. Quelle che hai eliminato tu a mano no.

## Spese annuali (bollo, assicurazione…)
Paghi l'assicurazione tutta insieme, ma ti dura un anno. In **Piani → Spese annuali** la scrivi una volta: la spesa esce per intero nel mese in cui la paghi, poi l'app ti dice quanto **tenere da parte ogni mese** per recuperarla entro la scadenza.

**Esempio.** A novembre 2026 paghi 600 € e la scadenza è novembre 2027. A novembre 2026 escono tutti i 600 €. Da dicembre 2026 a novembre 2027 tieni da parte 600 ÷ 12 = **50 € al mese**. A novembre 2027 hai recuperato i 600 € e il conto finisce lì.
1. Tocca {{＋ Aggiungi}} e scrivi **nome** (es. Assicurazione auto), **importo** (es. 600), **data della spesa** (quando l'hai pagata) e **scadenza** con mese e anno (proposta un anno dopo).
2. L'app divide l'importo sui **mesi tra la data della spesa e la scadenza**. Il conto si vede nella finestra mentre compili.
3. **Rinnovo** parte da **No, finisce alla scadenza**. Scegli «Sì» solo se vuoi che la stessa quota ricominci da sola alla scadenza.
4. (Facoltativo) In **Già recuperato €** scrivi quanto hai già tenuto da parte: vuoto = lo calcola l'app, una quota per ogni mese passato; **0** = niente, e l'app divide sui mesi che restano.
5. Scegli la **categoria** (vuota = come il nome; se non c'è, viene creata) e premi {{Salva}}.

> La spesa va segnata anche nei **Movimenti**, se non c'è già: la finestra delle spese annuali non la aggiunge.

Dove vedi il recupero:
- **Piani**: per ogni spesa quanto hai recuperato (barra), la quota al mese e quanti mesi mancano; in alto il totale di tutte. Quando ha finito dice «✓ Recuperata».
- **Home**: la riga «📅 Spese annuali», con la quota del mese e il totale recuperato. Toccala per aprire Piani.
- **Riepilogo del mese**: la quota e «Rimasto dopo l'accantonamento».
- **Analisi → Anno**: colonna «Accantonato» (scorri la tabella di lato).
- **Excel**: foglio «Spese annuali».

Cosa cambia nel resto dell'app:
- **Oggi puoi spendere** toglie sempre la quota del mese, con o senza stipendio.
- La quota è denaro ancora sul tuo conto: non viene mai contata tra le spese.
- Alla scadenza l'app non ti chiede di pagare niente e non prevede nessun pagamento.
- Nei **Movimenti** la spesa da cui parte il conto ha 📅.
- Se la spesa è collegata (vedi sotto) e ne correggi la data nei Movimenti, il conto la segue. Segue anche l'importo, se era uguale a quello della spesa annuale.
- Se elimini la spesa dai Movimenti, la spesa annuale resta: toglila da Piani con 🗑.
- Puoi avere al massimo 60 spese annuali.

**L'anno dopo.** Paghi la nuova assicurazione, magari 650 €: aggiungila come **spesa nuova** col suo importo. Esce per intero nel suo mese e si recupera nei mesi dopo. Quella vecchia resta «✓ Recuperata»: puoi eliminarla quando vuoi.

**Se avevi scelto il rinnovo.** Per spegnerlo tocca ✎ e rimetti **No**: la quota continua fino alla fine del periodo in corso, poi finisce. Se aggiungi la spesa nuova con lo stesso nome e la stessa categoria, l'app spegne da sola il rinnovo di quella vecchia.

**Spesa già segnata nei Movimenti.** Non serve riscriverla:
1. Apri la spesa e premi {{📅 Spesa annuale}}, oppure in **Movimenti** tieni premuto per selezionarne una o più e premi {{📅 Annuale}}.
2. La finestra è già compilata: nome (dalla nota), importo, categoria, **data della spesa** e **scadenza un anno dopo**. Controlla e premi {{Salva}}; con più spese selezionate le finestre arrivano una dopo l'altra ({{Annulla}} salta quella).
3. La spesa resta com'è ed è **collegata** alla spesa annuale.

> Dai a queste spese una categoria **senza budget mensile**: altrimenti nel mese in cui paghi il budget risulta superato. Con ✎ modifichi, con 🗑 elimini (le spese già segnate restano).

## In arrivo nei prossimi 7 giorni
Nella Home il riquadro **In arrivo** mostra, come schede in fila da scorrere, le spese ricorrenti e quelle con data futura dei prossimi 7 giorni, con il totale. La più vicina (entro 3 giorni) è in rosso con «tra N gg». Le stesse scadenze del mese compaiono come piccole icone sulla **barra del mese** del riquadro blu e, in Movimenti, nella sezione **In programma**.

## Scadenze nel calendario del telefono
1. Nel riquadro **In arrivo** premi {{📅 Aggiungi al calendario}}.
2. Scegli il periodo (3, 6 o 12 mesi) e il promemoria: il giorno prima alle 18, la mattina stessa alle 9, o nessuno.
3. Premi {{Crea il file}} e apri il file scaricato: il calendario chiede di aggiungere gli eventi.

> **iPhone**: il file si apre direttamente in Calendario. **Android**: se il telefono non lo apre, importalo da Google Calendar sul computer (Impostazioni → Importa); su Google Calendar conviene importarlo una volta sola.

# 8 Importare dalla banca o dal tuo Excel
!(excel_dubbi.jpg) Il tuo Excel: i dubbi in alto
Invece di inserire le spese una per una puoi caricare l'elenco dei movimenti dell'home banking oppure **il foglio Excel delle spese che tenevi già**.
1. In **Impostazioni → Importa dalla banca o dal tuo Excel** premi {{Scegli il file}}, oppure trascina il file nel riquadro.
2. L'app riconosce da sola il tipo di file, propone una **categoria** per ogni spesa e salta quello che hai già inserito.
3. Se ha dei **dubbi** li trovi in alto, nel riquadro viola: ha già scelto la risposta più probabile, tu controlla e cambia se serve.
4. Controlla l'elenco, poi premi {{Importa}}. Subito dopo compare **Annulla**, se cambi idea.

## Che file posso caricare
- **Lista movimenti della banca** in Excel (.xlsx) o CSV: Intesa Sanpaolo, UniCredit, Poste, BPER, Fineco, N26, Revolut, Hype e molte altre.
- **Il tuo Excel con un foglio per mese**: le voci (affitto, bollette, cibo…) in riga e i giorni da 1 a 31 in colonna. L'app legge il mese dal nome del foglio, gli importi anche se scritti come formule (`=6+3,8*2`), lo **stipendio** e i **budget**. I fogli di riepilogo vengono saltati.
- **Il tuo Excel a elenco**: data, descrizione, importo ed eventualmente categoria, anche su più fogli.

> **Le note delle celle contano.** Se su una cella hai scritto una nota (es. "Spesa Lidl"), diventa la nota della spesa e aiuta a scegliere la sottocategoria. Se la nota elenca più importi che fanno il totale ("12 € cinema / 8,5 € popcorn"), la cella diventa più spese separate.

!(banca.jpg) Movimenti della banca
## Quando l'app ti chiede
- Una voce che non conosce (es. "Palestra"): dove metterla, oppure crearne una categoria nuova.
- Due stipendi diversi nello stesso mese, o uno diverso da quello già nell'app.
- Se usare i budget del file, cosa fare delle scritte nei giorni (es. "Trasferta"), se aggiornare spese cambiate nel file.
- Per la banca: un negozio sconosciuto che compare più volte.

Le risposte vengono **ricordate**: la prossima volta che carichi il file aggiornato l'app non te le richiede e importa solo le spese nuove. Le spese già inserite a mano (stesso importo, stessa data) sono segnate "Forse già inserita". Un file .xls vecchio va prima salvato come .xlsx; il PDF dell'estratto conto non si può importare.

Se alcune righe hanno una data che non esiste (es. 12/28/2025, con il mese prima del giorno), l'app le salta e ti dice quante sono: scarica di nuovo il file con le date giorno/mese/anno.

# 9 Calendario
!(calendario.jpg) Scheda Calendario
- La griglia mostra il mese: più un giorno è colorato, più hai speso. In verde le entrate; con il bordo tratteggiato le spese ricorrenti previste nei giorni futuri.
- Tocca un giorno per vederne il dettaglio a destra (sul telefono sotto): spese, entrate e totale.
- Scorri i giorni con il cursore, con le frecce ‹ ›, con il dito sul riquadro del giorno o, sul PC, con le frecce della tastiera.
- Cambia mese con le frecce in alto o scorrendo la griglia; tocca il nome del mese per saltare a un mese o a un giorno qualsiasi; {{Oggi}} torna a oggi.
- {{Aggiungi in questo giorno}} apre l'aggiunta rapida con quella data già impostata.

# 10 Analisi: Domande e Grafici
## Domande
Aprendo **Analisi** trovi **Domande**: in alto il mese (cambialo con le frecce, o tocca il nome del mese per sceglierne un altro) e tre caselle con le risposte brevi; tocca una casella per andare alla risposta completa. Tutti i numeri vengono dai tuoi dati e dagli stessi calcoli che l'app usa negli avvisi e in Piani.
n) **Sto rispettando i budget?** Una barra per ogni budget (gruppi, e categorie con un budget fuori dai gruppi): la parte piena è lo speso, il **tratteggio** arriva alla previsione di fine mese e la **tacca nera** è dove dovresti essere oggi (budget × giorni passati). Sotto una frase: «In linea · 120 € disponibili, 11 € al giorno», «Rallenta: al massimo 3 € al giorno per restare in 150 €» (la stessa cifra degli avvisi della Home) o «Superato di 20 €». Se il limite lo superano solo spese con data futura, la frase è «A rischio: le spese in programma lo superano di…»: «Superato» vuol dire che l'hai già speso. Tocca un budget per vederne le spese in **Movimenti**; {{Cambia i budget in Piani}} porta ai budget. Nei mesi passati vedi solo se l'hai rispettato e quanto è avanzato. Un budget **senza spese nel mese** non compare (resta nel conto «x su y» e in Piani; una riga sotto dice quanti sono), a meno che le spese già in programma lo facciano superare.
n) **Dove posso risparmiare?** Le categorie che questo mese vanno oltre il tuo solito (la media dei 3 mesi prima, tenendo conto della stagione), con quanto prevedi di spendere, quanto spendi di solito, quante spese hai fatto e quanto risparmieresti tornando al solito. Sotto, se ci sono: abbonamenti che costano di più, spese insolite e l'elenco degli abbonamenti. Tocca una voce per vederne le spese (o l'elenco delle ricorrenti). Servono almeno 2 mesi di spese; nei primi 6 giorni del mese il confronto non c'è ancora.
n) **Come va rispetto all'anno scorso?** Quanto hai speso dal 1° gennaio a oggi rispetto allo stesso giorno dell'anno prima (gli stessi totali della scheda Anno), una barra per mese (verde = speso meno, rossa = di più; il mese in corso fino a oggi) e i gruppi che sono cambiati di più (solo quelli con spese quest'anno). {{Apri il confronto dell'anno}} porta alla scheda Anno.

In fondo **Dove vanno i soldi** del mese: tocca un gruppo per vederne le spese. Con pochi dati ogni domanda dice cosa manca invece di restare vuota. In tutta la scheda Analisi (Domande, Grafici e Anno) compaiono **solo i gruppi e le categorie con una spesa nel periodo**: quelli a 0 € non si vedono (i totali restano gli stessi). Nel confronto della scheda Anno una riga sotto l'elenco dice quante voci senza spese quest'anno non compaiono e quanto valevano l'anno prima. Sul computer le domande stanno su due colonne.

## Grafici
!(analisi.jpg) Analisi: com'è andato il mese
In alto scegli il periodo: **Mese**, **Anno** o **12 mesi**, e scorri con le frecce. Per saltare lontano tocca il titolo: con **Mese** si apre la scelta del mese (e dell'anno), con **Anno** l'elenco degli anni. «Ultimi 12 mesi» finisce sempre oggi e non ha frecce né scelta. Sotto trovi un riepilogo (speso, entrate, risparmiato, media al giorno, confronto, categoria principale).

Poi il riquadro principale: una frase che dice com'è andata (es. «Finora il 12% in meno di novembre allo stesso giorno»; per l'anno quanto hai risparmiato), un grafico con la spesa del mese giorno per giorno e, tratteggiato, il mese prima; sotto **Dove vanno i soldi**, una barra per ogni gruppo. Tocca una barra per vedere quelle spese in **Movimenti**: vedi solo il periodo scelto (il mese, l'anno o gli ultimi 12 mesi), con lo stesso totale della barra; {{Mostra tutto l'archivio}} le mostra tutte.

Più in basso ci sono sei grafici:
n) **Ripartizione delle spese**: le categorie in un grafico ad anello, con importi e percentuali.
n) **Spesa accumulata**: come cresce la spesa nel periodo, confrontata con il periodo prima (e con le entrate del mese).
n) **Entrate e spese** mese per mese, con due linee tratteggiate: la media delle entrate (verde) e la media delle spese (viola).
n) **Quanto hai risparmiato** ogni mese: verde se hai risparmiato, rosso se hai speso più delle entrate. La linea tratteggiata è la media al mese, scritta sotto il grafico: conta solo i mesi già finiti con entrate inserite, quindi il mese in corso non la abbassa. Tutte le medie dei grafici seguono la stessa regola: contano solo i mesi già finiti.
n) **Spesa media per giorno della settimana**: i giorni in cui spendi di più (senza le spese fisse come mutuo e affitto).
n) **Categorie mese per mese**: le 5 categorie principali nel tempo, con la linea tratteggiata della media delle spese al mese.

Per tenere la pagina corta, gli ultimi tre grafici partono chiusi: tocca il titolo o ▾ per aprirli, ▴ per richiuderli. L'app ricorda la scelta su questo dispositivo.

> Passa il mouse o tocca un grafico per vedere gli importi esatti. Toccando due volte un mese (un clic sul PC) lo apri nella Home. Sotto i grafici, **Vedi i numeri in tabella** mostra gli stessi importi in una tabella (comoda anche con il lettore di schermo); toccando un mese lo apri nella Home.

!!(grafici_pc.jpg) Grafici sul computer

# 11 Budget, gruppi e categorie
Le spese sono organizzate in **gruppi**, ognuno con le sue **sottocategorie**. Per esempio **Trasporto** contiene Carburante, Biglietti treno e bus, Pedaggi, Parcheggio e Manutenzione auto.

| Gruppo | Sottocategorie già pronte |
| 🛒 Spesa | Supermercato, Macellaio, Panetteria, Frutta e verdura |
| 🚗 Trasporto | Carburante, Biglietti treno e bus, Pedaggi, Parcheggio, Manutenzione auto |
| 💡 Bollette | Luce, Gas, Acqua, Internet e telefono, Spese condominiali |
| 🍽️ Cena fuori | Ristorante, Pizzeria, Aperitivi, Bar e caffè, Cibo a domicilio |
| 💊 Salute | Visite mediche, Medicinali, Analisi ed esami, Dentista |
| ✨ Altre spese | Tutto quello che non rientra nelle altre |

!(piani_budget.jpg) Piani: i budget del mese
## Budget
In cima a **Piani** c'è **Budget di dicembre** (il mese in corso). Per prima cosa una cifra: **quanto puoi ancora spendere al giorno restando nei budget**, da domani a fine mese. È lo stesso calcolo della quota «da domani» di «Oggi puoi spendere»: la somma dei budget meno quanto hai già speso in quelle categorie (oggi compreso), le spese già in programma e le ricorrenti in arrivo e la quota delle spese annuali, divisa per i giorni da domani a fine mese (l'ultimo giorno del mese: quanto resta per oggi). È la stessa regola delle righe dei budget, quindi con un solo budget e senza spese annuali le due cifre coincidono; un budget già superato abbassa la cifra.

Poi, per ogni budget, la stessa barra di Analisi › Domande: speso, tratteggio fino alla previsione di fine mese, tacca nera di dove dovresti essere oggi, e una frase («In linea…», «Rallenta: al massimo…», «A rischio…» se lo superano solo spese con data futura, «Superato di…»). Tocca **Modifica** per andare ai budget.

## Prossimi 30 giorni
Sotto i budget trovi cosa arriva nei prossimi 30 giorni: spese ricorrenti, spese ed entrate inserite con una data futura, spese fisse che inserisci a mano ogni mese (es. affitto) e non sono ancora arrivate, rate di mutui e prestiti (se in quel mese non c'è già una spesa o una ricorrente dello stesso importo, anche pagata in un altro giorno) e lo **stipendio** dei mesi che iniziano nel periodo, solo se l'hai già scritto nel campo Stipendio di quel mese (l'app lo conta al 1° del mese). Lo stipendio non viene mai stimato: se non è inserito non compare, e un'entrata futura che hai già registrato conta nel giorno in cui l'hai messa. Tre caselle con entrate e uscite previste e, se hai inserito i tuoi **conti** (Impostazioni › Conti), il **punto più basso** del saldo con un grafico a gradini; senza conti vedi la differenza tra entrate e uscite e un pulsante per aggiungere un conto. Sotto, l'elenco delle voci: tocca una spesa in programma per modificarla.

Sul computer Piani è su due colonne: budget a sinistra, prossimi 30 giorni e obiettivi a destra; il resto sotto, a tutta larghezza. Se con **Sposta i riquadri** cambi l'ordine, a destra restano solo i riquadri che metti subito dopo i budget; gli altri vanno a tutta larghezza nell'ordine che hai scelto.

Più sotto, in **Categorie e budget mensili**, scrivi il budget mensile di ogni gruppo (vuoto = nessun limite). La barra diventa arancione dall'80% e rossa oltre il 100%; sotto c'è la previsione di fine mese. Con ▼ apri il gruppo e puoi dare anche a una sottocategoria un **sotto-limite**: è un limite in più dentro il budget del gruppo, ti avvisa quando lo superi ma non si somma (non riduce due volte quanto puoi spendere). Un sotto-limite superato compare anche nel riepilogo in cima a Piani, nel riepilogo del mese e tra i consigli della Home. Nell'Excel il foglio Budget lo indica nella colonna «Tipo», lo lascia fuori dal totale ed elenca anche i budget dei gruppi con il totale complessivo, lo stesso dell'app.

## Riporto del budget al mese dopo
Per le spese che cambiano molto da un mese all'altro (bollette che arrivano ogni due mesi, spese impreviste) puoi far passare al mese dopo quello che non hai usato. Si sceglie **per ogni categoria o gruppo** con un budget.
1. In **Categorie e budget mensili** tocca **↻** accanto al budget.
2. Scegli **Solo avanzo** (l'avanzo si aggiunge al mese dopo; se superi, il mese dopo riparte dal budget pieno) oppure **Avanzo e sforamento** (anche quello che superi passa al mese dopo, che avrà meno).
3. In **Al massimo** scegli quanto può accumularsi: da 1 a 12 mesi di budget (di solito 3).

Esempio: Bollette con 60 € al mese e «Solo avanzo». A gennaio non arriva niente (avanzo 60 €), a febbraio la bolletta da 115 €: il budget di febbraio è 60 + 60 = 120 €, quindi resti in linea, e passano 5 € a marzo.
- Il riporto vale dal mese in cui lo attivi e **si azzera ogni gennaio**.
- Il budget del mese con il riporto compare in Piani, nella Home, in «Oggi puoi spendere», nel riepilogo del mese, negli avvisi, nella chiusura del mese e in Salute finanziaria; sotto il budget vedi «↻ +65 € di riporto dai mesi prima». Il pulsante ↻ è colorato quando il riporto è acceso.
- Se cambi o togli un budget per sbaglio, premi {{Annulla}} nel messaggio in basso.
- Toccando di nuovo ↻ cambi scelta o premi {{Spegni il riporto}}. I sotto-limiti dentro un gruppo non hanno riporto; il file Excel mostra il budget mensile senza riporto.

!(gruppo.jpg) Creare un gruppo
## Creare e modificare i gruppi
1. Premi {{＋ Nuovo gruppo}} (per cambiarne uno, tocca la sua matita ✎).
2. Scrivi nome e budget, scegli simbolo e colore. Se esiste già una categoria senza gruppo con lo stesso nome, viene messa subito nel gruppo.
3. In **Sottocategorie** tocca quelle che vuoi mettere dentro (accanto a ognuna vedi dove si trova adesso). In **Aggiungi nuove sottocategorie** scrivi quelle nuove separate da una virgola, es. `Veterinario, Cibo per animali`.
4. Premi {{Salva}}. Le spese della sottocategoria passano al nuovo gruppo in tutti i periodi: in Analisi (Mese, Anno, 12 mesi) il gruppo di prima scende e quello nuovo sale.
- ↑ ↓ cambiano l'ordine; **＋ Sottocategoria** aggiunge una voce.
- Eliminando un gruppo le sottocategorie e le spese restano e passano in "Altre categorie".
- Tocca l'icona di una sottocategoria per cambiarne colore e simbolo o spostarla in un altro gruppo; ✎ la rinomina, 🗑 la elimina (le spese vanno dove scegli tu).
- Se rinomini una categoria con il nome di un'altra che cambia solo per maiuscole o spazi (es. «extra» in «Extra»), l'app propone di **unirle**: le spese finiscono tutte nella stessa.

In Movimenti puoi filtrare un gruppo intero, es. "Trasporto (tutto)".

> **Categorie che tornano.** Una categoria che ha ancora spese compare sempre tra le sottocategorie, anche se era stata eliminata o rinominata su un altro dispositivo, o se arriva da un backup: l'app la rimette nell'elenco e te lo dice con un messaggio, così puoi spostarla nel gruppo giusto. Se una categoria senza gruppo ha lo stesso nome di un gruppo (es. «Altre spese»), in Analisi compare a parte come **«Altre spese (senza gruppo)»** e non si somma al gruppo.

# 12 Obiettivi di risparmio
!(obiettivi.jpg) Obiettivi di risparmio
1. In **Piani → Obiettivi di risparmio** premi {{＋ Nuovo obiettivo}}.
2. Scrivi nome (es. "Vacanza in Grecia"), quanto ti serve, la scadenza (facoltativa) e quanto hai già messo da parte.
3. Ogni volta che metti da parte dei soldi premi {{＋ Versa}}; se li usi, **− Preleva**.

Sotto c'è anche un **consiglio realistico**: l'app confronta quanto serve al mese con quanto risparmi di solito (ultimi 3 mesi). Se la scadenza è troppo vicina ti dice quando ci arriveresti davvero; se ce la fai, quale parte del risparmio serve; senza scadenza, quando ci arrivi mettendo da parte circa il 30% del risparmio.

Per ogni obiettivo vedi la percentuale raggiunta e quanto mettere da parte al mese per arrivare in tempo. Senza scadenza, l'app stima in quanti mesi ci arrivi al ritmo attuale. La riga 🗓️ dice **quando ci arrivi** al ritmo dei versamenti degli ultimi 3 mesi (es. «A questo ritmo (100 € al mese) arrivi a settembre 2027») e, se c'è una scadenza, se arrivi in tempo o dopo. Quando lo raggiungi compare 🎉. I versamenti degli obiettivi con scadenza vengono tenuti da parte nel calcolo di "Oggi puoi spendere"; gli obiettivi compaiono anche nella Home e nel file Excel.

# 13 Anno, stipendi e cedolini
!(anno_confronto.jpg) Confronto per gruppo
- Cambia anno con le frecce, oppure tocca l'anno per scegliere dall'elenco degli anni ({{Anno in corso}} torna all'anno di oggi).
- La tabella mostra i 12 mesi dell'anno: spese, stipendio, altre entrate, quanto è rimasto e la percentuale di risparmio, con il totale dell'anno.
- Gli **stipendi** si possono scrivere o correggere direttamente nella tabella.
- {{Allega PDF}} salva il **cedolino** di ogni mese; **Apri** lo mostra. I cedolini sono inclusi nel backup e nella sincronizzazione.
- Tocca il nome di un mese per aprirlo nella Home.
- Sotto, il grafico confronta ogni mese con lo stesso mese dell'anno prima, con il totale e la differenza da inizio anno.
- **Dove spendi di più o di meno**: ogni gruppo confrontato con lo stesso periodo dell'anno prima (per l'anno in corso, dal 1° gennaio a oggi), in euro e in percentuale, con la sottocategoria che ha pesato di più. Esempio: "Trasporto +276 € (+15%), soprattutto Carburante".
- **Eventi ed etichette**: quanto ti è costato ogni evento (capitolo 26).

!(anno_eventi.jpg) Eventi ed etichette

!!(anno_pc.jpg) Scheda Anno sul computer

# 14 Movimenti: cerca e chiedi
!(domanda.jpg) Risposta a una domanda
**Movimenti → Lista** elenca spese ed entrate del mese scelto con le frecce ‹ › in alto (o toccando il nome del mese), divise per giorno (nello stesso giorno l'ultima spesa aggiunta o modificata è in cima, come in «Ultimi movimenti» della Home), 150 alla volta (**Mostra altri** per continuare).
- In alto la **ricerca** e una fila di **pastiglie**: la prima è il periodo che stai guardando (il mese, il periodo arrivato da Analisi o «Tutto l'archivio» durante una ricerca) e mostra tutto; {{Spese}}, {{Entrate}} e {{In programma}} mostrano solo quel tipo di movimenti dentro lo stesso periodo (ritocca la pastiglia per tornare a tutto). Quando torni in Movimenti da un'altra scheda si riparte da tutto. L'ultima pastiglia è il **menu delle categorie**: filtra per gruppo, categoria o solo entrate in tutto l'archivio, come prima.
- Tre caselle: **Spese**, **Altre entrate** (le entrate registrate come movimenti: rimborsi, regali…; lo stipendio è nella Home) e **Media/giorno** (spese fino a oggi diviso i giorni trascorsi; con un periodo da Analisi, i giorni del periodo; nella ricerca in tutto l'archivio la casella conta i movimenti). Sotto, il riepilogo con il numero di movimenti e le cifre esatte; poi {{☑ Seleziona}}, {{Excel}} e {{Importa dalla banca}}.
- Ogni giorno ha il suo totale (in verde le entrate, in grigio le spese) e una **barretta** che mostra quanto quel giorno è stato caro rispetto agli altri dell'elenco.
- I movimenti con data futura stanno in alto, sotto **In programma**, in una cornice tratteggiata insieme alle **ricorrenti in arrivo** di questo mese (che si registrano da sole il giorno giusto e non contano nei totali finché non arrivano). La sezione è chiusa e mostra quante voci sono e il totale; toccala per aprirla (l'app ricorda la scelta).
- Se arrivi qui toccando una barra di **Analisi**, vedi solo il periodo di quella barra, con {{Mostra tutto l'archivio}} in cima.

## Gesti col dito (telefono)
- **Scorri a sinistra** un movimento per eliminarlo: compare l'avviso con **Annulla** se ci hai ripensato.
- **Scorri a destra** per aprirlo e modificarlo.
- Se lo scorrimento è corto non succede niente. Funziona anche nel calendario e negli ultimi movimenti della Home.
- Sul computer apri il movimento con un clic.

## Cercare
Scrivi una parola, una data (`12/11`) o un importo (`12,50`): la ricerca guarda in tutto l'archivio.

## Fare domande
Puoi scrivere una **domanda in italiano**, qui o nel riquadro **Chiedi** della Home. L'app risponde con il totale, il confronto con il periodo precedente, un grafico mese per mese e l'elenco dei movimenti. Funziona senza internet. Alcuni esempi:
? quanto ho speso al bar quest'anno? | spese Amazon di ottobre
? dove ho speso di più quest'anno? | spesa più cara del mese scorso
? quante volte sono andato al bar a marzo | benzina negli ultimi 3 mesi
? quanto ho risparmiato quest'anno? | media mensile supermercato 2025
? spese dal 1/11 al 15/11 | quanto ho incassato l'anno scorso?

Riconosce periodi (oggi, ieri, questa settimana, questo mese, mese scorso, i nomi dei mesi, anni, "ultimi 3 mesi", "dal … al …"), le tue categorie, parole come benzina o farmacia, e i nomi dei negozi che compaiono nelle tue note. Sotto la risposta vedi come ha interpretato la domanda; **✕ Nuova ricerca** ricomincia.

# 15 Riepilogo del mese
!(riepilogo.jpg) Riepilogo di novembre
In cima al riepilogo c'è **il mese in una frase**: com'è andato rispetto alla tua media (quanto hai risparmiato in più o in meno del solito) e in quali categorie hai speso meno o di più del solito. La stessa frase compare nella Home all'inizio del mese.

Nei primi 10 giorni di ogni mese la Home mostra **"Com'è andato …?"**: tocca {{Chiudi il mese}} (vedi sotto). Puoi aprire il riepilogo di qualsiasi mese anche con **Riepilogo del mese** (Home, riquadro delle categorie) e scorrere i mesi con le frecce.

Se apri il riepilogo del **mese in corso**, conta solo le spese fatte finora (quelle con data futura no) e le confronta con lo stesso periodo del mese prima: per esempio dal 1 al 7 dicembre contro dal 1 al 7 novembre.

Il riepilogo contiene:
- speso, entrate e risparmiato, con il confronto sul mese prima e sulla media dei 6 mesi precedenti;
- spese fisse e variabili e la media al giorno;
- **In breve**: le differenze più importanti, per esempio "Supermercato −45 € rispetto al mese prima" o "25 giorni senza spese variabili";
- dove sono andati i soldi, categoria per categoria;
- budget rispettati (es. "4 su 5"), budget superati e spesa più grande (escluse quelle fisse).

Le **spese fisse** sono le ricorrenti e anche quelle che inserisci a mano ogni mese con lo stesso importo, come mutuo, affitto o assicurazione: non vengono contate nella media al giorno.

!(chiusura.jpg) Chiusura del mese: i budget del mese nuovo
## Chiudere il mese
Con {{Chiudi il mese}}, sotto il riepilogo del mese finito compare **Budget di ‹mese nuovo›**: una riga per ogni budget, con quanto hai speso il mese prima e il budget di adesso nel campo.
- Se un budget è superato da 3 mesi o usato poco da 3 mesi, accanto trovi una **proposta** (✎): tocca **Usa …** per metterla nel campo, oppure {{Usa tutte le proposte}}. Nessun budget cambia se non lo scegli tu. I budget cambiati da poco non ricevono proposte.
- Sotto vedi il **totale dei budget** del mese nuovo confrontato con le entrate.
- Premi {{✓ Conferma e chiudi il mese}}: il pulsante dice quanti budget cambiano. Nel messaggio c'è **Annulla** se ci ripensi.
- **Più tardi** lascia la proposta nella Home fino al giorno 10; la ✕ la nasconde fino al mese dopo. Puoi chiudere il mese anche dal riepilogo del mese appena finito.
- Il riepilogo di un mese chiuso ricorda i budget che avevi allora, anche se poi li cambi. Il mese chiuso vale su tutti i dispositivi sincronizzati.

## Condividerlo come immagine
Premi {{🖼 Immagine}}: l'app crea un'immagine del riepilogo (speso, entrate, risparmio, categorie principali, budget rispettati). Sul telefono si apre il pannello **Condividi** (WhatsApp, Foto…), sul computer viene scaricata.

## Salvarlo in PDF
Premi {{PDF}}: si apre la finestra di stampa con il solo riepilogo. Scegli **Salva come PDF** (sul telefono: Stampa → Salva come PDF, oppure Condividi). Utile da archiviare o mandare a qualcuno.

# 16 Excel completo
Il pulsante **Excel** in alto (o **Impostazioni → Scarica Excel completo**, o **Analisi → Anno**) crea un vero file **.xlsx** che si apre con Excel, LibreOffice, Google Fogli e Numbers. Con molti dati la preparazione richiede qualche secondo e l'avanzamento è mostrato in basso. Il file si chiama con la data del giorno, per esempio **Budget Flow 2026-12-20.xlsx**.

Il file si apre sulla **Dashboard**: tessere del mese e dell'anno (speso, entrate, risparmio, budget usato, mese più caro), le 8 categorie principali, il budget del mese e 4 grafici. **Anno e mese si scelgono qui**, dai menu nelle due celle gialle in alto: Riepilogo, Categorie, Gruppi e Budget seguono la stessa scelta. Il file usa i colori dell'app, si stampa bene (ogni foglio largo una pagina, intestazioni ripetute, la Dashboard in una pagina sola) e in ogni foglio «← Indice» riporta all'indice.

Il file contiene:
- **Dashboard** con il quadro a colpo d'occhio, tutto calcolato con formule;
- **Indice** con i totali generali (calcolati), una legenda «come si usa», i collegamenti a tutti i fogli e i mesi in una griglia anno × mese;
- **Riepilogo** dei 12 mesi dell'anno scelto, con 3 grafici;
- **Anni**: confronto anno per anno;
- **Categorie** mese per mese, con mappa di colore e grafico a barre;
- **Budget** (è anche l'elenco delle categorie: scrivi budget e gruppo nelle celle gialle; mostra il mese scelto nella Dashboard; lo speso dei 12 mesi prima è nelle colonne J-U, chiuse: si aprono col «+» sopra le colonne), **Gruppi** (con grafico), **Ricorrenti** (con stato e costo annuo), **Obiettivi** e **Versamenti obiettivi**, **Stipendi** e **Cedolini**;
- **Conti** (saldo di oggi calcolato), **Spostamenti** e **Debiti** (chi deve a chi), se li usi;
- **Mutui e prestiti** e un **Piano** per ognuno, rata per rata, calcolato dai dati del contratto (celle gialle): cambi tasso, durata o un versamento e il piano si ricalcola;
- **Prossimi 30 giorni**: uscite ed entrate previste e saldo giorno per giorno;
- **Movimenti**: tutte le spese ed entrate in una tabella con filtri e menu a tendina (tipo, categoria, conto);
- un foglio per ogni mese, con elenco, stato del budget (OK, attenzione, superato), grafico e collegamenti al mese prima e dopo.

## Come lavorarci
È un file in cui lavorare: i dati si scrivono in pochi fogli e **tutto il resto è formula**.
- **Dove scrivi**: Movimenti, Stipendi, Budget (colonne B e H), Ricorrenti, Conti, Spostamenti, Debiti, Versamenti obiettivi e le celle gialle dei Piani.
- **Una spesa nuova**: scrivila nella prima riga vuota in fondo a Movimenti (data, tipo, categoria, importo; un rimborso è una spesa con il meno). Dashboard, Riepilogo, Categorie, Budget, Conti, il foglio del mese e i grafici si aggiornano da soli.
- **Tieni Movimenti in ordine di data**: l'elenco dei fogli dei mesi lo richiede. Se non lo è, i fogli dei mesi lo segnalano in rosso (i totali restano giusti).
- **Una categoria nuova**: scrivila in una riga libera del foglio Budget, così compare nei menu a tendina.
- **Righe a zero**: in Categorie, Budget e Gruppi le voci senza spese nell'anno o nel mese scelto restano (servono per scrivere budget e per i menu a tendina) ma sono in **grigio chiaro** con «–» al posto di 0,00 €; i grafici non scrivono «0 €». Cambiando anno o mese nella Dashboard, o scrivendo una spesa, tornano nere da sole.
- **Un conto rinominato**: cambia il nome anche negli altri fogli (cerca e sostituisci), perché i fogli si collegano per nome.

Con **Esporta CSV** ottieni un file semplice con tutti i movimenti; se lo reimporti, note, rimborsi ed etichette tornano come erano (il conto solo se esiste già con lo stesso nome).

!!(excel_pc.jpg) Impostazioni → Scarica i tuoi dati in Excel (computer)

# 17 Usa su più dispositivi (sincronizzazione)
!(sync.jpg) Impostazioni → Usa su più dispositivi
Per avere gli stessi dati su telefono e PC, collega la sincronizzazione su ogni dispositivo. I dati vengono salvati in un archivio privato (un "Gist segreto") del tuo account **GitHub** gratuito, **cifrati con una passphrase** prima di partire: né GitHub né altri possono leggerli.

## Sul primo dispositivo (meglio il PC)
1. Accedi a GitHub o crea un account gratuito.
2. In **Impostazioni → Usa su più dispositivi** tocca **Crea un token**: scegli una scadenza (consigliato **1 anno**), lascia solo il permesso **gist**, premi **Generate token** e copia il codice che inizia con `ghp_`. Viene mostrato una volta sola. Quando scade l'app te lo dice: lo cambi in un minuto con {{Cambia token}} (vedi sotto).
3. Incollalo nell'app, scegli una **passphrase** di almeno **12 caratteri** (meglio 3-4 parole a caso, per esempio «matita fiume lampada verde») e premi {{Collega}}. Scrivila da qualche parte al sicuro: senza passphrase i dati del cloud non si aprono.

## Sugli altri dispositivi (codice QR + codice di collegamento)
Il codice QR è **cifrato**: da solo, anche fotografato, non serve a nessuno. Per collegare servono tre cose che non stanno mai sullo schermo insieme: il QR, un **codice di collegamento** di 12 caratteri e la tua **passphrase** (che non è mai nel QR).
1. Sul dispositivo già collegato premi {{Collega un altro dispositivo}}. Il QR è **sfocato**: tienilo premuto (dito, mouse o barra spaziatrice) mentre lo inquadri con il telefono.
2. Premi {{Avanti: mostra il codice}}: il QR sparisce e compare il codice, per esempio `K7QM-4WZP-T9HC`, valido **10 minuti** (poi {{Nuovo codice}}).
3. Sul telefono si apre **Collega questo dispositivo**: scrivi il codice (maiuscole, minuscole e trattini non contano) e la passphrase, poi premi {{Collega}}. Senza QR puoi usare {{Copia il link}} e mandarti il link: il codice non è nel link, va sempre scritto a mano.
4. Se il telefono ha il PIN attivo, la finestra compare subito dopo lo sblocco.
- Codice sbagliato più volte: l'app fa aspettare (30 secondi, poi 1, 2, 4… minuti).
- Se il codice porta a un cloud **vuoto** l'app non si collega («per sicurezza non mi collego»): un codice vero viene sempre da un tuo dispositivo già sincronizzato. Usa solo codici mostrati dal tuo dispositivo; se l'hai appena collegato premi prima **⟳ Sincronizza ora** lì.
- I codici QR delle versioni precedenti (che contenevano il token in chiaro) non sono più accettati: se ne avevi mostrato o mandato uno, premi {{Cambia token}} una volta.
- Non fotografare il codice e non mandarlo insieme al link: le pagine web non possono impedire gli screenshot.

Dopo il collegamento: se il dispositivo ha già spese sue, l'app chiede cosa fare: **Unisci** (consigliato) tiene tutto; **Sostituisci con il cloud…** chiede una seconda conferma e salva prima una copia («Ripristina i dati di prima», per 7 giorni); **Non collegare** (o chiudere la finestra) non tocca nulla.

Da quel momento le modifiche partono pochi secondi dopo e arrivano sugli altri dispositivi in circa 20 secondi mentre l'app è aperta. Senza connessione restano in attesa (☁ ⏳) e partono da sole appena torni online. Se un dispositivo ha rinominato o eliminato una categoria mentre l'altro la usava ancora, le spese non si perdono: la categoria resta visibile in Piani su tutti e due.

## Cambiare il token
In **Usa su più dispositivi → Sicurezza della sincronizzazione** premi {{Cambia token}} e incolla un token nuovo creato su GitHub. L'app lo prova, lo salva e lo mette **cifrato** nel cloud: gli altri dispositivi lo prendono da soli alla prossima sincronizzazione. Poi **revoca il vecchio token** su GitHub (Settings → Developer settings → Tokens): da quel momento i vecchi codici QR non servono più a nulla. Usalo quando il token scade, se hai mostrato un codice a qualcuno o se perdi un dispositivo.

## Rinnovare la cifratura
Se pensi che qualcuno conosca la tua passphrase, premi {{Rinnova la cifratura…}}: scegli una passphrase nuova (almeno 12 caratteri; puoi anche incollare un token nuovo). L'app crea un cloud nuovo, ci ricarica dati e allegati, **controlla che si rileggano** e solo alla fine elimina il vecchio. Se qualcosa va storto non cambia nulla. Gli altri dispositivi mostrano un messaggio: premi **Scollega** e ricollegali con un nuovo codice QR e la nuova passphrase; le loro modifiche non ancora inviate non si perdono.

>! **Importante.** Se dimentichi la passphrase i dati nel cloud non sono recuperabili (restano però sui dispositivi e nei backup). Chi ottiene QR **e** codice può avere il token (non le spese): in quel caso premi {{Cambia token}} e revoca il vecchio.

# 18 Blocco con PIN e profili
!(pin.jpg) Schermata di blocco
## Blocco dell'app
1. In **Impostazioni → Sicurezza** premi {{Attiva il blocco con PIN}}, scegli un PIN da 4 a 6 cifre e ripetilo.
2. Se il dispositivo lo permette, attiva **Sblocca con impronta / Face ID** (su Windows: Windows Hello). L'app usa il sensore del dispositivo e non vede né salva la tua impronta o il tuo volto. Su iPhone può comparire la richiesta di salvare una "passkey": conferma.
3. In **Blocca dopo** scegli dopo quanto tempo fuori dall'app chiedere di nuovo il PIN: subito, 1, 5 o 15 minuti, oppure 1 ora.
- **Blocco per inattività**: se l'app resta aperta senza tocchi né tasti (per esempio il PC lasciato acceso), si blocca da sola dopo lo stesso tempo, ma mai prima di 5 minuti, per non interrompere chi sta leggendo un grafico.
- Con l'app bloccata nella pagina non resta nessun importo, nota o nome: anche la modalità lettura o la traduzione del browser non vedono nulla. Le finestre e i link aperti mentre è bloccata (per esempio il link di collegamento del telefono) aspettano lo sblocco.
- Uscendo dall'app il contenuto viene coperto subito, così non si vede nell'elenco delle app aperte. Sul PC il lucchetto in alto (o **Blocca adesso**) blocca l'app all'istante, anche nelle altre schede aperte.
- Dopo 5 PIN sbagliati l'app aspetta 30 secondi, e l'attesa raddoppia a ogni errore.
- Il blocco va attivato su ogni dispositivo.
- Il PIN è uno **schermo di riservatezza**: impedisce di vedere le spese a chi prende in mano il dispositivo, ma non cifra i dati salvati. Tieni bloccato anche il telefono o il PC.
- Con la modalità privata attiva, nell'elenco delle app aperte la schermata appare sfocata.

>! **PIN dimenticato?** Non si può recuperare: l'unico modo per rientrare è cancellare i dati da quel dispositivo (**PIN dimenticato?** nella schermata di blocco). Con la sincronizzazione attiva poi recuperi tutto ricollegandoti con token e passphrase.

## Cosa è protetto e cosa no
| Cosa | Protetto? |
| Spese nel cloud (GitHub) | Sì: cifrate con la passphrase, GitHub non le legge |
| Codice QR e link di collegamento | Sì: cifrati, servono anche il codice e la passphrase |
| App bloccata con il PIN | Sì per chi prende in mano il dispositivo: nella pagina non resta nulla |
| Backup scaricato con password | Sì: senza password non si apre |
| Dati salvati sul telefono o sul PC | **No**: il PIN non li cifra. Chi usa gli strumenti per sviluppatori su un dispositivo sbloccato li può leggere. Tieni il blocco schermo del telefono e del PC |
| Altri siti pubblicati con lo **stesso account** GitHub Pages | **No**: tutte le pagine `tuonome.github.io/…` sono per il browser lo stesso sito e possono leggere i dati salvati di Budget Flow. Non pubblicare altri siti (soprattutto copiati da altri) con l'account che usi per Budget Flow, oppure usa un account solo per l'app |
| File **Excel** e **CSV** | **No**: sono in chiaro, non mandarli a nessuno e non lasciarli in cartelle condivise |
| Backup «senza password» e backup automatico nella cartella del PC | **No**: in chiaro |

## Profili
Se più persone usano lo stesso telefono o PC, in **Impostazioni → Profili** premi {{＋ Nuovo profilo}}. Ogni profilo ha spese, sincronizzazione, aspetto e PIN separati e parte vuoto. Con più profili, in alto compare l'iniziale di chi sta usando l'app: toccala per cambiare profilo. Puoi farlo anche dalla schermata del PIN. Imposta un PIN su ogni profilo che vuoi tenere privato.

# 19 Backup, spazio e ripristino
## Backup manuale
- In **Impostazioni → Backup e ripristino**: **Backup completo** scarica un file .json con tutti i dati, le foto e i PDF; **Backup leggero** esclude le foto ed è molto più piccolo.
- **Backup protetto da password** (proposto ogni volta): scrivi una password di almeno 8 caratteri (meglio 3-4 parole a caso), due volte, e premi {{Scarica protetto}}. Il file (`…_protetto.json`) si apre solo dall'app con quella password: puoi tenerlo su Drive o mandarlo per e-mail senza che altri vedano le spese. **Se dimentichi la password il file non si apre più**: scrivila in un posto sicuro. {{Scarica senza password}} crea il file in chiaro come prima.
- In alto il badge indica quando hai fatto l'ultimo backup; toccalo per farne uno subito. Con la sincronizzazione attiva i dati hanno già una copia cifrata nel cloud, quindi l'avviso compare solo ogni 90 giorni.
- **Importa backup** ripristina un file di backup: se è protetto chiede la password (se è sbagliata puoi riprovare, i dati non cambiano); poi chiede conferma prima di sostituire i dati attuali. Con la sincronizzazione attiva, la sostituzione vale anche per gli altri dispositivi, e le categorie del backup restano anche dopo la sincronizzazione.
- Anche i backup vecchi o scritti a mano vengono letti: date come «5/3/2019» o «2019-3-5» e importi come «12,50» sono riconosciuti.
- Se il browser non riesce a salvare (spazio pieno o archivio bloccato), l'app te lo dice e tiene una copia di riserva; se anche quella non riesce compare una barra rossa fissa **Modifiche NON salvate** finché il salvataggio non torna a funzionare: scarica subito un backup. Se hai Budget Flow aperto in due schede, le modifiche fatte in entrambe vengono unite.

## Backup automatico in una cartella (PC)
Con Chrome o Edge sul computer l'app salva da sola una copia completa in una cartella che scegli tu, anche una sincronizzata con Google Drive o OneDrive.
1. Premi **Scegli la cartella** e la frequenza (ogni giorno o ogni settimana). Ci arrivi anche dal promemoria del backup con {{Salva da solo ogni settimana}}, o dall'ultimo passo della guida rapida.
2. Quando il browser chiede il permesso scegli **Consenti sempre**.

Vengono tenuti gli ultimi 12 file. Questi file **non** sono protetti da password (l'app non può chiederla a ogni salvataggio): scegli una cartella solo tua. Se il browser chiede di nuovo il permesso, compare un avviso con {{Salva il backup}}: basta un tocco. Sul telefono questa funzione non è disponibile: lì la sincronizzazione tiene la copia nel cloud.

!!(backup_auto.jpg) Backup automatico sul computer

## Spazio e allegati
- **Qualità delle foto**: Risparmio, Normale o Alta, per le nuove foto degli scontrini.
- **Ottimizza le foto già salvate**: le ricomprime con la qualità scelta (i PDF non vengono toccati).
- **Libera spazio**: toglie da questo dispositivo le foto più vecchie del periodo scelto. Con la sincronizzazione restano nel cloud e si riscaricano quando le apri: prima l'app controlla che ci siano davvero e senza connessione non toglie niente; senza, vengono eliminate (fai prima un backup completo).

## Altri strumenti in Impostazioni
- **Controllo importi sospetti**: trova importi molto più alti del solito per la loro categoria, per correggere errori di battitura.
- **Diagnostica**: se qualcosa non funziona, **Copia rapporto** e mandalo a chi ti aiuta. Non contiene le tue spese.
- **Zona pericolosa**: ripartire dai dati di esempio o svuotare tutto. Fai prima un backup. Per 7 giorni puoi tornare indietro con **↩ Ripristina i dati del…** (vale anche dopo un'importazione), foto e cedolini compresi. Se il browser non riesce a salvare questa copia, l'app propone di scaricare prima un backup.

# 20 Aspetto
!(aspetto.jpg) Impostazioni → Aspetto
In **Impostazioni → Aspetto** puoi cambiare quasi tutto. Le modifiche si vedono subito; **Ripristina predefinito** torna all'aspetto originale.

## Leggibilità
In cima trovi **Dimensione del testo** (piccolo, normale, grande, molto grande) e **Tema**: le due scelte che aiutano di più a leggere bene.

## Stili pronti
Un tocco cambia insieme colori, sfondo, riquadri, angoli e carattere: **Predefinito, Oceano, Foresta, Tramonto, Lavanda, Minimal, Notte**. Poi puoi ritoccare ogni dettaglio.

## Logo e nome
- **Logo**: scegli tra Moneta felice, Salvadanaio, Moneta, Portafoglio, Crescita, Germoglio e Classico, oppure **Carica immagine** per usare una tua foto o un disegno. Prende i colori dell'app e compare in alto, nella schermata di blocco e nella scheda del browser.
- **Nome in alto**: puoi chiamarla come vuoi (es. "I miei conti") e cambiare il sottotitolo.

L'icona sulla schermata Home del telefono e sul desktop resta quella ufficiale (la Moneta felice): i sistemi non permettono di cambiarla da dentro l'app.

## Colori e forme
- **Tema** (sul telefono si cambia solo qui; sul computer anche con l'icona in alto): automatico, chiaro, scuro o **nero** (nero vero, ideale per gli schermi OLED e di sera).
- **Colore principale** e **secondo colore** della sfumatura: dalla tavolozza o qualsiasi colore con il selettore arcobaleno.
- **Sfondo** (immagine, tinta unita, sfumato, puntini, quadretti), **stile dei riquadri** (ombra, bordo, piatto, vetro), **carattere** (moderno, sistema, arrotondato, elegante), riquadro del saldo, angoli, icone delle categorie.

## Interfaccia (solo questo dispositivo)
- **Densità** e **animazioni**.
- **Scorciatoie da tastiera** sul computer (capitolo 27).
- **Barra delle schede** sul telefono: icone e nomi, oppure solo icone.
- **Scheda all'apertura**: per esempio Movimenti invece della Home.
- **Sposta i riquadri**: in Home, Grafici, Anno, Piani e Impostazioni premi ✥ in alto (sul computer); sul telefono vai in **Impostazioni → Aspetto → Sposta o nascondi i riquadri** e scegli la scheda. Ogni riquadro mostra una maniglia viola: tienila premuta e trascina il riquadro dove vuoi, oppure usa ↑ ↓. Con **Nascondi** togli quelli che non usi (restano sbiaditi finché sei in modifica, così puoi farli ricomparire). Premi **Fine**; **Ordine iniziale** rimette tutto com'era. L'ordine vale solo per quel dispositivo, così telefono e PC possono essere diversi.
- **Home**: le stesse scelte anche come elenco, con le frecce ↑ ↓ (l'aggiunta rapida resta sempre visibile).

**Immagine e vetro**
- **Sfondo → Immagine**: un paesaggio a tutto schermo, montagne di giorno col tema chiaro e di notte con la luna col tema scuro. Segue i colori che scegli, funziona senza rete e non compare nelle stampe. È già attiva se non hai mai scelto l'aspetto; per toglierla scegli un altro sfondo.
- **Riquadro del saldo → Vetro**: lascia vedere l'immagine dietro alla cifra di oggi. «Sfumato», «Pieno» e «Chiaro» funzionano come prima.
- **Stile dei riquadri → Vetro**: riquadri leggermente trasparenti; barre e finestre sfocano quello che hanno dietro. Con «Animazioni spente» barre e finestre diventano piene; se nel telefono hai ridotto la trasparenza diventa pieno tutto.
- **Predefinito** e **Ripristina l'aspetto** riportano immagine e vetro. Se li avevi premuti prima della versione 2026.12.84, l'app tiene l'aspetto di allora: per avere l'immagine premi **Predefinito**.

Colori, logo, nome, sfondo, riquadri e carattere sono uguali su tutti i tuoi dispositivi (si sincronizzano); il resto vale solo per il dispositivo che stai usando. Il pulsante in alto a destra cambia al volo il tema.

# 21 Condividere l'app con altri
Puoi mandare a chiunque l'indirizzo `aminewel27.github.io/budget-flow`: **nessuno vedrà le tue informazioni**. Le spese restano sul dispositivo di chi le inserisce; chi apre il link trova un'app vuota, tutta sua.
- La sincronizzazione è personale: ognuno usa il proprio account GitHub e la propria passphrase.
- Non dare mai a nessuno il tuo token, la tua passphrase, il codice di collegamento o il codice QR di "Collega un altro dispositivo" (il QR da solo non basta, ma non serve a nessun altro).
- Sullo stesso dispositivo usate **profili** separati, ognuno con il suo PIN (capitolo 18).

# 22 Problemi e soluzioni
| Problema | Soluzione |
| Le spese del telefono non compaiono sul PC | In alto deve esserci ☁ ✓ su entrambi. Se vedi ☁ ✗ non sincronizzato, collega la sincronizzazione (capitolo 17) con lo stesso token e la stessa passphrase. Premi **⟳ Sincronizza ora** per forzare. |
| «Token GitHub non valido, revocato o scaduto» | Il token è scaduto o l’hai revocato: in **Usa su più dispositivi → Sicurezza della sincronizzazione** premi {{Cambia token}} e incolla un token nuovo. Gli altri dispositivi lo prendono da soli (anche se hai revocato il vecchio prima). Finché c'è l'errore l'app riprova sempre più di rado (fino a ogni 5 minuti); una modifica, **⟳ Sincronizza ora** o il ritorno sull'app riprovano subito. |
| «Codice sbagliato» o «codice scaduto» collegando il telefono | Il codice vale 10 minuti e va scritto uguale a quello che vedi sull’altro dispositivo dopo {{Avanti: mostra il codice}}. Se è scaduto premi {{Nuovo codice}} e inquadra il nuovo QR. |
| "Passphrase errata" collegando un dispositivo | Deve essere identica a quella del primo dispositivo, maiuscole e spazi compresi. |
| Vedo una versione vecchia | Impostazioni → Controlla aggiornamenti → **Aggiorna ora**. Se compare «Aggiornamento non completato» la connessione è debole: riprova con un segnale migliore. Se non basta, chiudi l'app dalle app recenti e riaprila. |
| «Rinnova la cifratura non era finito» all'apertura | L'app era stata chiusa a metà del rinnovo: è tornata da sola come prima (stesso cloud, stessa passphrase) e ha tolto il cloud nuovo incompleto. Puoi riprovare da Impostazioni. |
| Non trovo "Installa" su Android | Usa Chrome: menu ⋮ → **Installa app** (o Aggiungi a schermata Home → Installa, non "Crea scorciatoia"). |
| Lo scontrino non viene letto | Al primo uso serve internet per scaricare il motore di lettura. Fotografa lo scontrino dritto, intero e ben illuminato. Puoi sempre inserire i dati a mano: la foto resta allegata. |
| La bolletta PDF non viene letta bene | Correggi i campi prima di aggiungere. Se il PDF è una scansione serve internet al primo uso. |
| Il file della banca non viene letto | Scarica la lista movimenti in .xlsx o .csv (non PDF). Un .xls vecchio va salvato come .xlsx. Se le colonne sono sbagliate, correggile in **Colonne del file**. |
| "Oggi puoi spendere" non compare o mostra "—" | Metti almeno un budget (Piani) o inserisci lo stipendio del mese, e guarda il mese corrente. |
| Il file calendario non si apre su Android | Importalo da Google Calendar sul computer: Impostazioni → Importa ed esporta → Importa. |
| Ho dimenticato il PIN | Nella schermata di blocco: **PIN dimenticato?** I dati di quel dispositivo vengono cancellati; con la sincronizzazione li recuperi ricollegandoti. |
| Il backup automatico chiede sempre il permesso | Quando Chrome o Edge lo chiede, scegli **Consenti sempre** (o "Consenti a ogni visita"). |
| Lo spazio del browser è quasi pieno | Impostazioni → Spazio e allegati: ottimizza le foto o libera spazio. Scarica prima un backup completo. |
| Una spesa finisce in "Altre categorie" e il gruppo resta a zero | La categoria non è collegata a un gruppo. Nella Home compare un avviso: tocca **Collega** (o **Scegli io** e scegli il gruppo toccando l'icona della categoria in Piani). |
| In Analisi compare «… (senza gruppo)» | È una categoria senza gruppo che ha lo stesso nome di un gruppo. In Piani apri il gruppo con ✎, tocca la sottocategoria e premi **Salva**. |
| È comparso «Categoria tornata nell'elenco» | Quella categoria ha ancora spese (arrivate da un altro dispositivo o da un backup). Spostala nel gruppo giusto, oppure eliminala scegliendo dove spostare le spese. |
| Qualcosa non funziona | Impostazioni → Diagnostica → **Copia rapporto** e mandalo a chi ti aiuta (non contiene le tue spese). |

# 23 Funzioni intelligenti
Tutte calcolate sul tuo dispositivo, a partire dalle tue spese: niente servizi esterni, niente dati inviati.

!(frequenti.jpg) Spese frequenti
## Spese frequenti a un tocco
Nell'aggiunta rapida, sotto il tastierino nella sezione **Ripeti con un tocco**, compaiono come tessere grandi le spese che fai più spesso (almeno 3 volte negli ultimi 6 mesi). L'ordine cambia in base all'ora e al giorno: il caffè la mattina, la spesa il sabato.
- Se l'importo è sempre lo stesso (es. Bar Centrale 1,50 €), un tocco la **aggiunge** con la data del modulo, con **Annulla** nel messaggio in basso.
- Se l'importo cambia (es. Esselunga ≈ 61 €), il tocco compila nota e categoria: scrivi solo l'importo.
- Tieni premuto un suggerimento (clic destro sul PC) per non vederlo più.

!(spesa_strana.jpg) Avviso prima di salvare
## Controllo delle spese strane
Prima di salvare una spesa l'app ti avvisa se:
- c'è già una spesa uguale nello stesso giorno (stesso importo e stessa categoria o negozio): forse è un **doppione**;
- l'importo è **molto più alto del solito** per quel negozio o quella categoria. Se sembra una virgola dimenticata (130 € invece di 1,30 €) propone {{Correggi in 1,30 €}}.

Scegli **Sì, è giusta** per salvare comunque, oppure **Modifica** per correggere.

## Previsione per categoria
Per ogni categoria con un budget, l'app stima quanto avrai speso a fine mese (quanto hai già speso, più quanto spendi di solito nei giorni che restano secondo i 3 mesi precedenti, più le spese ricorrenti e quelle già previste; più il mese va avanti, più conta il ritmo del mese in corso). Le spese che arrivano una volta al mese (mutuo, affitto, assicurazione) sono contate come un solo pagamento: se è già pagato o già in programma non si aggiunge nulla. Tiene conto della **stagione**: se hai almeno un anno di spese, confronta lo stesso mese degli anni scorsi con i 3 mesi prima. Per esempio, se a dicembre al ristorante spendi di solito il doppio, la previsione di dicembre lo sa, e sotto il budget leggi «a dicembre di solito +100%». La previsione compare in Piani sotto ogni categoria, nel messaggio quando aggiungi una spesa e negli avvisi della Home.

!(avvisi.jpg) Avvisi e consigli
## Da guardare: avvisi e consigli
Nella Home, per il mese corrente, il riquadro **Da guardare** mostra i 2 più importanti ({{Vedi tutti}} per gli altri): prima gli avvisi (budget superati o a rischio, categorie che stanno crescendo) e poi i consigli, ordinati per quanto potresti risparmiare:
- un **mese più caro del solito** in arrivo (regali a dicembre, vacanze ad agosto…): negli ultimi 10 giorni del mese prima e nei primi giorni del mese ti dice quanto spendi in più di solito e per cosa;
- tante **piccole spese** (caffè, snack…) e quanto risparmieresti dimezzandole;
- i tuoi **abbonamenti** e quanto costano all'anno;
- 🗓️ **spese che arrivano una volta l'anno** (bollo, assicurazione, TARI…): se l'anno scorso c'erano nello stesso mese, l'app ti avvisa prima e ti dice quanto mettere da parte al mese; se le hai già programmate, niente avviso;
- 🆕 **abbonamenti nuovi**: il primo pagamento di un servizio (Netflix, Spotify…), utile se era una prova gratuita da disdire; con **Rendila ricorrente** lo aggiungi alle ricorrenti;
- 🧐 **spese fuori dal solito**: una bolletta o un pagamento di solito stabile che questa volta costa molto di più (es. «Enel luce: 95 €, di solito 60 €»), oppure la spesa più grande dell'ultimo anno in una categoria;
- 📏 ✂️ **budget da aggiustare**: se un budget è superato da 3 mesi di fila, o usato molto poco, l'app propone una cifra realistica e con un tocco la imposti;
- 🔺 **quello che costa di più**: un abbonamento o una spesa fissa che per almeno 3 mesi è costata sempre uguale e ora costa di più (es. «Iliad costa di più: da 9,99 € a 11,99 € al mese, 24 € in più l'anno»). Le spese create dalle ricorrenti non contano, perché il loro importo lo decidi tu;
- il **giorno della settimana** in cui spendi molto di più;
- quanto stai **risparmiando** rispetto alle entrate;
- un **fondo emergenze** (con {{Crea l'obiettivo}}) e i **budget suggeriti** per le categorie che pesano di più (con {{Imposta …}}).

Ogni consiglio ha **Non mi interessa**: sparisce per 3 mesi. I consigli compaiono quando hai almeno 2 mesi di spese.

## Salute delle tue finanze
Nella Home un punteggio da 0 a 100, calcolato sugli ultimi 3 mesi completi, ti dice in una frase come vai (es. «72/100: risparmi bene, ma la riserva copre solo 1 mese»). È fatto di 5 voci, ognuna con la sua barra:
- **Quanto risparmi** (30 punti): pieno se metti da parte almeno il 20% delle entrate;
- **Spese fisse** (15): pieno se mutuo, affitto, bollette e abbonamenti sono meno del 50% delle entrate;
- **Riserva per gli imprevisti** (20): i soldi nei tuoi conti e negli obiettivi; pieno se coprono 3 mesi di spese;
- **Budget rispettati** (20) nei mesi scorsi;
- **Debiti** (15): quanto devi ad altre persone in «Chi deve a chi».

Sotto c'è un consiglio sulla voce più debole. Una voce senza dati (niente conti, obiettivi o budget) non abbassa il punteggio.

## Sfida: giorni senza spese extra
Conta i giorni in cui non fai spese non necessarie (ristorante, bar, shopping…). Le spese necessarie (spesa al supermercato, bollette, farmacia, benzina, trasporti…) e quelle fisse non rompono la sfida.
- 🔥 i giorni di fila senza spese extra e il tuo record;
- i 7 pallini della settimana (✓ = giorno senza spese extra) e l'obiettivo settimanale, per esempio 3 giorni;
- 🏅 quante settimane di fila hai raggiunto l'obiettivo.

In **Impostazioni della sfida** scegli l'obiettivo (da 1 a 7 giorni a settimana) e quali categorie sono necessarie.

# 24 Conti e contanti
!(conti_home.jpg) I tuoi conti nella Home
Se vuoi sapere quanto hai sul conto, sulla carta e nel portafoglio, crea i tuoi **conti**. È facoltativo: senza conti l'app funziona come sempre.
1. Vai in **Impostazioni → Conti, contanti e debiti** e premi {{＋ Nuovo conto}}.
2. Scrivi il nome (es. Conto corrente, Carta, Contanti), scegli un simbolo e scrivi il **saldo di oggi**.
3. Quando aggiungi una spesa o un'entrata scegli il conto in **Pagato con** / **Ricevuto su**.

Nella Home il riquadro **I tuoi conti** mostra il saldo di ognuno e il totale. Sotto, un grafico mostra come è cambiato il totale negli ultimi 12 mesi (saldo a fine mese, oggi per il mese in corso) e di quanto è salito o sceso: verde se è salito, rosso se è sceso. Il grafico parte dal mese in cui hai creato il primo conto e compare quando ci sono almeno 3 mesi.

!(conti_gestione.jpg) Gestione dei conti in Impostazioni
- {{⇄ Sposta soldi}}: prelievi al bancomat (dal conto ai contanti), ricariche, giroconti.
- Se il saldo non torna con quello della banca, apri il conto con ✎ e scrivi il saldo vero di oggi: l'app si corregge da lì in poi.
- Eliminando un conto le spese restano, semplicemente non sono più legate a quel conto.
- Conti, spostamenti e debiti sono inclusi nel backup, nella sincronizzazione e nell'Excel (colonna **Conto** del foglio Movimenti).

# 25 Chi deve a chi (spese divise)
!(dividi.jpg) Dividere una spesa
## Una spesa divisa con qualcuno
1. In **Aggiunta rapida** scrivi l'importo totale (es. la pizzeria da 56 €) e premi {{👥 Dividi}}.
2. Scrivi **con chi** (es. Marco). La sua parte è la metà: se è diversa, scrivila.
3. Scegli **Ho pagato io** o **Ha pagato l'altro** e premi {{＋ Aggiungi spesa}}.

Come spesa tua viene contata **solo la tua parte** (28 €), così budget e grafici restano giusti. Il resto finisce in **Chi deve a chi**: "Marco ti deve 28 €", oppure "devi 28 € a Marco" se ha pagato lui.

**Ha pagato tutto un altro per te** (es. Marco ti compra il biglietto del treno da 15,40 €): scrivi 15,40, premi {{👥 Dividi}}, scegli **Ha pagato l'altro** e come sua parte scrivi **0**. La spesa da 15,40 € è tutta tua e in Chi deve a chi compare "devi 15,40 € a Marco".

!(chi_deve.jpg) Chi deve a chi
## Prestiti e debiti
Per un prestito senza spesa (es. "papà mi ha prestato 500 €") premi **＋ Aggiungi** nel riquadro, oppure {{👥 Debito o credito}} in Impostazioni.

## Quando vi restituite i soldi
Premi **Saldato** accanto alla persona (tutto) o alla singola voce. Se usi i conti, scegli su quale conto sono arrivati o da quale sono usciti. Tocca il nome per vedere tutte le voci.

> Se elimini una spesa divisa, sparisce anche il debito collegato (se non era già saldato). "Annulla" li riporta entrambi.

# 26 Eventi ed etichette
!(evento_mov.jpg) Le spese di un evento
Un'**etichetta** raggruppa spese di categorie diverse che appartengono allo stesso evento: un viaggio, un matrimonio, un trasloco, i lavori in casa.
1. In **Aggiunta rapida** premi **🏷 Etichetta** e scrivi il nome, es. `Weekend a Firenze`.
2. L'etichetta **resta attiva** per le spese successive (il pulsante mostra il suo nome): comodo durante il viaggio. Toglila con ✕ quando hai finito.
3. Puoi aggiungerla o toglierla anche dopo, nella finestra **Modifica spesa**.

In **Analisi → Anno → Eventi ed etichette** vedi ogni evento con date, numero di spese e totale. Toccalo per aprire tutte le sue spese in Movimenti, con il riepilogo: totale, spesa al giorno e divisione per gruppo.

Puoi anche cercare direttamente in Movimenti scrivendo **#** seguito dal nome, es. `#weekend a firenze`.

# 27 Scorciatoie e "Condividi"
## Scorciatoie dall'icona
Sul telefono, con l'app installata, **tieni premuta l'icona** di Budget Flow: compaiono **Aggiungi spesa**, **Scatta scontrino**, **Bolletta PDF** e **Oggi** (capitolo 31). L'app si apre già pronta: con "Aggiungi spesa" il cursore è sull'importo, con le altre due il pulsante giusto lampeggia e basta un tocco.

Funziona su Android e sul computer (clic destro sull'icona nella barra delle applicazioni). Su iPhone le scorciatoie dell'icona non sono disponibili per le app web.

## Scorciatoie da tastiera (computer)
Attivale in **Impostazioni → Aspetto → Interfaccia → Scorciatoie da tastiera** (all'inizio sono spente, così non scattano per sbaglio a chi detta a voce o usa un lettore di schermo): `N` nuova spesa, `/` cerca nei movimenti, `←` `→` mese prima e dopo, `1`–`5` Home, Movimenti, Analisi, Piani, Impostazioni, `?` elenco. Non funzionano mentre scrivi in un campo.

## Condividi verso Budget Flow (Android)
Da qualsiasi app (email, WhatsApp, Galleria, File, home banking) usa **Condividi** e scegli **Budget Flow**:

| Cosa condividi | Cosa succede |
| Una bolletta in PDF | Viene letta: importo, scadenza e fornitore (capitolo 6). |
| La foto di uno scontrino | Viene letta e allegata alla spesa. |
| L'estratto conto (.csv, .xlsx) | Si apre l'importazione dalla banca (capitolo 8). |
| Un testo, es. la notifica "Pagamento di 23,40 € presso Esselunga" | L'importo e la nota vengono compilati: controlla e premi **Aggiungi**. |

> Budget Flow compare nell'elenco di "Condividi" solo se l'app è installata (capitolo 2). Su iPhone la condivisione verso le app web non è possibile: usa i pulsanti **Bolletta PDF** e **Carica foto**.

# 28 Intelligenza artificiale (facoltativa)
!(ai_impostazioni.jpg) Impostazioni › Intelligenza artificiale
L'AI di Budget Flow è **gratuita** e **spenta di base**: la accendi solo quando ti serve, e la spegni con un tocco.

## Come accenderla e spegnerla
- **Impostazioni › ✨ AI**: casella **Usa l'AI su questo dispositivo**.
- Più veloce: il pulsante **✨ AI** nell'Aggiunta rapida (colorato = accesa).
- Solo per uno scontrino: se il totale non è confermato da almeno due fonti compare **✨ Leggi meglio con l'AI**. L'AI resta spenta.

La scelta vale per il dispositivo: puoi averla accesa sul PC e spenta sul telefono.

!(ai_scontrino.jpg) Scontrino letto con l'AI
## Cosa fa sugli scontrini
- legge la foto due volte (la seconda con l'immagine ripulita da ombre e carta ingiallita) e tiene i dati più affidabili;
- riconosce le catene (Lidl, Esselunga, Coop, Conad, Eni, Ikea…) anche con lettere lette male;
- elenca gli articoli e controlla che la loro somma dia il totale;
- considera sconti e "contanti meno resto";
- capisce il metodo di pagamento e le date scritte in lettere ("3 dicembre 2026").

> **Privacy**: tutto avviene sul tuo telefono o computer, anche su Android. Nessuno scontrino o cedolino viene inviato a server. Al primo uso si scarica una volta il motore di lettura (circa 10 MB); con **Scarica ora** il motore lo prepari per usarlo anche offline.

Su Chrome recente per computer può esserci un modello AI integrato nel browser: se c'è, lo uso solo per completare un dato mancante, e solo se quel dato compare davvero nel documento letto.

# 29 Cedolini letti dall'AI
!(cedolino.jpg) Conferma dopo la lettura
Con l'AI accesa leggo la busta paga e ti propongo lo stipendio del mese.
n) In **Analisi → Anno** tocca **📄 Leggi un cedolino** (oppure **Allega PDF o foto** su un mese).
n) Scegli il PDF (anche scansionato) o una foto del cedolino.
n) Leggo **netto in busta, lordo, trattenute e mese**; se lordo − trattenute dà il netto vedi "✓ i conti tornano".
n) Controlla mese e netto e premi **Salva**: il cedolino viene allegato al mese giusto e il netto diventa lo stipendio. Con **Solo allegato** lo stipendio non cambia.
- Se il mese ha già uno stipendio, puoi **sostituirlo** o **sommarlo** (utile con tredicesima e quattordicesima, che riconosco).
- Nella tabella compare **netto letto**; i cedolini già allegati si possono leggere con **✨ Leggi**.

>! Ogni azienda impagina il cedolino a modo suo: controlla sempre il netto prima di salvare. Se un dato non viene trovato, lo scrivi tu.

# 30 Frasi veloci e dettatura
Nel campo **Nota** dell'Aggiunta rapida puoi scrivere o dettare la spesa intera, senza AI: bastano regole semplici.

| Scrivi o detta | Risultato |
| `12 euro bar` | 12,00 € · Bar · oggi |
| `ieri 20 euro benzina` | 20,00 € · Benzina · ieri |
| `dodici euro e cinquanta al bar` | 12,50 € (anche i numeri in lettere) |
| `il 5 marzo 30 euro cena` | 30,00 € · Cena · 5 marzo |
| `sabato 45 euro spesa Lidl con la carta` | 45,00 € · Lidl · sabato scorso · pagato con il conto "Carta" |
| `stipendio 1800` | Entrata di 1.800,00 € |
| `2 caffè 2,40 il 15` | 2,40 € (l'importo con i centesimi) · il 15 del mese |
| `pizza 4 persone 60` | 60,00 € (il 4 è una quantità: persone, pizze, biglietti…) |

- Quando esci dal campo (o premi **Aggiungi**) compaiono importo, data e categoria: controlla e conferma. Se nella frase ci sono due numeri e l'app non è sicura, al primo tocco scrive quale importo ha capito: premi di nuovo **Aggiungi** se è giusto, altrimenti correggilo.
- Le date che non esistono (es. «30 febbraio») non vengono accettate.
- Il microfono della tastiera del telefono funziona sempre. Il pulsante 🎤 nel campo compare dove il browser offre la dettatura (Chrome su Android e computer).

La dettatura del pulsante 🎤 usa il riconoscimento vocale del browser, che può richiedere internet. Le regole che capiscono la frase restano sul dispositivo.

# 31 Widget "Oggi"
!(oggi_pagina.jpg) La pagina "Oggi"
Una pagina piccolissima con quanto puoi spendere oggi, le spese di oggi e un campo per aggiungerne una al volo ("3,50 caffè", oppure 🎤).

## Metterla nella schermata Home (Android)
n) Installa l'app (capitolo 2).
n) Tieni premuta l'icona di Budget Flow: tra le scorciatoie c'è **Oggi**.
n) Trascina **Oggi** sulla schermata Home: diventa un'icona a sé.

In alternativa apri in Chrome l'indirizzo dell'app con `?view=oggi` in fondo e usa ⋮ › **Aggiungi a schermata Home**.
- Dopo l'aggiunta puoi **Annullare** o **Modificare** la spesa.
- **📷 Scontrino** apre subito la fotocamera; **Apri l'app** passa all'app completa.
- Se hai il blocco con PIN, viene chiesto anche qui.

Android non permette alle app web di creare veri widget (riquadri che si aggiornano da soli): la pagina "Oggi" si aggiorna ogni volta che la apri.

# 32 Archivio documenti
In **Impostazioni › 📁 Documenti** conservi garanzie, contratti, polizze e ricevute, con il file (PDF o foto).
- **＋ Aggiungi documento**: titolo, tipo, data, scadenza (con i pulsanti 1, 2, 3, 5 anni), spesa collegata e nota (es. numero di serie).
- Dalla modifica di una spesa: **＋ Garanzia / documento** lo collega subito a quella spesa.
- Ricerca su titolo, tipo, nota e spesa collegata; filtri per tipo.
- Nei 30 giorni prima della scadenza compare un avviso nell'archivio e in **Home › Da guardare**.
- I cedolini allegati in Anno compaiono da soli nell'archivio.
- I documenti sono inclusi nel backup e nella sincronizzazione (cifrati come gli scontrini).

# 33 Importi nascosti
Il pulsante con l'**occhio** in alto nasconde tutti gli importi (••• €) con un tocco: comodo quando mostri l'app a qualcuno. Un altro tocco li mostra di nuovo.
- In **Impostazioni › Sicurezza e profili** puoi scegliere **Apri l'app sempre con gli importi nascosti**.
- Le esportazioni (Excel, calendario, messaggi per i debiti) restano complete.
- Nei campi degli importi i numeri si vedono solo mentre li stai scrivendo.

# 34 Statistiche per negozio
In **Analisi → Grafici**, il riquadro **Dove spendi** mostra per il periodo scelto (mese, anno, 12 mesi):
- il totale speso in ogni negozio, dal più caro;
- quante visite (giorni diversi) e quante al mese;
- la spesa media a visita e l'ultima visita.

Il negozio viene preso dalla nota della spesa: le catene sono riconosciute anche se scritte in modi diversi ("LIDL", "Lidl via Roma"). Tocca un negozio per vedere le sue spese in Movimenti. Come gli altri riquadri, si può spostare con ✥.

# 35 Selezione multipla
Per cambiare o eliminare più movimenti insieme (per esempio dopo aver importato l'estratto conto):
n) **Telefono**: tieni premuto un movimento. **Computer**: clic destro, oppure `Ctrl`+clic. In Movimenti c'è anche il pulsante **☑ Seleziona**.
n) Tocca gli altri movimenti da aggiungere (un secondo tocco li toglie). **Tutti** seleziona tutti quelli della lista, anche quelli trovati con la ricerca.
n) Nella barra in basso vedi quanti sono e il totale, e scegli cosa fare.
- **Categoria**: vale per le spese (le entrate non hanno categoria).
- **Conto** (se usi i conti), **Etichetta** (lasciala vuota per toglierla), **Data**.
- **Duplica**: copie con data di oggi, la stessa data o lo stesso giorno del mese dopo. Foto e divisioni non vengono copiate.
- **Elimina**: chiede conferma e toglie anche le voci collegate in "Chi deve a chi".
- Dopo ogni azione compare **Annulla**: rimette tutto com'era.

Funziona in Movimenti, nel dettaglio del giorno (Home e Calendario) e negli Ultimi movimenti. Per uscire: ✕ nella barra, `Esc` o cambia scheda. Sul computer: `Maiusc`+clic seleziona un intervallo, `Ctrl` + `A` tutti, `Canc` elimina.

!2(sel_tre.jpg|Tre spese selezionate|sel_categoria.jpg|Cambio di categoria)

# 36 Personalizza la Home
In fondo alla Home tocca **✎ Personalizza la Home** (oppure **Impostazioni › Aspetto**). Per ogni riquadro:
- l'interruttore lo **mostra o lo nasconde** (l'aggiunta rapida resta sempre);
- ↑ ↓ lo spostano; **✥ Sposta trascinando** ti fa trascinare i riquadri direttamente nella Home.
- **Oggi puoi spendere** non è un riquadro a parte: acceso, è la cifra grande del riquadro blu (con frase, barra e caselle); spento, il riquadro blu mostra il saldo del mese come cifra grande.

Scelte pronte: **Essenziale** (oggi puoi spendere, aggiunta rapida, in arrivo, avvisi, budget in evidenza, ultimi movimenti), **Tutto** e **Come all'inizio**.

## Riquadri in più
Partono spenti, così la Home resta come la conosci finché non li accendi:
- **Ultimi movimenti**: gli ultimi inseriti, da qualsiasi mese; scegli quanti (3, 5, 8, 10). Un tocco apre la modifica.
- **Budget in evidenza**: un anello per ogni budget, con quanto resta e quanto puoi spendere al giorno fino a fine mese. Scegli tu quali; se non ne scegli, mostra i 3 più usati.
- **Torta delle spese**: le spese del mese per categoria. Tocca una categoria per vederne i movimenti.

Le scelte valgono solo sul dispositivo su cui le fai: il telefono può avere una Home diversa dal computer.

!2(personalizza.jpg|Il pannello "Personalizza la Home"|evidenza.jpg|Budget in evidenza e Ultimi movimenti)

# 37 Mutui e prestiti
In **Piani → Mutui e prestiti** premi **＋ Aggiungi** e scrivi:
- **importo** (es. 120.000), **tasso annuo TAN** (es. 3,10) e **durata** in anni o in mesi (25 anni = 300 rate);
- **data di inizio**, cioè il giorno della prima rata: l'app ti mostra subito inizio e fine del mutuo;
- **spese di incasso** per rata (es. 1,50 €), se la banca le addebita;
- se vuoi, la **rata totale** che ti chiede la banca: l'app ti dice se coincide col calcolo.

Quando salvi, se non hai già una spesa ricorrente per la rata, l'app te la propone: tocca **Crea ricorrente** nel messaggio in basso. La ricorrente ha l'importo della rata, il giorno della rata e finisce con l'ultima rata; va nella categoria «Mutuo» o «Prestiti» (o in una tua che si chiama così). Da quel momento la rata compare tra le spese in arrivo, e **Oggi puoi spendere** la tiene da parte se la sua categoria ha un budget (o se non usi i budget). Se non tocchi nulla non cambia niente.

## Come si calcola
Rata = **quota capitale** + **interessi** + **spese di incasso**. La parte capitale + interessi resta uguale ogni mese (ammortamento alla francese).
- **Interessi** del mese = debito residuo × TAN ÷ 12. Esempio: 120.000 € × 3,10% ÷ 12 = 310,00 €.
- **Quota capitale** = 575,31 − 310,00 = 265,31 €. È l'unica parte che abbassa il debito: dopo la prima rata restano 119.734,69 €.
- **Spese**: 1,50 € vanno alla banca e non toccano il debito. Rata totale: 265,31 + 310,00 + 1,50 = **576,81 €**.
- Il mese dopo gli interessi si calcolano sul debito più basso: all'inizio paghi soprattutto interessi, alla fine soprattutto capitale.
- Formula: R = C × i ÷ (1 − (1 + i)^−n), con i = TAN ÷ 12 e n = numero di rate. Calcoli al centesimo; l'ultima rata chiude il debito esattamente a zero.

## Cosa vedi
Il debito che resta, le date di inizio e fine, la prossima rata divisa in capitale, interessi e spese, le rate che mancano, interessi e spese pagati finora e un grafico. **📋 Piano rata per rata** mostra tutte le rate per anno e le scarica in CSV per Excel.

## Versamento di capitale
Premi **💶 Versamento di capitale**, scrivi la somma e il mese: il debito scende di quella somma e la rata viene ricalcolata con lo stesso tasso sui mesi che restano (la fine non cambia; le spese restano 1,50 €). Vedi subito la nuova rata e quanto risparmi di interessi. Se preferisci tenere la rata e finire prima, scegli **Accorcia la durata**. Con **Registra il versamento** il piano si aggiorna e il riquadro ti dice da quale mese cambia la rata.

Esempio (mutuo iniziato a gennaio 2025): 10.000 € versati con la rata di gennaio 2027 → da febbraio la rata passa da 576,81 € a **525,97 €** (257,98 + 266,49 + 1,50), stessa fine, **3.981,77 €** di interessi risparmiati. Accorciando la durata, invece, la rata resta 576,81 € e il mutuo finisce 2 anni e 9 mesi prima, con 9.529,31 € risparmiati tra interessi e spese.

Sotto il risultato c'è il confronto tra le due scelte: rata, fine e risparmio con «Ricalcola la rata» e con «Accorcia la durata», quanto risparmi in più accorciando e quanto rende ogni 1.000 € versati.

Per un mutuo variabile, in **Modifica → Cambio di tasso** indichi da quale rata vale il nuovo TAN.

## Debito diverso da quello della banca
Se il debito che resta nell'app non coincide con quello dell'app della banca (per esempio perché la banca ha applicato al versamento un importo un po' diverso), premi **🏦 Debito diverso dalla banca?**: scrivi il debito residuo indicato dalla banca e la rata dopo cui vale. Il piano riparte da quella cifra, con la rata ricalcolata allo stesso tasso e la stessa fine, e nel piano rata per rata la correzione è segnata con 🏦. Se la banca mostra la rata senza le spese di incasso, il controllo della rata lo riconosce.

!2(mutuo.jpg|Il mutuo in Piani|mutuo_versamento.jpg|Versamento di capitale)

# 38 Riferimento rapido
## Simboli in alto
| Simbolo | Significato |
| ☁ ✓ | Sincronizzato: tutto è salvato nel cloud. Tocca per sincronizzare subito. |
| ☁ ⏳ | Modifiche in attesa (per esempio sei offline): partiranno da sole. |
| ☁ ✗ non sincronizzato | Questo dispositivo non è collegato: le spese restano solo qui. Tocca per collegarlo. |
| Backup: oggi / ⚠ backup | Quando hai fatto l'ultimo backup. Tocca per scaricarne uno. Con la sincronizzazione attiva il badge sparisce. |
| Excel | Scarica il file Excel completo. |
| Iniziale in un cerchio | Il profilo in uso (se ci sono più profili). Tocca per cambiarlo. |
| Lucchetto (PC) | Blocca subito l'app (se il blocco è attivo). |
| Occhio | Nasconde o mostra gli importi (capitolo 33). |
| ✥ (computer) | Sposta e nascondi i riquadri della scheda. Sul telefono: Impostazioni → Aspetto. |
| Schermo (computer) | Cambia il tema. Sul telefono: Impostazioni → Aspetto → Tema. |
| Rotella ⚙ (telefono) | Apre le Impostazioni. |

## Simboli nelle liste
| Simbolo | Significato |
| ↻ | Spesa ricorrente (registrata da sola ogni mese). |
| 📎 | Ha la foto dello scontrino o il PDF allegato. |
| 👥 | Spesa divisa con un'altra persona: è indicata solo la tua parte. |
| 🏷 Nome | L'etichetta (evento) della spesa. |
| Cerchio con la spunta | Movimento selezionato (capitolo 35). |
| Riquadro tratteggiato (calendario) | Spesa ricorrente prevista in un giorno futuro. |

## Scorciatoie sul computer
| Tasti | Cosa fa |
| `Ctrl` + `V` | Incolla la foto di uno scontrino o una bolletta PDF. |
| `←` `→` | In Movimenti → Calendario: giorno precedente / successivo. |
| `Ctrl`+clic, clic destro | Seleziona più movimenti; `Maiusc`+clic un intervallo, `Esc` esce (capitolo 35). |
| `Invio` | Nella schermata di blocco: conferma il PIN (puoi digitarlo con la tastiera). |

> **Buone abitudini in un minuto al giorno.** Inserisci le spese appena le fai (basta l'importo e il negozio: la categoria si sceglie da sola) e dai un'occhiata a "Oggi puoi spendere". Una volta al mese apri il riepilogo. Se non usi la sincronizzazione, fai un backup ogni tanto.
