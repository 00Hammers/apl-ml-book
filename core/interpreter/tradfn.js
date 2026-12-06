/* Funzioni tradizionali e strutture di controllo.

   Una funzione tradizionale si scrive tra due righe che cominciano con ∇:

       ∇ r←a somma b;t
         t←a+b
         r←t
       ∇

   L'intestazione ha il risultato (r←, oppure {r}← se non si stampa), il nome con gli argomenti
   (nome | nome b | a nome b) e le variabili locali dopo un ';'.

   Differenze dalle dfn:
     - le variabili NON dichiarate nell'intestazione sono quelle del chiamante (ambito dinamico,
       o globali se non esistono): una funzione tradizionale può cambiare variabili esterne;
     - le espressioni che non sono assegnazioni stampano il loro valore;
     - si hanno etichette (L:), salti (→L, →0, →⍬) e le strutture di controllo:
       :If :ElseIf :Else :EndIf   :While :EndWhile   :Repeat :Until   :For :In :EndFor
       :Select :Case :CaseList :Else :EndSelect   :Return :Leave :Continue :GoTo

   Il corpo si compila subito in una lista di "istruzioni" con salti (le strutture di controllo
   diventano salti); le espressioni si analizzano alla prima chiamata, quando i nomi delle altre
   funzioni sono già definiti. */

(function (Book) {
  const apl = (Book.apl = Book.apl || {});
  const { APLError, Arr, scalar, toArr } = apl;

  const SYSTEM_FIELDS = { "⎕IO": "io", "⎕PP": "pp", "⎕PW": "pw", "⎕CT": "ct", "⎕RL": "rl" };
  const LOOPS = new Set(["while", "repeat", "for"]);
  const keywordName = (token) => token.value.slice(1).toLowerCase();

  /* ---------- Separare definizioni e codice ---------- */

  /* Divide i token in segmenti: { type: "code", tokens } oppure { type: "definition", lines }.
     Una definizione comincia con una riga che comincia con ∇ (fuori da graffe) e finisce
     alla prima riga fatta del solo ∇ (o alla fine del sorgente). */
  function splitSegments(tokens) {
    const rows = [];
    for (const token of tokens) {
      const row = (rows[token.pos.line] = rows[token.pos.line] || { tokens: [], end: null });
      if (token.type === "sep" && token.value === "newline") row.end = token;
      else row.tokens.push(token);
    }

    const segments = [];
    let code = null;
    let depth = 0; // graffe aperte: dentro una dfn una riga che comincia con ∇ non è una definizione
    const list = rows.filter(Boolean);

    for (let i = 0; i < list.length; i++) {
      const row = list[i];
      if (depth === 0 && row.tokens[0] && row.tokens[0].type === "del") {
        const lines = [row.tokens];
        let j = i + 1;
        while (j < list.length) {
          const closes = list[j].tokens.length === 1 && list[j].tokens[0].type === "del";
          if (!closes) lines.push(list[j].tokens);
          j += 1;
          if (closes) break;
        }
        segments.push({ type: "definition", lines });
        code = null;
        i = j - 1;
        continue;
      }

      if (!code) segments.push((code = { type: "code", tokens: [] }));
      for (const token of row.tokens) {
        if (token.type === "lbrace") depth += 1;
        if (token.type === "rbrace") depth -= 1;
      }
      code.tokens.push(...row.tokens);
      if (row.end) code.tokens.push(row.end);
    }
    return segments;
  }

  /* ---------- Intestazione ---------- */

  function parseHeader(tokens, del) {
    const bad = (token) => new APLError("SYNTAX ERROR", "", (token || del).pos);
    const semi = tokens.findIndex((t) => t.type === "semi");
    const main = semi < 0 ? tokens : tokens.slice(0, semi);
    const locals = semi < 0 ? [] : tokens.slice(semi);

    const def = { name: null, result: null, shy: false, argL: null, argR: null, locals: [], pos: del.pos };
    let i = 0;
    if (main[0] && main[0].type === "lbrace") {
      const ok = main[1] && main[1].type === "name" && main[2] && main[2].type === "rbrace" && main[3] && main[3].type === "assign";
      if (!ok) throw bad(main[0]);
      def.result = main[1].value;
      def.shy = true;
      i = 4;
    } else if (main[0] && main[0].type === "name" && main[1] && main[1].type === "assign") {
      def.result = main[0].value;
      i = 2;
    }

    const names = main.slice(i);
    if (names.length < 1 || names.length > 3 || names.some((t) => t.type !== "name")) {
      throw bad(names.find((t) => t.type !== "name") || main[0]);
    }
    const values = names.map((t) => t.value);
    if (values.length === 1) def.name = values[0];
    else if (values.length === 2) [def.name, def.argR] = values;
    else [def.argL, def.name, def.argR] = values;
    def.arity = values.length - 1; // 0 senza argomenti, 1 monadica, 2 diadica

    for (let k = 0; k < locals.length; k += 2) {
      if (locals[k].type !== "semi" || !locals[k + 1] || locals[k + 1].type !== "name") throw bad(locals[k + 1] || locals[k]);
      def.locals.push(locals[k + 1].value);
    }
    return def;
  }

  /* ---------- Compilazione del corpo ---------- */

  /* Dalle righe del corpo (liste di token) alle istruzioni:
       stmt       un'espressione             jump        salta a `to`
       ifFalse    salta a `to` se la condizione è 0
       branch     →espressione               return      termina
       forInit / forNext     il ciclo :For
       selectInit / caseTest il costrutto :Select */
  function compile(bodyLines) {
    const ops = [];
    const labels = new Map();
    const lineToPc = [0];
    const stack = []; // strutture aperte
    const emit = (op) => ops.push(op) - 1;
    const here = () => ops.length;
    const syntax = (token) => new APLError("SYNTAX ERROR", "", token.pos);

    const top = (token, ...kinds) => {
      const frame = stack[stack.length - 1];
      if (!frame || !kinds.includes(frame.kind)) throw syntax(token);
      return frame;
    };
    const loop = (token) => {
      for (let i = stack.length - 1; i >= 0; i--) if (LOOPS.has(stack[i].kind)) return stack[i];
      throw syntax(token);
    };
    const need = (token, tokens) => {
      if (tokens.length === 0) throw syntax(token);
      return tokens;
    };
    const patch = (jumps, to = here()) => jumps.forEach((j) => (ops[j].to = to));

    bodyLines.forEach((tokens, index) => {
      const line = index + 1;
      lineToPc[line] = here();

      let rest = tokens;
      if (rest.length >= 2 && rest[0].type === "name" && rest[1].type === "colon") {
        labels.set(rest[0].value, line); // un'etichetta vale il numero della riga
        rest = rest.slice(2);
      }
      if (rest.length === 0) return;

      const first = rest[0];
      const expr = rest.slice(1);
      const cond = () => ({ tokens: need(first, expr), pos: first.pos });

      if (first.type === "branch") {
        emit({ type: "branch", ...cond() });
      } else if (first.type !== "keyword") {
        for (const statement of apl.splitStatements(rest)) emit({ type: "stmt", tokens: statement, pos: statement[0].pos });
      } else {
        switch (keywordName(first)) {
          case "if":
            stack.push({ kind: "if", open: first, falseJump: emit({ type: "ifFalse", ...cond() }), ends: [], hasElse: false });
            break;
          case "elseif": {
            const f = top(first, "if");
            if (f.hasElse) throw syntax(first);
            f.ends.push(emit({ type: "jump" }));
            patch([f.falseJump]);
            f.falseJump = emit({ type: "ifFalse", ...cond() });
            break;
          }
          case "else": {
            const f = top(first, "if", "select");
            if (f.hasElse) throw syntax(first);
            f.hasElse = true;
            f.ends.push(emit({ type: "jump" }));
            if (f.kind === "if") {
              patch([f.falseJump]);
              f.falseJump = null;
            } else {
              if (f.noMatch !== null) patch([f.noMatch]);
              f.noMatch = null;
            }
            break;
          }
          case "endif": {
            const f = top(first, "if");
            stack.pop();
            if (f.falseJump !== null) patch([f.falseJump]);
            patch(f.ends);
            break;
          }
          case "while": {
            const start = here();
            stack.push({ kind: "while", open: first, start, exits: [emit({ type: "ifFalse", ...cond() })] });
            break;
          }
          case "endwhile": {
            const f = top(first, "while");
            stack.pop();
            emit({ type: "jump", to: f.start });
            patch(f.exits);
            break;
          }
          case "repeat":
            stack.push({ kind: "repeat", open: first, start: here(), exits: [], continues: [] });
            break;
          case "until": {
            const f = top(first, "repeat");
            stack.pop();
            const until = here();
            emit({ type: "ifFalse", to: f.start, ...cond() }); // finché la condizione è 0 si ricomincia
            patch(f.continues, until);
            patch(f.exits);
            break;
          }
          case "for": {
            // :For variabile :In espressione
            const inKeyword = expr[1];
            if (!(expr[0] && expr[0].type === "name" && inKeyword && inKeyword.type === "keyword" && keywordName(inKeyword) === "in" && expr.length > 2)) {
              throw syntax(first);
            }
            const initId = emit({ type: "forInit", tokens: expr.slice(2), pos: first.pos });
            const start = here();
            const next = emit({ type: "forNext", init: initId, variable: expr[0].value, pos: first.pos });
            stack.push({ kind: "for", open: first, start, exits: [next] });
            break;
          }
          case "endfor": {
            const f = top(first, "for");
            stack.pop();
            emit({ type: "jump", to: f.start });
            patch(f.exits);
            break;
          }
          case "select":
            stack.push({ kind: "select", open: first, init: emit({ type: "selectInit", ...cond() }), noMatch: null, ends: [], hasCase: false, hasElse: false });
            break;
          case "case":
          case "caselist": {
            const f = top(first, "select");
            if (f.hasElse) throw syntax(first);
            if (f.hasCase) f.ends.push(emit({ type: "jump" })); // la fine del caso precedente
            if (f.noMatch !== null) patch([f.noMatch]);
            f.hasCase = true;
            f.noMatch = emit({ type: "caseTest", mode: keywordName(first) === "case" ? "case" : "list", init: f.init, ...cond() });
            break;
          }
          case "endselect": {
            const f = top(first, "select");
            stack.pop();
            if (f.noMatch !== null) patch([f.noMatch]);
            patch(f.ends);
            break;
          }
          case "return":
            emit({ type: "return" });
            break;
          case "leave":
            loop(first).exits.push(emit({ type: "jump" }));
            break;
          case "continue": {
            const f = loop(first);
            const jump = emit({ type: "jump" });
            if (f.kind === "repeat") f.continues.push(jump);
            else ops[jump].to = f.start;
            break;
          }
          case "goto":
            emit({ type: "branch", ...cond() });
            break;
          default:
            throw new APLError("NOT IMPLEMENTED", `funzionalità non ancora disponibile: ${first.value}`, first.pos);
        }
      }
    });

    if (stack.length > 0) throw syntax(stack[stack.length - 1].open); // una struttura non chiusa
    lineToPc[bodyLines.length + 1] = here();
    return { ops, labels, lineToPc, lineCount: bodyLines.length, functionNames: new Set(), arrayNames: new Set(), operatorNames: new Map() };
  }

  /* ---------- Metodi dell'interprete ---------- */

  const methods = {
    /* Definisce una funzione tradizionale nel workspace. `lines` sono le righe di token:
       la prima è l'intestazione (che comincia con ∇), le altre il corpo. */
    defineTradfn(lines) {
      const del = lines[0][0];
      const def = Object.assign(parseHeader(lines[0].slice(1), del), compile(lines.slice(1)));

      const fn = { tradfn: def, niladic: def.arity === 0 };
      if (def.arity === 1) fn.monadic = (x) => this.callTradfn(def, fn, null, x);
      if (def.arity === 2) fn.dyadic = (a, x) => this.callTradfn(def, fn, a, x);

      const existing = this.global.vars.get(def.name);
      if (existing instanceof Arr) {
        throw new APLError("SYNTAX ERROR", "Invalid modified assignment, or an attempt was made to change nameclass on assignment", del.pos);
      }
      this.global.vars.set(def.name, fn);
    },

    /* Chiama una funzione tradizionale. Restituisce il valore della variabile risultato, oppure
       null se la funzione non ha risultato. */
    callTradfn(def, self, left, right) {
      const scope = this.newScope(this.scope, self); // il genitore è il chiamante: ambito dinamico
      scope.locals = new Set([...def.locals, ...def.labels.keys()]);
      for (const name of [def.result, def.argL, def.argR]) if (name) scope.locals.add(name);

      if (def.argR !== null) scope.vars.set(def.argR, right);
      if (def.argL !== null && left) scope.vars.set(def.argL, left);
      for (const [label, line] of def.labels) scope.vars.set(label, scalar(line));

      const savedSystem = {};
      for (const name of def.locals) if (SYSTEM_FIELDS[name]) savedSystem[SYSTEM_FIELDS[name]] = this[SYSTEM_FIELDS[name]];

      const previousScope = this.scope;
      this.scope = scope;
      try {
        this.runOps(def);
      } finally {
        this.scope = previousScope;
        Object.assign(this, savedSystem); // ⎕IO e simili tornano com'erano, se dichiarati locali
      }

      if (def.result === null) {
        this.shy = true;
        return null;
      }
      const value = scope.vars.get(def.result);
      // Dyalog (verificato): il nome è quello della funzione, e il ∧ è sulla chiamata (la posizione
      // la mette il valutatore, che conosce il punto in cui la funzione è stata chiamata)
      if (value === undefined) throw new APLError("VALUE ERROR", `Undefined name: ${def.name}`);
      if (!(value instanceof Arr)) throw new APLError("SYNTAX ERROR", "", def.pos);
      this.shy = def.shy;
      return value;
    },

    /* L'espressione di un'istruzione, analizzata alla prima volta. */
    opNode(op, def) {
      if (!op.node) {
        op.node = apl.parseStatement(op.tokens, {
          isFunction: (name) => this.isFunctionNameIn(this.scope, name),
          isOperator: (name) => this.operatorArityIn(this.scope, name),
          insideFunction: true,
          functionNames: def.functionNames,
          arrayNames: def.arrayNames,
          operatorNames: def.operatorNames,
        });
      }
      return op.node;
    },

    /* Una condizione (:If, :While, ...): uno scalare 0 o 1. */
    opTruth(op, def) {
      const value = this.evaluate(this.opNode(op, def));
      const detail = "Boolean singleton value required";
      if (!(value instanceof Arr) || value.count !== 1) throw new APLError("LENGTH ERROR", detail, op.pos);
      if (value.data[0] !== 0 && value.data[0] !== 1) throw new APLError("DOMAIN ERROR", detail, op.pos);
      return value.data[0] === 1;
    },

    /* →espressione: il numero di riga a cui saltare, oppure null se l'espressione è vuota. */
    branchTarget(op, def) {
      const value = this.arrayValue(this.evaluate(this.opNode(op, def)));
      if (value.count === 0) return null;
      if (typeof value.data[0] !== "number") throw new APLError("DOMAIN ERROR", "", op.pos);
      return Math.round(value.data[0]);
    },

    caseMatches(op, def, selected) {
      const value = this.arrayValue(this.evaluate(this.opNode(op, def)));
      if (op.mode === "case") return apl.match(selected, value, this.ct);
      return value.data.some((item) => apl.match(selected, toArr(item), this.ct));
    },

    /* Esegue le istruzioni compilate. */
    runOps(def) {
      const { ops } = def;
      const loops = new Map(); // stato dei cicli :For, per istruzione forInit
      const selects = new Map(); // valore di ogni :Select
      let pc = 0;

      while (pc < ops.length) {
        const op = ops[pc];
        switch (op.type) {
          case "stmt":
            this.runStatement(this.opNode(op, def), op.tokens);
            pc += 1;
            break;
          case "jump":
            pc = op.to;
            break;
          case "ifFalse":
            pc = this.opTruth(op, def) ? pc + 1 : op.to;
            break;
          case "branch": {
            const line = this.branchTarget(op, def);
            pc = line === null ? pc + 1 : line < 1 || line > def.lineCount ? ops.length : def.lineToPc[line];
            break;
          }
          case "forInit": {
            const value = this.arrayValue(this.evaluate(this.opNode(op, def)));
            loops.set(pc, { items: value.data.map(toArr), index: 0 });
            pc += 1;
            break;
          }
          case "forNext": {
            const state = loops.get(op.init);
            if (state.index >= state.items.length) {
              loops.delete(op.init);
              pc = op.to;
            } else {
              this.assignVariable(op.variable, state.items[state.index]);
              state.index += 1;
              pc += 1;
            }
            break;
          }
          case "selectInit":
            selects.set(pc, this.arrayValue(this.evaluate(this.opNode(op, def))));
            pc += 1;
            break;
          case "caseTest":
            pc = this.caseMatches(op, def, selects.get(op.init)) ? pc + 1 : op.to;
            break;
          case "return":
            return;
        }
      }
    },
  };

  apl.splitSegments = splitSegments;
  apl.tradfnMethods = methods;
})((window.APLBook = window.APLBook || {}));
