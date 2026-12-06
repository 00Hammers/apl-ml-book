const { test, assert, eq, eqAll, session, toJs, valueOf, shapeOf } = require("./helpers");

test("depth ≡", () => {
  eqAll([
    ["≡5", "0"],
    ["≡1 2 3", "1"],
    ["≡'abc'", "1"],
    ["≡⍬", "1"],
    ["≡(1 2)(3 4)", "2"],
    ["≡⊂1 2 3", "2"],
    ["≡(1 2)(3 (4 5))", "¯3"], // da verificare: elementi di profondità diversa → segno negativo
    ["≡1 (2 3)", "¯2"],
  ]);
});

test("match ≡", () => {
  eqAll([
    ["1 2 3≡1 2 3", "1"],
    ["1 2 3≡1 2 4", "0"],
    ["5≡5", "1"],
    ["5≡,5", "0"], // la forma è diversa
    ["'a'≡'a'", "1"],
    ["'a'≡1", "0"],
    ["(1 2)(3)≡(1 2)(3)", "1"],
    ["(1 2)(3)≡(1 2)(4)", "0"],
    ["(2 2⍴⍳4)≡2 2⍴⍳4", "1"],
    ["(2 2⍴⍳4)≡⍳4", "0"],
    ["(0.1+0.2)≡0.3", "1"], // ⎕CT
    ["⎕CT←0 ⋄ (0.1+0.2)≡0.3", "0"],
    ["1 2≢1 2", "0"],
    ["1 2≢1 3", "1"],
  ]);
});

test("tally ≢", () => {
  eqAll([
    ["≢1 2 3", "3"],
    ["≢5", "1"],
    ["≢2 3⍴⍳6", "2"],
    ["≢⍬", "0"],
    ["≢'hello'", "5"],
    ["≢(1 2)(3 4)(5 6)", "3"],
  ]);
});

test("enclose ⊂ e first ⊃", () => {
  eqAll([
    ["≡⊂5", "0"], // uno scalare semplice resta com'è
    ["≢⊂1 2 3", "1"],
    ["⊃1 2 3", "1"],
    ["⊃⍬", "0"],
    ["⊃''", " "],
    ["⊃'abc'", "a"],
    ["⊃(1 2)(3 4)", "1 2"],
    ["⊃5", "5"],
  ]);
  assert.deepStrictEqual(shapeOf("⊂1 2 3"), []);
  assert.deepStrictEqual(toJs(valueOf("⊂1 2 3")), [1, 2, 3]);
});

test("pick i⊃x", () => {
  eqAll([
    ["2⊃10 20 30", "20"],
    ["2⊃(1 2)(3 4)", "3 4"],
    ["2 1⊃(1 2)(3 4)", "3"], // due passi: il secondo elemento, poi il primo
    ["(⊂2 1)⊃2 2⍴⍳4", "3"], // un passo con indici di riga e colonna
    ["⎕IO←0 ⋄ 2⊃10 20 30", "30"],
  ]);
  assert.ok(session("4⊃10 20 30").startsWith("INDEX ERROR"));
  assert.ok(session("1 2⊃10 20 30").startsWith("RANK ERROR")); // il secondo passo scende in uno scalare
  assert.ok(session("2 1⊃2 2⍴⍳4").startsWith("RANK ERROR")); // serve (⊂2 1) per una coppia di indici
});

test("nest ⊆", () => {
  eqAll([
    ["≡⊆1 2 3", "2"],
    ["≡⊆5", "0"],
    ["≡⊆(1 2)(3 4)", "2"], // già annidato: non cambia
  ]);
});

test("partition a⊆x", () => {
  assert.deepStrictEqual(toJs(valueOf("1 1 2 2⊆1 2 3 4")), [[1, 2], [3, 4]]);
  assert.deepStrictEqual(toJs(valueOf("1 0 1⊆1 2 3")), [[1], [3]]);
  assert.deepStrictEqual(toJs(valueOf("1 1 0 1⊆'abcd'")), [["a", "b"], ["d"]]);
  assert.deepStrictEqual(toJs(valueOf("2 1⊆1 2")), [[1, 2]]); // un nuovo gruppo comincia solo dove il numero cresce
  assert.deepStrictEqual(shapeOf("0 0⊆1 2"), [0]);
  assert.ok(session("1 ¯1⊆1 2").startsWith("DOMAIN ERROR"));
  assert.ok(session("1 1 1⊆1 2").startsWith("LENGTH ERROR"));
});

test("match tra array vuoti: devono essere dello stesso tipo (da verificare)", () => {
  eqAll([
    ["⍬≡⍬", "1"],
    ["''≡''", "1"],
    ["⍬≡''", "0"],
  ]);
});
