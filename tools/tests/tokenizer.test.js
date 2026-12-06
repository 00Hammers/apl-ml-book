const { test, assert, apl } = require("./helpers");

/* "tipo:valore" di ogni token, senza i separatori di fine riga */
const tok = (source) =>
  apl.tokenize(source).tokens
    .filter((t) => !(t.type === "sep" && t.value === "newline"))
    .map((t) => (t.type === "error" ? `error:${t.error.message}` : `${t.type}:${t.value}`));

test("numeri: interi, decimali, negativi con ¯, esponente", () => {
  assert.deepStrictEqual(tok("1 2.5 ¯3 1E¯3 .5 2e3 7."), [
    "num:1", "num:2.5", "num:-3", "num:0.001", "num:0.5", "num:2000", "num:7",
  ]);
});

test("il meno - è una funzione, non fa parte del numero", () => {
  assert.deepStrictEqual(tok("3-2"), ["num:3", "fn:-", "num:2"]);
});

test("stringhe: apice doppio dentro la stringa, stringa vuota", () => {
  assert.deepStrictEqual(tok("'abc' 'it''s' ''"), ["str:abc", "str:it's", "str:"]);
});

test("nomi, nomi di sistema (resi maiuscoli), ⍺ ⍵", () => {
  assert.deepStrictEqual(tok("abc_1 ∆x ⍙y ⎕io ⎕ ⍺ ⍵ ⍺⍺"), [
    "name:abc_1", "name:∆x", "name:⍙y", "name:⎕IO", "name:⎕", "name:⍺", "name:⍵", "name:⍺⍺",
  ]);
});

test("glifi: funzioni, operatori, zilde, punteggiatura", () => {
  assert.deepStrictEqual(tok("+×⍴ /¨ ⍬ ← ( ) [ ] { } ; ∇ →"), [
    "fn:+", "fn:×", "fn:⍴", "op:/", "op:¨", "zilde:⍬", "assign:←", "lparen:(", "rparen:)",
    "lbracket:[", "rbracket:]", "lbrace:{", "rbrace:}", "semi:;", "del:∇", "branch:→",
  ]);
});

test("il punto è un operatore, ma .5 è un numero", () => {
  assert.deepStrictEqual(tok("∘.× .5"), ["op:∘", "op:.", "fn:×", "num:0.5"]);
});

test("parole chiave :If :While", () => {
  assert.deepStrictEqual(tok(":If 1"), ["keyword::If", "num:1"]);
});

test("i commenti ⍝ si ignorano, anche dopo del codice", () => {
  assert.deepStrictEqual(tok("1 ⍝ commento 2 3"), ["num:1"]);
  assert.deepStrictEqual(tok("⍝ solo commento"), []);
  assert.deepStrictEqual(tok("'⍝ non è un commento'"), ["str:⍝ non è un commento"]);
});

test("⋄ e a capo separano le istruzioni", () => {
  const tokens = apl.tokenize("1⋄2\n3").tokens.map((t) => `${t.type}:${t.value}`);
  assert.deepStrictEqual(tokens, [
    "num:1", "sep:⋄", "num:2", "sep:newline", "num:3", "sep:newline",
  ]);
});

test("ogni token conosce la sua posizione (riga e colonna)", () => {
  const tokens = apl.tokenize("1 +\n  22").tokens.filter((t) => t.type !== "sep");
  assert.deepStrictEqual(tokens.map((t) => ({ line: t.pos.line, col: t.pos.col })), [
    { line: 0, col: 0 }, { line: 0, col: 2 }, { line: 1, col: 2 },
  ]);
});

test("errori lessicali: stringa non chiusa, ¯ isolato, carattere sconosciuto, complessi", () => {
  assert.deepStrictEqual(tok("1 'abc"), ["num:1", "error:SYNTAX ERROR: Mismatched quotes"]);
  assert.deepStrictEqual(tok("¯ 1"), ["error:SYNTAX ERROR: Invalid number"]);
  assert.deepStrictEqual(tok("1 # 2"), ["num:1", "error:SYNTAX ERROR: Unrecognised character: #"]);
  assert.match(tok("1J2")[0], /^error:NOT IMPLEMENTED/);
});

test("dopo un errore lessicale il tokenizer si ferma", () => {
  assert.deepStrictEqual(tok("1\n#\n2"), ["num:1", "error:SYNTAX ERROR: Unrecognised character: #"]);
});
