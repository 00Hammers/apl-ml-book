/* Glifi mostrati nella tastiera virtuale, divisi per gruppi.

   Ogni tasto è [testoInserito, suggerimento]. Il suggerimento appare sopra la tastiera
   quando ci si passa sopra col mouse. Per modificare o aggiungere un glifo basta
   toccare questo file: la tastiera si costruisce da sola.

   Mancano di proposito i simboli che si scrivono già con la tastiera normale
   (+ - * | ! ? , / \ . ~ @ ( ) [ ] { } ; : ' = < >). */

(function (Book) {
  Book.glyphGroups = [
    {
      name: "Aritmetica",
      keys: [
        ["×", "Monadica: segno\nDiadica: moltiplicazione"],
        ["÷", "Monadica: reciproco\nDiadica: divisione"],
        ["⌈", "Monadica: arrotonda per eccesso\nDiadica: massimo"],
        ["⌊", "Monadica: arrotonda per difetto\nDiadica: minimo"],
        ["⍟", "Monadica: logaritmo naturale\nDiadica: logaritmo in base ⍺"],
        ["○", "Monadica: π × ⍵\nDiadica: funzioni circolari (1○ seno, 2○ coseno, 3○ tangente)"],
        ["⌹", "Monadica: inversa di matrice\nDiadica: divisione matriciale (risolve sistemi, minimi quadrati)"],
      ],
    },
    {
      name: "Confronto e logica",
      keys: [
        ["≠", "Monadica: maschera dei primi elementi unici\nDiadica: diverso"],
        ["≤", "Diadica: minore o uguale"],
        ["≥", "Diadica: maggiore o uguale"],
        ["∧", "Diadica: AND (per non booleani: minimo comune multiplo)"],
        ["∨", "Diadica: OR (per non booleani: massimo comun divisore)"],
        ["⍲", "Diadica: NAND"],
        ["⍱", "Diadica: NOR"],
        ["≡", "Monadica: profondità di annidamento\nDiadica: identico (match)"],
        ["≢", "Monadica: tally (numero di elementi del primo asse)\nDiadica: non identico"],
        ["∊", "Monadica: appiattisce (enlist)\nDiadica: appartenenza (⍺∊⍵)"],
        ["⍷", "Diadica: trova le occorrenze di ⍺ dentro ⍵"],
        ["⍸", "Monadica: dove (indici degli 1)\nDiadica: indice di intervallo"],
      ],
    },
    {
      name: "Array",
      keys: [
        ["⍴", "Monadica: forma (dimensioni)\nDiadica: rimodella (⍺⍴⍵)"],
        ["⍳", "Monadica: generatore di indici\nDiadica: posizione della prima occorrenza (⍺⍳⍵)"],
        ["⌽", "Monadica: inverti\nDiadica: ruota"],
        ["⊖", "Monadica: inverti sul primo asse\nDiadica: ruota sul primo asse"],
        ["⍉", "Monadica: trasposta\nDiadica: trasposizione con assi permutati"],
        ["↑", "Monadica: mix (annidato → array di rango maggiore)\nDiadica: prendi (take)"],
        ["↓", "Monadica: split (matrice → vettore di vettori)\nDiadica: scarta (drop)"],
        ["⊂", "Monadica: racchiude in uno scalare (enclose)\nDiadica: enclose partizionato"],
        ["⊃", "Monadica: primo elemento (first)\nDiadica: estrae da annidato (pick)"],
        ["⊆", "Monadica: nest\nDiadica: partizione"],
        ["∪", "Monadica: elementi unici\nDiadica: unione"],
        ["∩", "Diadica: intersezione"],
        ["⍋", "Monadica: indici che ordinano in modo crescente"],
        ["⍒", "Monadica: indici che ordinano in modo decrescente"],
        ["⊥", "Diadica: decodifica (da base ⍺ a numero)"],
        ["⊤", "Diadica: codifica (da numero a base ⍺)"],
        ["⌷", "Diadica: indicizza (⍺⌷⍵)"],
        ["⍪", "Monadica: trasforma in colonna\nDiadica: concatena sul primo asse"],
        ["⍕", "Monadica: converte in testo\nDiadica: formatta con larghezza e decimali"],
        ["⍎", "Monadica: esegue il testo come codice APL"],
        ["⊢", "Monadica: identità\nDiadica: restituisce ⍵"],
        ["⊣", "Monadica: identità\nDiadica: restituisce ⍺"],
        ["⍬", "Vettore numerico vuoto (zilde)"],
      ],
    },
    {
      name: "Operatori",
      keys: [
        ["¨", "each: applica la funzione a ogni elemento"],
        ["⍨", "commuta: ⍺ f⍨ ⍵ equivale a ⍵ f ⍺ (e f⍨ ⍵ equivale a ⍵ f ⍵)"],
        ["∘", "compone: f∘g (con . forma il prodotto esterno ∘.f)"],
        ["⍣", "potenza: f⍣n applica f n volte (f⍣≡ fino a convergenza)"],
        ["⍤", "rank: applica la funzione alle celle di rango n"],
        ["⌸", "key: raggruppa per chiave"],
        ["⍥", "over: f⍥g applica g agli argomenti, poi f"],
        ["⌿", "riduzione / replicazione sul primo asse"],
        ["⍀", "scansione / espansione sul primo asse"],
      ],
    },
    {
      name: "Sintassi",
      keys: [
        ["←", "Assegnazione"],
        ["→", "Salto (nelle funzioni tradizionali)"],
        ["⍵", "Argomento destro di una dfn"],
        ["⍺", "Argomento sinistro di una dfn"],
        ["⍺⍺", "Operando sinistro, in un operatore definito con una dfn"],
        ["⍵⍵", "Operando destro, in un operatore definito con una dfn"],
        ["∇", "Ricorsione in una dfn; delimita le funzioni tradizionali"],
        ["⋄", "Separatore di istruzioni sulla stessa riga"],
        ["⍝", "Commento fino a fine riga"],
        ["¯", "Meno alto: segno dei numeri negativi (¯3, non -3)"],
      ],
    },
    {
      name: "Sistema",
      keys: [
        ["⎕", "Mostra a video / legge l'input"],
        ["⍞", "Input da tastiera, testo grezzo"],
        ["⎕IO", "Origine degli indici (0 o 1)"],
        ["⎕PP", "Cifre significative stampate"],
        ["⎕CT", "Tolleranza nei confronti tra numeri"],
        ["⎕RL", "Seme del generatore casuale"],
      ],
    },
  ];
})((window.APLBook = window.APLBook || {}));
