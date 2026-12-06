/* Insiemi e le forme diadiche rimaste:

     ∪  unique / union          ∩  intersection         ≠  (monadico) unique mask
     ⍷  find    ⍸  (diadico) interval index    ⍋ ⍒ (diadici) ordinamento con un alfabeto
     ⊂  (diadico) partitioned enclose                     ⌷  (monadico) materialise

   Gli "elementi" di un array, per queste funzioni, sono le sue celle principali: gli elementi
   per un vettore, le righe per una matrice. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { Arr, vector, scalar, fail, itemsMatch, match } = apl;
  apl.primitives = apl.primitives || {};

  /* Le celle principali di x: elementi (vettore) o righe (array di rango maggiore). */
  function majorCells(x) {
    if (x.rank === 0) return [x.data[0]];
    if (x.rank === 1) return x.data;
    const size = x.count / x.shape[0] || 0;
    return Array.from({ length: x.shape[0] }, (_, i) => new Arr(x.shape.slice(1), x.data.slice(i * size, (i + 1) * size), x.proto));
  }

  /* Due celle sono uguali (elementi semplici, o array con `match`). */
  const sameItem = (a, b, ct) =>
    a instanceof Arr && b instanceof Arr ? match(a, b, ct) : !(a instanceof Arr) && !(b instanceof Arr) && itemsMatch(a, b, ct);

  const occursIn = (item, items, ct) => items.some((other) => sameItem(item, other, ct));

  /* ---------- Unique, union, intersection ---------- */

  /* ∪x: le celle di x senza ripetizioni, nell'ordine della prima comparsa. */
  function unique(ctx, x) {
    const kept = [];
    for (const item of majorCells(x)) if (!occursIn(item, kept, ctx.ct)) kept.push(item);

    if (x.rank <= 1) return vector(kept, x.proto);
    return new Arr([kept.length, ...x.shape.slice(1)], kept.flatMap((row) => row.data), x.proto);
  }

  /* ≠x: 1 dove la cella compare per la prima volta. */
  function uniqueMask(ctx, x) {
    const seen = [];
    return vector(
      majorCells(x).map((item) => {
        if (occursIn(item, seen, ctx.ct)) return 0;
        seen.push(item);
        return 1;
      })
    );
  }

  function vectorItems(x) {
    if (x.rank > 1) fail("RANK ERROR");
    return x.rank === 0 ? [x.data[0]] : x.data;
  }

  /* a∪b: gli elementi di a, poi quelli di b che non sono in a. */
  function union(ctx, a, b) {
    const left = vectorItems(a);
    return vector([...left, ...vectorItems(b).filter((e) => !occursIn(e, left, ctx.ct))], a.proto);
  }

  /* a∩b: gli elementi di a che sono anche in b. */
  function intersection(ctx, a, b) {
    const right = vectorItems(b);
    return vector(vectorItems(a).filter((e) => occursIn(e, right, ctx.ct)), a.proto);
  }

  /* ---------- Interval index, ordinamento con alfabeto, partitioned enclose ---------- */

  /* I numeri vengono prima dei caratteri (come per ⍋). */
  function compareSimple(x, y) {
    if (x instanceof Arr || y instanceof Arr) return fail("DOMAIN ERROR");
    if (typeof x !== typeof y) return typeof x === "number" ? -1 : 1;
    return x < y ? -1 : x > y ? 1 : 0;
  }

  /* a⍸b: per ogni elemento di b, quanti elementi di a (in ordine crescente) sono ≤ ad esso. */
  function intervalIndex(ctx, a, b) {
    if (a.rank !== 1) fail("RANK ERROR");

    return new Arr(
      b.shape.slice(),
      b.data.map((value) => {
        let low = 0;
        let high = a.count;
        while (low < high) {
          const middle = (low + high) >> 1;
          if (compareSimple(a.data[middle], value) <= 0) low = middle + 1;
          else high = middle;
        }
        return low;
      })
    );
  }

  /* a⍋b, a⍒b: ordina le righe di b secondo l'ordine dei caratteri in a (un alfabeto).
     I caratteri che non sono in a vengono dopo tutti gli altri. */
  function gradeWithAlphabet(ctx, alphabet, x, descending) {
    if (alphabet.rank > 1) fail("RANK ERROR");
    if (x.data.some((e) => typeof e !== "string")) fail("DOMAIN ERROR");

    const positions = x.data.map((ch) => {
      const index = alphabet.data.indexOf(ch);
      return index < 0 ? alphabet.count : index;
    });
    return apl.grade(ctx, new Arr(x.shape.slice(), positions), descending);
  }

  /* a⊂x: un numero n > 0 in a comincia n gruppi (gli n-1 primi vuoti) che arrivano fino al
     numero successivo; gli elementi prima del primo si scartano. Se a è più corto di x si completa
     con zeri (verificato con Dyalog: 1 0⊂1 2 3 dà un solo gruppo). */
  function partitionedEnclose(ctx, left, x) {
    if (x.rank > 1 || left.rank > 1) fail("RANK ERROR");
    const items = x.rank === 0 ? [x.data[0]] : x.data;
    if (left.count > items.length) fail("LENGTH ERROR");

    const starts = left.data.map((s) => {
      const n = typeof s === "number" ? Math.round(s) : NaN;
      return n >= 0 && Number.isFinite(n) ? n : fail("DOMAIN ERROR");
    });
    while (starts.length < items.length) starts.push(0);

    const groups = [];
    starts.forEach((count, i) => {
      for (let k = 0; k < count; k++) groups.push([]);
      if (groups.length > 0) groups[groups.length - 1].push(items[i]);
    });
    return vector(groups.map((group) => vector(group, x.proto)));
  }

  /* a⍷b: 1 nelle posizioni di b dove comincia una copia di a (per ora vettori). */
  function find(ctx, a, b) {
    if (a.rank > 1 || b.rank > 1) fail("NOT IMPLEMENTED", "funzionalità non ancora disponibile: ⍷ su array di rango maggiore di 1");
    const pattern = a.rank === 0 ? [a.data[0]] : a.data;
    const items = b.rank === 0 ? [b.data[0]] : b.data;

    const marks = items.map((_, start) =>
      Number(start + pattern.length <= items.length && pattern.every((e, k) => itemsMatch(e, items[start + k], ctx.ct)))
    );
    return new Arr(b.shape.slice(), marks);
  }

  apl.majorCells = majorCells;
  apl.sameItem = sameItem;

  apl.primitives["∪"] = { monadic: unique, dyadic: union };
  apl.primitives["∩"] = { dyadic: intersection };
  apl.primitives["⍷"] = { dyadic: find };
  apl.primitives["≠"].monadic = uniqueMask;
  apl.primitives["⍸"].dyadic = intervalIndex;
  apl.primitives["⍋"].dyadic = (ctx, alphabet, x) => gradeWithAlphabet(ctx, alphabet, x, false);
  apl.primitives["⍒"].dyadic = (ctx, alphabet, x) => gradeWithAlphabet(ctx, alphabet, x, true);
  apl.primitives["⊂"].dyadic = partitionedEnclose;
  apl.primitives["⌷"].monadic = (ctx, x) => x;
})((window.APLBook = window.APLBook || {}));
