const { test, assert, eq, eqAll, session, shapeOf } = require("./helpers");

test("⍕x: x scritto come testo (un vettore di caratteri)", () => {
  eqAll([
    ["⍕3.14159", "3.14159"],
    ["⍕1 2 3", "1 2 3"],
    ["⍕¯5", "¯5"],
    ["⍕'abc'", "abc"],
    ["⍕1E10", "1E10"],
    ["⍕2 2⍴1 2 3 4", "1 2\n3 4"],
    ["⍕1 ¯2.5", "1 ¯2.5"],
    ["⎕PP←3 ⋄ ⍕○1", "3.14"],
  ]);
  eqAll([
    ["⍴⍕3.14159", "7"],
    ["⍴⍕1 2 3", "5"],
    ["⍴⍕5", "1"], // anche uno scalare diventa un vettore di testo
    ["≡⍕5", "1"],
    ["⍴⍕2 2⍴1 2 3 4", "2 3"],
    ["⍴⍕⍬", "0"],
  ]);
});

test("⍕ non va a capo a ⎕PW", () => {
  eq("⎕PW←42 ⋄ ⍴⍕⍳30", "80");
});

test("p⍕x: x con p decimali", () => {
  eqAll([
    // verificato con Dyalog: ogni colonna ha uno spazio davanti ed è allineata a destra
    ["2⍕3.14159", " 3.14"],
    ["2⍕2", " 2.00"],
    ["0⍕7.3", " 7"],
    ["3⍕¯0.5", " ¯0.500"],
    ["2⍕1 2.5 3", " 1.00 2.50 3.00"],
    ["2⍕2 2⍴1 22.5 3 4", " 1.00 22.50\n 3.00  4.00"],
    ["2⍕¯0.001", "  0.00"], // niente ¯0.00, ma lo spazio per il segno resta
    ["⍴2⍕1 2 3", "15"],
  ]);
});

test("w p⍕x: ogni numero occupa w posizioni", () => {
  eqAll([
    ["6 2⍕3.14159", "  3.14"],
    ["6 2⍕3.14159 2.5", "  3.14  2.50"],
    ["6 2⍕¯1.5", " ¯1.50"],
    ["3 2⍕1000", "***"], // non ci sta
    ["5 0⍕1 22 333", "    1   22  333"],
  ]);
});

test("p⍕x con p negativo: notazione scientifica", () => {
  eqAll([
    ["¯2⍕12345.6", " 1.2E4"],
    ["¯3⍕0.000123456", " 1.23E¯4"],
  ]);
});

test("⍕: errori", () => {
  assert.ok(session("2⍕1 'a'").startsWith("DOMAIN ERROR"));
  assert.ok(session("1 2 3⍕1").startsWith("LENGTH ERROR"));
});

test("⍎t: esegue il testo", () => {
  eqAll([
    ["⍎'1+2'", "3"],
    ["⍎'⍳3'", "1 2 3"],
    ["x←5 ⋄ ⍎'x×2'", "10"],
    ["⍎'a←2 ⋄ a+1'", "3"], // più istruzioni
    ["⍎⍕3.5", "3.5"], // ⍎ e ⍕ sono una l'inversa dell'altra
    ["⍎'1 2 3'", "1 2 3"],
    ["+/⍎'1 2 3'", "6"],
  ]);
});

test("⍎ vede le variabili dell'ambito in cui si trova", () => {
  eqAll([
    ["{x←3 ⋄ ⍎'x+1'}0", "4"],
    ["{⍎'⍵+1'}5", "6"],
    ["{⍎'⍺×⍵'}⍨5", "25"],
  ]);
  eq("⍎'y←7' ⋄ y", "7"); // ⍎ di un'assegnazione non stampa (verificato con Dyalog)
  eq("⍎''", ""); // né ⍎ di un testo vuoto
});

test("⍎: gli errori nel testo vengono attribuiti a ⍎", () => {
  eq("⍎'1÷0'", "DOMAIN ERROR: Divide by zero\n      ⍎'1÷0'\n      ∧");
  assert.ok(session("⍎5").startsWith("DOMAIN ERROR"));
  assert.ok(session("⍎'1+'").startsWith("SYNTAX ERROR"));
  assert.ok(session("⍎'nonDefinito'").startsWith("VALUE ERROR"));
  eq("⍎'+'", "SYNTAX ERROR\n      ⍎'+'\n      ∧"); // una funzione senza argomento non è un valore
});
