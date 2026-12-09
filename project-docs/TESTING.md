# TESTING: protocollo di verifica

Si applica al **motore** e ai **capitoli**. Principio: *il superamento dei test non basta a dichiarare valido
un capitolo*; e *un test scritto da Claude può contenere lo stesso errore di comprensione del codice*: per
questo servono verifiche indipendenti (Dyalog reale, calcoli indipendenti, lettura umana).

**Regola di resoconto:** ogni consegna distingue sempre tre cose: **implementato** (codice scritto),
**eseguito** (con chi/dove: container di Claude o ambiente locale dell'utente) e **proposto** (test o verifiche
che qualcuno deve ancora eseguire). Non dire mai "verificato" per ciò che non è stato eseguito.

## 1. Test automatici delle funzionalità

- **Cosa:** ogni primitiva, operatore, errore e formato di stampa del motore; ogni componente dell'interfaccia
  che abbia logica.
- **Strumenti (esistenti):** `node tools/run-tests.js [filtro]`; file `tools/tests/*.test.js`; helper in
  `tools/tests/helpers.js` (`eq`, `eqAll`, `session`, `shapeOf`, `toJs`, `valueOf`, `apl`). Oggi 284 test.
- **Responsabilità:** Claude scrive i test insieme al codice e **li esegue nel proprio container** (Node);
  l'utente li rilancia in locale prima di integrare. Ogni attesa dedotta da Dyalog va annotata nel test come
  "verificato".
- **Regola:** una correzione di comportamento si fa nel codice **e** in un test, così diventa permanente.

## 2. Test differenziali con Dyalog

- **Quando:** a fine di ogni stadio del motore e per ogni modifica che tocca il comportamento.
- **Strumenti (esistenti):** liste `tools/verifica/stageN.txt` (una espressione per riga; `⍝` per titoli;
  `[?]` segna i punti incerti; le funzioni `∇ ... ∇` si scrivono su più righe e il generatore le traduce in
  `⎕FX` per Dyalog). `node tools/verifica.js stageN` genera `stageN.dyalog.txt` (input per Dyalog, con
  marcatori `@@N espressione`) e `stageN-atteso.txt` (risposta del nostro motore). `bash tools/verifica.sh
  stageN` esegue Dyalog locale (`dyalog -b -s -q`, in WSL) e mostra la differenza (`-` atteso, `+` Dyalog; `¶`
  segna la fine riga per vedere gli spazi). Variabile `DYALOG=percorso` se il comando ha un altro nome.
- **Responsabilità:** Claude scrive/estende la lista e analizza il diff; **l'utente esegue Dyalog** e incolla il
  diff (Claude non ha Dyalog). Versione di Dyalog usata: 21.0.55109.
- **Classificazione del diff (regola [DECISO]):**
  - *Finezza* (posizione del `∧`, presenza o assenza del dettaglio dell'errore in casi limite, forma della
    traccia): **non si corregge**; si annota in `tools/verifica/finezze.md`.
  - *Errore di comportamento* (tipo di errore sbagliato, risultato diverso, funzionalità mancante): si
    corregge nel codice e nei test.
  - Dubbi: nella lista si mettono sonde `[?]` per capire la regola prima di implementarla.
- **Non applicabile** a: interfaccia, contenuti, differenze volute (numeri casuali: **[DECISO]** non serve lo
  stesso algoritmo di Dyalog).

## 3. Verifiche matematiche indipendenti

- **Cosa:** i risultati numerici di un capitolo (soluzioni degli esercizi, esempi, esperimenti) devono essere
  corretti *come matematica*, non solo uguali a ciò che produce il motore.
- **Come [PROPOSTA]:** confrontare con un calcolo indipendente: formula chiusa a mano, identità note
  (per esempio `y⌹X` contro le equazioni normali `(⌹(⍉X)+.×X)+.×(⍉X)+.×y`), caso con soluzione nota, proprietà
  (somma delle probabilità = 1, residui ortogonali, la loss decresce). Per gli algoritmi iterativi, verificare
  proprietà (convergenza, dimensioni) e non valori esatti.
- **Responsabilità:** Claude prepara i controlli e li esegue dove può (container); i casi che richiedono un
  riferimento esterno (Dyalog, un altro strumento) li esegue l'utente.

## 4. Test delle interazioni e degli esercizi

- **Esercizi:** ogni esercizio ha `tests: [{ call, expect, tol? }]` (vedi `DEVELOPMENT.md`). Condizioni da
  verificare per **ciascuno**:
  1. la **soluzione proposta** supera tutti i suoi test;
  2. il **codice iniziale** (`starter`), non li supera (uno `starter` vuoto non li supera);
  3. almeno una **soluzione sbagliata plausibile** non li supera (questo è un controllo manuale, per esempio
	 la dimenticanza delle parentesi);
  4. soluzioni **diverse ma corrette** sono accettate (i test non guardano il testo);
  5. per risultati casuali o iterativi i test controllano proprietà, non valori esatti.
- **Interfaccia:** pulsanti Hint a gradini, Soluzione, Verifica, "Mostra traduzione APL", salvataggio dei
  progressi, esporta/importa JSON, tastiera, grafici.
- **Strumenti:** *oggi non esiste uno strumento permanente nel repository* per verificare automaticamente gli
  esercizi di un capitolo. Finora Claude ha provato l'interfaccia con uno script ad hoc (browser headless nel
  proprio container). **[PROPOSTA]** aggiungere a `tools/` uno script che per ogni capitolo esegua i punti 1–2
  in Node; da approvare prima di crearlo.
- **Responsabilità:** Claude esegue ciò che può nel container; **la prova nel browser reale dell'utente** è
  dell'utente.

## 5. Coerenza didattica

Controlli di **lettura**, non automatizzabili:

- Rispetto delle dipendenze di `CURRICULUM.md` (nessun concetto usato prima di essere introdotto; niente
  anticipazioni vietate dal brief).
- Il livello rispetta il profilo del lettore (`PROJECT.md`): né banale né saltato.
- Le consegne dicono *cosa* ottenere e non *come*; gli hint sono davvero a gradini; la soluzione è commentata.
- Notazione matematica coerente tra testo, formule e codice APL; traduzione nascosta corretta.
- Ogni esercizio è risolvibile con quanto già introdotto e con le primitive che il motore supporta
  (controllare `ENGINE.md` §5 e §8).
- **Criteri di accettazione del capitolo [DECISO]**: obiettivi del brief tutti coperti; non tutti i concetti 
  necessitano di esempi eseguibili ed esercizi dedicati, ma alcuni possono essere introdotti attraverso un 
  esperimento, una derivazione o un confronto tra implementazioni; tutti i controlli dei punti 1, 3, 4 e 6
  superati; nessuna dipendenza non dichiarata.
- **Responsabilità:** Claude fa un'autoverifica scritta (checklist del brief); **la valutazione finale di
  validità didattica spetta all'utente**.

## 6. Verifica manuale della fruibilità

Nel browser desktop reale, aprendo `index.html` dalla cartella: il capitolo si apre dall'indice; la pagina è
leggibile (tema scuro, formule KaTeX, glifi APL corretti con il font incluso); editor e tasto Esegui (e
`Ctrl+Invio`) funzionano; la tastiera inserisce i glifi; hint/soluzione/verifica; i progressi persistono dopo il
ricaricamento; esporta/importa; nessun errore nella console del browser. Browser da supportare: **[DA DEFINIRE]**
(finora provato solo con Chromium headless nel container di Claude).
**Responsabilità: dell'utente.**

## Cosa riportare alla fine di un lavoro

Tabella con, per ciascuna categoria sopra: *non pertinente* / *eseguito da Claude (dove e con che esito)* /
*da eseguire dall'utente (comando esatto)*. Più: file consegnati, differenze note non corrette, dubbi aperti.
