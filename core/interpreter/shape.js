/* Primitive che cambiano la forma o l'ordine degli elementi:

     ,  ravel / catenate           ⍪  table / catenate sul primo asse
     ⌽  reverse / rotate           ⊖  come ⌽ sul primo asse
     ⍉  transpose                  ↑  mix / take          ↓  split / drop
     /  ⌿  replicate               \  ⍀  expand

   Le primitive che lavorano "lungo un asse" usano le corsie di array.js (mapLanes). */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { Arr, product, vector, toArr, fail, fillFor, sameShape, axisInfo, mapLanes, eachCoord, stridesOf } = apl;
  const { toInteger } = apl.numeric;
  apl.primitives = apl.primitives || {};

  const lastAxis = (x) => Math.max(x.rank - 1, 0);
  const mod = (a, n) => ((a % n) + n) % n;

  /* Un argomento sinistro fatto di interi: uno scalare o un vettore. */
  function integers(x, ctx) {
    if (x.rank > 1) fail("RANK ERROR");
    return x.data.map((n) => toInteger(n, ctx));
  }

  /* ---------- Ravel, table, catenate ---------- */

  const ravel = (ctx, x) => new Arr([x.count], x.data, x.proto);

  function table(ctx, x) {
    const rows = x.rank === 0 ? 1 : x.shape[0];
    const cols = x.rank === 0 ? 1 : product(x.shape.slice(1));
    return new Arr([rows, cols], x.data, x.proto);
  }

  /* Incolla a e b lungo un asse. Uno scalare si estende; un array con un asse in meno
     riceve l'asse mancante con lunghezza 1 (un vettore diventa una colonna di una matrice). */
  function catenate(a, b, firstAxis) {
    const rank = Math.max(a.rank, b.rank, 1);
    const axis = firstAxis ? 0 : rank - 1;

    const lift = (x, other) => {
      if (x.rank === rank) return x;
      if (x.rank === 0) {
        const shape = other.rank === 0 ? [1] : other.shape.map((n, i) => (i === axis ? 1 : n));
        return new Arr(shape, new Array(product(shape)).fill(x.data[0]), x.proto);
      }
      if (x.rank === rank - 1) {
        const shape = x.shape.slice();
        shape.splice(axis, 0, 1);
        return new Arr(shape, x.data, x.proto);
      }
      return fail("RANK ERROR");
    };

    const left = lift(a, b);
    const right = lift(b, a);
    if (left.shape.some((n, i) => i !== axis && n !== right.shape[i])) fail("LENGTH ERROR");

    const { outer, n: leftLength, inner } = axisInfo(left.shape, axis);
    const rightLength = right.shape[axis];
    const data = [];
    for (let o = 0; o < outer; o++) {
      data.push(...left.data.slice(o * leftLength * inner, (o + 1) * leftLength * inner));
      data.push(...right.data.slice(o * rightLength * inner, (o + 1) * rightLength * inner));
    }

    const shape = left.shape.slice();
    shape[axis] = leftLength + rightLength;
    return new Arr(shape, data, left.proto);
  }

  /* ---------- Reverse e rotate ---------- */

  const reverse = (x, axis) =>
    x.rank === 0 ? x : mapLanes(x, axis, x.shape[axis], (lane) => lane.slice().reverse());

  /* n⌽x: ogni corsia ruota verso sinistra di n posti (verso destra se n è negativo).
     n è uno scalare, oppure ha una rotazione per ogni corsia. */
  function rotate(ctx, left, x, axis) {
    if (x.rank === 0) return x;
    const shifts = left.data.map((n) => toInteger(n, ctx));
    const laneShape = x.shape.filter((_, i) => i !== axis);
    if (left.count !== 1) {
      if (left.rank !== laneShape.length) fail("RANK ERROR"); // verificato con Dyalog
      if (!sameShape(left, new Arr(laneShape, []))) fail("LENGTH ERROR");
    }

    const length = x.shape[axis];
    return mapLanes(x, axis, length, (lane, laneNumber) => {
      const shift = shifts[shifts.length === 1 ? 0 : laneNumber];
      return lane.map((_, i) => lane[mod(i + shift, length)]);
    });
  }

  /* ---------- Transpose ---------- */

  /* perm[i] dice quale asse del risultato diventa l'asse i di x.
     Se un asse del risultato è indicato più volte si ottiene una diagonale. */
  function transpose(x, perm) {
    const resultRank = perm.length === 0 ? 0 : Math.max(...perm) + 1;
    const shape = new Array(resultRank).fill(Infinity);
    perm.forEach((target, i) => (shape[target] = Math.min(shape[target], x.shape[i])));
    if (shape.some((n) => n === Infinity)) fail("RANK ERROR"); // manca un asse (verificato con Dyalog)

    const strides = stridesOf(x.shape);
    const data = new Array(product(shape));
    eachCoord(shape, (coords, position) => {
      data[position] = x.data[perm.reduce((sum, target, i) => sum + coords[target] * strides[i], 0)];
    });
    return new Arr(shape, data, x.proto);
  }

  /* ---------- Take e drop ---------- */

  /* Prepara gli argomenti: una quantità per asse. Uno scalare x diventa un array con tanti
     assi di lunghezza 1 quanti sono i numeri a sinistra. Se i numeri sono meno degli assi,
     gli assi che restano si lasciano interi (`whole` dice che quantità corrisponde); se sono
     di più è un RANK ERROR (verificato con Dyalog). */
  function countsAndArray(ctx, left, x, whole) {
    const counts = integers(left, ctx);
    const array = x.rank === 0 ? new Arr(counts.map(() => 1), x.data, x.proto) : x;
    if (counts.length > array.rank) fail("RANK ERROR");
    while (counts.length < array.rank) counts.push(whole(array.shape[counts.length]));
    return { counts, array };
  }

  /* n↑x: prende i primi n elementi (gli ultimi |n| se n è negativo), riempiendo se ne mancano. */
  function take(ctx, left, x) {
    const { counts, array } = countsAndArray(ctx, left, x, (length) => length);
    const shape = counts.map(Math.abs);
    const starts = counts.map((c, k) => (c >= 0 ? 0 : array.shape[k] - Math.abs(c)));
    const strides = stridesOf(array.shape);
    const fill = fillFor(array);

    const data = new Array(product(shape));
    eachCoord(shape, (coords, position) => {
      let source = 0;
      for (let k = 0; k < shape.length; k++) {
        const c = starts[k] + coords[k];
        if (c < 0 || c >= array.shape[k]) {
          source = -1;
          break;
        }
        source += c * strides[k];
      }
      data[position] = source < 0 ? fill : array.data[source];
    });
    return new Arr(shape, data, array.proto);
  }

  /* n↓x: scarta i primi n elementi (gli ultimi |n| se n è negativo). */
  function drop(ctx, left, x) {
    const { counts, array } = countsAndArray(ctx, left, x, () => 0);
    const shape = counts.map((c, k) => Math.max(0, array.shape[k] - Math.abs(c)));
    const starts = counts.map((c, k) => (c >= 0 ? Math.min(c, array.shape[k]) : 0));
    const strides = stridesOf(array.shape);

    const data = new Array(product(shape));
    eachCoord(shape, (coords, position) => {
      data[position] = array.data[coords.reduce((sum, c, k) => sum + (starts[k] + c) * strides[k], 0)];
    });
    return new Arr(shape, data, array.proto);
  }

  /* ---------- Mix e split ---------- */

  /* ↑x: gli elementi (array) di x diventano gli ultimi assi del risultato; quelli più corti
     si completano col riempimento. */
  function mix(ctx, x) {
    if (!x.data.some((e) => e instanceof Arr)) return x;

    const items = x.data.map((e) => (e instanceof Arr ? e : new Arr([], [e])));
    const itemRank = Math.max(...items.map((item) => item.rank));
    const lifted = items.map((item) => {
      if (item.rank === itemRank) return item;
      if (item.rank === 0) return new Arr(new Array(itemRank).fill(1), item.data, item.proto);
      return fail("RANK ERROR");
    });

    const itemShape = Array.from({ length: itemRank }, (_, k) => Math.max(...lifted.map((item) => item.shape[k])));
    const fill = fillFor(lifted.find((item) => item.count > 0) || lifted[0]);
    const data = [];

    for (const item of lifted) {
      const strides = stridesOf(item.shape);
      eachCoord(itemShape, (coords) => {
        const inside = coords.every((c, k) => c < item.shape[k]);
        data.push(inside ? item.data[coords.reduce((sum, c, k) => sum + c * strides[k], 0)] : fill);
      });
    }
    return new Arr([...x.shape, ...itemShape], data, x.proto);
  }

  /* ↓x: ogni riga (corsia sull'ultimo asse) diventa un elemento annidato. */
  function split(ctx, x) {
    if (x.rank === 0) return x;
    const { outer, n, inner } = axisInfo(x.shape, x.rank - 1);
    const data = [];
    for (let o = 0; o < outer * inner; o++) data.push(new Arr([n], x.data.slice(o * n, (o + 1) * n), x.proto));
    return new Arr(x.shape.slice(0, -1), data, x.proto);
  }

  /* ---------- Replicate ed expand ---------- */

  /* a/x: ogni elemento di x lungo l'asse viene ripetuto a volte (un a negativo inserisce
     |a| riempimenti). Uno scalare a vale per tutti. */
  function replicate(ctx, left, x, firstAxis) {
    const counts = integers(left, ctx);
    const array = x.rank === 0 ? vector(new Array(counts.length).fill(x.data[0]), x.proto) : x;
    const axis = firstAxis ? 0 : lastAxis(array);
    const length = array.shape[axis];

    const all = counts.length === 1 ? new Array(length).fill(counts[0]) : counts;
    if (all.length !== length) fail("LENGTH ERROR");

    const fill = fillFor(array);
    const total = all.reduce((sum, c) => sum + Math.abs(c), 0);
    return mapLanes(array, axis, total, (lane) => {
      const out = [];
      lane.forEach((e, i) => out.push(...new Array(Math.abs(all[i])).fill(all[i] > 0 ? e : fill)));
      return out;
    });
  }

  /* a\x: dove a vale 0 si inserisce un riempimento; dove vale n > 0 si mette il prossimo
     elemento di x (ripetuto n volte se n > 1, come fa Dyalog: 1 2\1 2 dà 1 2 2). */
  function expand(ctx, left, x, firstAxis) {
    const mask = integers(left, ctx);
    if (mask.some((m) => m < 0)) fail("DOMAIN ERROR");
    const used = mask.filter((m) => m > 0).length;

    const array = x.rank === 0 ? vector(new Array(used).fill(x.data[0]), x.proto) : x;
    const axis = firstAxis ? 0 : lastAxis(array);
    if (array.shape[axis] !== used) fail("LENGTH ERROR");

    const fill = fillFor(array);
    const total = mask.reduce((sum, m) => sum + Math.max(m, 1), 0);
    return mapLanes(array, axis, total, (lane) => {
      let next = 0;
      return mask.flatMap((m) => (m === 0 ? [fill] : new Array(m).fill(lane[next++])));
    });
  }

  /* ---------- Registrazione ---------- */

  Object.assign(apl.primitives, {
    ",": { monadic: ravel, dyadic: (ctx, a, b) => catenate(a, b, false) },
    "⍪": { monadic: table, dyadic: (ctx, a, b) => catenate(a, b, true) },
    "⌽": { monadic: (ctx, x) => reverse(x, lastAxis(x)), dyadic: (ctx, n, x) => rotate(ctx, n, x, lastAxis(x)) },
    "⊖": { monadic: (ctx, x) => reverse(x, 0), dyadic: (ctx, n, x) => rotate(ctx, n, x, 0) },
    "⍉": {
      monadic: (ctx, x) => transpose(x, x.shape.map((_, i) => x.rank - 1 - i)),
      dyadic(ctx, left, x) {
        const perm = integers(left, ctx).map((p) => p - ctx.io);
        if (perm.length !== x.rank) fail("LENGTH ERROR");
        if (perm.some((p) => p < 0)) fail("DOMAIN ERROR");
        return transpose(x, perm);
      },
    },
    "↑": { monadic: mix, dyadic: take },
    "↓": { monadic: split, dyadic: drop },
    "/": { dyadic: (ctx, a, x) => replicate(ctx, a, x, false) },
    "⌿": { dyadic: (ctx, a, x) => replicate(ctx, a, x, true) },
    "\\": { dyadic: (ctx, a, x) => expand(ctx, a, x, false) },
    "⍀": { dyadic: (ctx, a, x) => expand(ctx, a, x, true) },
  });
})((window.APLBook = window.APLBook || {}));
