const { test, assert, eq, eqAll, session, toJs, valueOf, shapeOf } = require("./helpers");

test("unique ∪x", () => {
  eqAll([
    ["∪1 2 1 3 2", "1 2 3"],
    ["∪'mississippi'", "misp"],
    ["∪3 3⍴1 2 3 1 2 3 4 5 6", "1 2 3\n4 5 6"], // le righe senza ripetizioni
    ["∪1 1 1", "1"],
    ["∪(0.1+0.2) 0.3", "0.3"], // entro ⎕CT
  ]);
  assert.deepStrictEqual(shapeOf("∪⍬"), [0]);
  assert.deepStrictEqual(shapeOf("∪5"), [1]);
});

test("unique mask ≠x", () => {
  eqAll([
    ["≠1 2 1 3 2", "1 1 0 1 0"],
    ["≠'aab'", "1 0 1"],
    ["≠3 3⍴1 2 3 1 2 3 4 5 6", "1 0 1"],
    ["+/≠1 2 1 3 2", "3"], // quanti valori distinti
  ]);
});

test("union ∪ e intersection ∩", () => {
  eqAll([
    ["1 2 3∪2 3 4", "1 2 3 4"],
    ["1 1∪2 2", "1 1 2 2"], // di a si tiene tutto, di b solo ciò che non c'è già
    ["1 2 3 4∩3 4 5", "3 4"],
    ["'hello'∩'world'", "llo"],
    ["1 2∩3 4", ""],
    ["5∪1 2", "5 1 2"],
  ]);
  assert.deepStrictEqual(shapeOf("1 2∩3 4"), [0]);
  assert.ok(session("(2 2⍴1)∪1").startsWith("RANK ERROR"));
});

test("find a⍷b", () => {
  eqAll([
    ["'an'⍷'banana'", "0 1 0 1 0 0"],
    ["1 2⍷0 1 2 1 2 3", "0 1 0 1 0 0"],
    ["3⍷1 3 2 3", "0 1 0 1"],
    ["'xyz'⍷'banana'", "0 0 0 0 0 0"],
    ["+/'a'⍷'banana'", "3"],
    ["'banana'⍷'an'", "0 0"], // il modello è più lungo del testo
  ]);
});

test("interval index a⍸b", () => {
  eqAll([
    ["1 3 5⍸0 1 2 3 4 5 6", "0 1 1 2 2 3 3"],
    ["10 20 30⍸5 15 25 35", "0 1 2 3"],
    ["10 20 30⍸20", "2"],
  ]);
  eq("1 2⍸'a'", "2"); // i caratteri vengono dopo i numeri (verificato con Dyalog)
});

test("ordinare con un alfabeto: a⍋b, a⍒b", () => {
  eqAll([
    ["'abc'⍋'cba'", "3 2 1"],
    ["'cba'⍋'abc'", "3 2 1"],
    ["'abc'⍒'abc'", "3 2 1"],
    ["'ab'⍋'zab'", "2 3 1"], // un carattere fuori dall'alfabeto va in fondo
    ["'zyxwvutsrqponmlkjihgfedcba'⍋'hello'", "5 3 4 1 2"], // alfabeto rovesciato: o l l h e
  ]);
  assert.ok(session("'abc'⍋1 2").startsWith("DOMAIN ERROR"));
});

test("partitioned enclose a⊂x", () => {
  assert.deepStrictEqual(toJs(valueOf("1 0 1 0 1⊂1 2 3 4 5")), [[1, 2], [3, 4], [5]]);
  assert.deepStrictEqual(toJs(valueOf("0 1 0 1⊂'abcd'")), [["b", "c"], ["d"]]); // prima del primo 1 si scarta
  assert.deepStrictEqual(shapeOf("1 0 1 0 1⊂1 2 3 4 5"), [3]);
  eq("+/¨1 0 1 0 1⊂1 2 3 4 5", "3 7 5");
  assert.deepStrictEqual(toJs(valueOf("1 2⊂1 2")), [[1], [], [2]]); // un 2 comincia due gruppi, il primo vuoto
  assert.deepStrictEqual(toJs(valueOf("1 0⊂1 2 3")), [[1, 2, 3]]); // a più corto di x: si completa con zeri
  assert.ok(session("1 ¯1⊂1 2").startsWith("DOMAIN ERROR"));
  assert.ok(session("1 0 1 1⊂1 2 3").startsWith("LENGTH ERROR"));
});

test("⌷ monadico", () => {
  eqAll([["⌷5", "5"], ["⌷1 2 3", "1 2 3"]]);
});

test("insiemi nei calcoli: valori distinti, frequenze, appartenenza", () => {
  eqAll([
    ["x←3 1 3 2 1 3 ⋄ ≢∪x", "3"],
    ["x←3 1 3 2 1 3 ⋄ (∪x)∘.=x", "1 0 1 0 0 1\n0 1 0 0 1 0\n0 0 0 1 0 0"],
    ["x←3 1 3 2 1 3 ⋄ +/(∪x)∘.=x", "3 2 1"], // le frequenze di 3, 1, 2
    ["x←3 1 3 2 1 3 ⋄ (∪x)⍳x", "1 2 1 3 2 1"],
    ["x←3 1 3 2 1 3 ⋄ (⍳≢∪x)∊(∪x)⍳x", "1 1 1"],
  ]);
});
