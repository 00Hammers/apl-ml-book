const { test, assert, apl, eq, eqAll, session, shapeOf } = require("./helpers");

test("?n: interi tra ⎕IO e ⎕IO+n-1", () => {
  eqAll([
    ["⎕RL←1 ⋄ x←?1000⍴10 ⋄ (⌊/x),⌈/x", "1 10"],
    ["⎕IO←0 ⋄ ⎕RL←1 ⋄ x←?1000⍴10 ⋄ (⌊/x),⌈/x", "0 9"],
    ["?5⍴1", "1 1 1 1 1"], // l'unico intero possibile
    ["⎕IO←0 ⋄ ?5⍴1", "0 0 0 0 0"],
    ["x←?100⍴6 ⋄ ∧/(x≥1)∧x≤6", "1"],
    ["x←?100⍴6 ⋄ ∧/x=⌊x", "1"], // sono interi
  ]);
});

test("?n è una funzione scalare: un numero per ogni elemento", () => {
  eqAll([
    ["⍴?3 4⍴6", "3 4"],
    ["⍴?2 3⍴10", "2 3"],
    ["?1 1 1", "1 1 1"],
  ]);
  assert.deepStrictEqual(shapeOf("?5"), []);
  eq("⎕RL←3 ⋄ x←10 10 10 ⋄ y←?x ⋄ ∧/(y≥1)∧y≤x", "1"); // ogni elemento rispetta il proprio limite
});

test("?0: un numero a caso tra 0 e 1 (estremi esclusi)", () => {
  eqAll([
    ["x←?100⍴0 ⋄ ∧/(x>0)∧x<1", "1"],
    ["x←?100⍴0 ⋄ 1<⌈/x", "0"],
  ]);
});

test("i numeri sono distribuiti in modo uniforme (con un seme fisso, test ripetibile)", () => {
  eq("⎕RL←123 ⋄ x←?10000⍴10 ⋄ c←+⌿x∘.=⍳10 ⋄ ∧/(c>850)∧c<1150", "1");
  eq("⎕RL←9 ⋄ x←?10000⍴0 ⋄ (0.45<(+/x)÷10000)∧0.55>(+/x)÷10000", "1"); // la media è vicina a 0.5
});

test("⎕RL fissa la sequenza: con lo stesso seme escono gli stessi numeri", () => {
  eqAll([
    ["⎕RL←7 ⋄ a←?10⍴100 ⋄ ⎕RL←7 ⋄ b←?10⍴100 ⋄ a≡b", "1"],
    ["⎕RL←7 ⋄ a←?10⍴100 ⋄ ⎕RL←8 ⋄ b←?10⍴100 ⋄ a≡b", "0"],
    ["⎕RL←7 ⋄ a←3?10 ⋄ ⎕RL←7 ⋄ b←3?10 ⋄ a≡b", "1"],
    ["⎕RL←7 ⋄ a←?3⍴0 ⋄ ⎕RL←7 ⋄ b←?3⍴0 ⋄ a≡b", "1"],
  ]);
});

test("⎕RL: si legge, e cambia a ogni numero estratto", () => {
  eqAll([
    ["⎕RL←7 ⋄ ⎕RL", "7"],
    ["⎕RL←7 ⋄ x←?10 ⋄ ⎕RL=7", "0"],
    ["⎕RL←7 ⋄ x←?10 ⋄ a←⎕RL ⋄ ⎕RL←7 ⋄ x←?10 ⋄ a=⎕RL", "1"], // stesso seme, stesso stato dopo
    ["⎕RL←2147483646 ⋄ ⎕RL", "2147483646"],
  ]);
});

test("senza ⎕RL il seme di partenza è casuale; reset lo cambia", () => {
  const first = new apl.Interpreter();
  const second = new apl.Interpreter();
  assert.notStrictEqual(first.run("⎕RL").output, second.run("⎕RL").output); // quasi certamente diversi
  const before = first.run("⎕RL").output;
  first.reset();
  assert.notStrictEqual(first.run("⎕RL").output, before);
});

test("⎕RL: valori non validi", () => {
  for (const source of ["⎕RL←1.5", "⎕RL←¯1", "⎕RL←'a'", "⎕RL←1 2", "⎕RL←2147483648"]) {
    assert.ok(session(source).startsWith("DOMAIN ERROR"), source);
  }
  eq("⎕RL←1.5", "DOMAIN ERROR\n      ⎕RL←1.5\n         ∧");
  for (const source of ["⎕RL←0", "⎕RL←1", "⎕RL←2147483646", "⎕RL←2147483647"]) {
    assert.strictEqual(session(source), "", source); // verificato con Dyalog: accettati
  }
});

test("m?n: m numeri distinti tra ⎕IO e ⎕IO+n-1", () => {
  eqAll([
    ["⍴5?10", "5"],
    ["x←5?5 ⋄ (⍳5)≡(⊂⍋x)⌷x", "1"], // una permutazione di ⍳5
    ["⎕IO←0 ⋄ x←5?5 ⋄ (⍳5)≡(⊂⍋x)⌷x", "1"],
    ["x←6?10 ⋄ ∧/(x≥1)∧x≤10", "1"],
    ["y←8?10 ⋄ s←(⊂⍋y)⌷y ⋄ ∧/0≠2-/s", "1"], // nessuna ripetizione
    ["y←3?1000000 ⋄ s←(⊂⍋y)⌷y ⋄ ∧/0≠2-/s", "1"], // pochi numeri su molti
    ["⎕RL←5 ⋄ x←100?100 ⋄ (⍳100)≡(⊂⍋x)⌷x", "1"],
  ]);
  assert.deepStrictEqual(shapeOf("0?5"), [0]);
  assert.deepStrictEqual(shapeOf("1?1"), [1]);
});

test("m?n: la permutazione cambia da una volta all'altra", () => {
  eq("⎕RL←11 ⋄ a←10?10 ⋄ b←10?10 ⋄ a≡b", "0");
  eq("⎕RL←11 ⋄ a←10?10 ⋄ a≡⍳10", "0");
});

test("errori di ?", () => {
  eqAll([
    ["?¯1", "DOMAIN ERROR\n      ?¯1\n      ∧"],
    ["?2.5", "DOMAIN ERROR\n      ?2.5\n      ∧"],
    ["?'a'", "DOMAIN ERROR\n      ?'a'\n      ∧"],
    ["10?5", "DOMAIN ERROR\n      10?5\n        ∧"],
    ["¯1?5", "DOMAIN ERROR\n      ¯1?5\n        ∧"],
    ["1 2?5", "LENGTH ERROR\n      1 2?5\n         ∧"],
    ["2.5?5", "DOMAIN ERROR\n      2.5?5\n         ∧"],
  ]);
});

test("un esempio da machine learning: mescolare e dividere in due insiemi", () => {
  eq("⎕RL←42 ⋄ p←10?10 ⋄ train←p[⍳7] ⋄ test←p[7+⍳3] ⋄ (≢train),(≢test)", "7 3");
  eq("⎕RL←42 ⋄ p←10?10 ⋄ train←p[⍳7] ⋄ test←p[7+⍳3] ⋄ (⍳10)≡(⊂⍋train,test)⌷train,test", "1");
});
