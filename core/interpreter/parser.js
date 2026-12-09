/* Parser: trasforma i token di UNA istruzione in un albero sintattico.

   Grammatica (APL si legge da destra a sinistra, quindi ogni funzione ha come argomento
   destro "tutto il resto dell'espressione a destra"):

     espressione := funzione espressione              chiamata monadica     -x   +/x
                  | operando funzione espressione     chiamata diadica      a+b  a⌽x
                  | operando
                  | sequenza-di-funzioni              un valore funzione    +/÷≢   (treno)
     funzione    := termine operatore*                +/   -¨   +.×   ∘.×   f∘g   f∘2
     termine     := primitiva | nome-di-funzione | { dfn } | ∇ | ( sequenza-di-funzioni )
     operando    := elemento elemento ...             una "strand": 1 2 3 è un vettore
     elemento    := primario indice*
                  | nome indice ← espressione         assegnazione indicizzata
     primario    := numero | stringa | ⍬ | nome | ( espressione )
                  | nome ← espressione                assegnazione
     indice      := [ espressione? ; espressione? ... ]   un indice per asse, vuoto = tutto l'asse

   Un operatore si lega alla funzione alla sua sinistra: +/¨ è (+/)¨. I glifi / \ ⌿ ⍀ sono
   operatori dopo una funzione, e funzioni (replicate, expand) dopo un array: 1 0 1/x.

   Il parser deve sapere se un nome è una funzione o un array, perché `f 1 2 3` ha senso solo
   nel primo caso. Se lo fa chiedere a context.isFunction(nome) (il workspace), e ricorda da sé
   i nomi a cui assegna una funzione (sum←+/ rende `sum` una funzione per le istruzioni dopo).

   Nodi dell'albero (tutti con `pos`, la posizione nel sorgente, per i messaggi d'errore):
     { type: "const",   value: Arr }
     { type: "name",    name }
     { type: "assign",  name, expr }
     { type: "strand",  items: [nodo, ...] }
     { type: "index",   target, indices: [nodo | null, ...] }          x[i]  m[;j]
     { type: "assignIndex", name, indices, expr }                       x[i]←v
     { type: "monadic", fn: nodoFunzione, arg }
     { type: "dyadic",  fn: nodoFunzione, left, right }

   Nodi funzione (un'espressione può anche essere solo una di queste: è un valore funzione):
     { type: "fn",      glyph }                          una primitiva
     { type: "fnname",  name }                           una funzione chiamata per nome
     { type: "jot" }                                     ∘ davanti al punto (prodotto esterno)
     { type: "derived", op: "glifo", operands: [...] }   una funzione derivata da un operatore
     { type: "axis", fn, axis }                          una funzione con un asse: ⌽[1], +/[2]
     { type: "modAssign", name, indices, fn, expr }       x+←1, x[2]×←3
     { type: "assignNames", names, expr }                 (a b)←1 2
     { type: "assignSelect", target, selection, expr }    (2↑x)←9
     { type: "dfn",     tokens }                         { ... }, il cui corpo si analizza alla prima chiamata
     { type: "self" }                                    ∇, la dfn in cui ci si trova
     { type: "train",   tines: [...] }                   (f g h): treno; una tine può essere un array
   Per un operando array: { type: "array", node }.
   Per una funzione derivata `pos` è quella dell'operando (+ in +/ e +¨), tranne per il prodotto
   interno f.g, dove è quella del punto: è dove Dyalog punta il segno ∧ degli errori. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { APLError, Arr, scalar, fromString } = apl;

  /* Operatori che si applicano a una funzione alla loro sinistra. */
  const MONADIC_OPERATORS = new Set(["/", "\\", "⌿", "⍀", "¨", "⍨", "⌸"]);
  /* Operatori a due operandi (il punto è a parte). Gli operandi sono funzioni oppure array. */
  const DYADIC_OPERATORS = new Set(["∘", "⍣", "⍤", "@", "⍥"]);
  /* Quelli che possono avere un array come operando sinistro: 2∘×  0@2⊢x */
  const LEFT_ARRAY_OPERATORS = new Set(["∘", "@"]);
  /* Glifi che dopo un array sono funzioni (replicate, expand) invece che operatori. */
  const REPLICATE_GLYPHS = new Set(["/", "\\", "⌿", "⍀"]);
  const SUPPORTED_OPERATORS = new Set([...MONADIC_OPERATORS, ".", ...DYADIC_OPERATORS]);

  /* Token che il parser non sa ancora gestire, con la descrizione per il messaggio d'errore. */
  const NOT_YET_AVAILABLE = {
    branch: "il salto → fuori da una funzione ∇",
  };

  const FUNCTION_NODES = new Set(["fn", "fnname", "jot", "derived", "dfn", "self", "train", "axis"]);
  const isFunctionNode = (node) => FUNCTION_NODES.has(node.type);

  const isOpening = (token) => ["lparen", "lbracket", "lbrace"].includes(token.type);
  const isClosing = (token) => ["rparen", "rbracket", "rbrace"].includes(token.type);

  /* Divide la lista di token in istruzioni, separate da ⋄ o da fine riga.
     I separatori dentro le graffe non dividono: appartengono alla dfn. */
  function splitStatements(tokens) {
    const statements = [];
    let current = [];
    let depth = 0;

    for (const token of tokens) {
      if (token.type === "lbrace") depth += 1;
      if (token.type === "rbrace") depth -= 1;

      if (token.type === "sep" && depth <= 0) {
        statements.push(current);
        current = [];
      } else {
        current.push(token);
      }
    }
    statements.push(current);
    return statements.filter((statement) => statement.length > 0);
  }

  /* Il testo di una dfn com'è scritto, da { a } (anche su più righe): serve per mostrarla. */
  function sourceText(open, close, inner) {
    const lineOf = (token) => token.pos.text || "";
    if (open.pos.line === close.pos.line) return lineOf(open).slice(open.pos.col, close.end);

    const rows = [lineOf(open).slice(open.pos.col)];
    const seen = new Set([open.pos.line]);
    for (const token of inner) {
      if (token.pos.line > open.pos.line && token.pos.line < close.pos.line && !seen.has(token.pos.line)) {
        seen.add(token.pos.line);
        rows.push(lineOf(token));
      }
    }
    rows.push(lineOf(close).slice(0, close.end));
    return rows.join("\n");
  }

  class Parser {
    constructor(tokens, context = {}) {
      this.tokens = tokens;
      this.index = 0;
      this.context = context;
      this.functionNames = context.functionNames || new Set(); // nomi diventati funzioni qui dentro
      this.arrayNames = context.arrayNames || new Set(); // nomi tornati array
      this.operatorNames = context.operatorNames || new Map(); // nomi diventati operatori (nome → 1 o 2 operandi)
    }

    /* Quanti operandi ha l'operatore chiamato `name` (1 o 2), oppure 0 se non è un operatore. */
    operatorArity(name) {
      if (this.operatorNames.has(name)) return this.operatorNames.get(name);
      if (this.functionNames.has(name) || this.arrayNames.has(name)) return 0;
      return this.context.isOperator ? this.context.isOperator(name) : 0;
    }

    peek() {
      return this.tokens[this.index];
    }

    next() {
      return this.tokens[this.index++];
    }

    atEnd() {
      return this.index >= this.tokens.length;
    }

    /* L'ultimo token consumato: serve a indicare dove manca l'argomento destro. */
    lastToken() {
      return this.tokens[this.index - 1];
    }

    syntaxError(token, detail = "") {
      const where = token || this.tokens[this.tokens.length - 1];
      return new APLError("SYNTAX ERROR", detail, where.pos);
    }

    /* ---------- Classificare i token ---------- */

    isFunctionName(name) {
      if (this.functionNames.has(name)) return true;
      if (this.arrayNames.has(name)) return false;
      return Boolean(this.context.isFunction) && this.context.isFunction(name);
    }

    /* Un nome seguito da ← è sempre il bersaglio di un'assegnazione, anche se oggi è una funzione. */
    isAssignTargetAt(i) {
      const next = this.tokens[i + 1];
      return Boolean(next) && next.type === "assign";
    }

    isJotDotAt(i) {
      const token = this.tokens[i];
      const next = this.tokens[i + 1];
      return token.type === "op" && token.value === "∘" && Boolean(next) && next.type === "op" && next.value === ".";
    }

    /* Un operatore a due operandi (∘ ⍣ ⍤ @ ⍥), esclusi il ∘ che precede un punto. */
    isDyadicOperatorAt(i) {
      const token = this.tokens[i];
      return Boolean(token) && token.type === "op" && DYADIC_OPERATORS.has(token.value) && !this.isJotDotAt(i);
    }

    /* ... e che ammette un array alla sua sinistra: 2∘×, 0@2⊢x. */
    isLeftBindAt(i) {
      return this.isDyadicOperatorAt(i) && LEFT_ARRAY_OPERATORS.has(this.tokens[i].value);
    }

    isArrayTokenAt(i) {
      const token = this.tokens[i];
      if (!token) return false;
      if (["num", "str", "zilde"].includes(token.type)) return true;
      return token.type === "name" && (this.isAssignTargetAt(i) || !this.isFunctionName(token.value));
    }

    /* Indice del token che chiude quello che si apre in `open` (-1 se manca). */
    closeIndex(open) {
      let depth = 0;
      for (let i = open; i < this.tokens.length; i++) {
        if (isOpening(this.tokens[i])) depth += 1;
        else if (isClosing(this.tokens[i])) {
          depth -= 1;
          if (depth === 0) return i;
        }
      }
      return -1;
    }

    /* Dove finisce l'espressione che comincia in this.index: alla prima parentesi o virgola
       che la chiude, o a fine istruzione. */
    endOfExpression() {
      let depth = 0;
      for (let i = this.index; i < this.tokens.length; i++) {
        const token = this.tokens[i];
        if (isOpening(token)) depth += 1;
        else if (isClosing(token)) {
          if (depth === 0) return i;
          depth -= 1;
        } else if (depth === 0 && ["semi", "colon", "sep"].includes(token.type)) return i;
      }
      return this.tokens.length;
    }

    /* ---------- Sequenze di funzioni (treni) ---------- */

    /* I token da start a end (esclusi) sono tutti termini di funzione, operatori compresi? */
    isFunctionSequence(start, end) {
      let i = start;
      while (i < end) {
        const token = this.tokens[i];

        if (token.type === "fn" || token.type === "del") {
          i += 1;
        } else if (token.type === "op") {
          const dyadic = this.isDyadicOperatorAt(i);
          i += 1;
          if (dyadic) while (i < end && this.isArrayTokenAt(i)) i += 1; // f∘2, f⍣3, f@2 3 : l'array è parte della funzione
        } else if (token.type === "name" && !this.isAssignTargetAt(i) && this.isFunctionName(token.value)) {
          i += 1;
        } else if (token.type === "name" && !this.isAssignTargetAt(i) && this.operatorArity(token.value)) {
          const dyadic = this.operatorArity(token.value) === 2;
          i += 1;
          if (dyadic) while (i < end && this.isArrayTokenAt(i)) i += 1; // f op 2
        } else if (token.type === "lbrace" || token.type === "lparen") {
          const close = this.closeIndex(i);
          if (close < 0 || close >= end) return false;
          if (token.type === "lparen" && !this.isFunctionGroup(i, close)) return false;
          const user = token.type === "lbrace" ? this.userOperatorAt(i) : null;
          i = close + 1;
          if (user && user.arity === 2) while (i < end && this.isArrayTokenAt(i)) i += 1; // f {⍺⍺ ⍵⍵ ⍵} 2
        } else if (token.type === "lbracket" && i > start) {
          // un asse dopo una funzione: +/[1]
          const close = this.closeIndex(i);
          if (close < 0 || close >= end) return false;
          i = close + 1;
        } else {
          return false;
        }
      }
      return end > start;
    }

    /* Quanti termini (non operatori) ci sono tra start ed end. */
    countTerms(start, end) {
      let count = 0;
      for (let i = start; i < end; i++) {
        const token = this.tokens[i];
        if (token.type === "lbrace" || token.type === "lparen") {
          count += 1;
          i = this.closeIndex(i);
        } else if (token.type === "fn" || token.type === "del" || token.type === "name") {
          count += 1;
        }
      }
      return count;
    }

    /* La parentesi tra open e close contiene una funzione (e non un array)?
       Può cominciare con un array: (A f g) è un treno con un array a sinistra, (A∘g) una
       funzione con un argomento legato. */
    isFunctionGroup(open, close) {
      let i = open + 1;
      while (i < close && this.isArrayTokenAt(i)) i += 1;
      const hasArray = i > open + 1;

      if (!hasArray) return this.isFunctionSequence(open + 1, close);
      if (i < close && this.isLeftBindAt(i)) {
        let j = i + 1;
        while (j < close && this.isArrayTokenAt(j)) j += 1; // l'operando destro può essere un array: (0@2)
        return j === close ? j > i + 1 : this.isFunctionSequence(j, close);
      }
      return this.countTerms(i, close) >= 2 && this.isFunctionSequence(i, close);
    }

    startsFunctionAt(i) {
      const token = this.tokens[i];
      if (!token) return false;

      switch (token.type) {
        case "fn":
        case "lbrace":
        case "del":
          return true;
        case "op":
          return this.isJotDotAt(i);
        case "name":
          return !this.isAssignTargetAt(i) && this.isFunctionName(token.value);
        case "lparen": {
          const close = this.closeIndex(i);
          return close >= 0 && this.isFunctionGroup(i, close);
        }
        default:
          return false;
      }
    }

    startsFunction() {
      return this.startsFunctionAt(this.index);
    }

    /* ---------- Funzioni ---------- */

    parseDfn() {
      const openIndex = this.index;
      const open = this.next();
      const close = this.closeIndex(openIndex);
      if (close < 0) throw this.syntaxError(open, "Unpaired brace");

      const inner = this.tokens.slice(this.index, close);
      this.index = close + 1;

      // una dfn che usa ⍺⍺ o ⍵⍵ è un operatore: con ⍵⍵ ha due operandi, altrimenti uno
      const uses = (symbol) => inner.some((t) => t.type === "name" && t.value === symbol);
      const operator = uses("⍺⍺") || uses("⍵⍵");
      return { type: "dfn", tokens: inner, pos: open.pos, operator, arity: uses("⍵⍵") ? 2 : 1, text: sourceText(open, this.tokens[close], inner) };
    }

    /* Un solo termine, senza operatori. */
    parseFunctionTerm() {
      const token = this.peek();

      switch (token.type) {
        case "fn":
          this.next();
          return { type: "fn", glyph: token.value, pos: token.pos };
        case "op": // ∘ davanti al punto
          this.next();
          return { type: "jot", pos: token.pos };
        case "name":
          this.next();
          return { type: "fnname", name: token.value, pos: token.pos };
        case "del":
          this.next();
          return { type: "self", pos: token.pos };
        case "lbrace":
          return this.parseDfn();
        case "lparen":
          return this.parseFunctionGroup();
      }
      throw this.syntaxError(token);
    }

    /* Un termine con gli operatori che lo seguono: +/  +.×  ∘.×  -¨  +/¨  f∘g  f∘2 ... */
    parseFunction() {
      return this.applyOperators(this.parseFunctionTerm());
    }

    /* Applica a `fn` gli operatori che seguono, uno dopo l'altro (+ poi / poi ¨ ...). */
    applyOperators(fn) {
      for (;;) {
        const token = this.peek();
        if (token && token.type === "lbracket") {
          fn = this.parseAxis(fn); // ⌽[1]  +/[2]  ,[1.5]
          continue;
        }
        const user = token && this.userOperatorAt(this.index);
        if (user) {
          // un operatore definito dall'utente: {⍺⍺ ...} scritto per esteso, oppure il nome a cui è stato assegnato
          const spec = token.type === "lbrace" ? { dfn: this.parseDfn() } : { name: this.next().value };
          if (user.arity === 1) {
            fn = { type: "derived", op: null, userOp: spec, operands: [fn], pos: fn.pos };
          } else {
            const operand = this.startsFunction() ? this.parseFunctionTerm() : this.parseArrayOperand(token);
            fn = { type: "derived", op: null, userOp: spec, operands: [fn, operand], pos: fn.pos };
          }
          continue;
        }
        if (!token || token.type !== "op") break;

        if (MONADIC_OPERATORS.has(token.value)) {
          this.next();
          fn = { type: "derived", op: token.value, operands: [fn], pos: fn.pos }; // come Dyalog: la funzione, non l'operatore
        } else if (token.value === ".") {
          this.next();
          if (!this.startsFunction()) throw this.syntaxError(token);
          const right = this.parseFunctionTerm();
          fn = { type: "derived", op: ".", operands: [fn, right], pos: token.pos };
        } else if (DYADIC_OPERATORS.has(token.value)) {
          this.next();
          const operand = this.startsFunction() ? this.parseFunctionTerm() : this.parseArrayOperand(token);
          fn = { type: "derived", op: token.value, operands: [fn, operand], pos: fn.pos };
        } else {
          break;
        }
      }
      return fn;
    }

    /* L'operando destro di ∘ quando è un array: f∘2 (si lega l'argomento destro). */
    parseArrayOperand(operator) {
      if (!this.startsItemAt(this.index)) throw this.syntaxError(operator);
      return { type: "array", node: this.parseOperand() };
    }

    /* A∘g, A@i: l'array a sinistra è già stato letto, e l'operatore consumato. */
    parseBoundLeft(array, operator) {
      const operand = this.startsFunction() ? this.parseFunctionTerm() : this.parseArrayOperand(operator);
      const bound = { type: "derived", op: operator.value, operands: [{ type: "array", node: array }, operand], pos: array.pos };
      return this.applyOperators(bound); // 2∘+⍣3 : altri operatori possono seguire
    }

    /* ( ... ) quando contiene funzioni: un treno, o una sola funzione tra parentesi. */
    parseFunctionGroup() {
      const open = this.next();
      const tines = [];

      if (this.isArrayTokenAt(this.index)) {
        const array = this.parseOperand();
        if (this.isLeftBindAt(this.index)) tines.push(this.parseBoundLeft(array, this.next()));
        else tines.push({ type: "array", node: array, pos: array.pos });
      }
      while (this.peek() && this.peek().type !== "rparen") tines.push(this.parseFunction());

      const close = this.next();
      if (!close || close.type !== "rparen") throw this.syntaxError(open, "Unpaired parenthesis");
      if (tines.length === 1 && tines[0].type !== "array") return tines[0];
      return { type: "train", tines, pos: open.pos };
    }

    /* Una sequenza di funzioni senza argomento: un valore funzione (avg←+/÷≢). */
    parseFunctionValue() {
      const end = this.endOfExpression();
      const tines = [];
      while (this.index < end) tines.push(this.parseFunction());
      return tines.length === 1 ? tines[0] : { type: "train", tines, pos: tines[0].pos };
    }

    /* ---------- Espressioni ---------- */

    /* Dopo una funzione o una ←, a destra deve esserci qualcosa. */
    parseRequiredExpression(after) {
      if (this.atEnd() || this.peek().type === "rparen") {
        throw this.syntaxError(after, ["fn", "op", "assign"].includes(after.type) ? "Missing right argument" : "");
      }
      return this.parseExpression();
    }

    parseExpression() {
      if (this.startsFunction()) {
        if (this.isFunctionSequence(this.index, this.endOfExpression())) return this.parseFunctionValue();

        const fn = this.parseFunction();
        const arg = this.parseRequiredExpression(this.lastToken());
        return { type: "monadic", fn, arg, pos: fn.pos };
      }

      const left = this.parseOperand();
      const token = this.peek();

      if (this.isLeftBindAt(this.index)) {
        // A∘g, A@i: una funzione con un array come operando sinistro (2∘×, 0@2⊢x)
        this.next();
        const fn = this.parseBoundLeft(left, token);
        if (this.index >= this.endOfExpression()) return fn;
        const arg = this.parseRequiredExpression(this.lastToken());
        return { type: "monadic", fn, arg, pos: fn.pos };
      }
      if (this.startsFunction()) {
        // Un array seguito solo da funzioni è un treno con un array a sinistra: 0⌈⊢
        const end = this.endOfExpression();
        if (this.countTerms(this.index, end) >= 2 && this.isFunctionSequence(this.index, end)) {
          const tines = [{ type: "array", node: left, pos: left.pos }];
          while (this.index < end) tines.push(this.parseFunction());
          return { type: "train", tines, pos: left.pos };
        }

        const fn = this.parseFunction();
        const right = this.parseRequiredExpression(this.lastToken());
        return { type: "dyadic", fn, left, right, pos: fn.pos };
      }
      if (token && token.type === "op" && REPLICATE_GLYPHS.has(token.value)) {
        this.next();
        let fn = { type: "fn", glyph: token.value, pos: token.pos };
        if (this.peek() && this.peek().type === "lbracket") fn = this.parseAxis(fn); // 1 0/[1]m
        const right = this.parseRequiredExpression(token);
        return { type: "dyadic", fn, left, right, pos: token.pos };
      }
      return left;
    }

    /* Una o più "cose" una accanto all'altra: se sono più di una formano un vettore. */
    parseOperand() {
      const items = [];
      while (this.startsItemAt(this.index)) {
        const item = this.parseItem();
        items.push(this.parseIndexing(item, items));
        if (["assignIndex", "modAssign"].includes(items[items.length - 1].type)) break; // l'assegnazione prende tutto il resto
      }

      if (items.length === 0) throw this.syntaxError(this.peek());

      // a b c←1 2 3: se prima dell'ultimo nome assegnato ci sono solo nomi, è un'assegnazione a più nomi
      const last = items[items.length - 1];
      if (items.length > 1 && last.type === "assign" && items.slice(0, -1).every((item) => item.type === "name")) {
        const names = [...items.slice(0, -1).map((item) => item.name), last.name];
        names.forEach((name) => this.rememberClass(name, { type: "const" }));
        return { type: "assignNames", names, expr: last.expr, pos: last.pos };
      }
      if (items.length === 1) return items[0];
      return { type: "strand", items, pos: items[0].pos };
    }

    /* (...)←valore: l'assegnazione a più nomi, (a b)←1 2, oppure quella selettiva, (2↑x)←9, dove
       l'array assegnato è l'ultimo nome della selezione (quello degli argomenti a destra). */
    parseGroupAssign(openIndex, closeIndex, inner) {
      const arrow = this.next();
      const expr = this.parseRequiredExpression(arrow);
      const inside = this.tokens.slice(openIndex + 1, closeIndex);

      if (inside.length >= 2 && inside.every((t) => t.type === "name")) {
        inside.forEach((t) => this.rememberClass(t.value, { type: "const" }));
        return { type: "assignNames", names: inside.map((t) => t.value), expr, pos: arrow.pos };
      }

      const names = inside.filter((t, i) => t.type === "name" && !this.isFunctionName(t.value) && inside[i + 1]?.type !== "assign");
      if (names.length === 0) throw this.syntaxError(arrow, "Unsupported assignment");
      return { type: "assignSelect", target: names[names.length - 1].value, selection: inner, expr, pos: arrow.pos };
    }

    /* Il token i comincia un operatore definito dall'utente? Dà { arity } oppure null. */
    userOperatorAt(i) {
      const token = this.tokens[i];
      if (token.type === "lbrace") {
        const close = this.closeIndex(i);
        if (close < 0) return null;
        const inner = this.tokens.slice(i + 1, close);
        const uses = (symbol) => inner.some((t) => t.type === "name" && t.value === symbol);
        if (!uses("⍺⍺") && !uses("⍵⍵")) return null;
        return { arity: uses("⍵⍵") ? 2 : 1 };
      }
      if (token.type === "name" && !this.isAssignTargetAt(i)) {
        const arity = this.operatorArity(token.value);
        return arity ? { arity } : null;
      }
      return null;
    }

    /* L'asse dopo una funzione: f[k]. Un'espressione sola, senza ';'. */
    parseAxis(fn) {
      const open = this.next();
      const axis = this.parseExpression();
      const close = this.next();
      if (!close || close.type !== "rbracket") throw this.syntaxError(close || open);
      return { type: "axis", fn, axis, pos: fn.pos };
    }

    /* Le parentesi quadre dopo un elemento: x[i], m[i;j], m[;j], x[]. Se l'elemento è un nome
       seguito da ←, è un'assegnazione indicizzata: x[i]←v.
       Un vettore numerico scritto per esteso si indicizza per intero: 1 2 3[2] vale 2. */
    parseIndexing(item, previous) {
      let target = item;

      if (this.peek() && this.peek().type === "lbracket" && item.literal === "num") {
        const run = [item];
        while (previous.length > 0 && previous[previous.length - 1].literal === "num") run.unshift(previous.pop());
        if (run.length > 1) target = { type: "strand", items: run, pos: run[0].pos };
      }

      while (this.peek() && this.peek().type === "lbracket") {
        const open = this.next();
        const indices = this.parseIndices(open);

        if (target.type === "name" && this.peek() && this.peek().type === "assign") {
          const arrow = this.next();
          const expr = this.parseRequiredExpression(arrow);
          this.rememberClass(target.name, expr);
          return { type: "assignIndex", name: target.name, indices, expr, namePos: target.pos, pos: arrow.pos };
        }
        target = { type: "index", target, indices, pos: target.pos };
      }

      // x+←1  x[2]+←10  m[1;]×←10: assegnazione modificata (una funzione seguita da ←)
      const named = target.type === "name" || (target.type === "index" && target.target.type === "name");
      if (named && this.startsFunction()) {
        const saved = this.index;
        let fn = null;
        try {
          fn = this.parseFunction();
        } catch (error) {
          fn = null;
        }
        if (fn && this.peek() && this.peek().type === "assign") {
          const arrow = this.next();
          const expr = this.parseRequiredExpression(arrow);
          const base = target.type === "name" ? target : target.target;
          return { type: "modAssign", name: base.name, indices: target.type === "index" ? target.indices : null, fn, expr, namePos: base.pos, pos: arrow.pos };
        }
        this.index = saved;
      }
      return target;
    }

    /* Il contenuto di [ ... ]: espressioni separate da ;, ognuna eventualmente vuota. */
    parseIndices(open) {
      const indices = [];
      for (;;) {
        const next = this.peek();
        if (!next) throw this.syntaxError(open);

        indices.push(next.type === "semi" || next.type === "rbracket" ? null : this.parseExpression());

        const separator = this.next();
        if (!separator) throw this.syntaxError(open);
        if (separator.type === "rbracket") return indices;
        if (separator.type !== "semi") throw this.syntaxError(separator);
      }
    }

    startsItemAt(i) {
      const token = this.tokens[i];
      if (!token) return false;
      if (["num", "str", "zilde"].includes(token.type)) return true;
      if (token.type === "name") return this.isAssignTargetAt(i) || !this.isFunctionName(token.value);
      return token.type === "lparen" && !this.startsFunctionAt(i);
    }

    /* Dopo name←espressione il nome è una funzione o un array, secondo ciò che gli è stato dato. */
    rememberClass(name, expr) {
      this.operatorNames.delete(name);
      if (expr.type === "dfn" && expr.operator) {
        this.operatorNames.set(name, expr.arity);
        this.functionNames.delete(name);
        this.arrayNames.delete(name);
      } else if (isFunctionNode(expr)) {
        this.functionNames.add(name);
        this.arrayNames.delete(name);
      } else {
        this.arrayNames.add(name);
        this.functionNames.delete(name);
      }
    }

    parseItem() {
      const token = this.next();

      switch (token.type) {
        case "num":
          return { type: "const", value: scalar(token.value), literal: "num", pos: token.pos };

        case "str": {
          const chars = Array.from(token.value);
          const value = chars.length === 1 ? scalar(chars[0]) : fromString(token.value);
          return { type: "const", value, pos: token.pos };
        }

        case "zilde":
          return { type: "const", value: new Arr([0], [], 0), pos: token.pos };

        case "name": {
          if (this.peek() && this.peek().type === "assign") {
            const arrow = this.next();
            const expr = this.parseRequiredExpression(arrow);
            this.rememberClass(token.value, expr);
            return { type: "assign", name: token.value, expr, pos: arrow.pos }; // gli errori puntano alla ← (verificato)
          }
          return { type: "name", name: token.value, pos: token.pos };
        }

        case "lparen": {
          const openIndex = this.index - 1;
          const inner = this.parseRequiredExpression(token);
          const close = this.next();
          if (!close || close.type !== "rparen") throw this.syntaxError(token, "Unpaired parenthesis");
          if (this.peek() && this.peek().type === "assign") return this.parseGroupAssign(openIndex, this.index - 1, inner);
          return inner;
        }
      }
    }
  }

  /* ---------- Punti d'ingresso ---------- */

  /* Controlli sui token di un'istruzione intera, prima di analizzarla. */
  function checkTokens(tokens, context = {}) {
    let depth = 0; // profondità delle graffe

    tokens.forEach((token, i) => {
      if (token.type === "error") throw token.error;
      if (token.type === "lbrace") depth += 1;
      if (token.type === "rbrace") depth -= 1;

      // le parole chiave :If, :While, ... fuori da una funzione ∇ sono un errore di sintassi (verificato)
      if (token.type === "keyword") throw new APLError("SYNTAX ERROR", "", token.pos);
      if (NOT_YET_AVAILABLE[token.type]) {
        throw new APLError("NOT IMPLEMENTED", `funzionalità non ancora disponibile: ${NOT_YET_AVAILABLE[token.type]}`, token.pos);
      }
      if (token.type === "del" && depth === 0 && !context.insideFunction) {
        throw new APLError("NOT IMPLEMENTED", "funzionalità non ancora disponibile: le funzioni tradizionali ∇", token.pos);
      }
      if (token.type === "colon" && depth === 0) throw new APLError("SYNTAX ERROR", "", token.pos);

      // un operatore che non conosciamo si rifiuta
      if (token.type === "op" && !SUPPORTED_OPERATORS.has(token.value)) {
        throw new APLError("NOT IMPLEMENTED", `funzionalità non ancora disponibile: l'operatore ${token.value}`, token.pos);
      }
    });
  }

  /* Analizza una lista di token (senza controlli) e controlla che sia stata usata tutta. */
  function parseTokens(tokens, context) {
    const parser = new Parser(tokens, context);
    const node = parser.parseExpression();
    if (!parser.atEnd()) {
      const left = parser.peek();
      const detail = { rparen: "Unpaired parenthesis", rbracket: "Unpaired bracket", rbrace: "Unpaired brace", assign: "Unsupported assignment" }[left.type] || "";
      throw parser.syntaxError(left, detail);
    }
    return node;
  }

  /* Analizza i token di una sola istruzione e restituisce il nodo radice.
     context.isFunction(nome) dice se un nome è una funzione. */
  function parseStatement(tokens, context = {}) {
    checkTokens(tokens, context);
    return parseTokens(tokens, context);
  }

  /* Il corpo di una dfn: una lista di { guard, expr }. `guard` è la condizione di una guardia
     (cond : espressione), oppure null. Le istruzioni si separano con ⋄ o a capo. */
  function parseDfnBody(tokens, context = {}) {
    const shared = {
      isFunction: context.isFunction,
      isOperator: context.isOperator,
      functionNames: new Set(),
      arrayNames: new Set(),
      operatorNames: new Map(),
    };

    return splitStatements(tokens).map((statement) => {
      const colons = [];
      let depth = 0;
      statement.forEach((token, i) => {
        if (isOpening(token)) depth += 1;
        else if (isClosing(token)) depth -= 1;
        else if (depth === 0 && token.type === "colon") colons.push(i);
      });

      if (colons.length === 0) return { guard: null, expr: parseTokens(statement, shared) };
      if (colons.length > 1) throw new APLError("SYNTAX ERROR", "", statement[colons[1]].pos);

      const colon = colons[0];
      if (colon === 0 || colon === statement.length - 1) throw new APLError("SYNTAX ERROR", "", statement[colon].pos);
      return {
        guard: parseTokens(statement.slice(0, colon), shared),
        expr: parseTokens(statement.slice(colon + 1), shared),
        pos: statement[colon].pos,
      };
    });
  }

  apl.splitStatements = splitStatements;
  apl.parseStatement = parseStatement;
  apl.parseDfnBody = parseDfnBody;
  apl.isFunctionNode = isFunctionNode;
})((window.APLBook = window.APLBook || {}));
