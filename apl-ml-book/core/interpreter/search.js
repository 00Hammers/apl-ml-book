/* Ricerca, ordinamento e selezione:

     ∊  enlist / membership      ⍳  (diadico) index of       ~  (diadico) without
     ⍋  ⍒  grade up / down       ⍸  where                    ⌷  (diadico) index

   `indexArray` e `indexAssign` sono anche la base dell'indicizzazione con le parentesi quadre. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { Arr, vector, scalar, toArr, fail, eachCoord, stridesOf, itemsMatch, sameShape } = apl;
  const { toInteger, tolEq } = apl.numeric;
  apl.primitives = apl.primitives || {};

  const occursIn = (item, array, ct) => array.data.some((other) => itemsMatch(item, other, ct));

  /* ---------- Membership, index of, without ---------- */

  /* ∊x: tutti gli elementi semplici di x, in un vettore (si appiattisce l'annidamento). */
  function enlist(ctx, x) {
    const out = [];
    const walk = (array) => array.data.forEach((e) => (e instanceof Arr ? walk(e) : out.push(e)));
    walk(x);
    return vector(out, x.proto);
  }

  /* a∊b: per ogni elemento di a, 1 se compare tra gli elementi di b. */
  const member = (ctx, a, b) => new Arr(a.shape.slice(), a.data.map((e) => Number(occursIn(e, b, ctx.ct))));

  /* a⍳b: per ogni elemento di b, la posizione della prima occorrenza in a
     (⎕IO + lunghezza di a se non compare). */
  function indexOf(ctx, a, b) {
    if (a.rank !== 1) fail("RANK ERROR");
    const found = (e) => {
      const i = a.data.findIndex((other) => itemsMatch(e, other, ctx.ct));
      return (i < 0 ? a.count : i) + ctx.io;
    };
    return new Arr(b.shape.slice(), b.data.map(found));
  }

  /* a~b: gli elementi di a che non compaiono in b. */
  function without(ctx, a, b) {
    if (a.rank > 1) fail("RANK ERROR");
    const items = a.rank === 0 ? [a.data[0]] : a.data;
    return vector(items.filter((e) => !occursIn(e, b, ctx.ct)), a.proto);
  }

  /* ---------- Grade ---------- */

  /* I numeri vengono prima dei caratteri (verificato con Dyalog: ⍋1 'a' dà 1 2). */
  function compareItems(x, y) {
    if (x instanceof Arr || y instanceof Arr) fail("DOMAIN ERROR");
    if (typeof x !== typeof y) return typeof x === "number" ? -1 : 1;
    return x < y ? -1 : x > y ? 1 : 0;
  }

  /* ⍋x, ⍒x: gli indici (da ⎕IO) che mettono in ordine le righe di x, crescente o decrescente.
     L'ordinamento è stabile: a parità si mantiene l'ordine di partenza. */
  function grade(ctx, x, descending) {
    if (x.rank === 0) fail("RANK ERROR");
    const rows = x.shape[0];
    const width = rows === 0 ? 0 : x.count / rows;
    const row = (i) => x.data.slice(i * width, (i + 1) * width);

    const compareRows = (i, j) => {
      const a = row(i);
      const b = row(j);
      for (let k = 0; k < width; k++) {
        const order = compareItems(a[k], b[k]);
        if (order !== 0) return descending ? -order : order;
      }
      return 0;
    };

    const order = Array.from({ length: rows }, (_, i) => i).sort((i, j) => compareRows(i, j) || i - j);
    return vector(order.map((i) => i + ctx.io));
  }

  /* ---------- Where ---------- */

  /* ⍸x: le posizioni degli elementi non nulli (ripetute tante volte quanto vale l'elemento).
     Per un array di rango ≠ 1 ogni posizione è un vettore di coordinate (vuoto per uno scalare). */
  function where(ctx, x) {
    const counts = x.data.map((n) => {
      if (typeof n !== "number") return fail("DOMAIN ERROR");
      const k = Math.round(n);
      if (!tolEq(n, k, ctx.ct)) fail("DOMAIN ERROR", "Where right argument must be integer");
      return k >= 0 ? k : fail("DOMAIN ERROR", "Where right argument must be non-negative");
    });

    const out = [];
    eachCoord(x.shape, (coords, position) => {
      const place = x.rank === 1 ? coords[0] + ctx.io : vector(coords.map((c) => c + ctx.io));
      for (let r = 0; r < counts[position]; r++) out.push(place);
    });
    return vector(out);
  }

  /* ---------- Indexing ---------- */

  /* Traduce gli indici in posizioni. `specs` ha un elemento per asse: null (tutto l'asse)
     oppure un array di indici. Restituisce, per ogni asse, la lista delle posizioni scelte
     (da 0) e la forma della selezione: uno scalare toglie l'asse, un array ne aggiunge la forma. */
  function resolveIndices(ctx, x, specs) {
    const ranges = [];
    const selectionShape = [];

    for (let k = 0; k < x.rank; k++) {
      const spec = specs[k];
      if (spec == null) {
        ranges.push(Array.from({ length: x.shape[k] }, (_, i) => i));
        selectionShape.push(x.shape[k]);
      } else {
        ranges.push(
          spec.data.map((n) => {
            const i = toInteger(n, ctx) - ctx.io;
            return i >= 0 && i < x.shape[k] ? i : fail("INDEX ERROR");
          })
        );
        selectionShape.push(...spec.shape);
      }
    }
    return { ranges, selectionShape };
  }

  /* Le posizioni in x.data degli elementi scelti, nell'ordine della selezione. */
  function eachSelected(x, ranges, fn) {
    const strides = stridesOf(x.shape);
    eachCoord(ranges.map((r) => r.length), (coords, position) => {
      fn(coords.reduce((sum, c, k) => sum + ranges[k][c] * strides[k], 0), position);
    });
  }

  /* x[specs]: seleziona da x. */
  function indexArray(ctx, x, specs) {
    const { ranges, selectionShape } = resolveIndices(ctx, x, specs);
    const data = [];
    eachSelected(x, ranges, (offset) => data.push(x.data[offset]));
    return new Arr(selectionShape, data, x.proto);
  }

  /* x[specs]←value: una copia di x con gli elementi scelti sostituiti. value è uno scalare
     (o un solo elemento), oppure ha la forma della selezione. */
  function indexAssign(ctx, x, specs, value) {
    const { ranges, selectionShape } = resolveIndices(ctx, x, specs);
    if (value.count !== 1 && !sameShape(value, new Arr(selectionShape, []))) {
      fail("LENGTH ERROR"); // verificato con Dyalog: sempre LENGTH ERROR, anche se cambia il rango
    }

    const data = x.data.slice();
    eachSelected(x, ranges, (offset, position) => {
      data[offset] = value.data[value.count === 1 ? 0 : position];
    });
    return new Arr(x.shape.slice(), data, x.proto);
  }

  /* i⌷x: un indice per asse (da sinistra); gli assi non nominati restano interi. */
  function squad(ctx, left, x) {
    if (left.rank > 1) fail("RANK ERROR");
    if (left.count > x.rank) fail("LENGTH ERROR");
    return indexArray(ctx, x, left.data.map((e) => toArr(e)));
  }

  apl.grade = grade;
  apl.indexArray = indexArray;
  apl.indexAssign = indexAssign;

  Object.assign(apl.primitives, {
    "∊": { monadic: enlist, dyadic: member },
    "⍋": { monadic: (ctx, x) => grade(ctx, x, false) },
    "⍒": { monadic: (ctx, x) => grade(ctx, x, true) },
    "⍸": { monadic: where },
    "⌷": { dyadic: squad },
  });
  apl.primitives["⍳"].dyadic = indexOf;
  apl.primitives["~"].dyadic = without;
})((window.APLBook = window.APLBook || {}));
