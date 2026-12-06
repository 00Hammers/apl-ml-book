const { test, assert, eq, eqAll, session, toJs, valueOf, shapeOf } = require("./helpers");

/* Il massimo scarto tra due array dello stesso aspetto, per confrontare i risultati di ⌹ */
const near = (expression, expected, tolerance = "1E¯10") => eq(`${tolerance}>⌈/|,(${expression})-${expected}`, "1");

test("decode a⊥b: da cifre in una base a numero", () => {
  eqAll([
    ["2⊥1 0 1", "5"],
    ["2⊥1 1 0 1", "13"],
    ["10⊥1 2 3", "123"],
    ["24 60 60⊥1 2 3", "3723"], // una base per cifra
    ["2⊥1", "1"],
    ["2⊥2 2⍴1 0 1 1", "3 1"], // sul primo asse
    ["16⊥1 15", "31"],
  ]);
  assert.ok(session("2 2⊥1 0 1").startsWith("LENGTH ERROR"));
  assert.ok(session("2⊥'a'").startsWith("DOMAIN ERROR"));
});

test("encode a⊤b: da numero a cifre in una base", () => {
  eqAll([
    ["2 2 2⊤5", "1 0 1"],
    ["24 60 60⊤3723", "1 2 3"],
    ["10⊤123", "3"],
    ["10 10 10⊤123", "1 2 3"],
    ["0 10⊤123", "12 3"], // una base 0 prende tutto il resto
    ["2 2⊤5 6", "0 1\n1 0"], // una riga per base
    ["10 10⊤¯5", "9 5"],
    ["2⊥2 2 2⊤5", "5"], // ⊥ e ⊤ sono una l'inversa dell'altra
    ["2 2 2⊤⍳4", "0 0 0 1\n0 1 1 0\n1 0 1 0"], // 1 2 3 4 in binario, una riga per cifra
  ]);
  assert.deepStrictEqual(shapeOf("2 2 2⊤⍳4"), [3, 4]);
});

test("⌹ monadico: l'inversa di una matrice", () => {
  near("(⌹2 2⍴2 0 0 4)", "2 2⍴0.5 0 0 0.25");
  near("(⌹2 2⍴1 2 3 4)", "2 2⍴¯2 1 1.5 ¯0.5");
  near("m+.×⌹m←3 3⍴2 1 1 1 3 2 1 0 0", "(⍳3)∘.=⍳3");
  near("(⌹m)+.×m←3 3⍴2 1 1 1 3 2 1 0 0", "(⍳3)∘.=⍳3");
  eq("m←3 3⍴2 1 1 1 3 2 1 0 4 ⋄ 1E¯10>⌈/|,(⌹⌹m)-m", "1"); // l'inversa dell'inversa
  eqAll([["⌹4", "0.25"], ["⌹¯2", "¯0.5"]]);
});

test("⌹ monadico: matrici non quadrate (pseudo-inversa) e matrici singolari", () => {
  assert.deepStrictEqual(shapeOf("⌹3 2⍴1 0 0 1 0 0"), [2, 3]);
  near("⌹3 2⍴1 0 0 1 0 0", "2 3⍴1 0 0 0 1 0");
  near("(⌹a)+.×a←3 2⍴1 2 3 4 5 6", "2 2⍴1 0 0 1");
  assert.ok(session("⌹2 2⍴1 2 2 4").startsWith("DOMAIN ERROR")); // righe dipendenti
  assert.ok(session("⌹3 3⍴0").startsWith("DOMAIN ERROR"));
  near(",⌹1 2 3", "(1 2 3)÷14"); // un vettore è una colonna: la sua pseudo-inversa (verificato con Dyalog)
  assert.ok(session("⌹2 2⍴'abcd'").startsWith("DOMAIN ERROR"));
});

test("⌹ diadico: b⌹A risolve A x = b", () => {
  near("1 2⌹2 2⍴2 0 0 4", "0.5 0.5");
  near("(2 1⍴5 6)⌹2 2⍴2 0 0 4", "2 1⍴2.5 1.5");
  near("3 5⌹2 2⍴1 1 1 ¯1", "4 ¯1"); // x+y=3, x-y=5
  assert.deepStrictEqual(shapeOf("(2 2⍴1 0 0 1)⌹2 2⍴2 0 0 4"), [2, 2]);
  assert.deepStrictEqual(shapeOf("1 2⌹2 2⍴2 0 0 4"), [2]);
  assert.ok(session("1 2 3⌹2 2⍴1 0 0 1").startsWith("LENGTH ERROR"));
});

test("⌹ diadico: minimi quadrati (la regressione lineare)", () => {
  const data = "x←1 2 3 4 5 ⋄ X←(5 1⍴1),⍪x ⋄ ";
  eq(data + "y←1+2×x ⋄ 1E¯10>⌈/|(y⌹X)-1 2", "1"); // una retta esatta: intercetta 1, pendenza 2
  // con del rumore: coincide con le equazioni normali (XᵀX)⁻¹ Xᵀ y
  eq(data + "y←3 5.1 6.9 9.1 11 ⋄ 1E¯9>⌈/|(y⌹X)-(⌹(⍉X)+.×X)+.×(⍉X)+.×y", "1");
  eq(data + "y←2 4.1 5.9 8.2 9.8 ⋄ w←y⌹X ⋄ ⍴w", "2");
  // la somma degli errori ai minimi quadrati è zero se c'è l'intercetta
  eq(data + "y←3 5.1 6.9 9.1 11 ⋄ 1E¯9>|+/y-X+.×y⌹X", "1");
});

test("⌹ diadico: meno equazioni che incognite è un LENGTH ERROR (verificato con Dyalog)", () => {
  assert.ok(session("(,2)⌹1 2⍴1 1").startsWith("LENGTH ERROR"));
  near("⌹1 2⍴1 3", "(2 1⍴1 3)÷10"); // ma ⌹ monadico dà la pseudo-inversa di norma minima
});
