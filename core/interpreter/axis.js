/* L'asse [k] sulle funzioni: ⌽[1]  ,[1]  +/[1]  +\[1]  ⊂[1]  ⊃[2]  1 0 1/[1]  ...

   Quasi tutte le funzioni di array lavorano di default sull'ultimo asse (o sul primo, nelle versioni
   ⊖ ⌿ ⍀ ⍪). Per un asse qualsiasi si porta quell'asse in fondo con una trasposizione, si applica la
   versione "ultimo asse" e, se l'asse è ancora un asse del risultato, lo si riporta al suo posto.

   Sono supportati: ⌽ ⊖ (reverse/rotate)   , ⍪ (catenate; con k frazionario, laminate)
   ⊂ (enclose)   ⊃ ↑ monadici (mix)   / ⌿ \ ⍀ (replicate/expand)
   f/[k] f⌿[k] f\[k] f⍀[k] (riduzione, scansione, riduzione a finestre).
   Le funzioni scalari (+ × ...) con un asse: l'array più piccolo si estende lungo gli assi dati (m+[1]v).
   Le altre funzioni danno NOT IMPLEMENTED. Un asse fuori misura è un AXIS ERROR. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { APLError, Arr, vector, fail } = apl;

  /* a f[k] b con f scalare: l'array di rango minore si estende all'altro lungo gli assi k (m+[1]v somma
     v a ogni colonna di m). Gli assi sono quelli dell'array più grande a cui corrispondono, in ordine. */
  function scalarAxis(ctx, glyph, axes) {
    const primitive = apl.primitives[glyph];
    const spread = (small, big) => {
      const rank = big.rank;
      // verificato con Dyalog: un asse non valido è RANK ERROR, uno ripetuto DOMAIN ERROR
      const indices = axes.map((k) => {
        const index = k - ctx.io;
        return Number.isInteger(index) && index >= 0 && index < rank ? index : fail("RANK ERROR", "Invalid axis");
      });
      if (new Set(indices).size !== indices.length) fail("DOMAIN ERROR", "Repeated axis");
      if (small.rank !== indices.length) fail("RANK ERROR");
      if (indices.some((axis, j) => big.shape[axis] !== small.shape[j])) fail("LENGTH ERROR");

      const strides = [];
      for (let j = 0, step = 1; j < small.rank; j++) strides.unshift(step), (step *= small.shape[small.rank - 1 - j]);
      const data = new Array(big.count);
      const coords = new Array(rank).fill(0);
      for (let n = 0; n < big.count; n++) {
        data[n] = small.data[indices.reduce((sum, axis, j) => sum + coords[axis] * strides[j], 0)];
        for (let d = rank - 1; d >= 0 && ++coords[d] === big.shape[d]; d--) coords[d] = 0;
      }
      return new Arr(big.shape.slice(), data, small.proto);
    };

    return {
      monadic: primitive.monadic && ((x) => primitive.monadic(ctx, x)),
      dyadic: (a, b) => {
        if (a.rank === b.rank || a.rank === 0 || b.rank === 0) return primitive.dyadic(ctx, a, b);
        return a.rank < b.rank ? primitive.dyadic(ctx, spread(a, b), b) : primitive.dyadic(ctx, a, spread(b, a));
      },
    };
  }

  /* L'asse come numero: uno scalare (o un vettore di un elemento). */
  function axisNumber(axisArray) {
    if (!(axisArray instanceof Arr)) fail("SYNTAX ERROR");
    if (axisArray.count !== 1) fail(axisArray.rank > 1 ? "RANK ERROR" : "LENGTH ERROR");
    const k = axisArray.data[0];
    if (typeof k !== "number") fail("DOMAIN ERROR");
    return k;
  }

  /* Da un asse come lo scrive l'utente (con ⎕IO) a un indice da 0, o AXIS ERROR. */
  function axisIndex(ctx, k, rank) {
    const index = k - ctx.io;
    if (!Number.isInteger(index) || index < 0 || index >= rank) fail("AXIS ERROR");
    return index;
  }

  const transposeBy = (ctx, x, perm) =>
    apl.primitives["⍉"].dyadic(ctx, vector(perm.map((p) => p + ctx.io)), x);

  /* x con l'asse k portato in fondo; e il contrario: l'ultimo asse riportato in posizione k. */
  function toLast(ctx, x, k) {
    if (x.rank <= 1 || k === x.rank - 1) return x;
    return transposeBy(ctx, x, Array.from({ length: x.rank }, (_, i) => (i < k ? i : i === k ? x.rank - 1 : i - 1)));
  }
  function fromLast(ctx, x, k) {
    if (x.rank <= 1 || k === x.rank - 1) return x;
    return transposeBy(ctx, x, Array.from({ length: x.rank }, (_, i) => (i === x.rank - 1 ? k : i < k ? i : i + 1)));
  }

  /* Un array con un asse di lunghezza 1 inserito in posizione k. */
  function withUnitAxis(x, k) {
    const shape = x.shape.slice();
    shape.splice(k, 0, 1);
    return new Arr(shape, x.data, x.proto);
  }

  const call = (name, ctx) => apl.primitives[name];

  /* ---------- Le funzioni ---------- */

  /* ⌽[k] e ⊖[k]: reverse e rotate lungo l'asse k. */
  function reverseAxis(ctx, k) {
    const rev = apl.primitives["⌽"];
    return {
      monadic: (x) => {
        if (x.rank === 0) return x;
        const i = axisIndex(ctx, k, x.rank);
        return fromLast(ctx, rev.monadic(ctx, toLast(ctx, x, i)), i);
      },
      dyadic: (n, x) => {
        if (x.rank === 0) return x;
        const i = axisIndex(ctx, k, x.rank);
        return fromLast(ctx, rev.dyadic(ctx, n, toLast(ctx, x, i)), i);
      },
    };
  }

  /* a,[k]b: catenate lungo l'asse k; con k frazionario (1.5) un asse nuovo tra due esistenti. */
  function catenateAxis(ctx, k) {
    return {
      dyadic: (a, b) => {
        const rank = Math.max(a.rank, b.rank);
        if (!Number.isInteger(k - ctx.io)) {
          // laminate: un asse nuovo in posizione ⌈k⌉; i due array sono dello stesso rango (o scalari)
          const where = Math.ceil(k - ctx.io);
          if (where < 0 || where > rank) fail("AXIS ERROR");
          if (a.rank !== b.rank && a.rank !== 0 && b.rank !== 0) fail("RANK ERROR");
          const lift = (x, other) => {
            if (x.rank !== 0) return withUnitAxis(x, where);
            const shape = other.shape.slice();
            shape.splice(where, 0, 1);
            return new Arr(shape, new Array(shape.reduce((p, n) => p * n, 1)).fill(x.data[0]), x.proto);
          };
          return catenateOn(ctx, lift(a, b), lift(b, a), where);
        }

        const i = axisIndex(ctx, k, Math.max(rank, 1));
        const lift = (x) => (x.rank === rank - 1 && rank > 0 ? withUnitAxis(x, i) : x); // un asse in meno: lunghezza 1
        return catenateOn(ctx, lift(a), lift(b), i);
      },
    };
  }

  function catenateOn(ctx, a, b, i) {
    const cat = apl.primitives[","];
    return fromLast(ctx, cat.dyadic(ctx, toLast(ctx, a, i), toLast(ctx, b, i)), i);
  }

  /* ⊂[k]: ogni vettore lungo l'asse k diventa un elemento. */
  function encloseAxis(ctx, k) {
    return {
      monadic: (x) => {
        if (x.rank === 0) return x;
        const i = axisIndex(ctx, k, x.rank);
        return apl.primitives["↓"].monadic(ctx, toLast(ctx, x, i)); // ↓ è ⊂ sull'ultimo asse
      },
    };
  }

  /* ⊃[k]: il contrario; gli elementi (vettori) formano l'asse k del risultato. */
  function mixAxis(ctx, k) {
    return {
      monadic: (x) => {
        const mixed = apl.primitives["↑"].monadic(ctx, x);
        if (mixed.rank === x.rank) return mixed; // niente da unire
        const i = axisIndex(ctx, k, mixed.rank);
        return fromLast(ctx, mixed, i);
      },
    };
  }

  /* a/[k]x e a\[k]x: replicate ed expand lungo l'asse k. */
  function replicateAxis(ctx, glyph, k) {
    const primitive = apl.primitives[glyph === "⌿" ? "/" : glyph === "⍀" ? "\\" : glyph];
    return {
      dyadic: (a, x) => {
        if (x.rank === 0) return primitive.dyadic(ctx, a, x);
        const i = axisIndex(ctx, k, x.rank);
        return fromLast(ctx, primitive.dyadic(ctx, a, toLast(ctx, x, i)), i);
      },
    };
  }

  /* f/[k], f\[k] (e le versioni ⌿ ⍀): riduzione, scansione, finestre, lungo l'asse k. */
  function derivedAxis(ctx, op, f, k) {
    const base = apl.operators[op === "⌿" ? "/" : op === "⍀" ? "\\" : op](ctx, [f]); // versione sull'ultimo asse
    const isScan = op === "\\" || op === "⍀";
    return {
      monadic: (x) => {
        if (x.rank === 0) return base.monadic(x);
        const i = axisIndex(ctx, k, x.rank);
        const result = base.monadic(toLast(ctx, x, i));
        return isScan ? fromLast(ctx, result, i) : result; // una riduzione toglie l'asse
      },
      dyadic: base.dyadic && ((n, x) => {
        const i = axisIndex(ctx, k, Math.max(x.rank, 1));
        return fromLast(ctx, base.dyadic(n, toLast(ctx, x, i)), i);
      }),
    };
  }

  /* ---------- Entrata ---------- */

  const PRIMITIVES = {
    "⌽": reverseAxis,
    "⊖": reverseAxis,
    ",": catenateAxis,
    "⍪": catenateAxis,
    "⊂": encloseAxis,
    "⊃": mixAxis,
    "↑": mixAxis,
    "/": (ctx, k) => replicateAxis(ctx, "/", k),
    "⌿": (ctx, k) => replicateAxis(ctx, "⌿", k),
    "\\": (ctx, k) => replicateAxis(ctx, "\\", k),
    "⍀": (ctx, k) => replicateAxis(ctx, "⍀", k),
  };

  /* `resolve` trasforma un nodo funzione in un oggetto chiamabile. */
  apl.axisFunction = function axisFunction(ctx, fnNode, axisArray, resolve, resolveOperand) {
    if (fnNode.type === "fn" && apl.scalarGlyphs.has(fnNode.glyph)) {
      // una funzione scalare: l'asse può essere un vettore, uno per ogni asse dell'array più piccolo
      if (!(axisArray instanceof Arr) || axisArray.rank > 1) fail("RANK ERROR");
      if (axisArray.data.some((k) => typeof k !== "number")) fail("DOMAIN ERROR");
      return Object.assign(scalarAxis(ctx, fnNode.glyph, axisArray.data), { glyph: fnNode.glyph });
    }
    const k = axisNumber(axisArray);

    if (fnNode.type === "fn" && PRIMITIVES[fnNode.glyph]) {
      const glyph = fnNode.glyph;
      // ⌿ e ⍀ senza operando sono replicate/expand, come / e \
      const build = glyph === "⌽" || glyph === "⊖" ? reverseAxis : PRIMITIVES[glyph];
      return Object.assign(build(ctx, k, glyph), { glyph });
    }

    if (fnNode.type === "derived" && ["/", "⌿", "\\", "⍀"].includes(fnNode.op) && fnNode.operands.length === 1) {
      const operand = resolveOperand(fnNode.operands[0]);
      if (operand.array || operand.jot) fail("SYNTAX ERROR");
      return derivedAxis(ctx, fnNode.op, operand, k);
    }

    const what = fnNode.type === "fn" ? `la primitiva ${fnNode.glyph}` : "questa funzione";
    throw new APLError("NOT IMPLEMENTED", `funzionalità non ancora disponibile: l'asse [k] su ${what}`);
  };
})((window.APLBook = window.APLBook || {}));
