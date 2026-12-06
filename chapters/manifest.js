/* Elenco dei capitoli, nell'ordine in cui compaiono nell'indice.

   Ogni voce è { id, title, status? }:
     id      nome della cartella in chapters/ (es. "00-pensare-per-array");
             il numero davanti al primo trattino è quello mostrato nell'indice
     title   titolo mostrato nell'indice
     status  "planned" per un capitolo previsto ma non ancora scritto: appare in grigio
             e non si può aprire. Se manca, il capitolo è considerato pronto.

   Per aggiungere un capitolo: crea chapters/<id>/chapter.js e aggiungi qui una riga. */

window.APLBook = window.APLBook || {};

APLBook.manifest = [
  // Per vedere un capitolo di esempio con tutti i tipi di blocco, togli i due // qui sotto:
  // { id: "99-esempio", title: "Esempio di tutti i blocchi" },
];
