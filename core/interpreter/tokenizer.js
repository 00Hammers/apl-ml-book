/* Tokenizer: trasforma il sorgente in una lista di token.

   Ogni token è { type, value, pos: { line, col, text }, end }, dove `end` è la colonna dove finisce
   e `text` è il testo della riga (serve a mostrare l'errore anche dopo, quando una funzione definita
   in precedenza fallisce).
   I tipi:
     num      numero            value = numero JavaScript   (¯3 e 1E¯5 sono letterali)
     str      stringa 'testo'   value = testo senza apici
     zilde    ⍬
     name     nome              value = nome (i nomi di sistema ⎕xx sono resi maiuscoli)
     fn       primitiva funzione  value = glifo, es. "+" o "⍴"
     op       operatore           value = glifo, es. "/" o "¨"
     assign   ←      lparen ( rparen )    lbracket [ rbracket ]    lbrace { rbrace }
     semi ;   del ∇   branch →   keyword :If :While ...
     sep      fine istruzione: ⋄ oppure fine riga
     error    errore lessicale, il tokenizer si ferma qui (value non c'è, c'è `error`)

   Un errore lessicale non interrompe subito l'esecuzione: le istruzioni che lo precedono
   vengono eseguite normalmente, e l'errore scatta quando si arriva a quel punto. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { APLError } = apl;

  const FUNCTION_GLYPHS = new Set(Array.from("+-×÷*⍟|⌈⌊!○?~∧∨⍲⍱<≤=≥>≠≡≢∊⍷⍸⍴⍳⌽⊖⍉↑↓⊂⊃⊆∪∩⍋⍒⊥⊤⌷⍪,⍕⍎⊢⊣⌹"));
  const OPERATOR_GLYPHS = new Set(Array.from("/\\⌿⍀¨⍨.∘⍣⍤⌸@⍥"));

  const SINGLE_CHAR_TOKENS = {
    "←": "assign",
    "(": "lparen",
    ")": "rparen",
    "[": "lbracket",
    "]": "rbracket",
    "{": "lbrace",
    "}": "rbrace",
    ";": "semi",
    "∇": "del",
    "→": "branch",
    "⋄": "sep",
    ":": "colon",
  };

  /* Parole chiave delle strutture di controllo: :If, :While, ... Un ':' seguito da altro è la guardia di una dfn. */
  const KEYWORDS = new Set(
    ("if elseif else endif andif orif while endwhile repeat endrepeat until for in endfor select case caselist " +
     "endselect return leave continue goto trap endtrap hold endhold with endwith namespace endnamespace class " +
     "endclass section endsection access field implements include interface endinterface property endproperty " +
     "disposable enddisposable using signal").split(" ")
  );

  /* Espressioni regolari "sticky": cercano solo a partire da lastIndex. */
  const NUMBER = /¯?(?:\d+\.?\d*|\.\d+)(?:[eE]¯?\d+)?/y;
  const NAME = /[A-Za-zÀ-ÖØ-öø-ÿ_∆⍙][A-Za-zÀ-ÖØ-öø-ÿ0-9_∆⍙]*/y;
  const SYSTEM_NAME = /⎕[A-Za-z]*|⍞/y;
  const ALPHA_OMEGA = /⍺⍺|⍵⍵|⍺|⍵/y;
  const KEYWORD = /:[A-Za-z]+/y;

  /* Tokenizza una riga aggiungendo i token a `tokens`. Restituisce un APLError o null. */
  function tokenizeLine(text, line, tokens) {
    let col = 0;

    const push = (type, value, start = col) => tokens.push({ type, value, pos: { line, col: start, text } });
    const error = (detail, at = col) => new APLError("SYNTAX ERROR", detail, { line, col: at, text });
    const match = (regex) => {
      regex.lastIndex = col;
      const found = regex.exec(text);
      return found ? found[0] : null;
    };

    while (col < text.length) {
      const ch = text[col];
      const tokensBefore = tokens.length;

      if (ch === " " || ch === "\t" || ch === "\u00A0") {
        col += 1;
      } else if (ch === "⍝") {
        break; // commento: il resto della riga si ignora
      } else if (ch === "'") {
        let value = "";
        let i = col + 1;
        for (;;) {
          if (i >= text.length) return error("Mismatched quotes");
          if (text[i] === "'") {
            if (text[i + 1] !== "'") break; // apice di chiusura
            i += 1; // '' dentro una stringa vale un apice
          }
          value += text[i];
          i += 1;
        }
        push("str", value);
        col = i + 1;
      } else if (/[0-9.¯]/.test(ch) && match(NUMBER)) {
        const literal = match(NUMBER);
        if (/[jJ]/.test(text[col + literal.length] || "")) {
          return new APLError("NOT IMPLEMENTED", "funzionalità non ancora disponibile: i numeri complessi", { line, col, text });
        }
        push("num", parseFloat(literal.replace(/¯/g, "-")));
        col += literal.length;
      } else if (ch === "¯") {
        return error("Invalid number");
      } else if (match(ALPHA_OMEGA)) {
        const name = match(ALPHA_OMEGA);
        push("name", name);
        col += name.length;
      } else if (match(SYSTEM_NAME)) {
        const name = match(SYSTEM_NAME);
        push("name", name.toUpperCase());
        col += name.length;
      } else if (match(NAME)) {
        const name = match(NAME);
        push("name", name);
        col += name.length;
      } else if (match(KEYWORD) && KEYWORDS.has(match(KEYWORD).slice(1).toLowerCase())) {
        const keyword = match(KEYWORD);
        push("keyword", keyword);
        col += keyword.length;
      } else if (FUNCTION_GLYPHS.has(ch)) {
        push("fn", ch);
        col += 1;
      } else if (OPERATOR_GLYPHS.has(ch)) {
        push("op", ch);
        col += 1;
      } else if (ch === "⍬") {
        push("zilde", ch);
        col += 1;
      } else if (SINGLE_CHAR_TOKENS[ch]) {
        push(SINGLE_CHAR_TOKENS[ch], ch);
        col += 1;
      } else {
        return error(`Unrecognised character: ${ch}`);
      }

      if (tokens.length > tokensBefore) tokens[tokens.length - 1].end = col; // dove finisce il token
    }
    return null;
  }

  /* Restituisce { tokens, lines }. `lines` serve a mostrare la riga in caso di errore. */
  function tokenize(source) {
    const lines = source.split(/\r?\n/);
    const tokens = [];

    for (let line = 0; line < lines.length; line++) {
      const error = tokenizeLine(lines[line], line, tokens);
      if (error) {
        tokens.push({ type: "error", error, pos: error.pos });
        break;
      }
      tokens.push({ type: "sep", value: "newline", pos: { line, col: lines[line].length, text: lines[line] } });
    }
    return { tokens, lines };
  }

  apl.tokenize = tokenize;
})((window.APLBook = window.APLBook || {}));
