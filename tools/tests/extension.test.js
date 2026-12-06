const { test, assert, session, eqAll, toJs, valueOf, shapeOf } = require("./helpers");

test("⍴ monadico: la forma", () => {
  eqAll([
    ["⍴1 2 3", "3"],
    ["⍴2 3⍴⍳6", "2 3"],
    ["⍴⍴2 3⍴⍳6", "2"],
    ["⍴⍴5", "0"], // uno scalare ha rango 0
    ["⍴⍬", "0"],
    ["⍴'hello'", "5"],
  ]);
  assert.deepStrictEqual(shapeOf("⍴5"), [0]); // la forma di uno scalare è un vettore vuoto
});

test("⍴ diadico: rimodellare, ripetendo gli elementi", () => {
  eqAll([
    ["5⍴1 2", "1 2 1 2 1"],
    ["3⍴7", "7 7 7"],
    ["2 3⍴⍳6", "1 2 3\n4 5 6"],
    ["2 3⍴1 2", "1 2 1\n2 1 2"],
    ["2 2⍴'abcd'", "ab\ncd"],
    ["⍴2 3 4⍴0", "2 3 4"],
  ]);
  assert.deepStrictEqual(shapeOf("0⍴5"), [0]);
  assert.deepStrictEqual(toJs(valueOf("3⍴⍬")), [0, 0, 0]); // da un array vuoto: zeri
  assert.deepStrictEqual(toJs(valueOf("3⍴''")), [" ", " ", " "]); // ...o spazi, se di testo
});

test("⍴: errori sugli argomenti", () => {
  for (const [source, kind] of [
    ["¯1⍴5", "DOMAIN ERROR"],
    ["1.5⍴5", "DOMAIN ERROR"],
    ["'a'⍴1", "DOMAIN ERROR"],
    ["(2 2⍴1)⍴5", "RANK ERROR"],
  ]) {
    assert.ok(session(source).startsWith(kind), `${source} → ${session(source)}`);
  }
});

test("⍳: indici, con ⎕IO", () => {
  eqAll([
    ["⍳5", "1 2 3 4 5"],
    ["⍳1", "1"],
    ["⎕IO←0 ⋄ ⍳5", "0 1 2 3 4"],
    ["⍳3.00000000000001", "1 2 3"], // entro ⎕CT
  ]);
  assert.deepStrictEqual(shapeOf("⍳0"), [0]);
});

test("⍳: errori", () => {
  assert.ok(session("⍳¯1").startsWith("DOMAIN ERROR"));
  assert.ok(session("⍳2.5").startsWith("DOMAIN ERROR"));
  assert.ok(session("⍳'a'").startsWith("DOMAIN ERROR"));
  assert.ok(session("⍳1 2 3⍴0").startsWith("RANK ERROR"));
});

test("estensione scalare: uno scalare si abbina a ogni elemento", () => {
  eqAll([
    ["10×1 2 3", "10 20 30"],
    ["1 2 3×10", "10 20 30"],
    ["(2 2⍴1 2 3 4)+10", "11 12\n13 14"],
    ["10-(2 2⍴1 2 3 4)", "9 8\n7 6"],
    ["2 3⍴⍳6", "1 2 3\n4 5 6"],
    ["(2 3⍴⍳6)×2 3⍴⍳6", " 1  4  9\n16 25 36"],
  ]);
});

test("estensione dei vettori di un elemento (singleton)", () => {
  eqAll([
    ["(1⍴5)+1 2 3", "6 7 8"],
    ["1 2 3+1⍴5", "6 7 8"],
  ]);
  eqAll([["(1 1⍴5)+1 2 3", "6 7 8"]]); // verificato con Dyalog: vale per qualunque rango
  assert.deepStrictEqual(shapeOf("(1 1⍴5)+1 2 3"), [3]);
  assert.deepStrictEqual(shapeOf("(1⍴5)+7"), [1]); // se lo sono entrambi, vince il rango maggiore
  assert.deepStrictEqual(shapeOf("5+1⍴7"), [1]);
  assert.deepStrictEqual(shapeOf("(1 1⍴5)+7"), [1, 1]);
});

test("argomenti vuoti", () => {
  assert.deepStrictEqual(shapeOf("⍬+1"), [0]);
  assert.deepStrictEqual(shapeOf("1+⍬"), [0]);
  assert.deepStrictEqual(shapeOf("⍬+⍬"), [0]);
  assert.deepStrictEqual(shapeOf("-⍬"), [0]);
  assert.deepStrictEqual(shapeOf("(0 3⍴1)+1"), [0, 3]);
  assert.ok(session("1 2+⍬").startsWith("LENGTH ERROR"));
});

test("forme incompatibili: LENGTH ERROR e RANK ERROR, col messaggio e il segno ∧", () => {
  eqAll([
    ["1 2 3+4 5", "LENGTH ERROR: Mismatched left and right argument shapes\n      1 2 3+4 5\n           ∧"],
    ["(2 3⍴⍳6)+2 2⍴⍳4", "LENGTH ERROR: Mismatched left and right argument shapes\n      (2 3⍴⍳6)+2 2⍴⍳4\n              ∧"],
    ["1 2 3+2 2⍴⍳4", "RANK ERROR: Mismatched left and right argument ranks\n      1 2 3+2 2⍴⍳4\n           ∧"],
  ]);
});

test("elementi annidati: la funzione scende dentro (pervasione)", () => {
  assert.deepStrictEqual(toJs(valueOf("((1 2) 3)+10")), [[11, 12], 13]);
  assert.deepStrictEqual(toJs(valueOf("-(1 2) 3")), [[-1, -2], -3]);
  assert.deepStrictEqual(toJs(valueOf("((1 2) 3)+(10 20) 30")), [[11, 22], 33]);
  assert.deepStrictEqual(toJs(valueOf("(1 2) 3+10")), [[11, 12], 13]); // la strand lega più forte delle funzioni
  assert.deepStrictEqual(toJs(valueOf("((1 2) (3 4))×2")), [[2, 4], [6, 8]]);
  assert.deepStrictEqual(toJs(valueOf("(1 (2 3))+(4 5) 6")), [[5, 6], [8, 9]]); // 1+4 5 → 5 6 ; (2 3)+6 → 8 9
});

test("elementi annidati: forme diverse, errore dentro", () => {
  assert.ok(session("((1 2) 3)+(1 2 3) 4").startsWith("LENGTH ERROR"));
  assert.ok(session("(1 2 3)+(1 2) 3").startsWith("LENGTH ERROR"));
});

test("strand: forme ed elementi", () => {
  assert.deepStrictEqual(shapeOf("1 2 3"), [3]);
  assert.deepStrictEqual(toJs(valueOf("1 'a' 2")), [1, "a", 2]);
  assert.deepStrictEqual(toJs(valueOf("'a' 'b'")), ["a", "b"]); // due caratteri: un vettore di testo
  assert.deepStrictEqual(toJs(valueOf("(1 2) 3")), [[1, 2], 3]);
  assert.deepStrictEqual(toJs(valueOf("(3) 4")), [3, 4]); // (3) è uno scalare: niente annidamento
  assert.deepStrictEqual(shapeOf("'abc' 1"), [2]);
  assert.deepStrictEqual(toJs(valueOf("'abc' 1"))[0], ["a", "b", "c"]);
});
