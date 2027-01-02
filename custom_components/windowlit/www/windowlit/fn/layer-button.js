import { t } from "./lang.js";
import { tryAgain } from "./try-again.js";

// Only the button belongs to the first picture. Both ways into Layers use this instance.
export class LayerButton {
  constructor(k, fetchCode = tail => tail ? import("./layers.js" + tail) : import("./layers.js")) {
    this.k = k;
    this.fetchCode = fetchCode;
  }
  get F() { return this.k._fn; }
  get L() { return this.k._fnLib || {}; }
  get open() { return this.k._sheet?.v?.id === "layer"; }
  mount(root) {
    const b = this.button = root.querySelector(".lgk");
    if (!b) return;
    b.addEventListener("click", () => this.open ? this.k._sheet.close() : this.openUp());
    this.sync();
  }
  allowed() { return !!this.F && !!this.L.LAYER_GROUPS && !this.F.limited(); }
  sync() {
    if (!this.button) return;
    const hide = !this.allowed();
    if (hide && this.open) this.k._sheet.close();
    this.button.hidden = hide;
    this.button.setAttribute("aria-expanded", String(this.open));
  }
  redraw() { this.panel?.redraw(); }
  warm() {
    const k = this.k;
    if (!this.allowed() || this.panel || this.ready || !globalThis.requestIdleCallback) return;
    globalThis.requestIdleCallback(() => {
      if (k.isConnected && k._layerPanel === this && this.allowed()) this.module().catch(() => {});
    });
  }
  module() {
    return this.ready ||= Promise.resolve().then(() => this.fetchCode(this.failures ? "#" + this.failures : "")).catch(e => {
      this.ready = null;
      this.failures = (this.failures || 0) + 1;
      throw e;
    });
  }
  openUp() {
    if (!this.allowed()) return;
    if (this.panel) return this.panel.openUp();
    if (this.pending) return this.pending;
    const k = this.k, sheet = k._sheet, previous = sheet?.v;
    const alive = () => k.isConnected && k._layerPanel === this && k._sheet === sheet && sheet?.v === previous && this.allowed();
    const say = msg => k._control.receipt(t(k._hass, "Layers") + " " + t(k._hass, msg), { error: true });
    this.button?.setAttribute("aria-busy", "true");
    this.pending = tryAgain("layers", () => this.module(), {
      alive, say: () => say("could not be loaded. Trying again by itself."),
      ...(this.wait && { wait: this.wait })
    }).then(m => {
      if (!alive()) return;
      this.panel = new m.LayerPanel(k);
      this.panel.button = this.button;
      this.panel.openUp();
    }).catch(() => { if (alive()) say("could not be loaded. Try again."); })
      .finally(() => { this.pending = null; this.button?.removeAttribute("aria-busy"); });
    return this.pending;
  }
}
