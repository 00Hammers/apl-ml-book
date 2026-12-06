/* Operatori: prendono una o due funzioni e ne producono una nuova (una "funzione derivata").

     f/  f⌿   riduzione (n-wise con un argomento sinistro)      f\  f⍀   scansione
     f¨       each                                              f⍨       commuta
     f.g      prodotto interno                                  ∘.f      prodotto esterno

   Una funzione, per gli operatori, è un oggetto { monadic?, dyadic?, glyph?, kernel? }:
     monadic(x) e dyadic(a, b) la applicano; se la funzione è una primitiva scalare, `kernel`
     è la sua versione sui singoli numeri, che permette di saltare la pervasione (molto più veloce).
   Ogni operatore è registrato in apl.operators[glifo] come (interprete, [operandi]) -> funzione. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { Arr, scalar, vector, product, toArr, toElement, fail, mapLanes, collapseLanes, conform } = apl;
  const { toInteger } = apl.numeric;

  /* Il "jot" ∘ davanti al punto: ∘.f è il prodotto esterno. */
  const JOT = { jot: true };

  /* Una funzione tradizionale senza risultato restituisce null: usata come valore è un VALUE ERROR. */
  const result = (value) => (value === null ? fail("VALUE ERROR", "No result was provided when the context expected one") : value);
  const callMonadic = (f, x) => (f.monadic ? result(f.monadic(x)) : fail("SYNTAX ERROR", "The function requires a left argument"));
  const callDyadic = (f, a, b) => (f.dyadic ? result(f.dyadic(a, b)) : fail("SYNTAX ERROR", "The function does not take a left argument"));
  const isSimple = (e) => !(e instanceof Arr);

  /* ---------- Riduzione e scansione ---------- */

  /* f applicata a tutti gli elementi di una corsia, da destra a sinistra: a f (b f (c f d)).
     Una corsia vuota dà l'elemento neutro di f, se esiste. */
  function foldLane(ctx, f, lane, proto) {
    const n = lane.length;
    if (n === 0) {
      if (apl.identities[f.glyph] !== undefined) return scalar(apl.identities[f.glyph]);
      if (f.glyph === ",") return new Arr([], [vector([], proto)]); // come Dyalog: uno scalare che contiene ⍬
      return fail("DOMAIN ERROR");
    }

    if (f.kernel && lane.every(isSimple)) {
      let acc = lane[n - 1];
      for (let i = n - 2; i >= 0; i--) acc = f.kernel(lane[i], acc, ctx);
      return scalar(acc);
    }
    let acc = toArr(lane[n - 1]);
    for (let i = n - 2; i >= 0; i--) acc = callDyadic(f, toArr(lane[i]), acc);
    return acc;
  }

  /* f/x: riduce l'ultimo asse (il primo per f⌿). Su un vettore il risultato è quello della
     riduzione stessa; sugli array di rango maggiore ogni corsia dà un elemento. */
  function reduce(ctx, f, x, firstAxis) {
    if (x.rank === 0) return x;
    if (x.rank === 1) return foldLane(ctx, f, x.data, x.proto);
    return collapseLanes(x, firstAxis ? 0 : x.rank - 1, (lane) => toElement(foldLane(ctx, f, lane, x.proto)));
  }

  /* n f/ x: riduzione a finestre di n elementi (a ritroso se n è negativo). */
  function windowReduce(ctx, f, k, x, firstAxis) {
    if (k.count !== 1) fail("LENGTH ERROR");
    const n = toInteger(k.data[0], ctx);
    const size = Math.abs(n);
    const array = x.rank === 0 ? vector([x.data[0]], x.proto) : x;
    const axis = firstAxis ? 0 : array.rank - 1;
    const newLength = array.shape[axis] - size + 1;
    if (newLength < 0) fail("LENGTH ERROR");

    return mapLanes(array, axis, newLength, (lane) =>
      Array.from({ length: newLength }, (_, start) => {
        const window = lane.slice(start, start + size);
        return toElement(foldLane(ctx, f, n < 0 ? window.reverse() : window, array.proto));
      })
    );
  }

  /* Funzioni per cui la scansione si può fare in un solo passaggio, da sinistra a destra. */
  const ONE_PASS = new Set(["+", "×", "⌈", "⌊", "∧", "∨"]);

  /* f\x: il risultato in posizione i è la riduzione dei primi i+1 elementi della corsia. */
  function scan(ctx, f, x, firstAxis) {
    if (x.rank === 0) return x;
    const axis = firstAxis ? 0 : x.rank - 1;

    return mapLanes(x, axis, x.shape[axis], (lane) => {
      if (f.kernel && ONE_PASS.has(f.glyph) && lane.every(isSimple)) {
        let acc;
        return lane.map((e, i) => (acc = i === 0 ? e : f.kernel(acc, e, ctx)));
      }
      return lane.map((_, i) => toElement(foldLane(ctx, f, lane.slice(0, i + 1), x.proto)));
    });
  }

  /* ---------- Each e commute ---------- */

  function each(ctx, f) {
    return {
      monadic: (x) =>
        new Arr(x.shape.slice(), x.data.map((e) => toElement(callMonadic(f, toArr(e)))), x.proto),

      dyadic(a, b) {
        const { shape, ai, bi } = conform(a, b);
        const data = new Array(product(shape));
        for (let i = 0; i < data.length; i++) {
          data[i] = toElement(callDyadic(f, toArr(a.data[ai(i)]), toArr(b.data[bi(i)])));
        }
        return new Arr(shape.slice(), data);
      },
    };
  }

  const commute = (ctx, f) => ({
    monadic: (x) => callDyadic(f, x, x),
    dyadic: (a, b) => callDyadic(f, b, a),
  });

  /* ---------- Prodotti esterno e interno ---------- */

  /* a ∘.g b: g applicata a ogni coppia (elemento di a, elemento di b). Forma: a seguita da b. */
  function outerProduct(ctx, g, a, b) {
    const fast = g.kernel && a.data.every(isSimple) && b.data.every(isSimple);
    const data = [];
    for (const x of a.data) {
      for (const y of b.data) data.push(fast ? g.kernel(x, y, ctx) : toElement(callDyadic(g, toArr(x), toArr(y))));
    }
    return new Arr([...a.shape, ...b.shape], data);
  }

  /* a f.g b: l'ultimo asse di a si combina col primo di b. Per ogni riga di a e colonna di b
     si applica g a coppie di elementi e si riduce il risultato con f (a f.g b ≡ f/ a g b).
     Con +.× è il prodotto tra matrici. */
  function innerProduct(ctx, f, g, a, b) {
    const aLength = a.rank === 0 ? 1 : a.shape[a.rank - 1];
    const bLength = b.rank === 0 ? 1 : b.shape[0];
    let n = aLength;
    if (aLength !== bLength) {
      if (aLength === 1) n = bLength;
      else if (bLength !== 1) fail("LENGTH ERROR");
    }

    const rows = a.rank === 0 ? 1 : product(a.shape.slice(0, -1));
    const cols = b.rank === 0 ? 1 : product(b.shape.slice(1));
    const shape = [...a.shape.slice(0, -1), ...b.shape.slice(1)];

    // Elementi di a e b, con l'estensione degli scalari e degli array di lunghezza 1
    const aAt = (i, k) => a.data[a.rank === 0 ? 0 : i * aLength + (aLength === 1 ? 0 : k)];
    const bAt = (k, j) => b.data[b.rank === 0 ? 0 : (bLength === 1 ? 0 : k) * cols + j];

    const fast = f.kernel && g.kernel && a.data.every(isSimple) && b.data.every(isSimple);
    const data = [];

    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        if (n === 0) {
          data.push(toElement(foldLane(ctx, f, [], a.proto)));
        } else if (fast) {
          let acc = g.kernel(aAt(i, n - 1), bAt(n - 1, j), ctx);
          for (let k = n - 2; k >= 0; k--) acc = f.kernel(g.kernel(aAt(i, k), bAt(k, j), ctx), acc, ctx);
          data.push(acc);
        } else {
          const terms = Array.from({ length: n }, (_, k) => toElement(callDyadic(g, toArr(aAt(i, k)), toArr(bAt(k, j)))));
          data.push(toElement(foldLane(ctx, f, terms, a.proto)));
        }
      }
    }
    return new Arr(shape, data);
  }

  /* ---------- Composizione e treni ---------- */

  /* f∘g: g si applica all'argomento destro, poi f al risultato (a f∘g b vale a f (g b)).
     f∘B lega B come argomento destro di f; A∘g lega A come argomento sinistro di g. */
  function compose(ctx, [f, g]) {
    if (f.array && g.array) fail("SYNTAX ERROR");
    // `bound` e `composed` dicono com'è fatta la funzione: servono a calcolarne l'inversa (f⍣¯1)
    if (g.array) return { monadic: (x) => callDyadic(f, x, g.array), bound: { side: "right", f, array: g.array } };
    if (f.array) return { monadic: (x) => callDyadic(g, f.array, x), bound: { side: "left", f: g, array: f.array } };
    return {
      monadic: (x) => callMonadic(f, callMonadic(g, x)),
      dyadic: (a, b) => callDyadic(f, a, callMonadic(g, b)),
      composed: [f, g],
    };
  }

  /* (f g): f si applica al risultato di g.  a (f g) b vale f (a g b). */
  const atop = (f, g) => ({
    monadic: (x) => callMonadic(f, callMonadic(g, x)),
    dyadic: (a, b) => callMonadic(f, callDyadic(g, a, b)),
  });

  /* (f g h): il risultato di g sui risultati di f e h.  (f g h) x vale (f x) g (h x).
     Se f è un array, vale: A g (h x). */
  const fork = (f, g, h) => ({
    monadic(x) {
      const right = callMonadic(h, x);
      return callDyadic(g, f.array || callMonadic(f, x), right);
    },
    dyadic(a, b) {
      const right = callDyadic(h, a, b);
      return callDyadic(g, f.array || callDyadic(f, a, b), right);
    },
  });

  /* Un treno di funzioni (le tine, da sinistra a destra): a gruppi di tre da destra, con
     un'eventuale tine che resta a sinistra a fare da atop. (a b c d e) vale (a b (c d e)). */
  function trainOf(tines) {
    if (tines.some((tine, i) => tine.array && i > 0)) fail("SYNTAX ERROR");
    let items = tines.slice();

    while (items.length > 3) items = [...items.slice(0, -3), fork(...items.slice(-3))];
    if (items.length === 3) return fork(...items);
    if (items.length === 2) return items[0].array ? fail("SYNTAX ERROR") : atop(items[0], items[1]);
    return items[0];
  }

  /* ---------- Registrazione ---------- */

  const needFunction = (operand) => (operand.jot || operand.array ? fail("SYNTAX ERROR") : operand);

  apl.operators = {
    "/": (ctx, [f]) => {
      needFunction(f);
      return {
        monadic: (x) => reduce(ctx, f, x, false),
        dyadic: (k, x) => windowReduce(ctx, f, k, x, false),
      };
    },
    "⌿": (ctx, [f]) => {
      needFunction(f);
      return {
        monadic: (x) => reduce(ctx, f, x, true),
        dyadic: (k, x) => windowReduce(ctx, f, k, x, true),
      };
    },
    "\\": (ctx, [f]) => ({ monadic: (x) => scan(ctx, needFunction(f), x, false) }),
    "⍀": (ctx, [f]) => ({ monadic: (x) => scan(ctx, needFunction(f), x, true) }),
    "¨": (ctx, [f]) => each(ctx, needFunction(f)),
    "⍨": (ctx, [f]) => commute(ctx, needFunction(f)),
    "∘": compose,
    ".": (ctx, [f, g]) => {
      needFunction(g);
      if (f.jot) return { dyadic: (a, b) => outerProduct(ctx, g, a, b) };
      return { dyadic: (a, b) => innerProduct(ctx, f, g, a, b) };
    },
  };
  apl.JOT = JOT;
  apl.trainOf = trainOf;
  apl.callMonadic = callMonadic;
  apl.callDyadic = callDyadic;
})((window.APLBook = window.APLBook || {}));
