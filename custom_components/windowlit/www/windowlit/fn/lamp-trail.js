/* The layer "What turned on the light": when an automation turns on a lamp, a trail of light runs from the sensor, the door or the button that started it to the lamp, once. The box of the lamp says the same in words.
   Only what Home Assistant itself says is certain (startedBy in automation-map.js) is shown: a clock, a hand on the switch and a restart leave no trail, and nothing is guessed from the time.
   For administrators, and never on a screen for a child, a babysitter or a guest: it shows where somebody moves. The file is fetched when the layer is chosen. It follows the states the card already has, asks once for the automations, and changes nothing. */
import { THREE, release } from "../overview.js";
import { offline, cleanEnt } from "./control.js";
import { readHome, buildGraph, keepReading, keptReading, mayHave, startedBy } from "./automation-map.js";
import { arcPoint, linkMesh, points } from "./network-visual.js";
import { roomAt } from "./room-at.js";
import { startWords } from "./lamp-why.js";

export const MOST = 6, RUN_MS = 1000, STILL_MS = 4000;
const PARTS = 32, TICK_MS = 33, LATE_MS = 5000, MARKS = 600, AGAIN_MS = 30e3, REFUSED_MS = 10 * 60e3;
const LIT = "#ffd27a", EDGE = "#1c160c";   // yellow is lit; the dark edge makes it seen over a white floor too
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), ms = (x) => Date.parse(x || "") || 0;

// ---------- where things are ----------
/** Where a lamp shines, or null when nobody has said where it is. */
export function lampPlace(k, id) {
  const M = k._lampM; if (!M || (k._isHidden && k._isHidden("lamp", id))) return null;
  const own = M.get(id) || M.get([...M.keys()].find((x) => cleanEnt(x) === id)), all = own ? [own] : (k._lampFm || []).filter(([e]) => cleanEnt(e) === id).map(([, L]) => L);   // a lamp out of the catalogue is a thing in the plan, and one entity can have several
  for (const L of all) {
    if (L.waits || !L.c0 || !L.meshes || !L.meshes[0] || (L.fm && L.meshes.every((m) => m.visible === false))) continue;
    if (L.fm ? k._storey != null && L.room && (L.room.storey || 0) !== k._storey : k._lampOnStorey && !k._lampOnStorey(L)) continue;   // it is on a floor that is not shown
    const p = new THREE.Vector3().copy(L.c0).add(L.meshes[0].position); if (!cutAway(k, p)) return p;
  }
  return null;
}
/** Seen from inside, the floor above the one that is shown is cut away. */
const cutAway = (k, p) => k._storeyAbove != null && p.y > k._storeyAbove;
/** Where a sensor, a door or a button is, or null. The middle of its room is no place, and neither is the row beside the house where symbols without a room stand. */
export function sourcePlace(k, h, id) {
  const lamp = lampPlace(k, id); if (lamp) return lamp;
  if (k._isHidden && k._isHidden("ent", id)) return null;
  const M = k._entMesh, own = (x) => { const m = M && M.get(x); return m && !(k._isHidden && k._isHidden("ent", x)) ? m : null; };
  let m = own(id), p = null;
  if (!m && M) {   // one symbol stands for several values of the same thing, unless the device has several of a kind: then they can be in different places
    const R = h.entities || {}, dev = (R[id] || {}).device_id, all = dev ? Object.keys(R).filter((x) => R[x].device_id === dev && (h.states || {})[x]) : [], kinds = all.map((x) => `${x.split(".")[0]}|${(h.states[x].attributes || {}).device_class || ""}`).filter((x) => /^(binary_sensor|event)\|/.test(x));
    if (new Set(kinds).size === kinds.length) m = all.map(own).find(Boolean) || null;
  }
  if (m) { if ((m.userData || {}).place === "rad") return null; p = m.position.clone(); }
  else {
    p = k._entPoint && k._entPoint(id); const r = p && k._entRoom && k._entRoom(id), middle = r && k._roomMiddle && k._roomMiddle(r);
    if (!p || (middle && p.distanceTo(middle) < 1e-6)) return null;
  }
  if (k._storey != null) { const r = roomAt((k._data || {}).room, p.x, p.z, { y: p.y }); if (r && (r.storey || 0) !== k._storey) return null; }
  return cutAway(k, p) ? null : p;
}

// ---------- the picture ----------
/** What is drawn. All trails are one mesh and their heads another: two draw calls while something runs, and none otherwise. */
class Trails {
  constructor(k) { this.k = k; this.list = []; this.group = null; this.timer = 0; }
  add(more, now = performance.now()) {
    this.sweep(now); const still = this.k._withoutMotion();
    for (const x of more.sort((a, b) => a.a.distanceTo(a.b) - b.a.distanceTo(b.b))) if (this.list.length < MOST) this.list.push({ ...x, t0: now, still, end: now + (still ? STILL_MS : RUN_MS) });
    this.build(); this.frame(now); this.next();
  }
  sweep(now) { const n = this.list.length; this.list = this.list.filter((x) => now < x.end); return this.list.length !== n; }
  build() {
    if (this.group) release(this.group); this.group = this.mesh = this.dots = null;
    if (!this.list.length || !this.k._scen) return;
    const lines = [], ink = this.k._lookIs?.ink, edge = ink ? new THREE.Color(ink, ink, ink) : EDGE;   // a drawing makes paper of everything dark, except its own ink
    for (const [color, px] of [[edge, ink ? 8 : 7], [LIT, 3.5]]) for (const x of this.list) {   // every dark edge first, so that no edge lies over a trail
      const line = (p) => ({ p, color, px, base: 0, dash: null, halo: color === LIT });
      lines.push(line(Array.from({ length: PARTS + 1 }, (_, i) => arcPoint(x.a, x.b, i / PARTS))));
      if (x.still) for (const p of arrow(x.a, x.b)) lines.push(line(p));
    }
    const g = (this.group = new THREE.Group()); g.name = "lamp_trails"; g.add((this.mesh = linkMesh(lines, 22.5))); this.mesh.name = "lamp_trail_lines";
    const run = this.list.filter((x) => !x.still); if (run.length) { g.add((this.dots = points(this.k, run.map((x) => ({ p: x.a, px: 16 })), 22.7, true))); this.dots.name = "lamp_trail_heads"; }
    this.all = this.mesh.geometry.index.array.slice(); let at = 0; this.part = lines.map((l) => { const n = (l.p.length - 1) * 6; at += n; return [at - n, n]; });
    this.k._scen.add(g);
  }
  /** Only the part of each trail that is lit now: the head runs ahead, and the tail follows when it is nearly there. */
  frame(now) {
    if (!this.mesh || this.list.every((x) => x.still)) return;
    const ix = this.mesh.geometry.index, at = this.dots.geometry.getAttribute("position"), each = this.part.length / 2, span = []; let n = 0, i = 0;
    for (const x of this.list) {
      if (x.still) { span.push([0, PARTS]); for (let j = 0; j < 4; j++) span.push([0, 1]); continue; }
      const u = (now - x.t0) / RUN_MS, head = Math.ceil(ease(u / 0.7) * PARTS), p = arcPoint(x.a, x.b, head / PARTS); span.push([Math.min(head, Math.floor(ease((u - 0.55) / 0.45) * PARTS)), head]); at.setXYZ(i++, p.x, p.y, p.z);
    }
    this.part.forEach(([from], j) => { const [a, b] = span[j % each], s = this.all.subarray(from + a * 6, from + b * 6); ix.array.set(s, n); n += s.length; });
    this.mesh.geometry.setDrawRange(0, n); ix.needsUpdate = at.needsUpdate = true;
  }
  next() {
    clearTimeout(this.timer); this.timer = 0; if (!this.list.length) return;
    this.k._drawNow(); const now = performance.now(), wait = this.list.some((x) => !x.still) ? TICK_MS : Math.max(0, Math.min(...this.list.map((x) => x.end)) - now);
    this.timer = setTimeout(() => this.step(performance.now()), wait);
  }
  step(now) { if (this.sweep(now)) this.build(); this.frame(now); if (this.list.length) this.next(); else this.clear(); }
  clear() { clearTimeout(this.timer); this.timer = 0; this.list = []; if (!this.group) return; release(this.group); this.group = this.mesh = this.dots = null; if (this.k._scen) this.k._drawNow(); }
}
/** Four short lines back from the lamp, so that the arrow is seen from every side. */
function arrow(a, b) {
  const tip = b.clone(), back = arcPoint(a, b, 0.96).sub(b).normalize(), far = Math.min(0.45, a.distanceTo(b) * 0.3), side = new THREE.Vector3(0, 1, 0).cross(back); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
  const up = back.clone().cross(side).normalize();
  return [side, side.clone().negate(), up, up.clone().negate()].map((s) => [tip, tip.clone().addScaledVector(back, far).addScaledVector(s, far * 0.55)]);
}

// ---------- the layer ----------
export default class LampTrail {
  start(ctx) {
    this.k = ctx.card; this.halted = false; this.graph = this.was = null; this.seen = new Map(); this.runs = new Map(); this.known = new Map(); this.behind = Infinity; this.nextAt = 0;
    this.trails = new Trails(this.k); this.k._lampTrail = this; this.update();
  }
  stop() { this.halted = true; this.trails.clear(); if (this.k._lampTrail === this) this.k._lampTrail = null; this.graph = this.was = null; this.seen.clear(); this.runs.clear(); this.known.clear(); }
  get h() { return this.k._hassLive || this.k._hass; }
  /** The same as for "Why?" in the box of the lamp (quick-menu.js). */
  may() { const k = this.k, F = k._fn; return !!k.isAdmin() && !(F && (F.limited() || F.only())); }
  live(h) { return !!h && !!h.states && !offline(h) && !this.k._control.timeTravel() && !(h.config && h.config.state && h.config.state !== "RUNNING"); }

  update() {
    if (this.halted) return; const h = this.h;
    if (!this.may() || !this.live(h)) { this.was = null; this.trails.clear(); if (!this.may()) this.known.clear(); return; }   // what happens meanwhile is not told afterwards
    const was = this.was, S = h.states; if (S === was) return;
    if (!this.graph || this.changed(S, was)) this.read();
    if (!this.graph) return;
    this.was = S; this.remember(S, was);
    this.behind = Math.min(this.behind, Date.now() - Object.keys(S).reduce((t, id) => (was && S[id] === was[id] ? t : Math.max(t, ms(S[id].last_updated))), -Infinity));   // the clock here and the one in Home Assistant can differ
    const fresh = [];
    for (const id of new Set([...((this.k._lampM && this.k._lampM.keys()) || []), ...(this.k._lampFm || []).map(([e]) => e)].map(cleanEnt))) {
      const s = S[id], p = was && was[id]; if (!s || s.state !== "on" || s === p) continue;
      if (was ? !p || p.state !== "off" || (p.context || {}).id === (s.context || {}).id : Math.abs(ms(s.last_updated) - ms(s.last_changed)) >= 1500) continue;   // a later change of brightness has a mark of its own
      const r = this.cause(h, id, s); if (!r) continue;
      this.known.set(id, r); if (was && Date.now() - r.at - this.behind < LATE_MS) fresh.push({ id, from: r.from.id });
    }
    if (fresh.length) this.show(h, fresh);
  }
  // ---------- the automations ----------
  /** An automation was added, taken away or read in again. One that is only switched off or on is the same as before. */
  changed(S, was) {
    if (!was) return this.autos.some((id) => !S[id]);
    let re = this.old || false;
    for (const id of this.autos) { const s = S[id], p = was[id]; if (s !== p && (!s || !p || (s.state === p.state && s.last_changed !== p.last_changed))) re = true; }
    const n = Object.keys(S).length; if (n !== this.size) { this.size = n; if (Object.keys(S).filter((x) => x.startsWith("automation.")).length !== this.autos.length) re = true; }
    return (this.old = re);
  }
  async read() {
    const now = Date.now(); if (this.reading || now < this.nextAt) return;
    this.reading = true; this.nextAt = now + AGAIN_MS; const h = this.h, alive = () => !this.halted && this.may();
    try {
      let r = this.graph ? null : keptReading(h);
      if (!r) {
        const home = await readHome(h, { alive }); if (!alive()) return;
        if (home.why) { if (home.why === "admin") this.nextAt = now + REFUSED_MS; return; }   // no trail, and nothing to say: the lamp is as before
        const graph = buildGraph(home); keepReading(h, home, graph); r = { graph };
      }
      this.old = false; this.use(r.graph);
    } catch (e) { console.warn("windowlit: lamp-trail.js could not read the automations", e); }
    finally { this.reading = false; }
    if (!this.halted && this.graph && !this.was) this.update();
  }
  use(graph) {
    const S = this.h.states, from = new Set(graph.edges.filter((e) => e.kind === "starts").map((e) => e.from)), members = (id, met) => { const l = ((S[id] || {}).attributes || {}).entity_id; for (const m of Array.isArray(l) ? l : []) if (!met.has(m)) { met.add(m); members(m, met); } };
    for (const id of [...from]) members(id, from);
    this.graph = graph; this.watch = [...from]; this.autos = Object.keys(S).filter((id) => id.startsWith("automation.")); this.size = Object.keys(S).length;
    if (this.was) this.remember(S, null);   // read again: what happens now is not missed
  }
  /** The marks of now. A sensor gets a new one as soon as it says something else, often before anyone asks about the lamp. */
  remember(S, was) {
    for (const id of this.watch) { const s = S[id], c = s && s.context && s.context.id; if (c && !(was && was[id] === s)) this.seen.set(c, [...(this.seen.get(c) || []).filter((x) => x.id !== id), { id, state: s.state, at: ms(s.last_updated || s.last_changed) }]); }
    for (const id of this.autos) { const s = S[id], c = s && s.context && s.context.id; if (c && !(was && was[id] === s)) this.runs.set(c, id); }
    for (const m of [this.seen, this.runs]) while (m.size > Math.max(MARKS, 2 * (this.watch.length + this.autos.length))) m.delete(m.keys().next().value);
  }
  /** { at, state, by, from } when it is certain, or null. */
  cause(h, id, s) {
    const c = s.context || {}, by = this.runs.get(c.id) || this.runs.get(c.parent_id); if (!by || !mayHave(this.graph, by, id, "on")) return null;
    const from = startedBy({ states: h.states }, this.graph, by, c, this.seen); return from && from.id !== id ? { at: ms(s.last_changed), state: "on", by, from } : null;
  }

  // ---------- what is shown ----------
  show(h, list) {
    const k = this.k; if (!k._scen || k._q === "low" || document.hidden || (k._storeys && k._storeys.apart)) return;
    const more = []; for (const { id, from } of list) { const b = lampPlace(k, id), a = b && sourcePlace(k, h, from); if (a && a.distanceTo(b) > 0.2) more.push({ a, b, id }); }
    if (more.length) this.trails.add(more);
  }
  /** What is known about the lamp as it is now, or null. */
  told(id) { const r = this.known.get(id), s = r && this.may() && !this.k._control.timeTravel() && ((this.h || {}).states || {})[id]; return s && s.state === r.state && ms(s.last_changed) === r.at ? r : null; }
  words(id) { const r = this.told(id); return r ? startWords(this.h, r.from) : ""; }
}
