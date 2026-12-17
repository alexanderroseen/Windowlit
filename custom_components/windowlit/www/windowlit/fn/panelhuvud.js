// Panelens huvud (2026-12-08, ägaren: "oanvändbar" på iPhone). Gäller ALLA paneler som ritas i k._panel
// (rum, lampa, slinga, enhet, Zigbee, nät, robot, växt …) – de bygger alla rubriken <div class="ph"><h2>…</h2>…✕</div>.
// - Rubriken med ✕ står fast överst när panelen rullas (CSS i stil.js: .panel>.ph sticky).
// - Telefon (kortet .smal): höjdknapp Halv/Hög i rubriken, samma ord och pilar som arken (fn/panel.js, GU6-UX6).
//   Drag nedåt på rubriken: Hög → Halv, Halv → stäng. Draget är en genväg; knapparna räcker (WCAG 2.5.1).
// - Lägesbyte (Styr/Koll/Utforska/Planera) stänger panelen (anropas från fn/lage.js).
const NAME = { card: "låg", half: "halv", high: "hög" };

export function panelMain(k) {
  const p = k._panel; if (!p || p._sgMain) return; p._sgMain = true;
  p.dataset.hojd = "half";
  const button = () => {
    const h = p.dataset.hojd === "high" ? "high" : "half", next = h === "high" ? "half" : "high";
    return `<button type="button" class="phh" data-hojd-knapp aria-label="Panelen: ${NAME[h]} höjd. Gör den ${NAME[next]}">${h === "high" ? "Hög ▾" : "Halv ▴"}</button>`;
  };
  const assign = () => {
    const ph = p.querySelector(":scope > .ph"); if (!ph || ph.querySelector(".phh")) return;
    const x = ph.querySelector(".x"); if (!x) return;   // bara rubriker med ✕
    x.insertAdjacentHTML("beforebegin", button());
  };
  const height = (h) => {
    p.dataset.hojd = h;
    const b = p.querySelector(".phh"); if (b) { const f = k.shadowRoot && k.shadowRoot.activeElement === b; b.outerHTML = button(); if (f) { const n = p.querySelector(".phh"); if (n) n.focus(); } }
    if (h === "half") p.scrollTop = 0;
    const S = k._control; if (S && S.el && !S.el.classList.contains("tom")) requestAnimationFrame(() => S.putAt());   // PNL-8
  };
  const close = () => { const x = p.querySelector(":scope > .ph [data-act=close]"); if (x) x.click(); };
  if (window.MutationObserver) new MutationObserver(assign).observe(p, { childList: true });
  const withPanel = () => { if (p.parentElement) p.parentElement.classList.toggle("medpanel", !p.hidden); const S = k._control; if (S && S.el && !S.el.classList.contains("tom")) requestAnimationFrame(() => S.putAt()); };   // CSS utan :has() (äldre WebView)
  if (window.MutationObserver) new MutationObserver(withPanel).observe(p, { attributes: true, attributeFilter: ["hidden"] }); withPanel();
  p.addEventListener("click", (e) => {
    if (!e.target.closest || !e.target.closest(".phh")) return;
    e.stopPropagation(); height(p.dataset.hojd === "high" ? "half" : "high");
  }, true);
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
  const frame = p.parentElement, undo = frame && frame.querySelector(":scope > .angra");   // ångra-raden står ovanför panelen på telefon: panelen lämnar plats för dess höjd
  if (undo && window.ResizeObserver) new ResizeObserver(() => { if (undo.offsetHeight) frame.style.setProperty("--angrah", undo.offsetHeight + "px"); }).observe(undo);
  k._panelCloseAtSwap =() => { if (!p.hidden) close(); p.dataset.hojd = "half"; };
}
