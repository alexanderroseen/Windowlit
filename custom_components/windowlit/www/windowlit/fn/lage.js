// U6a Grund: lägesmaskinen (DESIGN-U6 §4b, GRANSKNING-U6A GU6-UX2/UX3, GU6-A1–A4).
// Ett verktyg i taget (DK2): när ett verktyg öppnas stängs de andra. Maskinen håller ingen egen kopia av vad som är öppet –
// den frågar verktygen (aktiv()), så den kan inte glida isär när ett verktyg stängs med sitt eget ✕ (GU6-A1).
// Verktyg: {id, namn, aktiv(), stang({slang}), osparat?(), spara?()}. Lager som får stå kvar: {id, namn, stang()} (chip i U6b).
// Huvudläget (Styr · Koll · Utforska · Planera) finns här från U6a; lägesraden ritas i U6b. Händelse: "sg-lage" på kortet.
import { ask } from "./stil.js";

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

  // Ett verktyg öppnas (anropas först i verktygets öppna-funktion). Stänger de andra. Har ett av dem osparade ändringar frågar
  // den; väljer man "Fortsätt ändra" stängs det nya igen och löftet blir false. Pågående fråga: samma löfte (GU6-A2).
  opens(id) {
    if (this.indoor) return Promise.resolve(true);   // ett verktyg som stängs kan självt öppna/stänga andra: ingen rekursion
    if (this.ongoing) { const fresh = this.tools.get(id); return this.ongoing.then((ok) => { if (ok === false) { if (fresh) this.closeOne(fresh); return false; } return this.opens(id); }); }
    const together = (a) => !!this.k._moveAll && MOVE.has(a) && MOVE.has(id);   // NAV-N4d: i Flyttläget "Allt" står sorterna på samtidigt
    const others = this.activeOnes().filter((v) => v.id !== id && !together(v.id));
    const respond = others.filter((v) => this.unsaved(v));
    this.indoor = true;
    try { for (const v of others) if (!respond.includes(v)) this.closeOne(v); } finally { this.indoor = false; }
    if (!respond.length) { queueMicrotask(() => this.notify()); return Promise.resolve(true); }   // efter att verktyget satt sin flagga
    return this.runOne(async () => {
      for (const v of respond) if (!(await this.leave(v))) { const fresh = this.tools.get(id); if (fresh) this.closeOne(fresh); return false; }
      return true;
    });
  }

  // Byt huvudläge: alla verktyg stängs (osparat → fråga). false = användaren stannade kvar.
  swap(modeKey, tab = null) {
    if (!MODES.includes(modeKey)) return Promise.reject(new Error("okänt läge: " + modeKey));
    if (this.ongoing) return this.ongoing.then((ok) => (ok === false ? false : this.swap(modeKey, tab)));
    return this.runOne(async () => {
      const alla = this.activeOnes(), respond = alla.filter((v) => this.unsaved(v));
      for (const v of respond) if (!(await this.leave(v))) return false;   // fråga först: "Fortsätt ändra" lämnar allt som det var
      for (const v of alla) if (!respond.includes(v)) this.closeOne(v);
      if (this.k._panelCloseAtSwap && (modeKey !== this.modeKey || tab !== this.tab)) this.k._panelCloseAtSwap();   // 2026-12-08: panelen följer inte med till nästa flik
      this.modeKey = modeKey; this.tab = tab;
      return true;
    });
  }

  closeAll() { return this.swap(this.modeKey, this.tab); }

  // Lager som får stå kvar vid lägesbyte (DESIGN-U6 §2 regel 5). Chipen med ✕ ritas i U6b.
  layerAdd(l) { this.layer.set(l.id, l); this.notify(); }
  layerTake(id, close = true) {
    const l = this.layer.get(id); if (!l) return;
    this.layer.delete(id);
    if (close && l.close) { try { l.close(); } catch (e) { console.error("sg-hus-3d: lager", id, e); } }
    this.notify();
  }

  // kortet tas bort ur sidan (vybyte i HA): öppna frågor besvaras med Esc-svaret, inget byte hänger kvar
  connect() { this.ongoing = null; this.indoor = false; }

  // ---------- inre ----------
  runOne(fn) {
    const p = (async () => { try { return await fn(); } finally { if (this.ongoing === p) this.ongoing = null; this.notify(); } })();
    this.ongoing = p;
    return p;
  }
  unsaved(v) { try { return !!(v.unsaved && v.unsaved()); } catch (e) { return false; } }
  closeOne(v, o = {}) {   // GU6-A3: ett verktyg som kastar får inte låsa maskinen
    const earlier = this.indoor; this.indoor = true;
    try { v.close(o); } catch (e) { console.error("sg-hus-3d: läget", v.id, "gick inte att stänga", e); } finally { this.indoor = earlier; }
  }
  async leave(v) {   // GU6-UX3: Spara · Stäng utan att spara · Fortsätt ändra (standard och Esc = fortsätt)
    const reply = await ask(this.k, {
      title: `${v.nameLabel}: ändringar är inte sparade`,
      text: "Vill du spara innan du går vidare?",
      choice: [v.save && { id: "save", text: "Spara", ja: true }, { id: "hose", text: "Stäng utan att spara", dangerous: true }, { id: "fortsatt", text: "Fortsätt ändra" }].filter(Boolean),
      standard: "fortsatt",
    });
    if (reply === "save") {
      try { await v.save(); } catch (e) { console.error("sg-hus-3d: spara", v.id, e); return false; }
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

// Kortets befintliga verktyg (U6a-adaptern): lägena finns kvar i kortet och modulerna, här kopplas de bara in.
// Källan till sanningen är kortets och modulernas egna flaggor. Tas bort ur listan när verktyget flyttas till arket (U6c).
export function registerTheCard(L, k) {
  const fn = (id) => k._fn && k._fn.activeOnes && k._fn.activeOnes.get(id);
  const itemList = [
    { id: "placera-lampor", nameLabel: "Flytta lampor", active: () => k._lampMove, close: () => k._lampMoveMode(false) },
    { id: "placera-vaxter", nameLabel: "Flytta växter", active: () => k._plantMove, close: () => k._plantMoveMode(false) },
    { id: "placera-zigbee", nameLabel: "Flytta Zigbee", active: () => k._zbMove, close: () => k._zbMoveMode(false) },
    { id: "placera-symboler", nameLabel: "Flytta sensorer och enheter", active: () => k._entMove, close: () => k._entMoveMode(false) },
    { id: "nat-wifi", nameLabel: "Wi-Fi", active: () => k._networkLayer && k._networkLayer.turnedOn, close: () => k._networkLayer.toggle(false) },
    { id: "nat-zigbee", nameLabel: "Zigbee-nät", active: () => k._zbNetwork && k._zbNetwork.turnedOn, close: () => k._zbNetwork.toggle(false) },
    { id: "furnish", nameLabel: "Inred", active: () => { const m = fn("items"); return m && m.turnedOn; }, close: () => fn("items").assign(false, true) },
    { id: "designer", nameLabel: "Husritaren", active: () => { const m = fn("designer"); return !!(m && m.dlg && m.dlg.open); },
      unsaved: () => fn("designer").changed(), close: (o) => { const m = fn("designer"); if (o && o.hose) m.dlg.close(); else m.close(); } },
  ];
  for (const v of itemList) L.register(v);
}
