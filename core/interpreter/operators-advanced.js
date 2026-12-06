/* Gli altri operatori:

     f⍣n    potenza: applica f n volte      f⍣g    applica f finché g (tra nuovo e vecchio) dà 1
     f⍤k    rank: applica f a celle di rango k
     f⌸     key: per ogni chiave distinta di x, f chiave posizioni      k f⌸ v   come sopra su v
     f@i    at: sostituisce gli elementi di x scelti da i (indici, o una maschera 0/1)
     f⍥g    over: f applicata ai risultati di g

   Gli operandi sono oggetti funzione, oppure { array } per un operando array
   (vedi operators.js). */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { Arr, vector, product, toArr, toElement, fail, sameShape, eachCoord, majorCells, sameItem, indexArray, callMonadic, callDyadic } = apl;
  const { toInteger } = apl.numeric;

  /* Per non girare all'infinito se la condizione di ⍣ non si verifica mai. */
  const MAX_ITERATIONS = 1e6;

  const isTrue = (value) => value instanceof Arr && value.count === 1 && value.data[0] === 1;

  /* Una lista di risultati, uno per posizione di `frame`, diventa un solo array: i risultati si
     affiancano come ultimi assi (se hanno forme diverse, si completano col riempimento). */
  function combine(ctx, frame, results) {
    return apl.primitives["↑"].monadic(ctx, new Arr(frame, results.map(toElement)));
  }

  /* ---------- Power ---------- */

  /* ---------- La funzione inversa, per f⍣¯1 ---------- */

  const SELF_INVERSE = new Set(["+", "-", "÷", "⌽", "⊖", "⍉", "~"]); // f (f x) vale x
  const INVERSE_OF = { "*": "⍟", "⍟": "*" };

  /* Risolvere  a f x = y  per x: ogni regola ha (ops, a, y); ops.d chiama una diadica, ops.m una monadica. */
  const LEFT_INVERSE = {
    "+": (o, a, y) => o.d("-", y, a),
    "-": (o, a, y) => o.d("-", a, y),
    "×": (o, a, y) => o.d("÷", y, a),
    "÷": (o, a, y) => o.d("÷", a, y),
    "*": (o, a, y) => o.d("⍟", a, y), // a*x = y: x è il logaritmo in base a
    "⍟": (o, a, y) => o.d("*", a, y),
  };
  /* Risolvere  x f b = y  per x. */
  const RIGHT_INVERSE = {
    "+": (o, b, y) => o.d("-", y, b),
    "-": (o, b, y) => o.d("+", y, b),
    "×": (o, b, y) => o.d("÷", y, b),
    "÷": (o, b, y) => o.d("×", y, b),
    "*": (o, b, y) => o.d("*", y, o.m("÷", b)), // x*b = y: la radice
    "⍟": (o, b, y) => o.d("*", b, o.m("÷", y)),
  };

  /* L'inversa di una funzione: le primitive invertibili, quelle con un argomento legato (2∘× , -∘1)
     e le loro composizioni. Per le altre (dfn comprese) è un DOMAIN ERROR. */
  function inverseOf(ctx, f) {
    const ops = {
      m: (glyph, x) => apl.primitives[glyph].monadic(ctx, x),
      d: (glyph, a, b) => apl.primitives[glyph].dyadic(ctx, a, b),
    };

    if (f.glyph) {
      const glyph = f.glyph;
      const inverse = SELF_INVERSE.has(glyph) ? glyph : INVERSE_OF[glyph];
      const monadic = inverse ? (x) => ops.m(inverse, x) : null;
      const dyadic = LEFT_INVERSE[glyph] ? (a, y) => LEFT_INVERSE[glyph](ops, a, y) : null;
      if (monadic || dyadic) return { monadic, dyadic };
    }
    if (f.bound && f.bound.f.glyph) {
      const { side, f: g, array } = f.bound;
      const rule = (side === "left" ? LEFT_INVERSE : RIGHT_INVERSE)[g.glyph];
      if (rule) return { monadic: (y) => rule(ops, array, y) };
    }
    if (f.composed) {
      const outer = inverseOf(ctx, f.composed[0]);
      const inner = inverseOf(ctx, f.composed[1]);
      return { monadic: (y) => callMonadic(inner, callMonadic(outer, y)) };
    }
    return fail("DOMAIN ERROR");
  }

  function power(ctx, [f, right]) {
    if (right.array) {
      if (right.array.count !== 1) fail("RANK ERROR"); // verificato con Dyalog
      let times = toInteger(right.array.data[0], ctx);
      if (times < 0) {
        f = inverseOf(ctx, f); // f⍣¯1 è l'inversa di f
        times = -times;
      }

      const repeat = (step) => (x) => {
        let value = x;
        for (let i = 0; i < times; i++) value = step(value);
        return value;
      };
      return {
        monadic: repeat((v) => callMonadic(f, v)),
        dyadic: (a, x) => repeat((v) => callDyadic(f, a, v))(x),
      };
    }

    // f⍣g: si ripete finché g, chiamata con (nuovo, precedente), non dà 1
    const untilDone = (step) => (x) => {
      let previous = x;
      for (let i = 0; i < MAX_ITERATIONS; i++) {
        const next = step(previous);
        if (isTrue(callDyadic(right, next, previous))) return next;
        previous = next;
      }
      return fail("WS FULL");
    };
    return {
      monadic: untilDone((v) => callMonadic(f, v)),
      dyadic: (a, x) => untilDone((v) => callDyadic(f, a, v))(x),
    };
  }

  /* ---------- Rank ---------- */

  /* Il rango delle celle: k ≥ 0 è il rango stesso (al più quello dell'array), k < 0 si sottrae. */
  const cellRank = (rank, k) => (k >= 0 ? Math.min(k, rank) : Math.max(0, rank + k));

  /* Le celle di rango `c` di x, e la "cornice" (gli assi che restano) in cui sono disposte. */
  function cellsOf(x, c) {
    const frame = x.shape.slice(0, x.rank - c);
    const cellShape = x.shape.slice(x.rank - c);
    const size = product(cellShape);
    const cells = Array.from({ length: product(frame) }, (_, i) =>
      new Arr(cellShape.slice(), x.data.slice(i * size, (i + 1) * size), x.proto)
    );
    return { frame, cells };
  }

  function rank(ctx, [f, k]) {
    if (!k.array) fail("SYNTAX ERROR");
    const numbers = k.array.data.map((n) => toInteger(n, ctx));
    if (numbers.length === 0 || numbers.length > 3) fail("LENGTH ERROR");
    // un numero: per tutti; due: (sinistro destro); tre: (monadico sinistro destro)
    const [monadicRank, leftRank, rightRank] =
      numbers.length === 1 ? [numbers[0], numbers[0], numbers[0]] : numbers.length === 2 ? [numbers[1], numbers[0], numbers[1]] : numbers;

    return {
      monadic(x) {
        const { frame, cells } = cellsOf(x, cellRank(x.rank, monadicRank));
        return combine(ctx, frame, cells.map((cell) => callMonadic(f, cell)));
      },

      dyadic(a, x) {
        const left = cellsOf(a, cellRank(a.rank, leftRank));
        const right = cellsOf(x, cellRank(x.rank, rightRank));
        const sameFrame = left.frame.length === right.frame.length && left.frame.every((n, i) => n === right.frame[i]);

        let frame;
        let pair;
        if (sameFrame) {
          frame = left.frame;
          pair = (i) => [left.cells[i], right.cells[i]];
        } else if (left.frame.length === 0) {
          frame = right.frame; // una sola cella a sinistra: vale per tutte
          pair = (i) => [left.cells[0], right.cells[i]];
        } else if (right.frame.length === 0) {
          frame = left.frame;
          pair = (i) => [left.cells[i], right.cells[0]];
        } else {
          return fail(left.frame.length === right.frame.length ? "LENGTH ERROR" : "RANK ERROR");
        }

        const results = Array.from({ length: product(frame) }, (_, i) => callDyadic(f, ...pair(i)));
        return combine(ctx, frame, results);
      },
    };
  }

  /* ---------- Key ---------- */

  /* Le chiavi distinte (nell'ordine di comparsa) e, per ciascuna, le posizioni in cui compare. */
  function groupByKey(ctx, keys) {
    const uniques = [];
    const groups = [];
    majorCells(keys).forEach((item, i) => {
      const found = uniques.findIndex((u) => sameItem(u, item, ctx.ct));
      if (found < 0) {
        uniques.push(item);
        groups.push([i]);
      } else {
        groups[found].push(i);
      }
    });
    return { uniques, groups };
  }

  function key(ctx, [f]) {
    return {
      /* f⌸x: per ogni chiave distinta k di x, k f (posizioni in cui compare) */
      monadic(x) {
        const { uniques, groups } = groupByKey(ctx, x);
        const results = uniques.map((k, i) => callDyadic(f, toArr(k), vector(groups[i].map((p) => p + ctx.io))));
        return combine(ctx, [uniques.length], results);
      },

      /* keys f⌸ values: per ogni chiave distinta, k f (i valori nelle posizioni in cui compare) */
      dyadic(keys, values) {
        const { uniques, groups } = groupByKey(ctx, keys);
        if (values.rank === 0 || values.shape[0] !== majorCells(keys).length) fail("LENGTH ERROR");

        const results = uniques.map((k, i) => {
          const positions = vector(groups[i].map((p) => p + ctx.io));
          const specs = [positions, ...new Array(values.rank - 1).fill(null)];
          return callDyadic(f, toArr(k), indexArray(ctx, values, specs));
        });
        return combine(ctx, [uniques.length], results);
      },
    };
  }

  /* ---------- At ---------- */

  /* f@i: sostituisce gli elementi di x scelti da i. i è una maschera di 0 e 1 della stessa forma
     di x (o una funzione che la calcola da x), oppure indici delle celle principali di x.
     f è una funzione, che si applica agli elementi scelti, o un array che li rimpiazza. */
  function at(ctx, [replacement, selector]) {
    return {
      monadic(x) {
        // Un array è sempre un elenco di indici (verificato: 1 0 1 0 dà INDEX ERROR per lo 0);
        // la maschera di 0 e 1 viene solo da una funzione
        const selection = selector.array || callMonadic(selector, x);
        const isMask = !selector.array;
        if (isMask && !(sameShape(selection, x) && selection.data.every((v) => v === 0 || v === 1))) fail("DOMAIN ERROR");

        let offsets = [];
        let selectedShape;
        if (isMask) {
          selection.data.forEach((v, i) => v === 1 && offsets.push(i));
          selectedShape = [offsets.length];
        } else {
          if (x.rank === 0) fail("RANK ERROR");
          const cellSize = x.count / x.shape[0] || 0;
          for (const n of selection.data) {
            const i = toInteger(n, ctx) - ctx.io;
            if (i < 0 || i >= x.shape[0]) fail("INDEX ERROR");
            for (let k = 0; k < cellSize; k++) offsets.push(i * cellSize + k);
          }
          selectedShape = [...selection.shape, ...x.shape.slice(1)];
        }

        const chosen = new Arr(selectedShape, offsets.map((o) => x.data[o]), x.proto);
        const values = replacement.array || callMonadic(replacement, chosen);
        if (values.count !== 1 && values.count !== offsets.length) fail("LENGTH ERROR");

        const data = x.data.slice();
        offsets.forEach((offset, i) => (data[offset] = values.data[values.count === 1 ? 0 : i]));
        return new Arr(x.shape.slice(), data, x.proto);
      },
    };
  }

  /* ---------- Over ---------- */

  /* f⍥g: (f⍥g) x vale f (g x);  a (f⍥g) b vale (g a) f (g b). */
  const over = (ctx, [f, g]) => ({
    monadic: (x) => callMonadic(f, callMonadic(g, x)),
    dyadic: (a, b) => callDyadic(f, callMonadic(g, a), callMonadic(g, b)),
  });

  apl.operators["⍣"] = power;
  apl.operators["⍤"] = rank;
  apl.operators["⌸"] = key;
  apl.operators["@"] = at;
  apl.operators["⍥"] = over;
})((window.APLBook = window.APLBook || {}));
