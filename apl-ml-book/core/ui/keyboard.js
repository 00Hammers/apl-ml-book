/* Tastiera APL virtuale.

   Un'unica tastiera, fissa in fondo alla pagina, che scrive nell'ultimo editor
   in cui hai cliccato. I tasti non rubano il focus, quindi il cursore resta dov'era. */

(function (Book) {
  const { h } = Book;
  const TIP_DEFAULT = "Clicca in un editor, poi sui glifi per inserirli. Passa il mouse su un glifo per leggerne il significato.";

  let activeEditor = null; // ultimo textarea con il focus

  document.addEventListener("focusin", (event) => {
    if (event.target.matches("textarea.apl-editor")) activeEditor = event.target;
  });

  function insertText(text) {
    if (!activeEditor || !activeEditor.isConnected) return;
    activeEditor.focus();
    activeEditor.setRangeText(text, activeEditor.selectionStart, activeEditor.selectionEnd, "end");
    activeEditor.dispatchEvent(new Event("input")); // avvisa chi ascolta (salvataggio bozza, altezza)
  }

  function buildKey([text, tip], tipLine) {
    return h("button", {
      class: "key",
      type: "button",
      "aria-label": text,
      onmousedown: (event) => event.preventDefault(), // non toglie il focus all'editor
      onclick: () => insertText(text),
      onmouseenter: () => (tipLine.textContent = `${text}\u2003${tip}`),
      onmouseleave: () => (tipLine.textContent = TIP_DEFAULT),
    }, text);
  }

  function buildGroup(group, tipLine) {
    return h("div", { class: "key-group" },
      h("span", { class: "key-group-name" }, group.name),
      group.keys.map((key) => buildKey(key, tipLine))
    );
  }

  Book.keyboard = {
    /* Costruisce la tastiera dentro `container`. */
    mount(container) {
      const tipLine = h("span", { class: "tip" }, TIP_DEFAULT);
      container.append(
        h("div", { class: "keyboard-head" }, tipLine),
        h("div", { class: "keyboard-body" }, Book.glyphGroups.map((g) => buildGroup(g, tipLine)))
      );
    },

    toggle(container) {
      container.classList.toggle("collapsed");
    },
  };
})((window.APLBook = window.APLBook || {}));
