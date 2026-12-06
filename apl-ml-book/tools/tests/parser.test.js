const { test, assert, apl } = require("./helpers");

/* L'albero come testo: (a f b) diadico, (f x) monadico, [a b c] strand, (n ← x) assegnazione */
function show(node) {
  switch (node.type) {
    case "const": {
      const v = node.value;
      if (v.rank === 1 && v.count === 0) return "⍬";
      if (v.rank === 0) return typeof v.data[0] === "string" ? `'${v.data[0]}'` : String(v.data[0]);
      return `'${v.data.join("")}'`;
    }
    case "name": return node.name;
    case "assign": return `(${node.name} ← ${show(node.expr)})`;
    case "strand": return `[${node.items.map(show).join(" ")}]`;
    case "index": return `${show(node.target)}[${node.indices.map((i) => (i ? show(i) : "")).join(";")}]`;
    case "assignIndex": return `(${node.name}[${node.indices.map((i) => (i ? show(i) : "")).join(";")}] ← ${show(node.expr)})`;
    case "monadic": return `(${showFn(node.fn)} ${show(node.arg)})`;
    case "fn": case "fnname": case "jot": case "derived": case "dfn": case "self": case "train": return showFn(node);
    case "dyadic": return `(${show(node.left)} ${showFn(node.fn)} ${show(node.right)})`;
  }
}

/* Le funzioni: +  +/  +.×  ∘.×  f∘2  (f g h)  {…}  ... */
function showFn(fn) {
  switch (fn.type) {
    case "fn": return fn.glyph;
    case "fnname": return fn.name;
    case "jot": return "∘";
    case "self": return "∇";
    case "array": return show(fn.node);
    case "dfn": return `{${fn.tokens.map((t) => t.value).join("")}}`;
    case "train": return `(${fn.tines.map(showFn).join(" ")})`;
    case "derived":
      if (fn.op === ".") return `${showFn(fn.operands[0])}.${showFn(fn.operands[1])}`;
      if (fn.op === "∘") return `${showFn(fn.operands[0])}∘${showFn(fn.operands[1])}`;
      return `${showFn(fn.operands[0])}${fn.op}`;
  }
}

/* `functions` dice quali nomi sono funzioni: il parser non può indovinarlo. */
const ast = (source, functions = []) => {
  const { tokens } = apl.tokenize(source);
  const context = { isFunction: (name) => functions.includes(name) };
  return apl.splitStatements(tokens).map((s) => show(apl.parseStatement(s, context)));
};

const errorOf = (source, functions = []) => {
  try {
    ast(source, functions);
  } catch (e) {
    return e.kind;
  }
  return null;
};

test("si legge da destra a sinistra, senza precedenze", () => {
  assert.deepStrictEqual(ast("1+2×3"), ["(1 + (2 × 3))"]);
  assert.deepStrictEqual(ast("1×2+3"), ["(1 × (2 + 3))"]);
  assert.deepStrictEqual(ast("10-3-2"), ["(10 - (3 - 2))"]);
});

test("le parentesi cambiano l'ordine", () => {
  assert.deepStrictEqual(ast("(1+2)×3"), ["((1 + 2) × 3)"]);
  assert.deepStrictEqual(ast("((1))"), ["1"]);
});

test("monadico e diadico", () => {
  assert.deepStrictEqual(ast("-3"), ["(- 3)"]);
  assert.deepStrictEqual(ast("-+-1"), ["(- (+ (- 1)))"]);
  assert.deepStrictEqual(ast("2-3"), ["(2 - 3)"]);
  assert.deepStrictEqual(ast("÷⍳5"), ["(÷ (⍳ 5))"]);
  assert.deepStrictEqual(ast("1+-2"), ["(1 + (- 2))"]);
});

test("strand: elementi affiancati formano un vettore", () => {
  assert.deepStrictEqual(ast("1 2 3"), ["[1 2 3]"]);
  assert.deepStrictEqual(ast("1 2+3 4"), ["([1 2] + [3 4])"]);
  assert.deepStrictEqual(ast("(1 2)(3 4)"), ["[[1 2] [3 4]]"]);
  assert.deepStrictEqual(ast("'a' 'b'"), ["['a' 'b']"]);
  assert.deepStrictEqual(ast("a b 3"), ["[a b 3]"]);
});

test("stringhe e zilde", () => {
  assert.deepStrictEqual(ast("'abc'"), ["'abc'"]);
  assert.deepStrictEqual(ast("'a'"), ["'a'"]);
  assert.deepStrictEqual(ast("⍬"), ["⍬"]);
});

test("assegnazione", () => {
  assert.deepStrictEqual(ast("a←1 2"), ["(a ← [1 2])"]);
  assert.deepStrictEqual(ast("x←y←3"), ["(x ← (y ← 3))"]);
  assert.deepStrictEqual(ast("2×a←3"), ["(2 × (a ← 3))"]);
  assert.deepStrictEqual(ast("1 2 a←3"), ["[1 2 (a ← 3)]"]);
  assert.deepStrictEqual(ast("⎕IO←0"), ["(⎕IO ← 0)"]);
});

test("più istruzioni su una riga o su più righe", () => {
  assert.deepStrictEqual(ast("1 ⋄ 2+3"), ["1", "(2 + 3)"]);
  assert.deepStrictEqual(ast("a←1\n\nb←2"), ["(a ← 1)", "(b ← 2)"]);
});

test("errori di sintassi", () => {
  assert.strictEqual(errorOf("1+"), "SYNTAX ERROR");
  assert.strictEqual(errorOf("(1+2"), "SYNTAX ERROR");
  assert.strictEqual(errorOf("1+2)"), "SYNTAX ERROR");
  assert.strictEqual(errorOf("()"), "SYNTAX ERROR");
  assert.strictEqual(errorOf("←3"), "SYNTAX ERROR");
  assert.strictEqual(errorOf("a←"), "SYNTAX ERROR");
  assert.strictEqual(errorOf("1 2←3"), "SYNTAX ERROR");
});

test("indicizzazione con le parentesi quadre", () => {
  assert.deepStrictEqual(ast("x[2]"), ["x[2]"]);
  assert.deepStrictEqual(ast("m[;1]"), ["m[;1]"]);
  assert.deepStrictEqual(ast("m[1;]"), ["m[1;]"]);
  assert.deepStrictEqual(ast("m[;]"), ["m[;]"]);
  assert.deepStrictEqual(ast("x[]"), ["x[]"]);
  assert.deepStrictEqual(ast("x[1+1;2]"), ["x[(1 + 1);2]"]);
  assert.deepStrictEqual(ast("x[1][2]"), ["x[1][2]"]); // si può concatenare
  assert.deepStrictEqual(ast("(x+1)[2]"), ["(x + 1)[2]"]);
  assert.deepStrictEqual(ast("+/x[2 3]"), ["(+/ x[[2 3]])"]);
});

test("l'indice si lega all'elemento a sinistra; un vettore numerico scritto per esteso conta per uno", () => {
  assert.deepStrictEqual(ast("1 2 3[2]"), ["[1 2 3][2]"]);
  assert.deepStrictEqual(ast("a b[2]"), ["[a b[2]]"]); // solo b è indicizzato
  assert.deepStrictEqual(ast("0 1 2[1]"), ["[0 1 2][1]"]);
  assert.deepStrictEqual(ast("'abc'[2]"), ["'abc'[2]"]);
});

test("assegnazione indicizzata", () => {
  assert.deepStrictEqual(ast("x[2]←5"), ["(x[2] ← 5)"]);
  assert.deepStrictEqual(ast("m[1;]←0"), ["(m[1;] ← 0)"]);
  assert.deepStrictEqual(ast("y←x[1]←5"), ["(y ← (x[1] ← 5))"]);
});

test("errori di sintassi con le parentesi quadre", () => {
  for (const source of ["x[1", "x[1]]", "[1]", "x[1;", "x[1]←", "x[1;2", "x[1][2]←3", "1+[2]"]) {
    assert.strictEqual(errorOf(source), "SYNTAX ERROR", source);
  }
});

test("operatori: si legano alla funzione alla loro sinistra", () => {
  assert.deepStrictEqual(ast("+/1 2 3"), ["(+/ [1 2 3])"]);
  assert.deepStrictEqual(ast("+\\1 2 3"), ["(+\\ [1 2 3])"]);
  assert.deepStrictEqual(ast("+⌿m"), ["(+⌿ m)"]);
  assert.deepStrictEqual(ast("+/¨x"), ["(+/¨ x)"]);
  assert.deepStrictEqual(ast("-⍨3"), ["(-⍨ 3)"]);
  assert.deepStrictEqual(ast("+/-/x"), ["(+/ (-/ x))"]); // a destra si valuta per prima
  assert.deepStrictEqual(ast("2 +/ 3 4"), ["(2 +/ [3 4])"]); // riduzione a finestre
});

test("prodotto interno ed esterno", () => {
  assert.deepStrictEqual(ast("a+.×b"), ["(a +.× b)"]);
  assert.deepStrictEqual(ast("1 2∘.×3 4"), ["([1 2] ∘.× [3 4])"]);
  assert.deepStrictEqual(ast("(⍳3)∘.=⍳3"), ["((⍳ 3) ∘.= (⍳ 3))"]);
  assert.deepStrictEqual(ast("+.×/x"), ["(+.×/ x)"]);
});

test("/ \\ ⌿ ⍀ dopo un array sono funzioni (replicate, expand)", () => {
  assert.deepStrictEqual(ast("1 0 1/x"), ["([1 0 1] / x)"]);
  assert.deepStrictEqual(ast("m\\x"), ["(m \\ x)"]);
  assert.deepStrictEqual(ast("(x>0)/x"), ["((x > 0) / x)"]);
});

test("la posizione di una funzione derivata: l'operando (+/), o il punto nel prodotto interno", () => {
  const position = (source) => {
    const { tokens } = apl.tokenize(source);
    const { line, col } = apl.parseStatement(apl.splitStatements(tokens)[0]).pos;
    return { line, col };
  };
  assert.deepStrictEqual(position("+/1 2"), { line: 0, col: 0 }); // come Dyalog
  assert.deepStrictEqual(position("1 2+¨3 4"), { line: 0, col: 3 });
  assert.deepStrictEqual(position("1 2+.×3 4"), { line: 0, col: 4 }); // il punto
});

test("una funzione senza argomenti è un valore funzione", () => {
  assert.deepStrictEqual(ast("+/"), ["+/"]);
  assert.deepStrictEqual(ast("avg←+/÷≢"), ["(avg ← (+/ ÷ ≢))"]); // un treno
  assert.deepStrictEqual(ast("(+/÷≢)x"), ["((+/ ÷ ≢) x)"]);
  assert.deepStrictEqual(ast("3 (+/÷≢) x"), ["(3 (+/ ÷ ≢) x)"]);
  assert.deepStrictEqual(ast("-+3"), ["(- (+ 3))"]); // con un array in fondo, è una catena di chiamate
});

test("il parser sa se un nome è una funzione solo se glielo si dice", () => {
  assert.deepStrictEqual(ast("sum 1 2 3"), ["[sum 1 2 3]"]); // senza: una strand di tre cose
  assert.deepStrictEqual(ast("sum 1 2 3", ["sum"]), ["(sum [1 2 3])"]);
  assert.deepStrictEqual(ast("1 2 sum 3 4", ["sum"]), ["([1 2] sum [3 4])"]);
  assert.deepStrictEqual(ast("sum/x", ["sum"]), ["(sum/ x)"]);
  assert.deepStrictEqual(ast("sum¨x", ["sum"]), ["(sum¨ x)"]);
  assert.deepStrictEqual(ast("sum←5", ["sum"]), ["(sum ← 5)"]); // un nome seguito da ← è sempre il bersaglio
  assert.deepStrictEqual(ast("f←+", []), ["(f ← +)"]);
});

test("treni: (f g), (f g h), con array a sinistra, più lunghi", () => {
  assert.deepStrictEqual(ast("(-⌽)x"), ["((- ⌽) x)"]);
  assert.deepStrictEqual(ast("(+/÷≢)x"), ["((+/ ÷ ≢) x)"]);
  assert.deepStrictEqual(ast("(0⌈⊢)x"), ["((0 ⌈ ⊢) x)"]);
  assert.deepStrictEqual(ast("0⌈⊢"), ["(0 ⌈ ⊢)"]);
  assert.deepStrictEqual(ast("(⊢-+/÷≢)x"), ["((⊢ - +/ ÷ ≢) x)"]);
  assert.deepStrictEqual(ast("(+)"), ["+"]); // una funzione tra parentesi è la funzione
  assert.deepStrictEqual(ast("(+)/x"), ["(+/ x)"]);
  assert.deepStrictEqual(ast("(1 2 3)"), ["[1 2 3]"]); // un array tra parentesi resta un array
  assert.deepStrictEqual(ast("(-1)"), ["(- 1)"]);
});

test("composizione e legatura di un argomento: f∘g, f∘2, 2∘g", () => {
  assert.deepStrictEqual(ast("f←-∘⌽"), ["(f ← -∘⌽)"]);
  assert.deepStrictEqual(ast("inc←+∘1"), ["(inc ← +∘1)"]);
  assert.deepStrictEqual(ast("inc←+∘1 2"), ["(inc ← +∘[1 2])"]); // un array con più elementi si lega intero
  assert.deepStrictEqual(ast("dbl←2∘×"), ["(dbl ← 2∘×)"]);
  assert.deepStrictEqual(ast("2∘×3"), ["(2∘× 3)"]); // 2∘× applicata a 3
  assert.deepStrictEqual(ast("(-∘⌽)x"), ["(-∘⌽ x)"]);
  assert.deepStrictEqual(ast("(2∘×)x"), ["(2∘× x)"]);
});

test("dfn: il corpo si analizza più tardi, qui c'è solo la graffa", () => {
  assert.deepStrictEqual(ast("{⍵+1}5"), ["({⍵+1} 5)"]);
  assert.deepStrictEqual(ast("3{⍺+⍵}4"), ["(3 {⍺+⍵} 4)"]);
  assert.deepStrictEqual(ast("f←{⍵}"), ["(f ← {⍵})"]);
  assert.deepStrictEqual(ast("{⍵}¨x"), ["({⍵}¨ x)"]);
  assert.deepStrictEqual(ast("{⍺+⍵}/x"), ["({⍺+⍵}/ x)"]);
  assert.deepStrictEqual(ast("{{⍵}⍵}1"), ["({{⍵}⍵} 1)"]); // dfn dentro dfn
  assert.deepStrictEqual(ast("a←1 ⋄ {a←2 ⋄ a}0"), ["(a ← 1)", "({a←2⋄a} 0)"]);
});

test("il corpo di una dfn: istruzioni e guardie", () => {
  const body = (source) => {
    const { tokens } = apl.tokenize(source);
    const statements = apl.parseDfnBody(tokens, { isFunction: () => false });
    return statements.map((s) => (s.guard ? `${show(s.guard)} : ${show(s.expr)}` : show(s.expr)));
  };
  assert.deepStrictEqual(body("⍵+1"), ["(⍵ + 1)"]);
  assert.deepStrictEqual(body("⍵>0:⍵ ⋄ -⍵"), ["(⍵ > 0) : ⍵", "(- ⍵)"]);
  assert.deepStrictEqual(body("a←⍵+1\na×2"), ["(a ← (⍵ + 1))", "(a × 2)"]); // anche a capo
  assert.deepStrictEqual(body("⍵≤1:1 ⋄ ⍵×∇⍵-1"), ["(⍵ ≤ 1) : 1", "(⍵ × (∇ (⍵ - 1)))"]);
  assert.deepStrictEqual(body("(⍵>0):{⍵}1"), ["(⍵ > 0) : ({⍵} 1)"]); // i due punti dentro una dfn annidata non contano
  assert.deepStrictEqual(body("{⍵:1}⍵"), ["({⍵:1} ⍵)"]);
  assert.deepStrictEqual(body("⍺←0 ⋄ ⍺+⍵"), ["(⍺ ← 0)", "(⍺ + ⍵)"]);
});

test("nel corpo di una dfn, un nome a cui si assegna una funzione diventa una funzione", () => {
  const { tokens } = apl.tokenize("h←{⍵×2} ⋄ h ⍵+1");
  const statements = apl.parseDfnBody(tokens, { isFunction: () => false });
  assert.strictEqual(show(statements[1].expr), "(h (⍵ + 1))");
});

/* Analizza un'istruzione e, se è una dfn o la chiama, anche il suo corpo. Restituisce il tipo
   dell'errore (o null). */
function fullParseError(source) {
  try {
    const { tokens } = apl.tokenize(source);
    for (const statement of apl.splitStatements(tokens)) {
      const node = apl.parseStatement(statement, {});
      const dfn = node.type === "dfn" ? node : node.fn && node.fn.type === "dfn" ? node.fn : null;
      if (dfn) apl.parseDfnBody(dfn.tokens, {});
    }
  } catch (e) {
    return e.kind;
  }
  return null;
}

test("errori di sintassi con dfn e guardie", () => {
  for (const source of ["{⍵", "{⍵}}", "{1:}", "{:1}", "{1:2:3}0", "x:", "{⍵}0 ⋄ :"]) {
    assert.strictEqual(fullParseError(source), "SYNTAX ERROR", source);
  }
  assert.strictEqual(fullParseError("{⍵>0:⍵ ⋄ -⍵}0"), null);
});

test("errori sugli operatori", () => {
  assert.strictEqual(errorOf("/1 2"), "SYNTAX ERROR"); // operatore senza operando
  assert.strictEqual(errorOf("+."), "SYNTAX ERROR");
  assert.strictEqual(errorOf("1 2/"), "SYNTAX ERROR");
});

test("funzionalità dei prossimi stadi: NOT IMPLEMENTED, con la posizione", () => {
  for (const source of ["→1", "{⍺⍺ ⍵}", "{⍵⍵}"]) {
    assert.strictEqual(errorOf(source), "NOT IMPLEMENTED", source);
  }
});

test("l'errore ha la posizione del token responsabile", () => {
  const { tokens } = apl.tokenize("1 2+");
  try {
    apl.parseStatement(apl.splitStatements(tokens)[0]);
    assert.fail("doveva fallire");
  } catch (e) {
    assert.deepStrictEqual({ line: e.pos.line, col: e.pos.col }, { line: 0, col: 3 }); // il + senza argomento destro
  }
});
