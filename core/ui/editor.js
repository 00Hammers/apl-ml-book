/* Editor di codice APL: riquadro di testo + pulsante Esegui + cella di output.

   Uso:
     const editor = Book.createEditor({ code: "1 2 3+4", onInput: fn, actions: [bottone] });
     parent.append(editor.el);
     editor.getCode();   // testo attuale
     editor.run();       // esegue, mostra l'output e restituisce { output, error }

   `actions` sono pulsanti extra da mettere accanto a Esegui (li usano gli esercizi). */

(function (Book) {
  const { h } = Book;
  const MIN_ROWS = 3;
  const MAX_ROWS = 18;

  function showResult(outputEl, { output, error }) {
    const parts = [];
    if (output) parts.push(error && !output.endsWith("\n") ? output + "\n" : output);
    if (error) parts.push(h("span", { class: "error" }, error));
    if (parts.length === 0) parts.push(h("span", { class: "empty" }, "(nessun output)"));

    outputEl.hidden = false;
    outputEl.replaceChildren(...parts);
  }

  Book.createEditor = function ({ code = "", onInput, actions = [] } = {}) {
    const textarea = h("textarea", { class: "apl-editor", spellcheck: "false", rows: MIN_ROWS });
    const outputEl = h("pre", { class: "output", hidden: true });
    textarea.value = code;

    function fitHeight() {
      const lines = textarea.value.split("\n").length;
      textarea.rows = Math.min(MAX_ROWS, Math.max(MIN_ROWS, lines));
    }

    function run() {
      const result = Book.interpreter.run(textarea.value);
      showResult(outputEl, result);
      return result;
    }

    textarea.addEventListener("input", () => {
      fitHeight();
      if (onInput) onInput(textarea.value);
    });

    textarea.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        run();
      } else if (event.key === "Tab" && !event.shiftKey) {
        event.preventDefault(); // il Tab inserisce due spazi invece di spostare il focus
        textarea.setRangeText("  ", textarea.selectionStart, textarea.selectionEnd, "end");
        textarea.dispatchEvent(new Event("input"));
      }
    });

    fitHeight();

    const bar = h("div", { class: "editor-bar" },
      h("button", { class: "btn btn-primary", type: "button", onclick: run }, "Esegui"),
      actions,
      h("span", { class: "hint-text" }, "Ctrl+Invio per eseguire")
    );

    return {
      el: h("div", { class: "editor" }, textarea, bar, outputEl),
      getCode: () => textarea.value,
      run,
    };
  };
})((window.APLBook = window.APLBook || {}));
