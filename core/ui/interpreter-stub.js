/* Interprete segnaposto.

   Il libro parla con l'interprete solo attraverso Book.interpreter, che deve avere
   questa forma:

     run(source)  ->  { output: string, error: string | null }
     reset()      ->  svuota il workspace (variabili e funzioni definite)

   - `source` è l'intero contenuto dell'editor, anche su più righe.
   - `output` è il testo che Dyalog avrebbe stampato (anche parziale, se c'è un errore).
   - `error` è il messaggio d'errore, oppure null.

   Lo stub si attiva solo se nessun interprete vero è stato caricato prima. */

(function (Book) {
  if (Book.interpreter) return;

  Book.interpreter = {
    name: "non installato",
    isStub: true,

    run() {
      return {
        output: "",
        error: "L'interprete APL non è ancora installato (manca core/interpreter/).",
      };
    },

    reset() {},
  };
})((window.APLBook = window.APLBook || {}));
