/* Heat from the ground: the borehole or the loop of a ground source heat pump, and the way from there to the pump, the manifold cabinet and the rooms with underfloor heating.
   Loaded when it is asked for: the heat map is on, or the pump is being edited. What the pump does, and the text, are in system/heat-view.js; what is saved is validGround in lamp-build.js.

   See-through ground: the ground itself is never changed. The pipes are drawn over it without a depth test, as the lines of the electricity, so grass, snow and plants keep their materials.
   Everything is one mesh, one draw call, and one more for the sign of each pump. The dots are those of the electricity. An arrow says the same as the dots, also when nothing may move. */
import { THREE, esc, release, tagSign, textSign } from "../overview.js";
import { FLOW_MS, FRAG, VERT, lineWidth, pace } from "./energy-lines.js";
import { groundAt, within } from "./ground-height.js";
import { normLayer } from "./kit.js";
import { GROUND_LIMIT, validGround } from "./lamp-build.js";
import { say } from "./lang.js";
import { cornersOf } from "./outer-doors.js";
import { floorTop, roomAt } from "./room-at.js";
import { PUMP, floorRooms, groundName, groundState, groundText } from "./system/heat-view.js";

const { abs, ceil, cos, hypot, max, min, round, sin, PI } = Math, CABINET = "manifoldCabinet";
const TINT = { heat: 0xff9d5c, cool: 0x5cb8ff, still: 0xc9c1b4, unknown: 0xc9c1b4 }, SOIL = 0x6b4a32, RING = 0xefe4d0, ARROW = 0xfff4e0;
const FROM_WALL = 1, CLEAR = 0.5, BURIED = 0.6, GRID = 0.5, SIZES = [[10, 8], [8, 6], [6, 4], [4, 3], [3, 2]], NO_FLOW = 0.4;   // NO_FLOW: a pace that rounds down to no dots

/* ---- where it can be ---- */
const sites = new WeakMap(), toEdge = (x, z, P) => { let d = Infinity; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[j], dx = P[i][0] - a, dz = P[i][1] - b, s = max(0, min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))); d = min(d, hypot(x - a - s * dx, z - b - s * dz)); } return d; };
const ringOf = (p) => (Array.isArray(p) && p.length > 2 && p.every((q) => Array.isArray(q) && q.every(Number.isFinite)) ? p : null);
/** The plot somebody has drawn, or null: in a flat, and where only a rectangle around the house is known. */
export const plotOf = (k) => (!k._data || k._data.type === "apartment" ? null : ringOf(k._data.plotBoundary) || ringOf(k._plantFil && k._plantFil.plotBoundary));

/** Everything that stands in the home: the things of the drawing and those that are placed. A thing of the drawing that has been moved has only its new place in the layer. */
function thingsOf(k) {
  const layer = normLayer(k._fmStorage), gone = new Set(Object.values(layer).map((f) => f.replaces).filter(Boolean)), own = (k._data || {}).planItems || {};
  return Object.keys({ ...own, ...layer }).filter((id) => !gone.has(id)).map((id) => ({ ...own[id], ...layer[id] })).filter((f) => !f.hidden && Number.isFinite(f.x));
}
/* What nobody digs under: the pools, sheds and saunas of the catalogue, by kind. The catalogue itself is large and is not here until somebody opens it. */
export const HEAVY = new Set("hotTub pool woodshed yardManhole yardSpa yardWoodStore yardNeighbourShed roundTub roundSpaCover pitchedShed eavesShedLeft eavesShedRight slopedWoodStore greenhouse barrelSauna rideOnMower gardenPond extensionLadder".split(" "));
const footprint = (f) => {
  const m = f.m; if (!HEAVY.has(f.type) || !Array.isArray(m) || (f.y || 0) > 1) return null;
  const a = (f.aimDir || 0) * PI / 180, w = m[0] / 200, b = m[1] / 200, c = cos(a), s = sin(a); return [[-w, -b], [w, -b], [w, b], [-w, b]].map(([p, q]) => [round((f.x + p * c + q * s) * 100) / 100, round((f.z - p * s + q * c) * 100) / 100]);
};
/** The plot, the outlines of the buildings and what is not grass. things: what stands on it, which a place that is suggested keeps away from. The site without them is .bare: somebody who chooses a place knows what is there. */
export function siteOf(k) {
  const bare = bareSite(k); if (!bare) return null;
  const things = thingsOf(k).map(footprint).filter(Boolean); if (!things.length) return bare;
  const key = JSON.stringify(things); if (!bare.full || bare.full.key !== key) bare.full = { ...bare, full: null, lawn: null, things, key, bare };
  return bare.full;
}
function bareSite(k) {
  const d = k._data, plot = plotOf(k); if (!plot) return null;
  const old = sites.get(d); if (old && old.plot === plot) return old;
  const houses = (d.room || []).filter((r) => r.box || r.poly).map(cornersOf), hard = [];
  for (const o of d.object || []) if (/^(mark_(?!grass)|dack_)/.test(o.n)) for (const { p = [], i = [] } of o.d || []) for (let q = 0; q + 2 < i.length; q += 3) {
    const t = [0, 1, 2].map((n) => [p[i[q + n] * 3] / 100, p[i[q + n] * 3 + 2] / 100]);
    if (abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1])) > 1e-6) hard.push(t);
  }
  const site = { data: d, plot, houses, hard }; sites.set(d, site); return site;
}
/** On the plot and outside every building, with room around it. */
export const free = (site, x, z, room = CLEAR) => within(x, z, site.plot) && toEdge(x, z, site.plot) >= room && [site.houses, site.things || []].every((l) => l.every((P) => !within(x, z, P) && toEdge(x, z, P) >= room));

/* Under the outer wall nearest to the pump, where there is a plot outside it. dir: along the wall. */
function byTheWall(site, pump) {
  let best = null;
  for (const P of site.houses) for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [a, b] = P[j], L = hypot(P[i][0] - a, P[i][1] - b); if (L < 0.2) continue;
    const u = (P[i][0] - a) / L, v = (P[i][1] - b) / L;
    for (let n = max(1, ceil(L / 0.5)), s = 0; s <= n; s++) { const wx = a + u * L * s / n, wz = b + v * L * s / n, far = hypot(wx - pump.x, wz - pump.z); if (best && far >= best.far - 1e-6) continue; for (const g of [1, -1]) { const x = wx - v * g * FROM_WALL, z = wz + u * g * FROM_WALL; if (free(site, x, z)) { best = { x, z, far, dir: [u, v] }; break; } } }
  }
  return best;
}
/** The holes, [{ x, z }], or null when the first has no place. More than one: beside each other along the wall, closer together the smaller the plot is. */
export function holesAt(site, g, pump) {
  if (g.x != null) site = site.bare || site;
  const first = g.x == null ? byTheWall(site, pump) : free(site, g.x, g.z) ? { x: g.x, z: g.z, dir: (byTheWall(site, { x: g.x, z: g.z }) || {}).dir || [1, 0] } : null;
  if (!first) return null;
  const [u, v] = first.dir; let out = [];
  for (const gap of [5, 3, 2, 1]) {
    const spots = []; for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) spots.push([abs(a) + abs(b) * 1.5, first.x + (a * u - b * v) * gap, first.z + (a * v + b * u) * gap]);
    out = spots.sort((p, q) => p[0] - q[0]).filter(([, x, z]) => free(site, x, z)).slice(0, g.count).map(([, x, z]) => ({ x, z }));
    if (out.length >= g.count) break;
  }
  return out;
}

/* Which squares of the plot are free grass, as sums, so that a rectangle is one question. */
function lawnOf(site) {
  if (site.lawn) return site.lawn;
  const xs = site.plot.map((q) => q[0]), zs = site.plot.map((q) => q[1]), x0 = min(...xs), z0 = min(...zs), step = max(GRID, (max(...xs) - x0) / 160, (max(...zs) - z0) / 160), n = ceil((max(...xs) - x0) / step) + 1, m = ceil((max(...zs) - z0) / step) + 1, sum = new Int32Array((n + 1) * (m + 1));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const x = x0 + i * step, z = z0 + j * step, ok = free(site, x, z) && !site.hard.some((t) => within(x, z, t) || toEdge(x, z, t) < 0.25);
    sum[(j + 1) * (n + 1) + i + 1] = (ok ? 1 : 0) + sum[j * (n + 1) + i + 1] + sum[(j + 1) * (n + 1) + i] - sum[j * (n + 1) + i];
  }
  return (site.lawn = { x0, z0, step, n, m, all(i0, j0, i1, j1) { if (i0 < 0 || j0 < 0 || i1 >= n || j1 >= m) return false; const w = n + 1; return sum[(j1 + 1) * w + i1 + 1] - sum[j0 * w + i1 + 1] - sum[(j1 + 1) * w + i0] + sum[j0 * w + i0] === (i1 - i0 + 1) * (j1 - j0 + 1); } });
}
/** The loop: the corners [x0, z0, x1, z1] of the largest place under free grass, nearest to the pump or around the chosen point. null: there is none. */
export function loopAt(site, g, pump) {
  if (g.x != null) site = site.bare || site;
  const G = lawnOf(site), at = (i, j) => [G.x0 + i * G.step, G.z0 + j * G.step];
  for (const [a, b] of SIZES) {
    let best = null;
    for (const [w, d] of [[a, b], [b, a]]) {
      const hi = ceil(w / 2 / G.step), hj = ceil(d / 2 / G.step), take = (i, j, far) => { if ((!best || far < best.far - 1e-6) && G.all(i - hi, j - hj, i + hi, j + hj)) { const [x, z] = at(i, j); best = { far, box: [x - w / 2, z - d / 2, x + w / 2, z + d / 2] }; } };
      if (g.x != null) take(round((g.x - G.x0) / G.step), round((g.z - G.z0) / G.step), 0);
      else for (let j = hj; j < G.m - hj; j++) for (let i = hi; i < G.n - hi; i++) { const [x, z] = at(i, j); take(i, j, hypot(x - pump.x, z - pump.z)); }
    }
    if (best) return best.box;
  }
  return null;
}

/** Back and forth inside an outline, [[x, z], …]. From the end nearest to `from`. */
export function snake(P, gap, edge, from) {
  const wide = (i) => max(...P.map((q) => q[i])) - min(...P.map((q) => q[i])), swap = wide(1) > wide(0), Q = swap ? P.map(([x, z]) => [z, x]) : P, z0 = min(...Q.map((q) => q[1])) + edge, z1 = max(...Q.map((q) => q[1])) - edge, out = [];
  const n = max(1, round((z1 - z0) / gap)); if (z1 <= z0) return [];
  for (let k = 0; k <= n; k++) {
    const z = z0 + (z1 - z0) * k / n, hits = [];
    for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) { const [a, b] = Q[i], [c, e] = Q[j]; if ((b > z) !== (e > z)) hits.push(a + (c - a) * (z - b) / (e - b)); }
    hits.sort((a, b) => a - b); let best = null; for (let i = 0; i + 1 < hits.length; i += 2) if (!best || hits[i + 1] - hits[i] > best[1] - best[0]) best = [hits[i], hits[i + 1]];
    if (!best || best[1] - best[0] < 2 * edge + 0.2) continue;
    const row = [[best[0] + edge, z], [best[1] - edge, z]]; out.push(...(out.length % 4 ? row.reverse() : row));
  }
  const l = swap ? out.map(([x, z]) => [z, x]) : out, far = (q) => hypot(q[0] - from.x, q[1] - from.z);
  return l.length && far(l.at(-1)) < far(l[0]) ? l.reverse() : l;
}

/* ---- the picture ---- */
/** How deep the hole is drawn: a hundred metres would leave the picture. The real figure is on the sign and in the text. */
export const shownDepth = (depth) => max(2.5, min(5, (depth || 120) / 40));

/** What one pump draws, in metres, with the heat going forward: { ways: [[[x, y, z], …], …], holes, loop, sign } or null when there is no place. */
export function layout(k, item, { rooms = [], cabinets = [] } = {}) {
  const site = siteOf(k), g = item.ground; if (!site || !g) return null;
  const d = k._data, y0 = (x, z) => groundAt(d, x, z), pump = [item.x, item.y + item.m[2] / 200, item.z], ways = [], down = (x, z) => [x, y0(x, z) - BURIED, z];
  let holes = [], loop = null, sign;
  if (g.kind === "borehole") {
    holes = holesAt(site, g, item); if (!holes) return null;
    for (const q of holes) { q.top = y0(q.x, q.z); q.end = q.top - shownDepth(g.depth); ways.push([[q.x, q.end, q.z], down(q.x, q.z), [item.x, down(q.x, q.z)[1], item.z], pump]); }
    sign = [holes[0].x, holes[0].top + 0.8, holes[0].z];
  } else {
    loop = loopAt(site, g, item); if (!loop) return null;
    const [a, b, c, e] = loop, l = snake([[a, b], [c, b], [c, e], [a, e]], 1, 0.2, item).reverse();
    ways.push([...l.map(([x, z]) => down(x, z)), [item.x, down(...l.at(-1))[1], item.z], pump]); sign = [(a + c) / 2, y0((a + c) / 2, (b + e) / 2) + 0.8, (b + e) / 2];
  }
  const storey = (q) => (roomAt(d.room || [], q.x, q.z, { y: q.y }) || {}).storey || 0, floorY = (q) => { const r = roomAt(d.room || [], q.x, q.z, { y: q.y }); return (r ? floorTop(d, r) : q.y) + 0.05; };
  const from = cabinets.map((c) => ({ ...c, storey: storey(c), mid: [c.x, c.y + c.m[2] / 200, c.z] })), py = floorY(item);
  for (const c of from) ways.push([pump, [item.x, py, item.z], [c.x, py, c.z], c.mid]);
  for (const r of rooms) {
    const y = floorTop(d, r) + 0.03, box = cornersOf(r), mx = box.reduce((s, q) => s + q[0], 0) / box.length, mz = box.reduce((s, q) => s + q[1], 0) / box.length;
    const c = [...from].sort((p, q) => abs(p.storey - (r.storey || 0)) - abs(q.storey - (r.storey || 0)) || hypot(p.x - mx, p.z - mz) - hypot(q.x - mx, q.z - mz))[0], start = c ? c.mid : pump, l = snake(box, 1.2, 0.35, { x: start[0], z: start[2] });
    ways.push(l.length ? [start, [start[0], y, start[2]], ...l.map(([x, z]) => [x, y, z])] : []);
  }
  return { inHome: ways.length - rooms.length, ways: ways.map((w) => w.filter((q, i) => !i || hypot(q[0] - w[i - 1][0], q[1] - w[i - 1][1], q[2] - w[i - 1][2]) > 0.01)), holes, loop, sign };
}

/** Everything as one geometry in the form of the electricity lines. parts: [{ plan, mode, w }] */
export function geometry(parts) {
  const pos = [], next = [], info = [], tint = [], index = [];
  /* A stretch of its own for every straight part: a bend would pinch the band. ends: the width at its two ends, px. */
  const stretch = (a, b, ends, color, speed = NO_FLOW, along = 0) => {
    const n = pos.length / 3, L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), c = new THREE.Color(color);
    for (const [q, o, w, v, s] of [[a, b, ends[0], speed, along], [b, a, ends[1], -speed, along + (speed === NO_FLOW ? 0 : L)]]) for (const side of [-1, 1]) { pos.push(...q); next.push(...o); info.push(side, w, s, v); tint.push(c.r, c.g, c.b); }
    index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3); return along + L;
  };
  const hoop = (x, y, z, r, color) => { for (let i = 0; i < 16; i++) { const q = (a) => [x + r * cos(a * PI / 8), y, z + r * sin(a * PI / 8)]; stretch(q(i), q(i + 1), [2.5, 2.5], color); } };
  for (const { plan } of parts) for (const q of plan.holes) {
    const mid = (q.top + q.end) / 2;   // two hoops with a gap between them: here a part of the depth is left out
    stretch([q.x, q.top, q.z], [q.x, mid + 0.15, q.z], [13, 13], SOIL); stretch([q.x, mid - 0.15, q.z], [q.x, q.end, q.z], [13, 13], SOIL);
    hoop(q.x, q.top + 0.02, q.z, 0.3, RING); hoop(q.x, mid + 0.15, q.z, 0.22, RING); hoop(q.x, mid - 0.15, q.z, 0.22, RING);
  }
  const arrows = [];
  for (const { plan, mode, w } of parts) {
    const works = mode === "heat" || mode === "cool", wide = w == null || !works ? 3.5 : max(3, lineWidth(w)), speed = works ? pace(w ?? 0) : NO_FLOW;
    for (const [n, way] of plan.ways.entries()) {
      const thin = n >= plan.inHome, px = thin ? max(2, wide * 0.6) : wide, gap = thin ? 4.8 : 2.4;   // thinner in the rooms, so that the furniture is still seen
      const p = mode === "cool" ? [...way].reverse() : way; let along = 0, since = gap / 2;
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1], b = p[i], L = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); along = stretch(a, b, [px, px], TINT[mode], speed, along);
        if (!works) continue;
        for (since += L; since >= gap && L >= 0.6; since -= gap) { const s = max(0.3, min(L - 0.3, L - (since - gap))) / L, q = (d) => a.map((v, n) => v + (b[n] - v) * (s + d / L)); arrows.push([q(-0.16), q(0.16), thin ? 11 : 17]); }
      }
    }
  }
  for (const [a, b, foot] of arrows) stretch(a, b, [foot, 0], ARROW);
  const g = new THREE.BufferGeometry(), put = (name, l, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(l, n));
  put("position", pos, 3); put("next", next, 3); put("info", info, 4); put("tint", tint, 3); g.setIndex(index); g.userData = { arrows: arrows.length };
  return g;
}

export class GroundHeat {
  /** fresh: called when what is saved about the rooms has been read. */
  constructor(k, fresh) {
    this.k = k; this.fresh = fresh; this.key = ""; this.signs = []; this.saved = null; this.start = 0;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { size: { value: new THREE.Vector2(1, 1) }, time: { value: 0 }, flow: { value: 0 } } });
    if (k._readOut) Promise.resolve(k._readOut("sg_varme")).then((v) => { this.saved = v; if (!this.over && fresh) fresh(); }, (e) => console.error("windowlit: the heating of the rooms could not be read", e));
  }
  /** Draws every pump with a choice, and gives back the text. preview: only this pump, as it is being edited, without dots. */
  update(h, heating, preview = null) {
    const k = this.k, d = k._data; if (this.over || !k._scen || !d) return "";
    const all = thingsOf(k);
    const pumps = preview ? [preview] : all.filter((f) => f.type === PUMP && validGround(f.ground)), seen = (s) => k._storey == null || s === k._storey;
    const warm = floorRooms(d.room, this.saved), rooms = warm.filter((r) => (r.box || r.poly) && seen(r.storey || 0)), cabinets = all.filter((f) => f.type === CABINET && Array.isArray(f.m) && Number.isFinite(f.y) && seen((roomAt(d.room || [], f.x, f.z, { y: f.y }) || {}).storey || 0));
    const parts = [], words = []; this.storey = k._storey;
    pumps.forEach((f, i) => {
      const st = preview ? { mode: "still", w: null } : groundState(h, f, heating), plan = plotOf(k) && layout(k, f, preview || i ? {} : { rooms, cabinets });   // the way through the home belongs to the first pump: which of them warms which room is not known
      if (plotOf(k)) words.push(groundText(h, f.ground, st, { rooms: warm.map((r) => say(r.nameLabel || r.id)), placed: !!plan }));
      if (plan) parts.push({ plan, ...st, sign: groundName(h, f.ground) });
    });
    const key = parts.length ? JSON.stringify(parts.map((p) => [p.mode, p.w == null ? 0 : [pace(p.w), round(lineWidth(p.w) * 4)], p.plan, p.sign])) : "", moves = parts.some((p) => p.mode === "heat" || p.mode === "cool");
    if (key !== this.key || (key && this.group.parent !== k._scen)) {
      if (moves && this.moved !== parts.map((p) => p.mode).join()) this.start = performance.now();
      this.moved = moves ? parts.map((p) => p.mode).join() : ""; this.key = key; this.draw(parts); if (k._drawNow) k._drawNow();
    }
    this.text = words.join(" "); this.placed = parts.length; return this.text;
  }
  draw(parts) {
    this.clear(); if (!parts.length) return;
    this.group = new THREE.Group(); this.group.name = "ground_heat";
    this.mesh = new THREE.Mesh(geometry(parts), this.mat); this.mesh.name = "ground_heat_pipes"; this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.raycast = () => {}; this.mesh.onBeforeRender = (r) => this.frame(r); this.group.add(this.mesh);
    for (const { plan, sign } of parts) { const s = tagSign(textSign(sign, { width: 320, height: sign.length > 1 ? 150 : 96, scale: 2.6, frame: "#efe4d0" }), "indoor", "ground"); s.position.set(...plan.sign); s.name = "ground_heat_sign"; s.raycast = () => {}; this.group.add(s); }
    this.k._scen.add(this.group);
  }
  /* The dots run for half a minute, as those of the electricity: after that nothing has to be drawn, and the arrows still say which way it goes. */
  frame(r) {
    const u = this.mat.uniforms, now = performance.now(), k = this.k; if (k._storey !== this.storey) { this.storey = k._storey; if (this.fresh) setTimeout(() => { if (!this.over) this.fresh(); }); }
    r.getSize(u.size.value);
    const film = k._flowTime != null, on = !!this.moved && !k._withoutMotion() && now - this.start < FLOW_MS; u.flow.value = this.moved && (on || film) ? 1 : 0;
    if (!on && !film) return;
    u.time.value = (film ? k._flowTime / 2.2 : (now - this.start) / 2200) % 1; if (film || this.waiting) return; this.waiting = true;
    setTimeout(() => { this.waiting = false; if (!this.over && this.group && this.group.parent && k.isConnected) k._drawNow(); }, 45);
  }
  clear() {
    if (!this.group) return; this.mesh.material = []; release(this.group); this.group = null; this.mesh = null;   // the material is kept for the next picture
  }
  stop() { this.over = true; const had = !!this.group; this.clear(); this.mat.dispose(); this.key = ""; if (had && this.k._drawNow) this.k._drawNow(); }
}

/* ---- the box of the pump in Furnish. M: fn/furnish-module.js, u: what is being edited ---- */
const canChoose = (k) => !!plotOf(k);
/** Shows what is chosen while the pump is edited, or takes it away. */
export function preview(M) {
  const u = M.draft, on = u && u.type === PUMP && !!u.ground && !!plotOf(M.k);
  if (!on) { if (M.gh) { M.gh.stop(); M.gh = null; } M.groundPick = false; return; }
  M.gh ||= new GroundHeat(M.k); M.gh.update(M.k._hass, null, u);
}
export function html(M, u) {
  if (u.type !== PUMP || !canChoose(M.k)) return "";
  const g = u.ground, dis = M.saving ? " disabled" : "", num = (f, text, v) => `<label>${esc(say(text))}<input type="number" inputmode="numeric" min="${GROUND_LIMIT[f][0]}" max="${GROUND_LIMIT[f][1]}" step="1" data-f="gh${f}" value="${v ?? ""}"></label>`;
  const arrow = (v, sign, text) => `<button type="button" data-fm="ghmove" data-v="${v}" aria-label="${esc(say(text))}"${dis}>${sign}</button>`;
  return `<fieldset><legend>${esc(say("Heat from the ground"))}</legend>
    <label>${esc(say("Comes from"))}<select data-f="ghkind">${[["", "Not chosen"], ["borehole", "Borehole"], ["loop", "Loop in the ground"]].map(([v, text]) => `<option value="${v}"${v === (g ? g.kind : "") ? " selected" : ""}>${esc(say(text))}</option>`).join("")}</select></label>
    ${!g ? `<p>${esc(say("Nothing is drawn under the ground until you choose."))}</p>` : `${g.kind === "borehole" ? num("count", "Number of boreholes", g.count) + num("depth", "Depth of each (m), if you know it", g.depth) : num("length", "Length of the pipe (m), if you know it", g.length)}
    <p>${M.gh && M.gh.placed ? `${esc(say(g.kind === "borehole" ? "The depth is shortened in the picture. The right figure is on the sign." : "The loop is drawn under the grass on your plot."))} ${esc(say("It is shown when the heat map is on."))}` : `${esc(say(g.kind === "borehole" ? "There is no room for the borehole there, so it is not drawn" : "There is no room for the loop under the grass, so it is not drawn"))}.`}</p>
    <div class="fmk" role="group" aria-label="${esc(say("Move what is in the ground"))}">${arrow("1,0", "↑", "Move away from you")}${arrow("-1,0", "↓", "Move closer to you")}${arrow("0,-1", "←", "Move left")}${arrow("0,1", "→", "Move right")}
      <button type="button" data-fm="ghpick" aria-pressed="${!!M.groundPick}"${dis}>${esc(say("Press the place on the plot"))}</button>${g.x != null ? `<button type="button" data-fm="ghauto"${dis}>${esc(say("Back to the suggested place"))}</button>` : ""}</div>`}</fieldset>`;
}
/** A field has been changed. done: it has been left. */
export function changed(M, f, el, done) {
  const u = M.draft; if (!u || u.type !== PUMP) return;
  if (f === "ghkind") { M.groundPick = false; if (el.value === "borehole") u.ground = { kind: "borehole", count: 1 }; else if (el.value === "loop") u.ground = { kind: "loop" }; else delete u.ground; }
  else if (u.ground) {
    const name = f.slice(2), [low, high] = GROUND_LIMIT[name], v = Number(el.value), ok = el.value !== "" && Number.isInteger(v) && v >= low && v <= high;
    if (ok) u.ground[name] = v; else if (name !== "count" && el.value === "") delete u.ground[name]; else if (done) M.notify(say("Write a whole number from {a} to {b}.", { a: low, b: high })); else return;
  }
  if (done || f === "ghkind") M.draw(); else preview(M);
}
/* Where it is now: the first hole, or the middle of the loop. */
function placeNow(M, u) {
  const p = layout(M.k, u); if (!p) return u.ground.x != null ? u.ground : u;
  return p.loop ? { x: (p.loop[0] + p.loop[2]) / 2, z: (p.loop[1] + p.loop[3]) / 2 } : p.holes[0];
}
function moveTo(M, u, x, z) {
  const now = { ...u.ground, x: round(x * 100) / 100, z: round(z * 100) / 100 };
  if (!layout(M.k, { ...u, ground: now })) { M.notify(say(now.kind === "loop" ? "The loop must lie under grass, on the plot and not under the house." : "The borehole must be on the plot and not under the house.")); return false; }
  u.ground = now; M.draw(); M.notify(say("Moved. Nothing is saved until you press Save.")); return true;
}
export function click(M, a, b) {
  const u = M.draft, k = M.k; if (!u || u.type !== PUMP || !u.ground || M.saving) return;
  if (a === "ghpick") { M.groundPick = !M.groundPick; M.draw(); return M.notify(say(M.groundPick ? "Press the plot where it should be." : "Now a press works as before again.")); }
  if (a === "ghauto") { delete u.ground.x; delete u.ground.z; M.draw(); return M.notify(say("Back at the suggested place.")); }
  if (a !== "ghmove") return;
  const [forward, right] = b.dataset.v.split(",").map(Number), f = k._finAimDir("forward"), p = placeNow(M, u); let dx = f.x * forward - f.z * right, dz = f.z * forward + f.x * right;
  // The loop lies in the squares of the lawn: a step is at least one of them, straight along the plot, or it would stay where it is.
  const step = u.ground.kind === "loop" ? max(1, lawnOf(siteOf(k)).step) : 0.5; if (u.ground.kind === "loop") abs(dx) > abs(dz) ? ((dx = Math.sign(dx)), (dz = 0)) : ((dz = Math.sign(dz)), (dx = 0));
  moveTo(M, u, p.x + dx * step, p.z + dz * step);
}
/** A press in the picture while the place is being chosen. true: it was taken. */
export function press(M, e) {
  const u = M.draft; if (!M.groundPick || !u || u.type !== PUMP || !u.ground) return false;
  const p = M.k._groundPoint(e); if (!p) { M.notify(say("Press the ground.")); return true; }
  M.groundPick = false; if (!moveTo(M, u, p.x, p.z)) M.groundPick = true; return true;
}
