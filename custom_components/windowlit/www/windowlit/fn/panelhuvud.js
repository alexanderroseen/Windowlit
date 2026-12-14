// Panelens huvud (2026-12-08, ägaren: "oanvändbar" på iPhone). Gäller ALLA paneler som ritas i k._panel
// (rum, lampa, slinga, enhet, Zigbee, nät, robot, växt …) – de bygger alla rubriken <div class="ph"><h2>…</h2>…✕</div>.
// - Rubriken med ✕ står fast överst när panelen rullas (CSS i stil.js: .panel>.ph sticky).
// - Telefon (kortet .smal): höjdknapp Halv/Hög i rubriken, samma ord och pilar som arken (fn/panel.js, GU6-UX6).
//   Drag nedåt på rubriken: Hög → Halv, Halv → stäng. Draget är en genväg; knapparna räcker (WCAG 2.5.1).
// - Lägesbyte (Styr/Koll/Utforska/Planera) stänger panelen (anropas från fn/lage.js).
const NAMN = { halv: "halv", hog: "hög" };

export function panelHuvud(k) {
  const p = k._panel; if (!p || p._sgHuvud) return; p._sgHuvud = true;
  p.dataset.hojd = "halv";
  const knapp = () => {
    const h = p.dataset.hojd === "hog" ? "hog" : "halv", nasta = h === "hog" ? "halv" : "hog";
    return `<button type="button" class="phh" data-hojd-knapp aria-label="Panelen: ${NAMN[h]} höjd. Gör den ${NAMN[nasta]}">${h === "hog" ? "Hög ▾" : "Halv ▴"}</button>`;
  };
  const satt = () => {
    const ph = p.querySelector(":scope > .ph"); if (!ph || ph.querySelector(".phh")) return;
    const x = ph.querySelector(".x"); if (!x) return;   // bara rubriker med ✕
    x.insertAdjacentHTML("beforebegin", knapp());
  };
  const hojd = (h) => {
    p.dataset.hojd = h;
    const b = p.querySelector(".phh"); if (b) { const f = k.shadowRoot && k.shadowRoot.activeElement === b; b.outerHTML = knapp(); if (f) { const n = p.querySelector(".phh"); if (n) n.focus(); } }
    if (h === "halv") p.scrollTop = 0;
    const S = k._styr; if (S && S.el && !S.el.classList.contains("tom")) requestAnimationFrame(() => S.placera());   // PNL-8
  };
  const stang = () => { const x = p.querySelector(":scope > .ph [data-act=stang]"); if (x) x.click(); };
  if (window.MutationObserver) new MutationObserver(satt).observe(p, { childList: true });
  const medpanel = () => { if (p.parentElement) p.parentElement.classList.toggle("medpanel", !p.hidden); const S = k._styr; if (S && S.el && !S.el.classList.contains("tom")) requestAnimationFrame(() => S.placera()); };   // CSS utan :has() (äldre WebView)
  if (window.MutationObserver) new MutationObserver(medpanel).observe(p, { attributes: true, attributeFilter: ["hidden"] }); medpanel();
  p.addEventListener("click", (e) => {
    if (!e.target.closest || !e.target.closest(".phh")) return;
    e.stopPropagation(); hojd(p.dataset.hojd === "hog" ? "halv" : "hog");
  }, true);
  let start = null;
  p.addEventListener("pointerdown", (e) => {
    const ph = e.target.closest && e.target.closest(".ph");
    start = ph && !e.target.closest("button,a,input,select") && p.parentElement && p.parentElement.closest(".smal") ? { x: e.clientX, y: e.clientY } : null;
  });
  p.addEventListener("pointerup", (e) => {
    if (!start) return; const dy = e.clientY - start.y, dx = Math.abs(e.clientX - start.x); start = null;
    if (dy < 50 || dx > dy) return;
    if (p.dataset.hojd === "hog") hojd("halv"); else stang();
  });
  p.addEventListener("pointercancel", () => { start = null; });
  const ram = p.parentElement, angra = ram && ram.querySelector(":scope > .angra");   // ångra-raden står ovanför panelen på telefon: panelen lämnar plats för dess höjd
  if (angra && window.ResizeObserver) new ResizeObserver(() => { if (angra.offsetHeight) ram.style.setProperty("--angrah", angra.offsetHeight + "px"); }).observe(angra);
  k._panelStangVidByte =() => { if (!p.hidden) stang(); p.dataset.hojd = "halv"; };
}
