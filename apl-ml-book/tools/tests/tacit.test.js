const { test, assert, eq, eqAll, session, toJs, valueOf } = require("./helpers");

test("⊢ e ⊣", () => {
  eqAll([
    ["⊢5", "5"],
    ["⊣5", "5"],
    ["1⊢2", "2"],
    ["1⊣2", "1"],
    ["⊢1 2 3", "1 2 3"],
  ]);
});

test("dare un nome a una funzione primitiva o derivata", () => {
  eqAll([
    ["f←+ ⋄ 1 f 2", "3"],
    ["g←+/ ⋄ g 1 2 3 4", "10"],
    ["neg←- ⋄ neg 5", "¯5"],
    ["f←+ ⋄ g←f ⋄ 3 g 4", "7"],
    ["sumrows←+/ ⋄ sumrows 2 3⍴⍳6", "6 15"],
    ["m←⌈/ ⋄ m 3 1 4 1 5", "5"],
  ]);
});

test("treno di due funzioni (atop): (f g) x vale f (g x)", () => {
  eqAll([
    ["(-⌽)1 2 3", "¯3 ¯2 ¯1"],
    ["(⌽-)1 2 3", "¯3 ¯2 ¯1"],
    ["1 2 3(+×)4 5 6", "4 10 18"], // a (f g) b vale f (a g b): qui + (coniugato) di a×b
    ["(⍳⌊)3.7", "1 2 3"],
  ]);
});

test("treno di tre funzioni (fork): (f g h) x vale (f x) g (h x)", () => {
  eqAll([
    ["(+/÷≢)1 2 3 4", "2.5"], // la media
    ["(⌈/-⌊/)3 1 4 1 5", "4"], // l'escursione
    ["avg←+/÷≢ ⋄ avg 2 4 6 8", "5"],
    ["avg←+/÷≢ ⋄ avg¨(1 2)(3 4 5 6)", "1.5 4.5"],
    ["1 2(+,-)3 4", "4 6 ¯2 ¯2"], // diadico: (a+b),(a-b)
    ["(-,+)5", "¯5 5"],
  ]);
});

test("treni lunghi: a gruppi di tre da destra", () => {
  eqAll([
    ["(⊢-+/÷≢)1 2 3 6", "¯2 ¯1 0 3"], // gli scarti dalla media
    ["dev←⊢-+/÷≢ ⋄ dev 10 20 30", "¯10 0 10"],
    ["(⊢÷+/)1 3", "0.25 0.75"], // normalizzare: x ÷ (+/x)
  ]);
  assert.ok(session("(-⌽⊢)1 2 3").startsWith("RANK ERROR")); // (-x)⌽x: tre rotazioni per una riga sola
});

test("un array a sinistra di un treno: (A f g) x vale A f (g x)", () => {
  eqAll([
    ["(0⌈⊢)¯3 0 2", "0 0 2"], // ReLU
    ["relu←0⌈⊢ ⋄ relu ¯5 5 ¯1 1", "0 5 0 1"],
    ["(2×⊢)1 2 3", "2 4 6"],
    ["(1+×⍨)1 2 3", "2 5 10"],
    ["(10-⊢)1 2 3", "9 8 7"],
  ]);
});

test("composizione f∘g", () => {
  eqAll([
    ["(-∘⌽)1 2 3", "¯3 ¯2 ¯1"],
    ["1 2 3(+∘-)4", "¯3 ¯2 ¯1"], // a f∘g b vale a f (g b)
    ["(+/∘(×⍨))1 2 3", "14"],
    ["sumsq←+/∘(×⍨) ⋄ sumsq 1 2 3 4", "30"],
    ["(⌽∘⍳)4", "4 3 2 1"],
  ]);
});

test("legare un argomento: f∘B e A∘g", () => {
  eqAll([
    ["inc←+∘1 ⋄ inc 10", "11"],
    ["inc←+∘1 ⋄ inc 1 2 3", "2 3 4"],
    ["half←÷∘2 ⋄ half 10", "5"],
    ["dbl←2∘× ⋄ dbl 7", "14"],
    ["dbl←2∘× ⋄ dbl 1 2 3", "2 4 6"],
    ["(×∘2)5", "10"],
    ["(2∘×)5", "10"],
    ["(-∘1)5", "4"], // x-1
    ["(1∘-)5", "¯4"], // 1-x
    ["2∘×3", "6"],
    ["(+∘1 2)10", "11 12"], // un array con più elementi si lega intero
  ]);
});

test("funzioni scritte senza argomenti dentro gli operatori", () => {
  eqAll([
    ["(+)/1 2 3", "6"],
    ["(+/)2 3⍴⍳6", "6 15"],
    ["(+/÷≢)¨(1 2 3)(4 5 6 7)", "2 5.5"],
    ["(-⍨)3", "0"],
    ["2(÷⍨)8", "4"],
    ["(⌈/)1 2 3", "3"],
  ]);
});

test("treni e dfn insieme", () => {
  eqAll([
    ["(+/÷≢)({⍵×⍵}1 2 3)", "4.666666667"],
    ["sq←{⍵×⍵} ⋄ (+/sq)1 2 3", "14"],
    ["f←{⍵+1} ⋄ (f f)0", "2"], // atop di due dfn
    ["f←{⍵+1} ⋄ (f∘f)0", "2"],
  ]);
});

test("errori con i treni", () => {
  eqAll([
    ["(+)", "SYNTAX ERROR: Missing right argument\n      (+)\n        ∧"],
  ]);
  assert.ok(session("x←+ ⋄ 1+x").startsWith("SYNTAX ERROR")); // una funzione dove serve un array
  assert.ok(session("(1 2 3∘×)").startsWith("SYNTAX ERROR")); // niente argomento
  assert.ok(session("(+∘)").startsWith("SYNTAX ERROR"));
});
