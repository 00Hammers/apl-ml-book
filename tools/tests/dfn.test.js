const { test, assert, apl, eq, eqAll, session, toJs, valueOf, shapeOf } = require("./helpers");

test("una dfn: ⍵ è l'argomento destro, ⍺ il sinistro", () => {
  eqAll([
    ["{⍵+1}5", "6"],
    ["{⍵+1}1 2 3", "2 3 4"],
    ["1 {⍺+⍵} 2", "3"],
    ["1 2 3{⍺×⍵}4 5 6", "4 10 18"],
    ["3{⍵}4", "4"], // ⍺ può non servire
    ["{⍵}1 2", "1 2"],
    ["{(+/⍵)÷≢⍵}1 2 3 4", "2.5"],
  ]);
});

test("dare un nome a una dfn", () => {
  eqAll([
    ["sq←{⍵×⍵} ⋄ sq 4", "16"],
    ["sq←{⍵×⍵} ⋄ sq 1 2 3", "1 4 9"],
    ["plus←{⍺+⍵} ⋄ 1 2 plus 3 4", "4 6"],
    ["sq←{⍵×⍵} ⋄ +/sq 1 2 3", "14"], // una catena di funzioni
    ["f←{⍵+1} ⋄ f f f 0", "3"],
    ["sq←{⍵×⍵} ⋄ sq←{⍵+1} ⋄ sq 5", "6"], // una funzione può essere ridefinita con un'altra
    ["x←1 ⋄ x←2 ⋄ x", "2"],
  ]);
});

test("un nome non cambia classe: da funzione ad array o viceversa è un SYNTAX ERROR (verificato con Dyalog)", () => {
  assert.ok(session("sq←{⍵×⍵}\nsq←5").startsWith("SYNTAX ERROR: Invalid modified assignment, or an attempt was made to change nameclass on assignment"));
  assert.ok(session("x←5\nx←+").startsWith("SYNTAX ERROR: Can't change nameclass on assignment"));
  assert.ok(session("x←5\nx←{⍵}").startsWith("SYNTAX ERROR"));
  eq("x←5 ⋄ {x←+ ⋄ 1 x 2}0", "3"); // dentro una dfn x è un'altra variabile, locale
});

test("le funzioni restano nel workspace tra un'esecuzione e l'altra, fino al reset", () => {
  const interpreter = new apl.Interpreter();
  assert.strictEqual(session("sq←{⍵×⍵}", interpreter), "");
  assert.strictEqual(session("sq 5", interpreter), "25");
  interpreter.reset();
  assert.ok(session("sq 5", interpreter).startsWith("VALUE ERROR: Undefined name: sq"));
});

test("guardie: cond : espressione", () => {
  eqAll([
    ["{⍵>0:'pos' ⋄ 'non pos'}5", "pos"],
    ["{⍵>0:'pos' ⋄ 'non pos'}¯5", "non pos"],
    ["{⍵<0:¯1 ⋄ ⍵=0:0 ⋄ 1}¯7", "¯1"],
    ["{⍵<0:¯1 ⋄ ⍵=0:0 ⋄ 1}0", "0"],
    ["{⍵<0:¯1 ⋄ ⍵=0:0 ⋄ 1}9", "1"],
    ["{(⍵>0):⍵ ⋄ -⍵}¯5", "5"],
  ]);
});

test("guardie: la condizione deve valere 0 o 1", () => {
  eq("{⍵:1}2", "DOMAIN ERROR: Boolean singleton value required\n      {⍵:1}2\n        ∧");
  assert.ok(session("{⍵:1}1 0").startsWith("LENGTH ERROR: Boolean singleton value required")); // più di un elemento
  assert.ok(session("{'a':1}0").startsWith("DOMAIN ERROR: Boolean singleton value required"));
});

test("l'istruzione che dà un valore (non un'assegnazione) termina la dfn", () => {
  eqAll([
    ["{x←1 ⋄ x+1 ⋄ 99}0", "2"], // il 99 non si raggiunge
    ["{1 ⋄ 2}0", "1"],
    ["{x←5 ⋄ x+1}0", "6"],
  ]);
});

test("risultato shy: una dfn che finisce con un'assegnazione non stampa, ma il valore c'è", () => {
  eqAll([
    ["{x←1 ⋄ y←2}0", ""],
    ["z←{x←3}0 ⋄ z", "3"],
    ["1+{x←3}0", "4"],
    ["{x←3}0 ⋄ 7", "7"],
  ]);
});

test("i nomi assegnati dentro una dfn sono locali", () => {
  eqAll([
    ["{x←5 ⋄ x+1}0\nx", "6\nVALUE ERROR: Undefined name: x\n      x\n      ∧"],
    ["x←1 ⋄ {x←2 ⋄ x}0 ⋄ x", "2\n1"], // x di fuori non cambia
    ["x←10 ⋄ {x+⍵}1", "11"], // ma si legge
    ["{a←⍵+1 ⋄ a×2}3", "8"],
  ]);
});

test("una dfn dentro un'altra vede le variabili di quella esterna", () => {
  eqAll([
    ["g←{k←10 ⋄ h←{⍵+k} ⋄ h ⍵} ⋄ g 5", "15"],
    ["g←{h←{⍵×2} ⋄ h ⍵+1} ⋄ g 5", "12"],
    ["{k←1 ⋄ {k+⍵}⍵}5", "6"],
  ]);
});

test("una dfn non può restituire una funzione", () => {
  assert.ok(session("mk←{k←⍵ ⋄ {⍵+k}} ⋄ mk 1").startsWith("SYNTAX ERROR"));
});

test("⍺←valore: il valore di partenza di ⍺ quando la dfn si chiama con un solo argomento", () => {
  eqAll([
    ["add←{⍺←10 ⋄ ⍺+⍵} ⋄ add 5", "15"],
    ["add←{⍺←10 ⋄ ⍺+⍵} ⋄ 3 add 5", "8"],
    ["pow←{⍺←2 ⋄ ⍺*⍵} ⋄ pow 5", "32"],
    ["pow←{⍺←2 ⋄ ⍺*⍵} ⋄ 3 pow 2", "9"],
  ]);
});

test("senza ⍵ o ⍺ definiti: VALUE ERROR", () => {
  eq("{⍺+⍵}1", "VALUE ERROR\n      {⍺+⍵}1\n       ∧"); // dentro una dfn: VALUE ERROR
  eq("⍵", "SYNTAX ERROR\n      ⍵\n      ∧"); // fuori da una dfn: SYNTAX ERROR
});

test("ricorsione con ∇", () => {
  eqAll([
    ["fact←{⍵≤1:1 ⋄ ⍵×∇⍵-1} ⋄ fact 5", "120"],
    ["fact←{⍵≤1:1 ⋄ ⍵×∇⍵-1} ⋄ fact 10", "3628800"],
    ["fib←{⍵<2:⍵ ⋄ (∇⍵-1)+∇⍵-2} ⋄ fib 15", "610"],
    ["12{⍵=0:⍺ ⋄ ⍵∇⍵|⍺}18", "6"], // massimo comun divisore, ricorsione diadica
    ["{⍵=0:0 ⋄ 1+∇⍵-1}200", "200"],
    ["{⍵≤1:⍵ ⋄ ∇⍵÷2}100", "0.78125"],
  ]);
  eq("fact←{⍵≤1:1 ⋄ ⍵×fact ⍵-1} ⋄ fact 6", "720"); // anche chiamandosi per nome
});

test("una ricorsione senza fine dà WS FULL", () => {
  assert.ok(session("{∇⍵}1").startsWith("WS FULL"));
  assert.strictEqual(session("1+1", new apl.Interpreter()), "2"); // e l'interprete continua a funzionare
});

test("dopo un errore dentro una dfn l'ambito torna quello di prima", () => {
  const interpreter = new apl.Interpreter();
  session("a←5", interpreter);
  assert.ok(session("{b←1 ⋄ 1÷0}0", interpreter).startsWith("DOMAIN ERROR"));
  assert.strictEqual(session("a", interpreter), "5");
  assert.ok(session("b", interpreter).startsWith("VALUE ERROR")); // b era locale
});

test("dentro una dfn ⎕IO e le altre variabili di sistema sono locali", () => {
  eqAll([
    ["{⎕IO←0 ⋄ ⍳3}0", "0 1 2"],
    ["{⎕IO←0 ⋄ ⍳3}0 ⋄ ⍳3", "0 1 2\n1 2 3"],
    ["{⎕PP←3 ⋄ ⎕←○1}0 ⋄ ○1", "3.14\n3.141592654"], // dentro si stampa con ⎕PP←3, fuori no
    ["{⎕IO←0 ⋄ ⍳⍵}3 ⋄ ⎕IO", "0 1 2\n1"],
  ]);
});

test("assegnazione indicizzata dentro una dfn", () => {
  eqAll([
    ["{v←⍳3 ⋄ v[2]←9 ⋄ v}0", "1 9 3"],
    ["{m←2 2⍴0 ⋄ m[1;]←⍵ ⋄ m}7", "7 7\n0 0"],
  ]);
});

test("una dfn su più righe", () => {
  const source = ["f←{", "  a←⍵+1", "  a×2", "}", "f 3"].join("\n");
  eq(source, "8");
  const guards = ["g←{", "  ⍵<0:'neg'", "  ⍵=0:'zero'", "  'pos'", "}", "g 5"].join("\n");
  eq(guards, "pos");
});

test("dfn come operando degli operatori", () => {
  eqAll([
    ["{⍵+1}¨1 2 3", "2 3 4"],
    ["{⍺+⍵}/1 2 3 4", "10"],
    ["{⍺-⍵}/1 2 3 4", "¯2"], // da destra: 1-(2-(3-4))
    ["{⍺+⍵}\\1 2 3", "1 3 6"],
    ["+/{⍵×⍵}1 2 3", "14"],
    ["1 2 3{⍺+⍵}¨4 5 6", "5 7 9"],
    ["{⍵}⍨5", "5"],
    ["2 {⍺×⍵}⍨ 3", "6"],
    ["sq←{⍵×⍵} ⋄ sq¨1 2 3", "1 4 9"],
    ["sq←{⍵×⍵} ⋄ +/sq¨1 2 3", "14"],
    ["3 {⍺+⍵}⍨ 10", "13"],
  ]);
  assert.deepStrictEqual(toJs(valueOf("{⍳⍵}¨1 2 3")), [[1], [1, 2], [1, 2, 3]]); // risultati annidati
});

test("dfn ed elementi annidati: each e ⊃", () => {
  eqAll([
    ["+/¨(1 2)(3 4 5)", "3 12"],
    ["{+/⍵}¨(1 2)(3 4 5)", "3 12"],
    ["⍴{⍵}¨1 2 3", "3"],
  ]);
});

test("errori dentro una dfn: la riga è quella in cui si trova il codice", () => {
  eqAll([
    ["{⍵÷0}1", "DOMAIN ERROR: Divide by zero\n      {⍵÷0}1\n        ∧"],
    ["{1 2+1 2 3}0", "LENGTH ERROR: Mismatched left and right argument shapes\n      {1 2+1 2 3}0\n          ∧"],
    ["f←{\n  a←1\n  a÷0\n}\nf 0", "DOMAIN ERROR: Divide by zero\n      a÷0\n       ∧"],
  ]);
});

test("una funzione usata dove serve un array: SYNTAX ERROR", () => {
  eqAll([
    ["{⍵}", "SYNTAX ERROR: Missing right argument\n      {⍵}\n        ∧"],
    ["f←{⍵} ⋄ f", "SYNTAX ERROR: Missing right argument\n      f←{⍵} ⋄ f\n              ∧"],
  ]);
  assert.ok(session("1+{⍵}").startsWith("SYNTAX ERROR"));
  assert.ok(session("f←{⍵} ⋄ 1 2,f").startsWith("SYNTAX ERROR"));
  assert.ok(session("f←+ ⋄ 1+f").startsWith("SYNTAX ERROR"));
});

test("le funzionalità non ancora disponibili", () => {
  assert.ok(session("{⍺⍺ ⍵}").startsWith("NOT IMPLEMENTED"));
  assert.ok(session("{⍵⍵}").startsWith("NOT IMPLEMENTED"));
  assert.ok(session("{:If ⍵}1").startsWith("SYNTAX ERROR")); // nelle dfn non ci sono strutture di controllo
});
