



import { styleEl } from "../overview.js";
import { say } from "./lang.js";

const HIDE = /^(kameror|kameratackning|kamforslag|energi|energi_rum|klimat_skyltar|varmebalans|givare|vader_utetemperatur|oppet_ytor|ljusniva_skylt_.*)$/;
const CSS = `
  .sgark .sgark-inre>.panel{position:static!important;inset:auto!important;transform:none!important;animation:none!important;width:auto!important;height:auto!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;backdrop-filter:none!important;overflow:visible!important}
  .sgark .sgark-inre>.panel[hidden]{display:none!important}
  .sgark .sgark-inre>.panel>.ph{position:static!important;background:transparent!important;margin:0!important;padding:8px 0 0!important}
  .sgark .sgark-inre>.panel>.ph .phh{display:none}
  .sgark .sgark-inre>.natval{align-items:center;margin:0 0 8px}
  .sgark .sgark-inre>.natval::before{content:attr(data-name);font-weight:700;color:var(--sg-text);padding-right:4px}
  .sgark .sgark-inre>.natval button{min-height:44px}
  .sgark .sgark-inre>.natval~.panel>.nband.whichnet,.sglan-inre>.natval~.panel>.nband.whichnet{display:none}   
  .nflow .nl{height:5px}
  .nflow .nl-average{background:repeating-linear-gradient(90deg,var(--sg-aktiv) 0 14px,transparent 14px 20px)}
`;

export function networkPanel(k) { return k._networkPanelModule || (k._networkPanelModule = new NetworkPanel(k)); }

class NetworkPanel {
  constructor(k) {
    this.k = k; this.home = null; this.waiting = false; this.hiddenOnes = false;
    const rotation = k.shadowRoot, p = k._panel;
    rotation.appendChild(styleEl(CSS));
    new MutationObserver(() => this.inspect()).observe(p, { attributes: true, attributeFilter: ["hidden"] });

    p.addEventListener("click", (e) => {
      if (this.home && e.target.closest && e.target.closest('[data-act="close"]')) setTimeout(() => { if (this.shows() && p.hidden) this.k._sheet.close(); }, 0);
    }, true);
  }

  turnedOn() { const k = this.k; return !!((k._networkLayer && k._networkLayer.turnedOn) || (k._zbNetwork && k._zbNetwork.turnedOn)); }
  shows() { const v = this.k._sheet && this.k._sheet.v; return !!v && v.id === "natmeny"; }


  inspect() {
    const k = this.k, p = k._panel;
    if (p.hidden) return;
    if (!this.turnedOn()) { this.leave(); return; }
    if (this.home) return;
    if (!k._sheet || p.closest(".sglan-inre")) return;   // Design, Network has the panel in it: a sheet of its own would close Design, and the network with it
    const v = k._sheet.v;
    if (v && v.id === "layer") {
      p.hidden = true; this.waiting = true;
      if (!this.sheetObs && k._sheet.el) {
        this.sheetObs = new MutationObserver(() => { if (k._sheet.el.hidden && this.waiting) { this.waiting = false; this.overview(); } });
        this.sheetObs.observe(k._sheet.el, { attributes: true, attributeFilter: ["hidden"] });
      }
      return;
    }
    this.openUp();
  }

  overview() {
    const k = this.k;
    if (k._networkLayer && k._networkLayer.turnedOn) k._networkLayer.showOverview();
    else if (k._zbNetwork && k._zbNetwork.turnedOn) { k._zbSelected = null; k._zbNetwork.showPanel(); }
  }


  openUp() {
    const k = this.k, sheet = k._sheet, rotation = k.shadowRoot; if (!sheet) return;
    const button = rotation.querySelector(".natk"), choice = rotation.querySelector(".natval"), admin = !!(k._networkLayer && k._networkLayer.el);
    const draw = (el) => {
      choice.dataset.name = say("Show network:");
      const focus = rotation.activeElement;
      if (admin) { choice.hidden = false; k._networkLayer.sync(); }
      el.replaceChildren(...(admin ? [choice] : []), this.borrow());
      if (focus && focus.isConnected && el.contains(focus)) focus.focus({ preventScroll: true });
    };
    if (this.shows()) { if (!this.home) draw(sheet.el.querySelector(".sgark-inre")); return; }
    sheet.openUpOver(button, { id: "natmeny", title: "Network", draw, close: () => { if (admin) { choice.hidden = true; button.after(choice); } this.closed(); } })
      .then(() => { if (this.shows() && this.turnedOn() && k._panel.hidden) this.overview(); }, (e) => console.error("sg-hus-3d: the network panel", e));
  }

  borrow() { const p = this.k._panel; if (!this.home) this.home = { far: p.parentNode, before: p.nextSibling }; if (this.home.far) this.home.far.classList.remove("medpanel"); return p; }
  leave() {
    const h = this.home; if (!h) return;
    this.home = null;
    h.far.insertBefore(this.k._panel, h.before && h.before.parentNode === h.far ? h.before : null);
    h.far.classList.toggle("medpanel", !this.k._panel.hidden);
  }
  closed() {
    const k = this.k;
    if (!this.home) return;
    this.leave();
    k._panel.hidden = true; k._networkPanel = false; k._zbSelected = null;
    if (k._networkLayer) k._networkLayer.closed();
    k._drawNow();
  }


  frame() {
    const turnedOn = this.turnedOn(); if (!turnedOn && !this.hiddenOnes) return;
    const N = this.k._networkLayer, other = !!(N && N.turnedOn);   // the Zigbee devices are not part of the other networks
    this.hiddenOnes = turnedOn;
    for (const o of this.k._scen.children) {
      const away = turnedOn && (HIDE.test(o.name) || (other && o.name === "zigbee"));
      if (!away && !o.userData.networkHidden) continue;
      o.userData.networkHidden = away;
      o.traverse((x) => x.layers.set(away ? 2 : 0));
    }
  }
}
