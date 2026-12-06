/* Primitive strutturali del primo stadio: solo ⍴ e ⍳.

   Servono già adesso per costruire array di rango qualsiasi e provare l'estensione
   scalare. Tutte le altre (⌽ ⍉ , ↑ ↓ ...) arriveranno nel secondo stadio. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { Arr, vector, product, fail, eachCoord } = apl;
  const { toInteger } = apl.numeric;
  apl.primitives = apl.primitives || {};

  /* Una lunghezza: intero non negativo. */
  function toLength(x, ctx) {
    const n = toInteger(x, ctx);
    return n >= 0 ? n : fail("DOMAIN ERROR");
  }

  /* ⍴x   forma di x (uno scalare ha forma vuota)
     a⍴x  rimodella x con la forma a, ripetendo gli elementi se servono */
  apl.primitives["⍴"] = {
    monadic: (ctx, x) => vector(x.shape.slice()),

    dyadic(ctx, left, right) {
      if (left.rank > 1) fail("RANK ERROR");
      const shape = left.data.map((n) => toLength(n, ctx));
      const count = product(shape);

      const data =
        right.count === 0
          ? new Array(count).fill(right.proto) // da un array vuoto si ottengono zeri o spazi
          : Array.from({ length: count }, (_, i) => right.data[i % right.count]);
      return new Arr(shape, data, right.proto);
    },
  };

  /* ⊢x  x      a⊢b  b      ⊣x  x      a⊣b  a
     Servono nelle funzioni scritte senza argomenti (+/÷≢ , ⊢ , ...) per "passare" l'argomento. */
  apl.primitives["⊢"] = { monadic: (ctx, x) => x, dyadic: (ctx, a, b) => b };
  apl.primitives["⊣"] = { monadic: (ctx, x) => x, dyadic: (ctx, a, b) => a };

  /* ⍳n    i numeri da ⎕IO a ⎕IO+n-1
     ⍳a b  un array di forma a×b i cui elementi sono le loro stesse coordinate [riga colonna] */
  apl.primitives["⍳"] = {
    monadic(ctx, x) {
      if (x.rank > 1) fail("RANK ERROR");
      if (x.rank === 1) {
        const shape = x.data.map((n) => toLength(n, ctx));
        const data = [];
        eachCoord(shape, (coords) => data.push(vector(coords.map((c) => c + ctx.io))));
        return new Arr(shape, data);
      }
      const n = toLength(x.data[0], ctx);
      return vector(Array.from({ length: n }, (_, i) => ctx.io + i));
    },
  };
})((window.APLBook = window.APLBook || {}));
