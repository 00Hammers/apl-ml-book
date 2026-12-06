const { test, assert, apl, eq, eqAll, session } = require("./helpers");

test("numeri: interi, negativi, decimali", () => {
  eqAll([
    ["0", "0"],
    ["-0", "0"],
    ["42", "42"],
    ["¯7", "¯7"],
    ["3.14", "3.14"],
    ["¯0.5", "¯0.5"],
    ["0.1+0.2", "0.3"],
    ["100×1.1", "110"],
    ["1 ¯2.5 3E10", "1 ¯2.5 3E10"], // oltre 2³¹-1 è un float: 11 cifre > ⎕PP (verificato con Dyalog)
    ["123456789.123", "123456789.1"],
    ["÷3 7", "0.3333333333 0.1428571429"],
  ]);
});

test("numeri grandi e piccoli: notazione scientifica", () => {
  eqAll([
    ["1E10", "1E10"], // verificati con Dyalog: gli interi grandi sono float e seguono ⎕PP
    ["1E15", "1E15"],
    ["1E18", "1E18"],
    ["2*62", "4.611686018E18"],
    ["2*63", "9.223372037E18"],
    ["2*100", "1.2676506E30"],
    ["1.5E300", "1.5E300"],
    ["¯1.5E300", "¯1.5E300"],
    ["1E¯5", "0.00001"],
    ["1E¯6", "0.000001"],
    ["1E¯7", "1E¯7"],
    ["1.5E¯10", "1.5E¯10"],
    ["12345678901.5", "1.23456789E10"],
  ]);
});

test("⎕PP: cifre significative", () => {
  eqAll([
    ["⎕PP←3 ⋄ ○1", "3.14"],
    ["⎕PP←5 ⋄ ○1", "3.1416"],
    ["⎕PP←17 ⋄ ○1", "3.141592653589793"], // da 17 in su: la forma più corta che si rilegge uguale
    ["⎕PP←17 ⋄ ÷3", "0.3333333333333333"],
    ["⎕PP←34 ⋄ ○1", "3.141592653589793"],
    ["⎕PP←3 ⋄ 123456", "123456"], // gli interi non si arrotondano
    ["⎕PP←3 ⋄ 1234.5", "1.23E3"],
    ["⎕PP←2 ⋄ 0.151", "0.15"],
  ]);
});

test("caratteri e stringhe", () => {
  eqAll([
    ["'hello'", "hello"],
    ["'it''s'", "it's"],
    ["'a'", "a"],
    ["1 'a' 2", "1 a 2"],
    ["'x' 1", "x 1"],
    ["'x' 'y'", "xy"],
  ]);
});

test("vettori vuoti: una riga vuota", () => {
  const output = (source) => new apl.Interpreter().run(source).output;
  assert.strictEqual(output("⍬"), "\n");
  assert.strictEqual(output("''"), "\n");
  assert.strictEqual(output("⍳0"), "\n");
});

test("matrici numeriche: colonne allineate sul punto decimale", () => {
  eqAll([
    // verificati con Dyalog: il 4 sta sotto l'unità di 22.5 e le righe sono riempite di spazi in coda
    ["2 2⍴1 22.5 333 4", "  1 22.5\n333  4  "],
    ["3 2⍴1.5 2 ¯3.25 4 100 0.5", "  1.5  2  \n ¯3.25 4  \n100    0.5"],
    ["3 1⍴0.5 10 ¯2.25", " 0.5 \n10   \n¯2.25"],
    ["2 2⍴¯1 2 3 ¯4", "¯1  2\n 3 ¯4"],
    ["3 3⍴⍳9", "1 2 3\n4 5 6\n7 8 9"],
    ["2 3⍴10 200 3 4 5 6000", "10 200    3\n 4   5 6000"],
    ["1 3⍴1 2 3", "1 2 3"],
    ["3 1⍴1 2 3", "1\n2\n3"],
  ]);
});

test("matrici: se una colonna ha un numero in notazione E, tutta la colonna la usa", () => {
  // verificato con Dyalog: stessi decimali nella mantissa, allineamento a sinistra
  eq("2 2⍴1E¯7 1 22 3", "1.0E¯7 1\n2.2E1  3");
});

test("matrici di testo: senza spazi tra le colonne", () => {
  eqAll([
    ["2 3⍴'abcdef'", "abc\ndef"],
    ["3 1⍴'xyz'", "x\ny\nz"],
  ]);
});

test("rango 3 e 4: piani separati da (rango - 2) righe di spazi, larghe come le righe (verificato)", () => {
  eqAll([
    ["2 2 2⍴⍳8", "1 2\n3 4\n   \n5 6\n7 8"],
    ["2 1 2⍴⍳4", "1 2\n   \n3 4"],
    ["2 2 1 2⍴⍳8", "1 2\n   \n3 4\n   \n   \n5 6\n   \n7 8"],
  ]);
});

test("rango 3: le colonne hanno la stessa larghezza in tutti i piani (da verificare)", () => {
  eq("2 1 2⍴1 2 3 100", "1   2\n     \n3 100");
});

test("⎕PW (minimo 42): i vettori lunghi vanno a capo, con rientro di 6 spazi", () => {
  eq("⎕PW←42 ⋄ ⍳20", "1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17\n      18 19 20");
  eq("⎕PW←42 ⋄ 60⍴'abcdefghij'", "abcdefghijabcdefghijabcdefghijabcdefghijab\n      cdefghijabcdefghij");
});

test("⎕PW: le matrici larghe si spezzano in gruppi di colonne, con una riga vuota in mezzo (verificato)", () => {
  eq("⎕PW←42 ⋄ 2 16⍴⍳32", [
    " 1  2  3  4  5  6  7  8  9 10 11 12 13 14",
    "17 18 19 20 21 22 23 24 25 26 27 28 29 30",
    "",
    "      15 16",
    "      31 32",
  ].join("\n"));
});

test("array con un asse vuoto (verificato con Dyalog)", () => {
  const raw = (source) => new apl.Interpreter().run(source).output;
  assert.strictEqual(raw("0 3⍴0"), ""); // nessuna riga: nessun output
  assert.strictEqual(raw("3 0⍴0"), "\n\n\n"); // tre righe vuote
  assert.strictEqual(raw("⍬"), "\n"); // un vettore vuoto: una riga vuota
  assert.strictEqual(raw("2 0 3⍴0"), "     \n"); // due piani vuoti: una riga di spazi larga come 3 colonne
  assert.strictEqual(raw("0 2 3⍴0"), "");
  assert.strictEqual(raw("2 0⍴''"), "\n\n");
});

