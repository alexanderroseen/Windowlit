import { t as tr } from "./lang.js";

const NAME = { card: "low", half: "half", high: "high" };

export function panelMain(k) {
  const p = k._panel; if (!p || p._sgMain) return; p._sgMain = true;
  p.dataset.hojd = "half";
  const button = () => {
    const h = p.dataset.hojd === "high" ? "high" : "half", next = h === "high" ? "half" : "high";
    return `<button type="button" class="phh" data-hojd-knapp aria-label="${tr(k._hass, "Panel: {a} height. Make it {b}", { a: tr(k._hass, NAME[h]), b: tr(k._hass, NAME[next]) })}">${h === "high" ? "High ▾" : "Half ▴"}</button>`;
  };
  const assign = () => {
    const ph = p.querySelector(":scope > .ph"); if (!ph || ph.querySelector(".phh")) return;
    const x = ph.querySelector(".x"); if (!x) return;
    x.insertAdjacentHTML("beforebegin", button());
  };
  const height = (h) => {
    p.dataset.hojd = h;
    const b = p.querySelector(".phh"); if (b) { const f = k.shadowRoot && k.shadowRoot.activeElement === b; b.outerHTML = button(); if (f) { const n = p.querySelector(".phh"); if (n) n.focus(); } }
    if (h === "half") p.scrollTop = 0;
    const S = k._control; if (S && S.el && !S.el.classList.contains("tom")) requestAnimationFrame(() => S.putAt());
  };
  const close = () => { const x = p.querySelector(":scope > .ph [data-act=close]"); if (x) x.click(); };
  if (window.MutationObserver) new MutationObserver(assign).observe(p, { childList: true });
  const withPanel = () => { if (p.parentElement) p.parentElement.classList.toggle("medpanel", !p.hidden); const S = k._control; if (S && S.el && !S.el.classList.contains("tom")) requestAnimationFrame(() => S.putAt()); };
  if (window.MutationObserver) new MutationObserver(withPanel).observe(p, { attributes: true, attributeFilter: ["hidden"] }); withPanel();
  p.addEventListener("click", (e) => {
    if (!e.target.closest || !e.target.closest(".phh")) return;
    e.stopPropagation(); height(p.dataset.hojd === "high" ? "half" : "high");
  }, true);
  // Focus moves in from the button or list row that opened the panel: Close and Escape go back there.
  p.addEventListener("focusin", (e) => { const f = e.relatedTarget; if (f && !p.contains(f)) k._panelFrom = f; });
  let start = null;
  p.addEventListener("pointerdown", (e) => {
    const ph = e.target.closest && e.target.closest(".ph");
    start = ph && !e.target.closest("button,a,input,select") && p.parentElement && p.parentElement.closest(".smal") ? { x: e.clientX, y: e.clientY } : null;
  });
  p.addEventListener("pointerup", (e) => {
    if (!start) return; const dy = e.clientY - start.y, dx = Math.abs(e.clientX - start.x); start = null;
    if (dy < 50 || dx > dy) return;
    if (p.dataset.hojd === "high") height("half"); else close();
  });
  p.addEventListener("pointercancel", () => { start = null; });
  const frame = p.parentElement, undo = frame && frame.querySelector(":scope > .angra");
  if (undo && window.ResizeObserver) new ResizeObserver(() => { if (undo.offsetHeight) frame.style.setProperty("--angrah", undo.offsetHeight + "px"); }).observe(undo);
  k._panelCloseAtSwap =() => { if (!p.hidden) close(); p.dataset.hojd = "half"; };
}
