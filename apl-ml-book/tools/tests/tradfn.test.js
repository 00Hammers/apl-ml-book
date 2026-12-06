const { test, assert, apl, eq, eqAll, session } = require("./helpers");

/* Una funzione tradizionale scritta su più righe, come nell'editor */
const lines = (...rows) => rows.join("\n");

test("una funzione tradizionale diadica, monadica e senza argomenti", () => {
  eqAll([
    [lines("∇ r←a somma b", "  r←a+b", "∇", "1 somma 2"), "3"],
    [lines("∇ r←a somma b", "  r←a+b", "∇", "1 2 3 somma 10"), "11 12 13"],
    [lines("∇ r←quad x", "  r←x×x", "∇", "quad 5"), "25"],
    [lines("∇ saluta", "  'ciao'", "∇", "saluta"), "ciao"],
    [lines("∇ r←uno", "  r←1", "∇", "1+uno"), "2"], // una funzione senza argomenti vale come un valore
    [lines("∇r←quad x", "r←x×x", "∇", "quad 3"), "9"], // spazi e rientri sono facoltativi
  ]);
});

test("usarle con gli operatori, le dfn e le altre funzioni", () => {
  eqAll([
    [lines("∇ r←quad x", "  r←x×x", "∇", "quad¨1 2 3"), "1 4 9"],
    [lines("∇ r←quad x", "  r←x×x", "∇", "+/quad 1 2 3"), "14"],
    [lines("∇ r←a somma b", "  r←a+b", "∇", "somma/1 2 3 4"), "10"],
    [lines("∇ r←a somma b", "  r←a+b", "∇", "1 2 3 somma¨4 5 6"), "5 7 9"],
    [lines("∇ r←quad x", "  r←x×x", "∇", "{quad ⍵+1}5"), "36"], // da dentro una dfn
    [lines("∇ r←conta v", "  r←+/{⍵×2}¨v", "∇", "conta 1 2 3"), "12"], // una dfn dentro
    [lines("∇ r←quad x", "  r←x×x", "∇", "f←quad ⋄ f 4"), "16"],
  ]);
});

test("il risultato: shy, assente, mai assegnato", () => {
  eqAll([
    [lines("∇ {r}←setx v", "  x←v", "  r←v", "∇", "setx 5", "x"), "5"], // {r}← non stampa
    [lines("∇ {r}←setx v", "  r←v", "∇", "1+setx 7"), "8"], // ma il valore c'è
    [lines("∇ nothing", "  x←1", "∇", "nothing", "x"), "1"], // senza risultato: non stampa nulla
  ]);
  assert.ok(session(lines("∇ nothing", "∇", "1+nothing")).startsWith("VALUE ERROR: No result was provided when the context expected one"));
  assert.ok(session(lines("∇ nothing", "∇", "x←nothing")).startsWith("VALUE ERROR"));
  eq(lines("∇ r←f", "∇", "f"), "VALUE ERROR: Undefined name: f\n      f\n      ∧"); // r non è mai stato assegnato
});

test("le espressioni dentro una funzione stampano il loro valore; le assegnazioni no", () => {
  eq(lines("∇ show", "  1 2 3", "  x←4", "  x+1", "∇", "show"), "1 2 3\n5");
  eq(lines("∇ r←f", "  'dentro'", "  r←1", "∇", "f"), "dentro\n1");
});

test("variabili locali, globali e ambito dinamico", () => {
  eqAll([
    [lines("∇ r←f n;t", "  t←n×2", "  r←t+1", "∇", "f 3", "t"), "7\nVALUE ERROR: Undefined name: t\n      t\n      ∧"],
    [lines("g←10", "∇ bump", "  g←g+1", "∇", "bump", "bump", "g"), "12"], // senza dichiararla è la variabile globale
    [lines("g←10", "∇ r←f;g", "  g←1", "  r←g", "∇", "f", "g"), "1\n10"], // dichiarata: locale
    [lines("∇ r←outer n;k", "  k←n", "  r←inner 1", "∇", "∇ r←inner m", "  r←m+k", "∇", "outer 100"), "101"], // inner vede la k di outer
    [lines("∇ f", "  nuova←5", "∇", "f", "nuova"), "5"], // una variabile non esistente diventa globale
    [lines("∇ r←f x", "  r←x", "  x←99", "∇", "x←1", "f 5", "x"), "5\n1"], // un argomento è sempre locale
  ]);
});

test("una variabile locale dichiarata ma non assegnata nasconde quella esterna", () => {
  assert.ok(session(lines("x←5", "∇ r←f;x", "  r←x", "∇", "f")).startsWith("VALUE ERROR"));
});

test("⎕IO e le altre variabili di sistema: locali solo se dichiarate", () => {
  eqAll([
    [lines("∇ r←idx;⎕IO", "  ⎕IO←0", "  r←⍳3", "∇", "idx", "⍳3"), "0 1 2\n1 2 3"],
    [lines("∇ f", "  ⎕IO←0", "∇", "f", "⍳3"), "0 1 2"], // non dichiarato: il cambiamento resta
  ]);
});

test(":If :ElseIf :Else :EndIf", () => {
  const sign = lines("∇ r←sign x", "  :If x>0", "    r←1", "  :ElseIf x<0", "    r←¯1", "  :Else", "    r←0", "  :EndIf", "∇");
  eqAll([
    [sign + "\nsign 5", "1"],
    [sign + "\nsign ¯3", "¯1"],
    [sign + "\nsign 0", "0"],
    [lines("∇ r←f x", "  r←0", "  :If x", "    r←1", "  :EndIf", "∇", "f 1", "f 0"), "1\n0"], // senza :Else
    [lines("∇ r←f x", "  r←0", "  :If x>0", "    :If x>10", "      r←2", "    :Else", "      r←1", "    :EndIf", "  :EndIf", "∇", "f 5", "f 50", "f ¯1"), "1\n2\n0"], // annidati
  ]);
});

test(":While e :Repeat", () => {
  eqAll([
    [lines("∇ r←sumto n;i", "  r←0 ⋄ i←1", "  :While i≤n", "    r←r+i", "    i←i+1", "  :EndWhile", "∇", "sumto 100"), "5050"],
    [lines("∇ r←sumto n;i", "  r←0 ⋄ i←1", "  :While i≤n", "    r←r+i", "    i←i+1", "  :EndWhile", "∇", "sumto 0"), "0"], // zero giri
    [lines("∇ r←pow2 n", "  r←1", "  :Repeat", "    r←r×2", "  :Until r>n", "∇", "pow2 100"), "128"],
    [lines("∇ r←once", "  r←0", "  :Repeat", "    r←r+1", "  :Until 1", "∇", "once"), "1"], // almeno un giro
  ]);
});

test(":For: ogni elemento in ordine", () => {
  eqAll([
    [lines("∇ r←total v;e", "  r←0", "  :For e :In v", "    r←r+e", "  :EndFor", "∇", "total 1 2 3 4", "total ⍬"), "10\n0"],
    [lines("∇ r←f;i", "  r←⍬", "  :For i :In ⍳3", "    r←r,i×i", "  :EndFor", "∇", "f"), "1 4 9"],
    [lines("∇ r←f;c", "  r←''", "  :For c :In 'abc'", "    r←c,r", "  :EndFor", "∇", "f"), "cba"],
    [lines("∇ r←f;i;j", "  r←0", "  :For i :In 1 2 3", "    :For j :In 1 2", "      r←r+i×j", "    :EndFor", "  :EndFor", "∇", "f"), "18"], // annidati
  ]);
});

test(":Select, :Case, :CaseList, :Else", () => {
  const name = lines("∇ r←name n", "  :Select n", "  :Case 1", "    r←'uno'", "  :Case 2", "    r←'due'", "  :CaseList 3 4 5", "    r←'tanti'", "  :Else", "    r←'boh'", "  :EndSelect", "∇");
  eqAll([
    [name + "\nname 1", "uno"],
    [name + "\nname 2", "due"],
    [name + "\nname 4", "tanti"],
    [name + "\nname 9", "boh"],
    [lines("∇ r←f s", "  r←0", "  :Select s", "  :Case 'sì'", "    r←1", "  :EndSelect", "∇", "f 'sì'", "f 'no'"), "1\n0"], // senza :Else, e con testo
  ]);
});

test(":Leave, :Continue, :Return", () => {
  eqAll([
    [lines("∇ r←firstbig v;e", "  r←0", "  :For e :In v", "    :If e<10", "      :Continue", "    :EndIf", "    r←e", "    :Leave", "  :EndFor", "∇", "firstbig 3 7 12 5 30"), "12"],
    [lines("∇ r←f;i", "  r←0 ⋄ i←0", "  :While 1", "    i←i+1", "    :If i>5", "      :Leave", "    :EndIf", "    r←r+i", "  :EndWhile", "∇", "f"), "15"],
    [lines("∇ r←f;i", "  r←0 ⋄ i←0", "  :Repeat", "    i←i+1", "    :If 2|i", "      :Continue", "    :EndIf", "    r←r+i", "  :Until i≥6", "∇", "f"), "12"], // 2+4+6
    [lines("∇ r←early x", "  r←1", "  :If x>0", "    :Return", "  :EndIf", "  r←2", "∇", "early 5", "early ¯5"), "1\n2"],
    [lines("∇ r←f;i;j", "  r←0", "  :For i :In 1 2 3", "    :For j :In 1 2 3", "      :If j>i", "        :Leave", "      :EndIf", "      r←r+1", "    :EndFor", "  :EndFor", "∇", "f"), "6"], // :Leave esce dal ciclo più interno
  ]);
});

test("etichette e salti: →etichetta, →0, →⍬, →numero di riga", () => {
  eqAll([
    [lines("∇ r←count n", "  r←0", "L: r←r+1", "  →(r<n)/L", "∇", "count 5", "count 1"), "5\n1"],
    [lines("∇ r←stop", "  r←1", "  →0", "  r←2", "∇", "stop"), "1"],
    [lines("∇ r←f", "  r←1", "  →⍬", "  r←r+1", "∇", "f"), "2"], // un salto vuoto continua
    [lines("∇ r←f", "  r←1", "  →4", "  r←2", "  r←r+10", "∇", "f"), "11"], // →4 salta alla quarta riga del corpo
    [lines("∇ r←f", "  r←1", "  →End", "  r←2", "End: r←r+10", "∇", "f"), "11"],
    [lines("∇ r←f", "  r←0", "  :GoTo 4", "  r←5", "  r←r+1", "∇", "f"), "1"], // salta la riga 3
  ]);
});

test("ricorsione", () => {
  eq(lines("∇ r←fact n", "  :If n≤1", "    r←1", "  :Else", "    r←n×fact n-1", "  :EndIf", "∇", "fact 10"), "3628800");
  eq(lines("∇ r←fib n", "  :If n<2", "    r←n", "  :Else", "    r←(fib n-1)+fib n-2", "  :EndIf", "∇", "fib 15"), "610");
});

test("ridefinire una funzione, e definirla senza la riga di chiusura", () => {
  eq(lines("∇ r←f x", "  r←1", "∇", "∇ r←f x", "  r←2", "∇", "f 0"), "2");
  const interpreter = new apl.Interpreter();
  session(lines("∇ r←f x", "  r←x+1"), interpreter); // senza ∇ finale la definizione arriva fino in fondo
  assert.strictEqual(session("f 1", interpreter), "2");
});

test("un ∇ dentro una dfn su più righe non è l'inizio di una definizione", () => {
  eq(lines("f←{", "∇⍵", "}", "1+1"), "2");
  eq(lines("fact←{", "  ⍵≤1:1", "  ⍵×∇⍵-1", "}", "fact 5"), "120");
});

test("errori nel corpo di una funzione: riga e posizione", () => {
  eqAll([
    [lines("∇ r←bad x", "  r←1÷x", "∇", "bad 0"), "DOMAIN ERROR: Divide by zero\n      r←1÷x\n         ∧"],
    [lines("∇ r←f", "  r←1", "  undefined+1", "∇", "f"), "VALUE ERROR: Undefined name: undefined\n      undefined+1\n      ∧"],
  ]);
});

test("dopo un errore dentro una funzione l'ambito torna quello di prima", () => {
  const interpreter = new apl.Interpreter();
  session(lines("a←5", "∇ r←bad", "  r←1÷0", "∇"), interpreter);
  assert.ok(session("bad", interpreter).startsWith("DOMAIN ERROR"));
  assert.strictEqual(session("a", interpreter), "5");
});

test("condizioni: devono essere scalari 0 o 1", () => {
  const detail = ": Boolean singleton value required";
  assert.ok(session(lines("∇ f", "  :If 2", "    1", "  :EndIf", "∇", "f")).startsWith("DOMAIN ERROR" + detail));
  assert.ok(session(lines("∇ f", "  :If 1 0", "    1", "  :EndIf", "∇", "f")).startsWith("LENGTH ERROR" + detail));
  assert.ok(session(lines("∇ f", "  :While 'a'", "  :EndWhile", "∇", "f")).startsWith("DOMAIN ERROR" + detail));
});

test("errori nella definizione: strutture non chiuse o fuori posto, intestazione sbagliata", () => {
  for (const body of [
    [":If 1", "1"], // :If non chiuso
    [":If 1", "1", ":EndWhile"], // chiuso con quello sbagliato
    [":Else"], // :Else senza :If
    [":If 1", ":Else", ":ElseIf 1", ":EndIf"], // :ElseIf dopo :Else
    [":Leave"], // fuori da un ciclo
    [":Case 1"], // fuori da :Select
    [":EndIf"],
    [":For x"], // :For senza :In
    [":If"], // senza condizione
  ]) {
    assert.ok(session(lines("∇ f", ...body, "∇")).startsWith("SYNTAX ERROR"), body.join(" / "));
  }
  assert.ok(session("∇ 1+2\n∇").startsWith("SYNTAX ERROR"));
  assert.ok(session("∇").startsWith("SYNTAX ERROR"));
  assert.ok(session("∇ a b c d\n∇").startsWith("SYNTAX ERROR"));
});

test("le parole chiave che non conosciamo, e quelle fuori da una funzione", () => {
  assert.ok(session(lines("∇ f", "  :Trap 0", "  :EndTrap", "∇")).startsWith("NOT IMPLEMENTED"));
  eq(":If 1", "SYNTAX ERROR\n      :If 1\n      ∧"); // fuori da una funzione (verificato con Dyalog)
  assert.ok(session("→1").startsWith("NOT IMPLEMENTED"));
});

test("un nome già usato per un array non può diventare una funzione", () => {
  assert.ok(session("x←5\n∇ x\n∇").startsWith("SYNTAX ERROR: Invalid modified assignment"));
  assert.ok(session(lines("∇ r←f", "  r←1", "∇", "f←5")).startsWith("SYNTAX ERROR")); // né il contrario
});

test("un esempio da machine learning: la media mobile con un ciclo", () => {
  const moving = lines(
    "∇ r←k movavg v;i",
    "  r←⍬",
    "  :For i :In ⍳(≢v)-k-1",
    "    r←r,(+/v[(i-1)+⍳k])÷k",
    "  :EndFor",
    "∇"
  );
  eq(moving + "\n3 movavg 1 2 3 4 5 6", "2 3 4 5");
  eq(moving + "\n(3 movavg 1 2 3 4 5 6)≡(3+/1 2 3 4 5 6)÷3", "1"); // come la riduzione a finestre
});

test("l'errore in una funzione definita in un'esecuzione precedente mostra la riga giusta", () => {
  const interpreter = new apl.Interpreter();
  session(lines("∇ r←bad x", "  r←1÷x", "∇"), interpreter);
  assert.strictEqual(session("bad 0", interpreter), "DOMAIN ERROR: Divide by zero\n      r←1÷x\n         ∧");
  session("f←{⍵÷0}", interpreter);
  assert.strictEqual(session("f 1", interpreter), "DOMAIN ERROR: Divide by zero\n      f←{⍵÷0}\n          ∧"); // anche per una dfn: la riga è quella della definizione
});
