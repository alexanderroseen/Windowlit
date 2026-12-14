// U6a Grund: lägesmaskinen (DESIGN-U6 §4b, GRANSKNING-U6A GU6-UX2/UX3, GU6-A1–A4).
// Ett verktyg i taget (DK2): när ett verktyg öppnas stängs de andra. Maskinen håller ingen egen kopia av vad som är öppet –
// den frågar verktygen (aktiv()), så den kan inte glida isär när ett verktyg stängs med sitt eget ✕ (GU6-A1).
// Verktyg: {id, namn, aktiv(), stang({slang}), osparat?(), spara?()}. Lager som får stå kvar: {id, namn, stang()} (chip i U6b).
// Huvudläget (Styr · Koll · Utforska · Planera) finns här från U6a; lägesraden ritas i U6b. Händelse: "sg-lage" på kortet.
import { fraga } from "./stil.js";

export const LAGEN = ["styr", "koll", "utforska", "planera"];
const FLYTT = new Set(["placera-lampor", "placera-vaxter", "placera-zigbee", "placera-symboler", "inred"]);

export class Lage {
  constructor(kort) {
    this.k = kort; this.lage = "styr"; this.flik = null;
    this.verktyg = new Map(); this.lager = new Map(); this.pagar = null; this.inne = false;
  }

  registrera(v) { this.verktyg.set(v.id, v); return () => this.verktyg.delete(v.id); }
  aktiva() { return [...this.verktyg.values()].filter((v) => { try { return !!v.aktiv(); } catch (e) { return false; } }); }
  get tillstand() { const a = this.aktiva(); return { lage: this.lage, flik: this.flik, verktyg: a.map((v) => v.id), lager: [...this.lager.keys()] }; }

  // Ett verktyg öppnas (anropas först i verktygets öppna-funktion). Stänger de andra. Har ett av dem osparade ändringar frågar
  // den; väljer man "Fortsätt ändra" stängs det nya igen och löftet blir false. Pågående fråga: samma löfte (GU6-A2).
  oppnar(id) {
    if (this.inne) return Promise.resolve(true);   // ett verktyg som stängs kan självt öppna/stänga andra: ingen rekursion
    if (this.pagar) { const ny = this.verktyg.get(id); return this.pagar.then((ok) => { if (ok === false) { if (ny) this.stangEtt(ny); return false; } return this.oppnar(id); }); }
    const ihop = (a) => !!this.k._flyttAlla && FLYTT.has(a) && FLYTT.has(id);   // NAV-N4d: i Flyttläget "Allt" står sorterna på samtidigt
    const andra = this.aktiva().filter((v) => v.id !== id && !ihop(v.id));
    const svara = andra.filter((v) => this.osparat(v));
    this.inne = true;
    try { for (const v of andra) if (!svara.includes(v)) this.stangEtt(v); } finally { this.inne = false; }
    if (!svara.length) { queueMicrotask(() => this.meddela()); return Promise.resolve(true); }   // efter att verktyget satt sin flagga
    return this.korEtt(async () => {
      for (const v of svara) if (!(await this.lamna(v))) { const ny = this.verktyg.get(id); if (ny) this.stangEtt(ny); return false; }
      return true;
    });
  }

  // Byt huvudläge: alla verktyg stängs (osparat → fråga). false = användaren stannade kvar.
  byt(lage, flik = null) {
    if (!LAGEN.includes(lage)) return Promise.reject(new Error("okänt läge: " + lage));
    if (this.pagar) return this.pagar.then((ok) => (ok === false ? false : this.byt(lage, flik)));
    return this.korEtt(async () => {
      const alla = this.aktiva(), svara = alla.filter((v) => this.osparat(v));
      for (const v of svara) if (!(await this.lamna(v))) return false;   // fråga först: "Fortsätt ändra" lämnar allt som det var
      for (const v of alla) if (!svara.includes(v)) this.stangEtt(v);
      if (this.k._panelStangVidByte && (lage !== this.lage || flik !== this.flik)) this.k._panelStangVidByte();   // 2026-12-08: panelen följer inte med till nästa flik
      this.lage = lage; this.flik = flik;
      return true;
    });
  }

  stangAlla() { return this.byt(this.lage, this.flik); }

  // Lager som får stå kvar vid lägesbyte (DESIGN-U6 §2 regel 5). Chipen med ✕ ritas i U6b.
  lagerLagg(l) { this.lager.set(l.id, l); this.meddela(); }
  lagerTa(id, stang = true) {
    const l = this.lager.get(id); if (!l) return;
    this.lager.delete(id);
    if (stang && l.stang) { try { l.stang(); } catch (e) { console.error("sg-hus-3d: lager", id, e); } }
    this.meddela();
  }

  // kortet tas bort ur sidan (vybyte i HA): öppna frågor besvaras med Esc-svaret, inget byte hänger kvar
  koppla() { this.pagar = null; this.inne = false; }

  // ---------- inre ----------
  korEtt(fn) {
    const p = (async () => { try { return await fn(); } finally { if (this.pagar === p) this.pagar = null; this.meddela(); } })();
    this.pagar = p;
    return p;
  }
  osparat(v) { try { return !!(v.osparat && v.osparat()); } catch (e) { return false; } }
  stangEtt(v, o = {}) {   // GU6-A3: ett verktyg som kastar får inte låsa maskinen
    const forut = this.inne; this.inne = true;
    try { v.stang(o); } catch (e) { console.error("sg-hus-3d: läget", v.id, "gick inte att stänga", e); } finally { this.inne = forut; }
  }
  async lamna(v) {   // GU6-UX3: Spara · Stäng utan att spara · Fortsätt ändra (standard och Esc = fortsätt)
    const svar = await fraga(this.k, {
      titel: `${v.namn}: ändringar är inte sparade`,
      text: "Vill du spara innan du går vidare?",
      val: [v.spara && { id: "spara", text: "Spara", ja: true }, { id: "slang", text: "Stäng utan att spara", farlig: true }, { id: "fortsatt", text: "Fortsätt ändra" }].filter(Boolean),
      standard: "fortsatt",
    });
    if (svar === "spara") {
      try { await v.spara(); } catch (e) { console.error("sg-hus-3d: spara", v.id, e); return false; }
      if (this.osparat(v)) return false;
    }
    if (svar === "spara" || svar === "slang") { this.stangEtt(v, { slang: true }); return true; }
    return false;
  }
  meddela() {
    if (!this.k || !this.k.dispatchEvent) return;
    this.k.dispatchEvent(new CustomEvent("sg-lage", { detail: this.tillstand }));
  }
}

// Kortets befintliga verktyg (U6a-adaptern): lägena finns kvar i kortet och modulerna, här kopplas de bara in.
// Källan till sanningen är kortets och modulernas egna flaggor. Tas bort ur listan när verktyget flyttas till arket (U6c).
export function registreraKortet(L, k) {
  const fn = (id) => k._fn && k._fn.aktiva && k._fn.aktiva.get(id);
  const lista = [
    { id: "placera-lampor", namn: "Flytta lampor", aktiv: () => k._lampFlytt, stang: () => k._lampFlyttLage(false) },
    { id: "placera-vaxter", namn: "Flytta växter", aktiv: () => k._vaxtFlytt, stang: () => k._vaxtFlyttLage(false) },
    { id: "placera-zigbee", namn: "Flytta Zigbee", aktiv: () => k._zbFlytt, stang: () => k._zbFlyttLage(false) },
    { id: "placera-symboler", namn: "Flytta sensorer och enheter", aktiv: () => k._entFlytt, stang: () => k._entFlyttLage(false) },
    { id: "nat-wifi", namn: "Wi-Fi", aktiv: () => k._natLager && k._natLager.pa, stang: () => k._natLager.vaxla(false) },
    { id: "nat-zigbee", namn: "Zigbee-nät", aktiv: () => k._zbNat && k._zbNat.pa, stang: () => k._zbNat.vaxla(false) },
    { id: "inred", namn: "Inred", aktiv: () => { const m = fn("foremal"); return m && m.pa; }, stang: () => fn("foremal").satt(false, true) },
    { id: "ritare", namn: "Husritaren", aktiv: () => { const m = fn("ritare"); return !!(m && m.dlg && m.dlg.open); },
      osparat: () => fn("ritare").andrad(), stang: (o) => { const m = fn("ritare"); if (o && o.slang) m.dlg.close(); else m.stang(); } },
  ];
  for (const v of lista) L.registrera(v);
}
