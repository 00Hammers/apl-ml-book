/* Array annidati: confronto, profondità, racchiudere e estrarre.

     ≡  depth / match          ≢  tally / not match
     ⊂  enclose                ⊃  first / pick
     ⊆  nest / partition

   Gli elementi di un array possono essere altri array (vedi array.js). `⊂x` mette x dentro
   uno scalare, così diventa un elemento solo. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { Arr, scalar, vector, toArr, isSimpleScalar, fillFor, sameShape, stridesOf, fail } = apl;
  const { tolEq, toInteger } = apl.numeric;
  apl.primitives = apl.primitives || {};

  /* ---------- Confronto ---------- */

  /* Due elementi sono uguali: numeri entro ⎕CT, caratteri esatti, array con `match`. */
  function itemsMatch(x, y, ct) {
    if (x instanceof Arr || y instanceof Arr) return x instanceof Arr && y instanceof Arr && match(x, y, ct);
    if (typeof x === "number" && typeof y === "number") return tolEq(x, y, ct);
    return x === y;
  }

  /* Stessa forma e stessi elementi. Due array vuoti devono anche essere dello stesso tipo
     (numerico o di testo). */
  function match(a, b, ct) {
    if (!sameShape(a, b)) return false;
    if (a.count === 0) return typeof a.proto === typeof b.proto;
    return a.data.every((e, i) => itemsMatch(e, b.data[i], ct));
  }

  /* ---------- Profondità ---------- */

  function absoluteDepth(a) {
    if (isSimpleScalar(a)) return 0;
    return 1 + Math.max(0, ...a.data.map((e) => (e instanceof Arr ? absoluteDepth(e) : 0)));
  }

  /* ≡x: 0 per uno scalare semplice, 1 per un array semplice, di più se annidato.
     Il segno è negativo se gli elementi non hanno tutti la stessa profondità. */
  function depth(a) {
    const value = absoluteDepth(a);
    const itemDepths = a.data.map((e) => (e instanceof Arr ? absoluteDepth(e) : 0));
    const uniform = itemDepths.every((d) => d === itemDepths[0]);
    return uniform || isSimpleScalar(a) ? value : -value;
  }

  /* ---------- Racchiudere ed estrarre ---------- */

  const enclose = (ctx, x) => (isSimpleScalar(x) ? x : new Arr([], [x]));

  const first = (ctx, x) => (x.count === 0 ? scalar(fillFor(x)) : toArr(x.data[0]));

  /* i⊃x: segue un percorso dentro x. Ogni elemento di i è un passo: uno scalare se l'array
     in cui si scende è un vettore, un vettore di indici se ha rango maggiore.
     2⊃x sceglie un elemento; 2 1⊃x scende due livelli; (⊂2 1)⊃m prende un elemento di m. */
  function pick(ctx, left, x) {
    if (left.rank > 1) fail("RANK ERROR");
    const steps = left.rank === 0 ? [left.data[0]] : left.data;
    let current = x;

    for (const step of steps) {
      const index = toArr(step);
      if (index.count !== current.rank) fail("RANK ERROR");

      const strides = stridesOf(current.shape);
      let offset = 0;
      index.data.forEach((n, k) => {
        const i = toInteger(n, ctx) - ctx.io;
        if (i < 0 || i >= current.shape[k]) fail("INDEX ERROR");
        offset += i * strides[k];
      });
      current = toArr(current.data[offset]);
    }
    return current;
  }

  /* ⊆x: racchiude x se è un array semplice; altrimenti lo lascia com'è. */
  const nest = (ctx, x) => (isSimpleScalar(x) || x.data.some((e) => e instanceof Arr) ? x : enclose(ctx, x));

  /* a⊆x: partizione. Gli elementi con a=0 si scartano; un nuovo gruppo comincia dove a
     cresce rispetto all'elemento precedente. Per ora solo su vettori. */
  function partition(ctx, left, x) {
    if (x.rank > 1 || left.rank > 1) fail("NOT IMPLEMENTED", "funzionalità non ancora disponibile: ⊆ su array di rango maggiore di 1");
    const items = x.rank === 0 ? [x.data[0]] : x.data;
    const marks = left.data.map((n) => {
      const k = toInteger(n, ctx);
      return k >= 0 ? k : fail("DOMAIN ERROR");
    });
    const labels = marks.length === 1 ? new Array(items.length).fill(marks[0]) : marks;
    if (labels.length !== items.length) fail("LENGTH ERROR");

    const groups = [];
    let previous = 0;
    labels.forEach((label, i) => {
      if (label > 0) {
        if (label > previous) groups.push([]);
        groups[groups.length - 1].push(items[i]);
      }
      previous = label;
    });
    return vector(groups.map((group) => vector(group, x.proto)));
  }

  /* ---------- Depth, tally, match ---------- */

  apl.match = match;
  apl.itemsMatch = itemsMatch;
  apl.depth = depth;

  Object.assign(apl.primitives, {
    "≡": {
      monadic: (ctx, x) => scalar(depth(x)),
      dyadic: (ctx, a, b) => scalar(Number(match(a, b, ctx.ct))),
    },
    "≢": {
      monadic: (ctx, x) => scalar(x.rank === 0 ? 1 : x.shape[0]),
      dyadic: (ctx, a, b) => scalar(Number(!match(a, b, ctx.ct))),
    },
    "⊂": { monadic: enclose },
    "⊃": { monadic: first, dyadic: pick },
    "⊆": { monadic: nest, dyadic: partition },
  });
})((window.APLBook = window.APLBook || {}));
