

import { ModeSheet, EXPLORE, SETTING } from "./mode-sheet.js";
import { styleEl } from "../overview.js";
import { say, t as tr } from "./lang.js";

const TABS = [
  { id: "putAt", ik: "relocate", g: "Move and add", nameLabel: "Move", m: ["Furniture", "Lights", "Plants", "Sensors and devices"], parts: [".plval"], rows: ["items"], panel: true },
  { id: "furnish", ik: "plus", g: "Move and add", nameLabel: "Add", m: "Furniture and things: add, replace and hide.", start: "[data-fm=fresh]", rows: ["items"] },
  { id: "strings", ik: "lightString", g: "Move and add", nameLabel: "Plant string lights", m: "Choose a plant and the light that hangs in it.", strings: true },
  { id: "mat", ik: "ruler", g: "Measure and draw", nameLabel: "Measure", m: "Measure distance and height between two points.", start: "[data-act=mat]", rows: ["planera"] },
  { id: "rethink", ik: "relocate", g: "Measure and draw", nameLabel: "Rethink", m: "Try a new layout in a draft. The house is not changed.", start: "[data-act=draft]", rows: ["planera"] },
  { id: "appearance", ik: "layer", g: "Measure and draw", nameLabel: "Custom surfaces", m: ["Floor", "Walls", "Facade", "Roof"], start: "[data-yt=toggle]", rows: ["surfaces"] },
  { id: "draw", ik: "pencil", g: "Measure and draw", nameLabel: "Draw the house", m: ["Walls", "Rooms", "Doors and windows"], start: "[data-rt=draw]", rows: ["designer"] },
  { id: "extension", ik: "home", g: "Measure and draw", nameLabel: "Try an extension", m: "See a deck on the house with sizes and sun. The house is not changed.", start: "[data-act=extension]", rows: ["planera"] },
  { id: "network", ik: "wifi", g: "Devices and network", nameLabel: "Network", m: ["Wi-Fi network", "Zigbee network"], parts: [".natval"], panel: true },
  { id: "sensorplan", ik: "motion", g: "Devices and network", nameLabel: "Sensor plan", m: ["Camera coverage", "Motion coverage"], rows: ["sensors"] },
  { id: "pattern", ik: "clock", g: "Devices and network", nameLabel: "Automation", m: "Finds habits in the history and suggests automations.", rows: ["point-automation", "pattern"] },
  { id: "fil", ik: "load", g: "File", nameLabel: "File and export", m: ["The 3D model (.glb)", "The twin file (.json)"], parts: [".verktyg"] },
];
const KNOWN_ONES = new Set([...EXPLORE, ...SETTING, ...TABS.flatMap((f) => f.rows || [])]);

const CHANGES = {
  "placera-lampor": "Move mode: Lights", "placera-vaxter": "Move mode: Plants", "placera-zigbee": "Move mode: Zigbee devices",
  "placera-symboler": "Move mode: Sensors and devices", "nat-wifi": "Showing: Wi-Fi network", "nat-zigbee": "Showing: Zigbee network", "nat-zwave": "Showing: Z-Wave network", "nat-matter": "Showing: Matter and Thread network",
  furnish: "Editing: Furniture and objects", designer: "Drawing the house",
};
const CSS = `
  .sgpl-lugn{margin:0;color:var(--sg-text-2);font-size:var(--sg-fs-s)}
  .sglan-inre>.sgfil{margin:0}.sglan-inre>.sgfil dt{font-weight:600}.sglan-inre>.sgfil dd{margin:0 0 8px;color:var(--sg-text-2)}
  .sglan-inre>.verktyg{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;background:none}
  .sglan-inre>.natval{display:flex;flex-wrap:wrap;gap:6px;margin:0}.sglan-inre>.plval{margin:0}
  .sglan-inre>.natval[hidden]{display:flex!important}.sglan-inre>.plval.sg-segval{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr));gap:6px;padding:0!important;border:0!important;background:none!important}
  .sglan-inre>.plval::before{content:attr(aria-label);grid-column:1/-1;color:var(--sg-text-2)}
  .sglan-inre>.panel{position:static!important;inset:auto!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;
    width:auto!important;max-width:none!important;max-height:none!important;transform:none!important;margin:0!important;box-shadow:none!important}
  .sglan-inre>.panel[hidden]{display:none!important}
  .sglan-inre[data-flik=putAt] .ovrad[data-fn=items]:not(.sgfm-pa){display:none}
  .sglan-inre[data-flik=putAt] .ovrad[data-fn=items]>:is(svg,.ovt,.ovk){display:none}
  .sglan-inre:is([data-flik=mat],[data-flik=rethink]) .ovrad[data-fn=planera] [data-act=extension],
  .sglan-inre[data-flik=extension] .ovrad[data-fn=planera] :is(svg,.ovt,.plgrp,[data-act=mat],[data-act=rutnat],[data-act=draft]){display:none}
`;

export class ScheduleSheet extends ModeSheet {
  constructor(k) { super(k, "planera", "Design"); this.itemList = true; }

  mount(rotation) {
    const st = styleEl(CSS); rotation.appendChild(st);
    super.mount(rotation);
  }
  can() { return super.can() && this.k.isAdmin(); }
  openUp() { if (this.tab === "extension") this.tab = "itemList"; super.openUp(); }   // back from the extension: the list, not a page with one button
  draw(el, tab) {
    super.draw(el, tab);
    const h = this.k._hass;
    if (tab === "itemList" && this.inner) {
      const p = document.createElement("p"); p.className = "sgpl-lugn"; p.textContent = tr(h, "Only the model changes – nothing in the house is controlled.");
      this.inner.prepend(p);
    }
  }

  rest() {
    return [...this.k.shadowRoot.querySelectorAll(".oversikt .ovvi>.ovrad")].filter((r) => !KNOWN_ONES.has(r.dataset.fn) && r.dataset.fn !== "goodnight");
  }
  horHere(r) { const p = r.parentNode; return !!p && p.classList.contains("ovvi") && !EXPLORE.includes(r.dataset.fn) && !SETTING.includes(r.dataset.fn) && r.dataset.fn !== "goodnight"; }
  tabs() {
    const q = (s) => this.k.shadowRoot.querySelector(s);
    const out = TABS.filter((f) => (f.parts || []).some((s) => { const el = q(s); return el && !this.hiddenButton(s); }) || (f.rows || []).some((r) => this.rad(r)) || (f.strings && !!this.k._plantStrings));
    out.push(...this.restTabs());
    if (out.length > 1) out.unshift({ id: "itemList", nameLabel: "All tools" });
    return out;
  }
  hiddenButton(sel) {
    if (sel === ".verktyg") { const v = this.k.shadowRoot.querySelector(sel); return !v || ![...v.children].some((c) => !c.hidden); }
    const k = sel === ".plval" ? ".plk" : sel === ".natval" ? ".natk" : null, el = k && this.k.shadowRoot.querySelector(k);
    return !!k && (!el || el.hidden);
  }

  fill(inner, tab) {
    const k = this.k, rotation = k.shadowRoot, f = TABS.find((x) => x.id === tab) || {};
    if (tab === "fil") {
      const dl = document.createElement("dl"); dl.className = "sgfil";
      dl.innerHTML = `<dt>The 3D model (.glb)</dt><dd>The house as it looks now, for example for Blender or Windows 3D Viewer.</dd><dt>The twin file (.json)</dt><dd>Name, furniture and placements. Good as a backup, and can be loaded again.</dd>`;
      inner.appendChild(dl);
    }
    for (const s of f.parts || []) { const d = rotation.querySelector(s); if (d && !this.hiddenButton(s)) this.borrow(d, inner, true); }
    const rows = (f.id ? (f.rows || []).map((r) => this.rad(r)) : [this.restRow(tab)]).filter(Boolean);
    for (const r of rows) this.borrowRow(r, inner);
    if (f.panel && k._panel) this.borrow(k._panel, inner);
    if (f.strings) k._plantStrings?.panel(inner);
    if (tab === "network" && k._networkLayer) k._networkLayer.sync();
  }

  update(d) {
    if (!this.middle()) return;
    const P = this.k._sheet, v = (d.tools || [])[0];
    const mob = (d.tools || []).includes("furnish") && this.tab === "putAt", alla = !!this.k._moveAll;
    const move = !!v && (v.startsWith("placera-") || mob) && this.k._move;
    const r = this.k.shadowRoot.querySelector(".ovrad[data-fn=items]"); if (r) r.classList.toggle("sgfm-pa", mob);
    P.updateChanges(say(alla && move ? "Move mode: Everything" : mob ? "Move mode: Furniture" : v ? CHANGES[v] || "" : ""), move ? { tips: say("tap what you want to move"), done: () => this.k._move.done() } : {});
    const frame = !!v && v !== "designer";
    if (frame !== this.k._card.classList.contains("sgfokus")) P.focusRing(frame);
  }

}
