/* Avvio dell'applicazione: indice dei capitoli, navigazione e strumenti.

   La pagina mostrata dipende dall'indirizzo: index.html#/00-nome-capitolo.
   I capitoli si caricano solo quando li apri (chapters/<id>/chapter.js). */

(function (Book) {
  const { h } = Book;

  const tocEl = document.getElementById("toc");
  const toolsEl = document.getElementById("tools");
  const contentEl = document.getElementById("content");
  const keyboardEl = document.getElementById("keyboard");

  const manifest = Book.manifest || [];
  const isReady = (entry) => entry.status !== "planned";
  const currentId = () => location.hash.replace(/^#\/?/, "");

  /* ---------- Capitoli ---------- */

  Book.chapters = {};

  /* Chiamata da ogni chapter.js per consegnare il proprio contenuto. */
  Book.registerChapter = function (chapter) {
    Book.chapters[chapter.id] = chapter;
  };

  function loadChapter(id) {
    if (Book.chapters[id]) return Promise.resolve(Book.chapters[id]);

    return new Promise((resolve, reject) => {
      const path = `chapters/${id}/chapter.js`;
      const script = h("script", { src: path });

      script.onload = () => {
        if (Book.chapters[id]) resolve(Book.chapters[id]);
        else reject(new Error(`${path} non registra un capitolo con id "${id}".`));
      };
      script.onerror = () => reject(new Error(`Impossibile caricare ${path}.`));
      document.head.append(script);
    });
  }

  /* ---------- Indice ---------- */

  function renderToc() {
    if (manifest.length === 0) {
      tocEl.replaceChildren(h("p", { class: "toc-item planned" }, "Nessun capitolo per ora."));
      return;
    }

    tocEl.replaceChildren(...manifest.map((entry) => {
      const number = h("span", { class: "toc-number" }, entry.id.split("-")[0]);
      const title = h("span", { class: "toc-title" }, entry.title);

      if (!isReady(entry)) {
        return h("div", { class: "toc-item planned", title: "In arrivo" }, number, title);
      }

      const { done, total } = Book.progress.stats(entry.id);
      return h("a", {
          class: "toc-item" + (entry.id === currentId() ? " active" : ""),
          href: `#/${entry.id}`,
        },
        number, title,
        total > 0 && h("span", { class: "toc-progress" }, `${done}/${total}`)
      );
    }));
  }

  /* ---------- Pagine ---------- */

  function showWelcome() {
    const first = manifest.find(isReady);

    contentEl.replaceChildren(h("div", { class: "welcome" },
      h("h2", {}, "Machine learning da zero, in APL"),
      h("p", {}, "Un percorso interattivo: si parte dai concetti, si scrive il codice in Dyalog APL e lo si verifica subito nella pagina."),
      first
        ? h("p", {}, h("a", { href: `#/${first.id}` }, `Inizia dal capitolo "${first.title}"`))
        : h("p", {}, "Non ci sono ancora capitoli. Si aggiungono in chapters/manifest.js (istruzioni nel README).")
    ));
  }

  function showMessage(text) {
    contentEl.replaceChildren(h("div", { class: "welcome" }, h("p", {}, text)));
  }

  /* Link "precedente / successivo" in fondo al capitolo */
  function chapterNav(entry) {
    const ready = manifest.filter(isReady);
    const index = ready.indexOf(entry);
    const link = (target, label) => h("a", { href: `#/${target.id}` }, label);

    return h("nav", { class: "chapter-nav" },
      index > 0 ? link(ready[index - 1], `← ${ready[index - 1].title}`) : h("span"),
      index < ready.length - 1 ? link(ready[index + 1], `${ready[index + 1].title} →`) : h("span")
    );
  }

  async function showCurrent() {
    const id = currentId();
    const entry = manifest.find((e) => e.id === id && isReady(e));
    renderToc();

    if (!entry) return showWelcome();

    let chapter;
    try {
      chapter = await loadChapter(id);
    } catch (error) {
      return showMessage(error.message);
    }
    if (currentId() !== id) return; // nel frattempo si è passati a un'altra pagina

    Book.interpreter.reset(); // ogni capitolo parte con un workspace pulito
    const article = Book.renderChapter(chapter);
    article.append(chapterNav(entry));
    contentEl.replaceChildren(article);
    contentEl.scrollTop = 0;
  }

  /* ---------- Strumenti nella barra laterale ---------- */

  function downloadProgress() {
    const blob = new Blob([Book.progress.exportJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    h("a", { href: url, download: "progressi-apl-ml.json" }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function importProgress(file) {
    file.text()
      .then((text) => Book.progress.importJson(text))
      .then(showCurrent)
      .catch((error) => alert(`Importazione non riuscita: ${error.message}`));
  }

  function buildTools() {
    const fileInput = h("input", { type: "file", accept: ".json", hidden: true });
    fileInput.addEventListener("change", () => {
      if (fileInput.files[0]) importProgress(fileInput.files[0]);
      fileInput.value = ""; // permette di reimportare lo stesso file
    });

    const resetButton = h("button", { class: "btn", type: "button" }, "Azzera workspace");
    resetButton.addEventListener("click", () => {
      Book.interpreter.reset();
      resetButton.textContent = "Workspace azzerato ✓";
      setTimeout(() => (resetButton.textContent = "Azzera workspace"), 1500);
    });

    const keyboardButton = h("button", { class: "btn", type: "button" }, "Nascondi tastiera");
    keyboardButton.addEventListener("click", () => {
      Book.keyboard.toggle(keyboardEl);
      const hidden = keyboardEl.classList.contains("collapsed");
      keyboardButton.textContent = hidden ? "Mostra tastiera" : "Nascondi tastiera";
    });

    toolsEl.append(
      keyboardButton,
      resetButton,
      h("button", { class: "btn", type: "button", onclick: downloadProgress }, "Esporta progressi"),
      h("button", { class: "btn", type: "button", onclick: () => fileInput.click() }, "Importa progressi"),
      fileInput,
      h("p", { class: "interpreter-status" }, `Interprete APL: ${Book.interpreter.name || "attivo"}`)
    );
  }

  /* ---------- Avvio ---------- */

  Book.keyboard.mount(keyboardEl);
  buildTools();
  Book.progress.onChange(renderToc);
  window.addEventListener("hashchange", showCurrent);
  showCurrent();
})((window.APLBook = window.APLBook || {}));
