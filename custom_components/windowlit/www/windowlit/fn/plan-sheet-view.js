// The box where the drawing with measures, the table of areas and paint, and the list of sockets and LED strips are looked at, saved and printed. The drawing itself: plan-sheet.js, the table: room-amounts.js, the list: electric-amounts.js.
import { floorsOf, planSheet } from "./plan-sheet.js";
import { equipment } from "./emergency.js";
import { emergencySheet } from "./emergency-sheet.js";
import { inFeet } from "./dimensions.js";
import { WATTS, electricHtml, electricOf, electricRooms, electricSheets, electricTable, keepWatts, wattsKept } from "./electric-amounts.js";
import { symbolsOf } from "./electric-symbols.js";
import { TYPES, types } from "./kit.js";
import { dateLoc, say } from "./lang.js";
import { esc } from "../overview.js";
import { groundStorey, storeyNames } from "./storey-name.js";
import { tryAgain } from "./try-again.js";
import { codeOfCard } from "./drawing-code.js";
import { listen, paperHtml } from "./drawing-paper.js";
import { privateView } from "./private-view.js";

const app = () => /Home Assistant\//.test(navigator.userAgent);   // the app cannot print a page
/** All floors after one another, one sheet of paper each. */
export function printPage(sheets, title) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${sheets.map(({ page }, i) => `@page s${i}{size:${page[0]}mm ${page[1]}mm;margin:0}.s${i}{page:s${i}}`).join("")}html,body{margin:0}div{break-after:page;break-inside:avoid;line-height:0}div:last-child{break-after:auto}svg{display:block}</style></head><body>${sheets.map(({ svg }, i) => `<div class="s${i}">${svg}</div>`).join("")}</body></html>`;
}
export const fileName = (...a) => a.filter(Boolean).join(" ").normalize("NFC").replace(/[^\p{L}\p{N}-]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase() + ".svg";

function print(html) {
  document.querySelector("iframe[data-sg-print]")?.remove();
  const f = document.createElement("iframe"); f.dataset.sgPrint = ""; f.setAttribute("aria-hidden", "true"); f.tabIndex = -1; f.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0";
  f.addEventListener("load", () => { const w = f.contentWindow; w.addEventListener("afterprint", () => setTimeout(() => f.remove(), 500)); w.focus(); w.print(); }, { once: true });
  f.srcdoc = html; document.body.append(f);
}
function save(svg, name) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const TABLE = ".pstabell{max-height:56vh;overflow:auto}.pstabell table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}.pstabell th,.pstabell td{padding:6px 4px;text-align:right;vertical-align:top;border-bottom:1px solid color-mix(in srgb,currentColor 30%,transparent)}.pstabell th:first-child{text-align:left;overflow-wrap:anywhere}.pstabell tbody th,.pstabell tfoot th{font-weight:400}.pstabell .psgrupp th{font-weight:600;padding-top:14px}.pstabell tfoot tr:first-child>*{font-weight:600;border-top:2px solid currentColor}.pstabell small{display:block;font-weight:400}";
/** The table of room-amounts.js for the screen. The openings stand under the walls they are taken from, so that it fits a phone. */
export function tableHtml(T) {
  const row = (r) => (r.heading ? `<tr class="psgrupp"><th scope="rowgroup" colspan="4">${esc(r.heading)}</th></tr>` : `<tr><th scope="row">${esc(r.name)}${r.wet ? `<small>${esc(say("wet room"))}</small>` : ""}</th><td>${esc(r.floor)}</td><td>${esc(r.wall)}<small>${esc(say("openings: {a}", { a: r.openings }))}</small></td><td>${esc(r.paint)}</td></tr>`);
  return `<table><thead><tr>${T.head.filter((_, i) => i !== 3).map((t) => `<th scope="col">${esc(t)}</th>`).join("")}</tr></thead><tbody>${T.rows.map(row).join("")}</tbody><tfoot>${T.sums.map(row).join("")}</tfoot></table>${T.notes.map((n) => `<p class="sam">${esc(n)}</p>`).join("")}`;
}

export async function open(card, button, openUpDialog) {
  const data = card._data, h = card._hass, dlg = openUpDialog(card, button, say("Drawing with measures"), true), floors = data ? floorsOf(data) : [], code = codeOfCard(card), date = [new Date().toLocaleDateString(dateLoc(h), { year: "numeric", month: "long", day: "numeric" }), code && say("Drawing {a}", { a: code })].filter(Boolean).join(" · ");   // the code beside the date on every paper
  const nameOf = (n) => (n ? say(n) : n);   // paper is not followed by followLanguage: the names are written as they stand on the screen
  const wired = electricOf(card), strips = wired.some((q) => q.sort === "strip"), unnamed = () => wired.some((q) => q.sort !== "strip" && !TYPES[q.type]?.nameLabel);   // nothing electrical: the box is as it was
  const choice = { view: "drawing", symbols: "yes", watts: wattsKept(h), coats: 2, covers: 0, paper: inFeet(h) ? "letter" : "a4", floor: Math.max(0, floors.indexOf(card._storey ?? groundStorey(data))) }, names = storeyNames(data, h), floorName = (s) => (floors.length > 1 ? names(s) : "");
  const items = data ? equipment(card) : [], emergency = () => choice.view === "emergency";
  const marked = (s) => items.some((p) => p.storey === s);
  const title = () => emergency() ? say("Emergency sheet") : data.nameLabel;
  const sheet = (s) => {
    const options = { h, nameOf, paper: choice.paper, date, floorName: floorName(s), symbols: choice.symbols === "yes" && !emergency() ? symbolsOf(wired, s) : null };
    return emergency() ? emergencySheet(data, s, items, options) : planSheet(data, s, options);
  };
  if (!floors.length) return dlg.content(`<p class="tvfel">${esc(say("There are no rooms to draw yet."))}</p>`, [["close", say("Close")]]);
  const inWalls = !!(data?.drawn && !data.exampleHouse && card._plan?.wallList?.length && h?.user && !h.demo && !h.mqtt && privateView(card));   // what is inside the walls is not for a guest, a child or a babysitter
  let url = "", A = null, Q = null, R = null, V = null, rooms = [], closed = false; dlg.onClose(() => { closed = true; URL.revokeObjectURL(url); });   // A: room-amounts.js, fetched when somebody asks for the table, Q: plan-receipt.js, R: the receipt
  const table = () => choice.view === "table", receipt = () => choice.view === "receipt", electric = () => choice.view === "electric", walls = () => choice.view === "walls", listed = () => table() || receipt() || electric() || walls(), E = electricRooms(card, wired).map((r) => ({ ...r, name: nameOf(r.name) })), words = () => ({ watts: choice.watts, coats: choice.coats, covers: choice.covers, paper: choice.paper, date, name: nameOf(data.nameLabel), floorName }), tables = () => (walls() ? V.sheets(words()) : electric() ? electricSheets(h, E, words()) : receipt() ? Q.receiptSheets(h, R, { ...words(), nameOf }) : A.amountSheets(h, rooms, words())), listName = () => say(walls() ? "Inside the walls" : electric() ? "Sockets and LED strips" : receipt() ? "Receipt of the home" : "Areas and paint");
  const only = (view) => (view ? ` data-ps-in="${view}"` : "");
  const pick = (name, label, list, view) => `<label class="psval"${only(view)}>${esc(label)} <select data-ps="${name}">${list.map(([v, t]) => `<option value="${v}"${v === choice[name] ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const show = () => {
    for (const e of dlg.el.querySelectorAll("[data-ps-in]")) e.hidden = !e.dataset.psIn.split(" ").includes(listed() ? choice.view : "drawing");
    const levels = dlg.el.querySelector("[data-ps=floor]");
    if (levels?.options) {
      for (const o of levels.options) o.disabled = emergency() && !marked(floors[o.value]);
      if (emergency() && !marked(floors[choice.floor])) choice.floor = floors.findIndex(marked);
      levels.value = choice.floor;
    }
    const note = dlg.el.querySelector(".psnote"); if (note) note.hidden = choice.view !== "drawing";
    dlg.el.querySelector(".pstabell").setAttribute?.("aria-label", listName());
    if (electric()) { dlg.el.querySelector(".pstabell").innerHTML = electricHtml(electricTable(h, E, words()), esc); dlg.el.querySelector(".psskala").textContent = ""; return; }
    if (walls()) { dlg.el.querySelector(".pstabell").innerHTML = V.html(); dlg.el.querySelector(".psskala").textContent = ""; return; }
    if (receipt()) { const T = Q.receiptTable(h, R, { floorName, nameOf }); dlg.el.querySelector(".pstabell").innerHTML = Q.receiptHtml(T); dlg.el.querySelector(".psskala").textContent = ""; return; }
    if (table()) { const T = A.amountsTable(h, rooms, words()); dlg.el.querySelector(".pstabell").innerHTML = tableHtml(T); dlg.el.querySelector(".psskala").textContent = `${T.sums[0].name}: ${T.sums[0].paint}`; return; }
    const s = sheet(floors[choice.floor]); URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([s.svg], { type: "image/svg+xml" }));
    const img = dlg.el.querySelector(".psbild"); img.src = url; img.width = Math.round(s.page[0] * 3); img.height = Math.round(s.page[1] * 3); img.alt = s.alt ? "" : say("The drawing in scale 1:{n}, with {r} rooms", { n: s.scale, r: s.rooms });
    dlg.el.querySelector(".psskala").textContent = s.alt || say("Scale 1:{n}", { n: s.scale });
  };
  const draw = () => dlg.content(`<style>.psrad{display:flex;flex-wrap:wrap;align-items:end;gap:8px 12px;margin:0 0 10px}.psval{flex:1 1 9.5em;min-width:0}.psval select,.psval input{width:100%;min-height:44px;font:inherit;box-sizing:border-box}.psval input{padding:0 12px;border:1px solid var(--sg-kant);border-radius:var(--sg-r);background:var(--sg-kontroll);color:var(--sg-text)}.psskala{flex:1 0 100%;min-width:0;overflow-wrap:anywhere}.psval select:focus-visible,.psval input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:2px}[data-ps-in][hidden]{display:none}.psbild{display:block;width:100%;height:auto;max-height:56vh;object-fit:contain;background:#fff;border-radius:8px}${TABLE}</style><div class="psrad">${pick("view", say("Show"), [["drawing", say("Drawing")], ["table", say("Areas and paint")], ["receipt", say("Receipt of the home")], ...(wired.length ? [["electric", say("Sockets and LED strips")]] : []), ...(inWalls ? [["walls", say("Inside the walls")]] : []), ...(items.length ? [["emergency", say("Emergency sheet")]] : [])])}${floors.length > 1 ? pick("floor", say("Floor"), floors.map((s, i) => [i, floorName(s)]), "drawing") : ""}${wired.length ? pick("symbols", say("Signs for sockets and switches"), [["yes", say("Show")], ["no", say("Hide")]], "drawing") : ""}${pick("coats", say("Coats of paint"), [1, 2, 3, 4].map((n) => [n, String(n)]), "table")}<label class="psval"${only("table")}>${esc(say(inFeet(h) ? "One gallon covers (ft²)" : "One litre covers (m²)"))} <input type="number" inputmode="decimal" step="any" data-ps="covers" value="${choice.covers || ""}"></label>${strips ? `<label class="psval"${only("electric")}>${esc(say(inFeet(h) ? "LED strip, watts per foot" : "LED strip, watts per metre"))} <input type="number" inputmode="decimal" step="any" min="0" data-ps="watts" value="${choice.watts || ""}"></label>` : ""}${pick("paper", say("Paper"), [["a4", "A4"], ["a3", "A3"], ["letter", "Letter"]])}<span class="psskala sam" aria-live="polite"></span></div><img class="psbild" alt="" data-ps-in="drawing"><div class="pstabell" data-ps-in="table receipt${wired.length ? " electric" : ""}${inWalls ? " walls" : ""}" role="region" aria-live="off" tabindex="0" aria-label="${esc(say("Areas and paint"))}"></div>${app() ? `<p class="sam">${esc(say("To print, open Home Assistant in a browser."))}</p>` : `<p class="sam psnote" data-ps-in="drawing">${esc(say("Print in full size (100 %) and the scale is right. Every floor gets a sheet of its own."))}</p>`}${paperHtml(code)}`,
    [["close", say("Close")], ["save", say("Save as a picture (SVG)")], ...(app() ? [] : [["read", say("Print or save as PDF")]])]);
  listen(dlg.el, card);
  dlg.el.addEventListener("change", async (e) => {
    const t = e.target, n = t.dataset?.ps; if (!n) return;   // kept: inside the card the event has no target after an await
    if (n === "view" && t.value === "table" && !A) {
      const now = (q) => dlg.el.querySelector(q), tell = (t) => { const s = now(".psskala"); if (s) s.textContent = t; };
      try { A = await tryAgain("room-amounts", (tail) => import("./room-amounts.js" + tail), { say: () => tell(say("The list could not be loaded. Trying again by itself.")), alive: () => !closed && !A }); }
      catch { if (!closed && !A) { now("[data-ps=view]").value = "drawing"; tell(say("The table could not be loaded. Try again.")); } return; }
      if (closed) return; rooms = A.amountsOf(card).map((r) => ({ ...r, name: nameOf(r.name) })); choice.covers = A.COVERS(h)[0]; now("[data-ps=covers]").value = choice.covers; if (now("[data-ps=view]").value !== "table") return;   // somebody went back to the drawing while it was fetched
    }
    if (n === "view" && t.value === "receipt" && !R) {
      const now = (q) => dlg.el.querySelector(q), tell = (t) => { const s = now(".psskala"); if (s) s.textContent = t; }; let got;
      try { const M = await tryAgain("plan-receipt", (tail) => import("./plan-receipt.js" + tail), { say: () => tell(say("The list could not be loaded. Trying again by itself.")), alive: () => !closed && !R }); got = await M.receiptOfCard(card); Q = M; }
      catch { if (!closed && !R) { now("[data-ps=view]").value = "drawing"; tell(say("The table could not be loaded. Try again.")); choice.view = "drawing"; show(); } return; }
      if (closed) return; R = got; if (now("[data-ps=view]").value !== "receipt") return;
    }
    if (n === "view" && t.value === "walls") {
      const now = (q) => dlg.el.querySelector(q); let got; try { got = await (await import("./wall-record-view.js")).papers(card); } catch (e) { console.warn("sg-hus-3d: the walls on paper", e); if (!closed) { now("[data-ps=view]").value = "drawing"; choice.view = "drawing"; show(); now(".psskala").textContent = say("The table could not be loaded. Try again."); } return; }
      if (closed) return; V = got; if (now("[data-ps=view]").value !== "walls") return;
    }
    if (n === "view" && t.value === "electric" && unnamed()) {   // a home fetches the drawings of its own things, but their names are in the catalogue, which nobody may have opened yet
      const now = (q) => dlg.el.querySelector(q), tell = (t) => { const s = now(".psskala"); if (s) s.textContent = t; };
      try { await tryAgain("the catalogue", () => types(), { say: () => tell(say("The list could not be loaded. Trying again by itself.")), alive: () => !closed && unnamed() }); }
      catch { if (!closed && unnamed()) { now("[data-ps=view]").value = choice.view = "drawing"; show(); tell(say("The table could not be loaded. Try again.")); } return; }
      if (closed || now("[data-ps=view]").value !== "electric") return;
    }
    if (n === "covers") { const [, least, most] = A.COVERS(h), v = parseFloat(t.value); if (v > 0) choice.covers = Math.min(most, Math.max(least, v)); t.value = choice.covers; }   // nothing, or no number: the last one holds
    else if (n === "watts") { const [least, most] = WATTS(h), v = parseFloat(t.value); choice.watts = v > 0 ? Math.min(most, Math.max(least, v)) : 0; t.value = choice.watts || ""; keepWatts(h, choice.watts); }   // nothing: no power is told
    else choice[n] = n === "floor" || n === "coats" ? Number(t.value) : t.value;
    show();
  });
  // The box stays open: one floor can be saved and then the next. Close ends the wait, as in every box.
  for (let answer = draw(); ;) {
    show(); const chosen = await answer;
    if (chosen === "save" && listed()) { const l = tables(); l.forEach((s, i) => save(s.svg, fileName(data.nameLabel, listName(), l.length > 1 && String(i + 1)))); }
    else if (chosen === "save") save(sheet(floors[choice.floor]).svg, fileName(title(), floorName(floors[choice.floor])));
    if (chosen === "read" && !(walls() && !tables().length)) print(printPage(listed() ? tables() : floors.map(sheet).filter(Boolean), title() || say("Drawing with measures")));
    answer = draw(); dlg.el.querySelectorAll(".tvknappar button")[chosen === "save" ? 1 : 2]?.focus();
  }
}
