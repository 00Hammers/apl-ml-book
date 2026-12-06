/* Carica l'interprete in Node, come farebbe il browser.

   L'elenco dei file si legge da index.html (i tag <script> sotto core/interpreter/),
   così non c'è un secondo elenco da tenere aggiornato. */

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ROOT = path.join(__dirname, "..");

function loadInterpreter() {
  globalThis.window = globalThis; // i file usano window.APLBook, come nel browser

  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const files = [...html.matchAll(/src="(core\/interpreter\/[^"]+)"/g)].map((m) => m[1]);

  for (const file of files) {
    vm.runInThisContext(fs.readFileSync(path.join(ROOT, file), "utf8"), { filename: file });
  }
  return globalThis.APLBook.apl;
}

module.exports = { loadInterpreter };
