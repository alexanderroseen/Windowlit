// NAV N3 (DESIGN-NAV §2a, §5, §9; GRANSKNING-NAV G10, G15, G28): Sök i bilden, som i Google Maps.
// Knappen .sgk ligger i bilden bredvid Lager och ⚙ och öppnar sökrutan i det gemensamma arket (fn/panel.js, ett ark i taget).
// Tom ruta = förslag (rummen och Platser utomhus); träffarna grupperas per sort och visas efter varje tecken, Enter flyger till den första.
// Knappen finns bara när verktyget hitta är tillåtet (profil, YAML, Dölj verktyg) – barnvakt och barn har sin egen sökruta i Barnvaktspanelen.
// Esc i en tom ruta eller ✕ stänger, och fokus går tillbaka till knappen. Bara visning: sökningen ändrar inget i HA.
import { HittaFalt, HITTA_CSS } from "./hitta.js";

export class SokPanel {
  constructor(k) { this.k = k; this.knapp = null; this.falt = null; this.lan = []; }
  get oppen() { const v = this.k._ark && this.k._ark.v; return !!v && v.id === "sok"; }

  montera(rot) {
    const b = (this.knapp = rot.querySelector(".sgk")); if (!b) return;
    const st = document.createElement("style"); st.textContent = HITTA_CSS + `
      .sgsok-plats{display:flex;flex-direction:column;gap:6px}
      .sgsok-plats h3{margin:4px 0 0;font-size:var(--sg-fs-s);font-weight:600;color:var(--sg-text-2)}
      .sgsok-plats>.chips.platser{display:flex!important;flex-wrap:wrap;gap:6px;margin:0}`;
    rot.appendChild(st);
    b.addEventListener("click", () => (this.oppen ? this.k._ark.stang() : this.oppna()));
    b.setAttribute("aria-keyshortcuts", "/");
    // tangenten / öppnar Sök (som i Google Maps), inte i textfält
    rot.addEventListener("keydown", (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || b.hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
      e.preventDefault(); if (this.oppen) { if (this.falt) this.falt.inp.focus(); } else this.oppna();
    });
    this.synka();
  }
  synka() {
    const b = this.knapp, F = this.k._fn; if (!b) return;
    const dolj = !F || !F.aktiv("hitta");
    if (dolj && this.oppen) this.k._ark.stang();
    if (b.hidden !== dolj) b.hidden = dolj;
    b.setAttribute("aria-expanded", String(this.oppen));
  }
  oppna() {
    if (!this.k._ark) return;
    const y = this.k._ark.el; if (y && this.knapp) { if (!y.id) y.id = "sgark-panel"; this.knapp.setAttribute("aria-controls", y.id); }
    this.k._ark.oppna({ id: "sok", titel: "Sök", rita: (el) => this.rita(el),
      stang: () => { this.aterstall(); if (this.falt) this.falt.stopp(); this.falt = null; this.knapp && this.knapp.setAttribute("aria-expanded", "false"); } })
      .then((ok) => { if (this.knapp) this.knapp.setAttribute("aria-expanded", String(this.oppen)); if (ok && this.falt) this.falt.inp.focus({ preventScroll: true }); });
  }
  rita(el) {
    this.aterstall(); el.replaceChildren();
    const f = document.createElement("div"); el.appendChild(f);
    this.falt = new HittaFalt(this.k, f, { id: "sg-sok", etikett: "Sök i bilden", exempel: "Rum, sak, lampa eller givare", grupper: true, forslag: true });
    // Esc i en tom ruta stänger (panel.js låter Esc i textfält vara)
    this.falt.inp.addEventListener("keydown", (e) => { if (e.key === "Escape" && !this.falt.inp.value) { e.preventDefault(); e.stopPropagation(); this.k._ark.stang(); } });
    const pl = this.k.shadowRoot.querySelector(".chips.platser");
    if (pl && !pl.hidden && pl.children.length) {   // Platser utomhus (verktyget platser): lånas in och lämnas tillbaka när arket stängs
      const s = document.createElement("section"); s.className = "sgsok-plats"; s.innerHTML = `<h3>Platser utomhus</h3>`; el.appendChild(s);
      this.lan.push({ x: pl, p: pl.parentNode, n: pl.nextSibling }); s.appendChild(pl);
    }
  }
  aterstall() {
    for (const l of this.lan.reverse()) { if (l.p && l.p.isConnected) l.p.insertBefore(l.x, l.n && l.n.parentNode === l.p ? l.n : null); }
    this.lan = [];
  }
}
