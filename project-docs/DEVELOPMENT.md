# DEVELOPMENT: convenzioni di sviluppo

Regole permanenti. Per lo stato dei lavori: `HANDOFF.md`; per le verifiche: `TESTING.md`.

## 1. Organizzazione del repository

```
apl-ml-book/
├── index.html            pagina unica: carica stili e script nell'ordine giusto
├── README.md
├── project-docs/         questa documentazione
├── core/
│   ├── interpreter/      motore APL (indipendente da tutto il resto)
│   ├── ui/               interfaccia: indice, editor, tastiera, esercizi, grafici SVG, progressi
│   ├── styles/           tema scuro, impaginazione, componenti
│   ├── fonts/            DejaVu Sans Mono ridotto (glifi APL)
│   └── vendor/katex/     KaTeX (copia locale)
├── chapters/
│   ├── manifest.js       elenco dei capitoli
│   └── NN-nome/chapter.js
└── tools/                test del motore, liste di verifica con Dyalog, script
```

**[DECISO]** Tre livelli indipendenti: **contenuti** (`chapters/`: solo descrizioni dichiarative, nessuna
logica), **interfaccia** (`core/ui`, `core/styles`: tastiera, editor ed esercizi sono APL-specifici, ma
l'interfaccia non sa nulla dell'implementazione interna di APL) e **motore** (`core/interpreter`: non sa
nulla di DOM né di capitoli). Aggiungere un capitolo significa aggiungere una cartella e una riga al manifest,
senza toccare il resto.

## 2. Tecnologie e dipendenze

- **[DECISO]** HTML, CSS e JavaScript **vanilla**; script classici che condividono `window.APLBook` (niente
  moduli ES, niente build, niente server: la pagina deve aprirsi da `file://`). Funziona **offline**.
- **[DECISO]** Dipendenze al minimo. Ammesse e già presenti: **KaTeX 0.19.1** (formule, copia locale in
  `core/vendor/katex/`, licenza MIT) e **DejaVu Sans Mono** ridotto (glifi APL, licenza in
  `core/fonts/`). Qualunque altra dipendenza richiede approvazione esplicita.
- **[DECISO]** Solo uso locale e solo desktop; tema scuro ispirato a Claude (sfondo grigio-bruno caldo, testo
  crema, accento terracotta; serif per il testo, sans per l'interfaccia, monospazio per il codice).
- Node.js serve solo per gli strumenti di sviluppo (`tools/`), non per usare il libro.

## 3. Convenzioni

- **Lingua:** italiano per testi, commenti, messaggi e documentazione. Identificatori nel codice in inglese
  o italiano come nel codice esistente (prevale la coerenza con il file che si modifica).
- **Codice:** **[DECISO]** semplice, ben formattato, leggibile da chi lo modifica a mano; funzioni piccole e 
  con un solo compito; meno dipendenze possibili.
- **Capitoli:** cartella `chapters/NN-nome-in-minuscolo-con-trattini/` con `chapter.js`; `id` uguale al nome
  della cartella; il numero prima del primo trattino è quello mostrato nell'indice (`99-esempio` è un
  capitolo tecnico commentato nel manifest, non fa parte del programma). Altri file dentro la cartella di un
  capitolo (dati, script): **[DA DEFINIRE]** (non previsti oggi).
- **File di test:** `tools/tests/<argomento>.test.js`. **Liste di verifica:** `tools/verifica/stageN.txt`.

## 4. Formato di un capitolo

```js
APLBook.registerChapter({
  id: "NN-nome", title: "Titolo", subtitle: "facoltativo",
  blocks: [ /* blocchi in ordine */ ],
});
```

| `type` | Campi | Risultato |
|---|---|---|
| `heading` | `text`, `level` (2 o 3) | titolo di sezione |
| `text` / `html` / `note` | `text` / `html` / `text` | paragrafo / HTML libero / riquadro in evidenza |
| `code` | `code` | codice mostrato, non eseguibile |
| `math` | `tex`, `apl` (facoltativo) | formula; con `apl`, un tasto mostra/nasconde la traduzione |
| `example` | `code` | editor eseguibile precompilato |
| `exercise` | vedi sotto | esercizio guidato |
| `plot` | `series`, `title`, `xLabel`, `yLabel`, `caption` | grafico SVG (`kind`: `line` o `scatter`) |

Il testo può contenere formule in linea `$\bar{x}$` (in una stringa JavaScript il backslash si raddoppia).

```js
{ type: "exercise", id: "media",            // unico nel capitolo (chiave dei progressi)
  title: "La media",
  prompt: "<p>Cosa ottenere, senza dire come.</p>",
  starter: "media←{\n  ⍝ ...\n}",           // facoltativo
  hints: ["idea", "primitive utili", "quasi lo scheletro"],   // a gradini
  solution: "media←{(+/⍵)÷≢⍵}",
  explanation: "<p>...</p>",                // facoltativo
  tests: [ { call: "media 1 2 3 4", expect: "2.5" },
           { call: "media 0.1 0.2 0.3", expect: "0.2", tol: 1e-9 } ] }
```

Un test confronta due **espressioni APL**: passa se `(expect)≡(call)` oppure, con `tol`, se
`tol≥⌈/|,(call)-(expect)`. Il pulsante Verifica esegue il codice dell'editor e poi i test. Per risultati casuali o
iterativi si verificano proprietà (dimensioni, convergenza). Un nuovo tipo di blocco si aggiunge con una funzione
in `renderers` di `core/ui/blocks.js`. Dettagli e esempio completo: `README.md`, `chapters/99-esempio/`.

Progressi: `localStorage`, chiave `apl-ml-book:progress:v1` (esercizi completati e bozze); esporta/importa JSON dalla
barra laterale. La tastiera APL è unica in fondo alla pagina; elenco glifi in `core/ui/glyphs.js`.
Editor: `Ctrl+Invio` esegue, `Tab` inserisce due spazi.

## 5. Principi di modularità

- Un capitolo **non** contiene logica né dipende da altri capitoli a livello di codice (solo di contenuto).
- L'interfaccia parla con il motore **solo** attraverso `APLBook.interpreter` (`ENGINE_INTEGRATION.md`).
- Il motore non sa nulla di libro, DOM, capitoli: si può usare in un altro libro.
- Un file per compito; aggiungere una primitiva = aggiungere una voce, non toccare il valutatore.

## 6. Modifiche al motore

**[DECISO]** (indicazione dell'utente) Durante la **produzione ordinaria dei capitoli il motore non si modifica**,
salvo necessità esplicita; niente refactoring non richiesti né modifiche architetturali.

**[PROPOSTA]** (procedura, da approvare) Se un capitolo ha bisogno di una funzionalità mancante o scopre un
difetto: fermarsi, segnalarlo con un esempio minimo e proporre la modifica come attività separata; si procede
solo con approvazione esplicita. Ogni correzione al motore porta con sé un test.

## 7. Gestione delle modifiche e consegna

- **[DECISO]** L'utente versiona con **git**. Regola di consegna attuale (ultima in ordine di tempo, annulla le
  precedenti "solo la cartella `verifica/`" e "intera cartella"): **restituire soltanto i file creati o
  modificati**, con i loro percorsi (di norma uno zip con la stessa struttura di cartelle, da scompattare sopra
  il progetto), **senza toccare i file non coinvolti**; più un **messaggio di commit**.
- **[DECISO]** L'utente ha chiesto di essere interpellato prima di fare aggiornamenti. In pratica: dopo
  aver proposto un piano e ricevuto "procedi", si esegue quel piano; non si estende lo scopo senza chiedere.
  *Ambito esatto della regola:* **[DA DEFINIRE]** (confermare).
- A fine di ogni attività significativa si **aggiorna `HANDOFF.md`** e, se cambia una decisione, il documento
  che la contiene (con il marcatore giusto: una proposta non diventa decisione da sola).
- Mai presentare una proposta come decisione; mai inventare per colmare lacune: chiedere.

## 8. Come lavora Claude per ogni attività

1. Leggere `HANDOFF.md`, il brief del capitolo (`CHAPTER_TEMPLATE.md`) e i documenti pertinenti.
2. Se mancano informazioni essenziali, chiedere prima di scrivere.
3. Produrre i file con i test corrispondenti; eseguire ciò che si può nel container.
4. Consegnare i file modificati + messaggio di commit + resoconto di verifica secondo `TESTING.md`.
5. Aggiornare `HANDOFF.md`.
