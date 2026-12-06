# Machine learning da zero, in APL

Libro interattivo: spiegazioni, formule, esercizi guidati con verifica automatica e un editor
in cui scrivere ed eseguire codice Dyalog APL, tutto dentro la pagina.

## Come si usa

Apri `index.html` con un browser (doppio clic). Non servono server, installazioni né
connessione a Internet: tutte le librerie sono nella cartella.

Per vedere un capitolo di esempio con tutti i tipi di blocco, in `chapters/manifest.js`
togli i `//` davanti alla riga di `99-esempio`.

## Architettura: tre livelli indipendenti

```
apl-ml-book/
├── index.html                 Pagina unica: carica stili e script nell'ordine giusto
├── README.md
├── core/
│   ├── interpreter/           Interprete APL (JavaScript puro, nessun legame con la pagina)
│   ├── ui/                    Interfaccia: indice, editor, tastiera, esercizi, grafici, progressi
│   ├── styles/                Tema scuro (theme.css), impaginazione (layout.css), componenti
│   ├── fonts/                 Font monospazio con i glifi APL (DejaVu Sans Mono, ridotto)
│   └── vendor/katex/          KaTeX per le formule (copia locale)
├── chapters/
│   ├── manifest.js            Elenco dei capitoli
│   └── 99-esempio/chapter.js  Esempio di capitolo (si può cancellare)
└── tools/                     Test dell'interprete e verifica contro Dyalog
```

| Livello | Dove | Cosa sa |
|---|---|---|
| Contenuti | `chapters/` | Solo descrizioni dichiarative: testo, formule, esercizi. Nessuna logica. |
| Interfaccia | `core/ui/`, `core/styles/` | Come mostrare i capitoli. Non sa nulla di APL. |
| Motore | `core/interpreter/` | Esegue APL. Non sa nulla di DOM o di capitoli. |

Gli script sono file classici (niente moduli ES) che condividono l'oggetto globale `APLBook`:
è ciò che permette di aprire `index.html` direttamente dal disco.

## L'interprete APL

Il libro parla con l'interprete solo attraverso `APLBook.interpreter`:

```js
APLBook.interpreter = {
  name: "nome mostrato nella barra laterale",   // facoltativo
  run(source) { /* ... */ return { output: "testo stampato", error: null }; },
  reset() { /* svuota il workspace */ },
};
```

- `source` è l'intero contenuto di un editor, anche su più righe.
- `output` è ciò che Dyalog avrebbe stampato, anche parziale se c'è un errore.
- `error` è il messaggio d'errore, nel formato di Dyalog (tipo, riga, segno `∧`), oppure `null`.
- Il workspace (variabili e funzioni) **persiste tra un'esecuzione e l'altra** nello stesso capitolo.
  Si azzera aprendo un altro capitolo o col pulsante "Azzera workspace".

Se nessun interprete è caricato, `core/ui/interpreter-stub.js` risponde "interprete non installato".

### Com'è fatto (`core/interpreter/`)

Un file per ogni compito; ogni stadio aggiunge codice senza riscrivere quello precedente.

| File | Compito |
|---|---|
| `errors.js` | Errori APL con tipo, dettaglio e posizione |
| `array.js` | Il modello dei dati: `Arr` (forma + elementi), immutabile |
| `tokenizer.js` | Testo → token (numeri, nomi, glifi, stringhe, commenti) |
| `parser.js` | Token → albero sintattico, una istruzione alla volta (funzioni, treni, dfn, indici) |
| `scalar.js` | Funzioni scalari: kernel numerici + estensione scalare + pervasione |
| `structural.js` | `⍴` e `⍳` |
| `shape.js` | Forma e ordine: `, ⍪ ⌽ ⊖ ⍉ ↑ ↓` e replicate/expand `/ \ ⌿ ⍀` |
| `nested.js` | Annidamento: `≡ ≢ ⊂ ⊃ ⊆` |
| `search.js` | Ricerca e selezione: `∊ ⍳ ~` (diadici), `⍋ ⍒ ⍸ ⌷` |
| `axis.js` | L'asse `[k]` sulle funzioni: `⌽[1]`, `,[1.5]`, `+/[1]`, `⊂[1]`, `⊃[1]`, `1 0/[1]` |
| `tradfn.js` | Funzioni tradizionali `∇ ... ∇` e strutture di controllo (compilate in istruzioni con salti) |
| `random.js` | Numeri casuali: `?n` (roll) e `m?n` (deal) |
| `operators.js` | Operatori: `/ \ ⌿ ⍀ ¨ ⍨`, prodotti `f.g` e `∘.f`, composizione `∘`, treni |
| `sets.js` | Insiemi e forme diadiche: `∪ ∩ ≠ ⍷`, `⍸ ⍋ ⍒ ⊂` diadici |
| `operators-advanced.js` | Operatori `⍣` (potenza), `⍤` (rank), `⌸` (key), `@` (at), `⍥` (over) |
| `math.js` | `⌹` (inversa e minimi quadrati, QR di Householder), `⊥` e `⊤` |
| `text.js` | `⍕` (formattare) e `⍎` (eseguire testo) |
| `format.js` | Come si stampano i valori (numeri, ⎕PP, ⎕PW, matrici, array annidati) |
| `interpreter.js` | Valutatore, workspace, variabili di sistema, messaggi d'errore |

Le primitive si registrano in `APLBook.apl.primitives["glifo"] = { monadic, dyadic }`, con firma
`(interprete, argomento)` e `(interprete, sinistro, destro)`. Aggiungerne una significa aggiungere
una voce, non toccare il valutatore.

### Cosa c'è

- Letterali: numeri (`¯3`, `1E¯5`), stringhe `'testo'`, `⍬`, vettori per accostamento (`1 2 3`, `(1 2) 3`)
- Funzioni scalari: `+ - × ÷ * ⍟ | ⌈ ⌊ ! ○ ~ ∧ ∨ ⍲ ⍱ < ≤ = ≥ > ≠`, con tolleranza `⎕CT`
- Estensione scalare, array di un solo elemento, elementi annidati, errori di forma e di rango
- Operatori: riduzione e scansione (`+/ +\ +⌿ +⍀`, anche a finestre `2 +/x`), `¨`, `⍨`,
  prodotto interno `+.×` ed esterno `∘.×`
- Forma e ordine: `, ⍪ ⌽ ⊖ ⍉ ↑ ↓`, replicate `1 0 1/x`, expand `1 0 1\x`
- Annidamento: `≡ ≢ ⊂ ⊃ ⊆` (monadici e diadici dove esistono)
- Ricerca e selezione: `∊ ⍳ ~ ⍋ ⍒ ⍸ ⌷ ⍷`; insiemi `∪ ∩ ≠`
- Operatori `⍣` (anche `f⍣≡` fino a convergenza: la discesa del gradiente), `⍤`, `⌸`, `@`, `⍥`
- `⌹`: inversa, soluzione di sistemi e **minimi quadrati** (`y⌹X`, la regressione lineare); `⊥` `⊤`
- `⍕` (con precisione `2⍕x` e larghezza `6 2⍕x`) e `⍎`
- Indicizzazione con le parentesi quadre: `x[2]`, `m[;1]`, `m[1 2;3]`, in lettura e in assegnazione
  (`x[2]←9`, `m[1;]←0`), con `⎕IO`
- Numeri casuali: `?n`, `?0` (tra 0 e 1), `m?n` (mazzo mescolato) e il seme `⎕RL`
- `←`, `⎕←`, più istruzioni per riga con `⋄`, commenti `⍝`
- Variabili di sistema `⎕IO ⎕PP ⎕PW ⎕CT ⎕RL`
- Output come Dyalog per array semplici di qualsiasi rango
- **Dfn** `{...}`: `⍺` e `⍵`, guardie `cond : espressione`, ricorsione con `∇`, valore di partenza
  `⍺←10`, nomi locali, dfn dentro dfn (vedono le variabili di quella esterna), risultato "shy"
  (una dfn che finisce con un'assegnazione non stampa). Si possono scrivere su più righe.
- **Funzioni come valori**: `sq←{⍵×⍵}`, `f←+/`, `g←f`; funzioni con nome usabili come operando
  (`sq¨x`, `plus/x`)
- **Treni** e programmazione tacita: `(f g)`, `(f g h)`, array a sinistra `(0⌈⊢)`, treni lunghi,
  `avg←+/÷≢`, `dev←⊢-+/÷≢`; con `⊢` e `⊣`
- **Stampa degli array annidati**: un array dentro un altro ha un margine di spazio per lato
  (`(1 2) 3` → ` 1 2  3`), anche nelle matrici; un vettore annidato troppo largo si taglia a ⎕PW a caratteri
- **L'asse** `[k]` su `⌽ ⊖ , ⍪ ⊂ ⊃ / ⌿ \ ⍀` e sulle riduzioni e scansioni (`+/[1]`); `,[1.5]` è il laminate.
  Sulle funzioni scalari l'array più piccolo si estende lungo gli assi dati (`m+[1]v`, `m-[2 1]m`).
  Manca su `↑ ↓ ⍉ ⍳` ecc. (NOT IMPLEMENTED)
- **Assegnazioni**: modificata (`x+←1`, `x[2]+←10`, `m[1;]×←10`, anche con una dfn), a più nomi
  (`(a b c)←1 2 3`) e selettiva (`(2↑x)←9`, `(1 1⍉m)←0`, `((x>2)/x)←0`: ogni funzione che seleziona o
  riordina; una che calcola, come `(x+1)←0`, è un errore)
- **Operatori definiti dall'utente**: una dfn che usa `⍺⍺` (e `⍵⍵`) è un operatore, anche con un nome
  (`twice←{⍺⍺ ⍺⍺ ⍵}`); gli operandi sono funzioni o array
- **La funzione inversa** `f⍣¯1`: le primitive invertibili (`+ - ÷ * ⍟ ⌽ ⊖ ⍉ ~`), le funzioni con un argomento
  legato (`(2∘×)⍣¯1`, `(10∘-)⍣¯1`) e le loro composizioni
- **Stampa di una funzione** scritta da sola: `{⍵}`, `+/`; con un nome ` ∇f `
- **Funzioni di sistema** `⎕A ⎕D ⎕TS` (sola lettura) e `⎕UCS`
- **Composizione** `f∘g` e legatura di un argomento `f∘2`, `2∘g`
- **Funzioni tradizionali** `∇ r←a nome b;locale ... ∇`: monadiche, diadiche e senza argomenti,
  risultato `{r}←` che non si stampa, variabili locali dichiarate nell'intestazione (le altre sono
  quelle del chiamante, o globali: ambito dinamico), le espressioni stampano il loro valore
- **Strutture di controllo** (solo dentro una funzione `∇`): `:If :ElseIf :Else :EndIf`,
  `:While`, `:Repeat :Until`, `:For x :In v`, `:Select :Case :CaseList :Else`, `:Return :Leave :Continue`,
  etichette e salti `→L`, `→0`, `→⍬`, `:GoTo`

### Cosa manca (arriverà negli stadi successivi)

Le parole chiave `:Trap`, `:Hold`, `:With`, `:AndIf`, `:OrIf` (gestione degli errori, thread, namespace:
non servono al libro), i numeri complessi (`1J2`), le altre funzioni di sistema (`⎕FMT`, `⎕DL`, ...), l'asse su
`↑ ↓ ⍉ ⍳`. Le primitive ci sono tutte. Dove manca qualcosa l'interprete risponde `NOT IMPLEMENTED` con il
nome della funzionalità.

Funzioni tradizionali: `:For` percorre gli elementi di un array uno alla volta, in ordine di righe
(Dyalog potrebbe fare diversamente sulle matrici); una funzione senza argomenti con risultato si usa
come un valore (`1+uno`); i numeri di riga dei salti contano le righe del corpo da 1.

Altri limiti: `⍷` e `⊆` diadico solo su vettori; `⍕` con precisione solo fino al rango 2; `⌹` solo
su numeri reali; `⍣` con un conteggio negativo (la funzione inversa) non esiste; `f⍣g` si ferma
con `WS FULL` dopo un milione di passi.

Come sono fatte le dfn, e dove l'interprete si discosta da Dyalog:

- Il corpo di una dfn si analizza alla **prima chiamata**, non quando è scritta: così sa già quali
  nomi sono funzioni. Una funzione che ne usa un'altra deve quindi essere chiamata dopo che l'altra è
  stata definita.
- Una dfn **non può restituire una funzione** (SYNTAX ERROR), e una funzione scritta da sola
  (`{⍵}`, `+/`) non si può mostrare.
- Dentro una dfn `⎕IO ⎕PP ⎕PW ⎕CT` sono locali e tornano com'erano all'uscita. Non lo è `⎕RL`.
- L'assegnazione indicizzata (`v[2]←9`) dentro una dfn modifica la variabile nell'ambito in cui
  esiste, anche se è esterna: da verificare con Dyalog.
- Le chiamate ricorsive profonde si fermano con `WS FULL` dopo un migliaio di livelli circa.
- Gli errori dentro una dfn mostrano la riga del codice, non la forma `f[1]` di Dyalog.

Limiti noti per scelta: niente numeri complessi (i risultati complessi danno `DOMAIN ERROR`),
numeri in doppia precisione (come i float di Dyalog, senza interi a 64 bit esatti oltre 2^53).

## Test dell'interprete

Si lanciano in Node, senza installare nulla:

```
node tools/run-tests.js            # tutti i test
node tools/run-tests.js scalar     # solo i file il cui nome contiene "scalar"
```

I test stanno in `tools/tests/*.test.js`. L'elenco dei file dell'interprete si legge da
`index.html`, quindi non c'è un secondo elenco da aggiornare.

### Verifica contro Dyalog

I test li scrivo io, quindi un mio errore di comprensione potrebbe finire sia nel codice sia
nel test. Per questo a fine di ogni stadio c'è una lista da confrontare con Dyalog vero.
TryAPL non va bene (accetta una riga alla volta), si usa Dyalog installato in locale
(gratuito per uso non commerciale) che legge il file da solo:

```
node tools/verifica.js stage1      # prepara i file (serve solo se si cambia la lista)
tools/verifica.sh stage1           # esegue Dyalog e mostra le differenze
```

- `tools/verifica/stage1.txt` è la lista di espressioni (si può modificare).
- `stage1.dyalog.txt` è quello che si dà a Dyalog, con un marcatore `@@N espressione` prima di ogni riga.
- `stage1-atteso.txt` è la risposta del nostro interprete; `stage1-dyalog.txt` quella di Dyalog.
- Le differenze si correggono nel codice **e** nei test, così diventano un controllo permanente.

## Aggiungere un capitolo

1. Crea la cartella `chapters/NN-nome-capitolo/` con dentro `chapter.js`.
2. Aggiungi una riga a `chapters/manifest.js`: `{ id: "NN-nome-capitolo", title: "Titolo" }`.
   (`id` deve coincidere col nome della cartella; con `status: "planned"` il capitolo appare
   in grigio nell'indice, come "in arrivo".)

Un `chapter.js` ha questa forma (vedi `99-esempio` per un esempio completo):

```js
APLBook.registerChapter({
  id: "NN-nome-capitolo",
  title: "Titolo",
  subtitle: "Frase sotto il titolo (facoltativa)",
  blocks: [ /* i blocchi, in ordine */ ],
});
```

Il testo (`text`, `html`, `note`, `prompt`, `hints`, `explanation`) può contenere formule in
linea tra dollari: `$\bar{x}$`. Dentro una stringa JavaScript il backslash va raddoppiato: `"$\\bar{x}$"`.

### Blocchi disponibili

| `type` | Campi | Risultato |
|---|---|---|
| `heading` | `text`, `level` (2 o 3, default 2) | Titolo di sezione |
| `text` | `text` | Paragrafo |
| `html` | `html` | HTML libero (liste, tabelle, più paragrafi) |
| `note` | `text` | Riquadro in evidenza |
| `code` | `code` | Codice mostrato, non eseguibile |
| `math` | `tex`, `apl` (facoltativo) | Formula in display. Se c'è `apl`, un pulsante mostra/nasconde la traduzione |
| `example` | `code` | Editor eseguibile, precompilato |
| `exercise` | vedi sotto | Esercizio guidato |
| `plot` | `series`, `title`, `xLabel`, `yLabel`, `caption` | Grafico SVG |
| `custom` | `render(context)` | Uscita di sicurezza: restituisce un elemento DOM |

Per un nuovo tipo di blocco basta aggiungere una funzione a `renderers` in `core/ui/blocks.js`.

### Esercizi

```js
{
  type: "exercise",
  id: "media",                        // unico nel capitolo: serve a salvare i progressi
  title: "La media",
  prompt: "<p>Consegna: cosa ottenere, senza dire come.</p>",
  starter: "media←{\n  ⍝ ...\n}",     // testo iniziale dell'editor (facoltativo)
  hints: ["Idea generale", "Primitive utili", "Quasi lo scheletro"],   // a gradini
  solution: "media←{(+/⍵)÷≢⍵}",
  explanation: "<p>Commento alla soluzione (facoltativo).</p>",
  tests: [
    { call: "media 1 2 3 4", expect: "2.5" },
    { call: "media 0.1 0.2 0.3", expect: "0.2", tol: 1e-9 },
  ],
}
```

Un test confronta due **espressioni APL**: `call` (che usa la funzione dell'utente) ed `expect` (il
risultato atteso). Passa se sono identiche (`≡`) oppure, con `tol`, se differiscono al massimo di
`tol` elemento per elemento. I test non guardano il testo della soluzione, quindi qualsiasi
soluzione corretta viene accettata. Per risultati casuali o iterativi conviene verificare proprietà
(dimensioni, convergenza) invece di valori esatti.

Il pulsante **Verifica** esegue il codice dell'editor e poi i test: se passano tutti, l'esercizio
risulta completato. Il confronto usa `≡` (e `⌈/` con `tol`), che ora l'interprete ha.

### Grafici

```js
{ type: "plot", title: "Costo", xLabel: "iterazione", yLabel: "errore",
  series: [
    { name: "train", kind: "line",    points: [[0, 5], [1, 3], [2, 2]] },
    { name: "dati",  kind: "scatter", points: [[0, 1], [1, 2]] },
  ] }
```

## Progressi

Esercizi completati e bozze di codice si salvano nel browser (localStorage), a ogni modifica.
Sono legati al browser che usi: per spostarli o fare un backup usa **Esporta progressi** e
**Importa progressi** nella barra laterale (file JSON).

## Tastiera APL

Una tastiera unica, in fondo alla pagina, che scrive nell'ultimo editor cliccato. I glifi sono
raggruppati per tipo; passando il mouse sopra uno compare il suo significato (monadico e diadico).
Elenco e suggerimenti stanno in `core/ui/glyphs.js`: per modificarli basta cambiare quel file.
Nell'editor, `Tab` inserisce due spazi e `Ctrl+Invio` esegue.

## Dipendenze e licenze

Nessuna dipendenza da rete. Due componenti di terzi sono inclusi come copia locale:

- **KaTeX 0.19.1** (licenza MIT), in `core/vendor/katex/`: solo `katex.min.js`, il CSS e i font `.woff2`.
- **DejaVu Sans Mono** (licenza libera Bitstream Vera / DejaVu), in `core/fonts/`: ridotto ai
  caratteri utili (latino, frecce, matematica, glifi APL). Licenza in `LICENSE-DejaVu.txt`.

## Stato

- [x] Struttura, tema, indice, editor, tastiera, esercizi con hint/soluzione/verifica, progressi, grafici
- [x] Interprete, stadio 1: tokenizer, parser, array, funzioni scalari, `⍴` `⍳`, output semplice
- [x] Interprete, stadio 2 (prima consegna): operatori, prodotti interno ed esterno, primitive strutturali
- [x] Interprete, stadio 2 (seconda consegna): indicizzazione `[;]`, `?` e `⎕RL`
- [x] Stampa degli array annidati (verificata sui vettori e sulle matrici; restano da verificare rango 3 e matrici ampie)
- [x] Interprete, stadio 3, prima parte: dfn con guardie, treni e programmazione tacita, composizione
- [x] Interprete, stadio 3, seconda parte: `⍣ ⍤ ⌸ @ ⍥` e le primitive rimaste (`∪ ∩ ⊥ ⊤ ⌹ ⍕ ⍎ ⍷`)
- [x] Interprete, stadio 4: funzioni tradizionali e strutture di controllo
- [x] Interprete, stadio 5: stampa degli array annidati (la rifinitura segue le liste `stage4` e `stage5` di Dyalog)
- [x] Interprete, stadio 6: assegnazioni modificata, selettiva e a più nomi; operatori `⍺⍺ ⍵⍵`; `f⍣¯1`; stampa di funzioni; `⎕A ⎕D ⎕TS ⎕UCS`; asse sulle funzioni scalari (lista `stage6` di Dyalog)
- [ ] Capitolo 0 e successivi

## Numeri casuali

`?` usa un generatore lineare congruenziale (Park-Miller) il cui stato è `⎕RL`:

- `?n` è un intero a caso tra `⎕IO` e `⎕IO+n-1`; `?0` è un numero a caso tra 0 e 1. È una funzione
  scalare: `?10 10⍴6` estrae un numero per elemento.
- `m?n` sono `m` numeri distinti a caso tra `⎕IO` e `⎕IO+n-1`: `n?n` è una permutazione.
- `⎕RL←n` fissa il seme, e la sequenza si ripete uguale: serve a esercizi e test riproducibili.
  Senza, ogni apertura di un capitolo parte da un seme casuale. `⎕RL` cambia a ogni numero estratto.

Non è l'algoritmo di Dyalog: con lo stesso seme i numeri sono diversi. I test degli esercizi devono
quindi controllare proprietà (forma, intervallo, riproducibilità), non valori.
