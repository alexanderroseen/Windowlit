// The home's own pages under More: cards from Home Assistant or from another integration. Fetched when somebody opens such a page, and by the card editor.
//   pages: [{ name, icon, guests, cards: [the settings of a card, as in Home Assistant's own YAML] }]
// Only what Home Assistant has open for other cards is used: loadCardHelpers().createCardElement, setConfig, hass, layout, getGridOptions, getStubConfig, ll-rebuild, ll-upgrade and window.customCards.
// Nobody knows what such a card does. Each one lives in a cell of its own, and one that is missing or breaks becomes a line with its name and what was wrong. The rest goes on.
//   check(h, card)     what is wrong with the settings of a card, in words; "" when Home Assistant takes them
//   choices(h)         the cards to choose from: [{ id, name, own, make() }], where make() gives settings to start with
//   sizeOf(card, el)   { columns: 1–12 or "full", rows: a number or "auto" }
import { morph } from "./quick-morph.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { clock } from "./dashboard-state.js";
import { byName, t } from "./lang.js";

const SELF = "custom:windowlit-dashboard-card", LOAD_MS = 2e3, OFTEN = 10, OFTEN_MS = 6e4, ROW = 56, GAP = 8;

// The colours of the dashboard under the names Home Assistant's cards read, so that a card can be read on it whatever theme Home Assistant has. The sizes are those of a section in Home Assistant.
export const CSS = `
  .mer .pages[hidden]{display:none}.mer .pages .top{align-items:center;gap:4px 12px;margin-bottom:12px}.mer .pages .top h1{flex:1;min-width:min-content;overflow-wrap:anywhere}.mer .pages .top p:empty{display:none}
  .mer .pages .grid{--primary-text-color:var(--d-text);--secondary-text-color:var(--d-dim);--primary-background-color:var(--d-bg);--secondary-background-color:var(--d-inset);--card-background-color:var(--d-card);--ha-card-background:var(--d-card);--divider-color:var(--d-line);--ha-card-border-color:var(--d-line);--ha-card-border-radius:20px;--ha-card-box-shadow:none;--primary-color:var(--d-main);--text-primary-color:var(--d-main-text);
    display:grid;grid-template-columns:repeat(24,minmax(0,1fr));gap:${GAP}px;align-items:start}.narrow .mer .pages .grid{grid-template-columns:repeat(12,minmax(0,1fr))}
  .mer .pages .cell{direction:var(--direction,ltr);display:grid;grid-template-columns:minmax(0,1fr);min-width:0;grid-column:span var(--w,12);min-height:var(--t,0)}.mer .pages .cell.full{grid-column:1/-1}.mer .pages .cell:has(>[hidden]){display:none}
  .mer .pages .bad{direction:ltr;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:12px 16px}.mer .pages .bad.alert>.sg-i{color:var(--d-alert)}.mer .pages .bad p{flex:1 1 12rem;min-width:0;margin:0;overflow-wrap:anywhere}.mer .pages .bad b{display:block;font-weight:600}.mer .pages .bad span{color:var(--d-dim)}.mer .pages .wait{margin:0}
`;

const text = (v) => (typeof v === "string" ? v.trim() : ""), isCard = (c) => !!c && typeof c === "object" && !Array.isArray(c);
const tagOf = (type) => (type.startsWith("custom:") ? type.slice(7) : ""), missing = (type) => { const tag = tagOf(type); return !!tag && !customElements.get(tag); };
const wrong = (e) => text(e && e.message) || text(e && e.error) || text(e);
const customs = () => (Array.isArray(window.customCards) ? window.customCards : []).filter((c) => c && text(c.type));

/** What a kind of card is called: by the one who made it, or by Home Assistant in the language of the person. */
export function cardName(h, card) {
  const type = text(card && card.type); if (!type) return t(h, "Card without a type"); const tag = tagOf(type); if (tag) return text((customs().find((c) => c.type === tag) || {}).name) || tag;
  let said = ""; try { said = text(h.localize && h.localize(`ui.panel.lovelace.editor.card.${type}.name`)); } catch (e) { /* its own name */ } const plain = type.replace(/-/g, " "); return said || plain[0].toUpperCase() + plain.slice(1);
}
/** The same with the heading somebody has given the card, to tell two of a kind apart. */
export const cardTitle = (h, card) => [cardName(h, card), text(card && card.title) || text(card && card.name)].filter(Boolean).join(": ");

async function helpers(h) { const H = window.loadCardHelpers && (await window.loadCardHelpers()); if (!H || typeof H.createCardElement !== "function") throw new Error(t(h, "Home Assistant's cards could not be fetched.")); return H; }
/** What can be said before the card is made. */
function first(h, card) {
  const type = isCard(card) ? text(card.type) : ""; if (!type) return t(h, "This is not a card. Start with type: and the name of the card."); return type === SELF ? t(h, "The dashboard cannot be shown inside itself.") : "";
}
const notHere = (h, card) => t(h, "There is no card called {a} in Home Assistant. Is it installed?", { a: tagOf(card.type) });
// "visibility" is read by Home Assistant's pages and not by the cards. Its own conditional card follows the same rules. A card may change its settings, so it gets a copy.
function make(H, card) { const c = structuredClone(card), v = c.visibility; if (!Array.isArray(v) || !v.length) return H.createCardElement(c); delete c.visibility; return H.createCardElement({ type: "conditional", conditions: v, card: c }); }
/** What a card of another integration says itself about its settings. */
function thrown(card) { const K = customElements.get(tagOf(card.type)); if (!K) return ""; try { new K().setConfig(structuredClone(card)); return ""; } catch (e) { return wrong(e); } }
const isError = (el) => !!el && /^hui-(error|warning)-card$/i.test(el.tagName), soon = (tag) => Promise.race([customElements.whenDefined(tag), new Promise((r) => setTimeout(r, LOAD_MS))]);
/** Home Assistant gives a card that tells the error instead of throwing it. "" for a card that works. */
async function errorOf(h, el, card) {
  if (!isError(el)) return ""; if (!el._config && !missing(card.type)) { await soon("hui-error-card"); await 0; }   // it is fetched with the first error, and knows the reason first then
  return missing(card.type) ? notHere(h, card) : wrong(el._config) || thrown(card) || t(h, "Home Assistant could not show the card.");
}

export async function check(h, card) {
  const no = first(h, card); if (no) return no; if (missing(card.type)) await soon(tagOf(card.type));
  if (missing(card.type)) return notHere(h, card); try { return await errorOf(h, make(await helpers(h), card), card); } catch (e) { return wrong(e) || t(h, "Home Assistant could not show the card."); }
}

// ---------- the list to choose from ----------
const ONE = (domain) => (l) => { const e = l.find((x) => x.startsWith(domain + ".")); return e && { entity: e }; };
const BUILT = {
  tile: (l) => l.length && { entity: l.find((e) => /^(light|switch|climate)\./.test(e)) || l[0] }, entities: (l) => l.length && { entities: l.slice(0, 3) },
  gauge: (l, h) => { const e = l.find((x) => x.startsWith("sensor.") && h.states[x].state !== "" && Number.isFinite(Number(h.states[x].state))); return e && { entity: e }; },
  "history-graph": (l, h) => { const e = l.find((x) => x.startsWith("sensor.") && h.states[x].attributes.unit_of_measurement); return e && { entities: [e] }; },
  "weather-forecast": (l) => { const x = ONE("weather")(l); return x && { ...x, forecast_type: "daily" }; }, thermostat: ONE("climate"), "media-control": ONE("media_player"), "todo-list": ONE("todo"),
  calendar: (l) => { const x = ONE("calendar")(l); return x && { entities: [x.entity] }; }, map: (l) => { const p = l.filter((e) => e.startsWith("person.")); return p.length && { entities: p }; }, markdown: () => ({ content: "# …" }),
};
const visible = (h) => Object.keys(h.states).filter((e) => { const r = (h.entities || {})[e] || {}; return !r.hidden && !r.entity_category; });
/** Home Assistant's own cards that this home has something for, and every card another integration has told the page about. */
export function choices(h) {
  const l = visible(h), built = Object.entries(BUILT).filter(([, f]) => f(l, h)).map(([type, f]) => ({ id: type, name: cardName(h, { type }), own: false, make: async () => ({ type, ...f(l, h) }) }));
  const other = customs().filter((c) => "custom:" + c.type !== SELF).map(({ type }) => ({ id: "custom:" + type, name: cardName(h, { type: "custom:" + type }), own: true, make: async () => {
    const K = customElements.get(type), start = { type: "custom:" + type }; try { const s = K && K.getStubConfig && (await K.getStubConfig(h, l, l)); return isCard(s) ? { ...start, ...s, ...start } : start; } catch (e) { return start; }
  } }));
  const order = (a, b) => byName(a.name, b.name); return [...built.sort(order), ...other.sort(order)];
}

/** In a section of twelve columns, as in Home Assistant: what the settings say, then the card, then the whole section. */
export function sizeOf(card, el) {
  const read = (f) => { try { return (typeof f === "function" && f.call(el)) || {}; } catch (e) { return {}; } }, old = (o) => { const x3 = (v) => (typeof v === "number" ? v * 3 : v); return { columns: x3(o.grid_columns), min_columns: x3(o.grid_min_columns), max_columns: x3(o.grid_max_columns), rows: o.grid_rows, min_rows: o.grid_min_rows, max_rows: o.grid_max_rows }; };   // the older names counted in fours
  const l = [card.grid_options || {}, old(card.layout_options || {}), read(el && el.getGridOptions), old(read(el && el.getLayoutOptions))], get = (k) => l.map((o) => o[k]).find((v) => v !== undefined && v !== null), within = (n, k) => Math.max(Number(get("min_" + k)) || 0, Math.min(Number(get("max_" + k)) || Infinity, n)), n = Number(get("columns")), r = Number(get("rows"));
  return { columns: get("columns") === "full" ? "full" : n > 0 ? Math.min(12, Math.round(within(n, "columns"))) : 12, rows: r > 0 ? within(r, "rows") : "auto" };
}

/** One card in its cell. */
class Cell {
  constructor(page, conf, alone) { Object.assign(this, { page, conf, alone, turn: 0, times: 0, since: 0 }); this.el = document.createElement("div"); this.el.className = "cell"; this.el.tabIndex = -1; this.make(); }
  get h() { return this.page.card.hass; }
  async make() {
    const turn = ++this.turn, h = this.h; clearTimeout(this.slow); this.card = null; const no = first(h, this.conf); if (no) return this.fail(no);
    try { const H = await helpers(h); if (turn === this.turn) await this.put(make(H, this.conf), turn); } catch (e) { if (turn === this.turn) this.fail(e); }
  }
  async put(el, turn) {
    // Home Assistant asks for a new one when a card that was missing has been fetched, or when the card wants to begin again. The newer kind of its own cards are filled in after they are made.
    el.addEventListener("ll-rebuild", (ev) => { ev.stopPropagation?.(); if (el === this.now) this.again(); }); el.addEventListener("ll-upgrade", (ev) => { ev.stopPropagation?.(); if (el === this.card && this.feed(this.h, true)) queueMicrotask(() => { if (el === this.card) this.size(); }); }); this.now = el;   // it gets its settings right after that, and may have another size then
    const bad = isError(el) ? await errorOf(this.h, el, this.conf) : ""; if (turn !== this.turn) return; if (bad) { if (!missing(this.conf.type)) return this.fail(bad); this.wait(); this.slow = setTimeout(() => this.fail(bad), LOAD_MS); return; }
    this.card = el; try { el.layout = "grid"; } catch (e) { /* a card without it */ } if (!this.feed(this.h, true)) return;
    // What a card throws when it is put on the page is not thrown here, but told to the window at once.
    let threw = null; const heard = (ev) => { threw = ev.error || ev.message || "?"; }; window.addEventListener("error", heard); try { this.el.replaceChildren(el); } catch (e) { threw = e; } finally { window.removeEventListener("error", heard); } if (threw) this.fail(threw);
  }
  again() { const now = Date.now(); if (now - this.since > OFTEN_MS) { this.since = now; this.times = 0; } if (++this.times > OFTEN) return this.fail(t(this.h, "The card starts over again and again.")); this.make(); }
  /** The home as it is now. false when the card broke on it. */
  feed(h, force = false) {
    const el = this.card; if (!el) return false; if (h === this.fed && !force) return true; this.fed = h;
    try { el.hass = h; const p = el.updateComplete; if (p && typeof p.then === "function") p.then(null, (e) => { if (el === this.card) this.fail(e); }); this.size(); return true; } catch (e) { this.fail(e); return false; }
  }
  size() {
    const s = sizeOf(this.conf, this.card), own = (this.conf.grid_options || {}).columns ?? (this.conf.layout_options || {}).grid_columns, full = s.columns === "full" || (this.alone && own === undefined), key = [full, s.columns, s.rows].join(); if (key === this.sized) return; this.sized = key;
    this.el.classList.toggle("full", full); this.el.style.setProperty("--w", full ? "" : String(s.columns)); this.el.style.setProperty("--t", s.rows === "auto" ? "" : s.rows * (ROW + GAP) - GAP + "px");
  }
  wait() { const p = document.createElement("p"); p.className = "wait"; p.textContent = t(this.h, "Loading …"); this.el.replaceChildren(p); }
  fail(e) {
    const h = this.h, said = wrong(e) || t(h, "Home Assistant could not show the card."), box = document.createElement("div"); console.warn("windowlit dashboard:", this.conf && this.conf.type, e); clearTimeout(this.slow); this.card = null; this.sized = ""; this.el.classList.add("full"); this.el.style.setProperty("--t", "");
    box.className = "card bad alert"; box.innerHTML = `${icon("warning")}<p><b>${esc(cardTitle(h, this.conf))}</b><span>${esc(said)}</span></p><button type="button" class="btn">${esc(t(h, "Try again"))}</button>`;
    box.querySelector("button").addEventListener("click", () => { this.times = 0; this.el.focus({ preventScroll: true }); this.make(); }); this.el.replaceChildren(box);
  }
  stop() { this.turn++; clearTimeout(this.slow); this.card = this.now = null; this.el.remove(); }
}

/** The page in place of the rows. which(): the page that was chosen. The cards are there only while it is open. */
export class OwnPages {
  constructor(card, el, done, which) { Object.assign(this, { card, el, done, which, open: false, cells: [] }); el.innerHTML = '<div class="top"></div><div class="grid"></div>'; this.top = el.querySelector(".top"); this.grid = el.querySelector(".grid"); }
  show() {
    this.stop(); this.open = true; this.topped = ""; const p = (this.page = this.which() || {}), l = (Array.isArray(p.cards) ? p.cards : []).filter((c) => !(c && c.disabled === true)); this.draw(this.card.hass, this.card.lost || 0);
    if (!l.length) { const w = document.createElement("p"); w.className = "wait cell full"; w.textContent = t(this.card.hass, "There is nothing to show here yet."); this.grid.append(w); }
    for (const c of l) { const cell = new Cell(this, c, l.length === 1); this.cells.push(cell); this.grid.append(cell.el); }
  }
  stop() { for (const c of this.cells) c.stop(); this.cells = []; this.grid.replaceChildren(); }
  close() { if (!this.open) return; this.open = false; this.stop(); this.done(); }
  draw(h, lost) {
    const top = `<button type="button" class="round fill" data-back aria-label="${esc(t(h, "Back"))}">${icon("returnTo")}</button><h1 id="mer-pages">${esc(this.page.name)}</h1><p role="status">${lost ? esc(t(h, "No connection. Last known {k}", { k: clock(h, lost) })) : ""}</p>`; if (top !== this.topped) { this.topped = top; morph(this.top, top); }
    this.grid.toggleAttribute("inert", !!lost); if (!lost) for (const c of this.cells) c.feed(h);   // without contact nothing can be pressed
  }
}
