const { test, assert, eq, eqAll, session, toJs, valueOf, shapeOf } = require("./helpers");

test("potenza f⍣n: applica f n volte", () => {
  eqAll([
    ["{⍵×2}⍣3⊢1", "8"],
    ["{⍵×2}⍣0⊢5", "5"], // zero volte: l'argomento com'è
    ["2∘+⍣3⊢0", "6"],
    ["(2∘+⍣3)0", "6"],
    ["3{⍺+⍵}⍣2⊢10", "16"], // diadico: ⍺ resta fisso, si ripete ⍺ f ⍵
    ["f←10∘+⍣2 ⋄ f 1", "21"],
    ["{⍵,⍵}⍣3⊢1", "1 1 1 1 1 1 1 1"],
    ["(-⍣2)5", "5"],
  ]);
  assert.ok(session("{⍵+1}⍣¯1⊢1").startsWith("DOMAIN ERROR")); // una dfn non si inverte
  assert.ok(session("+⍣1 2⊢1").startsWith("RANK ERROR")); // verificato con Dyalog
});

test("potenza f⍣g: si ripete finché g(nuovo, precedente) dà 1", () => {
  eqAll([
    ["{⌊⍵÷2}⍣≡100", "0"], // fino a quando non cambia più
    ["{2÷⍨⍵+2÷⍵}⍣≡1", "1.414213562"], // il metodo di Newton per √2
    ["{⍵+1}⍣{⍺>10}⊢0", "11"],
    ["{⍵÷2}⍣{⍺<0.01}⊢1", "0.0078125"],
  ]);
});

test("rank f⍤k: f applicata alle celle di rango k", () => {
  eqAll([
    ["+/⍤1⊢2 3⍴⍳6", "6 15"], // le righe
    ["+/⍤2⊢2 3⍴⍳6", "6 15"],
    ["+/⍤¯1⊢2 3⍴⍳6", "6 15"], // k negativo: rango dell'array meno 1
    ["+⌿⍤2⊢2 3⍴⍳6", "5 7 9"],
    ["⌽⍤1⊢2 3⍴⍳6", "3 2 1\n6 5 4"],
    ["⍴{⍵}⍤0⊢2 3⍴⍳6", "2 3"],
    ["⍴{⍵}⍤2⊢2 3 4⍴⍳24", "2 3 4"],
    ["{+/⍵}⍤1⊢2 2 3⍴⍳12", " 6 15\n24 33"],
    ["(1 2 3)+⍤1⊢2 3⍴⍳6", "2 4 6\n5 7 9"], // una cella a sinistra vale per tutte
    ["1 2+⍤0 1⊢3 4", "4 5\n5 6"], // ogni elemento di 1 2 con tutto 3 4
  ]);
  eq("{⍳⍵}⍤0⊢1 2 3", "1 0 0\n1 2 0\n1 2 3"); // risultati di forma diversa: si completano con 0
});

test("rank: errori", () => {
  assert.ok(session("+/⍤1 2 3 4⊢1 2").startsWith("LENGTH ERROR"));
  assert.ok(session("+/⍤⍬⊢1 2").startsWith("LENGTH ERROR"));
  assert.ok(session("(2 3⍴⍳6)+⍤1⊢3 4⍴⍳12").startsWith("LENGTH ERROR"));
  assert.ok(session("+⍤{⍵}⊢1").startsWith("SYNTAX ERROR"));
});

test("key f⌸: per ogni valore distinto, la funzione sulle sue posizioni", () => {
  eqAll([
    ["{⍺,≢⍵}⌸1 2 1 3 1", "1 3\n2 1\n3 1"], // quante volte compare ogni valore
    ["{⍺,⊃⍵}⌸3 1 3 2 1", "3 1\n1 2\n2 4"], // la prima posizione
    ["⎕IO←0 ⋄ {⍺,⊃⍵}⌸3 1 3 2 1", "3 0\n1 1\n2 3"],
    ["1 2 1 3 1{⍺,+/⍵}⌸10 20 30 40 50", "1 90\n2 20\n3 40"], // diadico: sui valori
    ["{⍺}⌸4 4 7 4 7", "4 7"],
  ]);
  assert.deepStrictEqual(toJs(valueOf("{⍺,≢⍵}⌸'banana'")), ["b", 1, "a", 3, "n", 2]); // chiavi di testo (matrice 3×2)
  assert.deepStrictEqual(shapeOf("{⍺,≢⍵}⌸'banana'"), [3, 2]);
  assert.ok(session("1 2 1{⍺,+/⍵}⌸10 20").startsWith("LENGTH ERROR"));
});

test("at f@i: sostituisce gli elementi scelti", () => {
  eqAll([
    ["0@2⊢1 2 3 4", "1 0 3 4"],
    ["{⍵×10}@2 3⊢1 2 3 4", "1 20 30 4"],
    ["0@(⍸1 2 3 4>2)⊢1 2 3 4", "1 2 0 0"],
    ["10 20@1 3⊢1 2 3 4", "10 2 20 4"], // un valore per posizione
    ["{⍵×0}@{⍵>2}⊢1 2 3 4", "1 2 0 0"], // la maschera viene da una funzione
    ["(0@{⍵>2})1 2 3 4", "1 2 0 0"], // la maschera calcolata da una funzione
    ["(0@2)1 2 3", "1 0 3"],
    ["⎕IO←0 ⋄ 0@0⊢1 2 3", "0 2 3"],
    ["0@1⊢3 2⍴⍳6", "0 0\n3 4\n5 6"], // su una matrice sceglie le righe
    ["{⍵×2}@2⊢3 2⍴⍳6", "1 2\n6 8\n5 6"],
    ["'X'@1 3⊢'abcde'", "XbXde"],
  ]);
  assert.ok(session("0@9⊢1 2 3").startsWith("INDEX ERROR"));
  assert.ok(session("0@(1 0 1 0)⊢1 2 3 4").startsWith("INDEX ERROR")); // un array è sempre un elenco di indici (verificato)
  assert.ok(session("1 2@1 2 3⊢4 5 6").startsWith("LENGTH ERROR"));
  assert.ok(session("0@{⍵}⊢1 2 3").startsWith("DOMAIN ERROR")); // una funzione che non dà una maschera
});

test("over f⍥g", () => {
  eqAll([
    ["(+/⍥(×⍨))3 4", "25"],
    ["1 2(+⍥-)3 4", "¯4 ¯6"], // (-a)+(-b)
    ["3(<⍥|)¯5", "1"], // |3 < |¯5
  ]);
});

test("combinare gli operatori: la discesa del gradiente con ⍣", () => {
  // y = 1 + 2x. Parametri (intercetta, pendenza) da 0 0; ogni passo sottrae 0.02 volte il gradiente
  const setup = "x←1 2 3 4 5 ⋄ y←3 5 7 9 11 ⋄ X←(5 1⍴1),⍪x ⋄ ";
  eq(setup + "step←{⍵-0.02×(⍉X)+.×(X+.×⍵)-y} ⋄ w←step⍣2000⊢0 0 ⋄ ⌊0.5+100×w", "100 200");
  eq(setup + "step←{⍵-0.02×(⍉X)+.×(X+.×⍵)-y} ⋄ w←step⍣2000⊢0 0 ⋄ 1E¯6>⌈/|w-y⌹X", "1"); // lo stesso di ⌹
});
