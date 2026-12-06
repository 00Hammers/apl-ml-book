/* Lancia tutti i test:   node tools/run-tests.js [filtro]

   Ogni file in tools/tests/*.test.js registra i suoi test con test(nome, funzione).
   Se si passa un filtro, girano solo i file il cui nome lo contiene. */

const fs = require("fs");
const path = require("path");
const { tests } = require("./tests/helpers");

const filter = process.argv[2] || "";
const dir = path.join(__dirname, "tests");

for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".test.js") && f.includes(filter)).sort()) {
  tests.currentFile = file;
  require(path.join(dir, file));
}

let passed = 0;
const failures = [];

for (const t of tests) {
  try {
    t.run();
    passed += 1;
  } catch (error) {
    failures.push({ t, error });
  }
}

for (const { t, error } of failures) {
  console.log(`\n✗ [${t.file}] ${t.name}\n${error.message.replace(/^/gm, "    ")}`);
}
console.log(`\n${passed} test superati, ${failures.length} falliti (su ${tests.length}).`);
process.exit(failures.length === 0 ? 0 : 1);
