const { test, assert, apl, session } = require("./helpers");

/* L'output grezzo, compresi gli spazi in coda (che contano: gli array annidati ne hanno) */
const raw = (source) => {
  const interpreter = new apl.Interpreter();
  const { output, error } = interpreter.run(source);
  return error ? error : output;
};
const same = (source, expected) => assert.strictEqual(raw(source), expected + "\n", source);

test("array annidati, verificato con Dyalog: un array tra altri elementi ha un margine per lato", () => {
  same("(1 2) 3", " 1 2  3");
  same("1 (2 3) 4", "1  2 3  4");
  same("(1 2)(3 4)", " 1 2  3 4 "); // anche in coda
  same("'abc' 1", " abc  1");
  same("(1 2)(3 4)+10", " 11 12  13 14 ");
});

test("array annidati, verificato con Dyalog: vettori vuoti annidati", () => {
  same("⍸5", " ".repeat(10)); // cinque vettori vuoti, due spazi ciascuno
  same("⍸3", " ".repeat(6));
  same("1 2⊂1 2", " 1    2 "); // [1] [] [2]
  same("1 0⊂1 2 3", " 1 2 3 ");
});

test("array annidati: scalari racchiusi e livelli multipli", () => {
  same("⊂1 2 3", " 1 2 3 ");
  same("⊂⊂1 2", "  1 2  "); // un margine per livello
  same("1 (1 (2 3)) 4", "1  1  2 3   4");
  same("⍳¨1 2 3", " 1  1 2  1 2 3 ");
  same("⍬ 1", "   1");
  same("'ab' 'cd'", " ab  cd ");
  same("'a' 'bc'", "a  bc "); // un carattere semplice e un testo: il testo ha i margini
});

test("array annidati: elementi che sono matrici (da verificare con Dyalog)", () => {
  same("⊂2 3⍴⍳6", " 1 2 3 \n 4 5 6 ");
  same("(2 2⍴⍳4)(1 2)", " 1 2  1 2 \n 3 4      "); // gli elementi più bassi si allineano in alto
  same("1 (2 2⍴⍳4)", "1  1 2 \n   3 4 ");
});

test("array annidati: matrici di elementi annidati (da verificare con Dyalog)", () => {
  same("2 2⍴(1 2)(3 4)(5 6)(7 8)", " 1 2  3 4 \n 5 6  7 8 ");
  same("2 2⍴1 (2 3) 'abc' 4", "    1 2 3 \n abc     4");
});

test("array annidati: i numeri semplici si formattano come sempre", () => {
  same("(1.5 2)(3 4.25)", " 1.5 2  3 4.25 ");
  same("⎕PP←3 ⋄ (○1 2)(3 4)", " 3.14 6.28  3 4 "); // ⎕PP vale anche dentro
});

test("array annidati: vanno a capo a ⎕PW, un elemento intero alla volta (da verificare con Dyalog)", () => {
  const out = raw("⎕PW←42 ⋄ ⍳¨⍳8").split("\n");
  assert.ok(out.length > 2);
  assert.ok(out.every((line) => line.length <= 42), "righe troppo lunghe");
  assert.ok(out.slice(1, -1).every((line) => line.startsWith("      ")), "le righe di continuazione sono rientrate di 6");
});

test("array annidati: servono anche a ⍕ e al risultato di funzioni", () => {
  same("⍴⍕(1 2)(3 4)", "10");
  same("{⍵,⊂⍵}1 2", "1 2  1 2 ");
  same("⊂'abc'", " abc ");
  same("(⊂'abc'),1", " abc  1");
});
