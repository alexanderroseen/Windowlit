

import { ModeSheet, EXPLORE, SETTING } from "./mode-sheet.js";
import { styleEl } from "../overview.js";
import { t as tr } from "./lang.js";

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
    const h = this.k._hass;
    if (tab === "itemList" && this.inner) {
      const p = document.createElement("p"); p.className = "sgpl-lugn"; p.textContent = tr(h, "Bara modellen ändras – inget i huset styrs.");
      this.inner.prepend(p);
    }
  }

  rest() {
    return [...this.k.shadowRoot.querySelectorAll(".oversikt .ovvi>.ovrad")].filter((r) => !KNOWN_ONES.has(r.dataset.fn) && r.dataset.fn !== "goodnight");
  }
  horHere(r) { const p = r.parentNode; return !!p && p.classList.contains("ovvi") && !EXPLORE.includes(r.dataset.fn) && !SETTING.includes(r.dataset.fn) && r.dataset.fn !== "goodnight"; }
  tabs() {
    const q = (s) => this.k.shadowRoot.querySelector(s);
    const out = TABS.filter((f) => (f.parts || []).some((s) => { const el = q(s); return el && !this.hiddenButton(s); }) || (f.rows || []).some((r) => this.rad(r)));
    if (this.rest().length) out.push({ id: "more", ik: "more", nameLabel: "Mer" });
    if (out.length > 1) out.unshift({ id: "itemList", nameLabel: "Alla verktyg" });
    return out;
  }
  hiddenButton(sel) {
    if (sel === ".verktyg") { const v = this.k.shadowRoot.querySelector(sel); return !v || ![...v.children].some((c) => !c.hidden); }
    const k = sel === ".plval" ? ".plk" : sel === ".natval" ? ".natk" : null, el = k && this.k.shadowRoot.querySelector(k);
    return !!k && (!el || el.hidden);
  }

  fill(inner, tab) {
    const k = this.k, rotation = k.shadowRoot, f = TABS.find((x) => x.id === tab) || { id: "more" };
    if (tab === "fil") {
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

  update(d) {
    if (!this.middle()) return;
    const P = this.k._sheet, v = (d.tools || [])[0];
    const mob = (d.tools || []).includes("furnish") && this.tab === "putAt", alla = !!this.k._moveAll;
    const move = !!v && (v.startsWith("placera-") || mob) && this.k._move;
    const r = this.k.shadowRoot.querySelector(".ovrad[data-fn=items]"); if (r) r.classList.toggle("sgfm-pa", mob);
    P.updateChanges(alla && move ? "Flyttläge: Allt" : mob ? "Flyttläge: Möbler" : v ? CHANGES[v] || "" : "", move ? { tips: "tryck på det du vill flytta", done: () => this.k._move.done() } : {});
    const frame = !!v && v !== "designer";
    if (frame !== this.k._card.classList.contains("sgfokus")) P.focusRing(frame);
  }

}
