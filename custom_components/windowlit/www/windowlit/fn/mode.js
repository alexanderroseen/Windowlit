

import { say } from "./lang.js";
import { ask } from "./style.js";

export const MODES = ["styr", "koll", "utforska", "planera"];
const MOVE = new Set(["placera-lampor", "placera-vaxter", "placera-zigbee", "placera-symboler", "furnish"]);

export class Mode {
  constructor(card) {
    this.k = card; this.modeKey = "styr"; this.tab = null;
    this.tools = new Map(); this.layer = new Map(); this.ongoing = null; this.indoor = false;
  }

  register(v) { this.tools.set(v.id, v); return () => this.tools.delete(v.id); }
  activeOnes() { return [...this.tools.values()].filter((v) => { try { return !!v.active(); } catch (e) { return false; } }); }
  get condition() { const a = this.activeOnes(); return { modeKey: this.modeKey, tab: this.tab, tools: a.map((v) => v.id), layer: [...this.layer.keys()] }; }

  opens(id) {
    if (this.indoor) return Promise.resolve(true);
    if (this.ongoing) { const fresh = this.tools.get(id); return this.ongoing.then((ok) => { if (ok === false) { if (fresh) this.closeOne(fresh); return false; } return this.opens(id); }); }
    const together = (a) => !!this.k._moveAll && MOVE.has(a) && MOVE.has(id);
    const others = this.activeOnes().filter((v) => v.id !== id && !together(v.id));
    const respond = others.filter((v) => this.unsaved(v));
    this.indoor = true;
    try { for (const v of others) if (!respond.includes(v)) this.closeOne(v); } finally { this.indoor = false; }
    if (!respond.length) { queueMicrotask(() => this.notify()); return Promise.resolve(true); }
    return this.runOne(async () => {
      for (const v of respond) if (!(await this.leave(v))) { const fresh = this.tools.get(id); if (fresh) this.closeOne(fresh); return false; }
      return true;
    });
  }

  swap(modeKey, tab = null) {
    if (!MODES.includes(modeKey)) return Promise.reject(new Error("unknown position: " + modeKey));
    if (this.ongoing) return this.ongoing.then((ok) => (ok === false ? false : this.swap(modeKey, tab)));
    return this.runOne(async () => {
      const alla = this.activeOnes(), respond = alla.filter((v) => this.unsaved(v));
      for (const v of respond) if (!(await this.leave(v))) return false;
      for (const v of alla) if (!respond.includes(v)) this.closeOne(v);
      if (this.k._panelCloseAtSwap && (modeKey !== this.modeKey || tab !== this.tab)) this.k._panelCloseAtSwap();
      this.modeKey = modeKey; this.tab = tab;
      return true;
    });
  }

  closeAll() { return this.swap(this.modeKey, this.tab); }

  layerTake(id, close = true) {
    const l = this.layer.get(id); if (!l) return;
    this.layer.delete(id);
    if (close && l.close) { try { l.close(); } catch (e) { console.error("sg-hus-3d: lager", id, e); } }
    this.notify();
  }

  connect() { this.ongoing = null; this.indoor = false; }

  runOne(fn) {
    const p = (async () => { try { return await fn(); } finally { if (this.ongoing === p) this.ongoing = null; this.notify(); } })();
    this.ongoing = p;
    return p;
  }
  unsaved(v) { try { return !!(v.unsaved && v.unsaved()); } catch (e) { return false; } }
  closeOne(v, o = {}) {
    const earlier = this.indoor; this.indoor = true;
    try { v.close(o); } catch (e) { console.error("sg-hus-3d: the position", v.id, "could not be closed", e); } finally { this.indoor = earlier; }
  }
  async leave(v) {
    const reply = await ask(this.k, {
      title: say("{a}: changes are not saved", { a: say(v.nameLabel) }),
      text: "Do you want to save before continuing?",
      choice: [v.save && { id: "save", text: "Save", ja: true }, { id: "hose", text: "Close without saving", dangerous: true }, { id: "fortsatt", text: "Keep editing" }].filter(Boolean),
      standard: "fortsatt",
    });
    if (reply === "save") {
      try { await v.save(); } catch (e) { console.error("sg-hus-3d: save", v.id, e); return false; }
      if (this.unsaved(v)) return false;
    }
    if (reply === "save" || reply === "hose") { this.closeOne(v, { hose: true }); return true; }
    return false;
  }
  notify() {
    if (!this.k || !this.k.dispatchEvent) return;
    this.k.dispatchEvent(new CustomEvent("sg-lage", { detail: this.condition }));
  }
}

export function registerTheCard(L, k) {
  const fn = (id) => k._fn && k._fn.activeOnes && k._fn.activeOnes.get(id);
  const itemList = [
    { id: "placera-lampor", nameLabel: "Move lights", active: () => k._lampMove, close: () => k._lampMoveMode(false) },
    { id: "placera-vaxter", nameLabel: "Move plants", active: () => k._plantMove, close: () => k._plantMoveMode(false) },
    { id: "placera-zigbee", nameLabel: "Move Zigbee", active: () => k._zbMove, close: () => k._zbMoveMode(false) },
    { id: "placera-symboler", nameLabel: "Move sensors and devices", active: () => k._entMove, close: () => k._entMoveMode(false) },
    ...[["wifi", "Wi-Fi"], ["zwave", "Z-Wave"], ["matter", "Matter and Thread"]].map(([net, nameLabel]) => ({ id: "nat-" + net, nameLabel, active: () => k._networkLayer && k._networkLayer.turnedOn && k._networkLayer.net === net, close: () => k._networkLayer.toggle(false) })),
    { id: "nat-zigbee", nameLabel: "Zigbee network", active: () => k._zbNetwork && k._zbNetwork.turnedOn, close: () => k._zbNetwork.toggle(false) },
    { id: "furnish", nameLabel: "Furnish", active: () => { const m = fn("items"); return m && m.turnedOn; }, close: () => fn("items").assign(false, true) },
    { id: "designer", nameLabel: "House drawer", active: () => { const m = fn("designer"); return !!(m && m.dlg && m.dlg.open); },
      unsaved: () => fn("designer").changed(), close: (o) => { const m = fn("designer"); if (o && o.hose) m.dlg.close(); else m.close(); } },
  ];
  for (const v of itemList) L.register(v);
}
