// For the tests: is a place where two colours share an upright plane seen from anywhere? Rays go out from the place in many directions; it is hidden when each of them meets something.
const DIRECTIONS = Array.from({ length: 300 }, (_, k) => { const y = 1 - 2 * (k + 0.5) / 300, r = Math.sqrt(1 - y * y), a = k * 2.399963; return [r * Math.cos(a), y, r * Math.sin(a)]; });
const GRID = 6, NEAR = 0.05;   // rays start in the middle of each of 6 x 6 squares; planes closer than half a millimetre are the same

/** Every place that two colours share: how large it is, how much of it is seen (cm2) and how thick the thinnest cover straight in front of it is (cm).
    A part that moves (a door, a lid, a roof that is lifted) covers only what moves with it, and glass covers nothing. */
export function sharedPlaces(object, material, least = 1) {
  const triangles = [];
  for (const { p, i, m, over, r } of object.d) for (let t = 0; t < i.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => [0, 1, 2].map((x) => p[i[t + j] * 3 + x])), e = b.map((v, x) => v - a[x]), f = c.map((v, x) => v - a[x]);
    triangles.push({ a, b, c, e, f, m, moves: /^[a-z]{2,}/.test(r || "") && r !== "led" ? r : "", clear: !!over || material?.[m]?.o < 1, n: [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]] });
  }
  const planes = new Map();
  for (const t of triangles) {
    const l = Math.hypot(...t.n); if (l < 1e-6) continue; const axis = t.n.findIndex((v) => Math.abs(v) / l > 0.9999); if (axis < 0 || axis === 1) continue;
    const key = axis + (t.n[axis] > 0 ? "+" : "-") + Math.round(t.a[axis] * 20); (planes.get(key) || planes.set(key, []).get(key)).push({ ...t, axis, side: Math.sign(t.n[axis]) });
  }
  const out = [];
  for (const l of planes.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (l[i].m !== l[j].m) { const q = place(l[i], l[j], triangles, least); if (q) out.push(q); }
  return out;
}
/** How far along the ray the triangle is, 0 = not met. */
function met({ a, e, f }, p, d) {
  const h0 = d[1] * f[2] - d[2] * f[1], h1 = d[2] * f[0] - d[0] * f[2], h2 = d[0] * f[1] - d[1] * f[0], q = e[0] * h0 + e[1] * h1 + e[2] * h2; if (q > -1e-9 && q < 1e-9) return 0;
  const s0 = p[0] - a[0], s1 = p[1] - a[1], s2 = p[2] - a[2], u = (s0 * h0 + s1 * h1 + s2 * h2) / q; if (u < -1e-6 || u > 1.000001) return 0;
  const x = s1 * e[2] - s2 * e[1], y = s2 * e[0] - s0 * e[2], z = s0 * e[1] - s1 * e[0], v = (d[0] * x + d[1] * y + d[2] * z) / q; if (v < -1e-6 || u + v > 1.000001) return 0;
  const t = (f[0] * x + f[1] * y + f[2] * z) / q; return t > 1e-4 ? t : 0;
}
const inside = (q, u, v, U, V) => { const s = [[q.a, q.b], [q.b, q.c], [q.c, q.a]].map(([g, h]) => (h[U] - g[U]) * (v - g[V]) - (h[V] - g[V]) * (u - g[U])); return s.every((x) => x > 1e-9) || s.every((x) => x < -1e-9); };
const depth = (q, u, v, U, V) => q.a[q.axis] - (q.n[U] * (u - q.a[U]) + q.n[V] * (v - q.a[V])) / q.n[q.axis];

function place(A, B, triangles, least) {
  const axis = A.axis, [U, V] = [0, 1, 2].filter((x) => x !== axis);
  const from = (x) => Math.max(Math.min(A.a[x], A.b[x], A.c[x]), Math.min(B.a[x], B.b[x], B.c[x])), to = (x) => Math.min(Math.max(A.a[x], A.b[x], A.c[x]), Math.max(B.a[x], B.b[x], B.c[x]));
  const w = to(U) - from(U), h = to(V) - from(V); if (!(w > 0.5 && h > 0.5 && w * h > least)) return null;
  let cover = null, both = 0, seen = 0, thin = Infinity; const last = [];
  for (let g = 0; g < GRID; g++) for (let k = 0; k < GRID; k++) {
    const u = from(U) + w * (g + 0.5) / GRID, v = from(V) + h * (k + 0.5) / GRID; if (!inside(A, u, v, U, V) || !inside(B, u, v, U, V)) continue;
    const at = depth(A, u, v, U, V), other = depth(B, u, v, U, V); if (Math.abs(at - other) > NEAR) continue;
    both++; const p = [0, 0, 0]; p[U] = u; p[V] = v; p[axis] = Math.max(at * A.side, other * A.side) * A.side + A.side * 0.02;
    /* Only what reaches out in front of the plane can be in the way. */
    cover ||= triangles.filter((q) => !q.clear && (A.moves !== B.moves || !q.moves || q.moves === A.moves) && Math.max(...[q.a, q.b, q.c].map((x) => x[axis] * A.side)) > at * A.side);
    const hidden = DIRECTIONS.every((d, n) => { if (d[axis] * A.side <= 0.05) return true; if (last[n] && met(last[n], p, d)) return true; const q = cover.find((q) => met(q, p, d)); if (q) last[n] = q; return !!q; });
    if (!hidden) seen++; else { const out = [0, 0, 0]; out[axis] = A.side; for (const q of cover) { const t = met(q, p, out); if (t) thin = Math.min(thin, t); } }
  }
  return both ? { cm2: w * h * both / GRID ** 2, seen: w * h * seen / GRID ** 2, thin } : null;
}
