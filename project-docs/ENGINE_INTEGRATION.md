# ENGINE_INTEGRATION: contratto per incorporare il motore

Obiettivo architetturale: **un interprete autonomo, modulare e indipendente dai contenuti**, riusabile in altri
libri interattivi senza conoscerne o modificarne l'interno. Questo documento descrive **come oggi** lo si usa;
ciò che non è ancora definito è segnalato **[DA DEFINIRE]**. Dettagli interni: `ENGINE.md`.

## 1. Come si incorpora

Il motore è la cartella **`core/interpreter/`** (19 file `.js`).
**[DA DEFINIRE]** come condividerla tra libri in futuro: per ora si copia la cartella.

Si caricano i file con tag `<script>` classici (niente moduli ES: servono per aprire la pagina da `file://`),
**in quest'ordine** (ogni file usa quelli sopra):

```
errors.js  array.js  tokenizer.js  parser.js  scalar.js  structural.js  shape.js  nested.js  search.js
random.js  operators.js  sets.js  operators-advanced.js  math.js  text.js  format.js  axis.js  tradfn.js
interpreter.js
```

La fonte di verità dell'ordine è l'elenco dei tag in `index.html` del libro: se si aggiunge un file al motore
va aggiornato lì (i test in Node leggono l'elenco da lì).

Dipendenze esterne: **nessuna**. Il motore non usa il DOM; richiede solo un oggetto globale chiamato `window`
e crea il namespace `window.APLBook`. Il nome `APLBook` è **fisso** nel codice (**[DA DEFINIRE]** se un altro
libro ha bisogno di un nome diverso: non è configurabile).

## 2. API pubblica (attuale)

Dopo il caricamento esiste `APLBook.interpreter`:

```js
APLBook.interpreter = {
  name,            // stringa descrittiva (facoltativa, per mostrarla all'utente)
  run(source),     // -> { output: string, error: string | null }
  reset(),         // svuota il workspace (variabili e funzioni definite)
};
```

| Aspetto | Contratto |
|---|---|
| **Inizializzazione** | Nessuna: caricare gli script basta. Esiste già un'istanza pronta. |
| **Esecuzione** | `run(source)` esegue l'intero testo (anche multi-riga: istruzioni separate da a capo o `⋄`, definizioni `∇ ... ∇`). È **sincrona**. Non lancia eccezioni per errori APL: li restituisce in `error`. |
| **Output** | `output`: testo che Dyalog avrebbe stampato, righe terminate da `\n`, spazi in coda significativi (si mostra in un elemento a spaziatura fissa, come `<pre>`). Parziale se c'è un errore. |
| **Errori** | `error`: `null` oppure testo multi-riga nel formato di Dyalog (`TIPO ERROR: dettaglio`, riga, riga con `∧`). Si mostra dopo l'output. Tipi e significato: `ENGINE.md` §7. |
| **Stato** | Il workspace **persiste** tra una `run` e l'altra. Chi integra decide quando fare `reset()` (il libro lo fa all'apertura di ogni capitolo). |
| **Input** | Nessun input interattivo (`⍞`, `⎕`): danno `NOT IMPLEMENTED`. Dati e parametri entrano come testo APL nel sorgente. |
| **Configurazione** | Nessuna API JavaScript. Si configura *dentro* l'APL con le variabili di sistema (`⎕IO←0`, `⎕PP←6`, `⎕PW←100`, `⎕CT`, `⎕RL←seme`). |
| **Limiti** | Nessun timeout né interruzione; un ciclo infinito blocca il chiamante. Chi integra deve saperlo (**[DA DEFINIRE]** se serve un meccanismo di interruzione). |

## 3. Esempio minimo (browser)

Verificato: apre da `file://`, stampa `2.8`, mostra l'errore con `∧`, mantiene lo stato e lo azzera con `reset()`.

```html
<!DOCTYPE html>
<html lang="it">
<head><meta charset="utf-8"><title>Esempio minimo</title></head>
<body>
  <textarea id="src" rows="4" cols="50">v←3 1 4 1 5
(+/v)÷≢v</textarea>
  <button id="run">Esegui</button>
  <pre id="out"></pre>

  <!-- Il motore (cartella copiata in engine/), nell'ordine indicato sopra -->
  <script src="engine/errors.js"></script>
  <script src="engine/array.js"></script>
  <script src="engine/tokenizer.js"></script>
  <script src="engine/parser.js"></script>
  <script src="engine/scalar.js"></script>
  <script src="engine/structural.js"></script>
  <script src="engine/shape.js"></script>
  <script src="engine/nested.js"></script>
  <script src="engine/search.js"></script>
  <script src="engine/random.js"></script>
  <script src="engine/operators.js"></script>
  <script src="engine/sets.js"></script>
  <script src="engine/operators-advanced.js"></script>
  <script src="engine/math.js"></script>
  <script src="engine/text.js"></script>
  <script src="engine/format.js"></script>
  <script src="engine/axis.js"></script>
  <script src="engine/tradfn.js"></script>
  <script src="engine/interpreter.js"></script>

  <script>
    const apl = APLBook.interpreter;
    document.getElementById("run").onclick = () => {
      const { output, error } = apl.run(document.getElementById("src").value);
      document.getElementById("out").textContent = output + (error ? error + "\n" : "");
    };
  </script>
</body>
</html>
```

## 4. Esempio minimo (Node, per test automatici)

Verificato. Serve un `window` globale prima di caricare i file.

```js
const fs = require("fs");
const vm = require("vm");
const files = [ /* gli stessi 19 file, nello stesso ordine */ ];

globalThis.window = globalThis;
for (const f of files) vm.runInThisContext(fs.readFileSync(`engine/${f}`, "utf8"), { filename: f });

const { run, reset } = globalThis.APLBook.interpreter;
console.log(run("+/⍳10"));   // { output: '55\n', error: null }
```

Il repository del libro lo fa con `tools/load-interpreter.js`, che restituisce `APLBook.apl`: da lì si
ottiene `new apl.Interpreter()` per avere **istanze separate** (usate dai test).

## 5. Ciò che NON è stabilizzato

- **Istanze multiple:** `APLBook.interpreter` è un'istanza condivisa. `APLBook.apl.Interpreter` (con
  `run`, `reset`) permette più istanze, ma non fa parte del contratto pubblico: **[DA DEFINIRE]**.
- **Namespace interno `APLBook.apl`** (primitive, `Arr`, ecc.): non è API; può cambiare. Serve solo ai test e
  a chi estende il motore.
- **Esecuzione di un esercizio dall'interfaccia** (confronto `call`/`expect`/`tol`): non è nel motore, è
  nell'interfaccia del libro (`core/ui/blocks.js`); un nuovo libro deve riscriverla o copiarla.
- **Versionamento** del motore e **registro delle modifiche**: non definiti.
- **Etichetta `name`:** nel codice dice ancora "stadio 3" (non aggiornata): cosmetico, vedi `HANDOFF.md`.
- **Personalizzazione dell'output** (callback per `⎕←`, eventi, streaming): non esiste.

## 6. Cosa deve fare chi integra

1. Copiare `core/interpreter/` senza modificarla; caricare i 19 file nell'ordine indicato.
2. Mostrare `output` in un elemento a larghezza fissa e `error` dopo l'output; non fare `trim` dell'output.
3. Chiamare `reset()` quando una nuova unità (capitolo, scheda) deve partire pulita.
4. Fornire un font con i glifi APL e un modo per digitarli (nel libro: `core/ui/glyphs.js` e `keyboard.js`).
5. Tenere presente i limiti di `ENGINE.md` §8 (differenze da Dyalog) per non promettere compatibilità totale.
