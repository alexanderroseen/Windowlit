// What the home measures: each room between its walls, and each building over its outer walls. The only place that works it out; the measures in 3D and the drawing to save both ask here.
// A room in the drawing goes to the middle of its walls, or to where two open rooms meet. Here its sides are moved to the face of the wall, so the numbers are those of a tape measure. Metres; nothing is saved.
import { number } from "../overview.js";

const WALL = /^(vagg|wall)/, SPOTS = [0.08, 0.2, 0.32, 0.44, 0.56, 0.68, 0.8, 0.92], INWARD = 0.4, PAST = 0.15, OUTWARD = 0.7;
const middle = (l) => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };
export const ringArea = (P) => Math.abs(P.reduce((s, [a, b], i) => { const [c, d] = P[(i + 1) % P.length]; return s + a * d - c * b; }, 0)) / 2;
export const outlineOf = (r) => { const b = r.box, P = r.poly && r.poly.length > 2 ? r.poly : [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; return P.filter(([x, z], i) => { const [c, d] = P[(i + 1) % P.length]; return Math.hypot(c - x, d - z) > 0.02; }); };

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
/** The outline of a room moved to the faces of its walls. */
export function clearOutline(P, lines) {
  const s = turnOf(P), side = P.map((a, i) => { const b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l * s, (b[0] - a[0]) / l * s], t = reach(lines, a, b, n, -PAST, Math.min(INWARD, ringArea(P) / l / 3)) ?? 0; return { n, c: n[0] * a[0] + n[1] * a[1] + t }; });
  return P.map((p, i) => {
    const a = side[(i + P.length - 1) % P.length], b = side[i], D = a.n[0] * b.n[1] - a.n[1] * b.n[0];
    if (Math.abs(D) < 0.05) { const t = b.c - b.n[0] * p[0] - b.n[1] * p[1]; return [p[0] + b.n[0] * t, p[1] + b.n[1] * t]; }
    return [(a.c * b.n[1] - b.c * a.n[1]) / D, (a.n[0] * b.c - b.n[0] * a.c) / D];
  });
}
/** Which way a building lies: the direction of its longest walls, within a quarter of a turn. */
function wayOf(rings) {
  const by = new Map();
  for (const P of rings) P.forEach(([a, b], i) => { const [c, d] = P[(i + 1) % P.length], w = ((Math.atan2(d - b, c - a) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2), key = Math.round(w / (Math.PI / 180)) % 90, was = by.get(key) || { l: 0, w: key ? w : 0 }; was.l += Math.hypot(c - a, d - b); by.set(key, was); });
  return [...by.values()].sort((a, b) => b.l - a.l)[0]?.w || 0;
}
const extent = (P, x) => { const v = P.map((p) => p[0] * x[0] + p[1] * x[1]); return [Math.min(...v), Math.max(...v)]; };

/** The rooms and buildings on one floor. A room: { id, name, y, ring, area, w, d, x, z }, a building: { id, name, y, w, d, corners (four, in order), x, z }. x and z are the directions w and d are measured in. */
export function dimensionsOf(data, storey) {
  const all = (data?.room || []).filter((r) => r.box), level = storey ?? Math.min(...all.map((r) => r.storey || 0)), here = all.filter((r) => (r.storey || 0) === level); if (!here.length) return { storey: level, rooms: [], bodies: [] };
  const y = Math.min(...here.map((r) => r.y || 0)), lines = wallLines(data, y + 0.05, y + Math.min(...here.map((r) => r.ceilHeight || data.ceilHeight || 2.4)) - 0.05), groups = new Map(), rooms = [], bodies = [];
  for (const r of here) { const id = r.body || ""; if (!groups.has(id)) groups.set(id, []); groups.get(id).push(r); }
  for (const [id, list] of groups) {
    const rings = list.map(outlineOf), way = wayOf(rings), x = [Math.cos(way), Math.sin(way)], z = [-Math.sin(way), Math.cos(way)];
    list.forEach((r, i) => { const ring = clearOutline(rings[i], lines), [a, b] = extent(ring, x), [c, e] = extent(ring, z); rooms.push({ id: r.id, name: r.nameLabel || r.id, y: r.y || 0, body: id, ring, area: ringArea(ring), w: b - a, d: e - c, box: [a, c, b, e], x, z }); });
    const [a, b] = extent(rings.flat(), x), [c, e] = extent(rings.flat(), z), out = { [-1]: {}, 1: {} };
    for (const [n, at, k] of [[x, a, -1], [x, b, 1], [z, c, -1], [z, e, 1]]) {   // the outer face: the rooms that lie at this side of the building tell it, the longest of them first
      const v = [n[0] * k, n[1] * k], sides = rings.flatMap((P) => P.map((p, i) => [p, P[(i + 1) % P.length]])).filter((s) => s.every((p) => Math.abs(p[0] * n[0] + p[1] * n[1] - at) < 0.05)).sort((s, t) => Math.hypot(t[1][0] - t[0][0], t[1][1] - t[0][1]) - Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]));
      let t = null; for (const s of sides) if ((t = reach(lines, s[0], s[1], v, -PAST, OUTWARD)) != null) break;
      out[k][n === x ? "x" : "z"] = at + k * Math.max(0, t ?? 0);
    }
    const box = [out[-1].x, out[-1].z, out[1].x, out[1].z], at = (u, v) => [x[0] * u + z[0] * v, x[1] * u + z[1] * v];
    bodies.push({ id, name: (data.bodyList || []).find((k) => k.id === id)?.nameLabel || "", y, w: box[2] - box[0], d: box[3] - box[1], box, x, z, corners: [at(box[0], box[1]), at(box[2], box[1]), at(box[2], box[3]), at(box[0], box[3])] });
  }
  return { storey: level, rooms, bodies };
}

/** A home that measures in miles has its rooms in feet and inches. */
export const inFeet = (h) => h?.config?.unit_system?.length === "mi";
export function lengthText(h, m) { if (!inFeet(h)) return `${number(m, 2)} m`; const t = Math.round(m / 0.0254); return `${Math.floor(t / 12)}′ ${t % 12}″`; }
export const areaText = (h, a) => (inFeet(h) ? `${number(a / 0.09290304, 0)} ft²` : `${number(a, 1)} m²`);
