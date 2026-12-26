
import { styleEl, esc } from "../overview.js";
import { icon } from "./icons.js";
import { t as tr } from "./lang.js";

/* The one list of the menus: a surface per group, a line between the rows, icon, name, a short text or the state now, and an arrow.
   The same look as the More view of the dashboard. */
const CSS = `
  .sgpl-lista{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,19rem),1fr));gap:16px 14px;align-items:start}
  .sgpl-lista section{margin:0;min-width:0}
  .sgpl-lista h3{margin:0 0 6px;padding:0 4px;font-size:var(--sg-fs);font-weight:600;color:var(--sg-text-gra)}
  .sgpl-lista ul{list-style:none;margin:0;padding:0 12px;border-radius:16px;background:var(--sg-yta-2,var(--sg-yta-rad))}
  .sgpl-lista li+li{border-top:1px solid var(--sg-linje)}
  .sgark .sgpl-lista button{width:100%;min-height:52px;display:flex;align-items:center;justify-content:flex-start;gap:12px;padding:6px 0;border-color:transparent;background:none;text-align:start}
  .sgark .sgpl-lista button:hover .sgpl-n{text-decoration:underline;text-underline-offset:.2em}
  .sgpl-lista button svg{flex:none;width:1.375rem;height:1.375rem;color:var(--sg-text-gra)}
  .sgpl-lista button .sgpl-pil{width:1.125rem;height:1.125rem;margin-inline-start:auto}
  .sgpl-t{display:flex;flex-direction:column;flex:1 1 auto;min-width:0;line-height:1.3;overflow-wrap:break-word}
  .sgpl-m{font-size:var(--sg-fs-s);font-weight:400;color:var(--sg-text-gra)}
  .sgpl-v{flex:0 1 auto;min-width:0;font-weight:400;color:var(--sg-text-gra);text-align:end;overflow-wrap:break-word}
`;
export function mountList(rotation) { if (!rotation.querySelector("style[data-sgvl]")) { const s = styleEl(CSS); s.dataset.sgvl = ""; rotation.appendChild(s); } }

/** A tab may have m (one text, or several names), v() (the state now) and start (the row starts the tool at once). */
export function drawList(P, h, fl, inner, aria) {
  const nav = document.createElement("nav"); nav.className = "sgpl-lista"; nav.setAttribute("aria-label", tr(h, aria));
  const groups = [...new Set(fl.map((f) => f.g || "Other"))], id = P.v ? P.v.id : "x";
  const about = (f) => [].concat(f.m || []).map((x) => tr(h, x)).join(" · ").replace(/\.$/, "");
  const row = (f) => { const m = about(f), v = f.v ? f.v() : ""; return `<li><button type="button" data-flik="${esc(f.id)}">${icon(f.ik || "more")}<span class="sgpl-t"><span class="sgpl-n">${esc(tr(h, f.nameLabel))}</span>${m ? `<span class="sgpl-m">${esc(m)}</span>` : ""}</span>${v ? `<span class="sgpl-v">${esc(v)}</span>` : ""}${icon("pil-h", { cls: "sgpl-pil" })}</button></li>`; };
  nav.innerHTML = groups.map((g, i) => `<section aria-labelledby="sgvl-${id}-${i}"><h3 id="sgvl-${id}-${i}">${esc(tr(h, g))}</h3><ul>${fl.filter((f) => (f.g || "Other") === g).map(row).join("")}</ul></section>`).join("");
  nav.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-flik]"); if (!b) return;
    const f = fl.find((x) => x.id === b.dataset.flik);
    P.chooseTab(b.dataset.flik); const t = P.surface && P.surface.querySelector("h2"); if (t) t.focus({ preventScroll: true });
    if (f && f.start) startTool(P, f.start);
  });
  inner.appendChild(nav);
}
/** The tool has one thing to do: the row in the list does it, so nobody meets a page with one button of the same name. A tool that is on is left alone. */
function startTool(P, sel) {
  const b = P.surface && P.surface.querySelector(`.sgark-inre ${sel}`);
  if (b && !b.disabled && b.getClientRects().length && b.getAttribute("aria-pressed") !== "true" && b.getAttribute("aria-expanded") !== "true" && b.getAttribute("aria-disabled") !== "true") b.click();
}


export function listMain(P, h, tab, title, tbk = "All tools") {
  if (!P.v) return;
  const fl = P.v.tabs || [], ver = tab !== "itemList" && fl.some((f) => f.id === "itemList"), f = fl.find((x) => x.id === tab);
  P.v.returnTo = ver ? () => { P.chooseTab("itemList"); const b = P.surface && P.surface.querySelector(`.sgpl-lista button[data-flik="${window.CSS.escape(tab)}"]`); if (b) b.focus(); } : null;
  P.v.tbkText = ver ? tbk : null;
  const h2 = P.surface && P.surface.querySelector("h2");
  if (h2) h2.textContent = tr(h, ver && f ? f.nameLabel : title);
  P.main();
}
