import { tryAgain } from "./try-again.js";
import { t } from "./lang.js";
import { STRING_KEY } from "./string-keys.js";

const keys = value => value && typeof value === "object" && !Array.isArray(value) ? Object.keys(value).filter(key => value[key]) : [];
const fetchModule = tail => tail ? import("./plant-strings.js" + tail) : import("./plant-strings.js");

/** Stands in for the string lights of the plants until somebody needs them: a home that has a string, or an open panel where one can be placed.
 *  Every other home starts without that code. */
export class StringStart {
  constructor(k, lampColor, load = fetchModule, wait) {
    this.k = k;
    this.lampColor = lampColor;
    this.fetch = load;
    this.wait = wait;
    this.saved = [];
    this.boxes = new Set();
  }

  get needsRegistry() { return this.real ? this.real.needsRegistry : this.saved.some(key => key.startsWith("plant:")); }

  async start() {
    try {
      const source = await this.k._source();
      if (this.stopped) return;
      const value = await source.readOut(STRING_KEY);
      if (this.stopped || this.real) return;
      this.accept(value);
      if (!this.real) this.unsubscribe = source.follow?.(STRING_KEY, next => this.accept(next));   // a string placed on another screen
    } catch {
      if (!this.stopped) this.k._message("Could not load plant string lights.");
    }
  }

  accept(value) {
    if (this.stopped || this.real) return;
    this.saved = keys(value);
    if (this.saved.length) this.load().catch(() => {});
  }

  wanted() {
    for (const box of this.boxes) if (!box.isConnected) this.boxes.delete(box);
    return !this.stopped && (this.saved.length > 0 || this.boxes.size > 0);
  }

  load() {
    return this.loading ||= tryAgain("plant-strings", this.fetch, { forever: true, alive: () => this.wanted(), say: () => { this.failed = true; this.say(); }, ...(this.wait ? { wait: this.wait } : {}) }).then(m => {
      if (this.stopped) return null;
      this.unsubscribe?.(); this.unsubscribe = null;
      this.real = new m.PlantStrings(this.k, this.lampColor);
      this.real.begun = this.real.start();
      return this.real;
    }).catch(e => { this.loading = null; this.failed = false; throw e; });
  }

  say() {
    for (const box of this.boxes) box.textContent = t(this.k._hass, "Plant string lights") + ": " + t(this.k._hass, "could not be loaded. Trying again by itself.");
  }

  /** The place in the panel is taken at once, so that the order is the same however long the code takes to arrive. */
  panel(parent, fixed) {
    if (this.real) return this.real.panel(parent, fixed);
    const box = document.createElement("div");
    box.setAttribute("role", "status");
    parent.append(box);
    this.boxes.add(box);
    if (this.failed) this.say();
    this.load().then(real => {
      this.boxes.delete(box);
      if (!real || !box.isConnected) return;
      box.textContent = "";
      box.removeAttribute("role");
      real.panel(box, fixed);
    }, () => {});
  }

  rebuild() { this.real?.rebuild(); }
  move() { this.real?.move(); }
  update(h) { this.real?.update(h); }
  frame(now) { this.real?.frame(now); }

  dispose() {
    this.stopped = true;
    this.unsubscribe?.();
    this.boxes.clear();
    this.real?.dispose();
  }
}
