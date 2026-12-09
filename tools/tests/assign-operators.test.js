const { test, assert, eq, eqAll, session } = require("./helpers");

test("assegnazione modificata: x f←y vale x←x f y", () => {
  eqAll([
    ["x←1 2 3 ⋄ x+←1 ⋄ x", "2 3 4"],
    ["x←1 2 3 ⋄ x,←4 ⋄ x", "1 2 3 4"],
    ["x←1 2 3 ⋄ x-←⍳3 ⋄ x", "0 0 0"],
    ["x←2 ⋄ x×←x ⋄ x", "4"], // il lato destro si valuta per primo
    ["x←5 ⋄ x{⍺+⍵}←1 ⋄ x", "6"], // anche una dfn
    ["x←1 2 3 ⋄ x⌈←2 ⋄ x", "2 2 3"],
    ["x←1 2 3 ⋄ y←x+←1 ⋄ y", "1"], // il valore dell'espressione è il lato destro (verificato con Dyalog)
    ["x←1 2 3 ⋄ y←x+←1 ⋄ x", "2 3 4"],
    ["x←1 2 3 ⋄ x+←1", ""], // e da sola non stampa
    ["s←'ab' ⋄ s,←'cd' ⋄ s", "abcd"],
  ]);
  assert.ok(session("y+←1").startsWith("VALUE ERROR"));
});

test("assegnazione modificata con indici", () => {
  eqAll([
    ["x←1 2 3 ⋄ x[2]+←10 ⋄ x", "1 12 3"],
    ["x←1 2 3 ⋄ x[1 3]×←2 ⋄ x", "2 2 6"],
    ["m←2 2⍴⍳4 ⋄ m[1;]×←10 ⋄ m", "10 20\n 3  4"],
    ["m←2 2⍴⍳4 ⋄ m[;2]-←1 ⋄ m", "1 1\n3 3"],
    ["⎕IO←0 ⋄ x←1 2 3 ⋄ x[0]+←5 ⋄ x", "6 2 3"],
  ]);
  assert.ok(session("x←1 2 3 ⋄ x[9]+←1").startsWith("INDEX ERROR"));
});

test("assegnazione a più nomi: (a b c)←1 2 3", () => {
  eqAll([
    ["(a b c)←1 2 3 ⋄ a+b×c", "7"],
    ["(a b)←'xy' ⋄ a,b,a", "xyx"],
    ["(s t)←(1 2)(3 4) ⋄ s+t", "4 6"],
  ]);
  eqAll([
    ["(a b)←1 ⋄ a+b", "2"], // uno scalare va a tutti i nomi (verificato con Dyalog)
    ["a b←1 2 ⋄ a,b", "1 2"], // anche senza parentesi
    ["a b c←'xyz' ⋄ c,b,a", "zyx"],
    ["x←5 ⋄ a b←x ⋄ a+b", "10"],
    ["a b←1 2", ""], // e non stampa
  ]);
  assert.ok(session("(a b)←1 2 3").startsWith("LENGTH ERROR"));
  assert.ok(session("a b←1 2 3").startsWith("LENGTH ERROR"));
  eq("1 2 x←3", "1 2 3"); // con dei numeri è uno strand con un'assegnazione, non un'assegnazione a più nomi
});

test("assegnazione selettiva: (selezione)←valore", () => {
  eqAll([
    ["x←⍳5 ⋄ (2↑x)←9 ⋄ x", "9 9 3 4 5"],
    ["x←⍳5 ⋄ (¯2↑x)←8 9 ⋄ x", "1 2 3 8 9"],
    ["x←⍳5 ⋄ (3⌷x)←99 ⋄ x", "1 2 99 4 5"],
    ["x←⍳5 ⋄ (⌽x)←⍳5 ⋄ x", "5 4 3 2 1"],
    ["x←⍳6 ⋄ (2↑3↓x)←0 ⋄ x", "1 2 3 0 0 6"],
    ["x←⍳6 ⋄ ((x>2)/x)←0 ⋄ x", "1 2 0 0 0 0"], // la x di x>2 è quella di prima
    ["x←⍳5 ⋄ y←2 ⋄ (y↑x)←0 ⋄ x", "0 0 3 4 5"],
    ["m←3 3⍴⍳9 ⋄ (1 1⍉m)←0 ⋄ m", "0 2 3\n4 0 6\n7 8 0"], // la diagonale
    ["m←3 3⍴⍳9 ⋄ (2⌷m)←0 ⋄ m", "1 2 3\n0 0 0\n7 8 9"], // una riga
    ["m←3 3⍴⍳9 ⋄ ((m[;1]>3)⌿m)←0 ⋄ m", "1 2 3\n0 0 0\n0 0 0"],
    ["m←2 3⍴⍳6 ⋄ (,m)←⍳6 ⋄ m", "1 2 3\n4 5 6"],
  ]);
  assert.ok(session("x←⍳5 ⋄ (x+1)←0").startsWith("SYNTAX ERROR")); // x+1 non è una selezione
  eq("x←⍳5 ⋄ (8↑x)←0 ⋄ x", "0 0 0 0 0"); // le posizioni di riempimento si ignorano (verificato con Dyalog)
  eq("x←⍳5 ⋄ (¯7↑x)←⍳7 ⋄ x", "3 4 5 6 7");
  assert.ok(session("x←⍳5 ⋄ (2↑x)←1 2 3").startsWith("LENGTH ERROR"));
  assert.ok(session("(2↑nonDefinito)←0").startsWith("VALUE ERROR"));
});

test("operatori definiti dall'utente: una dfn con ⍺⍺ (e ⍵⍵)", () => {
  eqAll([
    ["{⍵+1}{⍺⍺ ⍺⍺ ⍵}5", "7"], // la funzione due volte
    ["(2∘×){⍺⍺ ⍺⍺ ⍵}5", "20"],
    ["(⌽){⍺⍺ ⍺⍺ ⍵}1 2 3", "1 2 3"],
    ["-{⍺⍺¨⍵}1 2 3", "¯1 ¯2 ¯3"],
    ["{⍵+1}{⍺⍺ ⍵⍵ ⍵}{⍵×2}5", "11"], // composizione di due funzioni
    ["(+/){⍺⍺ ⍵×⍵⍵}3⊢1 2 3", "18"], // ⍵⍵ può essere un array
    ["{⍵+1}{⍵⍵×⍺⍺ ⍵}10⊢2", "30"],
    ["{⍵}{⍺⍺ ⍵}3", "3"],
  ]);
});

test("operatori definiti dall'utente: assegnati a un nome", () => {
  const twice = "twice←{⍺⍺ ⍺⍺ ⍵} ⋄ ";
  eqAll([
    [twice + "{⍵+1}twice 5", "7"],
    [twice + "(2∘×)twice 5", "20"],
    [twice + "f←{⍵×⍵}twice ⋄ f 3", "81"], // la funzione derivata si può assegnare
    [twice + "{⌽⍵}twice 1 2 3", "1 2 3"],
    [twice + "{⍵+1}twice¨1 2 3", "3 4 5"],
    [twice + "+/twice 1 2 3", "6"],
    ["on←{⍺⍺ ⍵⍵ ⍵} ⋄ (+/ on ⍳)4", "10"],
    ["rep←{⍺⍺⍣⍵⍵⊢⍵} ⋄ {⍵×2}rep 3⊢1", "8"],
    ["each2←{⍺⍺¨⍵} ⋄ -each2 1 2 3", "¯1 ¯2 ¯3"],
  ]);
});

test("operatori utente: diadici, con ⍺ e ricorsione", () => {
  eqAll([
    ["1(+{⍺ ⍺⍺ ⍵})10 20", "11 21"],
    ["3(×{⍺ ⍺⍺ ⍵})4", "12"],
    ["ap←{⍺ ⍺⍺ ⍵} ⋄ 2(+ap)5", "7"],
  ]);
});

test("operatori utente: errori", () => {
  assert.ok(session("{⍺⍺ ⍵}1").startsWith("SYNTAX ERROR")); // senza operando
  assert.ok(session("op←{⍺⍺ ⍵} ⋄ op 5").startsWith("SYNTAX ERROR")); // un operatore da solo
});
