// How much of the roof is seen in the 3D view, from gone to whole, set with a slider under Layers. The walls stay as they are: Inside is the view where they are lowered too.
// Fetched the first time Layers is opened (layers.js). The card asks for step() each time it has set the roof itself.
import { say } from "./lang.js";
import { OF_ROOF } from "./room-at.js";

const CSS = `.sglg-roof>div{display:flex;align-items:center;gap:12px}.sglg-roof output{min-width:4.5em;text-align:right}
  .sglg-roof input{flex:1 1 auto;min-width:0;min-height:44px;margin:0;accent-color:var(--sg-aktiv);cursor:pointer}.sglg-roof input:focus-visible{outline:3px solid var(--sg-fokus);outline-offset:-2px;border-radius:var(--sg-r)}`;
const SHADE = 0.5;   // a roof that is thinner than this lets the sun and the finger into the rooms

/** The parts that are roof. The floors above the first lie in the same group, and they stay. */
export function roofParts(k) {
  const upstairs = ((k._data && k._data.room) || []).some((r) => r.storey > 0);
  return ((k._roof && k._roof.children) || []).filter((m) => m.isMesh && (!upstairs || OF_ROOF.test(m.name) || m.userData.roof));
}
export const roofText = (g) => (g <= 0 ? say("Gone") : g >= 1 ? say("Whole") : `${Math.round(g * 100)} %`);

export class RoofFade {
  constructor(k) {
    this.k = k; this.g = 1; this.shaded = new Map(); k._roofFade = this;
    k.shadowRoot.querySelector(".hem")?.addEventListener("click", () => this.set(1));
  }
  /** An apartment has no roof to see through. */
  get any() { const k = this.k; return !!k._scen && !(k._isLgh && k._isLgh()) && roofParts(k).length > 0; }
  /** What the slider shows: inside, the roof is off. */
  get shown() { return this.k._displayMode === 1 ? 0 : this.g; }

  set(g) {
    const k = this.k; g = Math.min(1, Math.max(0, g)); if (!k._scen || g === this.shown) return;
    if (k._displayMode === 1) { if (this.moved) k._assignDisplayMode(0, false); else return; }
    this.g = g; k._applyE(); k._drawNow();
  }
  /** After the card has lifted or lowered the roof. Seen from inside it is off, and it is whole the next time it is put on. */
  step() {
    const k = this.k; if (k._e >= 0.999) this.g = 1; this.sync(); if (this.g >= 1 && !this.shaded.size) return;
    const own = new Set(k._roofMat), g = this.held || k._e >= 0.999 ? 1 : this.g;
    for (const m of roofParts(k)) {
      for (const c of [].concat(m.material)) {
        if (!own.has(c)) continue; c.visible = g > 0; if (g >= 1) continue;
        c.opacity *= g; if (!c.transparent) { c.transparent = true; c.needsUpdate = true; } c.depthWrite = g >= SHADE && !c.userData.baseTrans;
      }
      if (g < SHADE) { if (!this.shaded.has(m)) this.shaded.set(m, [m.castShadow, Object.hasOwn(m, "raycast") ? m.raycast : null]); m.castShadow = false; m.raycast = () => {}; }   // and a press goes to the room below
      else if (this.shaded.has(m)) { const [cast, ray] = this.shaded.get(m); m.castShadow = cast; if (ray) m.raycast = ray; else delete m.raycast; this.shaded.delete(m); }
    }
    if (g >= 1) this.shaded.clear();
  }

  /** The 3D file gets the whole house, whatever is seen. */
  hold(on) { this.held = on; }

  // ---- the slider ----
  row(el) {
    this.el = el; el.hidden = !this.any; if (el.hidden) return;
    if (!el.firstChild) {
      el.innerHTML = `<style>${CSS}</style><h3 id="sglg-roof">${say("Roof")}</h3><div><input type="range" min="0" max="100" step="5" aria-labelledby="sglg-roof" data-lager="roof"><output></output></div>`;
      const i = el.querySelector("input"); i.addEventListener("input", () => { this.moved = true; try { this.set(i.value / 100); } finally { this.moved = false; } this.sync(); });
    }
    this.sync();
  }
  sync() {
    const i = this.el && this.el.isConnected && this.el.querySelector("input"); if (!i) return;
    const v = String(Math.round(this.shown * 100)), text = roofText(this.shown); if (i.value !== v) i.value = v;
    if (i.getAttribute("aria-valuetext") !== text) { i.setAttribute("aria-valuetext", text); this.el.querySelector("output").textContent = text; }
  }
}
