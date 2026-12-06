/* Formattazione dell'output, sul modello di una sessione Dyalog.

   Array semplici (numeri e caratteri) di qualsiasi rango, e array annidati (vedi in fondo).

   Regole implementate (quelle con (*) sono state verificate contro Dyalog):
     - numeri con ⎕PP cifre significative, ¯ per il segno meno, notazione scientifica E
     - (*) gli interi fino a 2³¹-1 si scrivono per intero; oltre, sono float e seguono ⎕PP
     - (*) con ⎕PP ≥ 17 si scrive la forma più corta che si rilegge identica
     - vettori: elementi separati da uno spazio (nessuno spazio tra caratteri)
     - (*) matrici: colonne numeriche allineate sul punto decimale, riempite di spazi anche in coda;
       se in una colonna un numero richiede la notazione E, tutta la colonna la usa
     - (*) un asse vuoto: 0 righe → nessun output; R righe di 0 colonne → R righe vuote
     - (*) rango ≥ 3: piani separati da righe di SPAZI, larghe quanto le righe dell'array
     - (*) righe più lunghe di ⎕PW: si continuano su una nuova riga rientrata di 6 spazi;
       tra i gruppi di colonne di una matrice c'è una riga vuota */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { APLError, Arr, product } = apl;

  const CONTINUATION_INDENT = "      ";
  const INT32_MAX = 2147483647; // Dyalog ha interi solo a 32 bit

  /* ---------- Numeri ---------- */

  /* Cifre significative e esponente (in base 10) di un numero positivo. */
  function significantDigits(abs, pp) {
    // ⎕PP ≥ 17: la rappresentazione più corta che, riletta, dà esattamente lo stesso numero
    const text = pp >= 17 ? abs.toExponential() : abs.toExponential(pp - 1);
    const [mantissa, exponentText] = text.split("e");
    const digits = mantissa.replace(".", "").replace(/0+$/, "") || "0";
    return { digits, exponent: Number(exponentText) };
  }

  function formatNumber(x, pp) {
    if (x === 0) return "0";
    const sign = x < 0 ? "¯" : "";
    const abs = Math.abs(x);

    if (Number.isInteger(abs) && abs <= INT32_MAX) return sign + String(abs);

    const { digits, exponent } = significantDigits(abs, pp);

    if (exponent >= pp || exponent < -6) {
      const body = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
      return `${sign}${body}E${exponent < 0 ? "¯" + -exponent : exponent}`;
    }
    if (exponent < 0) return `${sign}0.${"0".repeat(-exponent - 1)}${digits}`;
    if (digits.length <= exponent + 1) return sign + digits.padEnd(exponent + 1, "0");
    return `${sign}${digits.slice(0, exponent + 1)}.${digits.slice(exponent + 1)}`;
  }

  const isChar = (e) => typeof e === "string";
  const cellText = (e, pp) => (isChar(e) ? e : formatNumber(e, pp));

  /* ---------- Righe che vanno a capo ---------- */

  /* Unisce i pezzi con i loro separatori andando a capo quando si supera ⎕PW. */
  function wrapRow(pieces, gaps, pw) {
    const lines = [];
    let line = pieces[0];

    for (let i = 1; i < pieces.length; i++) {
      if (line.length + gaps[i].length + pieces[i].length > pw) {
        lines.push(line);
        line = CONTINUATION_INDENT + pieces[i];
      } else {
        line += gaps[i] + pieces[i];
      }
    }
    lines.push(line);
    return lines;
  }

  /* Tra due elementi c'è uno spazio, tranne tra due caratteri. */
  const gapBetween = (leftIsChar, rightIsChar) => (leftIsChar && rightIsChar ? "" : " ");

  /* ---------- Vettori e matrici ---------- */

  function formatVector(array, ctx) {
    if (array.count === 0) return [""];
    const pieces = array.data.map((e) => cellText(e, ctx.pp));
    const gaps = array.data.map((e, i) => (i === 0 ? "" : gapBetween(isChar(array.data[i - 1]), isChar(e))));
    return wrapRow(pieces, gaps, ctx.pw);
  }

  /* Parte intera e parte frazionaria (col punto) di un numero scritto; i numeri in notazione E
     non si spezzano. */
  function splitDecimal(text) {
    const point = text.indexOf(".");
    return point < 0 || text.includes("E") ? [text, ""] : [text.slice(0, point), text.slice(point)];
  }

  /* Colonna in notazione scientifica: stesso numero di decimali nella mantissa per tutti
     (1E¯7 e 22 diventano 1.0E¯7 e 2.2E1), allineata a sinistra. */
  function scientificColumn(cells, pp) {
    const parts = cells.map((x) =>
      x === 0 ? { sign: "", digits: "0", exponent: 0 } : { sign: x < 0 ? "¯" : "", ...significantDigits(Math.abs(x), pp) }
    );
    const decimals = Math.max(...parts.map(({ digits }) => digits.length - 1));

    const texts = parts.map(({ sign, digits, exponent }) => {
      const mantissa = digits[0] + (decimals > 0 ? "." + digits.slice(1).padEnd(decimals, "0") : "");
      return `${sign}${mantissa}E${exponent < 0 ? "¯" + -exponent : exponent}`;
    });
    const width = Math.max(...texts.map((t) => t.length));
    return { allChars: false, width, texts: texts.map((t) => t.padEnd(width)) };
  }

  /* Una colonna di celle, tutte portate alla stessa larghezza. I numeri si allineano sul punto
     decimale: parte intera a destra, parte frazionaria a sinistra. */
  function alignColumn(cells, pp) {
    const texts = cells.map((e) => cellText(e, pp));

    if (cells.every(isChar)) {
      const width = Math.max(...texts.map((t) => t.length));
      return { allChars: true, width, texts: texts.map((t) => t.padEnd(width)) };
    }
    if (!cells.some(isChar) && texts.some((t) => t.includes("E"))) return scientificColumn(cells, pp);

    const parts = texts.map(splitDecimal);
    const intWidth = Math.max(...parts.map(([whole]) => whole.length));
    const fracWidth = Math.max(...parts.map(([, frac]) => frac.length));
    return {
      allChars: false,
      width: intWidth + fracWidth,
      texts: parts.map(([whole, frac]) => whole.padStart(intWidth) + frac.padEnd(fracWidth)),
    };
  }

  /* ---------- Array di rango 2 o più ---------- */

  /* L'ultimo asse dà le colonne, tutti gli altri insieme le righe. Larghezze e allineamenti
     sono comuni a tutti i piani. Un array vuoto ha colonne larghe 1 (la larghezza di uno 0). */
  function buildColumns(array, ctx) {
    const cols = array.shape[array.rank - 1];
    const rows = product(array.shape.slice(0, -1));
    const columns = [];

    for (let c = 0; c < cols; c++) {
      if (rows === 0) {
        columns.push({ allChars: isChar(array.proto), width: 1, texts: [] });
        continue;
      }
      const cells = [];
      for (let r = 0; r < rows; r++) cells.push(array.data[r * cols + c]);
      columns.push(alignColumn(cells, ctx.pp));
    }
    return columns;
  }

  /* Se l'array è più largo di ⎕PW le colonne si dividono in gruppi, uno sotto l'altro. */
  function splitIntoChunks(columns, pw) {
    const chunks = [[]];
    let length = 0;

    columns.forEach((column, c) => {
      let chunk = chunks[chunks.length - 1];
      let gap = chunk.length === 0 ? "" : gapBetween(columns[c - 1].allChars, column.allChars);
      const limit = chunks.length === 1 ? pw : pw - CONTINUATION_INDENT.length;

      if (chunk.length > 0 && length + gap.length + column.width > limit) {
        chunk = [];
        chunks.push(chunk);
        length = 0;
        gap = "";
      }
      chunk.push({ column, gap });
      length += gap.length + column.width;
    });
    return chunks;
  }

  /* Le righe di un array di rango 2 o più, dato `rowLinesAt(r)` (le righe di testo della riga r).
     Tra un piano e il successivo ci sono (rango - 2) righe di spazi, larghe come le righe dell'array.
     `dims` sono gli assi che formano le righe. */
  function renderPlanes(dims, width, rowLinesAt) {
    const lines = [];

    const render = (axes, firstRow) => {
      if (axes.length === 1) {
        for (let i = 0; i < axes[0]; i++) lines.push(...rowLinesAt(firstRow + i));
        return;
      }
      const planeSize = product(axes.slice(1));
      for (let i = 0; i < axes[0]; i++) {
        if (i > 0) lines.push(...Array(axes.length - 1).fill(" ".repeat(width)));
        render(axes.slice(1), firstRow + i * planeSize);
      }
    };

    render(dims, 0);
    return lines;
  }

  /* Le righe di un gruppo di colonne di un array semplice. */
  function renderGroup(dims, group) {
    const width = group.reduce((sum, { column, gap }) => sum + gap.length + column.width, 0);
    return renderPlanes(dims, width, (r) => [group.map(({ column, gap }) => gap + column.texts[r]).join("")]);
  }

  function formatTable(array, ctx) {
    const chunks = splitIntoChunks(buildColumns(array, ctx), ctx.pw);
    const dims = array.shape.slice(0, -1);
    const lines = [];

    chunks.forEach((group, index) => {
      const indent = index === 0 ? "" : CONTINUATION_INDENT;
      if (index > 0) lines.push(""); // riga vuota tra i gruppi di colonne
      lines.push(...renderGroup(dims, group).map((line) => indent + line));
    });
    return lines;
  }

  /* ---------- Array annidati ----------

     Regola (verificata con Dyalog su vettori): un elemento che è un array si scrive con uno spazio
     di margine a sinistra e uno a destra, anche in fondo alla riga. Tra due elementi c'è uno spazio,
     tranne che tra due array (i cui margini bastano) e tra due caratteri:
         (1 2) 3 → " 1 2  3"     1 (2 3) 4 → "1  2 3  4"     (1 2)(3 4) → " 1 2  3 4 "
     Un array vuoto annidato occupa i soli due margini.

     NON verificato (è la mia estensione, da controllare con Dyalog): gli elementi più bassi si
     allineano in alto; nelle matrici ogni colonna ha la larghezza del suo elemento più largo, i numeri
     semplici a destra, i caratteri e gli array a sinistra; le matrici annidate non vanno a capo a ⎕PW. */

  const hasNested = (array) => array.data.some((e) => e instanceof Arr);
  const widthOf = (lines) => Math.max(0, ...lines.map((line) => line.length));
  const framed = (lines) => lines.map((line) => ` ${line} `);

  /* Le righe di un array alla sua larghezza naturale (senza andare a capo). */
  function naturalLines(array, ctx) {
    const inner = { pp: ctx.pp, pw: Number.MAX_SAFE_INTEGER };
    return hasNested(array) ? nestedLines(array, inner) : linesOf(array, inner);
  }

  /* Un elemento di un array annidato: le sue righe e di che tipo è. */
  function itemOf(element, ctx) {
    if (element instanceof Arr) return { kind: "nested", lines: framed(naturalLines(element, ctx)) };
    return { kind: isChar(element) ? "char" : "number", lines: [cellText(element, ctx.pp)] };
  }

  /* Affianca blocchi di righe: ogni blocco è largo quanto la sua riga più larga, e più basso
     degli altri si completa in fondo con spazi. `gaps[i]` va prima del blocco i. */
  function joinBlocks(blocks, gaps) {
    const height = Math.max(1, ...blocks.map((block) => block.length));
    const rows = Array(height).fill("");
    blocks.forEach((block, i) => {
      const width = widthOf(block);
      for (let r = 0; r < height; r++) rows[r] += (gaps[i] || "") + (block[r] || "").padEnd(width);
    });
    return rows;
  }

  /* Lo spazio tra due elementi vicini. */
  const itemGap = (left, right) =>
    (left.kind === "nested" && right.kind === "nested") || (left.kind === "char" && right.kind === "char") ? "" : " ";

  function nestedVector(array, ctx) {
    const items = array.data.map((element) => itemOf(element, ctx));

    // si va a capo come per i vettori semplici: gruppi di elementi interi, il primo largo ⎕PW
    const chunks = [[]];
    let length = 0;
    items.forEach((item, i) => {
      let chunk = chunks[chunks.length - 1];
      let gap = chunk.length === 0 ? "" : itemGap(items[i - 1], item);
      const limit = chunks.length === 1 ? ctx.pw : ctx.pw - CONTINUATION_INDENT.length;

      if (chunk.length > 0 && length + gap.length + widthOf(item.lines) > limit) {
        chunk = [];
        chunks.push(chunk);
        length = 0;
        gap = "";
      }
      chunk.push({ item, gap });
      length += gap.length + widthOf(item.lines);
    });

    const lines = [];
    chunks.forEach((chunk, index) => {
      const indent = index === 0 ? "" : CONTINUATION_INDENT;
      const rows = joinBlocks(chunk.map(({ item }) => item.lines), chunk.map(({ gap }) => gap));
      lines.push(...rows.map((row) => indent + row));
    });
    return lines;
  }

  function nestedTable(array, ctx) {
    const cols = array.shape[array.rank - 1];
    const dims = array.shape.slice(0, -1);
    const rows = product(dims);

    // una colonna: i suoi elementi, tutti della stessa larghezza
    const columns = [];
    for (let c = 0; c < cols; c++) {
      const elements = [];
      for (let r = 0; r < rows; r++) elements.push(array.data[r * cols + c]);

      if (!elements.some((e) => e instanceof Arr)) {
        // solo elementi semplici: allineati come in una matrice semplice (punto decimale, ecc.)
        const aligned = alignColumn(elements, ctx.pp);
        columns.push({
          nested: false,
          width: aligned.width,
          blocks: aligned.texts.map((text) => [text]),
        });
        continue;
      }

      const items = elements.map((element) => itemOf(element, ctx));
      const width = Math.max(0, ...items.map((item) => widthOf(item.lines)));
      columns.push({
        nested: true,
        width,
        blocks: items.map((item) => item.lines.map((line) => (item.kind === "number" ? line.padStart(width) : line.padEnd(width)))),
      });
    }

    const gaps = columns.map((column, c) => (c > 0 && !(column.nested && columns[c - 1].nested) ? " " : ""));
    const total = columns.reduce((sum, column, c) => sum + gaps[c].length + column.width, 0);
    return renderPlanes(dims, total, (r) => joinBlocks(columns.map((column) => column.blocks[r]), gaps));
  }

  function nestedLines(array, ctx) {
    if (array.rank === 0) return framed(naturalLines(array.data[0], ctx));
    if (array.rank === 1) return nestedVector(array, ctx);
    return nestedTable(array, ctx);
  }

  function linesOf(array, ctx) {
    if (array.rank === 0) return [cellText(array.data[0], ctx.pp)];
    if (array.rank === 1) return formatVector(array, ctx);
    return formatTable(array, ctx);
  }

  /* Le righe con cui Dyalog mostrerebbe `array` (senza gli a capo). Può essere una lista vuota. */
  function formatLines(array, ctx) {
    return hasNested(array) ? nestedLines(array, ctx) : linesOf(array, ctx);
  }

  apl.formatLines = formatLines;
  apl.formatNumber = formatNumber;
})((window.APLBook = window.APLBook || {}));
