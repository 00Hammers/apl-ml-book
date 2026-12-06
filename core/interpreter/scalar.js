/* Funzioni scalari: + - × ÷ * ⍟ | ⌈ ⌊ ! ○ ~ ∧ ∨ ⍲ ⍱ < ≤ = ≥ > ≠

   Una funzione scalare agisce su ogni coppia di elementi indipendentemente dagli altri.
   Il codice è diviso in due parti:

     1. i KERNEL: cosa fa la funzione su singoli numeri (es. la somma di due numeri);
     2. la PERVASIONE: come applicare un kernel a interi array, con
          - estensione scalare: uno scalare si abbina a ogni elemento dell'altro array;
          - discesa negli elementi annidati: se un elemento è a sua volta un array,
            la funzione si applica ai suoi elementi, e così via.

   Un kernel monadico è (x, ctx) -> numero, uno diadico è (a, b, ctx) -> numero.
   `ctx` è l'interprete: da lui si leggono la tolleranza ⎕CT e gli altri valori di sistema. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { APLError, Arr, product, toElement, toArr, fail } = apl;
  apl.primitives = apl.primitives || {};

  /* ---------- Controlli e utilità numeriche ---------- */

  const num = (x) => (typeof x === "number" ? x : fail("DOMAIN ERROR"));
  const bool = (x) => (x === 0 || x === 1 ? x : fail("DOMAIN ERROR"));
  const finite = (r) => (Number.isFinite(r) ? r : fail("DOMAIN ERROR"));

  /* Fuori dal campo dei float a 64 bit (circa ±1.79E308) Dyalog segnala questo errore. */
  const OVERFLOW = "⎕FR=645 limits arithmetic to the range +/-1.79E308 (approx)";
  const bounded = (r) => (Number.isFinite(r) ? r : fail("DOMAIN ERROR", OVERFLOW));

  /* Uguaglianza con tolleranza relativa ⎕CT, come i confronti di Dyalog. */
  const tolEq = (a, b, ct) => a === b || Math.abs(a - b) <= ct * Math.max(Math.abs(a), Math.abs(b));

  /* Un numero che deve essere intero (entro la tolleranza): restituisce l'intero. */
  function toInteger(x, ctx) {
    const r = Math.round(num(x));
    return tolEq(x, r, ctx.ct) ? r : fail("DOMAIN ERROR");
  }

  apl.numeric = { tolEq, toInteger };

  function floorTolerant(x, ct) {
    const r = Math.round(x);
    return tolEq(x, r, ct) ? r : Math.floor(x);
  }

  /* Funzione Gamma (approssimazione di Lanczos), per fattoriali non interi. */
  function gamma(x) {
    if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
    const g = 7;
    const c = [
      0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
      -176.61502916214059, 12.507343278686905, -0.13857109526572012,
      9.9843695780195716e-6, 1.5056327351493116e-7,
    ];
    x -= 1;
    let a = c[0];
    const t = x + g + 0.5;
    for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
    return Math.sqrt(2 * Math.PI) * Math.pow(t, x + 0.5) * Math.exp(-t) * a;
  }

  function factorial(x) {
    if (!Number.isInteger(x)) return finite(gamma(x + 1));
    if (x < 0 || x > 170) fail("DOMAIN ERROR");
    let result = 1;
    for (let i = 2; i <= x; i++) result *= i;
    return result;
  }

  /* k!n = numero di combinazioni di k elementi su n. */
  function binomial(k, n) {
    if (Number.isInteger(k) && Number.isInteger(n)) {
      if (k < 0 || n < 0) fail("DOMAIN ERROR");
      if (k > n) return 0;
      const m = Math.min(k, n - k);
      let result = 1;
      for (let i = 1; i <= m; i++) result = (result * (n - m + i)) / i;
      return finite(Math.round(result));
    }
    return finite(gamma(n + 1) / (gamma(k + 1) * gamma(n - k + 1)));
  }

  function divide(a, b) {
    if (b === 0) return a === 0 ? 1 : fail("DOMAIN ERROR", "Divide by zero");
    return finite(a / b);
  }

  /* I numeri complessi non sono supportati: i risultati complessi sono un DOMAIN ERROR. */
  const COMPLEX = "il risultato sarebbe complesso (numeri complessi non supportati)";

  function power(a, b) {
    if (a === 0 && b < 0) fail("DOMAIN ERROR");
    if (a < 0 && !Number.isInteger(b)) fail("DOMAIN ERROR", COMPLEX);
    return finite(Math.pow(a, b));
  }

  function logBase(a, b) {
    if (a <= 0 || b <= 0 || a === 1) fail("DOMAIN ERROR");
    return Math.log(b) / Math.log(a);
  }

  /* a|b: resto della divisione di b per a, col segno di a. Se b÷a è intero (entro ⎕CT) è 0. */
  function residue(a, b, ct) {
    if (a === 0) return b;
    const q = b / a;
    if (tolEq(q, Math.round(q), ct)) return 0;
    return b - a * Math.floor(q);
  }

  function gcd(a, b, ct) {
    a = Math.abs(a);
    b = Math.abs(b);
    if (a < b) [a, b] = [b, a];
    while (b > ct * a) [a, b] = [b, a % b];
    return a;
  }

  function lcm(a, b, ct) {
    if (a === 0 || b === 0) return 0;
    return Math.abs(a * b) / gcd(a, b, ct);
  }

  /* a○b: funzioni circolari, scelte dal codice a (1○ seno, 2○ coseno, ¯1○ arcoseno, ...). */
  function circular(a, x) {
    switch (a) {
      case 0: return finite(Math.sqrt(1 - x * x));
      case 1: return Math.sin(x);
      case 2: return Math.cos(x);
      case 3: return Math.tan(x);
      case 4: return Math.sqrt(1 + x * x);
      case 5: return Math.sinh(x);
      case 6: return Math.cosh(x);
      case 7: return Math.tanh(x);
      case -1: return finite(Math.asin(x));
      case -2: return finite(Math.acos(x));
      case -3: return Math.atan(x);
      case -5: return Math.asinh(x);
      case -6: return finite(Math.acosh(x));
      case -7: return finite(Math.atanh(x));
      case 9: return x; // parte reale
      case 10: return Math.abs(x); // modulo
      case 11: return 0; // parte immaginaria
      case 12: return x < 0 ? Math.PI : 0; // fase
      default: return fail("DOMAIN ERROR");
    }
  }

  /* ---------- I kernel ---------- */

  const MONADIC = {
    "+": (x) => num(x), // coniugato: per i reali non cambia nulla
    "-": (x) => -num(x),
    "×": (x) => Math.sign(num(x)) + 0, // + 0 evita il -0
    "÷": (x) => divide(1, num(x)),
    "*": (x) => finite(Math.exp(num(x))),
    "⍟": (x) => (num(x) > 0 ? Math.log(x) : fail("DOMAIN ERROR")),
    "|": (x) => Math.abs(num(x)),
    "⌈": (x, ctx) => -floorTolerant(-num(x), ctx.ct) + 0,
    "⌊": (x, ctx) => floorTolerant(num(x), ctx.ct),
    "!": (x) => factorial(num(x)),
    "○": (x) => Math.PI * num(x),
    "~": (x) => 1 - bool(x),
  };

  const DYADIC = {
    "+": (a, b) => bounded(num(a) + num(b)),
    "-": (a, b) => bounded(num(a) - num(b)),
    "×": (a, b) => bounded(num(a) * num(b)),
    "÷": (a, b) => divide(num(a), num(b)),
    "*": (a, b) => power(num(a), num(b)),
    "⍟": (a, b) => logBase(num(a), num(b)),
    "|": (a, b, ctx) => residue(num(a), num(b), ctx.ct),
    "⌈": (a, b) => Math.max(num(a), num(b)),
    "⌊": (a, b) => Math.min(num(a), num(b)),
    "!": (a, b) => binomial(num(a), num(b)),
    "○": (a, b) => circular(num(a), num(b)),

    "∧": (a, b, ctx) => lcm(num(a), num(b), ctx.ct), // su 0 e 1 è l'AND
    "∨": (a, b, ctx) => gcd(num(a), num(b), ctx.ct), // su 0 e 1 è l'OR
    "⍲": (a, b) => 1 - bool(a) * bool(b),
    "⍱": (a, b) => 1 - Math.max(bool(a), bool(b)),

    /* = e ≠ valgono anche per i caratteri; gli altri confronti solo per i numeri. */
    "=": (a, b, ctx) => (typeof a === "number" && typeof b === "number" ? Number(tolEq(a, b, ctx.ct)) : Number(a === b)),
    "≠": (a, b, ctx) => 1 - DYADIC["="](a, b, ctx),
    "<": (a, b, ctx) => Number(num(a) < num(b) && !tolEq(a, b, ctx.ct)),
    "≤": (a, b, ctx) => Number(num(a) < num(b) || tolEq(a, b, ctx.ct)),
    ">": (a, b, ctx) => Number(num(a) > num(b) && !tolEq(a, b, ctx.ct)),
    "≥": (a, b, ctx) => Number(num(a) > num(b) || tolEq(a, b, ctx.ct)),
  };

  /* ---------- Pervasione ---------- */

  function pervadeMonadic(kernel) {
    const apply = (ctx, x) =>
      new Arr(
        x.shape.slice(),
        x.data.map((e) => (e instanceof Arr ? toElement(apply(ctx, e)) : kernel(e, ctx)))
      );
    return apply;
  }

  /* Stabilisce la forma del risultato e come abbinare gli elementi dei due argomenti.
     Un array di un solo elemento (di qualunque rango, scalari compresi) si estende all'altro
     argomento; se lo sono entrambi, vince la forma di rango maggiore. */
  function conform(a, b) {
    const sameShape = a.rank === b.rank && a.shape.every((n, i) => n === b.shape[i]);
    if (sameShape) return { shape: a.shape, ai: (i) => i, bi: (i) => i };

    if (a.count === 1 && b.count === 1) {
      return { shape: a.rank >= b.rank ? a.shape : b.shape, ai: () => 0, bi: () => 0 };
    }
    if (a.count === 1) return { shape: b.shape, ai: () => 0, bi: (i) => i };
    if (b.count === 1) return { shape: a.shape, ai: (i) => i, bi: () => 0 };

    // Con elementi annidati Dyalog dà l'errore senza dettaglio (verificato)
    const nested = a.data.some((e) => e instanceof Arr) || b.data.some((e) => e instanceof Arr);
    if (a.rank !== b.rank) throw new APLError("RANK ERROR", nested ? "" : "Mismatched left and right argument ranks");
    throw new APLError("LENGTH ERROR", nested ? "" : "Mismatched left and right argument shapes");
  }

  function pervadeDyadic(kernel) {
    const apply = (ctx, a, b) => {
      const { shape, ai, bi } = conform(a, b);
      const data = new Array(product(shape));

      for (let i = 0; i < data.length; i++) {
        const x = a.data[ai(i)];
        const y = b.data[bi(i)];
        data[i] =
          x instanceof Arr || y instanceof Arr
            ? toElement(apply(ctx, toArr(x), toArr(y)))
            : kernel(x, y, ctx);
      }
      return new Arr(shape.slice(), data);
    };
    return apply;
  }

  /* Valore di una riduzione su un vettore vuoto (+/⍬ vale 0, ×/⍬ vale 1, ...). */
  const BIGGEST = Number.MAX_VALUE;
  const IDENTITIES = {
    "+": 0, "-": 0, "×": 1, "÷": 1, "*": 1, "!": 1, "|": 0, "⌈": -BIGGEST, "⌊": BIGGEST,
    "∧": 1, "∨": 0, "=": 1, "≠": 0, "<": 0, ">": 0, "≤": 1, "≥": 1,
  };

  /* I kernel e le identità servono agli operatori (riduzione, prodotto interno, ...) per
     lavorare direttamente sui numeri, senza passare dalla pervasione: è molto più veloce. */
  apl.scalarKernels = DYADIC;
  apl.identities = IDENTITIES;
  apl.conform = conform;
  apl.pervadeMonadic = pervadeMonadic;

  /* ---------- Registrazione delle primitive ---------- */

  apl.scalarGlyphs = new Set(); // i glifi delle funzioni scalari (servono all'asse: m+[1]v)
  for (const [glyph, kernel] of Object.entries(MONADIC)) {
    (apl.primitives[glyph] = apl.primitives[glyph] || {}).monadic = pervadeMonadic(kernel);
    apl.scalarGlyphs.add(glyph);
  }
  for (const [glyph, kernel] of Object.entries(DYADIC)) {
    (apl.primitives[glyph] = apl.primitives[glyph] || {}).dyadic = pervadeDyadic(kernel);
    apl.scalarGlyphs.add(glyph);
  }
})((window.APLBook = window.APLBook || {}));
