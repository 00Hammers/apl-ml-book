const { test, assert, eq, eqAll, session, toJs, valueOf, shapeOf } = require("./helpers");

test("indicizzare un vettore: x[i]", () => {
  eqAll([
    ["x←10 20 30 40 ⋄ x[2]", "20"],
    ["x←10 20 30 40 ⋄ x[2 4]", "20 40"],
    ["x←10 20 30 40 ⋄ x[4 1 1]", "40 10 10"], // gli indici si possono ripetere
    ["x←10 20 30 40 ⋄ x[⍳2]", "10 20"],
    ["x←10 20 30 40 ⋄ x[⌽⍳4]", "40 30 20 10"],
    ["x←10 20 30 40 ⋄ x[1+1]", "20"],
    ["x←10 20 30 40 ⋄ x[⍴x]", "40"],
    ["x←10 20 30 40 ⋄ x[]", "10 20 30 40"],
    ["x←10 20 30 40 ⋄ x[⍋x]", "10 20 30 40"],
    ["x←3 1 2 ⋄ x[⍋x]", "1 2 3"],
    ["x←3 1 2 ⋄ x[⍒x]", "3 2 1"],
    ["'hello'[1 5]", "ho"],
    ["(⍳5)[3]", "3"],
    ["1 2 3[2]", "2"], // un vettore numerico scritto per esteso si indicizza per intero
    ["'abc'[2]", "b"],
    ["⎕IO←0 ⋄ x←10 20 30 ⋄ x[0]", "10"],
    ["⎕IO←0 ⋄ x←10 20 30 ⋄ x[⍳3]", "10 20 30"],
  ]);
});

test("indicizzare una matrice: m[i;j]", () => {
  const m = "m←3 3⍴⍳9 ⋄ ";
  eqAll([
    [m + "m[2;3]", "6"],
    [m + "m[;1]", "1 4 7"],
    [m + "m[1;]", "1 2 3"],
    [m + "m[2 3;1 2]", "4 5\n7 8"],
    [m + "m[;]", "1 2 3\n4 5 6\n7 8 9"],
    [m + "m[3 1;]", "7 8 9\n1 2 3"],
    [m + "m[2;][3]", "6"], // gli indici si concatenano
    [m + "m[;2][2]", "5"],
    [m + "+/m[;1]", "12"],
    ["⎕IO←0 ⋄ m←2 2⍴⍳4 ⋄ m[1;0]", "2"],
  ]);
});

test("la forma del risultato: uno scalare toglie l'asse, un array ne aggiunge la forma", () => {
  const m = "m←3 4⍴⍳12 ⋄ ";
  assert.deepStrictEqual(shapeOf(m + "m[1;1]"), []);
  assert.deepStrictEqual(shapeOf(m + "m[1;]"), [4]);
  assert.deepStrictEqual(shapeOf(m + "m[;1]"), [3]);
  assert.deepStrictEqual(shapeOf(m + "m[⍳2;⍳3]"), [2, 3]);
  assert.deepStrictEqual(shapeOf(m + "m[;]"), [3, 4]);
  assert.deepStrictEqual(shapeOf("x←⍳5 ⋄ x[2 3⍴1]"), [2, 3]); // un indice a matrice dà una matrice
  eq("x←⍳5 ⋄ x[2 2⍴1 2 3 4]", "1 2\n3 4");
  assert.deepStrictEqual(shapeOf("x←⍳5 ⋄ x[⍬]"), [0]);
});

test("indicizzare array di rango 3", () => {
  const a = "a←2 3 4⍴⍳24 ⋄ ";
  eqAll([
    [a + "a[2;3;4]", "24"],
    [a + "a[1;2;]", "5 6 7 8"],
    [a + "a[;1;1]", "1 13"],
    [a + "a[2;;1]", "13 17 21"],
  ]);
  assert.deepStrictEqual(shapeOf(a + "a[;;1]"), [2, 3]);
});

test("l'indicizzazione dentro le espressioni", () => {
  eqAll([
    ["x←5 2 8 1 ⋄ x[2]+x[3]", "10"],
    ["x←5 2 8 1 ⋄ (x[1]) × x[2 3]", "10 40"],
    ["x←5 2 8 1 ⋄ x[x⍳⌈/x]", "8"],
    ["x←5 2 8 1 ⋄ x[⍸x>2]", "5 8"],
    ["x←5 2 8 1 ⋄ ⌽x[⍳3]", "8 2 5"],
    ["x←1 2 3 ⋄ y←x[2]", ""],
  ]);
});

test("assegnazione indicizzata: x[i]←v", () => {
  eqAll([
    ["x←10 20 30 40 ⋄ x[2]←99 ⋄ x", "10 99 30 40"],
    ["x←10 20 30 40 ⋄ x[2 4]←7 8 ⋄ x", "10 7 30 8"],
    ["x←10 20 30 40 ⋄ x[2 3]←0 ⋄ x", "10 0 0 40"], // uno scalare vale per tutti
    ["x←10 20 30 40 ⋄ x[⍳4]←0 ⋄ x", "0 0 0 0"],
    ["x←10 20 30 40 ⋄ x[]←5 ⋄ x", "5 5 5 5"],
    ["x←10 20 30 40 ⋄ x[2]←x[1] ⋄ x", "10 10 30 40"],
    ["x←10 20 30 40 ⋄ x[⌽⍳4]←1 2 3 4 ⋄ x", "4 3 2 1"],
    ["x←1 2 3 ⋄ x[2]←⍬⍴7 ⋄ x", "1 7 3"],
    ["s←'hello' ⋄ s[1]←'J' ⋄ s", "Jello"],
    ["⎕IO←0 ⋄ x←10 20 30 ⋄ x[0]←1 ⋄ x", "1 20 30"],
  ]);
});

test("assegnazione indicizzata su matrici", () => {
  const m = "m←3 3⍴⍳9 ⋄ ";
  eqAll([
    [m + "m[2;3]←0 ⋄ m", "1 2 3\n4 5 0\n7 8 9"],
    [m + "m[1;]←0 ⋄ m", "0 0 0\n4 5 6\n7 8 9"],
    [m + "m[;1]←0 ⋄ m", "0 2 3\n0 5 6\n0 8 9"],
    [m + "m[;2]←10 20 30 ⋄ m", "1 10 3\n4 20 6\n7 30 9"],
    [m + "m[1 2;1 2]←2 2⍴9 8 7 6 ⋄ m", "9 8 3\n7 6 6\n7 8 9"],
    [m + "m[2;]←m[1;] ⋄ m", "1 2 3\n1 2 3\n7 8 9"],
  ]);
});

test("l'assegnazione indicizzata non cambia la variabile originale altrove (gli array sono immutabili)", () => {
  eq("x←1 2 3 ⋄ y←x ⋄ x[1]←9 ⋄ y", "1 2 3");
  eq("x←1 2 3 ⋄ y←x ⋄ x[1]←9 ⋄ x", "9 2 3");
});

test("l'assegnazione indicizzata non stampa, ma vale quanto il valore assegnato", () => {
  eq("x←1 2 3 ⋄ x[1]←5", "");
  eq("x←1 2 3 ⋄ y←x[1]←5 ⋄ y", "5");
  eq("x←1 2 3 ⋄ 1+x[2]←10", "11");
});

test("errori di indicizzazione", () => {
  eqAll([
    ["x←1 2 3\nx[9]", "INDEX ERROR\n      x[9]\n      ∧"],
    ["x←1 2 3\nx[0]", "INDEX ERROR\n      x[0]\n      ∧"],
    ["x←1 2 3\nx[4 1]", "INDEX ERROR\n      x[4 1]\n      ∧"],
    ["m←2 2⍴⍳4\nm[1]", "RANK ERROR\n      m[1]\n      ∧"],
    ["x←1 2 3\nx[1;2]", "RANK ERROR\n      x[1;2]\n      ∧"],
    ["m←2 2⍴⍳4\nm[3;1]", "INDEX ERROR\n      m[3;1]\n      ∧"],
    ["5[1]", "RANK ERROR\n      5[1]\n      ∧"], // uno scalare non si indicizza
  ]);
  assert.ok(session("x←1 2 3 ⋄ x[1.5]").startsWith("DOMAIN ERROR"));
  assert.ok(session("x←1 2 3 ⋄ x['a']").startsWith("DOMAIN ERROR"));
  assert.ok(session("y[1]").startsWith("VALUE ERROR"));
});

test("errori nell'assegnazione indicizzata", () => {
  eqAll([
    ["y[1]←2", "VALUE ERROR: Undefined name: y\n      y[1]←2\n      ∧"],
    ["x←1 2 3\nx[9]←0", "INDEX ERROR\n      x[9]←0\n          ∧"],
    ["x←1 2 3\nx[1 2]←1 2 3", "LENGTH ERROR\n      x[1 2]←1 2 3\n            ∧"],
    ["m←2 2⍴⍳4\nm[1]←0", "RANK ERROR\n      m[1]←0\n          ∧"],
    ["m←2 2⍴⍳4\nm[1;]←1 2 3", "LENGTH ERROR\n      m[1;]←1 2 3\n           ∧"],
    ["m←2 2⍴⍳4\nm[1;]←2 2⍴0", "LENGTH ERROR\n      m[1;]←2 2⍴0\n           ∧"],
  ]);
});

test("i dati di partenza restano com'erano se l'assegnazione fallisce", () => {
  const interpreter = new (require("./helpers").apl.Interpreter)();
  interpreter.run("x←1 2 3");
  interpreter.run("x[9]←0");
  assert.strictEqual(session("x", interpreter), "1 2 3");
});

test("l'indicizzazione dentro una riga con altri elementi", () => {
  eq("a←1 2 3 ⋄ b←4 5 6 ⋄ 2×b[2]", "10");
  eq("a←1 2 3 ⋄ b←4 5 6 ⋄ a[2],b[2]", "2 5");
  assert.deepStrictEqual(toJs(valueOf("a←1 2 3 ⋄ b←4 5 6 ⋄ a b[2]")), [[1, 2, 3], 5]); // solo b è indicizzato
});
