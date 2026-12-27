// The box where the drawing with measures is looked at, saved and printed. The drawing itself: plan-sheet.js.
import { floorsOf, planSheet } from "./plan-sheet.js";
import { inFeet } from "./dimensions.js";
import { loc, say } from "./lang.js";
import { esc } from "../overview.js";
import { groundStorey, storeyNames } from "./storey-name.js";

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

export async function open(card, button, openUpDialog) {
  const data = card._data, h = card._hass, dlg = openUpDialog(card, button, say("Drawing with measures")), floors = data ? floorsOf(data) : [], date = new Date().toLocaleDateString(loc(h), { year: "numeric", month: "long", day: "numeric" });
  const choice = { paper: inFeet(h) ? "letter" : "a4", at: Math.max(0, floors.indexOf(card._storey ?? groundStorey(data))) }, names = storeyNames(data, h), floorName = (s) => (floors.length > 1 ? names(s) : "");
  const sheet = (s) => planSheet(data, s, { h, paper: choice.paper, date, floorName: floorName(s) });
  if (!floors.length) return dlg.content(`<p class="tvfel">${esc(say("There are no rooms to draw yet."))}</p>`, [["close", say("Close")]]);
  let url = ""; dlg.onClose(() => URL.revokeObjectURL(url));
  const pick = (name, label, list, now) => `<label class="psval">${esc(label)} <select data-ps="${name}">${list.map(([v, t]) => `<option value="${v}"${v === now ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const show = () => {
    const s = sheet(floors[choice.at]); URL.revokeObjectURL(url); url = URL.createObjectURL(new Blob([s.svg], { type: "image/svg+xml" }));
    const img = dlg.el.querySelector(".psbild"); img.src = url; img.width = Math.round(s.page[0] * 3); img.height = Math.round(s.page[1] * 3); img.alt = say("The drawing in scale 1:{n}, with {r} rooms", { n: s.scale, r: s.rooms });
    dlg.el.querySelector(".psskala").textContent = say("Scale 1:{n}", { n: s.scale });
  };
  const draw = () => dlg.content(`<style>.psrad{display:flex;flex-wrap:wrap;align-items:end;gap:8px 12px;margin:0 0 10px}.psval{flex:1 1 7em;min-width:0}.psval select{width:100%;min-height:44px;font:inherit}.psskala{flex:1 0 100%}.psbild{display:block;width:100%;height:auto;max-height:56vh;object-fit:contain;background:#fff;border-radius:8px}</style><div class="psrad">${floors.length > 1 ? pick("floor", say("Floor"), floors.map((s, i) => [i, floorName(s)]), choice.at) : ""}${pick("paper", say("Paper"), [["a4", "A4"], ["a3", "A3"], ["letter", "Letter"]], choice.paper)}<span class="psskala sam"></span></div><img class="psbild" alt=""><p class="sam">${esc(app() ? say("To print, open Home Assistant in a browser.") : say("Print in full size (100 %) and the scale is right. Every floor gets a sheet of its own."))}</p>`,
    [["close", say("Close")], ["save", say("Save as a picture (SVG)")], ...(app() ? [] : [["read", say("Print or save as PDF")]])]);
  dlg.el.addEventListener("change", (e) => { const n = e.target.dataset?.ps; if (!n) return; if (n === "floor") choice.at = Number(e.target.value); else choice.paper = e.target.value; show(); });
  // The box stays open: one floor can be saved and then the next. Close ends the wait, as in every box.
  for (let answer = draw(); ;) {
    show(); const chosen = await answer;
    if (chosen === "save") save(sheet(floors[choice.at]).svg, fileName(data.nameLabel, floorName(floors[choice.at])));
    if (chosen === "read") print(printPage(floors.map(sheet).filter(Boolean), data.nameLabel || say("Drawing with measures")));
    answer = draw(); dlg.el.querySelectorAll(".tvknappar button")[chosen === "save" ? 1 : 2]?.focus();
  }
}
