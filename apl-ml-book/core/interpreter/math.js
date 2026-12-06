/* Calcolo con matrici e basi numeriche:

     ⌹  inversa di una matrice / soluzione di sistemi e minimi quadrati (b⌹A)
     ⊥  decode: da cifre in una base a numero      ⊤  encode: da numero a cifre in una base

   ⌹ usa la fattorizzazione QR con riflessioni di Householder: per una matrice con più righe
   che colonne dà la soluzione ai minimi quadrati, ed è ciò che serve alla regressione lineare. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { Arr, vector, scalar, product, fail } = apl;
  apl.primitives = apl.primitives || {};

  /* ---------- ⌹ ---------- */

  /* Gli elementi di una matrice (rango 2) come lista di righe; un vettore è una colonna. */
  function rowsOf(x) {
    if (x.data.some((e) => typeof e !== "number")) fail("DOMAIN ERROR");
    if (x.rank === 1) return x.data.map((v) => [v]);
    const cols = x.shape[1];
    return Array.from({ length: x.shape[0] }, (_, i) => x.data.slice(i * cols, (i + 1) * cols));
  }

  const fromRows = (rows, cols) => new Arr([rows.length, cols], rows.flat());

  /* Risolve A x = B ai minimi quadrati (A è m×n con m ≥ n), con riflessioni di Householder. */
  function solveQr(A, B) {
    const m = A.length;
    const n = A[0].length;
    const k = B[0].length;
    const a = A.map((row) => row.slice());
    const b = B.map((row) => row.slice());

    for (let j = 0; j < n; j++) {
      let norm = 0;
      for (let i = j; i < m; i++) norm += a[i][j] * a[i][j];
      norm = Math.sqrt(norm);
      if (norm === 0) fail("DOMAIN ERROR"); // colonna nulla: la matrice è singolare

      // Il vettore della riflessione che azzera la colonna j sotto la diagonale
      const alpha = a[j][j] > 0 ? -norm : norm;
      const v = [];
      for (let i = j; i < m; i++) v.push(a[i][j]);
      v[0] -= alpha;
      const vv = v.reduce((sum, e) => sum + e * e, 0);
      if (vv === 0) continue;

      const reflect = (matrix, from, to) => {
        for (let c = from; c < to; c++) {
          let dot = 0;
          for (let i = j; i < m; i++) dot += v[i - j] * matrix[i][c];
          const factor = (2 * dot) / vv;
          for (let i = j; i < m; i++) matrix[i][c] -= factor * v[i - j];
        }
      };
      reflect(a, j, n);
      reflect(b, 0, k);
    }

    // R x = (primi n elementi di Qᵀb), per sostituzione all'indietro
    const largest = Math.max(...Array.from({ length: n }, (_, j) => Math.abs(a[j][j])));
    for (let j = 0; j < n; j++) if (Math.abs(a[j][j]) <= largest * 1e-13) fail("DOMAIN ERROR");

    const x = Array.from({ length: n }, () => new Array(k).fill(0));
    for (let c = 0; c < k; c++) {
      for (let i = n - 1; i >= 0; i--) {
        let sum = b[i][c];
        for (let l = i + 1; l < n; l++) sum -= a[i][l] * x[l][c];
        x[i][c] = sum / a[i][i];
      }
    }
    return x;
  }

  const transpose = (rows) => rows[0].map((_, c) => rows.map((row) => row[c]));
  const multiply = (P, Q) => P.map((row) => Q[0].map((_, c) => row.reduce((sum, e, i) => sum + e * Q[i][c], 0)));

  /* A x = B con meno righe che colonne: la soluzione di norma minima, x = Aᵀ (A Aᵀ)⁻¹ B. */
  function solve(A, B) {
    if (A.length >= A[0].length) return solveQr(A, B);
    const At = transpose(A);
    return multiply(At, solveQr(multiply(A, At), B));
  }

  function inverse(ctx, x) {
    if (x.rank === 0) return apl.primitives["÷"].monadic(ctx, x);
    if (x.rank > 2) fail("RANK ERROR");
    if (x.count === 0) fail("DOMAIN ERROR");

    const A = rowsOf(x);
    const identity = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
    return fromRows(solve(A, identity), A.length);
  }

  /* b⌹A: la soluzione di A x = b (ai minimi quadrati se A ha più righe che colonne). */
  function divide(ctx, b, a) {
    if (a.rank > 2 || b.rank > 2 || a.rank === 0 || b.rank === 0) fail("RANK ERROR");
    const A = rowsOf(a);
    const B = rowsOf(b);
    if (A.length !== B.length) fail("LENGTH ERROR");

    if (A.length < A[0].length) fail("LENGTH ERROR"); // meno equazioni che incognite (verificato)
    const x = solve(A, B);
    if (b.rank === 1) return a.rank === 1 ? scalar(x[0][0]) : vector(x.map((row) => row[0]));
    return fromRows(x, B[0].length);
  }

  /* ---------- ⊥ e ⊤ ---------- */

  const numbersOnly = (x) => (x.data.some((e) => typeof e !== "number") ? fail("DOMAIN ERROR") : x);

  /* a⊥b: le cifre b (sul primo asse) in base a. a è una base sola o una per cifra.
     2⊥1 0 1 vale 5;  24 60 60⊥1 2 3 vale 3723. */
  function decode(ctx, a, b) {
    numbersOnly(a);
    numbersOnly(b);
    if (a.rank > 1) fail("RANK ERROR");

    const digits = b.rank === 0 ? 1 : b.shape[0];
    const bases = a.count === 1 ? new Array(digits).fill(a.data[0]) : a.data;
    if (bases.length !== digits) fail("LENGTH ERROR");

    const columns = b.rank === 0 ? 1 : product(b.shape.slice(1));
    const data = new Array(columns);
    for (let c = 0; c < columns; c++) {
      let value = 0;
      for (let i = 0; i < digits; i++) value = value * bases[i] + b.data[i * columns + c];
      data[c] = value;
    }
    return new Arr(b.rank === 0 ? [] : b.shape.slice(1), data);
  }

  /* a⊤b: b scritto in base a (una base per cifra, da quella più grande a sinistra).
     2 2 2⊤5 vale 1 0 1;  24 60 60⊤3723 vale 1 2 3.  Una base 0 prende tutto il resto. */
  function encode(ctx, a, b) {
    numbersOnly(a);
    numbersOnly(b);
    if (a.rank > 1) fail("RANK ERROR");

    const bases = a.data;
    const residue = apl.scalarKernels["|"];
    const data = new Array(bases.length * b.count);

    b.data.forEach((number, j) => {
      let rest = number;
      for (let i = bases.length - 1; i >= 0; i--) {
        const digit = bases[i] === 0 ? rest : residue(bases[i], rest, ctx);
        data[i * b.count + j] = digit;
        rest = bases[i] === 0 ? 0 : (rest - digit) / bases[i];
      }
    });
    return new Arr([...a.shape, ...b.shape], data);
  }

  apl.primitives["⌹"] = { monadic: inverse, dyadic: divide };
  apl.primitives["⊥"] = { dyadic: decode };
  apl.primitives["⊤"] = { dyadic: encode };
})((window.APLBook = window.APLBook || {}));
