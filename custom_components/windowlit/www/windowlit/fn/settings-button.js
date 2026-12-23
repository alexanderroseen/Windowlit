import { styleEl } from "../overview.js";
import { mountList } from "./tool-list.js";
import { t } from "./lang.js";
import { tryAgain } from "./try-again.js";

/** The gear button. Settings itself (settings.js) is fetched at the first press; until then nothing can be open, so there is nothing to
    update. The style element gets its place in the page at once: the order of the rules, and so the look, does not depend on when it loads. */
export class SettingsButton {
  constructor(k, o, fetchCode = (x) => (x ? import("./settings.js" + x) : import("./settings.js"))) { this.k = k; this.o = o; this.fetchCode = fetchCode; this.real = null; this.loads = null; }

  mount(rotation) { this.style = styleEl(""); rotation.appendChild(this.style); mountList(rotation); }
  get open() { return !!this.real && this.real.open; }
  get button() { return this.k.shadowRoot.querySelector(".fnk"); }
  get lan() { return this.real ? this.real.lan : []; }   // rows on loan from the rest of the card (laptop.js)

  openUp(tab) {
    if (this.real) return this.real.openUp(tab);
    return (this.loads ||= this.load(tab).finally(() => { this.loads = null; }));   // more presses while it loads are the same press
  }
  async load(tab) {
    const k = this.k, name = t(k._hass, "Settings"), wait = setTimeout(() => k._control.receipt(`${name} …`), 300);
    const failed = (text) => k._control.receipt(`${name} ${t(k._hass, text)}`, { error: true });
    let m;
    try { m = await tryAgain("settings", this.fetchCode, { alive: () => k.isConnected, say: () => { clearTimeout(wait); failed("could not be loaded. Trying again by itself."); }, ...(this.wait && { wait: this.wait }) }); }
    catch (e) { console.error("sg-hus-3d: settings.js", e); if (k.isConnected) failed("could not be loaded. Try again."); return false; }
    finally { clearTimeout(wait); }
    this.style.textContent = m.SETTINGS_CSS;
    this.real = new m.Settings(k, this.o);
    return !k.isConnected || this.button.hidden ? false : this.real.openUp(tab);   // the profile may have hidden Settings meanwhile
  }
  close(silent) { return this.real ? this.real.close(silent) : Promise.resolve(true); }
  status(text) { if (this.real) this.real.status(text); }
  changed(profileSwap) { if (this.real) this.real.changed(profileSwap); }
  qualityDone(nameLabel) { if (this.real) this.real.qualityDone(nameLabel); }
}
