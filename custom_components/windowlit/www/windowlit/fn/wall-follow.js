/* What is connected to Home Assistant and hangs on a wall goes down with the wall when the walls are lowered, and up again with it.
   Only the drawing moves. Where a thing is in the home, its position and the height its light is counted from are never touched, so nothing here can be saved by mistake.
   How far down is worked out when a matrix is asked for, from how high the walls are just then: the two can never be out of step. */
import { THREE } from "../overview.js";
import { LOWERED, connectedOnWalls } from "./wall-items.js";

/* Metres. SEEN: so much of a thing is always left to look at and tap. GAP: between two things of which one hung over the other. */
const SEEN = 0.1, STACKED = 0.2, GAP = 0.02;
const OPENING = /^(dorr|fonster)_/;
const AXES = [0, 2];

/* y = s * height + p is where a height on a wall is seen now. The walls of the lowest floor are one group, those of a floor above are lowered one by one when it is chosen (floors.js). */
export function wallNow(k, storey) {
  if (!storey) return k._wall ? { s: k._wall.scale.y, p: k._wall.position.y } : { s: 1, p: 0 };
  const w = ((k._storeys && k._storeys.relocated) || []).find((q) => q[4] === storey && /^vagg_/.test(q[0].name));
  return w ? { s: w[0].scale.y, p: w[0].position.y } : { s: 1, p: 0 };
}

const boxOf = (parts) => {
  const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
  for (const { p } of parts) for (let i = 0; i < p.length; i++) { const v = p[i] / 100, j = i % 3; if (v < a[j]) a[j] = v; if (v > b[j]) b[j] = v; }
  return { a, b };
};
const over = (q, r, j) => Math.min(q.b[j], r.b[j]) - Math.max(q.a[j], r.a[j]);

/* The highest surface of o straight under one of the spots, not higher than y. The box of a hedge or of a corner sofa says nothing: it is round half the home. */
function topUnder(o, spots, y) {
  let top = -Infinity;
  for (const { p, i } of o.d) for (let n = 0; n < (i ? i.length : p.length / 3); n += 3) {
    const [q, r, s] = [0, 1, 2].map((j) => 3 * (i ? i[n + j] : n + j)), h = Math.max(p[q + 1], p[r + 1], p[s + 1]) / 100; if (h > y || h <= top) continue;
    const side = (u, v, x, z) => (p[v] - p[u]) * (z - p[u + 2]) - (p[v + 2] - p[u + 2]) * (x - p[u]);
    if (Math.abs(side(q, r, p[s], p[s + 2])) > 1 && spots.some(([x, z]) => { const l = [side(q, r, x * 100, z * 100), side(r, s, x * 100, z * 100), side(s, q, x * 100, z * 100)]; return l.every((v) => v >= 0) || l.every((v) => v <= 0); })) top = h;
  }
  return top;
}

/** What hangs on the walls of a model and is connected: [{ names, storey, a, b, wall, low, … }], the highest first. typeOf: see connectedOnWalls. moved: how far a thing has been moved from where the model has it. more: the boxes of what else belongs to it. */
export function hung(d, rooms, typeOf, moved = () => null, more = () => []) {
  const objects = (d.object || []).filter((o) => o.d && o.d.length), wallNames = new Set((d.groups && d.groups.wall) || []), near = connectedOnWalls(d, rooms, typeOf), mine = new Set(near.flatMap((t) => t.names));
  const walls = [], openings = [], stands = [];
  for (const o of objects) {
    if (mine.has(o.n)) continue;
    if (OPENING.test(o.n)) openings.push({ n: o.n, ...boxOf(o.d) });
    else if (wallNames.has(o.n) || /^vagg_/.test(o.n)) for (const part of o.d) walls.push(boxOf([part]));
    else if (!/^(golv|tak|sockel|mark|ground|lampa|armatur)_/.test(o.n) && !o.wall) stands.push({ o, ...boxOf(o.d) });   // what is not connected and hangs is put away
  }
  const list = near.map(({ names, room, ent, group }) => {
    const { a, b } = boxOf(objects.filter((o) => names.includes(o.n)).flatMap((o) => o.d)), m = moved(names[0]); if (m) for (let j = 0; j < 3; j++) { a[j] += m[j]; b[j] += m[j]; }
    for (const q of more(ent)) for (let j = 0; j < 3; j++) { a[j] = Math.min(a[j], q.a[j]); b[j] = Math.max(b[j], q.b[j]); }
    const t = { names, ent, group, room, storey: room.storey, a, b }, mid = [0, 1, 2].map((j) => (a[j] + b[j]) / 2), top = room.y + room.h;
    // a low wall is not as high as the room
    const at = walls.filter((w) => AXES.every((j) => over(t, w, j) > -0.12) && w.b[1] > room.y + 0.3 && w.a[1] < top); t.wall = Math.min(top, at.length ? Math.max(...at.map((w) => w.b[1])) : top);
    // on a door or a window, or the sensor that tells of it: it goes where that goes. What covers most of it, like a blind, is lowered in the same way as the glass
    const told = (d.openings || []).find((o) => ent && o.ent === ent), on = openings.find((o) => told?.object?.includes(o.n)) || openings.find((o) => { const along = o.b[0] - o.a[0] > o.b[2] - o.a[2] ? 0 : 2; return AXES.every((j) => mid[j] > o.a[j] - (j === along ? 0.05 : 0.25) && mid[j] < o.b[j] + (j === along ? 0.05 : 0.25)) && mid[1] > o.a[1] && mid[1] < o.b[1] + 0.03; });
    if (on) t.on = b[1] - a[1] > (on.b[1] - on.a[1]) * 0.6 ? "covers" : "sits"; t.tall = on && on.b[1] > t.wall + 0.1;   // the window goes on up through the floor above: what is over the wall goes away with the roof
    // it never goes through the floor, nor through the cupboard it hangs over
    const wide = b[0] - a[0] > b[2] - a[2] ? 0 : 2, spots = [-0.35, 0, 0.35].map((f) => { const q = [mid[0], mid[2]]; q[wide / 2] += f * (b[wide] - a[wide]); return q; });
    const rest = Math.max(room.y, ...stands.filter((o) => o.a[1] < a[1] && o.b[1] > room.y + 0.05 && AXES.every((j) => over(t, o, j) > 0)).map(({ o }) => topUnder(o, spots, a[1] + GAP)));
    t.low = Math.min(a[1], rest); return t;
  }).filter((t) => t.on || t.a[1] - t.low > GAP);   // what stands on something stays, like everything else that stands
  list.sort((p, q) => q.b[1] - p.b[1]);
  list.forEach((t, i) => { t.above = list.slice(0, i).filter((q) => q.storey === t.storey && !q.on && q.a[1] >= t.b[1] - GAP && AXES.every((j) => over(t, q, j) > 0.01)); });
  return list;
}

/** How each thing of one floor is drawn with the walls at y = s * height + p. What is higher than its wall already comes down to the edge on the way. Gives s for its own height, dy how far down, cut how much of its top is over the edge and is not drawn. */
export function lowered(list, { s, p }, base) {
  const run = (s, p, decide) => {
    const out = new Map();
    for (const t of list) {
      const [y0, y1] = [t.a[1], t.b[1]], mid = (y0 + y1) / 2;
      if (t.on) { out.set(t, t.on === "covers" ? { s, dy: p, cut: t.tall ? Math.max(0, y1 - t.wall) : 0 } : { s: 1, dy: s * mid + p - mid, cut: 0 }); continue; }
      const edge = t.wall * s + p + Math.max(0, y1 - t.wall) * Math.max(0, s - LOWERED) / (1 - LOWERED), roof = Math.min(edge, ...t.above.map((q) => { const r = out.get(q); return r ? q.a[1] + r.dy - GAP : Infinity; }));
      if (decide) { t.stacked = roof < edge && roof - t.low >= Math.min(STACKED, y1 - y0); t.whole = edge - t.low < Math.min(SEEN, y1 - y0); }   // decided once, for the walls all the way down: nothing jumps on its way
      const limit = t.stacked ? roof : edge, dy = Math.min(0, Math.max(limit - y1, t.low - y0));
      out.set(t, { s: 1, dy, cut: t.whole ? 0 : Math.max(0, y1 + dy - limit) });
    }
    return out;
  };
  run(LOWERED, base * (1 - LOWERED), true); return run(s, p, false);
}

const REST = { s: 1, dy: 0, cut: 0 };
const plain = THREE.Object3D.prototype.updateMatrix;
/* The corners as they were, for a shape whose top is over the edge. */
const whole = new WeakMap();
function trim(mesh, inHouse, y) {
  const g = mesh.geometry, at = g && g.attributes.position; if (!at) return;
  let was = whole.get(at); if (!was && y === Infinity) return;
  if (!was) { if (!g.boundingBox) g.computeBoundingBox(); if (!g.boundingSphere) g.computeBoundingSphere(); whole.set(at, (was = Float32Array.from({ length: at.count * 3 }, (_, i) => at.getComponent((i / 3) | 0, i % 3)))); }   // its box stays that of the whole thing
  const v = new THREE.Vector3(), back = inHouse.clone().invert();
  for (let i = 0; i < at.count; i++) { v.fromArray(was, i * 3); if (y < Infinity) { v.applyMatrix4(inHouse); if (v.y > y) v.setY(y).applyMatrix4(back); else v.fromArray(was, i * 3); } at.setXYZ(i, v.x, v.y, v.z); }
  at.needsUpdate = true;
}

export class WallFollow {
  constructor(k) { this.k = k; this.list = []; this.by = new Map(); this.held = new Map(); this.sum = 0; this.frame(); }

  /* While things are placed they are where they are, and when somebody asks how high something is. */
  get real() { return !!(this.asked || this.k._highShown || this.k._lampMove); }
  /** { s, dy, cut } of a thing by its name in the model. */
  of(name) {
    const t = this.by.get(name); if (!t || this.real) return REST;
    const now = wallNow(this.k, t.storey); if (now.s === 1) return REST;
    const base = t.storey ? t.room.y : this.k._wallBase || 0, key = `${now.s}|${now.p}|${base}`, f = this.floors.get(t.storey);
    if (f.key !== key) { f.key = key; f.at = lowered(f.list, now, base); }
    return f.at.get(t) || REST;
  }
  /** How much lower the middle of what is seen of it is. For a tap close to it. */
  drop(name) { const r = this.of(name), t = r !== REST && this.by.get(name); return t ? (r.s - 1) * (t.a[1] + t.b[1]) / 2 + r.dy - r.cut / 2 : 0; }
  /** f() with everything at the height it has in the home. */
  still(name, f) {
    if (!this.by.has(name)) return f(); this.asked = true; const l = this.k._meshPerName[name] || [];
    try { return f(); } finally { this.asked = false; for (const m of l) m.updateWorldMatrix(false, true); }
  }

  /* change(elements of the matrix, o) after the matrix of o has been put together. */
  hold(o, change) { if (this.held.has(o)) return; this.held.set(o, true); o.updateMatrix = function () { plain.call(this); change(this.matrix.elements, this); }; }
  free() { for (const back of this.parts || []) back(); this.parts = []; this.shared = new Map(); for (const o of this.held.keys()) { delete o.updateMatrix; if (o.userData) delete o.userData.lowered; this.trimmed(o, Infinity); } this.held.clear(); }
  trimmed(root, y) {
    if (!root.isMesh || !root.geometry) return; const own = new THREE.Matrix4();
    const go = (o, M) => { if (o.name === "thing_sign") return; if (o.geometry) { if (o !== root && y < Infinity && !o.userData.ownShape && !o.isLine) { o.geometry = o.geometry.clone(); o.userData.ownShape = true; } trim(o, M, y); } for (const c of o.children) { plain.call(c); go(c, M.clone().multiply(c.matrix)); } };
    go(root, own.compose(root.position, root.quaternion, root.scale));
  }
  /* The meshes of a thing. A sign is a child of one of them and comes along, but is never pressed together, and stays just over what is seen. */
  mesh(m, t) {
    const name = t.names[0], w = this; let cut = 0;
    this.hold(m, (e, o) => {
      const r = w.of(name);
      if (r !== REST) { if (r.s !== 1) for (const i of [1, 5, 9, 13]) e[i] *= r.s; e[13] += r.dy; }
      if (cut !== r.cut && !w.asked) { cut = r.cut; w.trimmed(o, cut ? t.b[1] - cut : Infinity); }
      for (const c of o.children) if (c.name === "thing_sign") w.hold(c, (q, sign) => { const n = w.of(name); if (n.s !== 1) for (const i of [1, 5, 9]) q[i] /= n.s; if (n.cut && sign.position.y > t.a[1]) q[13] -= n.cut; });
    });
    // what is drawn as one with others (merged-meshes.js) leaves them while this changes
    Object.defineProperty(m.userData, "lowered", { configurable: true, enumerable: false, get: () => { const r = w.of(name); return r.dy + 7 * r.cut + 13 * r.s; } });
  }

  /* The parts of the model's own furniture that nothing asks for by name lie in a mesh with others: their corners are moved there. While a part is hidden (_mobHide) it is left as it is. */
  share(part, t) {
    const at = part.mesh.geometry.attributes.position, was = at.array.slice(part.s, part.s + part.len), w = this; let last = REST;
    const put = (r) => {
      if (part.saver || (r.s === last.s && r.dy === last.dy && r.cut === last.cut)) return; last = r; const top = r.cut ? t.b[1] - r.cut : Infinity;
      for (let i = 1; i < part.len; i += 3) at.array[part.s + i] = Math.min(was[i], top) * r.s + r.dy; at.needsUpdate = true;
    };
    this.parts.push(() => put(REST)); const now = () => put(w.of(t.names[0])), all = this.shared.get(part.mesh); if (all) { all.push(now); return; }
    const mine = [now]; this.shared.set(part.mesh, mine); this.hold(part.mesh, () => { if (!w.asked) for (const f of mine) f(); });
  }

  read() {
    const k = this.k; this.free(); this.signs = {};   // the symbols are let go with the rest
    const at = (n) => { const m = (k._meshPerName[n] || [])[0]; return m && !m.userData.r && (m.position.x || m.position.y || m.position.z) ? m.position.toArray() : null; };
    this.lamps = k._lampM; const arms = (ent) => ((ent && k._lampM?.get(ent)?.arm) || []).filter((q) => q.m && !q.far).map((q) => q.m);   // the fitting that a lamp of the model sits in
    const more = (ent) => arms(ent).map((m) => { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); const { min, max } = m.geometry.boundingBox; return { a: min.clone().add(m.position).toArray(), b: max.clone().add(m.position).toArray() }; });
    this.data = k._data; this.names = k._meshPerName; this.by.clear(); this.floors = new Map(); this.seen = [];
    this.list = hung(k._data, k._data.room, (n) => ({ ...k._data.planItems, ...k._fmStorage }[n] || {}).type, at, more).filter((t) => t.names.some((n) => (k._meshPerName[n] || []).length));
    for (const t of this.list) {
      const f = this.floors.get(t.storey) || this.floors.set(t.storey, { list: [], key: "" }).get(t.storey); f.list.push(t);
      for (const n of t.names) { this.by.set(n, t); const l = k._meshPerName[n] || []; this.seen.push([n, l, l[0], l[0] && l[0].geometry, l[0] && l[0].position.clone()]); for (const m of l) this.mesh(m, t); }
      for (const m of arms(t.ent)) this.mesh(m, t);
      for (const part of (t.group && k._mobPart?.[t.group]) || []) this.share(part, t);
    }
  }
  /* The house was built again, or a thing got other meshes or another shape. */
  stale() { const k = this.k; return this.data !== k._data || this.names !== k._meshPerName || this.lamps !== k._lampM || this.seen.some(([n, l, m, g, at]) => (k._meshPerName[n] || l) !== l || l[0] !== m || (m && (m.geometry !== g || (!m.userData.r && !m.position.equals(at))))); }

  /** Asked before every picture. */
  frame() {
    const k = this.k; if (!k._data || !k._meshPerName) return; let anew = false;
    if (this.stale()) { this.read(); anew = true; }
    // the symbols of the devices, and the light that is drawn in a lamp on the outside of the house
    if (k._entGroup !== this.signs) { this.signs = k._entGroup; for (const part of k._entMesh?.values() || []) this.symbol(part); anew = true; }
    for (const u of k._outdoor || []) if (u.item && u.pts && this.by.has(u.item.nameLabel) && !this.held.has(u.pts)) { const n = u.item.nameLabel; this.hold(u.pts, (e) => { e[13] += this.drop(n); }); anew = true; }
    // the lines of a drawing are one set for what stands still (scene-look.js): put together again when the walls are still
    let sum = 0; for (const t of this.list) { const r = this.of(t.names[0]); sum += r.dy + 7 * r.cut + 13 * r.s; }
    if (sum !== this.sum) { this.sum = sum; this.apart = true; }
    if (this.apart && !k._anim) { this.apart = false; if (k._lookIs?.joined) { k._lookIs.joined.off(); k._lookIs.joined = null; anew = true; } }
    if (anew) k._drawNow?.();
  }
  symbol(part) {
    const w = this, u = part.userData, door = () => (u.p && u.p.modeKey === "opening" && u.p.turnedOn ? u.p.turnedOn : null);
    const now = () => { const n = door(); if (!n) return u.items ? { s: 1, dy: w.drop(u.items) } : REST; if (w.real) return REST; const { s, p } = wallNow(w.k, w.storeyAt(part.position)); return { s, dy: (s - 1) * part.position.y + p }; };
    this.hold(part, (e, o) => {
      const r = now(); e[13] += r.dy;
      for (const c of o.children) if (c === u.coneG) w.hold(c, (q) => { q[13] -= now().dy; });   // what a sensor covers is counted from where it is
        else if (c === u.frame) w.hold(c, (q) => { const { s } = now(); for (const i of [1, 5, 9, 13]) q[i] *= s; });
    });
  }
  storeyAt(q) { const r = this.k._roomAt?.(q.x, q.z, q.y); return (r && r.storey) || 0; }

  stop() { this.free(); this.list = []; this.by.clear(); }
}
