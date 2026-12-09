# PROJECT: identità e filosofia

## Che cosa stiamo costruendo

Un **libro interattivo di machine learning "da zero"**: spiegazioni, formule, esercizi guidati con verifica
automatica e un editor in cui scrivere ed eseguire codice **Dyalog APL**, tutto in una pagina HTML da aprire in
locale. Il corso è agnostico rispetto al linguaggio (ogni concetto si potrebbe implementare con altri strumenti):
**[DECISO]** le implementazioni e gli esercizi sono in Dyalog APL.

Il progetto ha due parti con vita separata:

1. **Il libro** (contenuti + interfaccia): capitoli scritti uno alla volta, su richiesta.
2. **Il motore APL** (`core/interpreter/`): interprete JavaScript indipendente dai contenuti, pensato per
   essere riusato in altri libri interattivi (vedi `ENGINE.md`, `ENGINE_INTEGRATION.md`).

## Destinatario

**[DECISO]** Il lettore è l'autore stesso (uso personale). Profilo da tenere sempre presente:

- Ha superato con profitto la matematica della triennale di Ingegneria Informatica: analisi a una e più
  variabili e complessa, algebra lineare, calcolo delle probabilità.
- È **carente in statistica**: qui i fondamenti non vanno dati per scontati.
- È programmatore: il primo capitolo APL va scritto "da programmatore", veloce, senza spiegare la programmazione.
- Non va scritto per chi non ha familiarità con la matematica universitaria.

**[DECISO]** Non ci sarà un pubblico più ampio o pubblicazione online, solo uso locale.

## Filosofia didattica

**[DECISO]**

- **Esercizi guidati.** La consegna dice *quale risultato* ottenere, non *come*. Un pulsante **Hint** rivela
  suggerimenti **a gradini** (idea concettuale → primitive utili → quasi lo scheletro). Un pulsante
  **Soluzione** mostra una soluzione proposta, sempre separata e disponibile.
- **Verifica automatica per proprietà, non per testo.** Ogni esercizio ha test (chiamata, risultato atteso,
  tolleranza numerica opzionale): qualsiasi soluzione corretta viene accettata, non solo quella dell'autore.
- **Traduzione APL nascosta.** Nei capitoli di matematica la formula (LaTeX) compare con la sua traduzione APL
  *nascosta*, mostrabile con un tasto: non è un compito, serve a non dare "la pappa pronta". Il lettore prova a
  tradurre da solo e controlla quando vuole. Anche la matematica ha "esercizietti".
- **Esperimenti controllati** Osservazione dei concetti, quando didatticamente utile, attraverso esempi
  interattivi controllati in cui il lettore può variare parametri e osservare cambiamenti.
- **Capitolo 0 su APL** prima del machine learning: evita il doppio carico (concetto nuovo in linguaggio nuovo).
- **Statistica con più profondità**, sempre orientata agli strumenti che servono al ML del percorso.
- **Capitoli modulari, realizzati su richiesta** man mano che il lettore avanza; la scaletta può variare.
- **Semplicità:** uso locale, offline, solo desktop; teniamo il progetto il meno complesso possibile.

## Ruolo di APL

APL ragiona per array: prodotto matriciale (`+.×`), discesa del gradiente, backpropagation si scrivono in una
riga e sono quasi la formula matematica. Costringe a capire cosa succede davvero invece di chiamare `.fit()`.
La rappresentazione **vettoriale e matriciale** è quindi centrale: i modelli si esprimono come operazioni su
array, e il codice APL deve restare vicino alla formula.
Il libro deve sfruttare questa caratteristica per confrontare, quando didatticamente interessante,
implementazioni scalari, vettoriali e matriciali.

Il flusso di controllo (funzioni `∇`, `:If`, `:While`, ...) esiste nel motore perché **[DECISO]** alcuni
algoritmi non si esprimono solo vettorialmente; va usato dove serve, non per evitare il pensiero per array.

## Implementazioni "da zero"

**[DECISO]** Nessuna libreria di ML: gli algoritmi si costruiscono con le primitive del linguaggio. Fa parte del
perimetro ciò che il motore già offre di numerico (`⌹` per inversa e minimi quadrati, `⍣` per iterare, `?` e
`⎕RL` per numeri casuali riproducibili con seme). Se un capitolo avesse bisogno di una primitiva mancante, si
segnala (vedi `DEVELOPMENT.md`, "Modifiche al motore").

## Matematica e sequenza didattica

- **[DECISO]** La matematica serve alla traduzione in APL: ha un suo spazio nel libro, con formule affiancate
  alla loro traduzione nascosta.
- **[DECISO]** Non ci sarà un capitolo preliminare dedicato alla matematica, ma il capitolo 0 sul linguaggio APL
  prevederà come esercizi e ambito di applicazione e apprendimento degli strumenti di APL i concetti matematici e
  statistici che saranno utili al ML.
  IMPORTANTE: il capitolo 0 non fornirà però in alcun modo una preparazione esaustiva e completa dei concetti
  matematici richiesti, non deve preparare il lettore a tutti gli strumenti alla fruizione del libro. Comincia a 
  gettare le basi, ma verranno presi/ripresi concetti matematici al bisogno all'interno dei capitoli. Questo aiuterà
  anche a distribuire il carico matematico: non appesantisce l'inizio del libro con un mattone matematico e non
  appesantisce nemmeno i capitoli con eccessivi carichi matematici.
- Il rapporto preciso tra teoria, implementazione, esperimenti e applicazioni in ogni capitolo è
  **[DA DEFINIRE]**: gli strumenti disponibili sono esercizi con verifica, esempi eseguibili e grafici SVG
  (retta di regressione, cluster, curva di loss). Lo schema del singolo capitolo è in `CHAPTER_TEMPLATE.md`.

## Fuori perimetro

Interprete APL completo o ottimizzato come Dyalog; pubblicazione web; uso da dispositivi mobili; ML con
librerie esterne; numeri complessi (non servono al libro).
