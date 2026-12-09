const { test, assert, eq, eqAll, session, shapeOf } = require("./helpers");

/* Un asse [k] dà lo stesso risultato della versione "di default" della funzione. */
const m = "m←2 3⍴⍳6 ⋄ ";
const same = (axisForm, plain) => assert.strictEqual(session(m + axisForm), session(m + plain), `${axisForm} ≢ ${plain}`);

test("enclose ⊂[k], verificato con Dyalog", () => {
  eq("⊂[1]2 3⍴⍳6", " 1 4  2 5  3 6 "); // le colonne
  eq("⊂[2]2 3⍴⍳6", " 1 2 3  4 5 6 "); // le righe
});

test("riduzione e scansione con un asse", () => {
  same("+/[1]m", "+⌿m");
  same("+/[2]m", "+/m");
  same("+\\[1]m", "+⍀m");
  same("+\\[2]m", "+\\m");
  same("+⌿[2]m", "+/m"); // con l'asse esplicito ⌿ e / sono lo stesso
  same("⌈/[1]m", "⌈⌿m");
  eqAll([
    ["+/[1]2 3⍴⍳6", "5 7 9"],
    ["+/[2]2 3⍴⍳6", "6 15"],
    ["+/[2]2 3 4⍴⍳24", "15 18 21 24\n51 54 57 60"], // somma sulle 3 righe di ogni piano
    ["⍴+/[2]2 3 4⍴⍳24", "2 4"],
    ["2+/[2]2 3⍴⍳6", "3  5\n9 11"], // riduzione a finestre
  ]);
});

test("reverse e rotate con un asse", () => {
  same("⌽[1]m", "⊖m");
  same("⌽[2]m", "⌽m");
  same("⊖[2]m", "⌽m");
  same("1⌽[1]m", "1⊖m");
  same("1⌽[2]m", "1⌽m");
  eq("⍴⌽[2]2 3 4⍴⍳24", "2 3 4");
});

test("catenate con un asse, e laminate con un asse frazionario", () => {
  same("m,[1]m", "m⍪m");
  same("m,[2]m", "m,m");
  same("m⍪[2]m", "m,m");
  same("m,[1]1 2 3", "m⍪1 2 3"); // un array con un asse in meno
  eqAll([
    ["1 2 3,[1.5]4 5 6", "1 4\n2 5\n3 6"], // un asse nuovo in mezzo: le coppie
    ["1 2 3,[0.5]4 5 6", "1 2 3\n4 5 6"], // un asse nuovo davanti
    ["1 2 3,[1.5]0", "1 0\n2 0\n3 0"], // uno scalare si estende
    ["⍴(2 3⍴⍳6),[1.5](2 3⍴⍳6)", "2 2 3"],
    ["⍴(2 3⍴⍳6),[0.5](2 3⍴⍳6)", "2 2 3"],
    ["⍴(2 3⍴⍳6),[2.5](2 3⍴⍳6)", "2 3 2"],
  ]);
});

test("replicate ed expand con un asse", () => {
  same("1 0/[1]m", "1 0⌿m");
  same("1 0 1/[2]m", "1 0 1/m");
  eq("1 0 1/[2]2 3⍴⍳6", "1 3\n4 6");
  eq("1 0 1\\[2]2 2⍴⍳4", "1 0 2\n3 0 4");
  eq("1 0 1\\[1]2 2⍴⍳4", "1 2\n0 0\n3 4");
  same("1 0 1\\[2]m[;1 2]", "1 0 1\\m[;1 2]"); // senza asse: l'ultimo
});

test("mix ⊃[k]: il contrario di ⊂[k]", () => {
  same("⊃[1]⊂[1]m", "m");
  same("⊃[2]⊂[2]m", "m");
  assert.deepStrictEqual(shapeOf("m←2 3⍴⍳6 ⋄ ⊃[1]⊂[2]m"), [3, 2]); // le righe diventano le colonne
});

test("l'asse con ⎕IO←0, e come parte di una funzione che si assegna", () => {
  eq("⎕IO←0 ⋄ +/[0]2 3⍴⍳6", "3 5 7");
  eq("⎕IO←0 ⋄ ⊂[0]2 3⍴⍳6", " 0 3  1 4  2 5 "); // con ⎕IO←0 il primo asse è lo 0
  eq("⎕IO←0 ⋄ ⊂[1]2 3⍴⍳6", " 0 1 2  3 4 5 ");
  eqAll([
    ["f←+/[1] ⋄ f 2 3⍴⍳6", "5 7 9"],
    ["f←⌽[1] ⋄ f 2 3⍴⍳6", "4 5 6\n1 2 3"],
    ["h←{+/[1]⍵} ⋄ h 2 3⍴⍳6", "5 7 9"],
    ["g←{+/[⍵]2 3⍴⍳6} ⋄ g 2", "6 15"], // l'asse può essere calcolato
    ["(+/[1]2 3⍴⍳6)÷2", "2.5 3.5 4.5"],
    ["+/¨⊂[1]2 3⍴⍳6", "5 7 9"], // la somma di ogni colonna, come elementi annidati
  ]);
});

test("errori dell'asse", () => {
  assert.ok(session(m + "+/[3]m").startsWith("AXIS ERROR"));
  assert.ok(session(m + "+/[0]m").startsWith("AXIS ERROR")); // con ⎕IO←1 il primo asse è 1
  assert.ok(session(m + "+/[1.5]m").startsWith("AXIS ERROR")); // un asse frazionario solo per la catenazione
  assert.ok(session(m + "+/['a']m").startsWith("DOMAIN ERROR"));
  assert.ok(session(m + "+/[1 2]m").startsWith("LENGTH ERROR"));
  assert.ok(session(m + "⌽[3]m").startsWith("AXIS ERROR"));
  assert.ok(session(m + "m,[3]m").startsWith("AXIS ERROR"));
  assert.ok(session(m + "m+[1]1 2 3").startsWith("LENGTH ERROR")); // 3 elementi per 2 righe
  assert.ok(session(m + "m+[3]1 2").startsWith("RANK ERROR: Invalid axis")); // funzioni scalari (verificato con Dyalog)
  assert.ok(session("⍳[1]3").startsWith("NOT IMPLEMENTED"));
});

test("un vettore ha un solo asse; uno scalare nessuno", () => {
  eqAll([
    ["+/[1]1 2 3", "6"],
    ["⌽[1]1 2 3", "3 2 1"],
    ["⊂[1]1 2 3", " 1 2 3 "],
  ]);
  assert.ok(session("+/[2]1 2 3").startsWith("AXIS ERROR"));
});
