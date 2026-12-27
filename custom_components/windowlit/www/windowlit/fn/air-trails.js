/* The layer "Warmth and air": a calm arrow through an opening from the warmer room to the cooler, wider the greater the difference, and where a fan, an air purifier or a heat pump that runs blows. The panel says the same in words.
   It is worked out from the thermometers (fn/air-paths.js), not measured, and the panel says so. The file is fetched when the layer is chosen; it follows the states the card already has, asks for nothing and changes nothing. */
import { button, esc, ICON, nameOn, number, ovIndoor, release, strypt, THREE } from "../overview.js";
import { airNow } from "./air-paths.js";
import { offline } from "./control.js";
import { byName, t as tr } from "./lang.js";
import { FLOW_MS, linkLine, linkMesh, points } from "./network-visual.js";
import { groundStorey } from "./storey-name.js";
import { deltaHome } from "./system/units.js";

export const MOST = 6;
const TICK_MS = 50, RUN_MS = 3200, WARM = "#f5f2ea", FAN = "#8fdcff", EDGE = "#1c160c";   // not yellow, which is lit, and not coral, which needs you; the dark edge makes an arrow seen over a white floor
/** How wide an arrow is on the screen, in px: 3 at one degree, never more than 9, also from a sauna. */
export const widthOf = (x) => (x.kind === "fan" ? 3.5 : Math.min(9, 3 + (x.diff - 1) * 0.9));

// ---------- the picture ----------
/** The arrows of every floor in one mesh, a part for each: which part is drawn follows the floor that is shown, without anything being built anew. One draw call, and one more for the dots of the first half minute. */
class Arrows {
  constructor(k) { this.k = k; this.parts = []; this.group = null; this.timer = 0; this.since = 0; this.sig = ""; }
  /** all: the ways and the fans, the most important first. */
  show(all) {
    const floors = [...new Set(all.map((x) => x.storey))].sort((a, b) => a - b), lists = floors.map((s) => [s, all.filter((x) => x.storey === s).slice(0, MOST)]);
    const sig = lists.map(([s, l]) => s + ":" + l.map((x) => [x.key, x.sure, widthOf(x).toFixed(1), ...[...x.from.toArray(), ...x.to.toArray()].map((v) => v.toFixed(2))].join()).join(";")).join("|"); if (sig === this.sig && (this.group || !all.length)) return;
    this.away(); this.sig = sig; if (!all.length || !this.k._scen) { this.draw(); return; }
    const lines = [], count = (from) => lines.slice(from).reduce((n, l) => n + (l.p.length - 1) * 6, 0); let at = 0;
    this.parts = lists.map(([storey, list]) => {
      const first = lines.length; for (const edge of [true, false]) for (const x of list) lines.push(...arrow(x, edge));   // every dark edge first, so that no edge lies over an arrow
      const n = count(first); at += n; return { storey, list, from: at - n, n };
    });
    const mesh = linkMesh(lines, 22.5, this.k), before = mesh.onBeforeRender; mesh.name = "air_arrows";
    mesh.onBeforeRender = (r) => { before(r); const p = this.part(); mesh.geometry.setDrawRange(p ? p.from : 0, p ? p.n : 0); };
    this.group = new THREE.Group(); this.group.name = "air_trails"; this.group.add(mesh); this.k._scen.add(this.group); this.mode();
  }
  /** The part that is seen now, or null: the floor that is chosen, otherwise the one at the ground, since those above it are not in the picture then. */
  part() { if (!this.open()) return null; const s = this.k._storey ?? groundStorey(this.k._data); return this.parts.find((p) => p.storey === s) || null; }
  /** The arrows are inside: they are shown when the house is open, not through the roof, not between floors that are taken apart, and not at eye level. */
  open() { const k = this.k; return k._displayMode === 1 && k._q !== "low" && !k._gaOn && !(k._storeys && k._storeys.apart); }
  mode() {
    const g = this.group; if (!g) return; const on = this.k._displayMode === 1; if (on && !g.visible) this.since = 0; g.visible = on;
    if (on && !this.since) this.since = performance.now(); this.step(); this.draw();
  }
  runs() { return !!this.group && this.group.visible && this.open() && !this.k._withoutMotion() && performance.now() - this.since < FLOW_MS; }
  /** The dots run for half a minute after the arrows came, then all is still. An arrow nobody is sure of has none. */
  step() {
    clearTimeout(this.timer); this.timer = 0; const p = this.part(), list = p ? p.list.filter((x) => x.sure) : []; if (!this.runs()) { if (this.dots) { release(this.dots); this.dots = null; this.draw(); } return; }
    if (!this.dots) { this.dots = points(this.k, Array.from({ length: MOST }, () => ({ p: this.parts[0].list[0].from, px: 11 })), 22.7, true); this.dots.name = "air_dots"; this.group.add(this.dots); }
    const at = this.dots.geometry.getAttribute("position"), now = performance.now() / RUN_MS; list.forEach((x, i) => { const q = x.from.clone().lerp(x.to, (now + i * 0.37) % 1); at.setXYZ(i, q.x, q.y, q.z); }); at.needsUpdate = true;
    this.dots.geometry.setDrawRange(0, list.length); this.dots.visible = list.length > 0; if (list.length && !document.hidden) this.draw();
    this.timer = setTimeout(() => this.step(), list.length && !document.hidden ? TICK_MS : 500);
  }
  draw() { if (this.k._scen) this.k._drawNow(); }
  away() { clearTimeout(this.timer); this.timer = 0; const g = this.group; this.group = this.dots = null; this.parts = []; this.sig = ""; if (g) release(g); }
}
/** The shaft and four short lines back from the tip, so that the arrow is seen from every side. A dashed shaft: nobody knows if the way is open. */
function arrow(x, edge) {
  const px = widthOf(x) + (edge ? 3.5 : 0), color = edge ? EDGE : x.kind === "fan" ? FAN : WARM, look = { color, px, halo: false, straight: true }, out = [linkLine(x.from, x.to, { ...look, dash: x.sure ? null : [0.3, 0.6] })];
  const back = x.from.clone().sub(x.to), far = Math.min(0.42, back.length() * 0.3); back.normalize();
  const side = back.clone().set(0, 1, 0).cross(back); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); const up = back.clone().cross(side).normalize();
  for (const [s, m] of [[side, 1], [side, -1], [up, 1], [up, -1]]) out.push(linkLine(x.to, x.to.clone().addScaledVector(back, far).addScaledVector(s, far * 0.6 * m), look));
  return out;
}

// ---------- the words ----------
/** What an arrow says: [the sentence, what is known about it]. */
export function wordsOf(h, x) {
  if (x.kind === "fan") {
    const a = nameOn(h, x.ent), v = { a, b: x.room.nameLabel || x.room.id };
    return [x.way === "front" ? tr(h, "{a} blows air into {b}", v) : tr(h, x.way === "up" ? "{a} blows air up in {b}" : "{a} blows air down in {b}", v), x.sure ? "" : tr(h, "it is on, but does not say if it blows now")];
  }
  const a = x.a && (x.a.nameLabel || x.a.id), b = x.b && (x.b.nameLabel || x.b.id), sure = x.sure;
  const text = x.kind === "stairs" ? tr(h, "Warm air goes up from {a} to {b}", { a, b }) : !x.b ? tr(h, "Warm air goes out from {a}", { a }) : !x.a ? tr(h, "Warm air comes in to {b}", { b }) : tr(h, sure ? "Warm air goes from {a} to {b}" : "Warm air may go from {a} to {b}", { a, b });
  const about = x.kind === "stairs" ? "" : x.ents.length && sure ? tr(h, "{a} open", { a: x.ents.map((e) => nameOn(h, e)).sort(byName).join(", ") }) : sure ? tr(h, "no door between them") : tr(h, "not known if the door is open");
  return [text, [tr(h, "{n}° difference", { n: number(deltaHome(h, x.diff)) }), about].filter(Boolean).join(" · ")];
}
const NONE = {
  model: "The house does not say which rooms have an opening between them.",
  thermometers: "No arrow: it takes a thermometer that answers in two rooms with an opening between them.",
  even: "No arrow: the rooms with an opening between them are about as warm.",
};

// ---------- the layer ----------
export default class AirTrails {
  start(ctx) {
    this.k = ctx.card; this.arrows = new Arrows(this.k); this.list = []; this.unfolded = false; this.row = this.k._ovRow("air-trails"); this.indoor = ovIndoor(); this.row.append(this.indoor);
    this.row.addEventListener("click", (e) => this.click(e)); this.row.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") this.unfolded = e.target.open; }, true);
    this.update(this.k._hass, true);
  }
  stop() { clearTimeout(this.tm); this.tm = 0; if (!this.k) return; this.halted = true; this.arrows.away(); this.k._ovTakeAway("air-trails"); this.arrows.draw(); }
  update(h, force) {
    if (this.halted || !h || !h.states || !this.k._scen || strypt(this, h, force)) return;
    const k = this.k, r = offline(k._hassLive || h) ? { ways: [], fans: [], why: "thermometers" } : airNow(k, h, k._now ? k._now() : Date.now());
    this.why = r.why; this.list = [...r.ways, ...r.fans]; this.arrows.show(k._q === "low" ? [] : this.list); this.write();
  }
  displayMode() { this.arrows.mode(); this.write(); }
  write() {
    const h = this.k._hass, all = this.list.map((x) => wordsOf(h, x)), low = this.k._q === "low", none = this.why && tr(h, NONE[this.why]), closed = !low && all.length && this.k._displayMode !== 1;
    const html = ICON.thermo + `<span class="ovt"><b>${esc(none || all[0][0])}</b>${none || !all[0][1] ? "" : " · " + esc(all[0][1])}</span>` +
      (closed ? `<span class="ovk"><button type="button" data-act="open">${esc(tr(h, "Show the arrows indoors"))}</button></span>` : "") +
      (all.length ? `<details class="ovlista"${this.unfolded ? " open" : ""}><summary>${esc(tr(h, "Where the air goes ({n})", { n: all.length }))}</summary><ul>${all.map(([a, b], i) => `<li><button type="button" class="ovpost" data-act="fly" data-i="${esc(this.list[i].key)}">${esc(a)}${b ? `<span class="kat">${esc(b)}</span>` : ""}</button></li>`).join("")}</ul>` +
        (low ? `<p class="ovs">${esc(tr(h, "With low picture quality there are only the words."))}</p>` : all.length > MOST ? `<p class="ovs">${esc(tr(h, "The picture shows at most {n} arrows, the greatest differences first.", { n: MOST }))}</p>` : "") + `</details>` : "") +
      `<p class="ovs ovmer">${esc(tr(h, "An estimate from the thermometers, not a measurement."))}</p>`;
    if (html === this.html) return;
    const root = this.k.shadowRoot, on = root && root.activeElement, mark = (x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.i || ""), had = on && this.indoor.contains(on) ? mark(on) : null;
    this.indoor.innerHTML = html; this.html = html; if (had) { const el = [...this.indoor.querySelectorAll("button,summary")].find((x) => mark(x) === had); if (el) el.focus(); }
  }
  click(e) {
    const b = button(e, this.row); if (!b) return; if (b.dataset.act === "open") { this.k.show("inomhus"); return; }
    const x = b.dataset.act === "fly" && this.list.find((q) => q.key === b.dataset.i); if (x) this.k._flyTo((x.from.x + x.to.x) / 2, (x.from.z + x.to.z) / 2, 12, Math.min(x.from.y, x.to.y));
  }
}
