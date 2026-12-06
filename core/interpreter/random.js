/* Numeri casuali:

     ?n    un intero a caso tra ⎕IO e ⎕IO+n-1 (con ?0, un numero a caso tra 0 e 1);
           è una funzione scalare: ?10 10 10 estrae un numero per elemento
     m?n   m numeri distinti, a caso, tra ⎕IO e ⎕IO+n-1 (un "mazzo" mescolato)

   Il generatore e il suo seme ⎕RL stanno nell'interprete (nextRandom). Con ⎕RL←n la sequenza
   si ripete uguale, utile per esercizi e test riproducibili. Non è lo stesso algoritmo di Dyalog,
   quindi con lo stesso seme i numeri sono diversi: contano le proprietà, non i valori. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { vector, fail, pervadeMonadic } = apl;
  const { toInteger } = apl.numeric;
  apl.primitives = apl.primitives || {};

  function roll(x, ctx) {
    if (typeof x !== "number") fail("DOMAIN ERROR");
    if (x === 0) return ctx.nextRandom();
    const n = toInteger(x, ctx);
    if (n < 0) fail("DOMAIN ERROR");
    return ctx.io + Math.floor(ctx.nextRandom() * n);
  }

  /* m numeri distinti scelti tra 0 e n-1 */
  function distinct(ctx, m, n) {
    if (4 * m < n) {
      const chosen = new Set(); // pochi numeri su molti: si ripete finché non sono distinti
      while (chosen.size < m) chosen.add(Math.floor(ctx.nextRandom() * n));
      return [...chosen];
    }
    const pool = Array.from({ length: n }, (_, i) => i); // si mescola a metà (Fisher-Yates)
    for (let i = 0; i < m; i++) {
      const j = i + Math.floor(ctx.nextRandom() * (n - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, m);
  }

  function deal(ctx, left, right) {
    if (left.count !== 1 || right.count !== 1) fail("LENGTH ERROR");
    const m = toInteger(left.data[0], ctx);
    const n = toInteger(right.data[0], ctx);
    if (m < 0 || m > n) fail("DOMAIN ERROR");
    return vector(distinct(ctx, m, n).map((i) => i + ctx.io));
  }

  apl.primitives["?"] = { monadic: pervadeMonadic(roll), dyadic: deal };
})((window.APLBook = window.APLBook || {}));
