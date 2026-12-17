// F2a: källans rad överst i kortet när källan inte är HA eller demo (i dag MQTT). Laddas bara då (k.hass.kallaLage finns).
// Säger alltid läget i klartext (GRANSKNING-F scenario 2, F-U2): "MQTT · bara visa · 87 enheter", "Ingen kontakt med MQTT sedan 14:02 –
// försöker igen", eller brokerns fel ("Fel användarnamn eller lösenord."). role=status så att skärmläsare får ändringarna; färg bär
// aldrig betydelsen ensam (texten säger det, ikonen är bara stöd). All text via textContent (F-S5: namn från brokern kan vara vad som helst).
// F2b-1: brytaren "Styr från den här skärmen" (role=switch, 44 px) när källan kan styra. Påslag frågar först; gäller bara skärmen.
import { styleEl } from "../oversikt.js";
import { ask } from "./stil.js";

const CSS = `
  .sgkr{display:flex;align-items:flex-start;gap:8px;padding:6px 12px;min-height:32px;box-sizing:border-box;
    background:var(--sg-bakgrund);border-bottom:1px solid var(--sg-linje);color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sgkr[hidden]{display:none}
  .sgkr .ik{flex:0 0 auto;width:10px;height:10px;margin-top:.35em;box-sizing:border-box;border-radius:50%;border:2px solid var(--sg-text-2)}
  .sgkr[data-lage="ok"] .ik{background:var(--sg-aktiv);border-color:var(--sg-aktiv)}
  .sgkr[data-lage="error"]{color:var(--sg-text);background:var(--sg-fara-yta);border-bottom-color:var(--sg-fara-kant)}
  .sgkr[data-lage="error"] .ik{border-radius:2px;transform:rotate(45deg);border-color:var(--sg-fara-kant)}
  .sgkr .txt{flex:1 1 0;min-width:0;align-self:center}
  .sgkr .sty{flex:0 0 auto;min-height:44px;min-width:44px;margin:-6px -6px -6px 0;padding:0 12px;border:1px solid var(--sg-linje);border-radius:8px;
    background:transparent;color:var(--sg-text);font:inherit;cursor:pointer}
  .sgkr .sty[aria-checked="true"]{border-color:var(--sg-aktiv);font-weight:600}
  .sgkr .sty:focus-visible{outline:2px solid var(--sg-fokus,var(--sg-aktiv));outline-offset:2px}
  .sgkr .sty[hidden]{display:none}
  @media (prefers-reduced-motion:no-preference){.sgkr[data-lage="waiting"] .ik{animation:sgkrp 1.2s ease-in-out infinite}}
  @keyframes sgkrp{50%{opacity:.35}}
`;
const time = (t) => new Date(t).toLocaleTimeString("sv-SE", { hour: "2-digit", minute: "2-digit" });
const NAME = { mqtt: "MQTT" };

export function text(l, swap) {   // byt: wannappen har knappen "Byt källa" (F3-4)
  const nameLabel = NAME[l.type] || String(l.type || "Källan").toUpperCase();
  if (l.contact) return { modeKey: "ok", text: `${nameLabel} · ${l.control ? "styr från den här skärmen" : "bara visa"} · ${l.deviceList} ${l.deviceList === 1 ? "enhet" : "enheter"}` };
  if (l.error) return { modeKey: "error", text: `${l.error} ${l.again ? "Försöker igen." : swap ? "Rätta uppgifterna med Byt källa." : "Ändra inställningen och ladda om sidan."}` };
  if (l.since) return { modeKey: "error", text: `Ingen kontakt med ${nameLabel} sedan ${time(l.since)} – försöker igen. Enheterna visas som "svarar inte".` };
  return { modeKey: "waiting", text: `Ansluter till ${nameLabel}${l.url ? " (" + l.url + ")" : ""} …` };
}

export class SourceRow {
  constructor(k) { this.k = k; this.el = null; this.latest = ""; }
  mount() {
    const s = this.k.shadowRoot, card = s && s.querySelector(".kort");
    if (!card || this.el) return;
    if (!s.querySelector("#sgkr-stil")) { const st = styleEl(CSS); st.id = "sgkr-stil"; s.append(st); }
    this.el = document.createElement("div");
    this.el.className = "sgkr"; this.el.setAttribute("role", "status");
    const ik = document.createElement("span"); ik.className = "ik"; ik.setAttribute("aria-hidden", "true");
    const t = document.createElement("span"); t.className = "txt";
    const b = document.createElement("button"); b.type = "button"; b.className = "sty"; b.hidden = true;
    b.setAttribute("role", "switch"); b.textContent = "Styr härifrån";
    b.addEventListener("click", () => this.toggle());
    // F3-4: i wannappen (fristaende.html sätter kort.bytKalla) leder ett fel som inte rättar sig självt direkt till källvalet
    const by = document.createElement("button"); by.type = "button"; by.className = "sty byt"; by.hidden = true; by.textContent = "Byt källa";
    by.addEventListener("click", () => { if (typeof this.k.swapSource === "function") this.k.swapSource(); });
    this.el.append(ik, t, b, by);
    card.prepend(this.el);
  }
  update(l) {
    if (!l) { if (this.el) this.el.hidden = true; return; }
    this.mount();
    if (!this.el) return;
    const swap = typeof this.k.swapSource === "function", x = text(l, swap), keyName = x.modeKey + x.text;
    this.el.querySelector(".byt").hidden = !(swap && l.error && !l.again);
    this.el.hidden = false;
    const b = this.el.querySelector(".sty");
    b.hidden = !(l.contact && l.canControl); b.setAttribute("aria-checked", l.control ? "true" : "false");
    b.setAttribute("aria-label", l.control ? "Styr från den här skärmen: på. Tryck för bara visa." : "Styr från den här skärmen: av (bara visa).");
    if (keyName === this.latest) return;   // samma text: rör inte DOM (skärmläsaren ska inte läsa upp den igen)
    this.latest = keyName;
    this.el.dataset.lage = x.modeKey;
    this.el.querySelector(".txt").textContent = x.text;
  }
  async toggle() {
    const K = this.k._sourceObj; if (!K || !K.assignControl) return;
    const turnedOn = !(K.modeKey && K.modeKey().control);
    if (turnedOn && !(await ask(this.k, { title: "Styra från den här skärmen?", text: "Lampor och strömbrytare går att slå på och av härifrån. Lås och portar frågar alltid först. Gäller bara den här skärmen och webbläsaren.", ja: "Styr härifrån", no: "Avbryt" }))) return;
    K.assignControl(turnedOn);
  }
}
