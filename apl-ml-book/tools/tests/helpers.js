/* Strumenti per scrivere i test. */

const assert = require("assert");
const { loadInterpreter } = require("../load-interpreter");

const apl = loadInterpreter();
const tests = [];

function test(name, run) {
  tests.push({ name, run, file: tests.currentFile });
}

/* Esegue `source` in un interprete nuovo e restituisce la "trascrizione": l'output seguito
   dall'eventuale messaggio d'errore, senza l'a capo finale. */
function session(source, interpreter = new apl.Interpreter()) {
  const { output, error } = interpreter.run(source);
  return (output + (error ? error + "\n" : "")).replace(/\n$/, "");
}

/* Controlla che `source` produca esattamente `expected`. */
function eq(source, expected) {
  assert.strictEqual(session(source), expected, `\n  sorgente: ${JSON.stringify(source)}`);
}

/* Come eq, ma per molti casi insieme: cases è una lista di [sorgente, atteso]. */
function eqAll(cases) {
  cases.forEach(([source, expected]) => eq(source, expected));
}

/* Valore (array) dell'ultima istruzione, per controlli sui dati e non sul testo. */
const valueOf = (source) => new apl.Interpreter().valueOf(source);

/* Da array a JavaScript: scalari come valore, vettori come liste, annidati ricorsivi. */
function toJs(array) {
  const element = (e) => (e instanceof apl.Arr ? toJs(e) : e);
  return array.rank === 0 ? element(array.data[0]) : array.data.map(element);
}

const shapeOf = (source) => valueOf(source).shape;

module.exports = { assert, apl, tests, test, session, eq, eqAll, valueOf, toJs, shapeOf };
