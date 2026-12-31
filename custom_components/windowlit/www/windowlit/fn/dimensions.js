// What the home measures: each room between its walls, each building over its outer walls, and outdoors the decks, the sides of the plot and the way from a building to its boundary. The only place that works it out; the measures in 3D and the drawing to save both ask here.
// A room in the drawing goes to the middle of its walls, or to where two open rooms meet. Here its sides are moved to the face of the wall, so the numbers are those of a tape measure. Metres; nothing is saved.
import { floorArea, partsOf, ringOf } from "./floor-holes.js";
import { number } from "../overview.js";
import { inMiles } from "./home-units.js";
import { groundAt, within } from "./ground-height.js";
import { groundStorey } from "./storey-name.js";

const WALL = /^(vagg|wall)/, SPOTS = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92], INWARD = 0.4, PAST = 0.15, OUTWARD = 0.7;
const middle = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };
export const ringArea = (P) => Math.abs(P.reduce((s, [a, b], i) => { const [c, d] = P[(i + 1) % P.length]; return s + a * d - c * b; }, 0)) / 2;
export const outlineOf = (r) => { const b = r.box, P = r.whole || r.poly && r.poly.length > 2 ? r.whole || r.poly : [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; return P.filter(([x, z], i) => { const [c, d] = P[(i + 1) % P.length]; return Math.hypot(c - x, d - z) > 0.02; }); };

/** Every wall between y0 and y1 seen from above, as the lines of its sides: [x, z, x, z]. */
export function wallLines(d, y0, y1) {
  const out = [];
  for (const o of d.object || []) if (WALL.test(o.n || "")) for (const { p, i } of o.d || []) {
    if (!p || !i) continue; let lo = Infinity, hi = -Infinity; for (let q = 1; q < p.length; q += 3) { lo = Math.min(lo, p[q]); hi = Math.max(hi, p[q]); }
    if (hi / 100 < y0 || lo / 100 > y1) continue;
    for (let q = 0; q < i.length; q += 3) for (const [s, t] of [[0, 1], [1, 2], [2, 0]]) { const a = i[q + s] * 3, b = i[q + t] * 3; if (Math.hypot(p[a] - p[b], p[a + 2] - p[b + 2]) > 0.5) out.push([p[a] / 100, p[a + 2] / 100, p[b] / 100, p[b + 2] / 100]); }
  }
  return out;
}
/** How far from the line a–b its wall reaches in the direction n, from least to most: the usual one of several places along the line. null where there is no wall. */
function reach(lines, a, b, n, least, most) {
  const x0 = Math.min(a[0], b[0]) - 1, x1 = Math.max(a[0], b[0]) + 1, z0 = Math.min(a[1], b[1]) - 1, z1 = Math.max(a[1], b[1]) + 1, found = [];
  const near = lines.filter(([x, z, c, d]) => Math.max(x, c) > x0 && Math.min(x, c) < x1 && Math.max(z, d) > z0 && Math.min(z, d) < z1);
  for (const s of SPOTS) {
    const px = a[0] + (b[0] - a[0]) * s, pz = a[1] + (b[1] - a[1]) * s; let best = null;
    for (const [x, z, c, d] of near) {
      const ex = c - x, ez = d - z, D = n[0] * ez - n[1] * ex; if (Math.abs(D) < 1e-6) continue;
      const t = ((x - px) * ez - (z - pz) * ex) / D, u = ((x - px) * n[1] - (z - pz) * n[0]) / D;
      if (u >= -1e-6 && u <= 1 + 1e-6 && t >= least && t <= most && (best == null || t > best)) best = t;
    }
    if (best != null) found.push(best);
  }
  return found.length * 3 >= SPOTS.length ? middle(found) : null;
}
const turnOf = (P) => Math.sign(P.reduce((q, [a, b], i) => { const [c, e] = P[(i + 1) % P.length]; return q + a * e - c * b; }, 0)) || 1;
/** An outline with each of its sides moved: by(a, b, n, l) says how far in the direction n, which points inwards. */
function moved(P, by) {
  const s = turnOf(P), side = P.map((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * s, (b[0] - a[0]) / l * s]; return { n, c: n[0] * a[0] + n[1] * a[1] + by(a, b, n, l) }; });
  return P.map((p, i) => {
    const a = side[(i + P.length - 1) % P.length], b = side[i], D = a.n[0] * b.n[1] - a.n[1] * b.n[0];
    if (Math.abs(D) < 0.05) { const t = b.c - b.n[0] * p[0] - b.n[1] * p[1]; return [p[0] + b.n[0] * t, p[1] + b.n[1] * t]; }
    return [(a.c * b.n[1] - b.c * a.n[1]) / D, (a.n[0] * b.c - b.n[0] * a.c) / D];
  });
}
/** The outline of a room moved to the faces of its walls. */
export const clearOutline = (P, lines) => moved(P, (a, b, n, l) => reach(lines, a, b, n, -PAST, Math.min(INWARD, ringArea(P) / l / 3)) ?? 0);
/** Which way a building lies: the direction of its longest walls, within a quarter of a turn. */
function wayOf(rings) {
  const by = new Map();
  for (const P of rings) P.forEach(([a, b], i) => { const [c, d] = P[(i + 1) % P.length], w = ((Math.atan2(d - b, c - a) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2), key = Math.round(w / (Math.PI / 180)) % 90, was = by.get(key) || { l: 0, w: key ? w : 0 }; was.l += Math.hypot(c - a, d - b); by.set(key, was); });
  return [...by.values()].sort((a, b) => b.l - a.l)[0]?.w || 0;
}
const extent = (P, x) => { const v = P.map((p) => p[0] * x[0] + p[1] * x[1]); return [Math.min(...v), Math.max(...v)]; };

const STEP = 0.6, SHORT = 1, BEND = 30, SAME = 0.007, TOUCH = 0.05;   // metres: a deck narrower than this is a step; the shortest side of a plot with a measure; degrees: a corner that may be part of a curve; metres: a point this near a line is on it; a wall this near the boundary stands on it
const next = (P, i, n = 1) => P[(i + n + P.length) % P.length], apart = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** The way from the point p to the line a–b, and where on it: [metres, x, z]. */
function toLine(p, a, b) { const x = b[0] - a[0], z = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * z) / (x * x + z * z || 1))), q = [a[0] + x * t, a[1] + z * t]; return [apart(p, q), ...q]; }
/** An outline without the points that lie on a straight side. */
function corners(P) {
  const out = P.filter((p, i) => apart(p, next(P, i)) > 0.02);
  for (let i = 0; i < out.length && out.length > 3;) if (toLine(out[i], next(out, i, -1), next(out, i))[0] < SAME) { out.splice(i, 1); i = Math.max(0, i - 1); } else i++;
  return out;
}
/** The outline of the top of a thing: the edges that only one of its triangles has. null when they are not one outline, as between loose boards. */
function topOutline(o) {
  let top = -Infinity; for (const { p, i } of o.d || []) if (p && i) for (let q = 1; q < p.length; q += 3) top = Math.max(top, p[q]);
  const edges = new Map(), at = new Map(), ways = new Map(), rings = [], key = (p, a) => { const k = `${Math.round(p[a] * 10)},${Math.round(p[a + 2] * 10)}`; at.set(k, [p[a] / 100, p[a + 2] / 100]); return k; };
  for (const { p, i } of o.d || []) if (p && i) for (let q = 0; q < i.length; q += 3) {
    const v = [i[q] * 3, i[q + 1] * 3, i[q + 2] * 3]; if (v.some((a) => top - p[a + 1] > 0.5)) continue;
    const k = v.map((a) => key(p, a)); if (new Set(k).size < 3) continue; for (let n = 0; n < 3; n++) { const e = [k[n], k[(n + 1) % 3]].sort().join(" "); edges.set(e, (edges.get(e) || 0) + 1); }
  }
  for (const [e, n] of edges) { if (n > 2) return null; if (n === 1) { const [a, b] = e.split(" "); for (const [s, t] of [[a, b], [b, a]]) ways.set(s, [...(ways.get(s) || []), t]); } }
  if (!ways.size || [...ways.values()].some((w) => w.length !== 2)) return null;
  for (const left = new Set(ways.keys()); left.size;) { const ring = []; for (let k = left.values().next().value; k; k = ways.get(k).find((n) => left.has(n))) { left.delete(k); ring.push(at.get(k)); } rings.push(ring); }
  rings.sort((a, b) => ringArea(b) - ringArea(a)); return rings.slice(1).every((r) => r.every((p) => within(...p, rings[0]))) ? { ring: rings[0], y: top / 100 } : null;   // a hole for a tree changes nothing
}
/** The straight sides of an outline: { a, b, m, n }, n pointing out. The small pieces a curve is drawn with are no sides. */
function straightSides(P) {
  const s = turnOf(P), bend = P.map((p, i) => { const a = next(P, i, -1), b = next(P, i), t = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]); return (Math.atan2(Math.sin(t), Math.cos(t)) * 180) / Math.PI; });
  const long = P.map((p, i) => apart(p, next(P, i))), run = bend.map((v, i) => [v, next(bend, i), next(bend, i, 2)].every((w) => Math.abs(w) < BEND && w * v > 0)), curved = run.map((v, i) => v || next(run, i, -1) || next(run, i, -2)), out = [];   // three gentle corners in a row the same way are a curve
  P.forEach((a, i) => { const b = next(P, i), m = long[i]; if (!(curved[i] || next(curved, i)) || m > 2.5 * Math.min(next(long, i, -1), next(long, i))) out.push({ a, b, m, n: [(b[1] - a[1]) / m * s, -(b[0] - a[0]) / m * s] }); });
  return out;
}
/** A deck: length and width when all its corners are square, the way across when it is round, otherwise each straight side for itself. */
function deckOf(id, { ring, y }) {
  const P = corners(ring), way = wayOf([P]), x = [Math.cos(way), Math.sin(way)], z = [-Math.sin(way), Math.cos(way)], [a, b] = extent(P, x), [c, e] = extent(P, z), out = { id, y, ring: P };
  if (P.every((p, i) => { const q = next(P, i), v = [q[0] - p[0], q[1] - p[1]]; return Math.min(Math.abs(v[0] * x[0] + v[1] * x[1]), Math.abs(v[0] * z[0] + v[1] * z[1])) < Math.max(0.02, apart(p, q) * 0.01); })) return Math.min(b - a, e - c) < STEP ? null : { ...out, w: b - a, d: e - c, box: [a, c, b, e], x, z };
  const mean = (v) => v.reduce((q, w) => q + w, 0) / v.length, mid = [0, 1].map((n) => mean(P.map((p) => p[n]))), r = P.map((p) => apart(p, mid)), far = mean(r);
  if (P.length > 11 && r.every((v) => Math.abs(v - far) < 0.01 + far * 0.01)) return far * 2 < STEP ? null : { ...out, round: far * 2, mid };
  const sides = straightSides(P).filter((s) => s.m >= STEP); return ringArea(P) / Math.max(b - a, e - c) < STEP || !sides.length ? null : { ...out, sides };
}
function decksOf(data) {
  const all = (data.object || []).filter((o) => /^dack_/.test(o.n || "")).map((o) => [o.n, topOutline(o)]).filter((o) => o[1]);
  const on = ([n, t]) => all.some(([m]) => n.startsWith(`${m}_`)) && all.some(([m, s]) => m !== n && within(...[0, 1].map((k) => t.ring.reduce((q, p) => q + p[k], 0) / t.ring.length), s.ring));   // what stands on a deck has the name of a deck first
  return all.filter((o) => !on(o)).map(([n, t]) => deckOf(n.slice(5), t)).filter(Boolean);
}
/** The outline of each room of a building moved to the outer face of the walls; between two rooms the line of the drawing holds. */
function outerRings(data, rooms) {
  const lines = new Map(); for (const r of rooms) { const y = r.y || 0; if (!lines.has(y)) lines.set(y, wallLines(data, y + 0.05, y + (r.ceilHeight || data.ceilHeight || 2.4) - 0.05)); }
  const flat = rooms.map((r) => [r.y || 0, outlineOf(r)]);
  return flat.map(([y, P]) => { const beside = (a, b, n) => SPOTS.every((s) => { const x = a[0] + (b[0] - a[0]) * s - n[0] * 0.3, z = a[1] + (b[1] - a[1]) * s - n[1] * 0.3; return flat.some(([v, Q]) => v === y && Q !== P && within(x, z, Q)); });
    return moved(P, (a, b, n) => (beside(a, b, n) ? 0 : -Math.max(0, reach(lines.get(y), a, b, [-n[0], -n[1]], -PAST, OUTWARD) ?? 0))); });
}
const crosses = (a, b, c, d) => { const w = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return w(a, b, c) * w(a, b, d) < 0 && w(c, d, a) * w(c, d, b) < 0; };
/** The shortest way from a building to the boundary: { m, a, b }, a at the wall. null when the building is not inside it, or stands on it. */
function shortest(rings, plot) {
  if (!rings.length || rings.some((R) => R.some((p) => !within(...p, plot)) || plot.some((p) => within(...p, R)))) return null; let best = null;
  for (const R of rings) for (let i = 0; i < R.length; i++) for (let j = 0; j < plot.length; j++) {
    const a = R[i], b = next(R, i), c = plot[j], d = next(plot, j); if (crosses(a, b, c, d)) return null;
    const ways = [...[a, b].map((p) => { const [m, ...q] = toLine(p, c, d); return { m, a: p, b: q }; }), ...[c, d].map((p) => { const [m, ...q] = toLine(p, a, b); return { m, a: q, b: p }; })].sort((s, t) => s.m - t.m), m = ways[0].m; let way = ways[0], long = 0;
    for (const t of ways) if (t.m - m < SAME && apart(way.a, t.a) > long) long = apart(ways[0].a, t.a), way = { m, a: [0, 1].map((k) => (ways[0].a[k] + t.a[k]) / 2), b: [0, 1].map((k) => (ways[0].b[k] + t.b[k]) / 2) };   // a wall along the boundary: from its middle
    if (!best || m < best.m - SAME || m < best.m + SAME && long > best.long) best = { ...way, long };
  }
  return best && best.m > TOUCH ? { m: best.m, a: best.a, b: best.b } : null;
}
/** The plot, when one is drawn: its straight sides, and from each building the shortest way to the boundary. rough: nobody has said that it was measured or taken from a map. */
function plotOf(data, all) {
  const drawn = data.plotBoundary; if (!Array.isArray(drawn) || drawn.length < 3 || data.type === "apartment") return null;
  const ring = corners(drawn); if (ring.length < 3 || ringArea(ring) < 1) return null; const by = new Map();
  for (const r of all) if ((r.storey || 0) >= 0 && !r.outdoor) by.set(r.body || "", [...(by.get(r.body || "") || []), r]);
  const up = (p) => [...p, groundAt(data, ...p)], gaps = [...by].map(([body, rooms]) => ({ body, ...shortest(outerRings(data, rooms), ring) })).filter((g) => g.m).map((g) => ({ ...g, a: up(g.a), b: up(g.b) }));
  return { ring, rough: !(data.plotBoundary_measured === true || data.plotBoundary_sources?.length), sides: straightSides(ring).filter((s) => s.m >= SHORT).map((s) => ({ ...s, a: up(s.a), b: up(s.b) })), gaps };
}

/** The rooms and buildings on one floor. A room: { id, name, y, ring, area, w, d, x, z }, a building: { id, name, y, w, d, corners (four, in order), x, z }. x and z are the directions w and d are measured in.
    Outdoors, with the floor at the ground: decks, and plot or null. */
export function dimensionsOf(data, storey) {
  const all = (data?.room || []).filter((r) => r.box), level = storey ?? groundStorey(data), here = all.filter((r) => (r.storey || 0) === level); if (!here.length) return { storey: level, rooms: [], bodies: [], decks: [], plot: null };
  const y = Math.min(...here.map((r) => r.y || 0)), lines = wallLines(data, y + 0.05, y + Math.min(...here.map((r) => r.ceilHeight || data.ceilHeight || 2.4)) - 0.05), groups = new Map(), rooms = [], bodies = [];
  for (const r of here) { const id = r.body || ""; if (!groups.has(id)) groups.set(id, []); groups.get(id).push(r); }
  for (const [id, list] of groups) {
    const rings = list.map(outlineOf), way = wayOf(rings), x = [Math.cos(way), Math.sin(way)], z = [-Math.sin(way), Math.cos(way)];
    list.forEach((r, i) => { const ring = clearOutline(rings[i], lines), [a, b] = extent(ring, x), [c, e] = extent(ring, z); const floor = r.holes && { storey: 1, p: ring, holes: r.holes.map((p) => ({ p })) };   // a hole in the floor (floor-holes.js) takes from the area, not from the walls
      rooms.push({ id: r.id, name: r.nameLabel || r.id, y: r.y || 0, body: id, ring, ...(floor ? { floor: ringOf(floor), loops: partsOf(floor).flatMap((q) => [q.p, ...q.holes]) } : {}), area: floor ? floorArea(floor) : ringArea(ring), w: b - a, d: e - c, box: [a, c, b, e], x, z }); });
    const [a, b] = extent(rings.flat(), x), [c, e] = extent(rings.flat(), z), out = { [-1]: {}, 1: {} };
    for (const [n, at, k] of [[x, a, -1], [x, b, 1], [z, c, -1], [z, e, 1]]) {   // the outer face: the rooms that lie at this side of the building tell it, the longest of them first
      const v = [n[0] * k, n[1] * k], sides = rings.flatMap((P) => P.map((p, i) => [p, P[(i + 1) % P.length]])).filter((s) => s.every((p) => Math.abs(p[0] * n[0] + p[1] * n[1] - at) < 0.05)).sort((s, t) => Math.hypot(t[1][0] - t[0][0], t[1][1] - t[0][1]) - Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]));
      let t = null; for (const s of sides) if ((t = reach(lines, s[0], s[1], v, -PAST, OUTWARD)) != null) break;
      out[k][n === x ? "x" : "z"] = at + k * Math.max(0, t ?? 0);
    }
    const box = [out[-1].x, out[-1].z, out[1].x, out[1].z], at = (u, v) => [x[0] * u + z[0] * v, x[1] * u + z[1] * v];
    bodies.push({ id, name: (data.bodyList || []).find((k) => k.id === id)?.nameLabel || "", y, w: box[2] - box[0], d: box[3] - box[1], box, x, z, corners: [at(box[0], box[1]), at(box[2], box[1]), at(box[2], box[3]), at(box[0], box[3])] });
  }
  const ground = level === groundStorey(data);
  return { storey: level, rooms, bodies, decks: ground ? decksOf(data) : [], plot: ground ? plotOf(data, all) : null };
}

/** Where the measures over the buildings go, in the print and in the drawing tool: below and to the left, or on the other side where another building is in the way. [body, 1 for the width and 0 for the depth, 1 for the far side]. */
export function outsideSides(bodies) {
  const free = (b, axis, side) => { const [f, t] = axis ? [b.box[0], b.box[2]] : [b.box[1], b.box[3]], at = axis ? b.box[side ? 3 : 1] : b.box[side ? 2 : 0]; return !bodies.some((c) => {
    if (c === b) return false; const u = c.corners.map((p) => p[0] * b.x[0] + p[1] * b.x[1]), v = c.corners.map((p) => p[0] * b.z[0] + p[1] * b.z[1]), [along, across] = axis ? [u, v] : [v, u];
    return Math.min(t, Math.max(...along)) - Math.max(f, Math.min(...along)) > 0.5 && (side ? Math.max(...across) > at + 0.3 : Math.min(...across) < at - 0.3); }); };
  return bodies.flatMap((b) => [1, 0].map((axis) => [b, axis, [1, 0].map((q) => (axis ? q : 1 - q)).find((q) => free(b, axis, q))])).filter((s) => s[2] !== undefined);
}

/** A home that measures in miles has its rooms in feet and inches. */
export const inFeet = inMiles;
/** rough: to a tenth of a metre, or half a foot. */
export function lengthText(h, m, rough = false) { if (!inFeet(h)) return `${number(m, rough ? 1 : 2)} m`; const t = rough ? Math.round(m / 0.1524) * 6 : Math.round(m / 0.0254); return `${Math.floor(t / 12)}′ ${t % 12}″`; }
export const areaText = (h, a) => (inFeet(h) ? `${number(a / 0.09290304, 0)} ft²` : `${number(a, 1)} m²`);
