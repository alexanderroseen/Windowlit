/* What the layers with trails between the rooms have in common (fn/air-trails.js, fn/music-trails.js): the lines and the dots that run along them, in one draw call each, and the row in the panel. A layer says what its lines look like and what the words are. */
import { button, ovIndoor, release, THREE } from "../overview.js";
import { FLOW_MS, linkLine, linkMesh, points } from "./network-visual.js";
import { groundStorey } from "./storey-name.js";

export const MOST = 6, EDGE = "#1c160c";   // the dark edge makes a trail seen over a white floor
const TICK_MS = 50, RUN_MS = 3200;

/** Four short lines back from the tip, so that an arrow is seen from every side. */
export function tipLines(from, to, look, far) {
  const back = from.clone().sub(to).normalize(), out = [];
  const side = back.clone().set(0, 1, 0).cross(back); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); const up = back.clone().cross(side).normalize();
  for (const [s, m] of [[side, 1], [side, -1], [up, 1], [up, -1]]) out.push(linkLine(to, to.clone().addScaledVector(back, far).addScaledVector(s, far * 0.6 * m), look));
  return out;
}

/** The trails of every floor in one mesh, a part for each: which part is drawn follows the floor that is shown, without anything being built anew. One draw call, and one more for the dots of the first half minute.
    Each trail has key, storey, from, to and sure. */
export class Trails {
  constructor(k, name) { this.k = k; this.name = name; this.parts = []; this.group = null; this.timer = 0; this.since = 0; this.sig = ""; }
  // ---------- what a layer says itself ----------
  /** The lines of one trail, or of the dark edge under it. */
  lines() { return []; }
  /** What has to change for the picture to be built anew. */
  mark(x) { return [x.key, x.sure, ...[x.from, x.to].flatMap((v) => v.toArray().map((n) => n.toFixed(2)))].join(); }
  /** Those of one floor that are drawn, of all that are there. */
  pick(list) { return list.slice(0, MOST); }
  /** Those that a dot runs along: not one that nobody is sure of. */
  runners(p) { return p.list.filter((x) => x.sure); }
  /** Where a dot is, t from 0 to 1. */
  at(x, t) { return x.from.clone().lerp(x.to, t); }
  /** Something else that moves on this floor, besides the dots. */
  moves() { return false; }
  /** Something else in the picture, put in when it is built. */
  more() {}
  // ---------- the picture ----------
  /** all: every trail of the house, the most important first. */
  show(all) {
    const floors = [...new Set(all.map((x) => x.storey))].sort((a, b) => a - b), lists = floors.map((s) => [s, this.pick(all.filter((x) => x.storey === s))]);
    const sig = lists.map(([s, l]) => s + ":" + l.map((x) => this.mark(x)).join(";")).join("|"); if (sig === this.sig && (this.group || !all.length)) return;
    this.away(); this.sig = sig; if (!all.length || !this.k._scen) { this.draw(); return; }
    const lines = [], count = (from) => lines.slice(from).reduce((n, l) => n + (l.p.length - 1) * 6, 0); let at = 0;
    this.parts = lists.map(([storey, list]) => {
      const first = lines.length; for (const edge of [true, false]) for (const x of list) lines.push(...this.lines(x, edge));   // every dark edge first, so that no edge lies over a trail
      const n = count(first); at += n; return { storey, list, from: at - n, n };
    });
    this.group = new THREE.Group(); this.group.name = this.name + "_trails";
    if (lines.length) {
      const mesh = linkMesh(lines, 22.5, this.k), before = mesh.onBeforeRender; mesh.name = this.name + "_arrows";
      mesh.onBeforeRender = (r) => { before(r); const p = this.part(); mesh.geometry.setDrawRange(p ? p.from : 0, p ? p.n : 0); }; this.group.add(mesh);
    }
    this.more(); this.k._scen.add(this.group); this.mode();
  }
  /** The part that is seen now, or null: the floor that is chosen, otherwise the one at the ground, since those above it are not in the picture then. */
  part() { if (!this.open()) return null; const s = this.k._storey ?? groundStorey(this.k._data); return this.parts.find((p) => p.storey === s) || null; }
  /** The trails are inside: they are shown when the house is open, not through the roof, not between floors that are taken apart, and not at eye level. */
  open() { const k = this.k; return k._displayMode === 1 && k._q !== "low" && !k._gaOn && !(k._storeys && k._storeys.apart); }
  mode() {
    const g = this.group; if (!g) return; const on = this.k._displayMode === 1; if (on && !g.visible) this.since = 0; g.visible = on;
    if (on && !this.since) this.since = performance.now(); this.step(); this.draw();
  }
  runs() { return !!this.group && this.group.visible && this.open() && !this.k._withoutMotion() && performance.now() - this.since < FLOW_MS; }
  /** It moves for half a minute after it came, then all is still. */
  step() {
    clearTimeout(this.timer); this.timer = 0; const p = this.part(), list = p ? this.runners(p) : []; if (!this.runs()) { if (this.dots) { release(this.dots); this.dots = null; this.draw(); } return; }
    if (list.length && !this.dots) { this.dots = points(this.k, Array.from({ length: MOST }, () => ({ p: list[0].from, px: 11 })), 22.7, true); this.dots.name = this.name + "_dots"; this.group.add(this.dots); }
    if (this.dots) {
      const at = this.dots.geometry.getAttribute("position"), now = performance.now() / RUN_MS; list.forEach((x, i) => { const q = this.at(x, (now + i * 0.37) % 1); at.setXYZ(i, q.x, q.y, q.z); }); at.needsUpdate = true;
      this.dots.geometry.setDrawRange(0, list.length); this.dots.visible = list.length > 0;
    }
    const busy = (list.length > 0 || (!!p && this.moves(p))) && !document.hidden; if (busy) this.draw();
    this.timer = setTimeout(() => this.step(), busy ? TICK_MS : 500);
  }
  draw() { if (this.k._scen) this.k._drawNow(); }
  away() { clearTimeout(this.timer); this.timer = 0; const g = this.group; this.group = this.dots = null; this.parts = []; this.sig = ""; if (g) release(g); }
}

/** The layer itself: its row in the panel, and nothing left when it is turned off. A layer has update(), write() and tap(). */
export class TrailLayer {
  begin(ctx, id, trails) {
    this.k = ctx.card; this.id = id; this.arrows = trails; this.list = []; this.unfolded = false; this.row = this.k._ovRow(id); this.indoor = ovIndoor(); this.row.append(this.indoor);
    this.row.addEventListener("click", (e) => { const b = button(e, this.row); if (b) this.tap(b); }); this.row.addEventListener("toggle", (e) => { if (e.target.tagName === "DETAILS") this.unfolded = e.target.open; }, true);
  }
  stop() { clearTimeout(this.tm); this.tm = 0; if (!this.k) return; this.halted = true; this.arrows.away(); this.k._ovTakeAway(this.id); this.arrows.draw(); }
  displayMode() { this.arrows.mode(); this.write(); }
  /** The row, written only when it says something new. What had the focus keeps it. */
  paint(html) {
    if (html === this.html) return;
    const root = this.k.shadowRoot, on = root && root.activeElement, mark = (x) => (x.dataset.act || x.tagName) + "|" + (x.dataset.i || ""), had = on && this.indoor.contains(on) ? mark(on) : null;
    this.indoor.innerHTML = html; this.html = html; if (had) { const el = [...this.indoor.querySelectorAll("button,summary")].find((x) => mark(x) === had); if (el) el.focus(); }
  }
}
