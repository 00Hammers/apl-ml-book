const { test, assert, apl, eq, eqAll, session } = require("./helpers");

test("variabili: assegnare e riusare, anche tra esecuzioni successive", () => {
  const interpreter = new apl.Interpreter();
  assert.strictEqual(session("a←5", interpreter), ""); // l'assegnazione non stampa
  assert.strictEqual(session("a+1", interpreter), "6");
  assert.strictEqual(session("b←a×2 ⋄ a b", interpreter), "5 10");
});

test("reset: il workspace torna vuoto e i valori di sistema ai predefiniti", () => {
  const interpreter = new apl.Interpreter();
  session("a←5 ⋄ ⎕IO←0 ⋄ ⎕PP←3", interpreter);
  interpreter.reset();
  assert.ok(session("a", interpreter).startsWith("VALUE ERROR"));
  assert.strictEqual(session("⎕IO ⎕PP ⎕CT ⎕PW", interpreter), "1 10 1E¯14 80");
});

test("assegnazione dentro le espressioni, valutazione da destra a sinistra", () => {
  eqAll([
    ["2×a←3", "6"],
    ["x←y←4 ⋄ x+y", "8"],
    ["a←1 2 3 ⋄ a×2", "2 4 6"],
    ["1 2 a←3 ⋄ a", "1 2 3\n3"], // la strand 1 2 a←3 vale 1 2 3
    ["(a←1)+a←2", "3"], // a←2 si valuta per primo
  ]);
});

test("più istruzioni, su una riga o su più righe", () => {
  eqAll([
    ["1 ⋄ 2 3", "1\n2 3"],
    ["a←2\nb←3\na×b", "6"],
    ["a←2\n\n   \n⍝ commento\nb←a+1 ⍝ altro commento\nb", "3"],
    ["", ""],
    ["   ", ""],
  ]);
});

test("⎕← mostra subito il valore, una volta sola", () => {
  eqAll([
    ["⎕←1 2 3", "1 2 3"],
    ["x←⎕←5 ⋄ x", "5\n5"],
    ["(⎕←1)+⎕←2", "2\n1\n3"], // si valuta da destra a sinistra
  ]);
});

test("variabili di sistema: lettura e assegnazione", () => {
  eqAll([
    ["⎕IO", "1"],
    ["⎕IO←0 ⋄ ⎕IO", "0"],
    ["⎕io←0 ⋄ ⎕IO", "0"], // i nomi di sistema non distinguono maiuscole
    ["⎕PP", "10"],
    ["⎕PW", "80"],
    ["⎕CT", "1E¯14"],
    ["⎕CT←1E¯10 ⋄ ⎕CT", "1E¯10"],
    ["⎕IO←0 ⋄ ⎕IO+⍳3", "0 1 2"],
  ]);
});

test("variabili di sistema: valori non validi", () => {
  // ⎕PP va da 1 a 34, ⎕PW da 42 a 32767 (documentazione Dyalog; ⎕PW←30 verificato: errore)
  for (const source of ["⎕IO←2", "⎕IO←'a'", "⎕PP←0", "⎕PP←35", "⎕PP←2.5", "⎕PW←30", "⎕PW←41", "⎕CT←¯1", "⎕CT←2", "⎕IO←0 1"]) {
    assert.ok(session(source).startsWith("DOMAIN ERROR"), `${source} → ${session(source)}`);
  }
  for (const source of ["⎕PP←18", "⎕PP←34", "⎕PW←42", "⎕PW←32767"]) {
    assert.strictEqual(session(source), "", source); // accettati, nessun output
  }
  eq("⎕IO←2", "DOMAIN ERROR\n      ⎕IO←2\n         ∧"); // l'errore punta alla ← (verificato con Dyalog)
  eq("⎕PW←30", "DOMAIN ERROR\n      ⎕PW←30\n         ∧");
  assert.ok(session("⎕FOO").startsWith("VALUE ERROR"));
});

test("nome non definito: VALUE ERROR con il segno sotto il nome", () => {
  eq("x", "VALUE ERROR: Undefined name: x\n      x\n      ∧");
  eq("1+x", "VALUE ERROR: Undefined name: x\n      1+x\n        ∧");
});

test("un errore ferma l'esecuzione, ma l'output precedente resta", () => {
  eq("1 2 3\n1÷0\n9", "1 2 3\nDOMAIN ERROR: Divide by zero\n      1÷0\n       ∧");
  eq("⎕←1 ⋄ x ⋄ ⎕←2", "1\nVALUE ERROR: Undefined name: x\n      ⎕←1 ⋄ x ⋄ ⎕←2\n            ∧");
});

test("l'errore mostra la riga giusta nei sorgenti su più righe", () => {
  eq("a←1\nb←2\na÷0", "DOMAIN ERROR: Divide by zero\n      a÷0\n       ∧");
});

test("le variabili restano dopo un errore", () => {
  const interpreter = new apl.Interpreter();
  session("a←7 ⋄ 1÷0", interpreter);
  assert.strictEqual(session("a", interpreter), "7");
});

test("errori lessicali: le istruzioni prima vengono eseguite", () => {
  eq("1\n'abc", "1\nSYNTAX ERROR: Mismatched quotes\n      'abc\n      ∧");
  eq("1 # 2", "SYNTAX ERROR: Unrecognised character: #\n      1 # 2\n        ∧");
});

test("errori di sintassi", () => {
  eq("1+", "SYNTAX ERROR: Missing right argument\n      1+\n       ∧");
  eq("(1+2", "SYNTAX ERROR: Unpaired parenthesis\n      (1+2\n      ∧");
  eq("1+2)", "SYNTAX ERROR: Unpaired parenthesis\n      1+2)\n         ∧");
});

test("errori di sintassi nelle assegnazioni (verificati con Dyalog)", () => {
  eq("a←", "SYNTAX ERROR: Missing right argument\n      a←\n       ∧");
  eq("1 2←3", "SYNTAX ERROR: Unsupported assignment\n      1 2←3\n         ∧");
  eq("←3", "SYNTAX ERROR\n      ←3\n      ∧");
});

test("le funzionalità dei prossimi stadi dicono chiaramente che mancano", () => {
  for (const source of ["1J2", "⎕", "→1"]) {
    assert.ok(session(source).startsWith("NOT IMPLEMENTED"), `${source} → ${session(source)}`);
  }
});

test("nessun errore interno su una raffica di input strani", () => {
  const inputs = ["", "⋄", "⋄⋄⋄", "(", ")", "←", "'", "''''", "1 2 3+", "+", "-", "((()))", "a←", "⍬⍬", "⍬+⍬", "1 ⍬", "'a''b'", "⍝", "¯", "1E", "1E¯", ".", "..", "⎕⎕"];
  for (const source of inputs) {
    const text = session(source);
    assert.ok(!text.includes("ERRORE INTERNO"), `${JSON.stringify(source)} → ${text}`);
  }
});
