const { test, assert, apl, eq, eqAll, session, toJs, valueOf, shapeOf } = require("./helpers");

test("riduzione: da destra a sinistra", () => {
  eqAll([
    ["+/1 2 3 4", "10"],
    ["×/1 2 3 4", "24"],
    ["-/1 2 3 4", "¯2"], // 1-(2-(3-4))
    ["÷/2 4 8", "4"], // 2÷(4÷8)
    ["⌈/3 1 4 1 5", "5"],
    ["⌊/3 1 4 1 5", "1"],
    ["∧/1 1 0", "0"],
    ["∨/0 0 1", "1"],
    ["=/1 1 1", "1"],
    ["+/5", "5"],
    ["+/,5", "5"],
  ]);
});

test("riduzione di un vettore vuoto: l'elemento neutro", () => {
  eqAll([
    ["+/⍬", "0"],
    ["×/⍬", "1"],
    ["-/⍬", "0"],
    ["⌈/⍬", "¯1.797693135E308"],
    ["⌊/⍬", "1.797693135E308"],
    ["∧/⍬", "1"],
    ["∨/⍬", "0"],
  ]);
  assert.deepStrictEqual(shapeOf(",/⍬"), []); // verificato con Dyalog: è uno scalare (che contiene ⍬)
  assert.ok(session("⍟/⍬").startsWith("DOMAIN ERROR"));
});

test("riduzione di array di rango maggiore: / sull'ultimo asse, ⌿ sul primo", () => {
  eqAll([
    ["+/2 3⍴⍳6", "6 15"],
    ["+⌿2 3⍴⍳6", "5 7 9"],
    ["⌈/2 3⍴5 1 3 2 8 4", "5 8"],
    ["+/2 2 2⍴⍳8", " 3  7\n11 15"],
    ["+/0 3⍴0", ""], // nessuna riga: nessun output
  ]);
});

test("riduzione a finestre: n f/ x", () => {
  eqAll([
    ["2 +/1 2 3 4", "3 5 7"],
    ["3 +/1 2 3 4 5", "6 9 12"],
    ["2 -/1 2 4 8", "¯1 ¯2 ¯4"],
    ["¯2 -/1 2 4 8", "1 2 4"], // finestre rovesciate
    ["1 +/1 2 3", "1 2 3"],
    ["2 +/2 3⍴⍳6", "3  5\n9 11"],
  ]);
});

test("scansione", () => {
  eqAll([
    ["+\\1 2 3 4", "1 3 6 10"],
    ["×\\1 2 3 4", "1 2 6 24"],
    ["-\\1 2 3", "1 ¯1 2"], // ogni risultato è la riduzione del prefisso
    ["⌈\\3 1 4 1 5", "3 3 4 4 5"],
    ["+\\5", "5"],
    ["+\\2 3⍴⍳6", "1 3  6\n4 9 15"],
    ["+⍀2 3⍴⍳6", "1 2 3\n5 7 9"],
  ]);
  assert.deepStrictEqual(shapeOf("+\\⍬"), [0]);
});

test("each", () => {
  eqAll([
    ["-¨1 2 3", "¯1 ¯2 ¯3"],
    ["1 2 3+¨4 5 6", "5 7 9"],
    ["1 2 3+¨4", "5 6 7"],
    ["+/¨1 2", "1 2"],
  ]);
  assert.deepStrictEqual(toJs(valueOf("⍴¨(1 2)(3 4 5)")), [[2], [3]]);
  assert.deepStrictEqual(toJs(valueOf("+/¨(1 2)(3 4 5)")), [3, 12]);
  assert.ok(session("1 2 3+¨4 5").startsWith("LENGTH ERROR"));
});

test("commute", () => {
  eqAll([
    ["-⍨5", "0"],
    ["3-⍨10", "7"], // a f⍨ b vale b f a
    ["÷⍨2 4", "1 1"],
    ["2*⍨3", "9"],
  ]);
});

test("prodotto esterno", () => {
  eqAll([
    ["1 2 3∘.×1 2 3", "1 2 3\n2 4 6\n3 6 9"],
    ["1 2∘.+10 20 30", "11 21 31\n12 22 32"],
    ["(⍳3)∘.=⍳3", "1 0 0\n0 1 0\n0 0 1"],
    ["2∘.×3", "6"],
    ["⍴1 2∘.+3 4 5", "2 3"],
    ["⍴(2 2⍴0)∘.+3 4 5", "2 2 3"],
  ]);
});

test("prodotto interno: +.× è il prodotto tra matrici", () => {
  eqAll([
    ["1 2 3+.×4 5 6", "32"],
    ["(2 2⍴1 2 3 4)+.×2 2⍴5 6 7 8", "19 22\n43 50"],
    ["(2 3⍴⍳6)+.×3 2⍴⍳6", "22 28\n49 64"],
    ["(2 3⍴⍳6)+.×1 1 1", "6 15"],
    ["1 1+.×2 2⍴⍳4", "4 6"],
    ["2+.×1 2 3", "12"],
    ["1 2 3∧.=1 2 3", "1"],
    ["1 2 3⌈.+4 5 6", "9"],
    ["(2 2⍴1 0 0 1)+.×2 2⍴5 6 7 8", "5 6\n7 8"], // la matrice identità
  ]);
  assert.deepStrictEqual(shapeOf("1 2 3+.×4 5 6"), []); // il risultato è uno scalare
  assert.deepStrictEqual(shapeOf("(2 3⍴0)+.×3 4⍴0"), [2, 4]);
  eq("1 2 3+.×4 5", "LENGTH ERROR\n      1 2 3+.×4 5\n            ∧");
});

test("errori dentro un operatore: il segno ∧ punta alla funzione (verificato con Dyalog)", () => {
  eq("⍟/⍬", "DOMAIN ERROR\n      ⍟/⍬\n      ∧");
  eq("1 2 3+¨4 5", "LENGTH ERROR: Mismatched left and right argument shapes\n      1 2 3+¨4 5\n           ∧");
  eq("+/", "+/"); // una funzione derivata da sola si mostra (verificato con Dyalog)
});

test("negli errori la riga è rinormalizzata, come in Dyalog (spazi solo tra valori vicini)", () => {
  eq("5 +/1 2 3", "LENGTH ERROR\n      5+/1 2 3\n       ∧"); // verificato con Dyalog
  eq("1 2 3 +¨ 4 5", "LENGTH ERROR: Mismatched left and right argument shapes\n      1 2 3+¨4 5\n           ∧");
  eq("1  ÷  0", "DOMAIN ERROR: Divide by zero\n      1÷0\n       ∧");
  eq("1 ⋄ 2 ÷ 0", "1\nDOMAIN ERROR: Divide by zero\n      1 ⋄ 2÷0\n           ∧"); // spazi attorno a ⋄: da verificare
});

test("idiomi che ci serviranno nel machine learning", () => {
  eqAll([
    ["(+/1 2 3 4)÷≢1 2 3 4", "2.5"], // media
    ["+/⍳100", "5050"],
    ["×/⍳10", "3628800"],
    ["(+/3 4*2)*0.5", "5"], // norma
    ["+/(1 2 3-2)*2", "2"], // somma degli scarti al quadrato
    ["⌈/(2 3⍴⍳6)", "3 6"],
    ["+/(⍳4)×⍳4", "30"], // somma dei quadrati
  ]);
});
