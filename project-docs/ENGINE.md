# ENGINE: l'interprete APL

Descrive ciò che **esiste** in `core/interpreter/` (stato al 2026-12-09). Per usarlo da un altro libro:
`ENGINE_INTEGRATION.md`. Per lo stato dei lavori: `HANDOFF.md`.

## 1. Natura e obiettivo

Interprete di un sottoinsieme ampio di **Dyalog APL moderno**, scritto in **JavaScript puro** (script classici,
nessuna dipendenza, nessuna conoscenza del DOM né dei capitoli). **[DECISO]** Non deve essere completo né
ottimizzato come l'originale: deve coprire ciò che serve al corso, compresi funzioni `∇` e strutture di
controllo. Dove si discosta da Dyalog ci sono differenze note (§8).

Dimensione: 19 file, circa 4700 righe in `core/interpreter/`.

## 2. Architettura

Gli script condividono il namespace globale `window.APLBook` (niente moduli ES: così `index.html` si apre da
`file://`). Il motore usa `APLBook.apl` internamente ed espone al libro solo `APLBook.interpreter`.
**L'ordine di caricamento conta** (ogni file usa quelli sopra) ed è quello dei tag `<script>` in `index.html`;
i test in Node leggono l'elenco da lì (`tools/load-interpreter.js`), quindi non esiste un secondo elenco.

| File | Responsabilità |
|---|---|
| `errors.js` | `APLError` (tipo, dettaglio, posizione) |
| `array.js` | Modello dati `Arr`; helper (`mapLanes`, `collapseLanes`, `eachCoord`, `stridesOf`, `fromString`, ...) |
| `tokenizer.js` | Testo → token (numeri, nomi, glifi, stringhe, commenti, parole chiave `:If`...) con riga/colonna e testo della riga |
| `parser.js` | Token → albero sintattico per istruzione: funzioni, operatori, treni, dfn, indici, assegnazioni, asse `[k]` |
| `scalar.js` | Funzioni scalari: kernel numerici, estensione scalare, pervasione, `⎕CT` |
| `structural.js` | `⍴` `⍳` |
| `shape.js` | `, ⍪ ⌽ ⊖ ⍉ ↑ ↓` e replicate/expand `/ \ ⌿ ⍀` |
| `nested.js` | `≡ ≢ ⊂ ⊃ ⊆` |
| `search.js` | `∊ ⍳ ~` (diadici), `⍋ ⍒ ⍸ ⌷` |
| `random.js` | `?` (roll e deal) e generatore con seme `⎕RL` (Park-Miller) |
| `operators.js` | `/ \ ⌿ ⍀ ¨ ⍨`, prodotto interno `f.g`, esterno `∘.f`, composizione `∘`, treni |
| `sets.js` | `∪ ∩ ≠ ⍷` e forme diadiche di `⍸ ⍋ ⍒ ⊂` |
| `operators-advanced.js` | `⍣` (potenza, convergenza, inversa), `⍤` (rank), `⌸` (key), `@` (at), `⍥` (over) |
| `math.js` | `⌹` (inversa, sistemi, minimi quadrati con QR di Householder), `⊥` `⊤` |
| `text.js` | `⍕` (anche `p⍕x`, `w p⍕x`), `⍎`, `⎕UCS` |
| `format.js` | Stampa dei valori (numeri, `⎕PP`, `⎕PW`, matrici, rango ≥3, array annidati) |
| `axis.js` | Asse `[k]` sulle funzioni (vedi §5) |
| `tradfn.js` | Funzioni tradizionali `∇ ... ∇` e strutture di controllo (compilate in istruzioni con salti) |
| `interpreter.js` | Valutatore, workspace, ambiti, variabili di sistema, messaggi d'errore, `Book.interpreter` |

Le primitive si registrano in `apl.primitives["glifo"] = { monadic, dyadic }` con firma `(ctx, x)` e
`(ctx, a, x)`; aggiungerne una non richiede toccare il valutatore. Gli operatori in `apl.operators["glifo"]`
con firma `(ctx, operandi)`.

**Flusso di `run(source)`:** tokenizza → `splitSegments` separa le definizioni `∇ ... ∇` dal codice →
`splitStatements` divide in istruzioni (a capo e `⋄`) → `parseStatement` → `evaluate`. Il corpo delle dfn e le
espressioni delle funzioni `∇` si analizzano **alla prima chiamata** (così conoscono già quali nomi sono
funzioni). Le strutture di controllo si compilano subito in istruzioni con salti.

## 3. Modello dati

`Arr { shape, data, proto }`, immutabile. Elemento = numero (JavaScript `number`, doppia precisione) |
carattere (stringa di un carattere) | `Arr` annidato. `proto` è l'elemento di riempimento (0 o spazio).
Niente numeri complessi. Gli interi sono mostrati come in Dyalog: oltre i 32 bit si passa a notazione con
`E`.

## 4. Stato e modalità di esecuzione

- Un `Interpreter` ha un **workspace** (scope globale con variabili e funzioni dell'utente) che **persiste tra
  una `run` e l'altra**; `reset()` lo svuota. `Book.interpreter` è un'istanza condivisa unica.
- Variabili di sistema: `⎕IO` (0/1, default 1), `⎕PP` (1–34, default 10), `⎕PW` (42–32767, default 80), `⎕CT`
  (default 1E¯14), `⎕RL` (seme). Sola lettura: `⎕A`, `⎕D`, `⎕TS`. Funzione di sistema: `⎕UCS`.
- Ambiti: le dfn sono **lessicali** (vedono l'ambito in cui sono definite; dentro una dfn `⎕IO ⎕PP ⎕PW ⎕CT`
  sono locali); le funzioni `∇` sono **dinamiche** (le variabili non dichiarate nell'intestazione sono quelle del
  chiamante o globali; `;⎕IO` le rende locali).
- Esecuzione **sincrona**, senza timeout né interruzione. Limiti: `f⍣g` si ferma con `WS FULL` dopo
  1.000.000 passi; una ricorsione profonda esaurisce lo stack e dà `WS FULL`. **I cicli `:While`, `:Repeat` e
  i salti `→` non hanno limite**: un ciclo infinito blocca la pagina.
- Il risultato di un'istruzione si stampa se non è un'assegnazione né un risultato "shy"; dentro le funzioni
  `∇` anche le espressioni stampano.

## 5. Costrutti supportati

- **Letterali e sintassi:** numeri (`¯3`, `1E¯5`), stringhe `'testo'`, `⍬`, vettori per accostamento, `←`,
  `⎕←`, `⋄`, commenti `⍝`, parentesi, righe multiple.
- **Scalari:** `+ - × ÷ * ⍟ | ⌈ ⌊ ! ○ ~ ∧ ∨ ⍲ ⍱ < ≤ = ≥ > ≠`.
- **Struttura:** `⍴ ⍳ , ⍪ ⌽ ⊖ ⍉ ↑ ↓ / ⌿ \ ⍀ ≡ ≢ ⊂ ⊃ ⊆ ∊ ~ ⍋ ⍒ ⍸ ⌷ ⍷ ∪ ∩ ≠`, forme monadiche e diadiche dove esistono.
- **Operatori:** riduzione/scansione (anche a finestre), `¨ ⍨ ∘ . ⍣ ⍤ ⌸ @ ⍥`; treni e programmazione tacita
  (`⊢ ⊣`); operatori definiti dall'utente (dfn con `⍺⍺`/`⍵⍵`, anche con un nome).
- **Funzioni:** dfn (guardie, ricorsione `∇`, `⍺←`, risultato shy, su più righe); funzioni come valori;
  funzioni `∇` monadiche, diadiche, senza argomenti, con risultato `{r}←`, variabili locali.
- **Controllo (solo dentro `∇`):** `:If :ElseIf :Else :EndIf`, `:While`, `:Repeat :Until`, `:For x :In`,
  `:Select :Case :CaseList :Else`, `:Return :Leave :Continue :GoTo`, etichette e `→`.
- **Indicizzazione** `x[i]`, `m[i;j]` (lettura e assegnazione, con `⎕IO`); assegnazione **modificata**
  (`x+←1`, `x[2]+←1`), a **più nomi** (`(a b)←1 2`), **selettiva** (`(2↑x)←9`).
- **Asse `[k]`:** su `⌽ ⊖ , ⍪ ⊂ ⊃ ↑ / ⌿ \ ⍀`, su riduzioni/scansioni (`+/[1]`), `,[1.5]` (laminate) e sulle
  funzioni scalari (`m+[1]v`).
- **Numerica:** `⌹` (inversa, risoluzione di sistemi, minimi quadrati: `y⌹X`), `⊥ ⊤`, `⍣¯1` per primitive
  invertibili (`+ - ÷ * ⍟ ⌽ ⊖ ⍉ ~`), funzioni con argomento legato (`(2∘×)⍣¯1`) e loro composizioni.
- **Numeri casuali:** `?n`, `?0`, `m?n`; `⎕RL` riproducibile (l'algoritmo **non** è quello di Dyalog: **[DECISO]** non serve).
- **Stampa:** come Dyalog per array semplici (qualsiasi rango) e annidati; funzioni scritte da sole.
- **Testo:** `⍕`, `⍎`, `⎕UCS`, `⎕A`, `⎕D`.

Elenco esaustivo con esempi: `README.md` del repository e le liste in `tools/verifica/`.

## 6. Input e output

- **Ingresso:** stringa sorgente (anche multi-riga). **Nessun input interattivo**: `⍞` e `⎕` in lettura danno
  `NOT IMPLEMENTED`.
- **Uscita:** `{ output, error }`. `output` è il testo che Dyalog avrebbe stampato (una riga per risultato, con
  `\n` finale; anche parziale se c'è un errore). Nessun accesso a file o rete.

## 7. Errori

`error` è `null` oppure una stringa nel formato di Dyalog: `TIPO ERROR[: dettaglio]` + riga normalizzata
(rientrata di 6 spazi) + riga con `∧` sotto il punto dell'errore. Tipi: `SYNTAX`, `DOMAIN`, `LENGTH`, `RANK`,
`INDEX`, `VALUE`, `AXIS`, `WS FULL`, e due non-Dyalog: **`NOT IMPLEMENTED: funzionalità non ancora
disponibile: ...`** (la funzionalità esiste in Dyalog ma non qui) ed **`ERRORE INTERNO (bug dell'interprete)`**.
La riga mostrata appartiene alla funzione in cui è avvenuto l'errore, anche se definita in una `run` precedente
(ogni posizione porta il testo della propria riga). Dopo un errore l'ambito torna globale e il workspace resta.

## 8. Differenze note e limiti

Elenco aggiornato e dettagliato: `tools/verifica/finezze.md` (**finezze**: differenze di sola stampa, annotate
e non corrette per scelta **[DECISO]**). In sintesi:

- Gli errori dentro funzioni mostrano la riga del codice, non `nome[riga] testo` di Dyalog; la funzione non
  resta *sospesa* dopo l'errore.
- Posizione del `∧` e presenza del dettaglio dell'errore differiscono in vari casi di bordo.
- `⍷` e `⊆` diadico solo su vettori; `⍕` con precisione solo fino a rango 2; `⌹` solo su reali; `:For` su matrici
  itera sugli elementi in ordine di righe **[NON VERIFICATO]**.
- Una dfn non può restituire una funzione; l'asse non esiste su `⍉ ⍳` ecc.; nessuna funzione di sistema oltre
  quelle elencate; nessun namespace.
- Stampa di funzioni con un nome (` ∇f `) e dei treni **[NON VERIFICATO]**; rango 3 con elementi annidati e
  matrici annidate larghe **[NON VERIFICATO]**.
- `{⍺ ⍵}/1 2 3`: Dyalog mostra ` 1  2 3 ` (primo elemento annidato), il motore `1  2 3 `. **Aperto** (§HANDOFF).
- Non implementati (NOT IMPLEMENTED): `:Trap :Hold :With :AndIf :OrIf`, numeri complessi (`1J2`), `⎕FMT ⎕DL`
  e altre funzioni di sistema, input `⍞`/`⎕`.

## 9. Dipendenze e requisiti

Nessuna dipendenza esterna per il motore. Richiede un ambiente JavaScript con un oggetto globale `window`
(nel browser è lui; in Node si imposta `globalThis.window = globalThis`, come fa `tools/load-interpreter.js`).
Usa solo `Date` (per `⎕TS`).

## 10. Test e copertura

- **284 test automatici** in `tools/tests/*.test.js` (Node, nessuna installazione): `node tools/run-tests.js
  [filtro]`. Coprono tokenizer, parser, ogni gruppo di primitive e operatori, dfn, treni, funzioni `∇`, stampa,
  indicizzazione, assegnazioni, casuali, asse, annidati.
- **Test differenziali con Dyalog** (8 liste `stage1` … `stage6` in `tools/verifica/`): `node tools/verifica.js
  stageN` (genera) e `bash tools/verifica.sh stageN` (esegue Dyalog locale e mostra le differenze). Stato per
  stadio: `HANDOFF.md`. Metodologia: `TESTING.md`.
- Non esistono test automatici dei **capitoli** né dell'interfaccia (`core/ui/`): vedi `TESTING.md`.
