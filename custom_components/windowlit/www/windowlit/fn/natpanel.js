// NET-4: nätinformationen (Wi-Fi/Zigbee) visas i sidopanelen (arket på telefon), inte i en ruta ovanpå huset. Kortets panel
// (k._panel) lånas in i arket medan ett nät visas, så att all kod som ritar i den (noder, klienter, Zigbee-enheter, pilar) gäller.
// NET-5: medan ett nät visas göms kamerakoner och skyltar så att nätet syns. Kamerans lager väljs bort (inte visible), så att
// modulernas egna av/på inte rörs.
import { stilEl } from "../oversikt.js";

const DOLJ = /^(kameror|kameratackning|kamforslag|energi|energi_rum|klimat_skyltar|varmebalans|givare|vader_utetemperatur|oppet_ytor|ljusniva_skylt_.*)$/;
const CSS = `
  .sgark .sgark-inre>.panel{position:static!important;inset:auto!important;transform:none!important;animation:none!important;width:auto!important;height:auto!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;backdrop-filter:none!important;overflow:visible!important}
  .sgark .sgark-inre>.panel[hidden]{display:none!important}
  .sgark .sgark-inre>.panel>.ph{position:static!important;background:transparent!important;margin:0!important;padding:8px 0 0!important}
  .sgark .sgark-inre>.panel>.ph .phh{display:none}
  .sgark .sgark-inre>.natval~.panel>.nband[aria-label="Vilket nät"]{display:none}   /* väljaren finns redan överst */
`;

export function natPanel(k) { return k._natpanel || (k._natpanel = new NatPanel(k)); }

class NatPanel {
  constructor(k) {
    this.k = k; this.hem = null; this.vantar = false; this.dolda = false;
    const rot = k.shadowRoot, p = k._panel;
    rot.appendChild(stilEl(CSS));
    new MutationObserver(() => this.kolla()).observe(p, { attributes: true, attributeFilter: ["hidden"] });
    // ✕ i panelen stänger hela sidopanelen, som när rutan stängdes förr
    p.addEventListener("click", (e) => {
      if (this.hem && e.target.closest && e.target.closest('[data-act="stang"]')) setTimeout(() => { if (this.visar() && p.hidden) this.k._ark.stang(); }, 0);
    }, true);
  }

  pa() { const k = this.k; return !!((k._natLager && k._natLager.pa) || (k._zbNat && k._zbNat.pa)); }
  visar() { const v = this.k._ark && this.k._ark.v; return !!v && v.id === "natmeny"; }

  // panelen syns: flytta den till sidopanelen (eller hem igen när inget nät visas)
  kolla() {
    const k = this.k, p = k._panel;
    if (p.hidden) return;
    if (!this.pa()) { this.lamna(); return; }
    if (this.hem) return;
    if (!k._ark) return;
    const v = k._ark.v;
    if (v && v.id === "lager") {   // användaren håller på i Lager: nätets panel kommer när Lager stängs
      p.hidden = true; this.vantar = true;
      if (!this.arkObs && k._ark.el) {
        this.arkObs = new MutationObserver(() => { if (k._ark.el.hidden && this.vantar) { this.vantar = false; this.oversikt(); } });
        this.arkObs.observe(k._ark.el, { attributes: true, attributeFilter: ["hidden"] });
      }
      return;
    }
    this.oppna();
  }

  oversikt() {
    const k = this.k;
    if (k._natLager && k._natLager.pa) k._natLager.visaOversikt();
    else if (k._zbNat && k._zbNat.pa) { k._zbVald = null; k._zbNat.visaPanel(); }
  }

  // öppnar (eller fyller på) sidopanelen "Nät": väljarna överst, informationen under
  oppna() {
    const k = this.k, ark = k._ark, rot = k.shadowRoot; if (!ark) return;
    const knapp = rot.querySelector(".natk"), val = rot.querySelector(".natval"), admin = !!(k._natLager && k._natLager.el);
    const rita = (el) => {
      const fokus = rot.activeElement;
      if (admin) { val.hidden = false; k._natLager.synka(); }
      el.replaceChildren(...(admin ? [val] : []), this.lana());
      if (fokus && fokus.isConnected && el.contains(fokus)) fokus.focus({ preventScroll: true });
    };
    if (this.visar()) { if (!this.hem) rita(ark.el.querySelector(".sgark-inre")); return; }
    ark.oppnaOver(knapp, { id: "natmeny", titel: "Nät", rita, stang: () => { if (admin) { val.hidden = true; knapp.after(val); } this.stangd(); } })
      .then(() => { if (this.visar() && this.pa() && k._panel.hidden) this.oversikt(); }, (e) => console.error("sg-hus-3d: nätpanelen", e));
  }

  lana() { const p = this.k._panel; if (!this.hem) this.hem = { far: p.parentNode, fore: p.nextSibling }; if (this.hem.far) this.hem.far.classList.remove("medpanel"); return p; }
  lamna() {
    const h = this.hem; if (!h) return;
    this.hem = null;
    h.far.insertBefore(this.k._panel, h.fore && h.fore.parentNode === h.far ? h.fore : null);
    h.far.classList.toggle("medpanel", !this.k._panel.hidden);
  }
  stangd() {
    const k = this.k;
    if (!this.hem) return;
    this.lamna();
    k._panel.hidden = true; k._natPanel = false; k._zbVald = null;
    if (k._natLager) k._natLager.stangd();
    k._ritaNu();
  }

  // före varje bild (kortets _ram)
  ram() {
    const pa = this.pa(); if (!pa && !this.dolda) return;
    this.dolda = pa;
    for (const o of this.k._scen.children) {
      if (!DOLJ.test(o.name) && !o.userData.natDold) continue;
      o.userData.natDold = pa;
      o.traverse((x) => x.layers.set(pa ? 2 : 0));
    }
  }
}
