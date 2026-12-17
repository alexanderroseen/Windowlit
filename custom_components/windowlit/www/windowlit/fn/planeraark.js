// U6c Planera, sedan U6d på den gemensamma basen fn/lageark.js (DESIGN-U6 §2 regel 2–6, §5; REGISTER UD-DK1, UD-DV1, UD-DV2, UD-DV6, DU-R2, DD-5, GU6-UX3, GU6-A4, GU6-A6).
// När läget Planera väljs öppnas arket (fn/panel.js) med flikar: Placera · Inred · Nät · Mät · Utseende · Sensorplan · Rita huset (· Mer).
// Verktygens befintliga element (Placera-valen, Nät-menyn, översiktsraderna och den valda sakens reglage, .panel) flyttas in i arket
// medan fliken visas och tillbaka till sin plats när fliken byts eller arket stängs – modulerna skrivs inte om, och inget dubbleras.
// - Reglagen står intill bilden (DK1): den valda lampans/växtens/nodens pilar (.panel) visas i fliken Placera eller Nät, inte i bilden.
// - Ett verktyg i taget: fliken byts → verktygen stängs via k._lage (osparat → frågan "Spara · Stäng utan att spara · Fortsätt ändra").
// - Fokusram (ägaren ja 2026-12-07): ett verktyg som verkar på bilden slår på ramen; bilden krymper ovanför arket i stället för
//   att kameran förskjuts (DU-R2: kamerans mål flyttas aldrig när arket byter höjd, bara bildens storlek – och bara i steg).
// - ✕ eller Esc (utan aktivt verktyg) stänger Planera och går tillbaka till Styr. Esc med ett aktivt verktyg avslutar verktyget.
import { ModeSheet, EXPLORE, SETTING } from "./lageark.js";
import { styleEl } from "../oversikt.js";
import { t as tr } from "./sprak.js";

// UX-PRO-2 (REGISTER UX-PRO-K2, ägaren 2026-12-13 "en navigeringsnivå åt gången"): Planera öppnar en verktygslista (ikon + namn,
// grupperad med rubriker) i stället för grupper + underflikar; ett verktyg visas ensamt med "← Alla verktyg". Esc utan aktivt verktyg = tillbaka.
// NAV N3 (DESIGN-NAV §2c): verktyg för att ändra, i den ordningen. Placera blir Flytta i N4; Fotoläge ligger i Utforska.
const TABS = [
  { id: "putAt", ik: "relocate", g: "Flytta och lägg till", nameLabel: "Flytta", parts: [".plval"], rows: ["items"], panel: true },
  { id: "furnish", ik: "plus", g: "Flytta och lägg till", nameLabel: "Lägg till", rows: ["items", "planera"] },
  { id: "mat", ik: "pil-h", g: "Mät och rita", nameLabel: "Mät", rows: ["planera"] },
  { id: "appearance", ik: "layer", g: "Mät och rita", nameLabel: "Egna ytor", rows: ["surfaces"] },
  { id: "draw", ik: "pencil", g: "Mät och rita", nameLabel: "Rita huset", rows: ["designer"] },
  { id: "network", ik: "wifi", g: "Enheter och nät", nameLabel: "Nät", parts: [".natval"], panel: true },
  { id: "sensorplan", ik: "motion", g: "Enheter och nät", nameLabel: "Sensorplan", rows: ["sensors"] },
  { id: "pattern", ik: "clock", g: "Enheter och nät", nameLabel: "Automation", rows: ["pattern"] },
  { id: "fil", ik: "load", g: "Fil", nameLabel: "Fil och export", parts: [".verktyg"] },
];
const KNOWN_ONES = new Set([...EXPLORE, ...SETTING, ...TABS.flatMap((f) => f.rows || [])]);
// Ändrar-raden (§2 regel 3): verbet + saken, i text
const CHANGES = {
  "placera-lampor": "Flyttläge: Lampor", "placera-vaxter": "Flyttläge: Växter", "placera-zigbee": "Flyttläge: Zigbee-enheter",
  "placera-symboler": "Flyttläge: Sensorer och enheter", "nat-wifi": "Visar: Wi-Fi-nät", "nat-zigbee": "Visar: Zigbee-nät",
  furnish: "Ändrar: Möbler och föremål", designer: "Ritar: Husritaren",
};
const CSS = `
  .sgpl-lugn{margin:0;color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sglan-inre>.sgfil{margin:0}.sglan-inre>.sgfil dt{font-weight:600}.sglan-inre>.sgfil dd{margin:0 0 8px;color:var(--sg-text-2)}
  .sglan-inre>.verktyg{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;background:none}
  .sglan-inre>.natval{display:flex;flex-wrap:wrap;gap:6px;margin:0}.sglan-inre>.plval{margin:0}
  .sglan-inre>.natval[hidden]{display:flex!important}.sglan-inre>.plval[hidden]{display:inline-flex!important}
  .sglan-inre>.panel{position:static!important;inset:auto!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;
    width:auto!important;max-width:none!important;max-height:none!important;transform:none!important;margin:0!important;box-shadow:none!important}
  .sglan-inre>.panel[hidden]{display:none!important}
  .sglan-inre[data-flik=putAt] .ovrad[data-fn=items]:not(.sgfm-pa){display:none}
  .sglan-inre[data-flik=putAt] .ovrad[data-fn=items]>:is(svg,.ovt,.ovk){display:none}
`;

export class ScheduleSheet extends ModeSheet {
  constructor(k) { super(k, "planera", "Planera"); this.itemList = true; }

  mount(rotation) {
    const st = styleEl(CSS); rotation.appendChild(st);
    super.mount(rotation);
  }
  can() { return super.can() && this.k.isAdmin(); }
  draw(el, tab) {
    super.draw(el, tab);
    const h = this.k._hass;   // UX-PRO-3c: listan, rubriken och Esc sköts av LageArk
    if (tab === "itemList" && this.inner) {   // PR-3 (PRODUKT-16): lugnar den som är rädd att råka tända eller låsa något härifrån – bara i listan
      const p = document.createElement("p"); p.className = "sgpl-lugn"; p.textContent = tr(h, "Bara modellen ändras – inget i huset styrs.");
      this.inner.prepend(p);
    }
  }

  rest() {   // Planera-rader som ingen flik känner till (nya moduler): fliken Mer, så att inget försvinner
    return [...this.k.shadowRoot.querySelectorAll(".oversikt .ovvi>.ovrad")].filter((r) => !KNOWN_ONES.has(r.dataset.fn) && r.dataset.fn !== "goodnight");
  }
  horHere(r) { const p = r.parentNode; return !!p && p.classList.contains("ovvi") && !EXPLORE.includes(r.dataset.fn) && !SETTING.includes(r.dataset.fn) && r.dataset.fn !== "goodnight"; }
  tabs() {
    const q = (s) => this.k.shadowRoot.querySelector(s);
    const out = TABS.filter((f) => (f.parts || []).some((s) => { const el = q(s); return el && !this.hiddenButton(s); }) || (f.rows || []).some((r) => this.rad(r)));
    if (this.rest().length) out.push({ id: "more", ik: "more", nameLabel: "Mer" });
    if (out.length > 1) out.unshift({ id: "itemList", nameLabel: "Alla verktyg" });   // UX-PRO-2: listan först
    return out;
  }
  hiddenButton(sel) {   // Placera/Nät finns bara när deras knapp skulle ha synts (admin, något att placera)
    if (sel === ".verktyg") { const v = this.k.shadowRoot.querySelector(sel); return !v || ![...v.children].some((c) => !c.hidden); }   // Fil och export: bara om exporten är på
    const k = sel === ".plval" ? ".plk" : sel === ".natval" ? ".natk" : null, el = k && this.k.shadowRoot.querySelector(k);
    return !!k && (!el || el.hidden);
  }

  fill(inner, tab) {
    const k = this.k, rotation = k.shadowRoot, f = TABS.find((x) => x.id === tab) || { id: "more" };
    if (tab === "fil") {   // NAV N3: ur ⚙ – samma förklaring som där stod
      const dl = document.createElement("dl"); dl.className = "sgfil";
      dl.innerHTML = `<dt>3D-modellen (.glb)</dt><dd>Huset som det ser ut nu, för till exempel Blender eller Windows 3D-visare.</dd><dt>Tvillingfilen (.json)</dt><dd>Namn, möbler och placeringar. Bra som säkerhetskopia, och går att läsa in igen.</dd>`;
      inner.appendChild(dl);
    }
    for (const s of f.parts || []) { const d = rotation.querySelector(s); if (d && !this.hiddenButton(s)) this.borrow(d, inner, true); }
    const rows = f.id === "more" ? this.rest() : (f.rows || []).map((r) => this.rad(r)).filter(Boolean);
    for (const r of rows) this.borrowRow(r, inner);
    if (f.panel && k._panel) this.borrow(k._panel, inner);
    if (tab === "network" && k._networkLayer) k._networkLayer.sync();
  }

  // Ändrar-raden och fokusramen följer det verktyg som är på
  update(d) {
    if (!this.middle()) return;
    const P = this.k._sheet, v = (d.tools || [])[0];
    const mob = (d.tools || []).includes("furnish") && this.tab === "putAt", alla = !!this.k._moveAll;   // N4c; NAV-N4d: i Allt kan möbler vara på bredvid de andra   // N4c: Möbler valt i Flytta
    const move = !!v && (v.startsWith("placera-") || mob) && this.k._move;   // N4 (DESIGN-NAV §2d): "… – tryck på det du vill flytta · Klar"
    const r = this.k.shadowRoot.querySelector(".ovrad[data-fn=items]"); if (r) r.classList.toggle("sgfm-pa", mob);
    P.updateChanges(alla && move ? "Flyttläge: Allt" : mob ? "Flyttläge: Möbler" : v ? CHANGES[v] || "" : "", move ? { tips: "tryck på det du vill flytta", done: () => this.k._move.done() } : {});
    const frame = !!v && v !== "designer";
    if (frame !== this.k._card.classList.contains("sgfokus")) P.focusRing(frame);
  }

}
