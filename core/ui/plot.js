/* Piccola libreria per grafici SVG.

     Book.plot.render({
       title:  "Funzione di costo",          // opzionale
       xLabel: "iterazione",                 // opzionale
       yLabel: "errore",                     // opzionale
       series: [
         { name: "train", kind: "line",    points: [[0, 5], [1, 3], [2, 2]] },
         { name: "dati",  kind: "scatter", points: [[0, 1], [1, 2]] },
       ],
     })  ->  elemento <svg>

   `kind` è "line" (punti uniti da una linea, nell'ordine dato) oppure "scatter".
   I colori delle serie sono le variabili --plot-N del tema. */

(function (Book) {
  const { svg } = Book;

  const WIDTH = 600;
  const HEIGHT = 340;
  const MARGIN = { top: 34, right: 24, bottom: 46, left: 58 };
  const SERIES_COLORS = 5; // quante classi plot-N esistono nel CSS

  /* Valori "tondi" (1, 2, 5 × 10^n) che coprono l'intervallo [min, max]. */
  function niceTicks(min, max, approxCount = 5) {
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const rawStep = (max - min) / approxCount;
    const magnitude = 10 ** Math.floor(Math.log10(rawStep));
    const fraction = rawStep / magnitude;
    const step = (fraction < 1.5 ? 1 : fraction < 3.5 ? 2 : fraction < 7.5 ? 5 : 10) * magnitude;

    const ticks = [];
    for (let t = Math.floor(min / step) * step; t < max + step * 0.999; t += step) {
      ticks.push(Number(t.toPrecision(12)));
    }
    return ticks;
  }

  const formatTick = (value) => String(Number(value.toPrecision(6)));

  function range(values) {
    return values.reduce(([lo, hi], v) => [Math.min(lo, v), Math.max(hi, v)], [Infinity, -Infinity]);
  }

  function render({ title, xLabel, yLabel, series }) {
    const allPoints = series.flatMap((s) => s.points);
    const xTicks = niceTicks(...range(allPoints.map((p) => p[0])));
    const yTicks = niceTicks(...range(allPoints.map((p) => p[1])));
    const [xMin, xMax] = [xTicks[0], xTicks[xTicks.length - 1]];
    const [yMin, yMax] = [yTicks[0], yTicks[yTicks.length - 1]];

    const plotWidth = WIDTH - MARGIN.left - MARGIN.right;
    const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
    const scaleX = (x) => MARGIN.left + ((x - xMin) / (xMax - xMin)) * plotWidth;
    const scaleY = (y) => MARGIN.top + plotHeight - ((y - yMin) / (yMax - yMin)) * plotHeight;
    const fixed = (n) => n.toFixed(1);

    const left = MARGIN.left;
    const right = WIDTH - MARGIN.right;
    const top = MARGIN.top;
    const bottom = HEIGHT - MARGIN.bottom;

    /* Griglia, assi e numeri sugli assi */
    const grid = [
      ...xTicks.map((t) => [
        svg("line", { class: "plot-grid", x1: fixed(scaleX(t)), x2: fixed(scaleX(t)), y1: top, y2: bottom }),
        svg("text", { x: fixed(scaleX(t)), y: bottom + 16, "text-anchor": "middle" }, formatTick(t)),
      ]),
      ...yTicks.map((t) => [
        svg("line", { class: "plot-grid", x1: left, x2: right, y1: fixed(scaleY(t)), y2: fixed(scaleY(t)) }),
        svg("text", { x: left - 8, y: fixed(scaleY(t) + 4), "text-anchor": "end" }, formatTick(t)),
      ]),
    ];

    const axes = [
      svg("line", { class: "plot-axis", x1: left, x2: right, y1: bottom, y2: bottom }),
      svg("line", { class: "plot-axis", x1: left, x2: left, y1: top, y2: bottom }),
    ];

    /* Le serie */
    const drawn = series.map((s, index) => {
      const color = `plot-${index % SERIES_COLORS}`;
      const coords = s.points.map(([x, y]) => [fixed(scaleX(x)), fixed(scaleY(y))]);

      if (s.kind === "scatter") {
        return coords.map(([cx, cy]) => svg("circle", { class: `plot-point ${color}`, cx, cy, r: 3.5 }));
      }
      const path = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ");
      return svg("path", { class: `plot-line ${color}`, d: path });
    });

    /* Titolo, etichette degli assi e legenda */
    const labels = [
      title && svg("text", { class: "plot-title", x: WIDTH / 2, y: 20, "text-anchor": "middle" }, title),
      xLabel && svg("text", { x: (left + right) / 2, y: HEIGHT - 8, "text-anchor": "middle" }, xLabel),
      yLabel && svg("text", { x: 14, y: (top + bottom) / 2, "text-anchor": "middle",
                              transform: `rotate(-90 14 ${(top + bottom) / 2})` }, yLabel),
    ];

    const namedSeries = series.map((s, index) => [s, index]).filter(([s]) => s.name);
    const legend = namedSeries.length > 1 && namedSeries.map(([s, index], i) => [
      svg("circle", { class: `plot-swatch plot-${index % SERIES_COLORS}`, cx: right - 90, cy: top + 8 + i * 16, r: 4 }),
      svg("text", { x: right - 80, y: top + 12 + i * 16 }, s.name),
    ]);

    return svg("svg", { class: "plot", viewBox: `0 0 ${WIDTH} ${HEIGHT}`, role: "img", "aria-label": title || "Grafico" },
      grid, axes, drawn, labels, legend
    );
  }

  Book.plot = { render };
})((window.APLBook = window.APLBook || {}));
