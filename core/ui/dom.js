/* Piccoli helper condivisi da tutta l'interfaccia. */

(function (Book) {
  const HTML_NS = "http://www.w3.org/1999/xhtml";
  const SVG_NS = "http://www.w3.org/2000/svg";

  /* Crea un elemento.  h("button", { class: "btn", onclick: fn }, "Testo", altroNodo)
     Attributi speciali: `html` (innerHTML) e `onxxx` (event listener). */
  function create(ns, tag, attrs, children) {
    const el = document.createElementNS(ns, tag);

    for (const [name, value] of Object.entries(attrs)) {
      if (value == null || value === false) continue;
      if (name === "html") el.innerHTML = value;
      else if (name.startsWith("on")) el.addEventListener(name.slice(2), value);
      else el.setAttribute(name, value);
    }

    el.append(...children.flat(Infinity).filter((c) => c != null && c !== false));
    return el;
  }

  Book.h = (tag, attrs = {}, ...children) => create(HTML_NS, tag, attrs, children);
  Book.svg = (tag, attrs = {}, ...children) => create(SVG_NS, tag, attrs, children);

  /* Formula TeX -> HTML. Se KaTeX non è caricato mostra il TeX grezzo. */
  Book.mathToHtml = function (tex, display = false) {
    if (!window.katex) return `<code>${tex}</code>`;
    return katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      output: "html",
    });
  };

  /* Testo HTML dei capitoli: ogni $...$ diventa una formula in linea. */
  Book.richText = function (html) {
    return html.replace(/\$([^$]+)\$/g, (_, tex) => Book.mathToHtml(tex));
  };
})((window.APLBook = window.APLBook || {}));
