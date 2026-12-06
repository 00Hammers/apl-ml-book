const { test, assert, session, eqAll, eq } = require("./helpers");

test("aritmetica: + - × ÷", () => {
  eqAll([
    ["1 2 3+4 5 6", "5 7 9"],
    ["10-3", "7"],
    ["3-10", "¯7"],
    ["-5", "¯5"],
    ["-¯5", "5"],
    ["--3", "3"],
    ["+5", "5"],
    ["2×3", "6"],
    ["×¯4 0 9", "¯1 0 1"],
    ["7÷2", "3.5"],
    ["÷4", "0.25"],
    ["÷3", "0.3333333333"],
    ["0÷0", "1"],
    ["¯6÷3", "¯2"],
  ]);
});

test("potenza, esponenziale, logaritmi", () => {
  eqAll([
    ["2*10", "1024"],
    ["2*¯1", "0.5"],
    ["0*0", "1"],
    ["¯2*3", "¯8"],
    ["*0", "1"],
    ["*1", "2.718281828"],
    ["2*0.5", "1.414213562"],
    ["⍟1", "0"],
    ["⍟10", "2.302585093"],
    ["2⍟8", "3"],
    ["10⍟1000", "3"],
  ]);
});

test("valore assoluto e resto", () => {
  eqAll([
    ["|¯3 4 ¯5", "3 4 5"],
    ["3|10", "1"],
    ["3|¯10", "2"],
    ["¯3|10", "¯2"],
    ["0|5", "5"],
    ["2|7.5", "1.5"],
    ["1|¯0.25", "0.75"],
    ["3|9", "0"],
    ["0.1|0.3", "0"], // tolleranza: 0.3÷0.1 è "intero"
  ]);
});

test("massimo, minimo, arrotondamenti", () => {
  eqAll([
    ["3⌈5", "5"],
    ["3⌊5", "3"],
    ["¯2⌈¯7", "¯2"],
    ["⌈2.1", "3"],
    ["⌈¯2.1", "¯2"],
    ["⌈2", "2"],
    ["⌊2.9", "2"],
    ["⌊¯2.1", "¯3"],
    ["⌊2.9999999999999996", "3"], // tolleranza di ⎕CT
    ["⌈2.0000000000000004", "2"],
  ]);
});

test("fattoriale e coefficiente binomiale", () => {
  eqAll([
    ["!0", "1"],
    ["!5", "120"],
    ["!10", "3628800"],
    ["!20", "2.432902008E18"], // float, non intero a 32 bit (verificato con Dyalog)
    ["!0.5", "0.8862269255"],
    ["3!5", "10"],
    ["0!5", "1"],
    ["5!5", "1"],
    ["5!3", "0"],
    ["2!4", "6"],
  ]);
});

test("funzioni circolari", () => {
  eqAll([
    ["○0", "0"],
    ["○1", "3.141592654"],
    ["○2", "6.283185307"],
    ["1○○0.5", "1"],
    ["2○0", "1"],
    ["3○○0.25", "1"],
    ["0○1", "0"],
    ["¯1○1", "1.570796327"],
    ["¯2○1", "0"],
    ["¯3○1", "0.7853981634"],
    ["5○0", "0"],
    ["6○0", "1"],
    ["7○0", "0"],
    ["10○¯3", "3"],
    ["1○○1", "1.224646799E¯16"],
  ]);
});

test("funzioni logiche: ~ ∧ ∨ ⍲ ⍱", () => {
  eqAll([
    ["~0 1", "1 0"],
    ["0 0 1 1∧0 1 0 1", "0 0 0 1"],
    ["0 0 1 1∨0 1 0 1", "0 1 1 1"],
    ["0 0 1 1⍲0 1 0 1", "1 1 1 0"],
    ["0 0 1 1⍱0 1 0 1", "1 0 0 0"],
  ]);
});

test("∧ e ∨ su numeri non booleani: minimo comune multiplo e massimo comun divisore", () => {
  eqAll([
    ["4∧6", "12"],
    ["4∨6", "2"],
    ["12∨18", "6"],
    ["0∨5", "5"],
    ["0∧5", "0"],
    ["3∨5", "1"],
    ["1 0∧2", "2 0"],
  ]);
});

test("confronti", () => {
  eqAll([
    ["1 2 3<2", "1 0 0"],
    ["1 2 3≤2", "1 1 0"],
    ["1 2 3=2", "0 1 0"],
    ["1 2 3≥2", "0 1 1"],
    ["1 2 3>2", "0 0 1"],
    ["1 2 3≠2", "1 0 1"],
    ["¯1<0", "1"],
  ]);
});

test("i confronti usano la tolleranza ⎕CT", () => {
  eqAll([
    ["(0.1+0.2)=0.3", "1"],
    ["(0.1+0.2)<0.3", "0"],
    ["(0.1+0.2)≤0.3", "1"],
    ["0.3>0.1+0.2", "0"],
    ["⎕CT←0 ⋄ (0.1+0.2)=0.3", "0"],
    ["⎕CT←0 ⋄ (0.1+0.2)>0.3", "1"],
  ]);
});

test("caratteri: = e ≠ funzionano, il resto no", () => {
  eqAll([
    ["'a'='a'", "1"],
    ["'abc'='abd'", "1 1 0"],
    ["'a'=1", "0"],
    ["'a'≠1", "1"],
    ["1='a'", "0"],
  ]);
});

test("errori di dominio, con il segno ∧ sotto la funzione", () => {
  eqAll([
    ["1÷0", "DOMAIN ERROR: Divide by zero\n      1÷0\n       ∧"],
    ["÷0", "DOMAIN ERROR: Divide by zero\n      ÷0\n      ∧"],
    ["0*¯1", "DOMAIN ERROR\n      0*¯1\n       ∧"], // senza dettaglio (verificato con Dyalog)
    ["1E308×10", "DOMAIN ERROR: ⎕FR=645 limits arithmetic to the range +/-1.79E308 (approx)\n      1E308×10\n           ∧"],
    ["1+'a'", "DOMAIN ERROR\n      1+'a'\n       ∧"],
    ["'a'<'b'", "DOMAIN ERROR\n      'a'<'b'\n         ∧"],
    ["~2", "DOMAIN ERROR\n      ~2\n      ∧"],
  ]);
});

test("risultati complessi o fuori campo: DOMAIN ERROR", () => {
  for (const source of ["¯1*0.5", "⍟0", "⍟¯1", "¯1⍟2", "!¯1", "!171", "0○2", "¯1○2", "99○1", "1E308×10"]) {
    assert.ok(session(source).startsWith("DOMAIN ERROR"), `${source} → ${session(source)}`);
  }
});

test("valenze che non esistono", () => {
  eq("<5", "SYNTAX ERROR: The function requires a left argument\n      <5\n      ∧");
  eq("⊥1 2 3", "SYNTAX ERROR: The function requires a left argument\n      ⊥1 2 3\n      ∧");
  eq("∩1 2", "SYNTAX ERROR: The function requires a left argument\n      ∩1 2\n      ∧");
});
