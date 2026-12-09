# HANDOFF: stato corrente del progetto

**Aggiornato:** 2026-12-09, al termine della conversazione di sviluppo del motore (stadi 1–6).
**Va aggiornato a ogni attività significativa.** In caso di contrasto con altri documenti, questo descrive lo
stato reale; le decisioni vincolanti restano quelle marcate **[DECISO]** negli altri documenti.

## 1. Stato in una frase

Il **motore APL è completo per le esigenze previste dal libro** (stadi 1–6 scritti, 284 test automatici
passano nel container di Claude); **nessun capitolo è stato scritto**; il **programma dei capitoli non è
definito** oltre alla scaletta di partenza. Il prossimo lavoro naturale è chiudere la verifica con Dyalog e
passare al capitolo 0.

## 2. Motore

Completato: tokenizer, parser, funzioni scalari e strutturali, operatori (compresi `⍣ ⍤ ⌸ @ ⍥` e operatori
definiti dall'utente), dfn, treni, funzioni `∇` con strutture di controllo, indicizzazione e assegnazioni (anche
modificata e selettiva), `⌹ ⊥ ⊤ ⍕ ⍎`, numeri casuali con seme, asse `[k]`, stampa di array semplici e annidati,
funzioni di sistema minime. Dettaglio: `ENGINE.md`.

**Verifica con Dyalog, stadio per stadio** (liste in `tools/verifica/`):

| Stadio | Contenuto | Stato |
|---|---|---|
| 1, 2a, 2b, 3a, 3b | Base, operatori e strutturali, indicizzazione e `?`, dfn e treni, operatori avanzati | Diff ricevuti e corretti |
| 4 | Funzioni `∇` e controllo | Diff ricevuto e corretto; **ri-esecuzione dopo le correzioni non confermata** |
| 5 | Stampa degli annidati, asse `[k]` | Diff ricevuto e corretto (prima parte); **ri-esecuzione non confermata**: l'ultimo diff incollato dall'utente coincideva con uno già gestito; **sonde sul caso `{⍺ ⍵}/1 2 3` in attesa** |
| 6 | Assegnazioni, operatori utente, `⍣¯1`, stampa di funzioni, `⎕A ⎕D ⎕TS ⎕UCS`, asse scalare | Diff ricevuto e corretto (valore di `x+←1`, `(a b)←1`, `a b←1 2`, `(8↑x)←0`, errori dell'asse scalare); **ri-esecuzione non confermata** (173 espressioni) |

Ultima consegna al repository: correzioni dello stadio 6 (solo file modificati); l'utente non ha ancora confermato
l'integrazione nel proprio repository.

## 3. Libro (interfaccia e contenuti)

- Completata: struttura, tema scuro, indice, editor con Esegui/`Ctrl+Invio`, tastiera APL, esercizi con hint a
  gradini/soluzione/verifica automatica, traduzione APL nascosta, progressi con esporta/importa, grafici SVG.
  Provata con browser headless nel container di Claude; **non** esiste una verifica automatica permanente.
- Contenuti: **nessun capitolo**. `chapters/manifest.js` è vuoto; `99-esempio` è un capitolo tecnico (commentato).

## 4. Problemi conosciuti

1. **`{⍺ ⍵}/1 2 3`**: Dyalog mostra ` 1  2 3 ` (primo elemento annidato), il motore `1  2 3 `. Potrebbe essere
   una differenza di struttura nella riduzione, non solo di stampa. Sonde nella sezione 11 di `stage5.txt`.
2. **Etichetta `name`** del motore ancora "Dyalog-compatibile in JavaScript (stadio 3)" (cosmetico).
3. **README del repository con due frasi superate:** "`⍣` con un conteggio negativo (la funzione inversa) non
   esiste" e "una funzione scritta da sola non si può mostrare" (oggi entrambe sono implementate).
4. **Nessun limite di iterazioni** nei cicli `:While`/`:Repeat`/`→`: un ciclo infinito blocca la pagina.
5. Errori in funzioni: mostrano la riga del codice (non `f[1] riga`) e la funzione non resta sospesa
   (finezze annotate in `tools/verifica/finezze.md`).
6. **Stampa di funzioni:** Dyalog mostra treni, funzioni derivate e dfn complesse con un formato proprio (annotato
   in `finezze.md`, non imitato); coincidono `{⍵}`, `+/` e le funzioni con nome definite da dfn o `∇` (` ∇sq `).
   **[NON VERIFICATO]**: rango 3 con annidati, matrici annidate larghe, `:For` su matrici; `⍷`/`⊆` su matrici non implementati.
7. Non esiste uno strumento permanente per verificare gli esercizi dei capitoli (`TESTING.md` §4).
8. Non implementato per scelta (NOT IMPLEMENTED): `:Trap :Hold :With :AndIf :OrIf`, numeri complessi, `⎕FMT`,
   `⎕DL`, input `⍞`/`⎕`, asse su `⍉ ⍳ ...`.

## 5. Decisioni già prese

Vedi i marcatori **[DECISO]** in `PROJECT.md`, `CURRICULUM.md`, `DEVELOPMENT.md`, `TESTING.md`. In sintesi: libro
locale, desktop, tema scuro, offline; tre livelli indipendenti (contenuti/interfaccia/motore); interprete
JavaScript non completo né ottimizzato ma con controllo di flusso; esercizi con verifica per proprietà, hint a
gradini, soluzione separata, traduzione APL nascosta; capitoli su richiesta, uno alla volta, capitolo 0 da
programmatore; statistica più approfondita; finezze di stampa annotate e non corrette; consegna dei soli file
modificati + messaggio di commit.

## 6. Questioni aperte (richiedono l'approvazione dell'utente)

1. Articolazione in moduli e capitoli e dimensione dei capitoli (`CURRICULUM.md` §3, §5).
2. Matematica: blocco dedicato (scaletta voce 2) oppure introdotta al bisogno (richiesta corrente).
3. Collocazione del capitolo su verosimiglianza, bias e varianza (proposta di Claude non approvata).
4. Origine dei dati degli esperimenti; come calcolare autovalori/SVD per la PCA.
5. Contenuti dettagliati del capitolo 0.
6. Come condividere il motore con altri libri (copia, sottomodulo, pacchetto); nome del namespace `APLBook`
   fisso; interruzione di esecuzioni lunghe; istanze multiple nel contratto pubblico.
7. Ambito esatto della regola "chiedere conferma prima di un aggiornamento".
8. Versione di Dyalog usata e browser da supportare; licenza del progetto.
9. Criteri di accettazione di un capitolo (`TESTING.md` §5 li propone) e script di verifica degli esercizi.

## 7. Prossime attività consigliate (in ordine)

1. L'utente esegue `bash tools/verifica.sh stage4`, `stage5` e `stage6` e incolla i diff; Claude li classifica
   (finezza / errore di comportamento) e corregge solo gli errori semplici.
2. Chiarire il caso `{⍺ ⍵}/1 2 3` con le sonde di `stage5`.
3. Piccola pulizia (se approvata): etichetta `name`, frasi superate del README, limite di iterazioni.
4. Approvare il curriculum minimo necessario e compilare il brief del **capitolo 0** (`CHAPTER_TEMPLATE.md`).
5. Valutare lo script di verifica degli esercizi dei capitoli (`TESTING.md` §4).
6. Scrivere il capitolo 0, un capitolo per conversazione.

## 8. Riferimenti operativi

- Test del motore: `node tools/run-tests.js [filtro]` (284 test, 23 file).
- Verifica con Dyalog: `node tools/verifica.js stageN` poi `bash tools/verifica.sh stageN` (WSL Ubuntu con
  Dyalog installato; `DYALOG=percorso` se necessario).
- Ambiente dell'utente: Windows con Ubuntu in WSL, git, Dyalog installato in WSL. Claude non ha Dyalog.
