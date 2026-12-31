/* The height of the ground in one point: the only place in the card that works it out, for a drawn home and for a ready-made model.

   data.mark.level    where the ground meets the house, metres
   data.mark.heights  [{ h, p: [[[x, z], ...], ...] }]: h metres above or below the level at a point, along a line (two points) or in an area (three or more)
                       reach (optional): it only counts within so many metres, softly
   data.mark.outline  [[x, z], ...]: where the plot ends. Outside it the height fades out: the street and the neighbours stand on flat ground

   Without heights groundAt gives exactly mark.level, and nothing here changes a shape. Same rule as ground_height in the house model (hus/markyta.py):
   every mark counts with 1 / distance², so the ground is never higher or lower than the marks, has no steps, and is level inside an area. */

const SKIRT = [0.3, 3], STEEP = 3;   // metres from the edge of the plot to flat ground, and that length per metre of height
const ready = new WeakMap();

const segment = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return (x - a[0] - t * dx) ** 2 + (z - a[1] - t * dz) ** 2; };
export function within(x, z, p) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit;
  return hit;
}
/* The square of the distance to a shape: 0 inside an area. */
export function away(x, z, p) {
  if (p.length === 1) return (x - p[0][0]) ** 2 + (z - p[0][1]) ** 2;
  if (p.length === 2) return segment(x, z, p[0], p[1]);
  if (within(x, z, p)) return 0;
  let d = Infinity; for (let i = 0, j = p.length - 1; i < p.length; j = i++) d = Math.min(d, segment(x, z, p[j], p[i]));
  return d;
}
const good = (q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]);
const skirt = (h) => Math.max(SKIRT[0], Math.min(SKIRT[1], Math.abs(h) * STEEP));

function prepare(mark) {
  const list = mark && mark.heights; if (!Array.isArray(list) || !list.length) return null;
  const old = ready.get(list); if (old && old.outline === mark.outline) return old;
  const marks = [];
  for (const m of list) {
    const shapes = (Array.isArray(m && m.p) ? m.p : []).filter((p) => Array.isArray(p) && p.length && p.every(good)).map((p) => {
      const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]); return { p, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
    });
    if (shapes.length && Number.isFinite(m.h)) marks.push({ h: m.h, shapes, reach: m.reach > 0 ? m.reach * m.reach : Infinity });
  }
  const outline = mark.outline, now = { marks, outline, ring: Array.isArray(outline) && outline.length > 2 && outline.every(good) ? outline : null };
  ready.set(list, now); return now;
}

/** True when the ground has heights. Everything that only a slope needs is behind this. */
export const slopes = (data) => { const g = prepare(data && data.mark); return !!(g && g.marks.length); };

/** Metres above or below the level of the ground (data.mark.level) in the point. 0 everywhere without heights. */
export function groundRise(data, x, z) {
  const g = prepare(data && data.mark); if (!g || !g.marks.length || !Number.isFinite(x) || !Number.isFinite(z)) return 0;
  let s = 0, v = 0, h = null;
  for (const m of g.marks) {
    let d = Infinity;
    for (const q of m.shapes) {
      const bx = Math.max(q.x0 - x, 0, x - q.x1), bz = Math.max(q.z0 - z, 0, z - q.z1); if (bx * bx + bz * bz >= d) continue;   // its box is already farther away
      d = Math.min(d, away(x, z, q.p));
    }
    if (d < 1e-6) { h = m.h; break; }
    if (d >= m.reach) continue;
    const w = 1 / d - 1 / m.reach; s += m.h * w; v += w;
  }
  if (h === null) h = v ? s / v : 0;
  if (!g.ring || !h || within(x, z, g.ring)) return h;
  const w = skirt(h), out = Math.sqrt(away(x, z, g.ring)); return out >= w ? 0 : h * (1 - out / w);
}

/** The height of the ground in the point, in the metres of the scene. */
export const groundAt = (data, x, z) => ((data && data.mark && data.mark.level) || 0) + groundRise(data, x, z);

/** Metres above or below the level for something that stands there: the lowest ground under its foot (radius, metres), so that no edge hangs in the air. */
export function footRise(data, x, z, radius = 0.12) {
  let h = groundRise(data, x, z); if (!radius || !slopes(data)) return h;
  for (let i = 0, n = radius > 0.15 ? 8 : 4; i < n; i++) { const a = i / n * 2 * Math.PI; h = Math.min(h, groundRise(data, x + Math.cos(a) * radius, z + Math.sin(a) * radius)); }
  return h;
}
/** How far out from its middle a plant touches the ground, for groundUnder: a thin stem, or a bush with branches 30 cm out. Measured once, and only where there are heights. */
export function footOf(THREE, data, part) {
  if (!slopes(data)) return 0;
  if (part.userData.foot) return part.userData.foot;
  part.updateMatrixWorld(true);
  const back = part.matrixWorld.clone().invert(), v = new THREE.Vector3(), all = []; let low = Infinity, wide = 0.05;
  part.traverse((o) => { if (!o.isMesh || o.material.opacity === 0) return; const p = o.geometry.attributes.position, m = back.clone().multiply(o.matrixWorld); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); if (v.y < 0.1) { all.push(v.y, v.x * v.x + v.z * v.z); low = Math.min(low, v.y); } } });
  for (let i = 0; i < all.length; i += 2) if (all[i] < low + 0.02) wide = Math.max(wide, Math.sqrt(all[i + 1]));
  return (part.userData.foot = Math.min(0.5, wide));
}
/** The height of the scene for the foot of a plant, a post or a lamp. */
export const groundUnder = (data, x, z, radius) => ((data && data.mark && data.mark.level) || 0) + footRise(data, x, z, radius);

/** [lowest, highest] height on the plot, metres from the level. */
export function span(data) { const g = prepare(data && data.mark); return g ? g.marks.reduce(([a, b], m) => [Math.min(a, m.h), Math.max(b, m.h)], [0, 0]) : [0, 0]; }

/** Which way is up on the slope: [x, y, z], one metre long. Straight up without heights. */
export function upwards(data, x, z, reach = 0.25) {
  if (!slopes(data)) return [0, 1, 0];
  const a = (groundRise(data, x + reach, z) - groundRise(data, x - reach, z)) / (2 * reach), b = (groundRise(data, x, z + reach) - groundRise(data, x, z - reach)) / (2 * reach), l = Math.hypot(a, 1, b);
  return [-a / l, 1 / l, -b / l];
}

/** Metres above or below the level for something on wheels that also leans with the slope: over a crest it rests on its wheels, not on its middle. */
export const wheelRise = (data, x, z, reach = 0.25) => (slopes(data) ? Math.min(groundRise(data, x, z), (groundRise(data, x + reach, z) + groundRise(data, x - reach, z) + groundRise(data, x, z + reach) + groundRise(data, x, z - reach)) / 4) : 0);

/** A thing from the catalogue, or furniture that was moved, saved on flat ground: drawn where the ground is now. The saved place is not touched. What
 *  stands on a deck, a step or a floor is not at the level of the ground and stays. A wide thing stands level at the height under its middle. */
export function settle(data, f) {
  if (!f || !slopes(data) || ![f.x, f.y, f.z].every(Number.isFinite)) return f;
  const over = f.y - (data.mark.level || 0); if (over < -0.03 || over > 0.02) return f;
  const [b, d] = Array.isArray(f.m) ? f.m : [], wide = !(b > 0 && d > 0) || Math.max(b, d) > 100, h = footRise(data, f.x, f.z, wide ? 0 : Math.max(b, d) / 200);
  return h ? { ...f, y: f.y + h } : f;
}

/** Where a ray (from the camera through the finger) meets the ground, lift metres above it. The nearest flat answer first, then along the slope. */
export function rayToGround(THREE, ray, data, lift = 0) {
  const level = ((data && data.mark && data.mark.level) || 0) + lift, plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -level), hit = ray.intersectPlane(plane, new THREE.Vector3());
  if (!hit || !slopes(data)) return hit;
  for (let i = 0; i < 6; i++) { plane.constant = -(level + groundRise(data, hit.x, hit.z)); const next = ray.intersectPlane(plane, new THREE.Vector3()); if (!next || next.distanceTo(hit) > 20) break; const near = next.distanceTo(hit); hit.copy(next); if (near < 0.002) break; }
  return hit;
}

/** The heights of a drawn home in the common form. points = [{ x, z, h }], house = [x0, z0, x1, z1]: level one metre out from the walls,
 *  and three metres further out the house itself no longer counts, only its corners. */
export function drawnHeights(points, house) {
  if (!points.length) return [];
  const own = points.map((q) => ({ h: q.h, p: [[[q.x, q.z]]] })); if (!house) return own;
  const [x0, z0, x1, z1] = house, box = (m) => [[x0 - m, z0 - m], [x1 + m, z0 - m], [x1 + m, z1 + m], [x0 - m, z1 + m]];
  return [{ h: 0, p: [box(1)], reach: 3 }, ...own, ...box(0).map((q) => ({ h: 0, p: [[q]] }))];
}

/** Cuts triangles until every edge is at most max long and the drawn ground is at most tol from the rule. Always the longest edge, and in both
 *  triangles that share it: no crack opens and no triangle gets thin. points = [[x, z, ...more]]; more (a place in a picture) is shared out along the edge. */
export function refine(points, triangles, height, { max = 2, tol = 0.005, least = 0.2, limit = 40000 } = {}) {
  const p = points.map((q) => q.slice()), hs = p.map((q) => height(q[0], q[1])), tri = [], at = new Map(), wait = [];
  const key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a), length = (a, b) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]), sides = ([a, b, c]) => [[a, b, c], [b, c, a], [c, a, b]];
  const put = (t) => { const n = tri.push(t) - 1; for (const [a, b] of sides(t)) { const k = key(a, b); (at.get(k) || at.set(k, new Set()).get(k)).add(n); } wait.push(n); };
  const take = (n) => { for (const [a, b] of sides(tri[n])) at.get(key(a, b)).delete(n); tri[n] = null; };
  const longest = (t) => { let e = null, l = -1; for (const s of sides(t)) { const d = length(s[0], s[1]); if (d > l + 1e-9 || (Math.abs(d - l) <= 1e-9 && key(s[0], s[1]) > key(e[0], e[1]))) { e = s; l = d; } } return [...e, l]; };
  const rough = (t, l) => {
    if (l > max) return true; if (l <= least) return false;
    const [a, b, c] = t, off = (u, v, w) => Math.abs(height(p[a][0] * u + p[b][0] * v + p[c][0] * w, p[a][1] * u + p[b][1] * v + p[c][1] * w) - hs[a] * u - hs[b] * v - hs[c] * w) > tol;
    return off(1 / 3, 1 / 3, 1 / 3) || off(0.5, 0.5, 0) || off(0, 0.5, 0.5) || off(0.5, 0, 0.5);
  };
  for (let i = 0; i + 2 < triangles.length; i += 3) put([triangles[i], triangles[i + 1], triangles[i + 2]]);
  while (wait.length) {
    const first = wait.pop(); if (!tri[first] || p.length > limit) continue;
    let n = first, e = longest(tri[n]); if (!rough(tri[n], e[3])) continue;
    for (;;) {   // to the triangle whose longest edge is also the longest of its neighbour
      const other = [...at.get(key(e[0], e[1]))].find((o) => o !== n); if (other === undefined) break;
      const f = longest(tri[other]); if (key(f[0], f[1]) === key(e[0], e[1])) break;
      n = other; e = f;
    }
    const m = p.push(p[e[0]].map((v, i) => (v + p[e[1]][i]) / 2)) - 1; hs.push(height(p[m][0], p[m][1]));
    for (const o of [...at.get(key(e[0], e[1]))]) { const [a, b, c] = sides(tri[o]).find((s) => key(s[0], s[1]) === key(e[0], e[1])); take(o); put([a, m, c]); put([m, b, c]); }
    if (tri[first]) wait.push(first);
  }
  return { p, i: tri.filter(Boolean).flat(), h: hs };
}

/** Lays a flat shape (a lawn, a shadow, a striped field) on the ground: finer where the ground bends, and each corner lifted by the height there.
 *  x, z = where the shape's own middle stands in the scene. Without heights the same shape comes back untouched. */
export function drape(THREE, shape, data, { x = 0, z = 0, max = 2 } = {}) {
  if (!slopes(data)) return shape;
  const P = shape.attributes.position, U = shape.attributes.uv, all = Array.from({ length: P.count }, (_, i) => [P.getX(i), P.getZ(i), P.getY(i), ...(U ? [U.getX(i), U.getY(i)] : [])]);
  const net = refine(all, shape.index ? Array.from(shape.index.array) : all.map((_, i) => i), (a, b) => groundRise(data, a + x, b + z), { max });
  shape.setAttribute("position", new THREE.Float32BufferAttribute(net.p.flatMap((q, i) => [q[0], q[2] + net.h[i], q[1]]), 3));
  if (U) shape.setAttribute("uv", new THREE.Float32BufferAttribute(net.p.flatMap((q) => [q[3], q[4]]), 2));
  shape.setIndex(net.i); if (shape.attributes.normal) shape.computeVertexNormals();
  shape.boundingBox = shape.boundingSphere = null; return shape;
}

/** Sloping ground is one soft surface: each corner on top of it leans as the triangles that meet there do together. With a lean for each triangle a lamp beside it drew their edges on the snow. */
export function softSlope(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal; if (!p || !n) return geometry;
  const sum = new Map(), key = (i) => `${Math.round(p.getX(i) * 1e3)},${Math.round(p.getY(i) * 1e3)},${Math.round(p.getZ(i) * 1e3)}`;
  for (let i = 0; i < p.count; i++) if (n.getY(i) > 0.5) { const k = key(i), s = sum.get(k); if (s) { s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); } else sum.set(k, [n.getX(i), n.getY(i), n.getZ(i)]); }
  for (let i = 0; i < p.count; i++) if (n.getY(i) > 0.5) { const [x, y, z] = sum.get(key(i)), l = Math.hypot(x, y, z); n.setXYZ(i, x / l, y / l, z / l); }
  n.needsUpdate = true; return geometry;
}

/** A line along the ground: the points with more between them where the ground bends, each [x, z, height above the level]. Closed = back to the start. */
export function along(data, line, { closed = false, step = 1 } = {}) {
  const on = slopes(data), out = [], n = line.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = line[i], b = line[(i + 1) % n], parts = on ? Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)) : 1;
    for (let k = 0; k < parts; k++) { const x = a[0] + (b[0] - a[0]) * k / parts, z = a[1] + (b[1] - a[1]) * k / parts; out.push([x, z, groundRise(data, x, z)]); }
  }
  if (!closed && n) out.push([...line[n - 1].slice(0, 2), groundRise(data, ...line[n - 1])]);
  return out;
}

/** The flat ground far away has to end where a sloping plot begins, or it covers every hollow. outer = the edge of the flat ground, flat = its height,
 *  x, z = where its middle stands. Gives { pos, idx } with a hole for the plot and a strip from the edge of the plot out to the flat, or null without heights. */
export function aroundPlot(THREE, data, outer, flat, { x = 0, z = 0 } = {}) {
  const g = prepare(data && data.mark); if (!g || !g.marks.length || !g.ring) return null;
  const level = (data.mark && data.mark.level) || 0, area = (r) => r.reduce((s, q, i) => { const o = r[(i + 1) % r.length]; return s + q[0] * o[1] - o[0] * q[1]; }, 0);
  let edge = along(data, g.ring, { closed: true }); if (area(edge) < 0) edge = edge.reverse();
  const n = edge.length, wide = edge.map(([ex, ez, h], i) => {
    const [ax, az] = edge[(i + n - 1) % n], [bx, bz] = edge[(i + 1) % n], one = [ez - az, ax - ex], two = [bz - ez, ex - bx], l1 = Math.hypot(...one) || 1, l2 = Math.hypot(...two) || 1;
    let nx = one[0] / l1 + two[0] / l2, nz = one[1] / l1 + two[1] / l2; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const w = skirt(level + h - flat) / Math.max(0.5, nx * one[0] / l1 + nz * one[1] / l1); return [ex + nx * w, ez + nz * w];
  });
  const V = (q) => new THREE.Vector2(q[0], q[1]), shell = area(outer) < 0 ? outer.slice().reverse() : outer, hole = wide.slice().reverse();
  const pos = [], idx = [], add = (q, y) => pos.push(q[0] - x, y - flat, q[1] - z);
  for (const q of [...shell, ...hole]) add(q, flat);
  for (const t of THREE.ShapeUtils.triangulateShape(shell.map(V), [hole.map(V)])) idx.push(t[0], t[2], t[1]);   // the top is the front
  const inner = pos.length / 3; for (const [ex, ez, h] of edge) add([ex, ez], level + h - 0.005);                 // just under the grass, so that the two never flicker
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = inner + i, b = inner + j, c = shell.length + n - 1 - i, d = shell.length + n - 1 - j; idx.push(a, b, c, b, d, c); }
  return { pos, idx };
}
