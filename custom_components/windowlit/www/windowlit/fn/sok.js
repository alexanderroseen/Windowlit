// NAV N3 (DESIGN-NAV §2a, §5, §9; GRANSKNING-NAV G10, G15, G28): Sök i bilden, som i Google Maps.
// Knappen .sgk ligger i bilden bredvid Lager och ⚙ och öppnar sökrutan i det gemensamma arket (fn/panel.js, ett ark i taget).
// Tom ruta = förslag (rummen och Platser utomhus); träffarna grupperas per sort och visas efter varje tecken, Enter flyger till den första.
// Knappen finns bara när verktyget hitta är tillåtet (profil, YAML, Dölj verktyg) – barnvakt och barn har sin egen sökruta i Barnvaktspanelen.
// Esc i en tom ruta eller ✕ stänger, och fokus går tillbaka till knappen. Bara visning: sökningen ändrar inget i HA.
import { FindField, FIND_CSS } from "./hitta.js";

export class SearchPanel {
  constructor(k) { this.k = k; this.button = null; this.field = null; this.lan = []; }
  get open() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "search"; }

  mount(rotation) {
    const b = (this.button = rotation.querySelector(".sgk")); if (!b) return;
    const st = document.createElement("style"); st.textContent = FIND_CSS + `
      .sgsok-plats{display:flex;flex-direction:column;gap:6px}
      .sgsok-plats h3{margin:4px 0 0;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
      .sgsok-plats>.chips.platser{display:flex!important;flex-wrap:wrap;gap:6px;margin:0}`;
    rotation.appendChild(st);
    b.addEventListener("click", () => (this.open ? this.k._sheet.close() : this.openUp()));
    b.setAttribute("aria-keyshortcuts", "/");
    // tangenten / öppnar Sök (som i Google Maps), inte i textfält
    rotation.addEventListener("keydown", (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || b.hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
      e.preventDefault(); if (this.open) { if (this.field) this.field.inp.focus(); } else this.openUp();
    });
    this.sync();
  }
  sync() {
    const b = this.button, F = this.k._fn; if (!b) return;
    const hide = !F || !F.active("find");
    if (hide && this.open) this.k._sheet.close();
    if (b.hidden !== hide) b.hidden = hide;
    b.setAttribute("aria-expanded", String(this.open));
  }
  openUp() {
    if (!this.k._sheet) return;
    const y = this.k._sheet.el; if (y && this.button) { if (!y.id) y.id = "sgark-panel"; this.button.setAttribute("aria-controls", y.id); }
    this.k._sheet.openUp({ id: "search", title: "Sök", draw: (el) => this.draw(el),
      close: () => { this.restore(); if (this.field) this.field.stop(); this.field = null; this.button && this.button.setAttribute("aria-expanded", "false"); } })
      .then((ok) => { if (this.button) this.button.setAttribute("aria-expanded", String(this.open)); if (ok && this.field) this.field.inp.focus({ preventScroll: true }); });
  }
  draw(el) {
    this.restore(); el.replaceChildren();
    const f = document.createElement("div"); el.appendChild(f);
    this.field = new FindField(this.k, f, { id: "sg-sok", label: "Sök i bilden", example: "Rum, sak, lampa eller givare", groups: true, suggestion: true });
    // Esc i en tom ruta stänger (panel.js låter Esc i textfält vara)
    this.field.inp.addEventListener("keydown", (e) => { if (e.key === "Escape" && !this.field.inp.value) { e.preventDefault(); e.stopPropagation(); this.k._sheet.close(); } });
    const pl = this.k.shadowRoot.querySelector(".chips.platser");
    if (pl && !pl.hidden && pl.children.length) {   // Platser utomhus (verktyget platser): lånas in och lämnas tillbaka när arket stängs
      const s = document.createElement("section"); s.className = "sgsok-plats"; s.innerHTML = `<h3>Platser utomhus</h3>`; el.appendChild(s);
      this.lan.push({ x: pl, p: pl.parentNode, n: pl.nextSibling }); s.appendChild(pl);
    }
  }
  restore() {
    for (const l of this.lan.reverse()) { if (l.p && l.p.isConnected) l.p.insertBefore(l.x, l.n && l.n.parentNode === l.p ? l.n : null); }
    this.lan = [];
  }
}
