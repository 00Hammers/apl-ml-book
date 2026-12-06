const { test, assert, eq, eqAll, session, toJs, valueOf, shapeOf } = require("./helpers");

test("membership ∊", () => {
  eqAll([
    ["2 3∊1 2", "1 0"],
    ["'b'∊'abc'", "1"],
    ["'abc'∊'cb'", "0 1 1"],
    ["(2 2⍴1 2 3 4)∊2 3", "0 1\n1 0"],
    ["1 2∊⍬", "0 0"],
    ["(0.1+0.2)∊0.3", "1"],
  ]);
});

test("enlist ∊", () => {
  assert.deepStrictEqual(toJs(valueOf("∊(1 2)(3 (4 5))")), [1, 2, 3, 4, 5]);
  assert.deepStrictEqual(shapeOf("∊5"), [1]);
  eq("∊2 2⍴⍳4", "1 2 3 4");
});

test("index of a⍳b", () => {
  eqAll([
    ["10 20 30⍳20 40 10", "2 4 1"], // 4 = non trovato (lunghezza + ⎕IO)
    ["10 20 30⍳20", "2"],
    ["'abc'⍳'cab'", "3 1 2"],
    ["1 2 3⍳2 2⍴3 1 4 2", "3 1\n4 2"],
    ["⎕IO←0 ⋄ 10 20 30⍳20 40 10", "1 3 0"],
  ]);
  assert.ok(session("5⍳5").startsWith("RANK ERROR"));
});

test("without a~b", () => {
  eqAll([
    ["1 2 3 4~2 3", "1 4"],
    ["'hello'~'l'", "heo"],
    ["1 2 3~⍬", "1 2 3"],
    ["1 2 3~1 2 3", ""],
  ]);
  assert.deepStrictEqual(shapeOf("1 2 3~1 2 3"), [0]);
});

test("grade ⍋ ⍒", () => {
  eqAll([
    ["⍋3 1 2", "2 3 1"],
    ["⍒3 1 2", "1 3 2"],
    ["⍋5 5 1", "3 1 2"], // stabile
    ["⍒5 5 1", "1 2 3"], // stabile anche in discesa
    ["⍋'cab'", "2 3 1"],
    ["⍋3 2⍴3 1 1 2 3 0", "2 3 1"], // le righe si ordinano per la prima colonna, poi per la seconda
    ["⎕IO←0 ⋄ ⍋3 1 2", "1 2 0"],
    ["(⊂⍋3 1 2)⌷3 1 2", "1 2 3"],
  ]);
  assert.deepStrictEqual(shapeOf("⍋⍬"), [0]);
  eqAll([
    ["⍋1 'a'", "1 2"], // i numeri vengono prima dei caratteri (verificato con Dyalog)
    ["⍋'a' 1", "2 1"],
  ]);
  assert.ok(session("⍋(1 2)(3)").startsWith("DOMAIN ERROR"));
  assert.ok(session("⍋5").startsWith("RANK ERROR"));
});

test("where ⍸", () => {
  eqAll([
    ["⍸0 1 0 1", "2 4"],
    ["⍸1 0 2", "1 3 3"], // un numero maggiore di 1 ripete la posizione
    ["⎕IO←0 ⋄ ⍸0 1 0 1", "1 3"],
  ]);
  assert.deepStrictEqual(toJs(valueOf("⍸2 2⍴1 0 0 1")), [[1, 1], [2, 2]]);
  assert.deepStrictEqual(shapeOf("⍸0 0"), [0]);
  eq("⍸1 ¯1", "DOMAIN ERROR: Where right argument must be non-negative\n      ⍸1 ¯1\n      ∧");
  assert.deepStrictEqual(shapeOf("⍸5"), [5]); // verificato con Dyalog: 5 copie del vettore vuoto
  assert.deepStrictEqual(toJs(valueOf("⍸2")), [[], []]);
});

test("index ⌷", () => {
  eqAll([
    ["2⌷10 20 30", "20"],
    ["2 1⌷2 2⍴⍳4", "3"], // un indice per asse
    ["2⌷2 3⍴⍳6", "4 5 6"], // gli assi non nominati restano interi
    ["(⊂1 2)⌷10 20 30", "10 20"],
    ["(⊂2 1 2)⌷10 20 30", "20 10 20"],
    ["⎕IO←0 ⋄ 2⌷10 20 30", "30"],
  ]);
  eq("4⌷1 2 3", "INDEX ERROR\n      4⌷1 2 3\n       ∧");
  assert.ok(session("0⌷1 2 3").startsWith("INDEX ERROR"));
  assert.ok(session("1.5⌷1 2 3").startsWith("DOMAIN ERROR"));
  assert.ok(session("1 2⌷1 2 3").startsWith("LENGTH ERROR"));
});

test("⍳ con un vettore: le coordinate", () => {
  assert.deepStrictEqual(shapeOf("⍳2 3"), [2, 3]);
  assert.deepStrictEqual(toJs(valueOf("⍳2 2")), [[1, 1], [1, 2], [2, 1], [2, 2]]);
  assert.deepStrictEqual(toJs(valueOf("⎕IO←0 ⋄ ⍳2")), [0, 1]);
  assert.deepStrictEqual(shapeOf("⍳,3"), [3]);
  assert.ok(session("⍳2 2⍴0").startsWith("RANK ERROR"));
});

test("idiomi: ordinare, filtrare, cercare", () => {
  eqAll([
    ["x←3 1 2 ⋄ (⊂⍋x)⌷x", "1 2 3"], // ordinare
    ["x←5 2 8 1 ⋄ (x>2)/x", "5 8"],
    ["x←5 2 8 1 ⋄ ⍸x>2", "1 3"],
    ["x←5 2 8 1 ⋄ x⍳⌈/x", "3"], // posizione del massimo
    ["x←5 2 8 1 ⋄ (⊂⍒x)⌷x", "8 5 2 1"],
    ["+/(⍳5)∊2 3", "2"],
  ]);
});
