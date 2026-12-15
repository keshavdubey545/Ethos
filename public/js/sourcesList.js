// Fills a [data-sources-list] block with the knowledge-base documents from GET /api/knowledge.
// Used in the workspace and on /about/sources.
import { apiRequest } from "./api.js";
import { clear, el, formatDate } from "./dom.js";

// Loads the list once per page; later calls reuse it.
let loaded = null;

// Loads and draws the document table inside the given container.
export async function loadSourcesList(container) {
  const block = container.querySelector("[data-sources-list]") ?? container;
  const totals = block.querySelector("[data-sources-totals]");
  const table = block.querySelector("[data-sources-table]");
  loaded ??= apiRequest("GET", "/knowledge");
  const { ok, data } = await loaded;
  block.querySelector("[data-sources-skeleton]")?.remove();
  if (!ok) {
    loaded = null;
    totals.textContent = "The knowledge base could not be loaded. Try again later.";
    return;
  }
  if (data.totals.passages === 0) {
    totals.textContent = "The knowledge base is empty. Run npm run ingest on the server to load it.";
    table.hidden = true;
    return;
  }
  const updated = data.totals.lastUpdated ? `, last updated ${formatDate(data.totals.lastUpdated)}` : "";
  totals.textContent = `${data.totals.documents} documents, ${data.totals.passages} passages${updated}.`;
  const body = clear(block.querySelector("[data-sources-body]"));
  for (const doc of data.documents) {
    body.append(
      el(
        "tr",
        {},
        el("th", { scope: "row" }, el("span", { class: "sources__label" }, doc.label)),
        el("td", {}, doc.version ?? ""),
        el("td", { class: "num tabular" }, String(doc.passages)),
        el("td", { class: "tabular" }, formatDate(doc.addedAt)),
        el("td", {}, doc.sourceUrl ? el("a", { href: doc.sourceUrl, rel: "noopener", target: "_blank" }, "Official source", el("span", { class: "visually-hidden" }, ` for ${doc.title} (opens in a new tab)`)) : ""),
      ),
    );
  }
  table.hidden = false;
}
