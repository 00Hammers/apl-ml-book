/* Prepara la verifica contro Dyalog.

     node tools/verifica.js stage1

   Legge tools/verifica/<nome>.txt (una espressione per riga; le righe che iniziano con ⍝
   sono titoli) e scrive, nella stessa cartella:

     <nome>.dyalog.txt   il file da dare in pasto a Dyalog: prima di ogni espressione stampa
                         un marcatore "@@N espressione", così l'output è leggibile e confrontabile
     <nome>-atteso.txt   quello che il NOSTRO interprete produce, nello stesso formato

   Poi tools/verifica.sh esegue Dyalog sul primo file e confronta con il secondo. */

const fs = require("fs");
const path = require("path");
const { loadInterpreter } = require("./load-interpreter");

const name = process.argv[2];
if (!name) {
  console.error("Uso: node tools/verifica.js <nome>   (es. stage1)");
  process.exit(1);
}

const apl = loadInterpreter();
const interpreter = new apl.Interpreter(); // un solo workspace per tutta la lista, come in una sessione
const dir = path.join(__dirname, "verifica");
const lines = fs.readFileSync(path.join(dir, `${name}.txt`), "utf8").split(/\r?\n/);

const forDyalog = [];
const expected = [];
let count = 0;

/* Le funzioni tradizionali (∇ ... ∇) sono più righe: per Dyalog si traducono in una sola riga
   ⎕FX, che le definisce anche in modalità a pipe e dà in risposta il nome della funzione. */
const quote = (text) => `'${text.replace(/'/g, "''")}'`;
const toFx = (rows) => (rows.length === 1 ? `⎕FX ,${quote(rows[0])}` : `⎕FX ,¨${rows.map(quote).join(" ")}`);

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  if (line.trim() === "" || line.trim().startsWith("⍝")) continue; // titoli e righe vuote non servono

  count += 1;
  const isDefinition = line.trim().startsWith("∇") && line.trim() !== "∇";
  let unit = [line];
  if (isDefinition) {
    // dalla riga di intestazione alla riga fatta del solo ∇
    let j = i + 1;
    while (j < lines.length && lines[j].trim() !== "∇") j += 1;
    unit = lines.slice(i, j + 1);
    i = j;
  }

  const header = isDefinition ? unit[0].trim().slice(1).trim() : line;
  const marker = `@@${count} ${isDefinition ? "∇ " + header : line}`;

  let dyalogLine = line;
  if (isDefinition) {
    const closes = unit[unit.length - 1].trim() === "∇";
    const body = unit.slice(1, closes ? -1 : undefined);
    dyalogLine = toFx([header, ...body]);
  }
  forDyalog.push(`⎕←${quote(marker)}`, dyalogLine);

  const { output, error } = interpreter.run(unit.join("\n"));
  expected.push(marker);
  if (output) expected.push(output.replace(/\n$/, ""));
  if (error) expected.push(error);
}

fs.writeFileSync(path.join(dir, `${name}.dyalog.txt`), forDyalog.join("\n") + "\n");
fs.writeFileSync(path.join(dir, `${name}-atteso.txt`), expected.join("\n") + "\n");
console.log(`${count} espressioni: scritti ${name}.dyalog.txt e ${name}-atteso.txt in tools/verifica/`);
