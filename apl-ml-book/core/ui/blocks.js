/* Trasforma la descrizione di un capitolo (chapter.js) in elementi della pagina.

   Ogni tipo di blocco ha una funzione in `renderers`. Per aggiungere un nuovo tipo di
   blocco basta aggiungere una funzione: i capitoli potranno usarlo subito.
   Il formato di ogni blocco è documentato nel README. */

(function (Book) {
  const { h } = Book;

  /* ---------- Traduzione APL nascosta ---------- */

  function hiddenTranslation(code) {
    const pre = h("pre", { class: "code-block", hidden: true }, code);
    const button = h("button", { class: "btn", type: "button" }, "Mostra traduzione APL");

    button.addEventListener("click", () => {
      pre.hidden = !pre.hidden;
      button.textContent = pre.hidden ? "Mostra traduzione APL" : "Nascondi traduzione APL";
    });
    return [button, pre];
  }

  /* ---------- Verifica automatica degli esercizi ---------- */

  /* 1e-6 -> "1E¯6": i numeri negativi in APL usano il meno alto. */
  const toApl = (number) => String(number).replace(/-/g, "¯");

  /* Un test è { call, expect, tol? }: `call` e `expect` sono espressioni APL.
     Il test passa se i due risultati sono identici (≡), oppure, se c'è `tol`,
     se differiscono al massimo di `tol` elemento per elemento. */
  function runTest({ call, expect, tol }) {
    const { interpreter } = Book;

    const got = interpreter.run(call);
    if (got.error) return { ok: false, detail: got.error };

    const check = tol == null
      ? `(${expect})≡(${call})`
      : `${toApl(tol)}≥⌈/|,(${call})-(${expect})`;
    const verdict = interpreter.run(check);
    if (!verdict.error && verdict.output.trim() === "1") return { ok: true };

    // Se è l'interprete a non saper fare il confronto, il colpevole non è l'utente
    if (verdict.error && verdict.error.startsWith("NOT IMPLEMENTED")) {
      return { ok: false, detail: `Impossibile verificare: ${verdict.error.split("\n")[0]}` };
    }

    const want = interpreter.run(expect);
    if (!want.error && want.output === got.output) {
      return { ok: false, detail: `Il risultato si legge come quello atteso (${got.output.trim()}) ma ha forma o tipo diversi: per esempio un vettore di un solo elemento al posto di uno scalare. Controlla con ⍴.` };
    }
    return { ok: false, detail: `atteso:\n${want.output || want.error}\nottenuto:\n${got.output}` };
  }

  function renderTestResult(test, result) {
    return h("li", { class: result.ok ? "pass" : "fail" },
      result.ok ? "✓ " : "✗ ",
      h("code", {}, test.call),
      result.detail && h("pre", { class: "test-detail" }, result.detail)
    );
  }

  /* ---------- Esercizio ---------- */

  function exercise(block, { chapterId }) {
    const key = `${chapterId}/${block.id}`;
    const hints = block.hints || [];
    let hintsShown = 0;

    const status = h("span", { class: "exercise-status" });
    const section = h("section", { class: "exercise" });

    function refreshStatus() {
      const done = Book.progress.isDone(key);
      section.classList.toggle("done", done);
      status.textContent = done ? "✓ Completato" : "Da fare";
    }

    /* Hint a gradini */
    const hintList = h("ol", { class: "hint-list", hidden: true });
    const hintButton = h("button", { class: "btn", type: "button" });

    function refreshHintButton() {
      hintButton.textContent = `Hint ${hintsShown}/${hints.length}`;
      hintButton.disabled = hintsShown === hints.length;
    }

    hintButton.addEventListener("click", () => {
      hintList.append(h("li", { html: Book.richText(hints[hintsShown]) }));
      hintList.hidden = false;
      hintsShown += 1;
      refreshHintButton();
    });

    /* Soluzione */
    const solution = h("div", { class: "solution", hidden: true },
      h("pre", { class: "code-block" }, block.solution),
      block.explanation && h("div", { html: Book.richText(block.explanation) })
    );
    const solutionButton = h("button", { class: "btn", type: "button" }, "Soluzione");

    solutionButton.addEventListener("click", () => {
      solution.hidden = !solution.hidden;
      solutionButton.textContent = solution.hidden ? "Soluzione" : "Nascondi soluzione";
    });

    /* Verifica */
    const testResults = h("ul", { class: "test-results", hidden: true });
    const verifyButton = h("button", { class: "btn", type: "button" }, "Verifica");

    verifyButton.addEventListener("click", () => {
      editor.run();
      const results = block.tests.map(runTest);
      testResults.replaceChildren(...block.tests.map((test, i) => renderTestResult(test, results[i])));
      testResults.hidden = false;

      if (results.every((r) => r.ok)) {
        Book.progress.setDone(key);
        refreshStatus();
      }
    });

    /* Editor: la bozza si salva a ogni modifica */
    const savedCode = Book.progress.getCode(key);
    const editor = Book.createEditor({
      code: savedCode !== undefined ? savedCode : block.starter || "",
      onInput: (code) => Book.progress.setCode(key, code),
      actions: [verifyButton, hints.length > 0 && hintButton, solutionButton],
    });

    refreshStatus();
    refreshHintButton();

    section.append(
      h("div", { class: "exercise-header" }, h("h3", {}, block.title || "Esercizio"), status),
      h("div", { html: Book.richText(block.prompt) }),
      editor.el,
      hintList,
      testResults,
      solution
    );
    return section;
  }

  /* ---------- Gli altri blocchi ---------- */

  const renderers = {
    heading: (block) => h(`h${block.level || 2}`, {}, block.text),

    text: (block) => h("p", { html: Book.richText(block.text) }),

    html: (block) => h("div", { html: Book.richText(block.html) }),

    note: (block) => h("div", { class: "note", html: Book.richText(`<p>${block.text}</p>`) }),

    code: (block) => h("pre", { class: "code-block" }, block.code),

    math: (block) => h("div", { class: "formula" },
      h("div", { html: Book.mathToHtml(block.tex, true) }),
      block.apl && hiddenTranslation(block.apl)
    ),

    example: (block) => Book.createEditor({ code: block.code }).el,

    exercise,

    plot: (block) => h("figure", { class: "figure" },
      Book.plot.render(block),
      block.caption && h("figcaption", {}, block.caption)
    ),

    /* Uscita di sicurezza per un capitolo che ha bisogno di qualcosa di speciale:
       render(context) deve restituire un elemento DOM. */
    custom: (block, context) => block.render(context),
  };

  function renderBlock(block, context) {
    const render = renderers[block.type];
    if (!render) return h("div", { class: "note" }, `Blocco sconosciuto: "${block.type}"`);

    try {
      return render(block, context);
    } catch (error) {
      return h("div", { class: "note" }, `Errore nel blocco "${block.type}": ${error.message}`);
    }
  }

  /* ---------- Capitolo intero ---------- */

  Book.renderChapter = function (chapter) {
    const context = { chapterId: chapter.id };
    const exerciseCount = chapter.blocks.filter((b) => b.type === "exercise").length;
    Book.progress.setTotal(chapter.id, exerciseCount);

    return h("article", { class: "chapter" },
      h("h1", {}, chapter.title),
      chapter.subtitle && h("p", { class: "chapter-subtitle" }, chapter.subtitle),
      chapter.blocks.map((block) => renderBlock(block, context))
    );
  };
})((window.APLBook = window.APLBook || {}));
