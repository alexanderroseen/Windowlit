/* The shapes of a floor in several parts and of the sides of a wall towards the rooms. Fetched only when a drawing has them (surface-fields.js).
 * Everything here is flat and counted in cm: a face is a list of convex polygons that do not overlap, and what was drawn last lies on top. */
import { triangles, wallEnds, inside as within } from "./planbuild.js";
import { FLOOR_MAT, floor as plainFloor } from "./planbuild-materials.js";
import { TRIM } from "./surface-fields.js";
import { ringOf } from "./floor-holes.js";

const { min, max, abs, hypot, floor, round } = Math, EPS = 1e-6, WALL = "#f6f1e8", STRIP = 0.5, LIFT = 0.3, GROOVE = 0.6, SHADE = 0.69;
const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return s / 2; };
const turned = (p) => (area(p) < 0 ? [...p].reverse() : p), real = (l) => l.filter((p) => p.length > 2 && area(p) > 0.01);
/** Without corners that lie on each other: a corner that was moved can have ended up on the next one. */
const clean = (p) => p.filter((q, i) => { const r = p[(i + 1) % p.length]; return hypot(q[0] - r[0], q[1] - r[1]) > 0.01; });
const convex = (p) => { const t = triangles(p), out = []; for (let i = 0; i < t.length; i += 3) out.push(turned([p[t[i]], p[t[i + 1]], p[t[i + 2]]])); return real(out); };

// Split once. Keep the same vertex order and tolerance on both sides.
function splitFace(p, a, b, left) {
  const x = b[0] - a[0], y = b[1] - a[1], length = hypot(x, y);
  const distance = q => (x * (q[1] - a[1]) - y * (q[0] - a[0])) / length;
  const outside = [], inside = [], first = distance(p[0]);
  let e = first;
  for (let i = 0; i < p.length; i++) {
    const q = p[i], r = p[(i + 1) % p.length], f = i + 1 === p.length ? first : distance(r);
    if (e <= EPS) outside.push(q);
    if (e >= -EPS) inside.push(q);
    if ((e > EPS && f < -EPS) || (e < -EPS && f > EPS)) {
      const t = e / (e - f), cross = [q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t];
      outside.push(cross);
      inside.push(cross);
    }
    e = f;
  }
  left.push(outside);
  return inside;
}
/** Cuts a list of polygons with a convex one: what is in it, and what is left outside. */
function cut(list, by) {
  const inn = [], left = [];
  for (let p of list) {
    for (let i = 0; i < by.length && p.length > 2; i++) { const a = by[i], b = by[(i + 1) % by.length]; p = splitFace(p, a, b, left); }
    inn.push(p);
  }
  return { inn: real(inn), left: real(left) };
}
/** The same with a list of convex polygons. */
function take(list, bys) { const got = []; let left = list; for (const by of bys) { const c = cut(left, by); got.push(...c.inn); left = c.left; } return { got, left }; }

/** Corners of the neighbours that lie on an edge become corners of the polygon too, or the light would shine through hair-thin gaps between them. */
function knit(polys) {
  const all = [];
  for (const p of polys) all.push(...p);
  return polys.map((p) => {
    const result = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      const b = p[(i + 1) % p.length], L = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], on = [];
      for (const q of all) { const s = (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]; if (s > 0.01 && s < L - 0.01 && abs((q[0] - a[0]) * u[1] - (q[1] - a[1]) * u[0]) < 0.01 && !on.some((x) => abs(x - s) < 0.01)) on.push(s); }
      result.push(a);
      for (const s of on.sort((x, y) => x - y)) result.push([a[0] + u[0] * s, a[1] + u[1] * s]);
    }
    return result;
  });
}
/** Polygons with a material each become the parts of an object. place(q, front) puts a flat point in the house. The sides are only where the face ends. */
function solid(faces, place, back) {
  const polys = knit(faces.map((f) => f.p)), keyName = (q) => round(q[0] * 50) + "," + round(q[1] * 50), edges = new Set(), out = new Map(), r3 = (v) => round(v * 1000) / 1000 + 0;
  const keys = polys.map(p => p.map(keyName));
  for (const names of keys) for (let i = 0; i < names.length; i++) edges.add(names[i] + ">" + names[(i + 1) % names.length]);
  polys.forEach((p, k) => {
    const m = faces[k].m, d = out.get(m) || out.set(m, { m, p: [], i: [] }).get(m), add = (q, front) => { const v = place(q, front); d.p.push(r3(v[0]), r3(v[1]), r3(v[2])); return d.p.length / 3 - 1; };
    const layer = (front) => {
      const c = p.length > faces[k].p.length ? add([p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length], front) : -1, v = p.map((q) => add(q, front));
      const tri = (a, b, e) => (front ? d.i.push(a, e, b) : d.i.push(a, b, e));
      if (c < 0) for (let i = 1; i + 1 < v.length; i++) tri(v[0], v[i], v[i + 1]); else v.forEach((a, i) => tri(c, a, v[(i + 1) % v.length]));
      return v;
    };
    const f = layer(true), b = back ? layer(false) : null;
    p.forEach((a, i) => {
      const j = (i + 1) % p.length; if (edges.has(keys[k][j] + ">" + keys[k][i])) return;
      const q = b || [], x = q[i] ?? add(a, false), y = q[j] ?? add(p[j], false); d.i.push(f[i], f[j], y, f[i], y, x);
    });
  });
  return [...out.values()];
}

const painted = (hex, texture, extraMat) => { const n = "fm_" + hex.slice(1) + (texture ? "__" + texture : ""); extraMat[n] = { c: hex }; return n; };
const floorName = (mat, colour, extraMat) => (colour ? painted(colour, (FLOOR_MAT[mat] || FLOOR_MAT.parquet)[1], extraMat) : plainFloor({ floor_mat: mat }, extraMat));

/** The strip along the edges of a part, where the floor goes on beyond it: its middle is on the line, and it is cut askew in the corners. Not along a wall. */
function strips(part, room, width) {
  const p = turned(part), n = p.length, h = width / 2, out = [];
  const nearWall = (q) => room.some((a, i) => { const b = room[(i + 1) % room.length], L = hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], s = (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]; return s > -1 && s < L + 1 && abs((q[0] - a[0]) * u[1] - (q[1] - a[1]) * u[0]) < h + 2; });
  const edge = p.map((a, i) => { const b = p[(i + 1) % n], L = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { a, u, L, runs: [] }; });
  for (const e of edge) {
    const at = [0, e.L], put = (s) => { if (s > 0.5 && s < e.L - 0.5) at.push(s); };
    room.forEach((c, i) => {   // where the edge crosses the outline of the room, or meets a corner of it
      const d = room[(i + 1) % room.length], v = [d[0] - c[0], d[1] - c[1]], den = e.u[0] * v[1] - e.u[1] * v[0], w = [c[0] - e.a[0], c[1] - e.a[1]];
      put(w[0] * e.u[0] + w[1] * e.u[1]); if (abs(den) > EPS) { const t = (w[0] * e.u[1] - w[1] * e.u[0]) / den; if (t > -EPS && t < 1 + EPS) put((w[0] * v[1] - w[1] * v[0]) / den); }
    });
    at.sort((x, y) => x - y);
    for (let i = 0; i + 1 < at.length; i++) {
      const s = (at[i] + at[i + 1]) / 2, q = [e.a[0] + e.u[0] * s, e.a[1] + e.u[1] * s]; if (!within(q, room) || nearWall(q)) continue;
      const last = e.runs[e.runs.length - 1]; if (last && abs(last[1] - at[i]) < EPS) last[1] = at[i + 1]; else e.runs.push([at[i], at[i + 1]]);
    }
  }
  edge.forEach((e, i) => {
    const before = edge[(i + n - 1) % n], after = edge[(i + 1) % n];
    // how much longer the outer side of the strip is than its middle in a corner with another strip
    const slant = (x, y) => { const c = x.u[0] * y.u[0] + x.u[1] * y.u[1], s = x.u[0] * y.u[1] - x.u[1] * y.u[0]; return c < -0.87 ? 0 : (h * s) / (1 + c); };
    for (const [s0, s1] of e.runs) {
      const joinA = s0 === 0 && before.runs.some((r) => r[1] === before.L), joinB = s1 === e.L && after.runs.some((r) => r[0] === 0), A = joinA ? slant(before, e) : 0, B = joinB ? slant(e, after) : 0;
      const q = (s, o) => [e.a[0] + e.u[0] * s - e.u[1] * o, e.a[1] + e.u[1] * s + e.u[0] * o], more = (join) => (join ? 0 : h);   // the floor of the room cuts off what is too long
      out.push(turned([q(s0 - A - more(joinA), -h), q(s1 + B + more(joinB), -h), q(s1 - B + more(joinB), h), q(s0 + A - more(joinA), h)]));
    }
  });
  return out;
}

/** The floor of a room. base: the floor it has without any of this, in one piece. cm(): from the drawing to the house, in cm and not rounded. */
export function floorOf(r, base, { cm, y0, y1, extraMat }) {
  if (!r.floor_colour && !r.floors) return [base];
  const own = floorName(r.floor_mat, r.floor_colour, extraMat); if (!r.floors) return [{ ...base, m: own }];
  const outline = clean(r.p.map(cm)), faces = []; let left = convex(clean(ringOf(r).map(cm))), bare = left;
  const wood = [];
  for (const f of [...r.floors].reverse()) {
    const p = clean(f.p.map(cm)); if (p.length < 3) continue;
    if (f.trim) { const s = strips(p, outline, (f.trim.b || TRIM.b) * 100), c = take(bare, s); wood.push(...c.got.map((q) => ({ p: q, m: painted(f.trim.colour || TRIM.colour, "", extraMat) }))); bare = c.left; }
    const c = take(left, convex(p)); faces.push(...c.got.map((q) => ({ p: q, m: floorName(f.mat, f.colour, extraMat) }))); left = c.left; bare = take(bare, convex(p)).left;
  }
  // the floor of the room first: marks on the floor look at the first part of it
  const place = (low, high) => (q, front) => [q[0], front ? high : low, q[1]];
  const out = solid([...left.map((p) => ({ p, m: own })), ...faces], place(y0, y1), true);
  return [...out, ...solid(wood, place(y1 - 1, y1 + STRIP), false).map((d) => ({ ...d, strip: true }))];   // strip: things stand on the floor, not on it (room-at.js)
}

const darker = (hex) => "#" + [1, 3, 5].map((i) => round(parseInt(hex.slice(i, i + 2), 16) * SHADE).toString(16).padStart(2, "0")).join("");
/** Boards from s0 to s1 with a groove between them. The outermost ones are equally wide, and never less than half a board. */
export function boards(s0, s1, width) { const k = floor((s1 - s0) / width + EPS), first = (s1 - s0 - (k - 1) * width) / 2; return k > 0 ? Array.from({ length: k }, (_, i) => s0 + first + i * width) : []; }

/** The same on a piece of a round wall, which begins at from: one joint for every board of the whole wall. */
const along = (s0, s1, width, from) => { const out = []; for (let k = Math.ceil((s0 + from) / width); k * width - from < s1; k++) out.push(k * width - from); return out; };
/** How far a room reaches along one side of a wall, in cm from a: { s0, s1 } to paint, { v0, v1 } what is seen between the walls that meet it. */
function reaches(w, room, plan, { m, a, u, side, ends }) {
  const h = w.t / 2, n = [-u[1] * side, u[0] * side], ring = room.p.map(m), at = [], d = h + 0.12, o = [a[0] + n[0] * d, a[1] + n[1] * d];
  ring.forEach((c, i) => {
    const e = ring[(i + 1) % ring.length], dc = (c[0] - o[0]) * n[0] + (c[1] - o[1]) * n[1], de = (e[0] - o[0]) * n[0] + (e[1] - o[1]) * n[1]; if (dc > 0 === de > 0) return;
    const t = dc / (dc - de), q = [c[0] + (e[0] - c[0]) * t, c[1] + (e[1] - c[1]) * t]; at.push((q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]);
  });
  at.sort((x, y) => x - y); for (let i = 0; i < at.length; i++) at[i] = min(ends[1], max(ends[0], at[i]));
  /** A wall that meets this one at s hides the end: the paint goes on into it, and what is seen ends at its face. */
  const end = (s, way) => {
    let paint = s, seen = s;
    for (const v of plan.wallList) {
      if (v.id === w.id || (v.storey || 0) !== (w.storey || 0)) continue;
      const p = m(v.a), q = m(v.b), M = hypot(q[0] - p[0], q[1] - p[1]) || 1, x = [(q[0] - p[0]) / M, (q[1] - p[1]) / M], sin = x[0] * u[1] - x[1] * u[0]; if (abs(sin) < 0.5) continue;
      const face = [a[0] + n[0] * h, a[1] + n[1] * h], along = -((face[0] - p[0]) * x[1] - (face[1] - p[1]) * x[0]) / (u[0] * x[1] - u[1] * x[0]);   // where its middle crosses the face of this wall
      const f = [face[0] + u[0] * along, face[1] + u[1] * along], t = (f[0] - p[0]) * x[0] + (f[1] - p[1]) * x[1]; if (t < -h - 0.1 || t > M + h + 0.1) continue;
      const thick = v.t / 2 / abs(sin); if (abs(along - s) > thick + 0.2) continue;
      paint = way > 0 ? max(paint, along) : min(paint, along); seen = way > 0 ? min(seen, along - thick) : max(seen, along + thick);
    }
    return [paint * 100, seen * 100];
  };
  const out = []; for (let i = 0; i + 1 < at.length; i += 2) { const [s0, v0] = end(at[i], -1), [s1, v1] = end(at[i + 1], 1); if (v1 - v0 > 1) out.push({ s0, s1, v0, v1 }); }
  return out;
}

/** The sides of a wall towards the rooms: a thin layer on the pieces the wall is built of, so that doors and windows stay open. base(room): its floor in cm. */
export function insideOf(w, parts, plan, { m, a, u, base, extraMat, ends = wallEnds(w, plan) }) {
  const res = [];
  for (const side of [1, -1]) {
    const n = [-u[1] * side, u[0] * side], h = w.t * 50, A = [a[0] * 100, a[1] * 100], seen = [];
    for (const d of parts) {
      if (!d.p) continue;
      const q = []; for (let i = 0; i < d.p.length; i += 3) { const x = d.p[i] - A[0], z = d.p[i + 2] - A[1]; q.push([x * u[0] + z * u[1], d.p[i + 1], abs(x * n[0] + z * n[1] - h) < 0.9]); }
      for (let i = 0; i + 2 < d.i.length; i += 3) { const t = [0, 1, 2].map((j) => q[d.i[i + j]]); if (t.every((x) => x[2])) seen.push(turned(t.map((x) => [x[0], x[1]]))); }
    }
    let left = []; for (const t of real(seen)) left.push(...left.reduce((rest, by) => cut(rest, by).left, [t]));   // two pieces that share a face are painted once
    const faces = [];
    for (const s of [...w.inside].reverse()) {
      const room = plan.room.find((r) => r.id === s.room); if (!room || (room.storey || 0) !== (w.storey || 0)) continue;
      const y = base(room), y0 = y + (s.from || 0) * 100, y1 = y + (s.to ?? 9) * 100, hex = s.colour || WALL, skin = painted(hex, "wall", extraMat), box = (s0, s1) => [[s0, y0], [s1, y0], [s1, y1], [s0, y1]];
      for (const { s0, s1, v0, v1 } of reaches(w, room, plan, { m, a, u, side, ends })) {
        if (s.panel) { const dark = (w.of ? along(v0, v1, s.panel * 100, w.from * 100) : boards(v0, v1, s.panel * 100)).map((x) => box(x - GROOVE / 2, x + GROOVE / 2)), c = take(left, dark); if (c.got.length) { const g = painted(darker(hex), "", extraMat); faces.push(...c.got.map((p) => ({ p, m: g }))); } left = c.left; }
        const c = take(left, [box(s0, s1)]); faces.push(...c.got.map((p) => ({ p, m: skin }))); left = c.left;
      }
    }
    res.push(...solid(faces, (q, front) => { const o = h + (front ? LIFT : 0); return [A[0] + u[0] * q[0] + n[0] * o, q[1], A[1] + u[1] * q[0] + n[1] * o]; }, false));
  }
  if (!res.length) return null;
  const by = new Map(); for (const d of res) { const x = by.get(d.m); if (!x) by.set(d.m, d); else { const k = x.p.length / 3; x.p.push(...d.p); x.i.push(...d.i.map((i) => i + k)); } }
  return { n: "yta_" + w.id, d: [...by.values()] };
}
