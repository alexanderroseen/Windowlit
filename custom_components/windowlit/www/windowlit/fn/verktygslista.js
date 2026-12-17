// UX-PRO-2/3: gemensam verktygslista (lista: true i fn/panel.js) – Planera och Inställningar
import { styleEl, esc } from "../oversikt.js";
import { icon } from "./ikoner.js";
import { t as tr } from "./sprak.js";

const CSS = `
  .sgpl-lista{display:flex;flex-direction:column;gap:14px}
  .sgpl-lista section{margin:0}
  .sgpl-lista h3{margin:0 0 6px;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
  .sgpl-lista ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,15em),1fr));gap:6px}
  .sgpl-lista button{width:100%;min-height:48px;display:flex;align-items:center;justify-content:flex-start;gap:10px;padding:0 12px;text-align:start}
  .sgpl-lista button svg{flex:none;width:20px;height:20px}
  .sgpl-lista button .sgpl-pil{margin-inline-start:auto;color:var(--sg-text-2)}
`;
export function mountList(rotation) { if (!rotation.querySelector("style[data-sgvl]")) { const s = styleEl(CSS); s.dataset.sgvl = ""; rotation.appendChild(s); } }

export function drawList(P, h, fl, inner, aria) {
  const nav = document.createElement("nav"); nav.className = "sgpl-lista"; nav.setAttribute("aria-label", tr(h, aria));
  const groups = [...new Set(fl.map((f) => f.g || "Övrigt"))], id = P.v ? P.v.id : "x";
  nav.innerHTML = groups.map((g, i) => `<section aria-labelledby="sgvl-${id}-${i}"><h3 id="sgvl-${id}-${i}">${esc(tr(h, g))}</h3><ul>${fl.filter((f) => (f.g || "Övrigt") === g).map((f) =>
    `<li><button type="button" data-flik="${esc(f.id)}">${icon(f.ik || "more")}<span>${esc(tr(h, f.nameLabel))}</span><span class="sgpl-pil" aria-hidden="true">›</span></button></li>`).join("")}</ul></section>`).join("");
  nav.addEventListener("click", (e) => { const b = e.target.closest("button[data-flik]"); if (!b) return; P.chooseTab(b.dataset.flik); const t = P.surface && P.surface.querySelector("h2"); if (t) t.focus({ preventScroll: true }); });
  inner.appendChild(nav);
}

// i ett verktyg: "← Alla verktyg" och verktygets namn som rubrik
export function listMain(P, h, tab, title, tbk = "Alla verktyg") {
  if (!P.v) return;
  const fl = P.v.tabs || [], ver = tab !== "itemList" && fl.some((f) => f.id === "itemList"), f = fl.find((x) => x.id === tab);
  P.v.returnTo = ver ? () => { P.chooseTab("itemList"); const b = P.surface && P.surface.querySelector(`.sgpl-lista button[data-flik="${window.CSS.escape(tab)}"]`); if (b) b.focus(); } : null;
  P.v.tbkText = ver ? tbk : null;
  const h2 = P.surface && P.surface.querySelector("h2");
  if (h2) h2.textContent = tr(h, ver && f ? f.nameLabel : title);
  P.main();
}
