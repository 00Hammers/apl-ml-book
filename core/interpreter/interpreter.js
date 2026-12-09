/* Interprete APL: valuta l'albero sintattico e mantiene il workspace.

   Espone al libro l'oggetto `APLBook.interpreter` (vedi il contratto nel README):
     run(source)  ->  { output, error }
     reset()      ->  workspace pulito

   Tutto il resto (tokenizer, parser, primitive, formattazione) sta negli altri file
   di questa cartella; qui c'è solo il "direttore d'orchestra". */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { APLError, Arr, scalar, vector, toElement, fail } = apl;

  /* Un ambito: le variabili di una dfn (o del workspace). `parent` è l'ambito in cui la dfn è
     stata scritta, `self` la dfn stessa (serve a ∇). */
  class Scope {
    constructor(parent, self = null) {
      this.vars = new Map();
      this.parent = parent;
      this.self = self;
      this.locals = null; // per una funzione tradizionale: i nomi dichiarati locali nell'intestazione
    }
  }

  /* ---------- Variabili di sistema ---------- */

  function asNumber(value) {
    if (value.count !== 1 || typeof value.data[0] !== "number") fail("DOMAIN ERROR");
    return value.data[0];
  }

  function integerBetween(value, min, max) {
    const n = asNumber(value);
    return Number.isInteger(n) && n >= min && n <= max ? n : fail("DOMAIN ERROR");
  }

  /* Ogni variabile di sistema ha un modo per leggerla e uno per assegnarla. */
  /* Come si mostra una funzione scritta da sola. Verificato con Dyalog: una dfn (o una funzione derivata)
     si mostra com'è scritta, {⍵} e +/ ; una funzione con un nome si mostra come " ∇nome ". */
  function functionText(node) {
    const arrayText = (n) =>
      n.type === "const"
        ? apl.formatLines(n.value, { pp: 10, pw: 32767 }).join(" ")
        : n.type === "name"
        ? n.name
        : n.type === "strand"
        ? n.items.map(arrayText).join(" ")
        : "…";
    const operandText = (n) => (n.type === "array" ? arrayText(n.node) : functionText(n));

    switch (node.type) {
      case "fn":
        return node.glyph;
      case "jot":
        return "∘";
      case "self":
        return "∇";
      case "fnname":
        return ` ∇${node.name} `;
      case "dfn":
        return node.text;
      case "axis":
        return `${functionText(node.fn)}[${arrayText(node.axis)}]`;
      case "train":
        return `(${node.tines.map(operandText).join("")})`;
      case "derived": {
        const operands = node.operands.map(operandText);
        const operator = node.userOp ? (node.userOp.dfn ? node.userOp.dfn.text : node.userOp.name) : node.op;
        return operands.length === 1 ? operands[0] + operator : operands[0] + operator + operands[1];
      }
      default:
        return "…";
    }
  }
  apl.functionText = functionText;

  /* Le istruzioni che assegnano: il loro valore non si stampa. */
  const ASSIGNMENTS = new Set(["assign", "assignIndex", "modAssign", "assignNames", "assignSelect"]);
  const isAssignment = (node) => ASSIGNMENTS.has(node.type);

  const SYSTEM_VARIABLES = {
    "⎕IO": { get: (s) => s.io, set: (s, v) => (s.io = integerBetween(v, 0, 1)) }, // origine degli indici
    "⎕PP": { get: (s) => s.pp, set: (s, v) => (s.pp = integerBetween(v, 1, 34)) }, // cifre stampate
    "⎕PW": { get: (s) => s.pw, set: (s, v) => (s.pw = integerBetween(v, 42, 32767)) }, // larghezza di riga
    "⎕RL": {
      get: (s) => s.rl, // seme del generatore casuale
      set: (s, v) => {
        const seed = integerBetween(v, 0, 2147483647);
        s.rl = seed === 0 || seed === 2147483647 ? 1 : seed; // lo stato interno non può essere 0 né 2³¹-1
      },
    },
    // variabili di sola lettura: un array, non uno scalare
    "⎕A": { get: () => apl.fromString("ABCDEFGHIJKLMNOPQRSTUVWXYZ") },
    "⎕D": { get: () => apl.fromString("0123456789") },
    "⎕TS": {
      get: () => {
        const now = new Date(); // anno mese giorno ore minuti secondi millisecondi
        return vector([now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds()]);
      },
    },
    "⎕CT": {
      get: (s) => s.ct, // tolleranza nei confronti
      set: (s, v) => {
        const n = asNumber(v);
        s.ct = n >= 0 && n <= 1 ? n : fail("DOMAIN ERROR");
      },
    },
  };

  /* Forme di primitive che esistono in APL ma non sono ancora implementate.
     Servono a rispondere "non ancora disponibile" invece di un fuorviante SYNTAX ERROR.
     Ogni stadio che le realizza toglie la riga corrispondente. */
  const PENDING_FORMS = new Set([]);

  /* ---------- Messaggi d'errore ---------- */

  const VALUE_TOKENS = new Set(["num", "str", "name", "zilde", "keyword"]);

  /* Dyalog non mostra la riga com'è stata scritta ma rinormalizzata: gli spazi restano solo
     tra due valori vicini (1 2 3, a b) e attorno a ⋄. Così 5 +/1 2 3 diventa 5+/1 2 3.
     Restituisce { text, colOf } dove colOf mappa la colonna di un token nel testo originale
     alla sua colonna nel testo normalizzato; null se la riga ha un errore lessicale. */
  function normalizeLine(raw) {
    const row = apl.tokenize(raw).tokens.filter((t) => !(t.type === "sep" && t.value === "newline"));
    if (row.some((t) => t.type === "error")) return null;

    const colOf = new Map();
    let text = "";
    let previous = null;

    for (const token of row) {
      const spaced = previous && (token.type === "sep" || previous.type === "sep" ||
        (VALUE_TOKENS.has(previous.type) && VALUE_TOKENS.has(token.type)));
      if (spaced) text += " ";
      colOf.set(token.pos.col, text.length);
      text += raw.slice(token.pos.col, token.end);
      previous = token;
    }

    // Un eventuale commento in coda resta com'è
    const rest = previous ? raw.slice(previous.end).trim() : "";
    if (rest.startsWith("⍝")) text += " " + rest;
    return { text, colOf };
  }

  /* Come in Dyalog: tipo dell'errore, la riga incriminata (normalizzata) e il segno ∧ sotto il punto.
     Ogni posizione porta con sé il testo della sua riga: così l'errore si mostra bene anche se la riga
     appartiene a una funzione definita in un'esecuzione precedente. */
  function describeError(error, lines) {
    if (!(error instanceof APLError)) {
      if (typeof console !== "undefined") console.error(error);
      return `ERRORE INTERNO (bug dell'interprete): ${error.message}`;
    }
    if (!error.pos) return error.message;

    const raw = error.pos.text !== undefined ? error.pos.text : lines[error.pos.line] || "";
    const normalized = normalizeLine(raw);
    const text = normalized ? normalized.text : raw;
    const col = normalized && normalized.colOf.has(error.pos.col) ? normalized.colOf.get(error.pos.col) : error.pos.col;
    return `${error.message}\n      ${text}\n      ${" ".repeat(col)}∧`;
  }

  /* ---------- L'interprete ---------- */

  class Interpreter {
    constructor() {
      this.reset();
    }

    reset() {
      this.global = new Scope(null); // variabili e funzioni definite dall'utente
      for (const [name, fn] of Object.entries(apl.systemFunctions || {})) this.global.vars.set(name, fn); // ⎕UCS
      this.scope = this.global; // l'ambito in cui si sta eseguendo (cambia dentro una dfn)
      this.shy = false; // l'ultima funzione chiamata ha restituito un risultato "shy" (non si stampa)
      this.pendingShy = false;
      this.io = 1;
      this.pp = 10;
      this.pw = 80;
      this.ct = 1e-14;
      this.rl = 1 + Math.floor(Math.random() * 2147483646); // seme casuale; ⎕RL←n lo fissa
      this.out = [];
    }

    /* Un numero casuale tra 0 e 1 (estremi esclusi). È un generatore lineare congruenziale
       (Park-Miller): ⎕RL è il suo stato, e cambia a ogni numero estratto. */
    nextRandom() {
      this.rl = (this.rl * 16807) % 2147483647;
      return this.rl / 2147483647;
    }

    /* Esegue il sorgente istruzione per istruzione e restituisce { output, error }.
       Se un'istruzione fallisce, quelle prima hanno già prodotto il loro output. */
    run(source) {
      this.out = [];
      this.scope = this.global;
      const { tokens, lines } = apl.tokenize(source);
      let error = null;

      try {
        for (const segment of apl.splitSegments(tokens)) {
          if (segment.type === "definition") {
            this.defineTradfn(segment.lines); // ∇ ... ∇
            continue;
          }
          for (const statement of apl.splitStatements(segment.tokens)) {
            this.runStatement(apl.parseStatement(statement, this.parseContext()), statement);
          }
        }
      } catch (e) {
        this.scope = this.global;
        // Una ricorsione troppo profonda esaurisce lo stack di JavaScript: in Dyalog è un WS FULL
        error = describeError(e instanceof RangeError ? new APLError("WS FULL") : e, lines);
      }
      return { output: this.out.join(""), error };
    }

    /* Esegue un'istruzione già analizzata e ne stampa il risultato, se c'è e non è "shy".
       Si usa per il codice scritto nella sessione e per le righe di una funzione tradizionale. */
    runStatement(node, tokens) {
      this.shy = false;
      const value = this.evaluate(node);

      if (value === null || isAssignment(node)) return; // niente da mostrare
      if (!(value instanceof Arr)) {
        // una funzione scritta da sola si mostra (un operatore invece no: gli mancano gli operandi)
        const arrayTrain = node.type === "train" && node.tines[0].type === "array"; // 1+x con x funzione: serve ( )
        if (value.operator || arrayTrain) throw new APLError("SYNTAX ERROR", "Missing right argument", tokens[tokens.length - 1].pos);
        this.out.push(apl.functionText(node));
        return;
      }
      const shyResult = this.shy && ["monadic", "dyadic", "name"].includes(node.type);
      if (!shyResult) this.out.push(this.display(value));
    }

    newScope(parent, self = null) {
      return new Scope(parent, self);
    }

    /* ⍎: esegue un testo come codice APL nell'ambito corrente e restituisce il valore dell'ultima
       istruzione. Un errore nel testo viene attribuito alla funzione ⍎ che lo ha eseguito. */
    execute(text) {
      const { tokens } = apl.tokenize(text);
      let value = vector([]);
      let ended = true; // ⍎ di un testo vuoto o che finisce con un'assegnazione non ha un risultato da mostrare

      try {
        for (const statement of apl.splitStatements(tokens)) {
          const node = apl.parseStatement(statement, this.parseContext());
          value = this.evaluate(node);
          ended = isAssignment(node);
        }
      } catch (error) {
        if (error instanceof APLError) error.pos = null; // la posizione era nel testo, non nel sorgente
        throw error;
      }
      this.pendingShy = ended; // letto da apply: il risultato di ⍎ non si stampa in questi casi
      return this.arrayValue(value);
    }

    /* Cosa il parser deve sapere del workspace: quali nomi sono funzioni. */
    parseContext() {
      return {
        isFunction: (name) => this.isFunctionNameIn(this.scope, name),
        isOperator: (name) => this.operatorArityIn(this.scope, name),
      };
    }

    /* Il testo che Dyalog stamperebbe per `value`: una riga di testo ciascuna, a capo compreso.
       Un array con un asse vuoto può non produrre nessuna riga. */
    display(value) {
      return apl.formatLines(value, this).map((line) => line + "\n").join("");
    }

    /* Valore dell'ultima istruzione, senza stamparlo. Serve ai test.
       Gli errori arrivano come eccezioni APLError. */
    valueOf(source) {
      this.scope = this.global;
      const { tokens } = apl.tokenize(source);
      let value = null;
      for (const statement of apl.splitStatements(tokens)) {
        value = this.evaluate(apl.parseStatement(statement, this.parseContext()));
      }
      return value;
    }

    /* Valuta un nodo. Un errore sprovvisto di posizione prende quella del nodo
       in cui è nato, così il segno ∧ punta alla funzione o al nome responsabile. */
    evaluate(node) {
      try {
        return this.evaluateNode(node);
      } catch (error) {
        if (error instanceof APLError && !error.pos) error.pos = node.pos;
        throw error;
      }
    }

    evaluateNode(node) {
      switch (node.type) {
        case "const":
          return node.value;
        case "name":
          return node.override || this.lookup(node.name); // `override`: vedi assignSelect
        case "assign":
          return this.assign(node);
        case "strand":
          return this.evaluateStrand(node);
        case "index":
          return this.evaluateIndex(node);
        case "assignIndex":
          return this.assignIndex(node);
        case "modAssign":
          return this.modifiedAssign(node);
        case "assignNames":
          return this.assignNames(node);
        case "assignSelect":
          return this.assignSelect(node);
        case "fn":
        case "fnname":
        case "jot":
        case "derived":
        case "axis":
        case "dfn":
        case "self":
        case "train":
          return this.resolveFunction(node); // una funzione usata come valore (f←+/÷≢)
        case "monadic":
          return this.apply(node, null, this.arrayValue(this.evaluate(node.arg)));
        case "dyadic": {
          const right = this.arrayValue(this.evaluate(node.right)); // APL valuta da destra a sinistra
          const left = this.arrayValue(this.evaluate(node.left));
          return this.apply(node, left, right);
        }
      }
    }

    /* 1 2 3  oppure  a b c: un vettore i cui elementi sono i valori, valutati da destra. */
    evaluateStrand(node) {
      const values = new Array(node.items.length);
      for (let i = values.length - 1; i >= 0; i--) values[i] = this.arrayValue(this.evaluate(node.items[i]));
      return vector(values.map(toElement));
    }

    /* Da un nodo funzione dell'albero a un oggetto che si può chiamare.
       Per una primitiva scalare `kernel` è la versione sui singoli numeri (vedi operators.js). */
    resolveFunction(fnNode) {
      switch (fnNode.type) {
        case "fn": {
          const primitive = apl.primitives[fnNode.glyph];
          if (!primitive) fail("NOT IMPLEMENTED", `funzionalità non ancora disponibile: la primitiva ${fnNode.glyph}`);
          return {
            glyph: fnNode.glyph,
            monadic: primitive.monadic && ((x) => primitive.monadic(this, x)),
            dyadic: primitive.dyadic && ((a, b) => primitive.dyadic(this, a, b)),
            kernel: apl.scalarKernels[fnNode.glyph],
          };
        }
        case "jot":
          return apl.JOT;
        case "derived": {
          const operands = fnNode.operands.map((operand) => this.resolveOperand(operand));
          if (!fnNode.userOp) return apl.operators[fnNode.op](this, operands);

          // un operatore definito dall'utente: scritto per esteso o preso dal nome a cui è stato assegnato
          let op = null;
          if (fnNode.userOp.dfn) {
            op = this.makeDfn(fnNode.userOp.dfn);
          } else {
            const scope = this.findScope(fnNode.userOp.name);
            op = scope && scope.vars.get(fnNode.userOp.name);
            if (!op || !op.operator) fail("VALUE ERROR", `Undefined name: ${fnNode.userOp.name}`);
          }
          return this.bindOperator(op, operands.map((operand) => (operand.array ? operand.array : operand)));
        }
        case "dfn":
          return this.makeDfn(fnNode);
        case "axis": {
          const axis = this.arrayValue(this.evaluate(fnNode.axis));
          return apl.axisFunction(this, fnNode.fn, axis, (n) => this.resolveFunction(n), (n) => this.resolveOperand(n));
        }
        case "fnname": {
          const scope = this.findScope(fnNode.name);
          const value = scope && scope.vars.get(fnNode.name);
          if (!value || value instanceof Arr) fail("VALUE ERROR", `Undefined name: ${fnNode.name}`);
          return value;
        }
        case "self": {
          for (let scope = this.scope; scope; scope = scope.parent) if (scope.self) return scope.self;
          return fail("SYNTAX ERROR");
        }
        case "train":
          return apl.trainOf(fnNode.tines.map((tine) => this.resolveOperand(tine)));
      }
    }

    /* Un operando di operatore o una tine di un treno: una funzione, oppure un array ({ array }). */
    resolveOperand(node) {
      return node.type === "array" ? { array: this.evaluate(node.node) } : this.resolveFunction(node);
    }

    /* ---------- Ambiti, variabili e funzioni definite dall'utente ---------- */

    /* L'ambito (a partire da `from`) che contiene `name`, oppure null. */
    findScope(name, from = this.scope) {
      for (let scope = from; scope; scope = scope.parent) {
        if (scope.vars.has(name) || (scope.locals && scope.locals.has(name))) return scope;
      }
      return null;
    }

    isFunctionNameIn(from, name) {
      const scope = this.findScope(name, from);
      const value = scope && scope.vars.get(name);
      // una funzione senza argomenti (niladica) si usa come un valore, non come funzione
      return value !== undefined && value !== null && !(value instanceof Arr) && !value.niladic && !value.operator;
    }

    /* Se `name` è un operatore (definito con una dfn che usa ⍺⍺ o ⍵⍵): 1 o 2 operandi, altrimenti 0. */
    operatorArityIn(from, name) {
      const scope = this.findScope(name, from);
      const value = scope && scope.vars.get(name);
      return value && !(value instanceof Arr) && value.operator ? value.operator : 0;
    }

    /* Una dfn scritta nel codice diventa una funzione che ricorda l'ambito in cui è nata. */
    makeDfn(node) {
      const definingScope = this.scope;
      if (node.operator) return { operator: node.arity, node, definingScope }; // un operatore: si usa con degli operandi

      const fn = { dfn: node };
      fn.monadic = (x) => this.callDfn(node, definingScope, fn, null, x);
      fn.dyadic = (a, x) => this.callDfn(node, definingScope, fn, a, x);
      return fn;
    }

    /* Un operatore definito dall'utente con i suoi operandi (funzioni oppure array): una funzione. */
    bindOperator(op, operands) {
      const fn = { dfn: op.node }; // come una dfn: il risultato può essere "shy"
      const bound = { "⍺⍺": operands[0], "⍵⍵": operands[1] };
      fn.monadic = (x) => this.callDfn(op.node, op.definingScope, fn, null, x, bound);
      fn.dyadic = (a, x) => this.callDfn(op.node, op.definingScope, fn, a, x, bound);
      return fn;
    }

    /* Il corpo di una dfn si analizza alla prima chiamata, quando i nomi delle funzioni
       che usa sono già definiti. Se è un operatore, ⍺⍺ e ⍵⍵ sono funzioni o array a seconda degli
       operandi: ogni combinazione (F funzione, A array, - assente) si analizza a parte. */
    dfnBody(node, definingScope, kinds = "--") {
      node.bodies = node.bodies || {};
      if (!node.bodies[kinds]) {
        node.bodies[kinds] = apl.parseDfnBody(node.tokens, {
          isFunction: (name) =>
            name === "⍺⍺" ? kinds[0] === "F" : name === "⍵⍵" ? kinds[1] === "F" : this.isFunctionNameIn(definingScope, name),
          isOperator: (name) => this.operatorArityIn(definingScope, name),
        });
      }
      return node.bodies[kinds];
    }

    /* Esegue una dfn. Dentro: ⍵ e ⍺ sono gli argomenti, i nomi assegnati sono locali, ⎕IO e le
       altre variabili di sistema tornano com'erano all'uscita. Le istruzioni si eseguono in ordine:
       una guardia (cond : espressione) vera termina con quell'espressione; la prima istruzione
       che non è un'assegnazione termina con il suo valore. Se ci sono solo assegnazioni il
       risultato è l'ultima, ma "shy": non si stampa. */
    callDfn(node, definingScope, self, left, right, operands = null) {
      const kind = (operand) => (operand === undefined ? "-" : operand instanceof Arr ? "A" : "F");
      const body = this.dfnBody(node, definingScope, operands ? kind(operands["⍺⍺"]) + kind(operands["⍵⍵"]) : "--");
      const scope = new Scope(definingScope, self);
      scope.vars.set("⍵", right);
      if (left) scope.vars.set("⍺", left);
      if (operands) for (const name of Object.keys(operands)) if (operands[name] !== undefined) scope.vars.set(name, operands[name]);

      const previousScope = this.scope;
      const savedSystem = { io: this.io, pp: this.pp, pw: this.pw, ct: this.ct };
      this.scope = scope;

      try {
        let last = null;
        for (const statement of body) {
          if (statement.guard && !this.guardPasses(statement)) continue;

          const value = this.evaluate(statement.expr);
          const assignment = isAssignment(statement.expr);

          if (statement.guard || !assignment) {
            // il risultato di una dfn è un array (una funzione non si può restituire)
            if (value === null) throw new APLError("VALUE ERROR", "No result was provided when the context expected one", statement.expr.pos);
            if (!(value instanceof Arr)) throw new APLError("SYNTAX ERROR", "", statement.expr.pos);
            this.shy = assignment;
            return value;
          }
          last = value;
        }
        this.shy = true;
        return last instanceof Arr ? last : vector([]);
      } finally {
        this.scope = previousScope;
        Object.assign(this, savedSystem);
      }
    }

    /* La condizione di una guardia deve valere 0 o 1. */
    guardPasses(statement) {
      const condition = this.evaluate(statement.guard);
      const detail = "Boolean singleton value required";
      if (condition instanceof Arr && condition.count !== 1) throw new APLError("LENGTH ERROR", detail, statement.pos);

      const flag = condition instanceof Arr ? condition.data[0] : null;
      if (flag !== 0 && flag !== 1) throw new APLError("DOMAIN ERROR", detail, statement.pos);
      return flag === 1;
    }

    /* Dove serve un array, una funzione è un errore di sintassi. */
    arrayValue(value) {
      if (value === null) return fail("VALUE ERROR", "No result was provided when the context expected one"); // una funzione senza risultato usata come valore
      return value instanceof Arr ? value : fail("SYNTAX ERROR");
    }

    /* Gli indici tra parentesi quadre (da destra a sinistra): un array per ogni asse, oppure null. */
    evaluateIndices(indices) {
      const specs = new Array(indices.length).fill(null);
      for (let i = indices.length - 1; i >= 0; i--) {
        if (indices[i] !== null) specs[i] = this.arrayValue(this.evaluate(indices[i]));
      }
      return specs;
    }

    /* x[i], m[i;j], m[;j] */
    evaluateIndex(node) {
      const specs = this.evaluateIndices(node.indices);
      const x = this.arrayValue(this.evaluate(node.target));
      if (specs.length !== x.rank) fail("RANK ERROR");
      return apl.indexArray(this, x, specs);
    }

    /* x[i]←v: sostituisce x con una copia modificata e restituisce v. */
    assignIndex(node) {
      const value = this.arrayValue(this.evaluate(node.expr));
      const specs = this.evaluateIndices(node.indices);

      const scope = this.findScope(node.name);
      const x = scope && scope.vars.get(node.name);
      if (!x) throw new APLError("VALUE ERROR", `Undefined name: ${node.name}`, node.namePos);
      if (!(x instanceof Arr)) fail("SYNTAX ERROR");
      if (specs.length !== x.rank) fail("RANK ERROR");

      scope.vars.set(node.name, apl.indexAssign(this, x, specs, value));
      return value;
    }

    apply(node, left, right) {
      const f = this.resolveFunction(node.fn);
      const valence = left ? "dyadic" : "monadic";
      if (f[valence]) {
        const result = left ? f.dyadic(left, right) : f.monadic(right);
        if (!f.dfn && !f.tradfn) {
          this.shy = this.pendingShy; // solo una dfn (o ⍎ di un'assegnazione) dà un risultato che non si stampa
          this.pendingShy = false;
        }
        return result;
      }

      if (node.fn.type === "fn" && PENDING_FORMS.has(`${node.fn.glyph} ${valence}`)) {
        const form = left ? "diadica" : "monadica";
        fail("NOT IMPLEMENTED", `funzionalità non ancora disponibile: la primitiva ${node.fn.glyph} in forma ${form}`);
      }
      // questa valenza non esiste proprio in APL
      return fail("SYNTAX ERROR", left ? "The function does not take a left argument" : "The function requires a left argument");
    }

    lookup(name) {
      if (SYSTEM_VARIABLES[name]) {
        const value = SYSTEM_VARIABLES[name].get(this);
        return value instanceof Arr ? value : scalar(value);
      }
      if (name === "⎕" || name === "⍞") fail("NOT IMPLEMENTED", "funzionalità non ancora disponibile: l'input da ⎕ e ⍞");
      if (name.startsWith("⎕")) fail("VALUE ERROR", `Undefined name: ${name}`);

      const scope = this.findScope(name);
      if (!scope && (name === "⍺" || name === "⍵")) {
        // fuori da una dfn ⍵ non ha senso (SYNTAX ERROR); dentro, ⍺ mancante è un VALUE ERROR (verificato)
        return this.scope === this.global ? fail("SYNTAX ERROR") : fail("VALUE ERROR");
      }
      if (!scope) fail("VALUE ERROR", `Undefined name: ${name}`);
      const value = scope.vars.get(name);
      if (value === undefined) fail("VALUE ERROR", `Undefined name: ${name}`); // una locale non ancora assegnata
      if (value instanceof Arr) return value;
      if (value.niladic) return this.callTradfn(value.tradfn, value, null, null); // una funzione senza argomenti
      return fail("SYNTAX ERROR"); // una funzione non è un array
    }

    assign(node) {
      // ⍺←valore dentro una dfn: è il valore di partenza, vale solo se la dfn non ha avuto un ⍺
      if (node.name === "⍺" && this.scope.vars.has("⍺")) return this.scope.vars.get("⍺");

      const value = this.evaluate(node.expr);
      if (value === null) fail("VALUE ERROR", "No result was provided when the context expected one"); // la funzione non ha risultato

      if (node.name === "⎕") {
        if (!(value instanceof Arr)) fail("SYNTAX ERROR");
        this.out.push(this.display(value)); // ⎕←x mostra x subito
      } else if (SYSTEM_VARIABLES[node.name]) {
        if (!(value instanceof Arr)) fail("SYNTAX ERROR");
        if (!SYSTEM_VARIABLES[node.name].set) fail("SYNTAX ERROR", "Unsupported assignment"); // ⎕A ⎕D ⎕TS: sola lettura
        SYSTEM_VARIABLES[node.name].set(this, value);
      } else if (node.name.startsWith("⎕")) {
        fail("SYNTAX ERROR");
      } else {
        this.assignVariable(node.name, value);
      }
      return value;
    }

    /* x f←y vale x←x f y; x[i] f←y vale x[i]←x[i] f y. Il lato destro si valuta per primo. */
    modifiedAssign(node) {
      const right = this.arrayValue(this.evaluate(node.expr));
      const fn = this.resolveFunction(node.fn);
      if (!fn.dyadic) fail("SYNTAX ERROR", "The function does not take a left argument");

      const name = { type: "name", name: node.name, pos: node.namePos };
      const current = this.arrayValue(this.evaluate(node.indices ? { type: "index", target: name, indices: node.indices, pos: node.namePos } : name));
      const value = this.arrayValue(fn.dyadic(current, right));

      const expr = { type: "const", value };
      if (node.indices) this.assignIndex({ type: "assignIndex", name: node.name, indices: node.indices, expr, namePos: node.namePos, pos: node.pos });
      else this.assignVariable(node.name, value);
      return right; // il valore dell'espressione è il lato destro, non il nuovo x (verificato: y←x+←1 dà 1)
    }

    /* (a b c)←1 2 3: ogni nome riceve un elemento. */
    assignNames(node) {
      const value = this.arrayValue(this.evaluate(node.expr));
      if (value.rank === 0) {
        node.names.forEach((name) => this.assignVariable(name, value)); // uno scalare va a tutti i nomi (verificato)
        return value;
      }
      if (value.rank > 1) fail("RANK ERROR");
      if (value.count !== node.names.length) fail("LENGTH ERROR");
      node.names.forEach((name, i) => this.assignVariable(name, apl.toArr(value.data[i])));
      return value;
    }

    /* (2↑x)←9, (i⌷x)←v, (1 1⍉m)←0, ((x>2)/x)←0 ...: l'array da modificare è l'ultimo argomento a destra
       della selezione (la x di 2↑x, ma non quella di x>2). Si valuta la selezione su un array di posizioni
       (1, 2, 3, ...) al posto suo, e il risultato dice quali elementi cambiano. Per essere sicuri che la
       funzione sia davvero una selezione (e non, per esempio, x+1) si valuta due volte, con posizioni diverse. */
    assignSelect(node) {
      const value = this.arrayValue(this.evaluate(node.expr));

      let target = node.selection;
      for (;;) {
        if (target.type === "dyadic") target = target.right;
        else if (target.type === "monadic") target = target.arg;
        else if (target.type === "index") target = target.target;
        else break;
      }
      if (target.type !== "name") fail("SYNTAX ERROR", "Unsupported assignment");

      const current = this.lookup(target.name);
      const SCALE = 1000003;
      const select = (factor) => {
        target.override = new Arr(current.shape.slice(), current.data.map((_, i) => (i + 1) * factor), 0);
        try {
          return this.arrayValue(this.evaluate(node.selection));
        } finally {
          delete target.override;
        }
      };
      const first = select(1);
      const second = select(SCALE);
      const isSelection =
        first.count === second.count && first.data.every((p, k) => typeof p === "number" && second.data[k] === p * SCALE);
      if (!isSelection || first.data.some((p) => !Number.isInteger(p) || p < 0 || p > current.count)) fail("DOMAIN ERROR");

      if (value.rank > 0 && !(value.rank === first.rank && value.shape.every((n, i) => n === first.shape[i]))) {
        fail(value.rank === first.rank ? "LENGTH ERROR" : "RANK ERROR");
      }
      const data = current.data.slice();
      // una posizione 0 è un riempimento (come in 8↑x su 5 elementi): si ignora, come fa Dyalog
      first.data.forEach((p, k) => {
        if (p > 0) data[p - 1] = value.rank === 0 ? value.data[0] : value.data[k];
      });
      this.assignVariable(target.name, new Arr(current.shape.slice(), data, current.proto));
      return value;
    }

    /* L'ambito in cui finisce una variabile assegnata: in una dfn o nella sessione quello corrente;
       in una funzione tradizionale quello corrente se il nome è dichiarato locale, altrimenti il
       primo ambito (risalendo i chiamanti) che lo contiene, o il workspace. */
    assignScope(name) {
      const scope = this.scope;
      if (!scope.locals || scope.locals.has(name)) return scope;
      return this.findScope(name, scope.parent) || this.global;
    }

    assignVariable(name, value) {
      const scope = this.assignScope(name);
      // Un nome che è un array non può diventare una funzione, né il contrario (verificato)
      const existing = scope.vars.get(name);
      if (existing !== undefined && existing instanceof Arr !== value instanceof Arr) {
        fail("SYNTAX ERROR", value instanceof Arr
          ? "Invalid modified assignment, or an attempt was made to change nameclass on assignment"
          : "Can't change nameclass on assignment");
      }
      scope.vars.set(name, value);
    }
  }

  Object.assign(Interpreter.prototype, apl.tradfnMethods); // funzioni tradizionali (tradfn.js)
  apl.Interpreter = Interpreter;

  /* L'interprete che il libro userà. */
  const shared = new Interpreter();
  Book.interpreter = {
    name: "Dyalog-compatibile in JavaScript (stadio 3)",
    run: (source) => shared.run(source),
    reset: () => shared.reset(),
  };
})((window.APLBook = window.APLBook || {}));
