const { test, assert, eq, eqAll, session, shapeOf } = require("./helpers");

test("la funzione inversa f⍣¯1: primitive", () => {
  eqAll([
    ["+⍣¯1⊢5", "5"],
    ["-⍣¯1⊢5", "¯5"],
    ["÷⍣¯1⊢4", "0.25"],
    ["*⍣¯1⊢1", "0"], // il logaritmo
    ["⍟⍣¯1⊢0", "1"],
    ["⌽⍣¯1⊢1 2 3", "3 2 1"],
    ["⍉⍣¯1⊢2 3⍴⍳6", "1 4\n2 5\n3 6"],
  ]);
});

test("la funzione inversa: argomento legato, composizioni", () => {
  eqAll([
    ["(2∘×)⍣¯1⊢10", "5"],
    ["(2∘+)⍣¯1⊢10", "8"],
    ["(-∘1)⍣¯1⊢10", "11"],
    ["(10∘-)⍣¯1⊢3", "7"], // 10-x=3
    ["(10∘÷)⍣¯1⊢2", "5"], // 10÷x=2
    ["(×∘3)⍣¯2⊢36", "4"], // due volte
    ["(2∘×)⍣¯3⊢16", "2"],
    ["(2∘*)⍣¯1⊢8", "3"], // 2*x=8
    ["(*∘2)⍣¯1⊢9", "3"], // x*2=9
    ["(2∘×∘(1∘+))⍣¯1⊢8", "3"], // 2×(1+x)=8
    ["(1∘+∘(2∘×))⍣¯1⊢9", "4"], // 1+2×x=9
    ["f←(2∘×) ⋄ (f⍣¯1)f 7", "7"],
  ]);
  assert.ok(session("{⍵+1}⍣¯1⊢1").startsWith("DOMAIN ERROR"));
  assert.ok(session("({⍵}∘+)⍣¯1⊢1").startsWith("DOMAIN ERROR"));
  assert.ok(session("⍳⍣¯1⊢3").startsWith("DOMAIN ERROR"));
});

test("stampa di una funzione scritta da sola", () => {
  eqAll([
    ["{⍵}", "{⍵}"],
    ["{⍵×⍵}", "{⍵×⍵}"],
    ["+/", "+/"],
    ["+", "+"],
    ["⍴", "⍴"],
    ["{⍵+1}¨", "{⍵+1}¨"],
    ["+.×", "+.×"],
    ["∘.×", "∘.×"],
    ["+⍣2", "+⍣2"],
    ["+/[1]", "+/[1]"],
    ["(1 2 3∘×)", "1 2 3∘×"],
    ["(+/÷≢)", "(+/÷≢)"],
    ["sq←{⍵×⍵} ⋄ sq", " ∇sq "], // con un nome: come ci ha mostrato Dyalog
    ["f←+/÷≢ ⋄ f", " ∇f "],
    ["∇ r←quad x\n  r←x×x\n∇\nquad", " ∇quad "],
    ["{⍵+1}{⍺⍺ ⍺⍺ ⍵}", "{⍵+1}{⍺⍺ ⍺⍺ ⍵}"],
  ]);
  assert.strictEqual(session("{\n  ⍵+1\n}"), "{\n  ⍵+1\n}"); // su più righe com'è scritta
});

test("funzioni di sistema ⎕A ⎕D ⎕TS ⎕UCS", () => {
  eqAll([
    ["⎕A", "ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
    ["⎕D", "0123456789"],
    ["⍴⎕TS", "7"],
    ["⎕A[1 2 3]", "ABC"],
    ["⎕UCS 65 97", "Aa"],
    ["⎕UCS 'Aa'", "65 97"],
    ["⎕UCS ⎕UCS 5", "5"],
    ["⎕UCS 'é'", "233"],
    ["⎕UCS¨'ab'", "97 98"],
    ["⎕D⍳'7'", "8"],
    ["(⎕A⍳'C')⌷⎕A", "C"],
  ]);
  assert.ok(session("⎕A←1").startsWith("SYNTAX ERROR: Unsupported assignment")); // sola lettura (verificato con Dyalog)
  assert.ok(session("⎕UCS 1.5").startsWith("DOMAIN ERROR"));
  const ts = session("⎕TS").split(" ").map(Number);
  assert.ok(ts[0] >= 2024 && ts[1] >= 1 && ts[1] <= 12);
});

test("funzioni scalari con un asse: m+[1]v", () => {
  eqAll([
    ["m←2 3⍴⍳6 ⋄ m+[1]10 20", "11 12 13\n24 25 26"], // una colonna di v per ogni riga
    ["m←2 3⍴⍳6 ⋄ m×[2]1 10 100", "1 20 300\n4 50 600"],
    ["m←2 3⍴⍳6 ⋄ 10 20+[1]m", "11 12 13\n24 25 26"], // anche a sinistra
    ["m←2 3⍴⍳6 ⋄ m-[1 2]m", "0 0 0\n0 0 0"],
    ["m←2 3⍴⍳6 ⋄ m-[2](+⌿m)÷2", "¯1.5 ¯1.5 ¯1.5\n 1.5  1.5  1.5"], // sottrarre la media di ogni colonna
  ]);
  assert.deepStrictEqual(shapeOf("a←2 3 4⍴0 ⋄ a+[2 3]3 4⍴1"), [2, 3, 4]);
  assert.ok(session("m←2 3⍴⍳6 ⋄ m+[1]1 2 3").startsWith("LENGTH ERROR"));
  assert.ok(session("m←2 3⍴⍳6 ⋄ m+[3]1 2").startsWith("RANK ERROR: Invalid axis")); // verificato con Dyalog
  assert.ok(session("a←2 3 4⍴0 ⋄ a+[1 1]3 4⍴1").startsWith("DOMAIN ERROR: Repeated axis")); // un asse due volte
  eq("1 2+[1]3 4", "4 6"); // stesso rango: nessun asse da estendere
});
