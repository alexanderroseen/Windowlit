/* A sink for a worktop goes down into the worktop under it. The hole is cut each time the things are laid out (layerOn in kit.js), in copies of the worktop and of the cabinet below:
   when the sink is moved, hidden or removed there is no hole left. Where no worktop carries the sink it lies on top, as it always has. */

const { abs, cos, sin, min, max, PI } = Math;

/** How deep a bowl is, in metres. */
export const DEPTH = 0.16;
/** Where the bowls are, seen from the front: [left, right, front, back] in metres. The drawings in home-templates-kitchen.js have their rims around them. */
export const BOWLS = {
  insetSink: (b, d) => { const x1 = b - 0.03, x2 = x1 - b * 0.42, x3 = x2 - 0.03, x4 = x3 - b * 0.18; return [[x2, x1, d * 0.09, d * 0.81], [x4, x3, d * 0.09, d * 0.81]]; },
  doubleInsetSink: (b, d) => { const g = min(0.035, b * 0.05), m = b / 2, w1 = min(0.04, d * 0.09), w2 = d - min(0.085, d * 0.18); return [[g, m - g / 2, w1, w2], [m + g / 2, b - g, w1, w2]]; },
};
const HOUSE = /^(vagg|golv|tak|mark|ground_plot|fonster|altandorr|dorr|ytterdorr|garageport|glas|lampa_|takarm_|armatur_|dack_|zb_|ent_)/;   // never cut and never a worktop
const EDGE = 0.2, UNDER = 0.4;   // cm: how much wider and deeper than the bowl the hole is. The rim covers it from above.

const originals = new WeakMap(), boxes = new WeakMap();
/** The thing as it was before a sink was let into it. */
export const whole = (o) => originals.get(o) || o;

function box(o) {
  let r = boxes.get(o); if (r) return r;
  r = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const { p } of o.d || []) for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < r[k]) r[k] = p[i]; if (p[i] > r[k + 3]) r[k + 3] = p[i]; }
  boxes.set(o, r); return r;
}
const inside = (a, b, c, x, z) => {
  const s = [[a, b], [b, c], [c, a]].map(([p, q]) => (q[0] - p[0]) * (z - p[2]) - (q[2] - p[2]) * (x - p[0]));
  return s.every((v) => v >= -1e-6) || s.every((v) => v <= 1e-6);
};
/* Does the thing have a level face under the point, where the sink lies? */
function carries(o, [x, z], top) {
  const r = box(o); if (x < r[0] || x > r[3] || z < r[2] || z > r[5] || r[4] < top - 2) return false;
  for (const { p, i } of o.d) for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => p.slice(i[t + k] * 3, i[t + k] * 3 + 3));
    if ([a, b, c].every((q) => q[1] > top - 2 && q[1] < top + 1) && abs(a[1] - b[1]) + abs(a[1] - c[1]) < 0.05 && abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) > 1e-6 && inside(a, b, c, x, z)) return true;
  }
  return false;
}
/* What is left of a face outside a box, given as planes [x, y, z, least]. The same face comes back when the box does not reach it. */
function outside(face, planes) {
  let rest = face; const kept = [];
  for (const [nx, ny, nz, least] of planes) {
    const far = rest.map(([x, y, z]) => x * nx + y * ny + z * nz - least);
    if (far.every((v) => v <= 1e-6)) return [face]; if (far.every((v) => v >= -1e-6)) continue;
    const on = [], off = [];
    rest.forEach((v, j) => {
      const k = (j + 1) % rest.length, s = far[j], e = far[k]; if (s >= -1e-6) on.push(v); if (s <= 1e-6) off.push(v);
      if ((s > 1e-6 && e < -1e-6) || (s < -1e-6 && e > 1e-6)) { const q = v.map((x, l) => x + (rest[k][l] - x) * s / (s - e)); on.push(q); off.push(q); }
    });
    if (off.length > 2) kept.push(off); rest = on;
  }
  return kept;
}
function cut(part, holes) {
  const p = [], i = []; let changed = false;
  for (let t = 0; t < part.i.length; t += 3) {
    const face = [0, 1, 2].map((k) => part.p.slice(part.i[t + k] * 3, part.i[t + k] * 3 + 3)); let left = [face];
    for (const h of holes) left = left.flatMap((q) => outside(q, h));
    if (left.length !== 1 || left[0] !== face) changed = true;
    for (const q of left) { const n = p.length / 3; for (const v of q) p.push(...v); for (let k = 2; k < q.length; k++) i.push(n, n + k - 1, n + k); }
  }
  return changed ? { ...part, p, i } : part;
}

/** Lets every sink in items down into what it lies on. objects: the list of the layer, changed in place. floorAt(item) = the height of the floor in metres, draw(id, item) = the thing drawn anew.
 *  Returns where the holes are: { id, on, m, top, depth, at, rings } in metres, for the one that takes the sink in the hand (lids). */
export function insetSinks(objects, items, floorAt, draw) {
  const out = [], sinks = new Set(Object.keys(items).filter((id) => BOWLS[items[id]?.type]));
  if (!sinks.size) return out;
  const others = objects.map((o, k) => k).filter((k) => !sinks.has(objects[k].n) && !HOUSE.test(objects[k].n || "") && objects[k].d?.length);
  for (const id of sinks) {
    const at = objects.findIndex((o) => o.n === id), f = items[id]; if (at < 0) continue;
    const [b, d] = f.m.map((v) => v / 100), top = box(objects[at])[1], depth = min(DEPTH, top / 100 - floorAt(f) - 0.06); if (!(depth >= 0.05)) continue;
    const v = (f.aimDir || 0) * PI / 180, c = cos(v), s = sin(v), P = (u, w) => { const x = u - b / 2, z = d / 2 - w; return [100 * (f.x + x * c + z * s), 100 * (f.z - x * s + z * c)]; };
    const bowls = BOWLS[f.type](b, d), ring = ([u1, u2, w1, w2], e = 0) => [[u1 - e, w1 - e], [u2 + e, w1 - e], [u2 + e, w2 + e], [u1 - e, w2 + e]].map((q) => P(...q)); if (bowls.some(([u1, u2, w1, w2]) => u2 - u1 < 0.06 || w2 - w1 < 0.06 || u1 < 0)) continue;
    const corners = bowls.flatMap((q) => ring(q, EDGE / 100)), under = corners.map((q) => others.find((k) => carries(objects[k], q, top))); if (under.includes(undefined)) continue;   // part of a bowl is beside the worktop
    const low = top - depth * 100 - UNDER, [ax, az] = [[c, -s], [s, c]], holes = bowls.map((q) => {
      const r = ring(q, EDGE / 100), side = ([x, z], g) => { const l = r.map((e) => e[0] * x + e[1] * z); return g > 0 ? [x, 0, z, min(...l)] : [-x, 0, -z, -max(...l)]; };
      return [side(ax, 1), side(ax, -1), side(az, 1), side(az, -1), [0, 1, 0, low], [0, -1, 0, -top - 1.2]];
    });
    const X = corners.map((q) => q[0]), Z = corners.map((q) => q[1]);
    for (const k of others) {
      const o = objects[k], r = box(o); if (r[3] < min(...X) || r[0] > max(...X) || r[5] < min(...Z) || r[2] > max(...Z) || r[4] < low || r[1] > top - 0.5) continue;
      const parts = o.d.map((q) => cut(q, holes)); if (parts.every((q, j) => q === o.d[j])) continue;
      const fresh = { ...o, d: parts.filter((q) => q.i.length) }; originals.set(fresh, whole(o)); objects[k] = fresh;
    }
    const on = objects[under[0]], face = whole(on).d.find((q) => q.p.some((y, j) => j % 3 === 1 && abs(y - box(whole(on))[4]) < 0.05));
    const sunk = { ...objects[at], d: draw(id, { ...f, sunk: depth }).d }; originals.set(sunk, whole(objects[at])); objects[at] = sunk;
    out.push({ id, on: on.n, m: face?.m, top: top / 100, depth, at: placeOf(f), rings: bowls.map((q) => ring(q, EDGE / 100).map((e) => e.map((n) => n / 100))) });
  }
  return out;
}
const placeOf = (f) => [f.x, f.z, f.aimDir || 0, ...f.m].map((v) => Math.round(v * 1000) / 1000).join();

/** The sink in the hand: { sunk } while it stands where its hole is, otherwise { lids }, the holes to cover until it is saved. */
export function inHand(d, u) {
  const own = (d?.sunkIn || []).filter((q) => q.id === u.id || q.id === u.replaces); if (!own.length) return {};
  return own[0].at === placeOf(u) && abs(own[0].top - u.y) < 0.02 && BOWLS[u.type] ? { sunk: own[0].depth } : { lids: own };
}
