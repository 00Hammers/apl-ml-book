const { test, assert, eq, eqAll, session, toJs, valueOf, shapeOf } = require("./helpers");

test("ravel e table", () => {
  eqAll([
    [",2 3⍴⍳6", "1 2 3 4 5 6"],
    ["⍴,5", "1"],
    ["⍪1 2 3", "1\n2\n3"],
    ["⍴⍪5", "1 1"],
    ["⍴⍪2 3⍴⍳6", "2 3"],
  ]);
});

test("catenate: , sull'ultimo asse, ⍪ sul primo", () => {
  eqAll([
    ["1 2,3 4", "1 2 3 4"],
    ["1,2 3", "1 2 3"],
    ["1 2,3", "1 2 3"],
    ["1,2", "1 2"],
    ["'ab','cd'", "abcd"],
    ["(2 2⍴⍳4),5 6", "1 2 5\n3 4 6"], // un vettore diventa una colonna
    ["(2 2⍴⍳4),9", "1 2 9\n3 4 9"],
    ["(2 2⍴⍳4)⍪5 6", "1 2\n3 4\n5 6"],
    ["1 2⍪3 4", "1 2 3 4"], // sui vettori ⍪ coincide con ,
    ["⍴(2 3⍴⍳6),2 2⍴⍳4", "2 5"],
    ["⍴⍬,5", "1"],
  ]);
});

test("catenate: errori", () => {
  assert.ok(session("(2 2⍴⍳4),1 2 3").startsWith("LENGTH ERROR"));
  assert.ok(session("1 2,2 2 2⍴⍳8").startsWith("RANK ERROR"));
});

test("reverse e rotate", () => {
  eqAll([
    ["⌽1 2 3", "3 2 1"],
    ["⌽2 3⍴⍳6", "3 2 1\n6 5 4"],
    ["⊖2 3⍴⍳6", "4 5 6\n1 2 3"],
    ["⌽5", "5"],
    ["1⌽1 2 3 4", "2 3 4 1"],
    ["¯1⌽1 2 3 4", "4 1 2 3"],
    ["5⌽1 2 3", "3 1 2"],
    ["1⊖2 3⍴⍳6", "4 5 6\n1 2 3"],
    ["0 1⌽2 3⍴⍳6", "1 2 3\n5 6 4"], // una rotazione per riga
  ]);
  assert.deepStrictEqual(shapeOf("3⌽⍬"), [0]);
});

test("transpose", () => {
  eqAll([
    ["⍉2 3⍴⍳6", "1 4\n2 5\n3 6"],
    ["⍉1 2 3", "1 2 3"],
    ["⍉5", "5"],
    ["2 1⍉2 3⍴⍳6", "1 4\n2 5\n3 6"],
    ["1 2⍉2 3⍴⍳6", "1 2 3\n4 5 6"],
    ["1 1⍉3 3⍴⍳9", "1 5 9"], // la diagonale
    ["⍴⍉2 3 4⍴0", "4 3 2"],
    ["⎕IO←0 ⋄ 1 0⍉2 3⍴⍳6", "0 3\n1 4\n2 5"], // con ⎕IO←0 gli assi si contano da 0
  ]);
});

test("transpose: se manca un asse è un RANK ERROR (verificato con Dyalog)", () => {
  assert.ok(session("1 3⍉2 3⍴⍳6").startsWith("RANK ERROR"));
  assert.ok(session("1 2 3⍉2 3⍴⍳6").startsWith("LENGTH ERROR"));
});

test("take", () => {
  eqAll([
    ["2↑1 2 3", "1 2"],
    ["¯2↑1 2 3", "2 3"],
    ["5↑1 2 3", "1 2 3 0 0"],
    ["¯5↑1 2 3", "0 0 1 2 3"],
    ["2↑'abc'", "ab"],
    ["5↑'ab'", "ab   "],
    ["3↑5", "5 0 0"],
    ["1 2↑2 3⍴⍳6", "1 2"],
    ["1 ¯2↑2 3⍴⍳6", "2 3"],
    ["3 3↑2 2⍴1", "1 1 0\n1 1 0\n0 0 0"],
  ]);
  assert.deepStrictEqual(shapeOf("0↑1 2 3"), [0]);
});

test("drop", () => {
  eqAll([
    ["1↓1 2 3", "2 3"],
    ["¯1↓1 2 3", "1 2"],
    ["1 1↓3 3⍴⍳9", "5 6\n8 9"],
    ["1 ¯1↓3 3⍴⍳9", "4 5\n7 8"],
    ["2↓'hello'", "llo"],
  ]);
  assert.deepStrictEqual(shapeOf("5↓1 2 3"), [0]);
});

test("take e drop: errori", () => {
  assert.ok(session("1.5↑1 2 3").startsWith("DOMAIN ERROR"));
  assert.ok(session("1 2↑1 2 3").startsWith("RANK ERROR")); // più numeri che assi (verificato con Dyalog)
  assert.ok(session("2 2↓1 2 3").startsWith("RANK ERROR"));
  assert.ok(session("(2 2⍴1)↑1 2 3").startsWith("RANK ERROR"));
});

test("take e drop con meno numeri che assi: gli altri assi restano interi", () => {
  eqAll([
    ["1↓2 3⍴⍳6", "4 5 6"], // verificato con Dyalog
    ["¯1↓2 3⍴⍳6", "1 2 3"],
    ["1↑2 3⍴⍳6", "1 2 3"], // da verificare
    ["¯1↑2 3⍴⍳6", "4 5 6"],
  ]);
});

test("mix e split", () => {
  eqAll([
    ["↑(1 2)(3 4)", "1 2\n3 4"],
    ["⍴↑(1 2)(3 4)", "2 2"],
    ["↑(1 2)(3 4 5)", "1 2 0\n3 4 5"], // si completa con il riempimento
    ["↑'ab' 'cde'", "ab \ncde"],
    ["↑1 2 3", "1 2 3"], // un array semplice non cambia
    ["≡↓1 2 3", "2"],
    ["≡↓2 3⍴⍳6", "2"],
  ]);
  assert.deepStrictEqual(toJs(valueOf("↓2 3⍴⍳6")), [[1, 2, 3], [4, 5, 6]]);
  assert.deepStrictEqual(shapeOf("↓2 3⍴⍳6"), [2]);
  assert.deepStrictEqual(toJs(valueOf("↑↓2 3⍴⍳6")), [1, 2, 3, 4, 5, 6]); // ↑ rimette insieme ciò che ↓ divide
});

test("replicate: a/x", () => {
  eqAll([
    ["1 0 1/1 2 3", "1 3"],
    ["2/1 2", "1 1 2 2"],
    ["1 2 3/'abc'", "abbccc"],
    ["0 1/1 2", "2"],
    ["1 ¯2 1/1 2 3", "1 0 0 3"], // un numero negativo inserisce riempimenti
    ["3/5", "5 5 5"],
    ["1 0 1/2 3⍴⍳6", "1 3\n4 6"],
    ["1 0 1⌿3 2⍴⍳6", "1 2\n5 6"],
    ["(2 3 4>2)/2 3 4", "3 4"], // filtrare con una condizione
  ]);
  assert.ok(session("1 1/1 2 3").startsWith("LENGTH ERROR"));
});

test("expand: a\\x", () => {
  eqAll([
    ["1 0 1\\1 2", "1 0 2"],
    ["1 0 1 0\\'ab'", "a b "],
    ["1 0 1\\5", "5 0 5"],
    ["1 0 1⍀2 3⍴⍳6", "1 2 3\n0 0 0\n4 5 6"],
  ]);
  assert.ok(session("1 1 1\\1 2").startsWith("LENGTH ERROR"));
  eqAll([["1 2\\1 2", "1 2 2"]]); // verificato con Dyalog: un numero n > 1 ripete l'elemento
  assert.ok(session("1 ¯1\\1 2").startsWith("DOMAIN ERROR"));
});
