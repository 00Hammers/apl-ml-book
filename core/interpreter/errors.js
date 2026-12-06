/* Errori dell'interprete APL.

   Un errore ha un tipo (DOMAIN ERROR, LENGTH ERROR, ...), un dettaglio facoltativo
   e la posizione nel sorgente a cui si riferisce, usata per mostrare il segno ∧
   sotto la riga che l'ha causato, come fa Dyalog. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});

  class APLError extends Error {
    constructor(kind, detail = "", pos = null) {
      super(detail ? `${kind}: ${detail}` : kind);
      this.kind = kind;
      this.detail = detail;
      this.pos = pos; // { line, col } oppure null se non ancora nota
    }
  }

  /* Scorciatoia: lancia un errore APL. Si può usare anche dentro un'espressione. */
  function fail(kind, detail) {
    throw new APLError(kind, detail);
  }

  apl.APLError = APLError;
  apl.fail = fail;
})((window.APLBook = window.APLBook || {}));
