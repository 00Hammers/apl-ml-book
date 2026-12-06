/* Progressi dell'utente: esercizi completati e bozze di codice.

   Tutto sta in un unico oggetto salvato in localStorage:
     {
       exercises: { "<idCapitolo>/<idEsercizio>": { done: true, code: "..." } },
       totals:    { "<idCapitolo>": numeroDiEsercizi }
     }

   Se localStorage non è disponibile il libro funziona lo stesso, ma senza memoria. */

(function (Book) {
  const STORAGE_KEY = "apl-ml-book:progress:v1";
  const listeners = [];

  const emptyData = () => ({ exercises: {}, totals: {} });

  function load() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || emptyData();
    } catch {
      return emptyData();
    }
  }

  let data = load();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* localStorage non disponibile: si continua senza salvare */
    }
  }

  function notify() {
    listeners.forEach((fn) => fn());
  }

  function entry(key) {
    return (data.exercises[key] = data.exercises[key] || {});
  }

  Book.progress = {
    /* Chiama fn ogni volta che i progressi cambiano (serve all'indice). */
    onChange(fn) {
      listeners.push(fn);
    },

    getCode: (key) => (data.exercises[key] || {}).code,
    isDone: (key) => Boolean((data.exercises[key] || {}).done),

    setCode(key, code) {
      entry(key).code = code;
      save();
    },

    setDone(key) {
      entry(key).done = true;
      save();
      notify();
    },

    setTotal(chapterId, total) {
      data.totals[chapterId] = total;
      save();
      notify();
    },

    /* Esercizi completati e totali di un capitolo (total è 0 se non ancora aperto). */
    stats(chapterId) {
      const done = Object.keys(data.exercises).filter(
        (key) => key.startsWith(chapterId + "/") && data.exercises[key].done
      ).length;
      return { done, total: data.totals[chapterId] || 0 };
    },

    exportJson: () => JSON.stringify(data, null, 2),

    /* Sostituisce i progressi con quelli di un file esportato. Lancia un errore se non valido. */
    importJson(text) {
      const imported = JSON.parse(text);
      if (!imported || typeof imported.exercises !== "object" || typeof imported.totals !== "object") {
        throw new Error("Il file non contiene progressi di questo libro.");
      }
      data = imported;
      save();
      notify();
    },
  };
})((window.APLBook = window.APLBook || {}));
