// F2a: källans rad överst i kortet när källan inte är HA eller demo (i dag MQTT). Laddas bara då (k.hass.kallaLage finns).
// Säger alltid läget i klartext (GRANSKNING-F scenario 2, F-U2): "MQTT · bara visa · 87 enheter", "Ingen kontakt med MQTT sedan 14:02 –
// försöker igen", eller brokerns fel ("Fel användarnamn eller lösenord."). role=status så att skärmläsare får ändringarna; färg bär
// aldrig betydelsen ensam (texten säger det, ikonen är bara stöd). All text via textContent (F-S5: namn från brokern kan vara vad som helst).
// F2b-1: brytaren "Styr från den här skärmen" (role=switch, 44 px) när källan kan styra. Påslag frågar först; gäller bara skärmen.
import { stilEl } from "../oversikt.js";
import { fraga } from "./stil.js";

const CSS = `
  .sgkr{display:flex;align-items:flex-start;gap:8px;padding:6px 12px;min-height:32px;box-sizing:border-box;
    background:var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje);color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sgkr[hidden]{display:none}
  .sgkr .ik{flex:0 0 auto;width:10px;height:10px;margin-top:.35em;box-sizing:border-box;border-radius:50%;border:2px solid var(--sg-text-2)}
  .sgkr[data-lage="ok"] .ik{background:var(--sg-aktiv);border-color:var(--sg-aktiv)}
  .sgkr[data-lage="fel"]{color:var(--sg-text);background:var(--sg-fara-yta);border-bottom-color:var(--sg-fara-kant)}
  .sgkr[data-lage="fel"] .ik{border-radius:2px;transform:rotate(45deg);border-color:var(--sg-fara-kant)}
  .sgkr .txt{flex:1 1 0;min-width:0;align-self:center}
  .sgkr .sty{flex:0 0 auto;min-height:44px;min-width:44px;margin:-6px -6px -6px 0;padding:0 12px;border:1px solid var(--sg-linje);border-radius:8px;
    background:transparent;color:var(--sg-text);font:inherit;cursor:pointer}
  .sgkr .sty[aria-checked="true"]{border-color:var(--sg-aktiv);font-weight:600}
  .sgkr .sty:focus-visible{outline:2px solid var(--sg-fokus,var(--sg-aktiv));outline-offset:2px}
  .sgkr .sty[hidden]{display:none}
  @media (prefers-reduced-motion:no-preference){.sgkr[data-lage="vantar"] .ik{animation:sgkrp 1.2s ease-in-out infinite}}
  @keyframes sgkrp{50%{opacity:.35}}
`;
const tid = (t) => new Date(t).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const NAMN = { mqtt: "MQTT" };

export function text(l, byt) {   // byt: wannappen har knappen "Byt källa" (F3-4)
  const namn = NAMN[l.typ] || String(l.typ || "Källan").toUpperCase();
  if (l.kontakt) return { lage: "ok", text: `${namn} · ${l.styra ? "styr från den här skärmen" : "bara visa"} · ${l.enheter} ${l.enheter === 1 ? "enhet" : "enheter"}` };
  if (l.fel) return { lage: "fel", text: `${l.fel} ${l.igen ? "Försöker igen." : byt ? "Rätta uppgifterna med Byt källa." : "Ändra inställningen och ladda om sidan."}` };
  if (l.sedan) return { lage: "fel", text: `Ingen kontakt med ${namn} sedan ${tid(l.sedan)} – försöker igen. Enheterna visas som "svarar inte".` };
  return { lage: "vantar", text: `Ansluter till ${namn}${l.url ? " (" + l.url + ")" : ""} …` };
}

export class Kallarad {
  constructor(k) { this.k = k; this.el = null; this.senast = ""; }
  montera() {
    const s = this.k.shadowRoot, kort = s && s.querySelector(".kort");
    if (!kort || this.el) return;
    if (!s.querySelector("#sgkr-stil")) { const st = stilEl(CSS); st.id = "sgkr-stil"; s.append(st); }
    this.el = document.createElement("div");
    this.el.className = "sgkr"; this.el.setAttribute("role", "status");
    const ik = document.createElement("span"); ik.className = "ik"; ik.setAttribute("aria-hidden", "true");
    const t = document.createElement("span"); t.className = "txt";
    const b = document.createElement("button"); b.type = "button"; b.className = "sty"; b.hidden = true;
    b.setAttribute("role", "switch"); b.textContent = "Styr härifrån";
    b.addEventListener("click", () => this.vaxla());
    // F3-4: i wannappen (fristaende.html sätter kort.bytKalla) leder ett fel som inte rättar sig självt direkt till källvalet
    const by = document.createElement("button"); by.type = "button"; by.className = "sty byt"; by.hidden = true; by.textContent = "Byt källa";
    by.addEventListener("click", () => { if (typeof this.k.bytKalla === "function") this.k.bytKalla(); });
    this.el.append(ik, t, b, by);
    kort.prepend(this.el);
  }
  uppdatera(l) {
    if (!l) { if (this.el) this.el.hidden = true; return; }
    this.montera();
    if (!this.el) return;
    const byt = typeof this.k.bytKalla === "function", x = text(l, byt), nyckel = x.lage + x.text;
    this.el.querySelector(".byt").hidden = !(byt && l.fel && !l.igen);
    this.el.hidden = false;
    const b = this.el.querySelector(".sty");
    b.hidden = !(l.kontakt && l.kanStyra); b.setAttribute("aria-checked", l.styra ? "true" : "false");
    b.setAttribute("aria-label", l.styra ? "Styr från den här skärmen: på. Tryck för bara visa." : "Styr från den här skärmen: av (bara visa).");
    if (nyckel === this.senast) return;   // samma text: rör inte DOM (skärmläsaren ska inte läsa upp den igen)
    this.senast = nyckel;
    this.el.dataset.lage = x.lage;
    this.el.querySelector(".txt").textContent = x.text;
  }
  async vaxla() {
    const K = this.k._kallaObj; if (!K || !K.sattStyra) return;
    const pa = !(K.lage && K.lage().styra);
    if (pa && !(await fraga(this.k, { titel: "Styra från den här skärmen?", text: "Lampor och strömbrytare går att slå på och av härifrån. Lås och portar frågar alltid först. Gäller bara den här skärmen och webbläsaren.", ja: "Styr härifrån", nej: "Avbryt" }))) return;
    K.sattStyra(pa);
  }
}
