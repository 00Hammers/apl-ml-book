/* Testo e codice:

     ⍕x     x scritto come testo, com'è mostrato nella sessione
     p⍕x    x con p decimali (p negativo: notazione scientifica con |p| cifre)
     w p⍕x  come sopra, ma ogni numero occupa w posizioni
     ⍎t     esegue il testo t come codice APL e ne dà il risultato */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { Arr, fromString, fail } = apl;
  const { toInteger } = apl.numeric;
  apl.primitives = apl.primitives || {};

  /* Da righe di testo a un array di caratteri: un vettore (una riga) o una matrice. */
  function charArray(lines, rank) {
    if (rank <= 1) return fromString(lines.join(""));
    const width = Math.max(0, ...lines.map((line) => line.length));
    return new Arr([lines.length, width], lines.flatMap((line) => Array.from(line.padEnd(width))), " ");
  }

  /* ⍕x: lo stesso testo della sessione, ma senza andare a capo a ⎕PW. */
  function format(ctx, x) {
    const lines = apl.formatLines(x, { pp: ctx.pp, pw: Number.MAX_SAFE_INTEGER });
    return charArray(lines, x.rank);
  }

  /* Un numero con `p` decimali; con p negativo, in notazione scientifica con |p| cifre.
     Restituisce il testo e la larghezza che occupa con il segno: -0.001 con 2 decimali si scrive 0.00
     (niente ¯0.00), ma lo spazio per il segno resta riservato (verificato con Dyalog). */
  function withPrecision(x, p) {
    const sign = x < 0 ? "¯" : "";
    if (p >= 0) {
      const text = Math.abs(x).toFixed(p);
      return { text: (/[1-9]/.test(text) ? sign : "") + text, length: sign.length + text.length };
    }
    const [mantissa, exponent] = Math.abs(x).toExponential(-p - 1).split("e");
    const e = Number(exponent);
    const text = `${sign}${mantissa}E${e < 0 ? "¯" + -e : e}`;
    return { text, length: text.length };
  }

  /* p⍕x e w p⍕x */
  function formatWith(ctx, left, x) {
    if (left.rank > 1 || left.count < 1 || left.count > 2) fail("LENGTH ERROR");
    if (x.rank > 2) fail("NOT IMPLEMENTED", "funzionalità non ancora disponibile: ⍕ con precisione su array di rango maggiore di 2");
    if (x.data.some((e) => typeof e !== "number")) fail("DOMAIN ERROR");

    const [width, precision] = left.count === 2 ? left.data.map((n) => toInteger(n, ctx)) : [null, toInteger(left.data[0], ctx)];
    const rows = x.rank === 2 ? x.shape[0] : 1;
    const cols = x.rank === 2 ? x.shape[1] : x.count;
    const shown = x.data.map((value) => withPrecision(value, precision));

    // Con la sola precisione ogni colonna è larga quanto il suo numero più largo, più uno spazio
    // davanti, e allineata a destra (verificato con Dyalog: 2⍕3.14159 è " 3.14")
    const columnWidths = Array.from({ length: cols }, (_, c) =>
      1 + Math.max(0, ...Array.from({ length: rows }, (__, r) => shown[r * cols + c].length))
    );
    const cell = (r, c) => {
      const { text } = shown[r * cols + c];
      if (width === null) return text.padStart(columnWidths[c]);
      return text.length > width ? "*".repeat(width) : text.padStart(width);
    };

    const lines = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (__, c) => cell(r, c)).join(""));
    return charArray(lines, x.rank);
  }

  /* ⍎t */
  function execute(ctx, text) {
    if (text.rank > 1 || text.data.some((e) => typeof e !== "string")) fail("DOMAIN ERROR");
    return ctx.execute(text.data.join(""));
  }

  /* ⎕UCS: da caratteri a codici e viceversa (anche in array annidati). */
  function ucs(x) {
    const data = x.data.map((e) => {
      if (e instanceof Arr) return ucs(e);
      if (typeof e === "string") return e.codePointAt(0);
      if (Number.isInteger(e) && e >= 0 && e <= 0x10ffff) return String.fromCodePoint(e);
      return fail("DOMAIN ERROR");
    });
    return new Arr(x.shape.slice(), data, typeof data[0] === "string" ? " " : 0);
  }

  /* Le funzioni di sistema: stanno nel workspace come le funzioni dell'utente. */
  apl.systemFunctions = { "⎕UCS": { monadic: ucs } };

  apl.primitives["⍕"] = { monadic: format, dyadic: formatWith };
  apl.primitives["⍎"] = { monadic: execute };
})((window.APLBook = window.APLBook || {}));
