// U6c Planera, sedan U6d på den gemensamma basen fn/lageark.js (DESIGN-U6 §2 regel 2–6, §5; REGISTER UD-DK1, UD-DV1, UD-DV2, UD-DV6, DU-R2, DD-5, GU6-UX3, GU6-A4, GU6-A6).
// När läget Planera väljs öppnas arket (fn/panel.js) med flikar: Placera · Inred · Nät · Mät · Utseende · Sensorplan · Rita huset (· Mer).
// Verktygens befintliga element (Placera-valen, Nät-menyn, översiktsraderna och den valda sakens reglage, .panel) flyttas in i arket
// medan fliken visas och tillbaka till sin plats när fliken byts eller arket stängs – modulerna skrivs inte om, och inget dubbleras.
// - Reglagen står intill bilden (DK1): den valda lampans/växtens/nodens pilar (.panel) visas i fliken Placera eller Nät, inte i bilden.
// - Ett verktyg i taget: fliken byts → verktygen stängs via k._lage (osparat → frågan "Spara · Stäng utan att spara · Fortsätt ändra").
// - Fokusram (ägaren ja 2026-12-07): ett verktyg som verkar på bilden slår på ramen; bilden krymper ovanför arket i stället för
//   att kameran förskjuts (DU-R2: kamerans mål flyttas aldrig när arket byter höjd, bara bildens storlek – och bara i steg).
// - ✕ eller Esc (utan aktivt verktyg) stänger Planera och går tillbaka till Styr. Esc med ett aktivt verktyg avslutar verktyget.
import { LageArk, UTFORSKA, INSTALLNING } from "./lageark.js";
import { stilEl } from "../oversikt.js";
import { t as tr } from "./sprak.js";

// UX-PRO-2 (REGISTER UX-PRO-K2, ägaren 2026-12-13 "en navigeringsnivå åt gången"): Planera öppnar en verktygslista (ikon + namn,
// grupperad med rubriker) i stället för grupper + underflikar; ett verktyg visas ensamt med "← Alla verktyg". Esc utan aktivt verktyg = tillbaka.
// NAV N3 (DESIGN-NAV §2c): verktyg för att ändra, i den ordningen. Placera blir Flytta i N4; Fotoläge ligger i Utforska.
const FLIKAR = [
  { id: "placera", ik: "flytta", g: "Flytta och lägg till", namn: "Flytta", delar: [".plval"], rader: ["foremal"], panel: true },
  { id: "inred", ik: "plus", g: "Flytta och lägg till", namn: "Lägg till", rader: ["foremal", "planera"] },
  { id: "mat", ik: "pil-h", g: "Mät och rita", namn: "Mät", rader: ["planera"] },
  { id: "utseende", ik: "lager", g: "Mät och rita", namn: "Egna ytor", rader: ["ytor"] },
  { id: "rita", ik: "penna", g: "Mät och rita", namn: "Rita huset", rader: ["ritare"] },
  { id: "nat", ik: "wifi", g: "Enheter och nät", namn: "Nät", delar: [".natval"], panel: true },
  { id: "sensorplan", ik: "rorelse", g: "Enheter och nät", namn: "Sensorplan", rader: ["sensorer"] },
  { id: "monster", ik: "klocka", g: "Enheter och nät", namn: "Automation", rader: ["monster"] },
  { id: "fil", ik: "ladda", g: "Fil", namn: "Fil och export", delar: [".verktyg"] },
];
const KANDA = new Set([...UTFORSKA, ...INSTALLNING, ...FLIKAR.flatMap((f) => f.rader || [])]);
// Ändrar-raden (§2 regel 3): verbet + saken, i text
const ANDRAR = {
  "placera-lampor": "Flyttläge: Lampor", "placera-vaxter": "Flyttläge: Växter", "placera-zigbee": "Flyttläge: Zigbee-enheter",
  "placera-symboler": "Flyttläge: Sensorer och enheter", "nat-wifi": "Visar: Wi-Fi-nät", "nat-zigbee": "Visar: Zigbee-nät",
  inred: "Ändrar: Möbler och föremål", ritare: "Ritar: Husritaren",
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
  .sglan-inre[data-flik=placera] .ovrad[data-fn=foremal]:not(.sgfm-pa){display:none}
  .sglan-inre[data-flik=placera] .ovrad[data-fn=foremal]>:is(svg,.ovt,.ovk){display:none}
`;

export class PlaneraArk extends LageArk {
  constructor(k) { super(k, "planera", "Planera"); this.lista = true; }

  montera(rot) {
    const st = stilEl(CSS); rot.appendChild(st);
    super.montera(rot);
  }
  kan() { return super.kan() && this.k.arAdmin(); }
  rita(el, flik) {
    super.rita(el, flik);
    const h = this.k._hass;   // UX-PRO-3c: listan, rubriken och Esc sköts av LageArk
    if (flik === "lista" && this.inre) {   // PR-3 (PRODUKT-16): lugnar den som är rädd att råka tända eller låsa något härifrån – bara i listan
      const p = document.createElement("p"); p.className = "sgpl-lugn"; p.textContent = tr(h, "Bara modellen ändras – inget i huset styrs.");
      this.inre.prepend(p);
    }
  }

  ovriga() {   // Planera-rader som ingen flik känner till (nya moduler): fliken Mer, så att inget försvinner
    return [...this.k.shadowRoot.querySelectorAll(".oversikt .ovvi>.ovrad")].filter((r) => !KANDA.has(r.dataset.fn) && r.dataset.fn !== "godnatt");
  }
  horHit(r) { const p = r.parentNode; return !!p && p.classList.contains("ovvi") && !UTFORSKA.includes(r.dataset.fn) && !INSTALLNING.includes(r.dataset.fn) && r.dataset.fn !== "godnatt"; }
  flikar() {
    const q = (s) => this.k.shadowRoot.querySelector(s);
    const ut = FLIKAR.filter((f) => (f.delar || []).some((s) => { const el = q(s); return el && !this.doldKnapp(s); }) || (f.rader || []).some((r) => this.rad(r)));
    if (this.ovriga().length) ut.push({ id: "mer", ik: "mer", namn: "Mer" });
    if (ut.length > 1) ut.unshift({ id: "lista", namn: "Alla verktyg" });   // UX-PRO-2: listan först
    return ut;
  }
  doldKnapp(sel) {   // Placera/Nät finns bara när deras knapp skulle ha synts (admin, något att placera)
    if (sel === ".verktyg") { const v = this.k.shadowRoot.querySelector(sel); return !v || ![...v.children].some((c) => !c.hidden); }   // Fil och export: bara om exporten är på
    const k = sel === ".plval" ? ".plk" : sel === ".natval" ? ".natk" : null, el = k && this.k.shadowRoot.querySelector(k);
    return !!k && (!el || el.hidden);
  }

  fyll(inre, flik) {
    const k = this.k, rot = k.shadowRoot, f = FLIKAR.find((x) => x.id === flik) || { id: "mer" };
    if (flik === "fil") {   // NAV N3: ur ⚙ – samma förklaring som där stod
      const dl = document.createElement("dl"); dl.className = "sgfil";
      dl.innerHTML = `<dt>3D-modellen (.glb)</dt><dd>Huset som det ser ut nu, för till exempel Blender eller Windows 3D-visare.</dd><dt>Tvillingfilen (.json)</dt><dd>Namn, möbler och placeringar. Bra som säkerhetskopia, och går att läsa in igen.</dd>`;
      inre.appendChild(dl);
    }
    for (const s of f.delar || []) { const d = rot.querySelector(s); if (d && !this.doldKnapp(s)) this.lana(d, inre, true); }
    const rader = f.id === "mer" ? this.ovriga() : (f.rader || []).map((r) => this.rad(r)).filter(Boolean);
    for (const r of rader) this.lanaRad(r, inre);
    if (f.panel && k._panel) this.lana(k._panel, inre);
    if (flik === "nat" && k._natLager) k._natLager.synka();
  }

  // Ändrar-raden och fokusramen följer det verktyg som är på
  uppdatera(d) {
    if (!this.mitt()) return;
    const P = this.k._ark, v = (d.verktyg || [])[0];
    const mob = (d.verktyg || []).includes("inred") && this.flik === "placera", alla = !!this.k._flyttAlla;   // N4c; NAV-N4d: i Allt kan möbler vara på bredvid de andra   // N4c: Möbler valt i Flytta
    const flytt = !!v && (v.startsWith("placera-") || mob) && this.k._flytt;   // N4 (DESIGN-NAV §2d): "… – tryck på det du vill flytta · Klar"
    const r = this.k.shadowRoot.querySelector(".ovrad[data-fn=foremal]"); if (r) r.classList.toggle("sgfm-pa", mob);
    P.uppdateraAndrar(alla && flytt ? "Flyttläge: Allt" : mob ? "Flyttläge: Möbler" : v ? ANDRAR[v] || "" : "", flytt ? { tips: "tryck på det du vill flytta", klar: () => this.k._flytt.klar() } : {});
    const ram = !!v && v !== "ritare";
    if (ram !== this.k._kort.classList.contains("sgfokus")) P.fokusram(ram);
  }

}
