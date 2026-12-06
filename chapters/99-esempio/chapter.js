/* Capitolo di esempio: mostra tutti i tipi di blocco disponibili.
   Si può copiare come punto di partenza per un capitolo nuovo, poi cancellare. */

APLBook.registerChapter({
  id: "99-esempio",
  title: "Esempio di tutti i blocchi",
  subtitle: "Questo capitolo serve solo a mostrare cosa può contenere una pagina.",

  blocks: [
    { type: "heading", text: "Testo e formule" },
    { type: "text", text: "Un paragrafo normale, con una formula in linea come $\\bar{x} = \\frac{1}{n}\\sum_i x_i$ scritta tra dollari." },
    { type: "note", text: "Una nota in evidenza, per avvertenze o osservazioni a margine." },
    { type: "html", html: "<ul><li>Per liste e strutture libere si usa <code>html</code>.</li><li>Anche qui valgono le formule $x^2$.</li></ul>" },

    { type: "heading", text: "Formula con traduzione APL nascosta" },
    {
      type: "math",
      tex: "\\bar{x} = \\frac{1}{n}\\sum_{i=1}^{n} x_i",
      apl: "media ← +/ ÷ ≢",
    },

    { type: "heading", text: "Esempio eseguibile" },
    { type: "text", text: "Un esempio si può modificare ed eseguire quanto si vuole." },
    { type: "example", code: "⍳5\n2×⍳5" },
    { type: "code", code: "⍝ Codice mostrato senza editor\n+/⍳100" },

    { type: "heading", text: "Esercizio guidato" },
    {
      type: "exercise",
      id: "celsius",
      title: "Da Fahrenheit a Celsius",
      prompt: "<p>È già definita <code>f←212</code>, una temperatura in gradi Fahrenheit. Assegna alla variabile <code>c</code> la stessa temperatura in gradi Celsius, cioè $(f-32)\\cdot 5/9$.</p>",
      starter: "f←212\nc←",
      hints: [
        "Ricorda che APL valuta da destra a sinistra e non ha precedenze tra le funzioni.",
        "Ti servono sottrazione, moltiplicazione e divisione: <code>-</code> <code>×</code> <code>÷</code>.",
        "La sottrazione <code>f-32</code> va tra parentesi, altrimenti verrebbe valutata per ultima.",
      ],
      solution: "f←212\nc←(f-32)×5÷9",
      explanation: "<p>Senza parentesi, <code>f-32×5÷9</code> calcolerebbe <code>f-(32×(5÷9))</code>.</p>",
      tests: [
        { call: "c", expect: "100" },
        { call: "c", expect: "100", tol: 1e-9 }, // con tolleranza numerica
      ],
    },

    {
      type: "exercise",
      id: "media",
      title: "La media",
      prompt: "<p>Definisci una funzione <code>media</code> che restituisca la media aritmetica di un vettore di numeri.</p>",
      starter: "media←{\n  ⍝ scrivi qui il tuo codice\n}",
      hints: [
        "Servono la somma degli elementi e il loro numero.",
        "La somma si fa con una riduzione, <code>+/</code>. Il numero di elementi lo dà <code>≢</code>.",
        "APL legge da destra a sinistra: <code>⍵</code> è l'argomento, e la divisione è <code>÷</code>.",
      ],
      solution: "media←{(+/⍵)÷≢⍵}",
      explanation: "<p>Anche senza argomento, come treno: <code>media←+/÷≢</code>.</p>",
      tests: [
        { call: "media 1 2 3 4", expect: "2.5" },
        { call: "media 10", expect: "10" },
        { call: "media 0.1 0.2 0.3", expect: "0.2", tol: 1e-9 }, // con tolleranza numerica
      ],
    },

    { type: "heading", text: "Grafico" },
    {
      type: "plot",
      title: "Una parabola e qualche punto",
      xLabel: "x",
      yLabel: "y",
      caption: "I grafici si disegnano con Book.plot: serie di linee e di punti.",
      series: [
        { name: "x²", kind: "line", points: Array.from({ length: 21 }, (_, i) => [i / 2 - 5, (i / 2 - 5) ** 2]) },
        { name: "misure", kind: "scatter", points: [[-4, 15], [-2, 5], [0, 1], [3, 10], [4.5, 19]] },
      ],
    },

    { type: "heading", text: "Blocco personalizzato" },
    {
      type: "custom",
      render: ({ chapterId }) => APLBook.h("p", {}, `Qui un capitolo può costruire qualsiasi elemento (capitolo: ${chapterId}).`),
    },
  ],
});
