/* Modello dei dati: l'array APL.

   Un array è { shape, data }:
     shape   lunghezze degli assi, es. [2, 3] per una matrice 2×3. Uno scalare ha shape [].
     data    gli elementi, in ordine di riga (l'ultimo indice varia più in fretta).

   Ogni elemento è di uno di tre tipi:
     - un numero JavaScript           (i booleani sono 0 e 1)
     - una stringa di un carattere    (un carattere APL)
     - un altro Arr                   (elemento "annidato", cioè racchiuso)

   Un array vuoto non ha elementi da cui capire se è numerico o di testo: lo ricorda `proto`
   (0 oppure " "), che serve a distinguere ⍬ da '' e a riempire i riempimenti.

   Gli array sono IMMUTABILI: nessuna funzione modifica un array ricevuto, ne crea uno nuovo.
   Per questo gli elementi si possono condividere tra array senza copiarli. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});

  class Arr {
    constructor(shape, data, proto = 0) {
      this.shape = shape;
      this.data = data;
      this.proto = proto;
    }

    get rank() {
      return this.shape.length;
    }

    get count() {
      return this.data.length;
    }
  }

  const product = (shape) => shape.reduce((a, b) => a * b, 1);

  const scalar = (element) => new Arr([], [element]);
  const vector = (elements, proto = 0) => new Arr([elements.length], elements, proto);
  const fromString = (text) => vector(Array.from(text), " ");

  /* Uno "scalare semplice" contiene un numero o un carattere, non un altro array. */
  const isSimpleScalar = (array) => array.rank === 0 && !(array.data[0] instanceof Arr);

  /* Da array a elemento (per metterlo dentro un altro array) e ritorno.
     Gli scalari semplici si "sbucciano"; tutto il resto si racchiude così com'è. */
  const toElement = (array) => (isSimpleScalar(array) ? array.data[0] : array);
  const toArr = (element) => (element instanceof Arr ? element : scalar(element));

  const sameShape = (a, b) => a.rank === b.rank && a.shape.every((n, i) => n === b.shape[i]);

  /* L'elemento di riempimento naturale per un array: 0 per i numeri, spazio per i caratteri. */
  const fillFor = (array) =>
    array.count === 0 ? array.proto : typeof array.data[0] === "string" ? " " : 0;

  /* ---------- Corsie ----------
     Molte funzioni lavorano lungo un asse: riduzioni, rotazioni, scansioni, ...
     Lungo l'asse `axis` un array si vede come `outer` × `n` × `inner` elementi: la "corsia"
     (o, k) contiene gli n elementi di indice ((o·n + i)·inner + k), con i da 0 a n-1. */

  function axisInfo(shape, axis) {
    return { outer: product(shape.slice(0, axis)), n: shape[axis], inner: product(shape.slice(axis + 1)) };
  }

  /* Sostituisce ogni corsia con un'altra di lunghezza `newLength` (axis resta un asse).
     laneFn(elementi, numeroCorsia) restituisce la lista dei nuovi elementi. */
  function mapLanes(array, axis, newLength, laneFn) {
    const { outer, n, inner } = axisInfo(array.shape, axis);
    const shape = array.shape.slice();
    shape[axis] = newLength;
    const data = new Array(outer * newLength * inner);

    for (let o = 0; o < outer; o++) {
      for (let k = 0; k < inner; k++) {
        const lane = new Array(n);
        for (let i = 0; i < n; i++) lane[i] = array.data[(o * n + i) * inner + k];
        const result = laneFn(lane, o * inner + k);
        for (let i = 0; i < newLength; i++) data[(o * newLength + i) * inner + k] = result[i];
      }
    }
    return new Arr(shape, data, array.proto);
  }

  /* Riduce ogni corsia a un solo elemento: l'asse sparisce dalla forma. */
  function collapseLanes(array, axis, laneFn) {
    const { outer, n, inner } = axisInfo(array.shape, axis);
    const data = new Array(outer * inner);

    for (let o = 0; o < outer; o++) {
      for (let k = 0; k < inner; k++) {
        const lane = new Array(n);
        for (let i = 0; i < n; i++) lane[i] = array.data[(o * n + i) * inner + k];
        data[o * inner + k] = laneFn(lane);
      }
    }
    return new Arr(array.shape.filter((_, i) => i !== axis), data, array.proto);
  }

  /* Percorre tutte le coordinate di una forma, nell'ordine degli elementi (l'ultimo indice
     varia più in fretta). fn(coords, posizione): `coords` viene riusato, non va conservato. */
  function eachCoord(shape, fn) {
    const total = product(shape);
    const coords = new Array(shape.length).fill(0);

    for (let position = 0; position < total; position++) {
      fn(coords, position);
      for (let k = shape.length - 1; k >= 0; k--) {
        coords[k] += 1;
        if (coords[k] < shape[k]) break;
        coords[k] = 0;
      }
    }
  }

  /* Passi per spostarsi di 1 lungo ogni asse: [3, 4] → [4, 1]. */
  const stridesOf = (shape) => shape.map((_, i) => product(shape.slice(i + 1)));

  apl.Arr = Arr;
  apl.eachCoord = eachCoord;
  apl.stridesOf = stridesOf;
  apl.sameShape = sameShape;
  apl.fillFor = fillFor;
  apl.axisInfo = axisInfo;
  apl.mapLanes = mapLanes;
  apl.collapseLanes = collapseLanes;
  apl.product = product;
  apl.scalar = scalar;
  apl.vector = vector;
  apl.fromString = fromString;
  apl.isSimpleScalar = isSimpleScalar;
  apl.toElement = toElement;
  apl.toArr = toArr;
})((window.APLBook = window.APLBook || {}));
