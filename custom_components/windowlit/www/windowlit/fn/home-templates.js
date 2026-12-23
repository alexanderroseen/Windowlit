import { solid } from "./garden-templates.js";

const N = (n, f) => Array.from({ length: n }, (_, k) => f(k));
const { PI, sin, cos, abs, min, max, round, sqrt } = Math;

/* A smooth line (Catmull-Rom) through the points, n steps between two points. */
const curve = (p, n = 2) => p.slice(1).flatMap((_, i) => N(n, (k) => {
  const t = k / n, [a, b, c, d] = [p[max(0, i - 1)], p[i], p[i + 1], p[min(p.length - 1, i + 2)]];
  return b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t ** 3));
})).concat([p[p.length - 1]]);
/* The point on a line where one coordinate has the value v. */
const at = (line, axis, v) => {
  for (let k = 1; k < line.length; k++) { const a = line[k - 1], b = line[k], w = b[axis] - a[axis]; if (abs(w) > 1e-6 && (v - a[axis]) * (v - b[axis]) <= 0) return a.map((q, j) => q + (b[j] - q) * (v - a[axis]) / w); }
  return line.reduce((m, q) => abs(q[axis] - v) < abs(m[axis] - v) ? q : m);
};

/* A model seen from the front: u from the left edge, w inwards from the front (negative = sticks out), y up. */
function frame(b, d) {
  const out = [], P = (u, w, y) => [u - b / 2, y, d / 2 - w];
  const box = (c, u1, u2, w1, w2, y1, y2) => { if (u2 - u1 > 1e-4 && w2 - w1 > 1e-4 && y2 - y1 > 1e-4) out.push(solid([y1, y2].map((y) => [P(u1, w1, y), P(u2, w1, y), P(u2, w2, y), P(u1, w2, y)]), c)); };
  const sheet = (c, quads, sides = [0, 1]) => {
    const p = [], i = [];
    for (const side of sides) for (const q of quads) { const o = p.length / 3, m = q.length; for (const v of q) p.push(...P(...v)); for (let k = 1; k < m - 1; k++) i.push(o, o + (side ? k + 1 : k), o + (side ? k : k + 1)); }
    out.push({ f: "mesh", c, p, i });
  };
  const rings = (c, R, n = 14) => out.push(solid(R.map(([u, w, ru, rw, y]) => N(n, (k) => P(u + ru * cos(2 * PI * k / n), w - rw * sin(2 * PI * k / n), y))), c));
  const tube = (c, pts, r, n = 6) => {
    const A = pts[0], B = pts[pts.length - 1], t = [0, 1, 2].map((k) => abs(B[k] - A[k])), along = t.indexOf(max(...t)), [e, g] = [0, 1, 2].filter((k) => k !== along);
    out.push(solid(pts.map((q) => N(n, (k) => { const v = q.slice(); v[e] += r * cos(2 * PI * (k + 0.5) / n); v[g] += r * sin(2 * PI * (k + 0.5) / n); return P(...v); })), c));
  };
  /* A bent pipe through the points, r = one radius or one per point; closed = the last point meets the first. */
  const pipe = (c, pts, r, n = 6, closed = false) => {
    const m = pts.length, unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, cross = (a, e) => [a[1] * e[2] - a[2] * e[1], a[2] * e[0] - a[0] * e[2], a[0] * e[1] - a[1] * e[0]]; let e1;
    const R = pts.map((q, k) => {
      const t = unit((closed ? pts[(k + 1) % m] : pts[min(m - 1, k + 1)]).map((v, j) => v - (closed ? pts[(k + m - 1) % m] : pts[max(0, k - 1)])[j]));
      e1 ||= cross(t, abs(t[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]); const s = e1.reduce((v, w, j) => v + w * t[j], 0); e1 = unit(e1.map((v, j) => v - s * t[j])); const e2 = cross(t, e1), rr = Array.isArray(r) ? r[k] : r;
      return N(n, (j) => q.map((v, i) => v + rr * (cos(2 * PI * j / n) * e1[i] + sin(2 * PI * j / n) * e2[i])));
    });
    if (closed) { const far = (j) => Math.hypot(...R[0][j].map((v, i) => v - R[m - 1][0][i])), o = N(n, (j) => j).reduce((a, j) => far(j) < far(a) ? j : a, 0); R.push(N(n, (j) => R[0][(j + o) % n])); }
    out.push(solid(R.map((ring) => ring.map((q) => P(...q))), c));
  };
  /* Flat bands with the width t (a vector), for ropes and grooves. Drawn from one side: the card shows both. */
  const bands = (c, lines, t) => sheet(c, lines.flatMap((l) => l.slice(1).map((q, k) => [l[k].map((v, j) => v - t[j] / 2), q.map((v, j) => v - t[j] / 2), q.map((v, j) => v + t[j] / 2), l[k].map((v, j) => v + t[j] / 2)])), [0]);
  /* A box with bevelled edges: cushions and upholstery. */
  const soft = (c, u1, u2, w1, w2, y1, y2, r = 0.04) => {
    const q = min(r, (u2 - u1) / 3, (w2 - w1) / 3, (y2 - y1) / 3); if (!(q > 1e-4)) return;
    out.push(solid([[q, y1], [0, y1 + q], [0, y2 - q], [q, y2]].map(([i, y]) => { const [a, e, g, h] = [u1 + i, w1 + i, u2 - i, w2 - i]; return [[a + q, e], [g - q, e], [g, e + q], [g, h - q], [g - q, h], [a + q, h], [a, h - q], [a, e + q]].map(([u, w]) => P(u, w, y)); }), c));
  };
  /* A closed body through outlines given as [u, w, y] points. */
  const loft = (c, outlines) => out.push(solid(outlines.map((o) => o.map((q) => P(...q))), c));
  const doors = (c, n, u1, u2, y1, y2, gap = 0.003, t = 0.018) => { const s = (u2 - u1) / n; N(n, (k) => box(c, u1 + k * s + gap, u1 + (k + 1) * s - gap, 0, t, y1 + gap, y2 - gap)); return N(n, (k) => u1 + (k + 0.5) * s); };
  const pull = (c, u, y, l, flat = false, reach = 0.028, t = 0.012) => {
    if (flat) { box(c, u - l / 2, u + l / 2, -reach - t, -reach, y - t / 2, y + t / 2); for (const v of [u - l / 2 + t, u + l / 2 - t]) box(c, v - t / 2, v + t / 2, -reach, 0, y - t / 2, y + t / 2); }
    else { box(c, u - t / 2, u + t / 2, -reach - t, -reach, y - l / 2, y + l / 2); for (const v of [y - l / 2 + t, y + l / 2 - t]) box(c, u - t / 2, u + t / 2, -reach, 0, v - t / 2, v + t / 2); }
  };
  const bow = (c, u, y, l) => tube(c, N(6, (k) => [u, -0.034 * sin(PI * k / 5), y - l / 2 + l * k / 5]), 0.007, 4);
  const knob = (c, u, y, r = 0.012) => box(c, u - r, u + r, -2 * r, 0, y - r, y + r);
  const shell = (c, y1, y2) => { box(c, 0, 0.005, 0, d, y1, y2); box(c, b - 0.005, b, 0, d, y1, y2); box(c, 0, b, 0, d, y2 - 0.004, y2 + 0.01); };
  const basin = (c, u1, u2, w1, w2, y, deep) => {
    const i = 0.05, g = y - deep, Y = [[u1, w1], [u2, w1], [u2, w2], [u1, w2]], I = [[u1 + i, w1 + i], [u2 - i, w1 + i], [u2 - i, w2 - i], [u1 + i, w2 - i]];
    sheet(c, [[0, b, 0, w1], [0, b, w2, d], [0, u1, w1, w2], [u2, b, w1, w2]].map(([p, q, r, s]) => [[p, r, y], [q, r, y], [q, s, y], [p, s, y]]).concat(N(4, (k) => { const j = (k + 1) % 4; return [[...Y[k], y], [...Y[j], y], [...I[j], g], [...I[k], g]]; }), [I.map((q) => [...q, g])]));
    for (const [p, q, r, s] of [[0, b, 0, 0.005], [0, b, d - 0.005, d], [0, 0.005, 0, d], [b - 0.005, b, 0, d]]) box(c, p, q, r, s, y - deep - 0.01 < 0 ? 0 : y - max(0.05, deep), y);
  };
  const tap = (c, u, w, y) => { rings(c, [[u, w, 0.022, 0.022, y], [u, w, 0.02, 0.02, y + 0.11]], 10); box(c, u - 0.012, u + 0.012, w - 0.13, w, y + 0.075, y + 0.097); box(c, u - 0.008, u + 0.008, w - 0.05, w + 0.03, y + 0.115, y + 0.125); };
  const spot = (c, u, w, y, r = 0.03) => rings(c, [[u, w, r, r, y - 0.01], [u, w, r, r, y]], 10);
  return { out, box, sheet, rings, tube, pipe, bands, soft, loft, doors, pull, bow, knob, shell, basin, tap, spot };
}
const TAP = 0.125;   // how far the tap reaches above the basin
const model = (fn) => (b, d, h, roof) => { const f = frame(b, d); fn(f, b, d, h, roof); return f.out; };

const cabinet = (grip) => model((f, b, d, h) => {
  f.box("b", 0.005, b - 0.005, 0.018, d, 0, h); f.shell("a", 0, h);
  const n = max(1, round(b / 0.45)), y = h > 1.2 ? h * 0.5 : h * 0.25;
  f.doors("a", n, 0, b, 0, h).forEach((u, k) => grip && f.pull("metal", u + (b / n / 2 - 0.04) * (k % 2 || n === 1 ? -1 : 1), y, min(0.16, h * 0.3)));
});

/* Places a point (sideways, forward, up) drawn in a W x D x H box in a model with another size; mid = how far forward the middle is. */
const place = (b, d, h, W, D, H, mid = 0) => (u, w, y) => [b / 2 + u * b / W, d / 2 - (w - mid) * d / D, y * h / H];
/* The four outlines of a bevelled box, for cushions that lean. */
const bevel = (u1, w1, y1, u2, w2, y2, r) => { const q = min(r, (u2 - u1) / 3, (w2 - w1) / 3, (y2 - y1) / 3); return [[q, y1], [0, y1 + q], [0, y2 - q], [q, y2]].map(([i, y]) => { const [a, e, g, h] = [u1 + i, w1 + i, u2 - i, w2 - i]; return [[a + q, e, y], [g - q, e, y], [g, e + q, y], [g, h - q, y], [g - q, h, y], [a + q, h, y], [a, h - q, y], [a, e + q, y]]; }); };

/* Four splayed round legs with stretchers at two heights; S places a point (sideways, forward, up) in the model. */
const splayedLegs = (f, S, u, front, rear, h) => {
  const legs = [-1, 1].map((s) => [[rear, -0.1], [front, 0.1]].map(([w, e]) => [[s * u, w, h], [s * (u + 0.09), w + e, 0]])), on = ([a, b], y) => S(...a.map((v, k) => b[k] + (v - b[k]) * y / h));
  for (const l of legs.flat()) f.pipe("b", l.map((q) => S(...q)), [0.022, 0.016], 8);
  for (const y of [h - 0.03, h - 0.11]) for (const [p, q] of [[legs[0][0], legs[1][0]], [legs[0][1], legs[1][1]], [legs[0][0], legs[0][1]], [legs[1][0], legs[1][1]]]) f.pipe("b", [on(p, y), on(q, y)], 0.011, 5);
};

/* ---- helpers for the fixtures of a whole home ---- */
/* Boxes and points written in the centimetres of one reference size, stretched to the size that is asked for. */
const ref = (f, b, d, h, W, D, H) => {
  const U = b / W, V = d / D, Y = h / H, P = (u, w, y) => [u * U, w * V, y * Y];
  return { P, B: (c, u1, u2, w1, w2, y1, y2) => f.box(c, u1 * U, u2 * U, w1 * V, w2 * V, y1 * Y, y2 * Y),
    ring: (c, u, w, l, n = 12) => f.rings(c, l.map(([r, y]) => [u * U, w * V, r * U, r * V, y * Y]), n),
    sheet: (c, quads, sides) => f.sheet(c, quads.map((q) => q.map((v) => P(...v))), sides), pipe: (c, pts, r, n, closed) => f.pipe(c, pts.map((v) => P(...v)), r, n, closed) };
};
/* A round disc standing on edge: the axis runs along w (front to back) or along u. */
const disc = (f, c, u, w1, w2, y, r, n = 14) => f.loft(c, [w1, w2].map((w) => N(n, (k) => [u + r * cos(2 * PI * k / n), w, y + r * sin(2 * PI * k / n)])));
const wheel = (f, c, u1, u2, w, y, rw, ry, n = 14) => f.loft(c, [u1, u2].map((u) => N(n, (k) => [u, w + rw * cos(2 * PI * k / n), y + ry * sin(2 * PI * k / n)])));
/* A flat board between two points in the front plane, t wide. */
const plank = (f, c, [u1, y1], [u2, y2], t, w1, w2) => { const l = Math.hypot(u2 - u1, y2 - y1), x = -(y2 - y1) / l * t / 2, y = (u2 - u1) / l * t / 2; f.loft(c, [w1, w2].map((w) => [[u1 + x, w, y1 + y], [u1 - x, w, y1 - y], [u2 - x, w, y2 - y], [u2 + x, w, y2 + y]])); };
/* A bar handle on two feet: flat along u, or upright. Everything stays inside the depth: the front of the doors is at w = reach. */
const bar = (f, c, u, y, l, reach = 0.025, upright = false) => {
  const t = 0.012; if (upright) { f.box(c, u - t / 2, u + t / 2, 0, t, y - l / 2, y + l / 2); for (const s of [-1, 1]) f.box(c, u - t / 2, u + t / 2, t, reach, y + s * (l / 2 - 0.02) - t / 2, y + s * (l / 2 - 0.02) + t / 2); }
  else { f.box(c, u - l / 2, u + l / 2, 0, t, y - t / 2, y + t / 2); for (const s of [-1, 1]) f.box(c, u + s * (l / 2 - 0.02) - t / 2, u + s * (l / 2 - 0.02) + t / 2, t, reach, y - t / 2, y + t / 2); }
};
const cross = (f, c, u1, u2, y1, y2, t, w1, w2) => { plank(f, c, [u1 + t / 2, y1], [u2 - t / 2, y2], t, w1, w2); plank(f, c, [u2 - t / 2, y1], [u1 + t / 2, y2], t, w1, w2); };
function bow(f, c, u, y, l, e, upright) { f.pipe(c, [[-0.5, e], [-0.36, 0.008], [0, 0.007], [0.36, 0.008], [0.5, e]].map(([q, w]) => (upright ? [u, w, y + q * l] : [u + q * l, w, y])), 0.006, 4); }
function island(f, b, d, h, sunk) {
  const t = min(0.06, h * 0.07), p = min(0.18, h * 0.2), H = h - 0.007, y0 = H - t, i = 0.055, e = 0.07, w1 = e, w2 = d - e, B = y0 - p, k = b - 2 * i; f.box("a", i + 0.12, b - i - 0.12, w1 + 0.12, w2 - 0.12, 0, p); f.box("b", i + 0.02, b - i - 0.02, w1 + 0.004, w2 - 0.004, p, y0 - 0.004); for (const u of [i, b - i - 0.02]) f.box("a", u, u + 0.02, w1, w2, p, y0);
  const l = k - 0.05, n = max(1, round(l / 0.8)), s = l / n, u0 = i + 0.025; for (const c of N(n, (c) => c)) { let y = p; for (const q of [0.4, 0.36, 0.24]) { const g = B * q, u = u0 + (c + 0.5) * s, a = min(0.34, s * 0.45), z = y + g - min(0.07, g * 0.36); f.box("a", u0 + c * s + 0.0055, u0 + (c + 1) * s - 0.0055, w1, w1 + 0.004, y + 0.0055, y + g - 0.0055); f.box("metal", u - a / 2, u + a / 2, w1 - 0.03, w1 - 0.018, z - 0.006, z + 0.006); for (const x of [-1, 1]) f.box("metal", u + x * (a / 2 - 0.02) - 0.006, u + x * (a / 2 - 0.02) + 0.006, w1 - 0.018, w1, z - 0.006, z + 0.006); y += g; } }
  const m = max(1, round(l / 0.6)), q = l / m; for (const c of N(m, (c) => c)) { const u = u0 + (c + 0.5) * q + (c % 2 ? -1 : 1) * (q / 2 - 0.05), y = p + B * 0.78; f.box("a", u0 + c * q + 0.0055, u0 + (c + 1) * q - 0.0055, w2 - 0.004, w2, p + 0.0055, y0 - 0.0055); f.box("metal", u - 0.006, u + 0.006, w2 + 0.018, w2 + 0.03, y - 0.09, y + 0.09); for (const x of [-0.07, 0.07]) f.box("metal", u - 0.006, u + 0.006, w2, w2 + 0.018, y + x - 0.006, y + x + 0.006); }
  const sw = sunk ? min(0.56, b * 0.3) : 0, sd = min(0.42, d * 0.5), s2 = b - 0.16, s1 = s2 - sw, wa = (d - sd) / 2, wb = d - wa;
  if (sunk) { f.box("b", 0, s1, 0, d, y0, H); f.box("b", s2, b, 0, d, y0, H); f.box("b", s1, s2, 0, wa, y0, H); f.box("b", s1, s2, wb, d, y0, H); const R = (g, y) => [[s1 + g, wa + g, y], [s2 - g, wa + g, y], [s2 - g, wb - g, y], [s1 + g, wb - g, y]], T = R(-0.015, H + 0.003), Q = R(0.03, y0); f.sheet("metal", [...N(4, (c) => [T[c], T[(c + 1) % 4], Q[(c + 1) % 4], Q[c]]), Q]); const u = (s1 + s2) / 2, w = wb + 0.05; f.pipe("metal", curve([[u, w, H], [u, w, H + 0.27], [u, w - 0.08, H + 0.33], [u, w - 0.18, H + 0.31], [u, w - 0.22, H + 0.25]], 2), 0.011, 6); } else f.box("b", 0, b, 0, d, y0, H);
  const room = sunk ? s1 : b, hu = room / 2, gw = min(0.8, room - 0.2) / 2, gd = min(0.52, d - 0.24) / 2, z = min(gw / 0.4, gd / 0.26), r = 0.012, c = d / 2; f.box("b", hu - gw + r, hu + gw - r, c - gd + r, c + gd - r, H, H + 0.005); for (const x of [-1, 1]) { f.box("metal", hu - gw, hu + gw, c + x * (gd - r / 2) - r / 2, c + x * (gd - r / 2) + r / 2, H, h); f.box("metal", hu + x * (gw - r / 2) - r / 2, hu + x * (gw - r / 2) + r / 2, c - gd + r, c + gd - r, H, h); }
  for (const [u, w, q] of [[-0.245, 0.115, 0.08], [-0.24, -0.125, 0.095], [0, -0.005, 0.135], [0.245, 0.115, 0.08], [0.24, -0.125, 0.095]]) f.sheet("metal", N(16, (j) => { const V = (g, o) => [hu + u * z + g * z * cos(PI * o / 8), c + w * z + g * z * sin(PI * o / 8), H + 0.0065]; return [V(q, j), V(q, j + 1), V(q - 0.006, j + 1), V(q - 0.006, j)]; }), [0]);
}

/* ---- furniture families: one drawing per family. The size decides how many seats, mattresses, leaves, doors and shelves there are. ---- */
/* The same drawing with left and right swapped, seen from the front. */
const mirrored = (f, b) => ({ ...f, box: (c, p, q, ...r) => f.box(c, b - q, b - p, ...r), soft: (c, p, q, ...r) => f.soft(c, b - q, b - p, ...r),
  loft: (c, o) => f.loft(c, o.map((l) => l.map(([u, ...r]) => [b - u, ...r]))), sheet: (c, q, s) => f.sheet(c, q.map((l) => l.map(([u, ...r]) => [b - u, ...r])), s) });
/* end: "" straight, "corner" or "chaise" on the right side; left moves it to the left side. */
const familySofa = (end, left) => model((F, b, d, h) => {
  const f = left ? mirrored(F, b) : F, arm = min(0.2, b * 0.1), back = 0.14, w0 = end ? d - min(1, d * 0.62) : 0, e = end ? b - min(0.96, b * 0.4) : b - arm;
  const seat = min(0.44, h * 0.53), base = seat - 0.15, side = min(0.62, h * 0.75), front = end === "chaise" ? b - arm : b, rear = d - back, corner = end === "corner";
  for (const [u, w] of [[0.05, w0 + 0.05], [0.05, d - 0.1], [b - 0.1, d - 0.1], ...(end ? [[e + 0.04, 0.05], [front - 0.1, 0.05]] : [[b - 0.1, 0.05]])]) f.box("leg", u, u + 0.05, w, w + 0.05, 0, 0.06);
  f.box("a", arm - 0.04, end ? e + 0.02 : e + 0.04, w0 + 0.02, d - 0.05, 0.06, base); if (end) f.box("a", e, corner ? b - 0.05 : front, corner ? 0.05 : 0.01, d - 0.05, 0.06, base);
  f.soft("a", 0, arm, w0, d, 0.05, side, 0.05); f.soft("a", 0, b, rear, d, 0.05, h - 0.07, 0.05);
  if (corner) { f.soft("a", b - back, b, 0, d, 0.05, h - 0.07, 0.05); f.soft("a", e, b, 0, arm, 0.05, side, 0.05); } else f.soft("a", b - arm, b, w0, d, 0.05, side, 0.05);
  const pad = (p, q, r, s) => f.soft("b", p + 0.004, q - 0.004, r + 0.004, s - 0.004, base - 0.01, seat, 0.04), n = max(1, round((e - arm) / 0.75)), s = (e - arm) / n;
  const lean = (p, q) => f.soft("b", p + 0.008, q - 0.008, rear - 0.17, rear + 0.01, seat - 0.02, h, 0.06);
  for (const k of N(n, (k) => k)) { pad(arm + k * s, arm + (k + 1) * s, w0, rear); lean(arm + k * s, arm + (k + 1) * s); }
  if (end === "chaise") { pad(e, b - arm, 0, rear); lean(e, b - arm); }
  if (corner) {
    const m = max(1, round((w0 - arm) / 0.75)), t = (w0 - arm) / m, r = max(1, round((rear - arm) / 0.75)), v = (rear - arm) / r;
    N(m, (k) => pad(e, b - back, arm + k * t, arm + (k + 1) * t)); pad(e, b - back, w0, rear); lean(e, b - back - 0.17);
    N(r, (k) => f.soft("b", b - back - 0.17, b - back + 0.01, arm + k * v + 0.008, arm + (k + 1) * v - 0.008, seat - 0.02, h, 0.06));
  }
});
/* kind: "slats" with a slatted headboard, "drawers" with storage under, "box" without a headboard. One wide or two narrow mattresses. */
const familyBed = (kind) => model((f, b, d, h) => {
  const box = kind === "box", head = box ? 0 : 0.05, D = d - head, top = box ? h - 0.12 : min(0.54, h * 0.55), low = top - 0.2, n = b > 1.5 ? 2 : 1, m = b > 1.25 ? 2 : 1, i = box ? 0 : 0.03;
  if (box) N(n, (k) => { const s = b / n; f.box("a", k * s + 0.004, (k + 1) * s - 0.004, 0, D, min(0.12, h * 0.2), low); for (const u of [k * s + 0.05, (k + 1) * s - 0.1]) for (const w of [0.05, D - 0.1]) f.box("leg", u, u + 0.05, w, w + 0.05, 0, min(0.12, h * 0.2)); });
  else if (kind === "drawers") {
    f.box("gap", 0.02, b - 0.02, 0.02, D, 0.03, low); f.box("a", 0, b, 0, 0.02, 0, low + 0.05); for (const u of [0, b - 0.02]) { f.box("a", u, u + 0.02, 0, D, low, low + 0.05); f.box("a", u, u + 0.02, 0, D, 0, 0.05); N(2, (k) => f.box("a", u, u + 0.02, 0.024 + k * (D - 0.024) / 2, 0.016 + (k + 1) * (D - 0.024) / 2, 0.055, low - 0.03)); }
  } else {
    for (const u of [0, b - 0.03]) f.box("a", u, u + 0.03, 0.03, D, low - 0.09, low + 0.05); f.box("a", 0, b, 0, 0.03, low - 0.09, low + 0.05); f.box("a", 0.03, b - 0.03, 0.03, D, low - 0.03, low);
    for (const u of [0.01, b - 0.07]) f.box("a", u, u + 0.06, 0.01, 0.07, 0, low); if (n > 1) f.box("a", b / 2 - 0.03, b / 2 + 0.03, D / 2, D / 2 + 0.06, 0, low);
  }
  N(n, (k) => { const s = (b - 2 * i) / n; f.soft("linen", i + k * s + 0.003, i + (k + 1) * s - 0.003, i, D, low, top, 0.04); });
  f.soft("b", i, b - i, i ? 0.035 : 0.005, D * 0.66, top - 0.1, top + 0.05, 0.05); f.soft("linen", i + 0.005, b - i - 0.005, D * 0.6, D * 0.69, top - 0.02, top + 0.065, 0.03);
  N(m, (k) => { const s = (b - 2 * i) / m, u = i + (k + 0.5) * s, r = min(0.33, s / 2 - 0.04); f.soft("pillow", u - r, u + r, D - 0.5, D - 0.05, top - 0.01, top + 0.12, 0.05); });
  if (kind === "drawers") f.box("a", 0, b, D, d, 0, h);
  if (kind === "slats") { for (const u of [0, b - 0.06]) f.box("a", u, u + 0.06, D, d, 0, h); f.box("a", 0.06, b - 0.06, D, d, h - 0.08, h - 0.01); f.box("a", 0.06, b - 0.06, D, d, top - 0.08, top); const c = max(3, round((b - 0.12) / 0.11)); N(c - 1, (k) => { const u = 0.06 + (b - 0.12) * (k + 1) / c; f.box("a", u - 0.014, u + 0.014, D + 0.012, d - 0.012, top, h - 0.08); }); }
});
/* Round or oval, whichever the size says. base: "pedestal" or "legs"; shelf adds a board underneath. */
const familyRoundTable = (base, shelf) => model((f, b, d, h) => {
  const t = min(0.035, h * 0.08), u = b / 2, w = d / 2, y = h - t; f.rings("a", [[u, w, u * 0.97, w * 0.97, y], [u, w, u, w, y + t * 0.5], [u, w, u, w, h]], 36);
  if (base === "pedestal") { const r = min(0.05, u * 0.12), q = 0.52; f.rings("b", [[u, w, u * q, w * q, 0], [u, w, u * q, w * q, 0.02], [u, w, r * 2, r * 2, 0.05], [u, w, r, r, h * 0.2], [u, w, r, r, h * 0.8], [u, w, u * 0.4, w * 0.4, y]], 24); return; }
  f.rings("b", [[u, w, u * 0.62, w * 0.62, y - min(0.07, h * 0.12)], [u, w, u * 0.62, w * 0.62, y]], 28); if (shelf) f.rings("a", [[u, w, u * 0.62, w * 0.62, h * 0.34], [u, w, u * 0.62, w * 0.62, h * 0.34 + 0.018]], 28);
  for (const p of [-1, 1]) for (const q of [-1, 1]) f.pipe("b", [[u + p * u * 0.46, w + q * w * 0.46, y], [u + p * u * 0.62, w + q * w * 0.62, 0.002]], [0.026, 0.016], 8);
});
/* A table that grows with leaves: one more for every half metre of length. round = half circles at the ends. */
const familyExtendingTable = (rounded) => model((f, b, d, h) => {
  const t = min(0.035, h * 0.08), y = h - t, g = 0.003, R = rounded ? min(d / 2, b / 2) : 0, w = d / 2, n = max(0, round(rounded ? (b - d) / 0.5 : (b - 1.4) / 0.5)), leaf = n ? min(0.5, (b - 2 * R) / n) : 0, s = (b - n * leaf) / 2;
  if (rounded) for (const q of [0, 1]) { const arc = N(17, (k) => { const a = PI / 2 + PI * k / 16; return [R + R * cos(a), w + w * sin(a)]; }), l = [[s - g, 0], ...arc.reverse(), [s - g, d]].map(([u, v]) => [q ? b - u : u, v]); f.loft("a", [y, h].map((v) => l.map((p) => [...p, v]))); }
  else { f.box("a", 0, s - g, 0, d, y, h); f.box("a", b - s + g, b, 0, d, y, h); }
  N(n, (k) => f.box("a", s + k * leaf + g, s + (k + 1) * leaf - g, 0, d, y, h));
  const i = rounded ? min(0.3, R * 0.55) : 0.05, j = rounded ? d * 0.2 : 0.05, a = min(0.09, h * 0.14), l = min(0.07, d * 0.1); f.box("b", i, b - i, j, d - j, y - 0.012, y - 0.001);
  for (const [p, q, r, e] of [[i, b - i, j, j + 0.022], [i, b - i, d - j - 0.022, d - j], [i, i + 0.022, j, d - j], [b - i - 0.022, b - i, j, d - j]]) f.box("b", p, q, r, e, y - a, y);
  for (const u of [i - 0.01, b - i - l + 0.01]) for (const v of [j - 0.01, d - j - l + 0.01]) f.box("b", u, u + l, v, v + l, 0, y);
});
/* A board or cabinet with an L shape: the back arm along the wall, the other one on the left. s = depth of the arms, o = how far the front is set back. */
const ell = (f, c, b, d, s, o, y1, y2) => f.loft(c, [y1, y2].map((y) => [[s - o, d - s + o, y], [b, d - s + o, y], [b, d, y], [0, d, y], [0, 0, y], [s - o, 0, y]]));
const familyCornerDesk = (right) => model((F, b, d, h) => {
  const f = right ? mirrored(F, b) : F, s = min(0.7, b * 0.5, d * 0.5), t = 0.028, y = h - t; ell(f, "a", b, d, s, 0, y, h);
  for (const [u, w] of [[0.03, 0.03], [s - 0.08, 0.03], [0.03, d - 0.08], [b - 0.08, d - 0.08], [b - 0.08, d - s + 0.03]]) f.box("b", u, u + 0.05, w, w + 0.05, 0, y);
  f.box("b", 0.08, b - 0.08, d - 0.065, d - 0.045, y - 0.06, y); f.box("b", 0.045, 0.065, 0.08, d - 0.08, y - 0.06, y); f.box("b", 0.08, s - 0.08, 0.045, 0.065, y - 0.06, y); f.box("b", b - 0.065, b - 0.045, d - s + 0.08, d - 0.08, y - 0.06, y);
});
/* Beds up high for children. levels = how many beds, desk = a table top under the bed. */
const familyLoftBed = (levels, desk) => model((f, b, d, h) => {
  const p = 0.055, Y = levels > 1 ? [h * 0.2, h * 0.67] : [h * 0.74], ladder = min(0.4, b * 0.22), u0 = b - p - ladder;
  for (const u of [0, b - p]) for (const w of [0, d - p]) f.box("a", u, u + p, w, w + p, 0, h);
  Y.forEach((y, k) => {
    const up = k === Y.length - 1, m = min(0.13, h * 0.08);
    for (const w of [0.012, d - 0.037]) f.box("a", p, b - p, w, w + 0.025, y - 0.07, y + 0.05); f.box("a", p, b - p, 0.037, d - 0.037, y - 0.02, y);
    f.soft("linen", p, b - p, 0.045, d - 0.045, y, y + m, 0.03); f.soft(desk ? "cover" : "b", p + (b - 2 * p) * 0.36, b - p - 0.01, 0.04, d - 0.04, y + m - 0.05, y + m + 0.035, 0.035); f.soft("pillow", p + 0.04, p + min(0.45, b * 0.22), 0.15, d - 0.15, y + m - 0.01, y + m + 0.08, 0.04);
    for (const u of [0.012, b - 0.037]) { f.box("a", u, u + 0.025, p, d - p, y - 0.07, y + 0.05); f.box("a", u, u + 0.025, p, d - p, y + m + 0.04, y + m + 0.12); }
    if (up) { const g = (h - y - m) / 2; for (const v of [y + m + g * 0.55, h - 0.075]) { f.box("a", p, u0, 0.012, 0.032, v, v + 0.07); f.box("a", p, b - p, d - 0.032, d - 0.012, v, v + 0.07); } f.box("a", u0 - 0.04, u0, 0, 0.045, y - 0.07, h); }
  });
  const top = Y[Y.length - 1], n = max(3, round(top / 0.27)); f.box("a", u0 - 0.04, u0, 0, 0.035, 0, top); N(n, (k) => f.box("a", u0, b - p, 0.004, 0.034, top * (k + 0.75) / n - 0.02, top * (k + 0.75) / n + 0.02));
  if (desk) { const y = min(0.72, h * 0.41); f.box("b", p, b - p, d * 0.36, d - 0.04, y - 0.025, y); f.box("a", p, b - p, d - 0.06, d - 0.04, y - 0.14, y - 0.025); }
});
/* Kitchen modules share the plinth, the worktop and the depth of the handles, so that they line up side by side. */
const KITCHEN = (h) => ({ p: min(0.1, h * 0.12), t: min(0.04, h * 0.06), e: 0.03 });
const kitchenBody = (f, b, d, h) => { const { p, t, e } = KITCHEN(h); f.box("a", 0, b, e + 0.018, d, p, h - t); f.box("plinth", 0.004, b - 0.004, e + 0.06, d, 0, p); f.box("b", 0, b, 0, d, h - t, h); return { p, t, e, y: h - t }; };

/* ---- power, heating, water and shade: drawn from the measurements in makers' data sheets ---- */
/* A flat body that leans: its length, angle and thickness from the depth and the height it fills. Low side at the front. */
const slope = (d, h, thick) => {
  const t = min(thick, d, h); if (h <= t * 1.001) return { t, a: 0, l: d }; if (d <= t * 1.001) return { t, a: PI / 2, l: h };
  let lo = 0, hi = PI / 2 - 1e-6; const high = (a) => (d - t * sin(a)) * sin(a) / cos(a) + t * cos(a);
  for (let k = 0; k < 50; k++) { const a = (lo + hi) / 2; if (high(a) < h) lo = a; else hi = a; }
  return { t, a: lo, l: (d - t * sin(lo)) / cos(lo) };
};
/* s runs up along the slope and n out from it. */
const leaning = (f, { t, a }, y0 = 0) => {
  const S = (u, s, n) => [u, t * sin(a) + s * cos(a) - n * sin(a), y0 + s * sin(a) + n * cos(a)];
  return { S, slab: (c, u1, u2, s1, s2, n1, n2) => f.loft(c, [u1, u2].map((u) => [S(u, s1, n1), S(u, s2, n1), S(u, s2, n2), S(u, s1, n2)])), face: (u1, u2, s1, s2, n) => [S(u1, s1, n), S(u2, s1, n), S(u2, s2, n), S(u1, s2, n)] };
};
/* Solar panels of about 113 x 176 cm with 2 cm between them. The width decides how many side by side, the length of the slope how many
   above each other, and depth with height the angle: a height of 10 cm lies flat. They lie down when that fits the size better. */
const solarPanels = (ground) => model((f, b, d, h) => {
  const c = ground ? max(0, min(0.7, h - 0.1)) : 0, tilt = slope(d, h - c, 0.1), { t, l } = tilt, { S, slab, face } = leaning(f, tilt, c), gap = 0.02, one = [1.134, 1.762];
  const many = (size, side) => max(1, round((size + gap) / (side + gap))), part = (size, side) => (size + gap) / many(size, side) - gap, off = (size, side) => abs(Math.log(part(size, side) / side));
  const lying = off(b, one[1]) + off(l, one[0]) + 0.03 < off(b, one[0]) + off(l, one[1]), [pb, pl] = lying ? [one[1], one[0]] : one, nb = many(b, pb), nl = many(l, pl), w = part(b, pb), v = part(l, pl), n = nb * nl, e = 0.014;
  const U = (k) => k * (w + gap), V = (k) => k * (v + gap), top = t + 0.002, glass = [], cells = [], few = n <= 40; if (!few) slab("a", 0, b, 0, l, t * 0.7, t);
  const cut = n <= 8 ? [6, 18] : n <= 24 ? [6, 2] : [1, 2], [cu, cs] = lying ? [cut[1], cut[0]] : cut;
  N(nb, (i) => N(nl, (j) => {
    const u1 = U(i) + e, u2 = U(i) + w - e, s1 = V(j) + e, s2 = V(j) + v - e; if (few) slab("a", U(i), U(i) + w, V(j), V(j) + v, t * 0.7, t); glass.push(face(u1, u2, s1, s2, top));
    N(cu - 1, (k) => { const u = u1 + (u2 - u1) * (k + 1) / cu, r = lying && 2 * (k + 1) === cu ? 0.007 : 0.002; cells.push(face(u - r, u + r, s1, s2, top + 0.002)); }); N(cs - 1, (k) => { const s = s1 + (s2 - s1) * (k + 1) / cs, r = !lying && 2 * (k + 1) === cs ? 0.007 : 0.002; cells.push(face(u1, u2, s - r, s + r, top + 0.002)); });
  }));
  f.sheet("b", glass, [0]); f.sheet("line", cells, [0]);
  for (const j of N(nl, (j) => j)) for (const q of [0.22, 0.78]) slab("rail", 0.01, b - 0.01, V(j) + v * q - 0.02, V(j) + v * q + 0.02, t * 0.35, t * 0.7);
  const m = max(2, round(b / (ground ? 2.3 : 1.3)) + 1), r = ground ? 0.03 : 0.02;
  for (const u of N(m, (k) => 0.12 + (b - 0.24) * k / (m - 1))) { slab("rail", u - r, u + r, 0, l, 0, t * 0.35); if (ground) for (const q of [0.2, 0.8]) { const [, z, y] = S(u, l * q, 0); f.box("rail", u - r, u + r, z - 0.03, z + 0.03, 0, y + 0.01); } }
});
/* Flat ring that faces the front. */
const hoop = (f, c, u, w, y, r1, r2, n = 20) => f.sheet(c, N(n, (k) => [k, k + 1].flatMap((q, j) => (j ? [r2, r1] : [r1, r2]).map((r) => [u + r * cos(2 * PI * q / n), w, y + r * sin(2 * PI * q / n)]))), [0]);
/* A rounded square that faces the front, as an outline. */
const softSquare = (u, w, y, ru, ry, n = 20, p = 0.55) => N(n, (k) => { const a = 2 * PI * (k + 0.5) / n, g = (v) => Math.sign(v) * abs(v) ** p; return [u + ru * g(cos(a)), w, y + ry * g(sin(a))]; });
/* Round water heater: an insulated tank with a lid over the thermostat and pipes. */
const roundTank = (wall) => model((f, b, d, h) => {
  const u = b / 2, w = d / 2, R = (r, y) => [u, w, u * r, w * r, y], y0 = wall ? min(0.05, h * 0.08) : min(0.03, h * 0.04), y1 = wall ? h : h - min(0.05, h * 0.05), c = u * 0.36, m = wall ? y0 + (h - y0) * 0.16 : h * 0.2;
  f.rings("a", [R(0.9, y0), R(1, y0 + 0.03), R(1, y1 - 0.05), R(0.93, y1 - 0.015), R(0.75, y1)], 24); f.box("b", u - c, u + c, 0, w * 0.4, m - min(0.14, h * 0.07), m + min(0.14, h * 0.07)); disc(f, "dial", u, -0.002, 0.01, m + min(0.07, h * 0.035), 0.028, 12);
  if (wall) { for (const s of [-1, 1]) { f.rings("copper", [[u + s * u * 0.3, w, 0.011, 0.011, 0], [u + s * u * 0.3, w, 0.011, 0.011, y0 + 0.01]], 8); f.box("b", u + s * u * 0.45 - 0.02, u + s * u * 0.45 + 0.02, d * 0.85, d, y0 + (h - y0) * 0.72, y0 + (h - y0) * 0.8); } }
  else { for (const k of N(3, (k) => PI / 2 + 2 * PI * k / 3)) f.rings("b", [[u + u * 0.72 * cos(k), w - w * 0.72 * sin(k), 0.025, 0.025, 0], [u + u * 0.72 * cos(k), w - w * 0.72 * sin(k), 0.025, 0.025, y0 + 0.004]], 8); for (const s of [-1, 1]) f.rings("copper", [[u + s * u * 0.35, w * 1.2, 0.011, 0.011, y1 - 0.01], [u + s * u * 0.35, w * 1.2, 0.011, 0.011, h]], 8); }
});

export const homeTemplates = () => ({
  builtInWardrobe: model((f, b, d, h) => {
    const n = max(1, round(b / 0.56)), m = h > 2.05 ? h * 0.78 : h, s = b / n;
    f.box("b", 0.004, b - 0.004, 0.018, d, 0.1, h); f.box("a", 0, b, 0.07, d, 0, 0.1); f.shell("a", 0.1, h);
    f.doors("a", n, 0, b, 0.1, m, 0.004).forEach((u, k) => {
      const v = u + (k % 2 || n === 1 ? -1 : 1) * (s / 2 - 0.035); f.bow("metal", v, 1.05, 0.13); if (m < h) f.bow("metal", v, m + 0.12, 0.11);
    });
    if (m < h) f.doors("a", n, 0, b, m, h, 0.004);
  }),
  /* The duvet hangs over the edge, and b and d are measured outside it. */
  boxSpringBed: model((f, b, d, h) => {
    const g = 0.13, D = d - g, e = 0.02, n = b > 1.3 ? 2 : 1, s = (b - 2 * e) / n, top = min(0.58, h * 0.5);
    for (const k of N(n, (k) => k)) {
      const p = e + k * s + 0.006, q = e + (k + 1) * s - 0.006;
      f.box("a", p, q, e + 0.012, D, 0.09, top * 0.52); f.box("a", p, q, e + 0.012, D, top * 0.53, top * 0.86);
      for (const u of [p + 0.06, q - 0.1]) for (const w of [0.1, D - 0.12]) f.box("leg", u, u + 0.04, w, w + 0.04, 0, 0.09);
    }
    f.box("linen", e, b - e, e, D, top * 0.86, top);
    const nu = 12, nd = 9, L = 0.7 * D, t = (i, k) => [b * i / nu, L * k / nd, min(i, nu - i, k) === 0 ? top - 0.18 : top + 0.075 + 0.018 * sin(i * 1.7 + k * 0.9) + 0.014 * cos(k * 1.9 - i * 0.6) - (k === nd ? 0.05 : 0)];
    f.sheet("linen", N(nu * nd, (q) => { const i = q % nu, k = (q / nu) | 0; return [t(i, k), t(i + 1, k), t(i + 1, k + 1), t(i, k + 1)]; }), [0]);
    for (const k of N(n, (k) => k)) { const u = e + (k + 0.5) * s, w = D - 0.27, r = min(0.36, s * 0.42); f.rings("pillow", [[u, w, r * 0.9, 0.2, top], [u, w, r, 0.24, top + 0.06], [u, w, r * 0.9, 0.2, top + 0.12], [u, w, r * 0.5, 0.1, top + 0.15]]); }
    const c = 0.18, nx = 2 * min(18, round(b / 0.09)), rows = 10, arch = (u) => h - 0.13 * (1 - min(1, min(u, b - u) / 0.42)) ** 2, low = top - 0.06;
    const tuft = (i, k) => { const u = b * i / nx, y = low + (arch(u) - low) * k / rows, p = u / c, q = y / c, e = k % rows === 0 || i % nx === 0 ? 0.4 : 1; return [u, D + 0.055 - 0.045 * e * sqrt(abs(sin(PI * (p + q) / 2) * sin(PI * (p - q) / 2))), y]; };
    f.sheet("b", N(nx * rows, (q) => { const i = q % nx, k = (q / nx) | 0; return [tuft(i, k), tuft(i + 1, k), tuft(i + 1, k + 1), tuft(i, k + 1)]; }), [0]);
    for (const i of N(nx, (i) => i)) { const p = b * i / nx, q = b * (i + 1) / nx, y = [arch(p), arch(q)]; f.sheet("b", [[[p, D + 0.05, y[0]], [q, D + 0.05, y[1]], [q, d, y[1]], [p, d, y[0]]], [[q, d, h - 0.14], [p, d, h - 0.14], [p, d, y[0]], [q, d, y[1]]]], [0]); }
    f.box("b", 0, b, D + 0.056, d, 0, h - 0.13);
  }),
  slattedCot: model((f, b, d, h) => {
    const t = h - 0.04, n = max(6, round((b - 0.06) / 0.095));
    for (const u of [0, b - 0.03]) { f.box("a", u, u + 0.03, 0.04, d - 0.04, 0.12, t - 0.02); for (const w of [0, d - 0.045]) f.box("a", u - 0.004, u + 0.041, w, w + 0.045, 0, t); }
    for (const w of [0.008, d - 0.036]) {
      f.box("a", 0.03, b - 0.03, w, w + 0.028, t - 0.06, t - 0.02); f.box("a", 0.03, b - 0.03, w, w + 0.028, 0.22, 0.27);
      for (let i = 1; i < n; i++) { const u = 0.03 + (b - 0.06) * i / n; f.box("a", u - 0.014, u + 0.014, w + 0.008, w + 0.02, 0.27, t - 0.06); }
    }
    f.box("b", 0.035, b - 0.035, 0.04, d - 0.04, 0.27, min(0.42, t - 0.1));
    const y = min(0.42, t - 0.1); f.box("b", 0.035, b - 0.035, 0.04, 0.055, y, y + 0.17); for (const u of [0.035, b - 0.05]) f.box("b", u, u + 0.015, 0.055, d * 0.75, y, y + 0.17);   // padded bumper on the wall side
  }),
  ladderBackChair: model((f, b, d, h) => {
    const t = 0.035, s = min(0.46, h * 0.55);
    for (const u of [0, b - t]) { f.box("b", u, u + t, 0.02, 0.02 + t, 0, s - 0.04); f.box("b", u, u + t, d - t, d, 0, h); }
    f.box("a", 0, b, 0, d, s - 0.04, s); for (const k of [0.36, 0.63, 0.9]) f.box("a", t, b - t, d - 0.028, d - 0.008, s + (h - s) * k - 0.025, s + (h - s) * k + 0.025);
  }),
  framedSketch: model((f, b, d, h) => {
    const m = min(b, h) * 0.05; f.box("a", 0, b, d * 0.2, d, 0, h); f.box("b", m, b - m, d * 0.1, d * 0.2, m, h - m);
    for (const [u, y, p, q, c] of [[0.5, 0.7, 0.13, 0.11, "ink"], [0.5, 0.5, 0.1, 0.1, "ink"], [0.52, 0.32, 0.16, 0.06, "wash"]]) f.sheet(c, [N(12, (i) => [u * b + p * b * cos(PI * i / 6), 0, y * h + q * h * sin(PI * i / 6)])]);
  }),
  featherPendant: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, R = min(b, d) / 2 / 1.05, H = R * 0.7, c = roof - h + H * 1.05, q = (a, v, s) => [u + s * R * cos(v) * cos(a), w - s * R * cos(v) * sin(a), c + s * H * sin(v)], quads = [];
    f.rings("l", [-1.3, -0.7, 0, 0.7, 1.3].map((v) => [u, w, R * 0.78 * cos(v), R * 0.78 * cos(v), c + H * 0.78 * sin(v)]));
    for (const j of N(8, (j) => j)) { const v = -1.25 + 2.5 * j / 7, n = max(7, round(20 * cos(v))), e = 0.62 * PI / n; for (const i of N(n, (i) => i)) { const a = 2 * PI * (i + 0.5 * (j % 2)) / n; quads.push([q(a - e, v + 0.22, 0.8), q(a - e, v - 0.26, 1.05), q(a + e, v - 0.3, 1), q(a + e, v + 0.22, 0.82)]); } }
    f.sheet("a", quads); f.tube("b", [[u, w, c + H * 0.8], [u, w, roof - 0.02]], 0.004, 5); f.rings("b", [[u, w, 0.02, 0.02, roof - 0.07], [u, w, 0.05, 0.05, roof]], 12);
  }),
  tallCisternToilet: model((f, b, d, h) => {
    const u = b / 2, c = (d - 0.16) / 2, a = min(0.19, b / 2), s = min(0.42, h * 0.55), t = min(0.19, b / 2), r = d - 0.09;
    f.rings("a", [[u, c + 0.06, a * 0.55, c * 0.55, 0], [u, c + 0.05, a * 0.6, c * 0.62, s * 0.48], [u, c + 0.01, a * 0.95, c * 0.95, s * 0.9], [u, c, a, c, s]], 18);
    f.rings("a", [[u, c, a * 1.02, c, s + 0.002], [u, c, a * 1.02, c, s + 0.024], [u, c, a * 0.86, c * 0.86, s + 0.038]], 18); f.box("a", u - 0.11, u + 0.11, d - 0.22, d - 0.02, 0, s + 0.02);
    f.box("a", u - t, u + t, d - 0.19, d, s, h - 0.025); f.box("a", u - t - 0.006, u + t + 0.006, d - 0.196, d, h - 0.022, h); f.rings("b", [[u, r, 0.032, 0.02, h], [u, r, 0.032, 0.02, h + 0.008]], 10);
  }),
  /* The height of a washbasin includes its tap (TAP). */
  vanityUnit: model((f, b, d, H) => {
    const h = H - TAP, y = h - 0.055; f.box("b", 0.012, b - 0.012, 0.024, d, 0, y); f.box("a", 0.01, b - 0.01, 0.002, 0.024, 0, y - 0.006); for (const u of [0.01, b - 0.016]) f.box("a", u, u + 0.006, 0.01, d, 0, y);
    f.basin("basin", b * 0.2, b * 0.8, 0.05, d - 0.13, h, 0.09); f.tap("metal", b / 2, d - 0.07, h);
  }),
  mirrorLightShelf: model((f, b, d, h) => {
    f.box("a", 0, b, d - 0.02, d, 0.02, h - 0.03); f.box("b", 0.03, b - 0.03, d - 0.024, d - 0.02, 0.06, h - 0.06); f.box("a", 0, b, d * 0.2, d, 0, 0.02); f.box("a", 0, b, 0, d, h - 0.03, h);
    const n = b > 0.6 ? 4 : 2; for (const k of N(n, (k) => k)) f.spot("light", b * (k + 0.5) / n, d * 0.4, h - 0.03);
  }),
  mirrorCabinet: model((f, b, d, h) => { f.box("a", 0, b, 0.006, d, 0, h); f.doors("b", max(1, round(b / 0.6)), 0, b, 0, h, 0.002, 0.006); }),
  doorCabinet: cabinet(true), handlelessCabinet: cabinet(false),
  rainShower: model((f, b, d, h) => {
    const u = b / 2, r = min(b / 2, 0.13); f.box("a", u - 0.01, u + 0.01, d - 0.04, d - 0.02, 0.04, h); f.box("a", u - 0.01, u + 0.01, r, d - 0.02, h - 0.02, h);
    f.rings("a", [[u, r, r, r, h - 0.05], [u, r, r, r, h - 0.035], [u, r, 0.02, 0.02, h - 0.01]], 16); f.box("a", 0, b, d - 0.06, d, 0, 0.04); f.box("b", u - 0.02, u + 0.02, d - 0.1, d - 0.04, h * 0.66, h * 0.69); f.tube("b", [[u + 0.03, d - 0.05, 0.04], [u + 0.09, d - 0.07, h * 0.3], [u + 0.02, d - 0.07, h * 0.67]], 0.006, 5);
  }),
  mosaicPanel: model((f, b, d, h) => {
    const n = max(2, round(b / 0.06)), m = max(2, round(h / 0.06)), p = b / n, q = h / m, key = ["a", "a", "grey", "light", "b", "a", "a"]; f.box("grout", 0, b, d * 0.4, d, 0, h);
    for (const c of ["a", "grey", "light", "b"]) f.out.push(...(() => { const g = frame(b, d); g.sheet(c, N(n * m, (k) => k).filter((k) => key[((k % n) * 5 + ((k / n) | 0) * 3 + (k % n) * ((k / n) | 0)) % 7] === c).map((k) => { const u = (k % n) * p, y = ((k / n) | 0) * q; return [[u + 0.002, 0, y + 0.002], [u + p - 0.002, 0, y + 0.002], [u + p - 0.002, 0, y + q - 0.002], [u + 0.002, 0, y + q - 0.002]]; })); return g.out.filter((x) => x.p.length); })());
  }),
  compactBasin: model((f, b, d, H) => { const h = H - TAP; f.box("b", 0.02, b - 0.02, 0.03, d, 0, h - 0.14); f.box("a", 0, b, 0, d, h - 0.14, h - 0.105); f.basin("a", 0.05, b - 0.05, 0.03, d - 0.07, h, 0.1); f.tap("metal", b / 2, d - 0.035, h); }),
  bathShelfRail: model((f, b, d, h) => {
    f.box("a", 0, b, 0, d, h * 0.72, h * 0.75); f.box("a", 0, b, 0, 0.01, h * 0.75, h * 0.79); f.box("light", b * 0.55, b * 0.85, d * 0.5, d * 0.65, h * 0.75, h);
    f.box("metal", b * 0.45, b, d * 0.45, d * 0.6, h * 0.48, h * 0.505); f.box("b", b * 0.55, b * 0.9, d * 0.35, d * 0.7, 0, h * 0.5); f.box("metal", b * 0.08, b * 0.36, d * 0.1, d, h * 0.42, h * 0.445); f.box("light", b * 0.1, b * 0.34, 0, d * 0.85, h * 0.25, h * 0.42);
  }),
  glassOven: model((f, b, d, h) => {
    f.box("a", 0, b, 0, d, 0, h); f.box("b", 0.05, b - 0.05, -0.004, 0, 0.05, h - 0.17); f.box("screen", b * 0.38, b * 0.62, -0.004, 0, h - 0.05, h - 0.015);
    for (const u of [b * 0.2, b * 0.8]) f.knob("metal", u, h - 0.032, 0.018); f.pull("metal", b / 2, h - 0.11, b * 0.82, true);
  }),
  builtInMicrowave: model((f, b, d, h) => { f.box("a", 0, b, 0, d, 0, h); f.box("b", 0.03, b * 0.72, -0.004, 0, 0.03, h - 0.03); f.box("screen", b * 0.77, b - 0.03, -0.004, 0, h - 0.09, h - 0.04); f.pull("metal", b * 0.745, h / 2, h * 0.7, false, 0.018); f.knob("metal", b * 0.87, h * 0.25, 0.02); }),
  photoFridge: model((f, b, d, h) => {
    const w = 0.048; f.box("a", 0, b, w, d, 0, h); bar(f, "b", b - 0.05, h * 0.68, h * 0.42, w, true);   // the handle is part of the depth
    const keys = ["light", "p1", "p2", "p3", "light", "p4"], n = max(1, Math.floor((b - 0.2) / 0.105));
    for (const k of N(4 * n, (k) => k)) { const u = 0.07 + 0.105 * (k % n) + 0.012 * (k % 3), y = h * 0.58 + 0.145 * ((k / n) | 0) + 0.02 * ((k * 5) % 3), wide = k % 3 === 1; f.box(keys[(k * 5 + 1) % 6], u, u + (wide ? 0.09 : 0.07), w - 0.003, w, y, y + (wide ? 0.07 : 0.1)); }
  }),
  chimneyHood: model((f, b, d, h) => {
    const p = min(0.187, b / 3), q = min(0.115, d / 3), t = min(0.055, h * 0.2); f.box("a", 0, b, 0, d, 0.004, t); f.box("a", b / 2 - p, b / 2 + p, d / 2 - q, d / 2 + q, t, h); f.box("b", 0.14, b - 0.14, 0.07, d - 0.07, 0, 0.004);
    for (const u of [0.08, b - 0.08]) f.spot("light", u, d / 2, 0.004); for (const k of N(4, (k) => k)) f.box("b", b / 2 - 0.06 + k * 0.035, b / 2 - 0.045 + k * 0.035, -0.003, 0, t * 0.35, t * 0.65);
    for (const w of [d / 2 - q - 0.002, d / 2 + q]) for (const k of N(5, (k) => k)) f.box("b", b / 2 - 0.06, b / 2 + 0.06, w, w + 0.002, h - 0.22 + k * 0.025, h - 0.21 + k * 0.025);
  }),
  drawerWardrobe: model((f, b, d, h) => {
    const s = min(0.23, h * 0.12), y = 0.05 + 3 * s; f.box("b", 0.005, b - 0.005, 0.018, d, 0, h); f.shell("a", 0, h); f.doors("a", 1, 0, b, y, h); f.knob("knob", b - 0.05, h * 0.52);
    for (const k of [0, 1, 2]) { f.doors("a", 1, 0, b, 0.05 + s * k, 0.05 + s * (k + 1)); f.knob("knob", b / 2, 0.05 + s * (k + 0.7)); }
  }),
  playKitchen: model((f, b, d, h) => {
    const t = h * 0.48, w = d * 0.45; f.box("a", 0, b, 0.012, d, 0, t); f.box("b", -0.01, b + 0.01, -0.01, d, t, t + 0.022); f.doors("a", 2, 0, b, 0.05, t - 0.07); f.box("dark", 0.05, b / 2 - 0.05, -0.002, 0, 0.14, t - 0.14);
    f.pull("metal", b / 4, t - 0.1, 0.15, true, 0.015); f.pull("metal", b * 0.56, t * 0.6, 0.1, false, 0.015); for (const k of [0, 1, 2]) f.knob("metal", 0.06 + k * 0.08, t - 0.035, 0.01);
    for (const u of [0.09, 0.21]) f.rings("dark", [[u, d / 2, 0.05, 0.05, t + 0.022], [u, d / 2, 0.05, 0.05, t + 0.026]]); const u = b * 0.74; f.rings("metal", [[u, d / 2, 0.085, 0.085, t + 0.022], [u, d / 2, 0.085, 0.085, t + 0.027]], 16); f.box("metal", u - 0.007, u + 0.007, d - 0.07, d - 0.055, t + 0.02, t + 0.15); f.box("metal", u - 0.007, u + 0.007, d - 0.14, d - 0.055, t + 0.14, t + 0.15);
    for (const v of [0, b - 0.015]) f.box("a", v, v + 0.015, w, d, t, h); f.box("a", 0, b, d - 0.012, d, t, h); for (const y of [h - 0.22, h - 0.015]) f.box("a", 0, b, w, d, y, y + 0.015); f.box("a", 0.02, b * 0.55, d * 0.5, d - 0.02, h - 0.205, h - 0.03); f.box("dark", 0.04, b * 0.42, d * 0.5 - 0.003, d * 0.5, h - 0.18, h - 0.05);
  }),
  kidsTableSet: model((f, b, d, H) => {
    const h = H / 1.12, p = b - 0.3, t = 0.024, e = 0.28; f.box("a", 0, p, 0, d, h - 0.022, h); f.box("a", 0.05, p - 0.05, 0.05, d - 0.05, h - 0.08, h - 0.022); for (const u of [0.02, p - 0.055]) for (const w of [0.02, d - 0.055]) f.box("a", u, u + 0.035, w, w + 0.035, 0, h - 0.022);
    for (const w0 of d > 0.62 ? [d * 0.25 - e / 2, d * 0.75 - e / 2] : [d / 2 - e / 2]) {
      const u0 = p + 0.02, u1 = u0 + e; for (const w of [w0, w0 + e - t]) { f.box("b", u0, u0 + t, w, w + t, 0, h * 0.58); f.box("b", u1 - t, u1, w, w + t, 0, h * 1.12); }
      f.box("b", u0, u1, w0, w0 + e, h * 0.58, h * 0.62); f.box("b", u1 - t, u1, w0, w0 + e, h * 0.98, h * 1.12); for (const k of [1, 2, 3]) f.box("b", u1 - 0.018, u1 - 0.008, w0 + e * k / 4 - 0.008, w0 + e * k / 4 + 0.008, h * 0.62, h * 0.98);
    }
  }),
  toolBoard: model((f, b, d, h) => {
    const w = min(0.03, d / 2); f.box("a", 0, b, w, d, 0, h);
    for (let i = 0, u = 0.09; u <= b - 0.08; i++, u += 0.17) {
      const k = i % 4;
      if (!k) { f.sheet("metal", [[[u - 0.02, w * 0.7, h - 0.48], [u + 0.02, w * 0.7, h - 0.48], [u + 0.055, w * 0.7, h - 0.17], [u - 0.055, w * 0.7, h - 0.17]]]); f.box("b", u - 0.05, u + 0.05, w * 0.4, w, h - 0.17, h - 0.08); }
      else if (k === 1) { f.box("b", u - 0.012, u + 0.012, w * 0.3, w, h - 0.4, h - 0.12); f.box("metal", u - 0.055, u + 0.055, w * 0.15, w, h - 0.14, h - 0.1); }
      else if (k === 2) { f.sheet("red", [-1, 1].map((s) => [[u + s * 0.03 - 0.009, w * 0.6, h - 0.32], [u + s * 0.03 + 0.009, w * 0.6, h - 0.32], [u + s * 0.006 + 0.008, w * 0.6, h - 0.17], [u + s * 0.006 - 0.008, w * 0.6, h - 0.17]])); f.box("metal", u - 0.015, u + 0.015, w * 0.45, w * 0.85, h - 0.18, h - 0.1); }
      else for (const j of [0, 1, 2]) f.box("metal", u - 0.05 + j * 0.045, u - 0.032 + j * 0.045, w * 0.5, w * 0.9, h - 0.34 + j * 0.05, h - 0.1);
    }
    f.box("metal", 0.04, b - 0.04, 0, w, 0.1, 0.115); for (let i = 0, u = 0.09; u < b - 0.05; i++, u += 0.09) { f.box(["blue", "red", "b"][i % 3], u - 0.011, u + 0.011, w * 0.1, w * 0.85, 0.115, 0.19); f.box("metal", u - 0.004, u + 0.004, w * 0.4, w * 0.7, 0.03, 0.1); }
  }),
  /* Quilted hammock with pointed ends on a straight steel stand; the long side is b. */
  quiltedHammock: model((f, b, d, h) => {
    const e = b / 2, c = 0.855 * d / 2, foot = e - 0.31 * e, top = h - 0.03, tip = e - 0.2, V = (x, y, z) => [e + y, d / 2 + x, z], T = (k, pts, r, n) => f.tube(k, pts.map((q) => V(...q)), r, n), half = c * 0.9;
    T("b", [[0, -foot, 0.045], [0, foot, 0.045]], 0.03, 8);
    for (const s of [-1, 1]) {
      T("b", [[0, s * foot, 0.045], [0, s * (foot + 0.09), 0.17], [0, s * (e - 0.03), top]], 0.03, 8); T("b", [[-half, s * foot, 0.045], [half, s * foot, 0.045]], 0.03, 8);
      for (const k of [-1, 1]) T("b", [[k * (half - 0.04), s * foot, 0.045], [k * c, s * foot, 0.045]], 0.043, 10);
      T("metal", [[0, s * (e - 0.03), top], [0, s * (tip + 0.05), top - 0.11]], 0.008, 5); T("trim", [[0, s * (tip + 0.06), top - 0.1], [0, s * (tip - 0.03), top - 0.16]], 0.026, 6);
    }
    const R = min(10, max(4, round(b / 0.32))), S = 3, M = 8, L = R * S, side = c * 1.06, wide = (t) => { t = abs(t); return t > 0.6 ? 0.04 + (side - 0.04) * (1 - t) / 0.4 : side + 0.05 * cos(PI / 2 * t / 0.6); };
    const pt = (i, k, puff = 1, down = 0) => { const t = -1 + 2 * i / L, v = -1 + 2 * k / M, a = sin(PI * (i % S) / S) * sqrt(max(0, 1 - v * v)) * (k === M / 2 ? 0.55 : 1) * min(1, 3 * (1 - abs(t))); return V(v * wide(t), t * tip, top - 0.15 - h * 0.49 * (1 - t * t) + 0.2 * v * v * (1 - t * t) + 0.045 * puff * a - down); };
    f.sheet("a", N(L * M, (q) => { const i = (q / M) | 0, k = q % M; return [pt(i, k), pt(i, k + 1), pt(i + 1, k + 1), pt(i + 1, k)]; }), [0]);
    for (let i = S; i < L; i += S) f.sheet("trim", N(M, (k) => { const p = pt(i, k, 0, -0.004), q = pt(i, k + 1, 0, -0.004); return [[p[0] - 0.006, p[1], p[2]], [p[0] + 0.006, p[1], p[2]], [q[0] + 0.006, q[1], q[2]], [q[0] - 0.006, q[1], q[2]]]; }), [0]);
    for (const k of [0, M]) f.tube("trim", N((L / 2 | 0) + 1, (i) => pt(min(L, i * 2), k)), 0.02, 6);
    f.sheet("red", [[V(0.03, -tip + 0.1, top - 0.13), V(0.11, -tip + 0.16, top - 0.1), V(0.11, -tip + 0.12, top - 0.07), V(0.03, -tip + 0.06, top - 0.1)]]);
  }),
  /* U-shaped sofa seen from its open side: armrest and chaise on the left, an open end on the right. */
  chaiseSofa: model((f, b, d, h) => {
    const arm = min(0.25, b * 0.09), D = min(0.95, d * 0.45), long = min(1.6, d * 0.75), wide = min(0.85, b * 0.26), corner = b - min(0.95, b * 0.3), seat = min(0.42, h * 0.52), base = seat - 0.17, top = h - 0.2, r = 0.2;
    const end = d - D, chaise = d - long, stop = min(0.6, d * 0.28), n = max(1, round((corner - arm - wide) / 0.7)), s = (corner - arm - wide) / n, edge = [arm, arm + wide, ...N(n, (k) => arm + wide + (k + 1) * s)];
    for (const [u, w] of [[0.06, d - 0.08], [0.06, end + 0.12], [arm + 0.06, chaise + 0.12], [arm + wide - 0.1, chaise + 0.12], [corner - 0.1, end + 0.12], [corner + 0.06, 0.12], [b - 0.1, 0.12], [b - 0.1, d - 0.08]]) f.box("leg", u, u + 0.05, w - 0.05, w, 0, 0.06);
    f.box("a", 0, b, end, d, 0.06, base); f.box("a", arm, arm + wide, chaise, end, 0.06, base); f.box("a", corner, b, 0, end, 0.06, base);
    f.box("a", 0, b, d - 0.1, d, base, top); f.box("a", b - 0.1, b, stop, d - 0.1, base, top); f.soft("a", 0, arm, end - 0.06, d - 0.02, base - 0.02, min(0.6, h * 0.74), 0.07);
    const pad = (u1, u2, w1, w2) => f.soft("b", u1 + 0.005, u2 - 0.005, w1 + 0.005, w2 - 0.005, base - 0.01, seat, 0.035);
    pad(arm, arm + wide, chaise, d - 0.12); N(n, (k) => pad(edge[k + 1], edge[k + 2], end, d - 0.12)); pad(corner, b - 0.12, end, d - 0.12); pad(corner, b - 0.02, 0, end);
    [...edge, b - 0.1 - r].slice(1).forEach((u, k) => f.soft("b", edge[k] + 0.008, u - 0.008, d - 0.1 - r, d - 0.1, seat - 0.02, h, 0.06));
    const m = max(1, round((d - 0.1 - stop) / 0.75)), t = (d - 0.1 - stop) / m; N(m, (k) => f.soft("b", b - 0.1 - r, b - 0.1, stop + k * t + 0.008, stop + (k + 1) * t - 0.008, seat - 0.02, h, 0.06));
  }),
  /* Wing chair with a rope-wound frame in one piece, stretched ropes, a seat cushion and splayed legs. */
  ropeWingChair: model((f, b, d, h) => {
    const S = place(b, d, h, 0.82, 0.83, 1.09, 0.36), span = (l) => l.map((q) => S(...q)), rear = (y) => 0.22 - 0.25 * (y - 0.42) / 0.6, half = (y) => 0.12 + 0.06 * (y - 0.4) / 0.6;
    const low = curve([[0, 0.74, 0.36], [0.18, 0.73, 0.36], [0.28, 0.69, 0.385], [0.35, 0.62, 0.45], [0.385, 0.54, 0.55], [0.39, 0.44, 0.62], [0.36, 0.36, 0.625], [0.31, 0.31, 0.58], [0.275, 0.285, 0.53]]);
    const high = curve([[0.275, 0.285, 0.53], [0.285, 0.25, 0.62], [0.315, 0.19, 0.76], [0.345, 0.12, 0.9], [0.355, 0.07, 1], [0.33, 0.03, 1.05], [0.27, 0, 1.065], [0.15, -0.025, 1.045], [0, -0.035, 1.035]]);
    const line = [...low, ...high.slice(1)], side = high.filter(([u, , y]) => u > 0.2 && y <= 1.051), arm = low.filter(([u, w]) => w >= 0.31 || u < 0.32);
    f.pipe("a", span([...line, ...line.slice(1, -1).reverse().map(([u, w, y]) => [-u, w, y])]), 0.02, 5, true);
    const across = ([u, w, y], r, w2, y2) => span([[u, w, y], [r, w2, y2], [-r, w2, y2], [-u, w, y]]);
    f.bands("a", N(44, (k) => 0.4 + 0.0145 * k).map((y) => across(y > 0.53 ? at(side, 2, y) : [0.275, 0.285 + 0.15 * (0.53 - y), 0.53 - 0.5 * (0.53 - y)], half(y), rear(y), y)), [0, 0, 0.007]);
    f.bands("a", N(33, (k) => 0.25 + 0.0145 * k).map((w) => { const q = at(arm, 1, max(w, 0.29)); return across(q, min(0.23, q[0] * 0.62), w, 0.345 + 0.015 * (0.7 - w)); }), [0, 0.007, 0]);
    f.bands("a", [-1, 1].flatMap((s) => [...[[1, 0], [1.45, 0.045]].map(([k, e]) => span([0.38, 0.6, 0.8, 1.035].map((y) => [s * k * half(y), rear(y) + e - 0.004, y]))), span([[s * 0.215, 0.24, 0.348], [s * 0.215, 0.62, 0.342]])]), [0.024, 0, 0]);
    const pad = (i, y) => [[-0.16, 0.25], [0.16, 0.25], [0.21, 0.3], [0.21, 0.63], [0.15, 0.68], [-0.15, 0.68], [-0.21, 0.63], [-0.21, 0.3]].map(([u, w]) => S(u - Math.sign(u) * i, w + (w < 0.46 ? i : -i), y));
    f.loft("cushion", [pad(0, 0.355), pad(0, 0.375), pad(0.025, 0.4)]); splayedLegs(f, S, 0.19, 0.6, 0.24, 0.335);
  }),
  /* Footstool to the rope wing chair: a rounded rope-wound frame with raised sides. */
  ropeFootstool: model((f, b, d, h) => {
    const S = place(b, d, h, 0.66, 0.54, 0.456), B = 0.31, D = 0.25, e = 0.55, pot = (t) => Math.sign(t) * abs(t) ** e, rise = (u) => 0.36 + 0.075 * (abs(u) / B) ** 2.6;
    f.pipe("a", N(40, (k) => { const u = B * pot(cos(PI * k / 20)); return S(u, D * pot(sin(PI * k / 20)), rise(u)); }), 0.019, 6, true);
    f.bands("a", N(33, (k) => -D + 0.02 + 0.0145 * k).map((w) => { const u = B * max(0, 1 - (abs(w) / D) ** (2 / e)) ** (e / 2), r = min(0.17, u * 0.6); return [[u, w, rise(u)], [r, w, 0.345], [-r, w, 0.345], [-u, w, rise(u)]].map((q) => S(...q)); }), [0, 0.007, 0]);
    f.bands("a", [-0.225, -0.165, 0.165, 0.225].map((u) => [S(u, -D + 0.015, rise(u) - 0.02), S(u, D - 0.015, rise(u) - 0.02)]), [0.02, 0, 0]); splayedLegs(f, S, 0.16, 0.13, -0.13, 0.335);
  }),
  /* Small round table on three splayed legs. */
  tripodSideTable: model((f, b, d, h) => {
    const t = min(0.022, h * 0.1), P = (k, r, y) => { const a = PI / 2 + 2 * PI * k / 3; return [b / 2 + r * b / 2 * cos(a), d / 2 - r * d / 2 * sin(a), y]; };
    f.rings("a", [[b / 2, d / 2, b / 2, d / 2, h - t], [b / 2, d / 2, b / 2, d / 2, h]], 28); for (const k of [0, 1, 2]) f.pipe("b", [P(k, 0.5, h - t), P(k, 0.88, 0)], [0.019, 0.013], 8);
  }),
  /* Tall cabinet on legs with herringbone grooves in the doors. */
  herringboneCabinet: model((f, b, d, h) => {
    const leg = min(0.3, h * 0.24), n = max(1, round(b / 0.48)), low = leg + 0.024, high = h - 0.024, s = (b - 0.043) / n, grooves = [];
    f.box("a", 0, b, 0.02, d, leg, h); for (const [p, q, y1, y2] of [[0, b, h - 0.02, h], [0, b, leg, leg + 0.02], [0, 0.02, leg + 0.02, h - 0.02], [b - 0.02, b, leg + 0.02, h - 0.02]]) f.box("a", p, q, 0, 0.02, y1, y2);
    const cut = (u1, y1, u2, y2) => { const l = Math.hypot(u2 - u1, y2 - y1), p = -(y2 - y1) / l * 0.0022, q = (u2 - u1) / l * 0.0022; grooves.push([[u1 + p, 0.003, y1 + q], [u1 - p, 0.003, y1 - q], [u2 - p, 0.003, y2 - q], [u2 + p, 0.003, y2 + q]]); };
    for (const k of N(n, (k) => k)) {
      const p = 0.0215 + k * s + 0.0015, q = p + s - 0.003, m = (p + q) / 2; f.box("door", p, q, 0.004, 0.02, low, high); cut(m, low, m, high);
      for (let y = high; y > low + 0.004; y -= 0.235) { const t = min((q - p) / 2, y - low); cut(m, y, m - t, y - t); cut(m, y, m + t, y - t); }
      const u = k % 2 || n === 1 ? p + 0.045 : q - 0.045, y = low + (high - low) * 0.456; f.pipe("knob", [[u, 0.004, y], [u, -0.018, y]], 0.012, 12);
    }
    f.sheet("b", grooves, [0]);
    for (const u of [0.04, b - 0.08]) for (const w of [0.02, d - 0.06]) f.box("a", u, u + 0.04, w, w + 0.04, 0, leg);
    for (const [p, q, r, t] of [[0.04, b - 0.04, 0.02, 0.04], [0.04, b - 0.04, d - 0.04, d - 0.02], [0.04, 0.06, 0.02, d - 0.02], [b - 0.06, b - 0.04, 0.02, d - 0.02]]) f.box("a", p, q, r, t, leg - 0.04, leg);
  }),
  /* Baroque table lamp in clear plastic: the shade is see-through, the foot has its own colour. */
  baroqueTableLamp: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, r = min(b, d) / 2, y = (k) => h * k / 0.68, tier = (c, q, y1, y2, n) => f.rings(c, [[u, w, r * q, r * q, y(y1)], [u, w, r * q, r * q, y(y2)]], n);
    tier("b", 0.567, 0, 0.12, 14); tier("b", 0.233, 0.12, 0.38, 10); [1, 0.913, 0.827].forEach((q, k) => tier("glass", q, 0.38 + 0.1 * k, 0.48 + 0.1 * k, 24)); tier("l", 0.2, 0.42, 0.5, 10);
  }),
  /* Round coffee table: a slim ring around a glass top, four thin legs and a shelf below. */
  roundGlassTable: model((f, b, d, h) => {
    const P = (e, k, y) => { const a = PI * k / 16; return [b / 2 + (b / 2 - e) * cos(a), d / 2 - (d / 2 - e) * sin(a), y]; }, disc = (c, e, y1, y2) => f.rings(c, [y1, y2].map((y) => [b / 2, d / 2, b / 2 - e, d / 2 - e, y]), 32), low = h * 0.26;
    f.sheet("b", N(32, (k) => k).flatMap((k) => [[0, h - 0.025], [0, h], [0.02, h], [0.02, h - 0.025]].map(([e, y], j, q) => { const [g, z] = q[(j + 1) % 4]; return [P(e, k, y), P(e, k + 1, y), P(g, k + 1, z), P(g, k, z)]; })), [0]);
    disc("glass", 0.02, h - 0.018, h - 0.008); disc("b", 0.03, low, low + 0.015);
    for (const k of [4, 12, 20, 28]) { const [u, w] = P(0.012, k, 0); f.box("b", u - 0.01, u + 0.01, w - 0.01, w + 0.01, 0, h - 0.02); }
  }),
  /* Gaming chair: five-star base on castors, winged seat, high waisted back with two pillows, bent armrests and a footrest. */
  gamingChair: model((f, b, d, h) => {
    const S = place(b, d, h, 0.702, 0.812, 1.27, -0.062), span = (l) => l.map((q) => S(...q)), lean = 13 * PI / 180, T = ([u, w, y]) => [u, -0.235 - y * sin(lean) + w * cos(lean), 0.46 + y * cos(lean) + w * sin(lean)], pad = (c, l, t = (q) => q) => f.loft(c, l.map((o) => o.map((q) => S(...t(q)))));
    for (const k of N(5, (k) => k)) {
      const a = (160 - 72 * k) * PI / 180, c = cos(a), s = sin(a); f.pipe("b", span([[0.03 * c, 0.03 * s, 0.125], [0.17 * c, 0.17 * s, 0.11], [0.31 * c, 0.31 * s, 0.07]]), [0.026, 0.02, 0.015]);
      for (const e of [-0.017, 0.017]) { const [u, w] = [0.315 * c - s * e, 0.315 * s + c * e]; f.pipe("castor", span([[u + s * 0.011, w - c * 0.011, 0.028], [u - s * 0.011, w + c * 0.011, 0.028]]), 0.028, 8); }
    }
    f.pipe("b", span([[0, 0, 0.1], [0, 0, 0.4]]), 0.027, 10); pad("a", bevel(-0.205, -0.24, 0.4, 0.205, 0.28, 0.5, 0.04)); pad("side", bevel(-0.15, 0.02, 0.335, 0.15, 0.31, 0.385, 0.015));
    for (const u of [-0.275, 0.19]) pad("side", bevel(u, -0.22, 0.395, u + 0.085, 0.25, 0.525, 0.035));
    const edge = curve([[0.195, 0], [0.235, 0.09], [0.225, 0.22], [0.25, 0.36], [0.262, 0.47], [0.235, 0.56], [0.175, 0.645], [0.15, 0.72], [0.128, 0.785], [0.075, 0.825]]), layers = [[-0.05, 0.84], [-0.03, 1], [0.02, 1], [0.045, 0.86]], last = edge.length - 1;
    const Q = (i, j, s) => { const [e, k] = layers[j]; return S(...T([s * edge[i][0] * k, e, k === 1 ? edge[i][1] : edge[i][1] * 0.985 + 0.005])); }, rows = N(last, (i) => i);
    f.sheet("a", rows.map((i) => [Q(i, 3, -1), Q(i, 3, 1), Q(i + 1, 3, 1), Q(i + 1, 3, -1)]), [0]);
    f.sheet("side", [...rows.flatMap((i) => [[Q(i, 0, 1), Q(i, 0, -1), Q(i + 1, 0, -1), Q(i + 1, 0, 1)], ...[-1, 1].flatMap((s) => [0, 1, 2].map((j) => [Q(i, j, s), Q(i + 1, j, s), Q(i + 1, j + 1, s), Q(i, j + 1, s)]))]), ...[0, last].flatMap((i) => [0, 1, 2].map((j) => [Q(i, j, -1), Q(i, j, 1), Q(i, j + 1, 1), Q(i, j + 1, -1)]))], [0]);
    for (const [c, u, e, y, t] of [["castor", 0.135, 0.047, [0.02, 0.2, 0.4, 0.55], 0.005], ["band", 0.06, 0.049, [0.16, 0.5], 0.018]]) f.bands(c, [-1, 1].map((s) => y.map((v) => S(...T([s * u, e, v])))), [t, 0, 0]);
    pad("a", bevel(-0.125, 0.035, 0.47, 0.125, 0.115, 0.61, 0.03), T); pad("a", bevel(-0.15, 0.035, 0.06, 0.15, 0.125, 0.19, 0.035), T);
    for (const s of [-1, 1]) {
      f.pipe("a", span(curve([[s * 0.275, -0.25, 0.655], [s * 0.31, -0.12, 0.7], [s * 0.315, 0.03, 0.7], [s * 0.305, 0.15, 0.655]])), [0.018, 0.026, 0.034, 0.036, 0.036, 0.034, 0.028], 8);
      f.pipe("b", span([[s * 0.308, 0.1, 0.66], [s * 0.315, 0.09, 0.57], [s * 0.28, 0.02, 0.45], [s * 0.18, 0, 0.395]]), 0.016);
    }
  }),
  /* Dining chair with a curved back rail and a rounded upholstered seat. */
  curvedBackChair: model((f, b, d, h) => {
    const S = place(b, d, h, 0.48, 0.524, 0.768, -0.027), span = (l) => l.map((q) => S(...q)), half = curve([[0, 0.235], [0.13, 0.225], [0.205, 0.165], [0.228, 0.06], [0.195, -0.08], [0.125, -0.18], [0, -0.215]]), rim = [...half, ...half.slice(1, -1).reverse().map(([u, w]) => [-u, w])];
    f.loft("a", [[0.93, 0.402], [1, 0.412], [1, 0.428], [0.86, 0.441]].map(([k, y]) => rim.map(([u, w]) => S(u * k, w * k, y))));
    for (const s of [-1, 1]) { f.pipe("b", span([[s * 0.165, 0.145, 0.41], [s * 0.195, 0.195, 0]]), [0.023, 0.014], 4); f.pipe("b", span([[s * 0.205, -0.275, 0], [s * 0.175, -0.175, 0.4], [s * 0.16, -0.245, 0.73]]), [0.014, 0.025, 0.014], 4); f.pipe("b", span([[s * 0.172, -0.165, 0.385], [s * 0.165, 0.145, 0.388]]), 0.014, 4); }
    f.loft("b", N(13, (k) => { const u = -0.24 + 0.04 * k, q = abs(u) / 0.24, w = -0.262 + 1.35 * u * u, e = 0.073 - 0.034 * q ** 3, m = 0.695 + 0.012 * q * q, t = 0.01 * (1 - 0.35 * q ** 4); return span([[u, w - t + 0.012, m - e], [u, w + t + 0.012, m - e], [u, w + t - 0.012, m + e], [u, w - t - 0.012, m + e]]); }));
  }),
  /* High chair that grows with the child: leaning sides on runners, seat, footplate and two bent back rails. */
  growingHighChair: model((f, b, d, h) => {
    const S = place(b, d, h, 0.46, 0.54, 0.79), F = (y) => 0.2 - 0.4 * y / 0.79, slab = (c, u1, u2, o) => f.loft(c, [u1, u2].map((u) => o.map(([w, y]) => S(u, w, y))));
    for (const u of [-0.23, 0.195]) { slab("a", u, u + 0.035, [[0.22, 0], [F(0.79) + 0.03, 0.79], [F(0.79) - 0.05, 0.79], [0.12, 0]]); slab("a", u, u + 0.035, [[0.22, 0], [0.22, 0.035], [-0.27, 0.035], [-0.27, 0]]); }
    for (const [y, w] of [[0.53, 0.24], [0.27, 0.27]]) slab("b", -0.195, 0.195, [[F(y) - 0.09, y], [w, y], [w, y + 0.018], [F(y) - 0.09, y + 0.018]]);
    slab("a", -0.195, 0.195, [[-0.22, 0.01], [-0.18, 0.01], [-0.18, 0.04], [-0.22, 0.04]]);
    for (const y of [0.64, 0.735]) f.loft("a", N(9, (k) => { const u = -0.195 + 0.39 * k / 8, w = F(y) - 0.01 - 0.055 * (1 - (u / 0.195) ** 2); return [[w, y], [w, y + 0.055], [w - 0.012, y + 0.055], [w - 0.012, y]].map(([e, z]) => S(u, e, z)); }));
  }),
  /* Solid wood dining table: a thick top of glued staves on a dark apron and four sturdy legs. */
  solidWoodTable: model((f, b, d, h) => {
    const t = min(0.045, h * 0.1), low = h - t, tones = ["a", "s1", "a", "s2"], n = max(4, round(d / 0.0475)), s = (d - 0.004) / n, m = max(1, round(b / 1.15)), parts = {}, leg = min(0.09, b * 0.2, d * 0.2);
    f.box("edge", 0, b, 0, d, low, h - 0.001);
    for (const k of N(n, (k) => k)) { const cuts = [0.002, ...N(m - 1, (j) => b * (j + 0.5 + ((k * 7) % 11) / 11) / m), b - 0.002], w = 0.002 + k * s; cuts.slice(1).forEach((u, j) => (parts[tones[(k * 5 + j * 3 + ((k * k) % 7)) % 4]] ||= []).push([[cuts[j], w, h], [cuts[j], w + s, h], [u, w + s, h], [u, w, h]])); }
    for (const [c, quads] of Object.entries(parts)) f.sheet(c, quads, [0]);
    for (const [p, q, r, e] of [[0.03, b - 0.03, 0.03, 0.06], [0.03, b - 0.03, d - 0.06, d - 0.03], [0.03, 0.06, 0.03, d - 0.03], [b - 0.06, b - 0.03, 0.03, d - 0.03]]) f.box("b", p, q, r, e, low - 0.09, low);
    for (const u of [0.01, b - leg - 0.01]) for (const w of [0.01, d - leg - 0.01]) f.box("b", u, u + leg, w, w + leg, 0, low);
  }),
  /* Flush chest of drawers without handles: a gap above each drawer; a tall one gets two small drawers at the top. */
  flushChest: model((f, b, d, h) => {
    const base = min(0.08, h * 0.2), top = h - 0.02, gap = 0.012, n = max(1, round((h - 0.1) / 0.22)), r = (top - base) / n, m = max(1, round(b / 0.8));
    f.box("a", 0, b, 0.025, d, 0, top); f.box("a", 0, b, 0, d, top, h); f.box("a", 0, b, 0.002, 0.025, 0, base);
    for (const k of N(n, (k) => k)) { const y = base + k * r, c = m * (n > 4 && k === n - 1 ? 2 : 1), s = (b - 0.001) / c; f.box("b", 0.012, b - 0.012, 0.02, 0.025, y + r - gap, y + r); for (const i of N(c, (i) => i)) f.box("front", 0.0005 + i * s + 0.0015, 0.0005 + (i + 1) * s - 0.0015, 0.002, 0.025, y, y + r - gap); }
  }),
  /* Deep sofa with loose seat and back cushions on four legs; more width gives more cushions. */
  looseCushionSofa: model((f, b, d, h) => {
    const leg = min(0.12, h * 0.15), seat = min(0.45, h * 0.55), base = seat - 0.15, arm = min(0.2, b * 0.12), n = max(1, round((b - 2 * arm) / 0.62)), s = (b - 2 * arm) / n, back = d - 0.18;
    for (const u of [0.06, b - 0.1]) for (const w of [0.06, d - 0.1]) f.box("leg", u, u + 0.04, w, w + 0.04, 0, leg);
    f.box("a", 0, b, 0, d, leg, base); f.box("a", 0, b, back, d, base, h - 0.14); for (const u of [0, b - arm]) f.box("a", u, u + arm, 0, d, base, h - 0.22);
    for (const k of N(n, (k) => arm + k * s)) { f.box("b", k + 0.005, k + s - 0.005, 0.01, back, base, seat); f.box("b", k + 0.01, k + s - 0.01, back - 0.18, back, seat, h); }
  }),
  /* Washing machine with a tumble dryer on top. */
  washerDryerStack: model((f, b, d, h) => {
    const y = (v) => v * h / 1.75, m = b / 2, disc = (c, u, v, r, w1, w2, n = 24) => f.pipe(c, [[u, w1, y(v)], [u, w2, y(v)]], r * min(b / 0.61, h / 1.75), n), box = (c, u1, u2, w1, w2, v1, v2) => f.box(c, u1, u2, w1, w2, y(v1), y(v2));
    box("a", 0, b, 0.01, d, 0, 0.85); box("metal", 0, b, 0.005, d, 0.85, 0.88); box("a", 0.005, b - 0.005, 0.01, d, 0.88, 1.75);
    box("panel", 0.02, b - 0.02, -0.002, 0.01, 0.72, 0.83); box("b", 0.06, m + 0.02, -0.006, -0.002, 0.75, 0.8); disc("metal", b - 0.16, 0.775, 0.025, -0.002, -0.02, 12);
    disc("panel", m, 0.42, 0.22, 0.01, -0.02); disc("b", m, 0.42, 0.18, -0.02, -0.025); disc("window", m, 0.42, 0.13, -0.025, -0.03);
    box("grille", 0.03, b - 0.03, 0.002, 0.01, 0.92, 1.06); for (const k of N(6, (k) => 0.935 + 0.021 * k)) box("gap", 0.05, b - 0.05, -0.002, 0.002, k, k + 0.008);
    box("gap", 0.04, b - 0.04, 0.006, 0.01, 1.09, 1.59); box("panel", 0.05, b - 0.05, -0.015, 0.006, 1.1, 1.58); box("panel", 0.02, b - 0.02, -0.002, 0.01, 1.62, 1.73); disc("metal", b - 0.2, 1.675, 0.025, -0.002, -0.02, 12); box("b", 0.06, 0.16, -0.006, -0.002, 1.66, 1.7);
  }),
  /* Round party cooler with a glass lid, a handle and a small display. */
  partyCooler: model((f, b, d, h) => {
    const m = b / 2, c = d / 2, top = h - 0.032, ring = (k, l) => f.sheet(k, l.slice(1).flatMap((q, j) => N(24, (i) => [[l[j], i], [l[j], i + 1], [q, i + 1], [q, i]].map(([[e, y], v]) => [m + (m - e) * cos(PI * v / 12), c - (c - e) * sin(PI * v / 12), y]))), [0]), plate = (k, u, y1, y2, e) => f.box(k, m - u, m + u, e, 0.03, y1, y2);
    ring("b", [[0.015, 0], [0.005, 0], [0.005, 0.035]]); ring("a", [[0.012, 0.03], [0.012, top - 0.07]]); ring("b", [[0.012, top - 0.075], [0, top - 0.07], [0, top - 0.005], [0.006, top], [0.03, top], [0.03, top - 0.012]]); f.sheet("glass", [N(24, (i) => [m + (m - 0.03) * cos(PI * i / 12), c - (c - 0.03) * sin(PI * i / 12), top - 0.011])], [0]);
    f.pipe("metal", [[-0.05, top - 0.012], [-0.05, top + 0.022], [-0.044, top + 0.028], [0.044, top + 0.028], [0.05, top + 0.022], [0.05, top - 0.012]].map(([u, y]) => [m + u, c, y]), 0.004);
    plate("b", 0.024, top - 0.27, top - 0.16, 0.004); plate("glass", 0.016, top - 0.195, top - 0.172, 0.002); for (const y of [0.228, 0.258]) plate("knob", 0.004, top - y, top - y + 0.008, 0.002);
  }),
  /* MOB-4/5: small things, sauna, garage, gym and outdoors. */
  /* Low storage bench: doors in pairs with small knobs under one top. */
  doorBench: model((f, b, d, h) => {
    const t = 0.02, y = h - t, n = 2 * max(1, round(b / 0.64)), s = b / n;
    f.box("b", 0.005, b - 0.005, 0.018, d, 0, y); for (const u of [0, b - 0.005]) f.box("a", u, u + 0.005, 0, d, 0, y); f.box("a", 0, b, 0, d, y, h);
    f.doors("a", n, 0, b, 0, y).forEach((u, k) => f.knob("knob", u + (k % 2 ? -1 : 1) * (s / 2 - 0.035), y - 0.06, 0.009));
  }),
  /* Bedside table: one drawer with a round knob under an overhanging top, on four slim legs. */
  drawerNightTable: model((f, b, d, h) => {
    const o = 0.015, t = 0.018, y = h - t, low = y - min(0.15, h * 0.3), g = 0.034, slim = (u, w) => f.loft("a", [[0, 0.007], [low, 0]].map(([v, i]) => [[u + i, w + i, v], [u + g - i, w + i, v], [u + g - i, w + g - i, v], [u + i, w + g - i, v]]));
    f.box("a", 0, b, 0, d, y, h); for (const u of [o, b - o - g]) for (const w of [o, d - o - g]) { slim(u, w); f.box("a", u, u + g, w, w + g, low, y); }
    for (const u of [o + 0.006, b - o - 0.021]) f.box("a", u, u + 0.015, o + g, d - o - g, low, y); f.box("a", o + g, b - o - g, d - o - 0.02, d - o - 0.005, low, y); f.box("a", o + g, b - o - g, o + 0.004, d - o - 0.02, low, low + 0.018);
    f.box("gap", o + g, b - o - g, o + 0.014, o + 0.018, low + 0.018, y); f.box("a", o + g + 0.004, b - o - g - 0.004, o + 0.004, o + 0.014, low + 0.023, y - 0.005);
    const c = (low + y) / 2 + 0.008; f.pipe("b", [[b / 2, o + 0.004, c], [b / 2, o - 0.008, c], [b / 2, o - 0.012, c], [b / 2, o - 0.022, c]], [0.006, 0.006, 0.015, 0.012], 10);
  }),
  /* Shaggy rug: an uneven pile in two close tones. */
  shaggyRug: model((f, b, d, h) => {
    const cells = (l) => max(4, min(25, round(l / 0.1))), nx = cells(b), nd = cells(d), rnd = (i, k) => { const v = sin(i * 12.99 + k * 78.23) * 43758.55; return v - Math.floor(v); }, parts = { a: [], b: [] };
    const q = (i, k) => { const rim = !i || !k || i === nx || k === nd; return [b * (rim ? i : i + (rnd(k, i) - 0.5) * 0.5) / nx, d * (rim ? k : k + (rnd(i + 5, k) - 0.5) * 0.5) / nd, h * (rim ? 0.45 : 0.55 + 0.45 * rnd(i, k))]; };
    for (const i of N(nx, (i) => i)) for (const k of N(nd, (k) => k)) parts[rnd(i + 3, k + 7) < 0.6 ? "a" : "b"].push([q(i, k), q(i + 1, k), q(i + 1, k + 1), q(i, k + 1)]);
    f.box("b", 0, b, 0, d, 0, h * 0.44); for (const [c, quads] of Object.entries(parts)) f.sheet(c, quads, [0]);
  }),
  /* Small things on a wall: a thermometer with a display, a dimmer with four keys, a rocker switch and a socket. */
  wallThermometer: model((f, b, d, h) => { f.box("a", 0, b, d * 0.25, d, 0, h); f.box("a", b * 0.04, b * 0.96, 0.002, d * 0.25, h * 0.04, h * 0.96); f.box("b", b * 0.14, b * 0.86, 0, 0.002, h * 0.24, h * 0.84); }),
  wallDimmer: model((f, b, d, h) => {
    f.box("a", 0, b, d * 0.55, d, 0, h); f.box("a", b * 0.22, b * 0.78, 0.002, d * 0.55, h * 0.11, h * 0.89);
    for (const k of [1, 2, 3]) f.box("b", b * 0.24, b * 0.76, 0, 0.002, h * (0.11 + 0.195 * k) - 0.0007, h * (0.11 + 0.195 * k) + 0.0007); for (const [k, r] of [[0, 0.07], [1, 0.045], [2, 0.06], [3, 0.03]]) f.box("b", b * (0.5 - r), b * (0.5 + r), 0, 0.002, h * (0.2075 + 0.195 * k) - b * r, h * (0.2075 + 0.195 * k) + b * r);
  }),
  rockerSwitch: model((f, b, d, h) => {
    f.box("a", 0, b, d * 0.6, d, 0, h); f.box("gap", b * 0.17, b * 0.83, d * 0.52, d * 0.6, h * 0.17, h * 0.83);
    f.loft("b", [b * 0.19, b * 0.81].map((u) => [[u, d * 0.52, h * 0.19], [u, d * 0.3, h * 0.19], [u, 0, h * 0.81], [u, d * 0.52, h * 0.81]]));
  }),
  wallSocket: model((f, b, d, h) => {
    const n = max(1, round(h / b)), H = h / n, r = min(b, H) * 0.27; f.box("a", 0, b, d * 0.35, d, 0, h);   // a tall plate holds several sockets
    for (const y of N(n, (k) => (k + 0.5) * H)) { f.box("a", b * 0.14, b * 0.86, d * 0.1, d * 0.35, y - H * 0.36, y + H * 0.36); f.pipe("b", [[b / 2, d * 0.1, y], [b / 2, 0, y]], r, 18); for (const s of [-1, 1]) f.pipe("hole", [[b / 2 + s * r * 0.42, 0.001, y], [b / 2 + s * r * 0.42, -0.001, y]], r * 0.13, 8); }
  }),
  /* A cable that hangs down a wall and ends in a plug. */
  hangingCable: model((f, b, d, h) => {
    const r = min(0.0045, b * 0.2, d * 0.4), u = (t) => b / 2 + (b / 2 - r) * sin(t * 7.3) * (0.35 + 0.65 * t), w = d - r;
    f.pipe("a", N(13, (k) => [u(1 - k / 12), w, 0.04 + (h - 0.04) * k / 12]), r, 5); f.box("b", max(0, u(1) - 0.01), min(b, u(1) + 0.01), 0, d, 0, 0.045);
  }),
  /* Round camera on a flared foot, looking forward. */
  babyCamera: model((f, b, d, h) => {
    const m = b / 2, c = d / 2, R = min(b, d) / 2, r = min(R * 0.92, h * 0.36), y = h - r, S = (a, v, k = 1) => [m + k * r * cos(v) * sin(a), c - k * r * cos(v) * cos(a), y + k * r * sin(v)];
    f.rings("a", [[m, c, R, R, 0], [m, c, R, R, h * 0.05], [m, c, r * 0.8, r * 0.8, h * 0.2], [m, c, r * 0.62, r * 0.62, y - r * 0.7]], 18);
    f.rings("a", N(9, (k) => { const v = -1.2 + 2.75 * k / 8; return [m, c, r * cos(v), r * cos(v), y + r * sin(v)]; }), 18);
    const e = (i, k) => { const v = -0.35 + 1.35 * k / 6; return S((-0.42 + 0.84 * i / 4) * sqrt(max(0.12, 1 - ((v - 0.325) / 0.72) ** 2)), v, 1.02); }; f.sheet("b", N(24, (q) => { const i = q % 4, k = (q / 4) | 0; return [e(i, k), e(i + 1, k), e(i + 1, k + 1), e(i, k + 1)]; }), [0]);
  }),
  /* Sauna benches in two tiers: slats with gaps, the upper one with a ribbed bench cloth that hangs over the edge. */
  tieredSaunaBench: model((f, b, d, h) => {
    const L = d * 0.42, y1 = h * 0.47, t = 0.028, leg = 0.045;
    const tier = (w1, w2, y) => {
      const n = max(3, round((w2 - w1) / 0.07)), s = (w2 - w1 + 0.012) / n; for (const k of N(n, (k) => k)) f.box("a", 0, b, w1 + k * s, w1 + (k + 1) * s - 0.012, y - t, y);
      f.box("a", 0.004, b - 0.004, w1 + 0.012, w1 + 0.034, y - t - 0.1, y - t);
      for (const u of [0.01, ...(b > 1.8 ? [b / 2 - leg / 2] : []), b - 0.01 - leg]) { f.box("a", u, u + leg, w1 + 0.034, w2 - 0.01, y - t - 0.07, y - t); for (const w of [w1 + 0.036, w2 - 0.012 - leg]) f.box("a", u + 0.002, u + leg - 0.002, w, w + leg, 0, y - t - 0.07); }
    };
    tier(0, L, y1); tier(L + 0.02, d, h - 0.012);
    const m = 2 * max(6, min(48, round((b - 0.06) / 0.05))), e = 0.02, q = (j, k) => { const o = j % 2 ? 0 : 0.008, u = 0.03 + (b - 0.06) * j / m; return [[u, d - 0.03, h - o], [u, L + e + 0.002, h - o], [u, L + 0.002 + o, h - e], [u, L + o - 0.004, h - 0.2 - 0.012 * sin(j * 0.9)]][k]; };
    f.sheet("b", N(3 * m, (i) => { const j = i % m, k = (i / m) | 0; return [q(j, k), q(j + 1, k), q(j + 1, k + 1), q(j, k + 1)]; }));
  }),
  /* Electric sauna heater for a wall: a tall case with a sloping guard, loose stones on top and two knobs below. */
  saunaHeater: model((f, b, d, h) => {
    const y0 = h * 0.12, ym = h * 0.7, yt = h * 0.93, wt = d * 0.34, e = 0.008, side = (u) => f.loft("a", [u, u + e].map((v) => [[v, 0.012, y0], [v, 0.012, ym], [v, wt, yt], [v, d, yt], [v, d, y0]]));
    side(0); side(b - e); f.box("a", e, b - e, d - e, d, y0, yt); f.box("a", e, b - e, 0.012, d - e, y0, ym - 0.02); f.loft("a", [[y0, 0], [ym, 0]].map(([y]) => [[0.012, 0.012, y], [b * 0.25, 0, y], [b * 0.75, 0, y], [b - 0.012, 0.012, y]]));
    f.loft("guard", [e, b - e].map((u) => [[u, 0.012, ym], [u, wt, yt], [u, wt + e, yt - e], [u, 0.03, ym - 0.012]]));
    f.box("b", 0.004, b - 0.004, 0.012, d - 0.01, 0, y0); for (const k of [0.32, 0.68]) f.pipe("knob", [[b * k, 0.012, y0 / 2], [b * k, -0.008, y0 / 2]], min(0.022, y0 * 0.36), 12);
    for (const u of [-0.002, b]) for (const k of N(4, (k) => k)) f.box("knob", u, u + 0.002, d * 0.3, d * 0.5, y0 + 0.03 + k * h * 0.1, y0 + 0.03 + k * h * 0.1 + h * 0.055);
    const nu = max(3, round(b / 0.085)), nw = max(3, round((d - wt) / 0.075)); for (const i of N(nu, (i) => i)) for (const k of N(nw, (k) => k)) {
      const v = (i * 5 + k * 3) % 7, ru = b / nu * (0.5 + 0.05 * (v % 3)), rw = (d - wt) / nw * 0.55, u = min(b - e - ru, max(e + ru, b * (i + 0.5) / nu)), w = min(d - e - rw, wt + (d - wt) * (k + 0.5) / nw), y = yt - 0.03 + 0.008 * (v % 4);
      f.rings(v % 3 ? "stone" : "stone2", [[u, w, ru * 0.6, rw * 0.6, y - 0.03], [u + 0.004, w, ru, rw, y], [u - 0.004, w + 0.003, ru * 0.75, rw * 0.7, min(h, y + 0.03)], [u, w, ru * 0.3, rw * 0.3, i + k === 2 ? h : min(h, y + 0.042)]], 6);
    }
  }),
  /* Workbench: a painted chipboard top on a frame of joists, a deep front rail and open space below. */
  chipboardWorkbench: model((f, b, d, h) => {
    const t = 0.022, y = h - t, r = min(0.1, h * 0.14), p = 0.045, n = max(1, round(b / 0.6));
    f.box("a", 0, b, 0, d, h - 0.008, h); f.box("board", 0.001, b - 0.001, 0.001, d - 0.001, y, h - 0.008); f.box("a", 0, b, 0.004, p, y - r, y); f.box("b", p, b - p, d - p, d - 0.002, y - r, y);
    for (const u of [0, b - p]) { f.box("a", u, u + p, p, d - 0.002, y - r, y); f.box("a", u, u + p, 0.006, 0.1, 0, y - r); f.box("b", u + 0.004, u + p - 0.004, d - 0.145, d - 0.1, 0, y - r); }
    for (const k of N(n - 1, (k) => k + 1)) f.box("b", b * k / n - p / 2, b * k / n + p / 2, p, d - p, y - r, y);
  }),
  /* Steel shelving: slotted corner posts and shelves with folded edges. */
  slottedSteelShelving: model((f, b, d, h) => {
    const n = max(2, round(h / 0.45) + 1), p = 0.035, t = 0.003, holes = [];
    for (const [u, s] of [[0, 1], [b, -1]]) for (const [w, z] of [[0, 1], [d, -1]]) { f.box("a", min(u, u + s * p), max(u, u + s * p), min(w, w + z * t), max(w, w + z * t), 0, h); f.box("a", min(u, u + s * t), max(u, u + s * t), min(w + z * t, w + z * p), max(w + z * t, w + z * p), 0, h); if (!w) for (let y = 0.06; y < h - 0.03; y += 0.11) holes.push([[u + s * 0.013, -0.001, y], [u + s * 0.021, -0.001, y], [u + s * 0.021, -0.001, y + 0.03], [u + s * 0.013, -0.001, y + 0.03]]); }
    f.sheet("hole", holes, [0]);
    for (const k of N(n, (k) => k)) { const y = 0.08 + (h - 0.12) * k / (n - 1); f.box("b", 0.005, b - 0.005, 0.005, d - 0.005, y - 0.004, y); for (const w of [t, d - t - 0.002]) f.box("a", 0.004, b - 0.004, w, w + 0.002, y - 0.035, y + 0.001); for (const u of [0.004, b - 0.006]) f.box("a", u, u + 0.002, 0.005, d - 0.005, y - 0.035, y + 0.001); }
  }),
  /* Small shelf on metal brackets. */
  bracketShelf: model((f, b, d, h) => {
    const t = min(0.02, h * 0.3), y = h - t; f.box("a", 0, b, 0, d, y, h);
    for (const u of b < 0.45 ? [b / 2] : [min(0.12, b * 0.15), b - min(0.12, b * 0.15)]) { f.box("b", u - 0.012, u + 0.012, d - 0.004, d, 0, y - 0.004); f.box("b", u - 0.012, u + 0.012, d * 0.2, d, y - 0.004, y); f.loft("b", [u - 0.002, u + 0.002].map((v) => [[v, d - 0.004, h * 0.25], [v, d - 0.004, y - 0.004], [v, d * 0.45, y - 0.004]])); }
  }),
  /* Large wall mirror that stands on a rail, with thin edge strips. */
  railMirror: model((f, b, d, h) => {
    const r = min(0.055, h * 0.08), e = 0.012; f.box("a", 0, b, 0, d, 0, r); f.box("b", e, b - e, d * 0.6, d - 0.002, r, h - e);
    for (const u of [0, b - e]) f.box("edge", u, u + e, d * 0.45, d, r, h); f.box("edge", e, b - e, d * 0.45, d, h - e, h);
  }),
  /* Rubber floor for a gym: large tiles with a visible joint. */
  rubberTiles: model((f, b, d, h) => {
    const n = max(1, min(12, round(b))), m = max(1, min(8, round(d))), g = 0.003;
    f.box("b", 0, b, 0, d, 0, h * 0.6); for (const i of N(n, (i) => i)) for (const k of N(m, (k) => k)) f.box("a", b * i / n + (i ? g : 0), b * (i + 1) / n - (i < n - 1 ? g : 0), d * k / m + (k ? g : 0), d * (k + 1) / m - (k < m - 1 ? g : 0), h * 0.6, h);
  }),
  framedWhiteboard: model((f, b, d, h) => {
    const e = min(0.015, b * 0.05); f.box("b", e, b - e, d * 0.35, d, e, h - e);
    for (const u of [0, b - e]) f.box("a", u, u + e, 0, d, 0, h); for (const y of [0, h - e]) f.box("a", e, b - e, 0, d, y, y + e);
  }),
  /* Powder extinguisher: cylinder with a label, a valve with two levers and a hose down the left side. */
  fireExtinguisher: model((f, b, d, h) => {
    const R = min(b * 0.42, d / 2), u = b - R, w = d / 2, s = h * 0.74, on = (c, y1, y2, k) => { const q = (i, y) => { const a = -0.95 + 1.9 * i / 8; return [u + R * k * sin(a), w - R * k * cos(a), y]; }; f.sheet(c, N(8, (i) => [q(i, y1), q(i + 1, y1), q(i + 1, y2), q(i, y2)]), [0]); };
    f.rings("a", [[0.86, 0], [0.98, 0.025], [1, 0.05], [1, 0.9], [0.93, 0.95], [0.7, 0.99], [0.3, 1.01]].map(([k, y]) => [u, w, R * k, R * k, s * y]), 20);
    on("label", s * 0.2, s * 0.78, 1.012); on("label2", s * 0.3, s * 0.66, 1.024);
    f.rings("metal", [[u, w, R * 0.24, R * 0.24, s], [u, w, R * 0.24, R * 0.24, s + h * 0.15]], 10); f.pipe("metal", [[u, w - R * 0.2, s + h * 0.035], [u, w - R * 0.45, s + h * 0.035]], R * 0.16, 10);
    for (const [y1, y2, l] of [[0.055, 0.075, 0.85], [0.095, 0.26, 0.8]]) f.loft("b", [w - R * 0.13, w + R * 0.13].map((v) => [[u - R * 0.45, v, s + h * y1], [u + R * l, v, s + h * (y2 - 0.03)], [u + R * l, v, s + h * y2], [u - R * 0.45, v, s + h * (y1 + 0.03)]]));
    const r = min(0.011, b * 0.07); f.pipe("b", curve([[u - R * 0.2, w, s + h * 0.04], [u - R * 0.8, w, s + h * 0.03], [r + b * 0.02, w, s * 0.84], [r, w, s * 0.55], [r + b * 0.03, w, s * 0.2]], 3), r, 7);
  }),
  /* Fitted cover for a round spa: a slightly domed lid and a skirt that falls in folds. */
  roundSpaCover: model((f, b, d, h) => {
    const n = 48, ring = (k, fold, y) => N(n, (i) => { const a = 2 * PI * i / n, q = k - fold * (0.5 + 0.5 * sin(9 * a + 1.3 * sin(4 * a))); return [b / 2 + b / 2 * q * cos(a), d / 2 - d / 2 * q * sin(a), y]; });
    f.loft("a", [ring(1, 0.035, 0), ring(1, 0.02, h * 0.45), ring(1, 0.006, h * 0.8), ring(1, 0, h * 0.84), ring(0.985, 0, h * 0.89), ring(0.9, 0, h * 0.94), ring(0.55, 0, h * 0.985), ring(0.15, 0, h)]);
    const [p, q] = [h * 0.82, h * 0.84].map((y) => ring(1.004, 0, y)); f.sheet("b", N(n, (i) => [p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]]), [0]);
  }),
  /* Picnic table for children: a plank top and two fixed benches on splayed legs. */
  kidsPicnicTable: model((f, b, d, h) => {
    const c = d / 2, T = d * 0.29, t = 0.022, y = h - t, s = d * 0.19, bh = h * 0.58, planks = (w1, w2, n, v) => N(n, (k) => f.box("a", 0, b, w1 + (w2 - w1) * k / n + 0.003, w1 + (w2 - w1) * (k + 1) / n - 0.003, v - t, v));
    planks(c - T, c + T, 4, h); planks(0, s, 2, bh); planks(d - s, d, 2, bh);
    for (const u of [b * 0.13, b * 0.87]) {
      const g = 0.011; f.box("b", u - g, u + g, c - T * 0.85, c + T * 0.85, y - 0.05, y); f.box("b", u - g, u + g, d * 0.02, d * 0.98, bh - t - 0.055, bh - t);
      for (const z of [-1, 1]) { const x = u + (u < b / 2 ? 1 : -1) * 2 * g; f.loft("b", [x - g, x + g].map((v) => [[c + z * T * 0.5, y], [c + z * (T * 0.5 + 0.055), y], [c + z * (d * 0.42 + 0.028), 0], [c + z * (d * 0.42 - 0.028), 0]].map(([w, e]) => [v, w, e]))); }
    }
  }),
  /* Garden table of thick planks on square posts with steel brackets. */
  plankGardenTable: model((f, b, d, h) => {
    const t = min(0.045, h * 0.08), y = h - t, n = max(3, round(d / 0.16)), p = 0.095, i = 0.05;
    for (const k of N(n, (k) => k)) f.box("a", 0, b, d * k / n + 0.003, d * (k + 1) / n - 0.003, y, h); for (const u of [i, b / 2 - p / 2, b - i - p]) f.box("a", u, u + p, 0.02, d - 0.02, y - t, y);
    for (const u of [i, b - i - p]) for (const w of [i, d - i - p]) { f.box("a", u, u + p, w, w + p, 0, y - t); f.box("b", u - 0.003, u + p + 0.003, w - 0.003, w + p + 0.003, y - t - 0.1, y - t); }
  }),
  /* Steel prep table for an outdoor kitchen with a gas bottle on the lower shelf. */
  gasPrepTable: model((f, b, d, h) => {
    const p = 0.035, s = min(0.1, h * 0.14), r = min(0.15, d * 0.36, b * 0.24), u = b - p - r - 0.03, w = d / 2, l = min(0.55, (h - s) * 0.78), at = (k, y) => [u, w, r * k, r * k, s + l * y];
    for (const x of [0, b - p]) { for (const z of [0, d - p]) f.box("a", x, x + p, z, z + p, 0, h - 0.03); f.box("a", x + 0.004, x + p - 0.004, p, d - p, h * 0.52, h * 0.52 + 0.03); }
    f.box("b", 0, b, 0, d, h - 0.03, h); f.box("a", p, b - p, 0.004, 0.02, h - 0.07, h - 0.03); f.box("a", p, b - p, d - 0.02, d - 0.004, h - 0.07, h - 0.03); f.box("a", 0.004, b - 0.004, 0.004, d - 0.004, s - 0.04, s);
    f.rings("bottle", [at(0.95, 0), at(0.95, 0.1), at(1, 0.13), at(1, 0.68), at(0.9, 0.77), at(0.45, 0.82), at(0.2, 0.83)], 18); f.rings("valve", [at(0.12, 0.82), at(0.12, 0.93), at(0.3, 0.95), at(0.3, 1)], 8); for (const z of [-1, 1]) f.box("bottle", u + z * r * 0.6 - 0.02, u + z * r * 0.6 + 0.02, w - 0.004, w + 0.004, s + l * 0.76, s + l * 0.92);
  }),
  /* Wall lamp with a black tube that shines both up and down. */
  upDownWallLamp: model((f, b, d, h) => {
    const u = b / 2, r = min(b, d - 0.03) / 2, tier = (c, q, y1, y2) => f.rings(c, [[u, r, r * q, r * q, h * y1], [u, r, r * q, r * q, h * y2]], 16);
    f.box("b", u - r * 0.85, u + r * 0.85, r * 1.7, d, h * 0.275, h * 0.725); tier("a", 0.95, 0.19, 0.81); tier("a", 1, 0.485, 0.515); tier("a", 1, 0, 0.04); tier("a", 1, 0.96, 1); tier("l", 0.98, 0.04, 0.19); tier("l", 0.98, 0.81, 0.96);
  }),
  /* Wall lamp with a black tube and a clear band at the bottom: shines down. */
  downWallLamp: model((f, b, d, h) => {
    const u = b / 2, r = min(b, d - 0.03) / 2, tier = (c, q, y1, y2) => f.rings(c, [[u, r, r * q, r * q, h * y1], [u, r, r * q, r * q, h * y2]], 16);
    f.box("b", u - r * 0.85, u + r * 0.85, r * 1.7, d, h * 0.19, h * 0.97); tier("a", 0.96, 0, 0.07); tier("l", 1, 0.07, 0.24); tier("a", 0.96, 0.24, 1);
  }),
  /* Six-sided outdoor wall lantern: glass that narrows downwards, a bell-shaped roof with a finial and a cup below. */
  sixSidedWallLantern: model((f, b, d, h) => {
    const at = (q, y) => [b / 2, d / 2, q * b / 2, q * d / 1.732, y * h], body = (c, l) => f.rings(c, l.map((q) => at(...q)), 6), corner = (k, q, y) => [b / 2 + q * b / 2 * cos(PI * k / 3), d / 2 - q * d / 1.732 * sin(PI * k / 3), y * h];
    body("a", [[0.2, 0], [0.26, 0.09], [0.22, 0.11], [0.5, 0.17], [0.58, 0.2]]); body("glass", [[0.54, 0.2], [0.86, 0.6]]); body("a", [[0.9, 0.6], [1, 0.62], [1, 0.65]]);
    for (const k of N(6, (k) => k)) f.pipe("a", [corner(k, 0.56, 0.19), corner(k, 0.9, 0.61)], min(b, d) * 0.035, 4);
    body("b", [[0.98, 0.65], [0.62, 0.71], [0.38, 0.79], [0.27, 0.87], [0.32, 0.88], [0.24, 0.92], [0.15, 1]]);
    f.rings("a", [[b / 2, d / 2, b * 0.1, b * 0.1, h * 0.2], [b / 2, d / 2, b * 0.1, b * 0.1, h * 0.32]], 10); f.rings("l", [[0.09, 0.32], [0.15, 0.4], [0.17, 0.46], [0.12, 0.53], [0.03, 0.56]].map(([q, y]) => [b / 2, d / 2, b * q, b * q, h * y]), 10);
  }),
  /* Chandelier: a tube on a cord with twelve arms in three tiers, a round bulb on each arm. */
  tieredChandelier: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, s = min(b, d) / 0.436, R = min(0.5, h * 0.62), low = roof - h, k = R / 0.5, ring = (c, x, z, l, n) => f.rings(c, l.map(([r, y]) => [x, z, r, r, y]), n);
    ring("b", u, w, [[0.005, low + R], [0.005, roof - 0.02]], 6); ring("b", u, w, [[0.045, roof - 0.025], [0.045, roof]], 14); ring("a", u, w, [[0.025, low], [0.025, low + R]], 14);
    [[0.14, 0, 0.17], [0.27, 30, 0.22], [0.365, 60, 0.2]].forEach(([y, turn, l]) => { for (const j of N(4, (j) => j)) {
      const a = (turn + 90 * j) * PI / 180, x = u + s * l * cos(a), z = w - s * l * sin(a), t = low + R - y * k;
      f.pipe("a", [[u, w, t], [x, z, t]], 0.006, 4); ring("a", x, z, [[0.02, t - 0.07 * k], [0.02, t + 0.03 * k]], 8); ring("l", x, z, [[0.014, t + 0.03 * k], [0.027, t + 0.05 * k], [0.027, t + 0.075 * k], [0.012, t + 0.1 * k]], 8);
    } });
  }),
  /* Basket pendant: flat metal ribs from a ceiling cup to a ring round the opening. */
  ribbedBasketPendant: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, c = roof - 0.02 - (h - 0.02) * 0.52, H = (h - 0.02) * 0.52, t0 = Math.asin(0.35), t1 = PI - Math.asin(0.4), q = (a, t) => [u + u * sin(t) * cos(a), w - w * sin(t) * sin(a), c + H * cos(t)], quads = [];
    for (const k of N(24, (k) => 2 * PI * k / 24)) { const e = [-0.009 * sin(k), -0.009 * cos(k), 0]; for (const j of N(8, (j) => j)) { const p = q(k, t0 + (t1 - t0) * j / 8), r = q(k, t0 + (t1 - t0) * (j + 1) / 8); quads.push([p.map((v, i) => v - e[i]), r.map((v, i) => v - e[i]), r.map((v, i) => v + e[i]), p.map((v, i) => v + e[i])]); } }
    f.sheet("a", quads); f.pipe("a", N(20, (k) => q(2 * PI * k / 20, t1)), 0.008, 4, true); f.rings("b", [[u, w, u * 0.35, w * 0.35, roof - 0.025], [u, w, u * 0.35, w * 0.35, roof]], 16);
    f.rings("b", [[u, w, 0.018, 0.018, c + 0.02], [u, w, 0.018, 0.018, roof - 0.02]], 8); f.rings("l", [[0.012, -0.075], [0.026, -0.06], [0.03, -0.035], [0.024, -0.01], [0.016, 0.02]].map(([r, y]) => [u, w, r, r, c + y]), 12);
  }),
  /* Ceiling light like a clover: three round lobes, each with its own light, and a small knob in the middle. */
  cloverCeilingLight: model((f, b, d, h, roof) => {
    const L = [[0.5, 0.24], [0.76, 0.76], [0.24, 0.76]], low = roof - h * 0.84, disc = (c, x, z, r, y1, y2, n) => f.rings(c, [[x * b, z * d, r * b, r * d, y1], [x * b, z * d, r * b, r * d, y2]], n);
    for (const [x, z] of L) { disc("a", x, z, 0.24, low, roof, 24); disc("l", x, z, 0.112, low - 0.006, low, 16); }
    disc("a", 0.5, 0.58, 0.19, low, roof, 18); disc("b", 0.5, 0.58, 0.02, roof - h, low, 8);
  }),
  /* White glass globe on a short rod from a metal ceiling cup. */
  globeRodCeilingLight: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, H = min(b, d, h * 0.6), low = roof - h, cup = min(0.1, h * 0.22), ring = (c, l, n) => f.rings(c, l.map(([q, y]) => [u, w, q, q, y]), n);
    f.rings("l", N(11, (k) => PI * (k + 0.25) / 10.5).map((a) => [u, w, u * sin(a), w * sin(a), low + H / 2 - H / 2 * cos(a)]), 20); ring("b", [[0.006, low + H - 0.004], [0.006, roof - cup]], 8); ring("a", [[0.02, roof - cup], [0.046, roof - cup + 0.012], [0.05, roof - cup + 0.03], [0.05, roof]], 18);
  }),
  /* Round glass ceiling light with grooves round the side. */
  groovedGlassCeilingLight: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, ring = (c, l, n) => f.rings(c, l.map(([q, y]) => [u, w, u * q, w * q, roof - h * (1 - y)]), n);
    ring("glass", [[0.93, 0], [1, 0.05], [1, 0.32], ...N(13, (k) => [k % 2 ? 1 : 0.965, 0.36 + 0.045 * k]), [0.97, 0.95]], 24); ring("l", [[0.86, 0.06], [0.92, 0.12], [0.92, 0.94]], 20); ring("b", [[0.99, 0.95], [0.99, 1]], 24);
  }),
  /* Table lamp with an open cage of thin metal wire on three legs. */
  wireCageTableLamp: model((f, b, d, h) => {
    const P = (r, a, y) => [b / 2 + r * b / 2 * cos(a), d / 2 - r * d / 2 * sin(a), y * h], R = [[0.45, 0.52], [0.95, 0.635], [1, 0.84], [0.55, 0.994]].map(([r, y], k) => N(5, (i) => P(r, 2 * PI * (i + k / 2) / 5, y))), wire = (p, q, r = 0.0022, n = 3) => f.pipe("a", [p, q], r, n);
    R.forEach((l, k) => l.forEach((p, i) => { wire(p, l[(i + 1) % 5]); if (k) { wire(R[k - 1][i], p); wire(R[k - 1][(i + 1) % 5], p); } }));
    for (const i of [0, 1, 2]) { const a = 2 * PI * i / 3 + 0.5; wire(P(0.85, a, 0), P(0.35, a, 0.52), 0.005, 6); }
    const ring = (c, l, n) => f.rings(c, l.map(([q, y]) => [b / 2, d / 2, q, q, y * h]), n); ring("a", [[0.045, 0.505], [0.045, 0.52]], 12); ring("b", [[0.016, 0.52], [0.016, 0.69]], 10); ring("l", [[0.0135, 0.69], [0.0135, 0.74], [0.021, 0.8], [0.022, 0.84], [0.015, 0.885], [0.003, 0.897]], 12);
  }),
  /* Table lamp with a round foot of upright wood staves and a rounded white glass shade. */
  staveFootTableLamp: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, q = (k, y) => [u + u * 0.5 * cos(2 * PI * k / 28), w - w * 0.5 * sin(2 * PI * k / 28), y], low = h * 0.44, staves = { a: [], b: [] };
    for (const k of N(28, (k) => k)) staves[k % 7 === 1 || k % 7 === 4 ? "b" : "a"].push([q(k, 0), q(k + 1, 0), q(k + 1, low + 0.01), q(k, low + 0.01)]);
    f.sheet("a", staves.a); f.sheet("b", staves.b); f.sheet("a", [N(28, (k) => q(k, 0))]);
    f.rings("l", [[0.53, 0.444], [0.776, 0.475], [0.93, 0.53], [1, 0.61], [1, 0.834], [0.94, 0.915], [0.8, 0.97], [0.56, 0.993], [0.1, 1]].map(([r, y]) => [u, w, u * r, w * r, y * h]), 28);
  }),
  /* Mushroom table lamp: a cone-shaped wooden foot with a felt pad and a domed white glass shade. */
  mushroomTableLamp: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, low = h * 0.57, ring = (c, l, n) => f.rings(c, l.map(([q, y]) => [u, w, u * q, w * q, y]), n);
    ring("b", [[0.5, 0], [0.5, 0.004]], 24); ring("a", [[0.522, 0.004], [0.452, low + 0.004]], 28); ring("l", [[0.93, low], ...N(10, (k) => PI / 2 * (k + 0.05) / 9.4).map((a) => [cos(a), low + h * 0.04 + (h * 0.96 - low) * sin(a)])], 28);
  }),
  /* Architect floor lamp: two thin rods with springs and a joint, a heavy foot and a wide metal dome. */
  architectFloorLamp: model((f, b, d, h) => {
    const S = (u, w, y) => [b / 2 + u * b / 0.45, d - (w + 0.125) * d / 0.75, y * h / 1.86], k = min(b / 0.45, d / 0.75), turn = (c, l, w0, n) => f.rings(c, l.map(([r, y]) => [...S(0, w0, 0).slice(0, 2), r * b / 0.45, r * d / 0.75, y * h / 1.86]), n);
    turn("a", [[0.125, 0], [0.122, 0.015], [0.09, 0.035], [0.045, 0.06], [0.02, 0.085], [0.016, 0.11]], 0, 20);
    for (const u of [-0.012, 0.012]) f.pipe("a", [S(u, 0, 0.1), S(u, 0.05, 1), S(u, 0.37, 1.83)], 0.006 * k, 6);
    f.pipe("b", [S(0, -0.014, 0.45), S(0, 0.022, 0.88)], 0.009 * k, 8); f.pipe("b", [S(0, 0.072, 1.12), S(0, 0.232, 1.55)], 0.009 * k, 8); f.pipe("a", [S(-0.022, 0.05, 1), S(0.022, 0.05, 1)], 0.012 * k, 8); f.pipe("a", [S(0, 0.37, 1.83), S(0, 0.34, 1.74)], 0.01 * k, 6);
    const dome = [[0.225, 1.41], [0.222, 1.44], [0.205, 1.5], [0.17, 1.56], [0.12, 1.61], [0.09, 1.64], [0.09, 1.71], [0.06, 1.79], [0.03, 1.84], [0.004, 1.86]], P = (r, y, j) => { const a = 2 * PI * j / 24, [u, w, v] = S(r * cos(a), 0.4 + r * sin(a), y); return [u, w, v]; };
    const wall = (l) => l.slice(1).flatMap((q, i) => N(24, (j) => [P(...l[i], j), P(...l[i], j + 1), P(...q, j + 1), P(...q, j)])); f.sheet("a", wall(dome), [0]); f.sheet("b", wall(dome.slice(0, 6).map(([r, y]) => [r - 0.006, y - 0.003])), [1]);
    turn("l", [[0.21, 1.42], [0.21, 1.424]], 0.4, 24);
  }),
  /* Wall light with one curved sheet of frosted glass. */
  curvedGlassWallLight: model((f, b, d, h) => {
    const back = min(0.025, d * 0.45), P = (t, e) => [b / 2 + t * b / 2, e + (d - back - 0.006) * t * t, 0], S = N(9, (k) => -1 + k / 4), wall = (e, i) => S.slice(1).map((t, k) => [[S[k], i], [t, i], [t, h - i], [S[k], h - i]].map(([q, y]) => { const [u, w] = P(q, e); return [u, w, y]; }));
    f.sheet("glass", wall(0, 0)); f.sheet("l", wall(0.005, 0.004)); f.box("b", b / 2 - 0.05, b / 2 + 0.05, d - back, d, h * 0.26, h * 0.74);
  }),
  /* Two flat clouds on the wall that glow from the front. */
  cloudWallLights: model((f, b, d, h) => {
    const C = [[-0.075, -0.02, 0.06], [0, 0.025, 0.085], [0.075, -0.015, 0.065]], line = N(28, (k) => 2 * PI * k / 28).map((v) => {
      const x = cos(v), y = sin(v), r = C.reduce((m, [p, q, e]) => { const s = p * x + q * y, t = s * s - (p * p + q * q - e * e); return t >= 0 ? max(m, s + sqrt(t)) : m; }, 0), l = y < 0 ? min(r, 0.075 / -y) : r; return [l * x, l * y];
    });
    for (const [u, y] of [[0.226, 0.6], [0.774, 0.23]]) { const cloud = (c, w1, w2, q) => f.loft(c, [w1, w2].map((w) => line.map(([p, r]) => [b * u + p * q * b / 0.62, w * d, h * y + r * q * h / 0.325]))); cloud("l", 0, 0.3, 0.98); cloud("a", 0.3, 0.75, 1); cloud("b", 0.75, 1, 0.8); }
  }),
  /* Ceiling fitting with a round cup, a short rail and two spotlights. */
  twinSpotRail: model((f, b, d, h, roof) => {
    const u = b / 2, w = d / 2, y = roof - h * 0.42, r = min(0.035, b * 0.1), ring = (c, x, q, y1, y2, n) => f.rings(c, [[x, w, q, q, y1], [x, w, q, q, y2]], n);
    ring("a", u, w, roof - h * 0.337, roof, 18); f.box("a", 0, b, w - 0.008, w + 0.008, y - h * 0.045, y + h * 0.09);
    for (const x of [max(r, 0.03), b - max(r, 0.03)]) { f.box("b", x - 0.006, x + 0.006, w - 0.006, w + 0.006, roof - h * 0.82, y); ring("a", x, r, roof - h * 0.955, roof - h * 0.393 - 0.02, 14); ring("l", x, r * 0.86, roof - h, roof - h * 0.955, 14); }
  }),
  /* ---- fixtures of a whole home: openings, kitchen, bath, hall, garage, fireplaces, porch, sheds and garden ---- */
  /* ---- openings ---- */
  /* Boards round a window: two sides, a head and a sloping sill that reaches a little further. */
  windowTrim: model((f, b, d, h) => {
    const o = min(0.02, b * 0.02), t = min(0.09, b * 0.12, h * 0.12), s = min(0.03, h * 0.05), w1 = d * 0.44, w2 = d * 0.75;
    f.box("b", 0, b, 0, d, 0, s); f.box("a", o, o + t, w1, w2, s, h - t); f.box("a", b - o - t, b - o, w1, w2, s, h - t); f.box("a", o, b - o, w1, w2, h - t, h);
  }),
  /* Boards round a door, from the floor and over the head. */
  doorTrim: model((f, b, d, h) => { const t = min(0.09, b * 0.14); f.box("a", 0, t, 0, d, 0, h - t); f.box("a", b - t, b, 0, d, 0, h - t); f.box("b", 0, b, 0, d, h - t, h); }),
  /* Shed or stable door: a frame, a plain leaf and two crossed boards. */
  crossBracedDoor: model((f, b, d, h) => { const t = min(0.09, b * 0.1), e = d * 0.35; f.box("a", 0, t, e, d, 0, h - t); f.box("a", b - t, b, e, d, 0, h - t); f.box("a", 0, b, e, d, h - t, h); f.box("a", t, b - t, e, d, 0.005, h - t); cross(f, "b", t, b - t, 0.06, h - t - 0.02, 0.09, 0, e); }),
  /* Glass sauna door in a wooden frame with a long wooden handle. */
  saunaDoor: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 71.2, 9.5, 205); B("a", 0, 6, 3.5, 9.5, 0, 205); B("a", 65.2, 71.2, 3.5, 9.5, 0, 205); B("a", 6, 65.2, 3.5, 9.5, 199, 205); B("a", 6, 65.2, 3.5, 9.5, 0, 8);
    B("b", 6, 65.2, 5.9, 7.1, 8, 199); B("a", 12, 59.3, 0, 2.5, 100, 109); for (const u of [13.4, 54.8]) B("a", u, u + 3, 2.5, 3.5, 103, 106);
  }),
  /* Part of a glazed wall ("a" tints the glass): a post at each end, glass from the floor and a panel up to the ceiling. */
  glazedWallPanel: model((f, b, d, h) => {
    const t = min(0.1, b * 0.2), y = h * 205 / 240, g = min(0.02, d * 0.2); f.box("b", 0, t, d / 6, d * 5 / 6, 0, h); f.box("b", b - t, b, d / 6, d * 5 / 6, 0, h); f.box("panel", t, b - t, 0, d, y, h);
    f.box("glass", t, b - t, d / 2 - g, d / 2 + g, h * 0.02, y);
  }),
  /* Wooden trim round a three-cornered window: upright on the left, head on top, the slope down to the right. */
  triangleWindowTrim: model((f, b, d, h) => { const t = min(0.045, b * 0.1); f.box("a", 0, t, 0, d, 0, h); f.box("a", t, b, 0, d, h - t, h); f.loft("b", [0, d].map((w) => [[0, w, 0], [t * h / b, w, 0], [b, w, h - t], [b - t * b / h, w, h]])); }),
  /* Three-cornered piece of wall below a sloping window: full height on the right, down to nothing on the left. */
  triangleWallInfill: model((f, b, d, h) => { f.loft("a", [0, d].map((w) => [[0, w, 0], [b, w, 0], [b, w, h]])); f.box("b", 0.002, b, -0.001, 0.001, 0, 0.012); }),
  /* Wall clad with lying boards: a thin surface with a joint every 21 cm. */
  lyingBoardCladding: model((f, b, d, h) => { const n = max(1, round(h / 0.21)), t = min(0.004, d * 0.4), e = 0.015; f.box("a", 0, b, t, d, 0, h); f.sheet("b", N(n + 1, (k) => k * (h - e) / n).map((y) => [[0, 0, y], [b, 0, y], [b, 0, y + e], [0, 0, y + e]]), [0]); }),
  /* Panelled wall surface: a thin board with upright grooves. */
  groovedWallPanel: model((f, b, d, h) => { const n = max(1, round(b / 0.1)), t = min(0.002, d * 0.4); f.box("a", 0, b, t, d, 0, h); f.sheet("b", N(n, (k) => k * (b - 0.006) / n).map((u) => [[u, 0, 0], [u + 0.006, 0, 0], [u + 0.006, 0, h], [u, 0, h]]), [0]); }),
  /* Tiled floor in running bond: rows of 60 x 30 tiles, every other row moved half a tile. */
  runningBondFloor: model((f, b, d, h) => {
    const k0 = max(1, Math.sqrt(b * d / 0.18 / 300)), L = 0.6 * k0, W = 0.3 * k0, g = 0.005, t = min(0.003, h * 0.2), y = h, J = []; f.box("a", 0, b, 0, d, 0, h - t); const put = (u1, u2, w1, w2) => J.push([[max(0, u1), w1, y], [min(b, u2), w1, y], [min(b, u2), w2, y], [max(0, u1), w2, y]]);
    for (let r = 0; r * W < d - 0.01; r++) { const w = r * W, e = min(d, w + W); if (r) put(0, b, w - g, w + g); for (let u = r % 2 ? L / 2 : L; u < b - 0.01; u += L) put(u - g, u + g, w, e); } if (J.length) f.sheet("b", J, [0]);
  }),
  /* Frame round a loft hatch in the ceiling. */
  loftHatchFrame: model((f, b, d, h, roof) => { const t = min(0.06, b * 0.12, d * 0.12), y = roof - h; f.box("a", 0, b, 0, t, y, roof); f.box("a", 0, b, d - t, d, y, roof); f.box("a", 0, t, t, d - t, y, roof); f.box("a", b - t, b, t, d - t, y, roof); for (const [p, q, v, w] of [[t, b - t, t, t + 0.006], [t, b - t, d - t - 0.006, d - t], [t, t + 0.006, t, d - t], [b - t - 0.006, b - t, t, d - t]]) f.box("b", p, q, v, w, y + h * 0.3, roof); }),
  /* Sloped ceiling clad with boards: it falls towards the front and the back wall and has a trim along the walls. */
  boardedSlopedCeiling: model((f, b, d, h) => {
    const y0 = h * 0.15, y1 = h * 0.94, t = h * 0.06, m = d / 2, Y = (w) => y0 + (y1 - y0) * (1 - Math.abs(w - m) / m), n = max(4, round(d / 0.13)), slab = (w1, w2) => f.loft("a", [0, b].map((u) => [[u, w1, Y(w1)], [u, w2, Y(w2)], [u, w2, Y(w2) + t], [u, w1, Y(w1) + t]]));
    slab(0, m); slab(m, d); f.sheet("groove", N(n - 1, (k) => (k + 1) * d / n).map((w) => [[0, w - 0.003, Y(w) - 0.001], [b, w - 0.003, Y(w) - 0.001], [b, w + 0.003, Y(w) - 0.001], [0, w + 0.003, Y(w) - 0.001]]), [0]);
    f.box("b", 0, b, 0, 0.012, 0, y0 + 0.02); f.box("b", 0, b, d - 0.012, d, 0, y0 + 0.02); for (const u of [0, b - 0.012]) for (const [p, q] of [[0, m], [m, d]]) f.loft("b", [u, u + 0.012].map((v) => [[v, p, Y(p) - y0], [v, q, Y(q) - y0], [v, q, Y(q)], [v, p, Y(p)]]));
  }),
  /* ---- kitchen and laundry ---- */
  /* Kitchen base units in a row: three drawers each, bar handles, a plinth and a worktop. */
  drawerBaseRow: model((f, b, d, h) => {
    const top = min(0.06, h * 0.07), p = h * 0.16, y2 = h - top, w = 0.038, n = max(1, round(b / 0.59)), s = b / n, H = y2 - p;
    f.box("b", 0, b, 0, d, y2, h); f.box("a", 0, b, w, d, p, y2); f.box("a", 0, b, w + 0.07, d, 0, p); for (const k of N(n - 1, (k) => k + 1)) f.box("gap", k * s - 0.002, k * s + 0.002, w - 0.002, w, p, y2);
    for (const q of [0.395, 0.765]) f.box("gap", 0, b, w - 0.002, w, p + H * q - 0.002, p + H * q + 0.002); for (const k of N(n, (k) => k)) for (const q of [0.31, 0.68, 0.925]) bar(f, "metal", (k + 0.5) * s, p + H * q, s * 0.6, w);
  }),
  /* Tall kitchen cabinet with a long door, a cupboard door above it and a plinth. */
  tallPantryCabinet: model((f, b, d, h) => {
    const w = 0.034, y = h * 0.61; f.box("b", 0, b, w + 0.048, d, 0, h); f.box("a", 0.005, b - 0.005, w, w + 0.048, h * 0.043, y); f.box("a", 0.005, b - 0.005, w, w + 0.048, y + 0.02, h - 0.02);
    f.box("metal", b * 0.28, b * 0.72, 0, w, y - 0.08, y - 0.06); f.box("metal", b - 0.055, b - 0.045, 0.004, w, y + 0.08, y + 0.3);
  }),
  /* Tall housing for built-in ovens: two drawers below, an open niche with the cabinet behind it. */
  ovenHousing: model((f, b, d, h) => {
    const w = 0.025, y1 = h * 0.078, y2 = h * 0.34, m = (y1 + y2) / 2; f.box("b", 0, b, w + 0.07, d, y1, h); f.box("b", 0, b, w + 0.14, d, 0, y1); f.box("a", 0.005, b - 0.005, w, w + 0.07, y1, m - 0.002); f.box("a", 0.005, b - 0.005, w, w + 0.07, m + 0.002, y2);
    for (const y of [m - 0.06, y2 - 0.06]) bar(f, "metal", b / 2, y, b * 0.6, w);
  }),
  /* Drying cabinet on a worktop: metal sides, two shelves, plates in a rack and a roller shutter that is nearly up. */
  rollShutterCabinet: model((f, b, d, h) => {
    const t = 0.03, i = d - 0.02, y = h * 0.68; f.box("a", 0, t, 0.01, d, 0, h); f.box("a", b - t, b, 0.01, d, 0, h); f.box("a", t, b - t, 0.014, d, h * 0.942, h); f.box("b", t, b - t, i, i + 0.01, 0, h * 0.942); f.box("b", t, b - t, 0.03, i, 0, 0.012);
    for (const q of [0.261, 0.471]) f.box("a", t, b - t, 0.035, i, h * q, h * q + 0.016); f.box("b", t, b - t, 0.032, 0.036, y, h * 0.942); const n = max(4, round((h * 0.942 - y) / 0.022)), s = (h * 0.942 - y) / n; for (const k of N(n, (k) => k)) f.box("a", t, b - t, 0.024, 0.032, y + k * s + 0.002, y + (k + 1) * s - 0.002);
    f.box("a", t, b - t, 0.02, 0.036, y - 0.028, y); f.rings("a", [[b / 2, 0.012, 0.012, 0.012, y - 0.024], [b / 2, 0.012, 0.012, 0.012, y - 0.002]], 8);
    for (const k of N(9, (k) => k)) { const u = t + (b - 2 * t) * (k + 1) / 10; f.pipe("a", [[u, d * 0.27, 0.02], [u, d * 0.27, h * 0.2], [u, d * 0.75, h * 0.2], [u, d * 0.75, 0.02]], 0.003, 3); }
  }),
  /* Steel laundry sink on a white stand, with a mixer tap and a tiled splashback. */
  standingLaundrySink: model((f, b, d, h) => {
    const { B, ring } = ref(f, b, d, h, 73, 55.5, 150); for (const u of [13.6, 60.6]) { for (const w of [2.5, 49.5]) B("b", u, u + 2.8, w, w + 3, 0, 73); B("b", u, u + 2.8, 5.5, 49.5, 18, 20.8); } for (const w of [2.5, 49.5]) B("b", 16.4, 60.6, w, w + 3, 18, 20.8);
    for (const [p, q, r, s] of [[12, 65, 1, 3], [12, 65, 53, 54.5], [12, 14, 3, 53], [63, 65, 3, 53]]) B("a", p, q, r, s, 73, 90); B("a", 12, 65, 1, 54.5, 73, 74.2); B("a", 11, 66, 0, 1, 89.2, 90); ring("a", 38.5, 50.5, [[1.7, 90], [1.7, 106]], 10); B("a", 37.5, 39.5, 19, 50.5, 103, 105);
    B("grout", 0, 73, 54.9, 55.5, 90, 150); const n = max(2, round(b / 0.146)), m = max(2, round(h * 0.4 / 0.15)); for (const i of N(n, (i) => i)) for (const j of N(m, (j) => j)) B("tile", 73 * i / n + 0.2, 73 * (i + 1) / n - 0.2, 54.5, 54.9, 90 + 60 * j / m + 0.2, 90 + 60 * (j + 1) / m - 0.2);
  }),
  /* Wall-hung boiler with pipes below, copper pipes above and two insulated pipes beside it. */
  pipedWallBoiler: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 73, 32.6, 229); B("a", 28, 73, 0.6, 32.6, 90, 162); B("panel", 29, 72, 0, 0.6, 91, 161); const up = (c, u, w, y1, y2, r, n = 8) => f.rings(c, [y1, y2].map((y) => { const q = P(u, w, y); return [q[0], q[1], r * b / 0.73, r * d / 0.326, q[2]]; }), n);
    for (const u of [43, 53, 63]) up("steel", u, 25.6, 25, 90, 0.01); up("copper", 61, 25.6, 162, 190, 0.01); up("copper", 40, 25.6, 162, 196, 0.01); B("copper", 12, 61, 24.6, 26.6, 189, 191); B("copper", 12, 40, 24.6, 26.6, 195, 197); up("b", 16, 25.6, 0, 229, 0.04, 12); up("b", 4, 23.6, 0, 229, 0.04, 12);
  }),
  /* Laundry sorter: a tube frame with wire baskets that pull out. */
  wireBasketTower: model((f, b, d, h) => {
    const t = 0.02, n = max(2, round(h / 0.21)), s = h / n; for (const u of [0, b - t]) for (const w of [0, d - t]) f.box("a", u, u + t, w, w + t, 0, h); for (const y of [0, h - t]) { for (const w of [0, d - t]) f.box("a", t, b - t, w, w + t, y, y + t); for (const u of [0, b - t]) f.box("a", u, u + t, t, d - t, y, y + t); }
    for (const k of N(n, (k) => k)) { const y = k * s + s * 0.2, z = y + s * 0.75, e = 0.025; f.sheet("b", [[[e, e, y], [b - e, e, y], [b - e, d - e, y], [e, d - e, y]]]); f.pipe("b", [[e, e, z], [b - e, e, z], [b - e, d - e, z], [e, d - e, z]], 0.004, 4, true);
      const wire = (u, w, v, x) => f.sheet("b", [[[u, w, y], [v, x, y], [v, x, z], [u, w, z]]]); for (const q of N(11, (q) => (q + 0.5) / 11)) for (const w of [e, d - e]) wire(b * q, w, b * q + 0.004, w); for (const q of N(9, (q) => (q + 0.5) / 9)) for (const u of [e, b - e]) wire(u, d * q, u, d * q + 0.004); }
  }),
  /* Panel radiator with upright ribs, a valve and a pipe at the right end. */
  ribbedRadiator: model((f, b, d, h) => {
    const e = b - 0.042, t = min(0.01, d * 0.15), n = max(3, round(e / 0.065)), s = e / n; f.box("a", 0, e, t, d, 0, h); for (const k of N(n, (k) => k)) f.box("b", (k + 0.5) * s - 0.012, (k + 0.5) * s + 0.012, 0, t, h * 0.05, h * 0.95);
    f.rings("b", [[b - 0.014, d * 0.55, 0.008, 0.008, 0], [b - 0.014, d * 0.55, 0.008, 0.008, h - 0.1]], 8); f.rings("metal", [[b - 0.014, d * 0.55, 0.014, 0.014, h - 0.1], [b - 0.014, d * 0.55, 0.014, 0.014, h]], 10);
  }),
  /* Tall cabinet with a white side by side fridge and freezer, long handles and magnets on one door. */
  twinDoorFridge: model((f, b, d, h) => {
    const w = 0.055, m = b / 2; f.box("a", 0, b, w, d, 0, h); f.box("gap", m - 0.002, m + 0.002, w - 0.002, w, h * 0.033, h); f.box("gap", 0, b, w - 0.003, w, h * 0.945, h * 0.948); for (const s of [-1, 1]) f.pipe("b", curve([[m + s * 0.05, w, h * 0.5], [m + s * 0.05, 0.008, h * 0.52], [m + s * 0.05, 0.008, h * 0.62], [m + s * 0.05, w, h * 0.64]], 2), 0.008, 6);
    const c = ["m1", "m2", "m3", "m4"]; for (const i of N(5, (i) => i)) for (const j of N(9, (j) => j)) { const u = m + m * (0.17 + 0.155 * i), y = h * (0.25 + 0.068 * j + 0.02 * (i % 3)); f.box(c[(i * 2 + j * 3) % 4], u, u + 0.06, w - 0.002, w, y, y + 0.05); }
  }),
  /* ---- bath ---- */
  /* Bathtub built in behind a tiled front, with a shelf along the front and a white rim. */
  builtInBathtub: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 148.7, 69.8, 57); B("a", 74.4, 148.7, 2, 69.8, 0, 52); B("a", 0, 74.4, 14, 69.8, 0, 52); B("shelf", 74.4, 148.7, 0, 22, 52, 55); B("shelf", 0, 74.4, 12, 22, 52, 55); B("b", 2, 146.7, 22, 29, 52, 57); B("b", 2, 146.7, 60.8, 67.8, 52, 57); B("b", 2, 8, 29, 60.8, 52, 57); B("b", 140.7, 146.7, 29, 60.8, 52, 57); B("inside", 8, 140.7, 29, 60.8, 52, 56);
  }),
  /* Low bench of wooden slats on two plain ends. */
  slattedBench: model((f, b, d, h) => { const n = max(2, round(d / 0.078)), s = d / n; for (const k of N(n, (k) => k)) f.box("a", 0, b, k * s + 0.005, (k + 1) * s - 0.005, h - 0.03, h); for (const u of [b * 0.045, b * 0.955 - 0.04]) f.box("b", u, u + 0.04, 0.02, d - 0.02, 0, h - 0.035); f.box("b", b * 0.045 + 0.04, b * 0.955 - 0.04, d * 0.77, d * 0.77 + 0.02, h * 0.7, h * 0.88); }),
  /* Thermostat mixer with a round knob at each end and a riser pipe. */
  thermostatMixer: model((f, b, d, h) => {
    const y = min(0.03, h * 0.05), r = min(d * 0.35, y); wheel(f, "a", b * 0.04, b * 0.96, d * 0.6, y, d * 0.32, y, 12); for (const [u, v] of [[0, 0.25], [0.75, 1]]) wheel(f, "b", b * u, b * v, d * 0.5, y, d * 0.5, y, 14);
    f.rings("a", [[b / 2, d * 0.65, 0.011, 0.011, y + r * 0.6], [b / 2, d * 0.65, 0.011, 0.011, h]], 10);
  }),
  /* Shower curtain on a quarter-round rail between two walls; the curtain is drawn to one side. */
  cornerShowerCurtain: model((f, b, d, h) => {
    const Q = (a, r = 1) => [b * r * 0.985 * sin(a), d - d * r * 0.985 * cos(a)], low = h * 0.98, n = 24, S = N(n + 1, (k) => Q(PI / 4 * (1 + k / n), k % 2 ? 0.93 : 1));
    f.pipe("b", N(13, (k) => [...Q(PI / 2 * k / 12, 0.99), h - 0.01]), 0.009, 6); f.sheet("a", S.slice(1).map((q, k) => [[...S[k], 0], [...q, 0], [...q, low], [...S[k], low]]));
  }),
  /* ---- bedroom and hall ---- */
  /* Low bed on a closed base with a quilted cover and pillows in a row. */
  lowPlatformBed: model((f, b, d, h) => {
    const y = h * 0.4, n = max(1, round(b / 0.4)), s = (b - 0.12) / n; f.box("a", 0, b, 0, d, 0, y); f.box("a", 0, b, d - 0.04, d, y, h); f.box("b", 0.02, b - 0.02, 0.02, d - 0.04, y, h * 0.69); f.soft("b", 0, b, 0, d * 0.73, h * 0.545, h * 0.765, 0.02);
    for (const k of N(20, (k) => k + 1)) f.box("line", 0.015, b - 0.015, d * 0.73 * k / 21 - 0.004, d * 0.73 * k / 21 + 0.004, h * 0.765, h * 0.765 + 0.003); for (const k of N(n, (k) => k)) f.soft("b", 0.06 + k * s + 0.01, 0.06 + (k + 1) * s - 0.01, d - 0.42, d - 0.07, h * 0.69, h * 0.91, 0.05);
  }),
  /* Wardrobe with doors and a row of short cupboard doors above them. */
  topCupboardWardrobe: model((f, b, d, h) => {
    const w = 0.026, t = 0.02, n = max(1, round(b / 0.55)), s = b / n, y = h * 0.808; f.box("a", 0, b, w + t, d, 0, h); f.box("gap", 0, b, w + t - 0.001, w + t, h * 0.034, h - 0.01);
    for (const k of N(n, (k) => k)) { const u = k * s, g = u + (k % 2 || n === 1 ? 0.05 : s - 0.05); f.box("a", u + 0.003, u + s - 0.003, w, w + t - 0.001, h * 0.034, y - 0.003); f.box("a", u + 0.003, u + s - 0.003, w, w + t - 0.001, y + 0.003, h - 0.01); bar(f, "b", g, h * 0.447, 0.2, w, true); bar(f, "b", g, y + 0.075, 0.08, w, true); }
  }),
  /* Wall shelf divided into cubbies with a loose box in each. */
  cubbyWallShelf: model((f, b, d, h) => {
    const t = 0.015, n = max(1, round(b / 0.32)), m = max(1, round(h / 0.15)); f.box("a", 0, b, d - 0.01, d, 0, h); for (const j of N(m + 1, (j) => j)) f.box("a", 0, b, 0, d - 0.01, j * (h - t) / m, j * (h - t) / m + t); for (const i of N(n + 1, (i) => i)) f.box("a", i * (b - t) / n, i * (b - t) / n + t, 0.001, d - 0.01, t, h - t);
    for (const i of N(n, (i) => i)) for (const j of N(m, (j) => j)) f.box("b", i * (b - t) / n + t + 0.006, (i + 1) * (b - t) / n - 0.006, 0.005, d * 0.8, j * (h - t) / m + t + 0.004, (j + 1) * (h - t) / m - 0.004);
  }),
  /* Narrow ledges above each other for picture books, each with an edge that holds the books. */
  pictureLedges: model((f, b, d, h) => { const e = 0.06, n = max(2, round((h - e) / 0.35) + 1); for (const k of N(n, (k) => k * (h - e) / (n - 1))) { f.box("a", 0, b, 0, d, k, k + 0.02); f.box("b", 0, b, 0, 0.012, k + 0.02, k + e); } }),
  /* Shallow shoe cabinet with fronts that tip out. */
  flapShoeCabinet: model((f, b, d, h) => { const w = 0.025, n = max(1, round(h / 0.31)), s = (h - 0.045) / n; f.box("a", 0, b, w, d, 0, h - 0.02); f.box("a", 0, b, 0, d, h - 0.02, h); for (const k of N(n, (k) => k)) { const y = 0.05 + k * s; f.box("a", 0.004, b - 0.004, 0.01, w, y, y + s * 0.9 - 0.012); f.box("b", 0.004, b - 0.004, 0.004, w, y + s * 0.9 - 0.012, y + s * 0.98 - 0.012); } }),
  /* Low open rack for shoes with two shelves. */
  openShoeRack: model((f, b, d, h) => { f.box("a", 0, 0.015, 0, d, 0, h); f.box("a", b - 0.015, b, 0, d, 0, h); for (const q of [0.3, 0.82]) f.box("b", 0.015, b - 0.015, 0, d, h * q, h * q + 0.015); }),
  /* Coat hooks along a wall board, with jackets on some of them. */
  coatHookRail: model((f, b, d, h) => {
    const w = d * 0.29, y = h * 0.665, n = max(2, round(b / 0.5)), c = ["coat1", "coat2", "coat3", "coat4"]; f.box("a", 0, b, w, d, h * 0.73, h);
    for (const k of N(n, (k) => k)) { const u = b * 0.27 + b * 0.47 * k / (n - 1), i = n - 1 - k; f.box("b", u - 0.006, u + 0.006, w, d, y, y + 0.03); f.box("b", u - 0.006, u + 0.006, w, w + 0.012, y + 0.03, y + 0.05);
      if (i < 4) { const low = h * [0.09, 0.04, 0.13, 0][i], q = min(0.16, b * 0.24 / (n - 1) + 0.09); f.loft(c[i], [0, d * 0.94].map((v) => [[u - 0.04, v, y], [u - q, v, y - 0.09], [u - q, v, low], [u + q, v, low], [u + q, v, y - 0.09], [u + 0.04, v, y]])); } }
  }),
  /* Shelf of slats between two thin brackets. */
  slattedWallShelf: model((f, b, d, h) => { const n = max(3, round(d / 0.036)), s = d / n; for (const k of N(n, (k) => k)) f.box("a", 0, b, k * s + (k ? 0.007 : 0), (k + 1) * s - (k < n - 1 ? 0.007 : 0), h / 2, h); for (const u of [b * 0.07, b * 0.93 - 0.02]) f.box("b", u, u + 0.02, 0, d, 0, h / 2); }),
  /* Tablet in a frame on the wall. */
  wallTablet: model((f, b, d, h) => { const e = min(0.012, b * 0.08); f.box("a", 0, b, d * 0.55, d, 0, h); f.box("a", 0.005, b - 0.005, d * 0.05, d * 0.55, 0.005, h - 0.005); f.box("b", e + 0.005, b - e - 0.005, 0, d * 0.05, e + 0.004, h - e - 0.004); }),
  /* Round pouffe with a loose lid. */
  lidPouffe: model((f, b, d, h) => { const r = (q, y) => [b / 2, d / 2, b / 2 * q, d / 2 * q, y]; f.rings("a", [r(0.947, 0), r(0.947, h * 0.79)], 16); f.rings("b", [r(1, h * 0.803), r(1, h * 0.97), r(0.96, h)], 16); }),
  /* Dark roll of a blind that is up, along the top of a window. */
  rolledBlind: model((f, b, d, h) => { wheel(f, "a", 0.01, b - 0.01, d / 2, h / 2, d / 2, h / 2, 10); for (const u of [0, b - 0.01]) f.box("b", u, u + 0.01, d * 0.2, d, h * 0.2, h * 0.8); }),
  /* Clothes rail on curved feet, full of garments on hangers. */
  clothesRail: model((f, b, d, h) => {
    const r = 0.0125, m = d / 2, H = h - r, n = max(3, round((b - 0.22) / 0.083) + 1), c = ["dark", "b", "cloth1", "cloth2", "cloth3"]; f.pipe("a", curve([[r, m, 0.12], [r, m, H - 0.08], [0.09, m, H], [b - 0.09, m, H], [b - r, m, H - 0.08], [b - r, m, 0.12]], 2), r, 6);
    for (const u of [r, b - r]) f.pipe("a", [[u, r, 0], [u, r, 0.08], [u, 0.053, 0.12], [u, d - 0.053, 0.12], [u, d - r, 0.08], [u, d - r, 0]], r, 6); for (const s of [-0.11, 0.11]) f.pipe("a", [[r, m + s, 0.12], [b - r, m + s, 0.12]], 0.009, 5);
    for (const k of N(n, (k) => k)) { const u = 0.123 + k * (b - 0.246) / (n - 1), t = 0.015 + 0.004 * (k * 7 % 3), l = (H - 0.2) * (0.5 + 0.06 * (k * 5 % 6)), q = min(0.2, d * 0.43), y = H - 0.07; f.loft(c[(k * 3 + (k > 4)) % 5], [u - t, u + t].map((v) => [[v, m + 0.05, y], [v, m + q, y - 0.07], [v, m + q, y - 0.28], [v, m + q - 0.02, y - l], [v, m - q + 0.02, y - l], [v, m - q, y - 0.28], [v, m - q, y - 0.07], [v, m - 0.05, y]])); f.box("a", u - 0.002, u + 0.002, m - 0.002, m + 0.002, y, H); }
  }),
  /* Walk-in store built into a corner of a room: a door in the right-hand part of the front and shelves on the wall inside. */
  cornerStoreRoom: model((f, b, d, h) => {
    const t = 0.06, u2 = b - 0.12, dw = min(0.72, b * 0.7), u1 = u2 - dw, y = min(2.05, h * 0.9), e = 0.045; f.box("a", 0, t, e, d, 0, h); f.box("a", t, u1, e, e + t, 0, h); f.box("a", u2, b, e, e + t, 0, h); f.box("a", u1, u2, e, e + t, y, h); f.box("b", u1 + 0.005, u2 - 0.005, e + 0.002, e + 0.04, 0.01, y - 0.005);
    for (const u of [u1 - 0.06, u2]) f.box("b", u, u + 0.06, e - 0.015, e, 0, y + 0.06); f.box("b", u1, u2, e - 0.015, e, y, y + 0.06); f.box("metal", u1 + 0.05, u1 + 0.17, 0, 0.015, h * 0.45, h * 0.45 + 0.02); f.box("metal", u1 + 0.05, u1 + 0.07, 0.015, e, h * 0.45, h * 0.45 + 0.02); for (const q of [0.29, 0.45, 0.6, 0.75]) f.box("shelf", t, b - 0.005, d - min(0.4, d * 0.42), d - 0.005, h * q, h * q + 0.02);
  }),
  /* Shelves on angled brackets, one above the other. */
  bracketWallShelves: model((f, b, d, h) => {
    const n = max(1, round((h - 0.17) / 0.35) + 1), s = (h - 0.17) / max(1, n - 1); for (const k of N(n, (k) => (n === 1 ? h - 0.02 : 0.15 + k * s))) { f.box("a", 0, b, 0, d, k, k + 0.02); for (const u of [b * 0.1, b * 0.9 - 0.02]) f.loft("b", [u, u + 0.02].map((v) => [[v, d, k], [v, d, max(0, k - 0.15)], [v, d - 0.02, max(0, k - 0.15)], [v, d * 0.15, k - 0.02], [v, d * 0.15, k]])); }
  }),
  /* Narrow wall shelf with a round vase and a small leaning mirror. */
  vaseWallShelf: model((f, b, d, h) => {
    const { B, ring, P } = ref(f, b, d, h, 145, 24, 58); B("a", 0, 145, 0, 24, 18, 20); for (const u of [28.8, 113.8]) { B("a", u, u + 2.4, 0, 19, 16, 18); B("a", u, u + 2.4, 0, 2, 0, 16); }
    ring("b", 62, 12, [[3, 20], ...N(7, (k) => PI * (0.12 + 0.78 * k / 6)).map((a) => [11 * sin(a), 31 - 11 * cos(a)]), [3.5, 41]], 16); const Q = (u, w, y) => P(u, w, y); f.loft("frame", [[112, 139]].flatMap(([p, q]) => [[Q(p, 5, 20), Q(q, 5, 20), Q(q, 18, 58), Q(p, 18, 58)], [Q(p, 6, 20), Q(q, 6, 20), Q(q, 19, 58), Q(p, 19, 58)]])); f.sheet("glass", [[Q(112.6, 4.8, 21), Q(138.4, 4.8, 21), Q(138.4, 17.6, 57.2), Q(112.6, 17.6, 57.2)]], [0]);
  }),
  /* ---- garage, gym and office ---- */
  /* Small-parts organiser: many little drawers, larger ones at the top. */
  partsOrganiser: model((f, b, d, h) => {
    const w = 0.006, y = h * 0.36; f.box("b", 0, b, w, d, 0, y); f.box("a", 0, b, w, d, y, h); const n = max(2, round(b / 0.083)), rows = (y1, y2, m, k) => { for (const i of N(k, (i) => i)) for (const j of N(m, (j) => j)) f.box("face", b * 0.04 + i * b * 0.92 / k + 0.004, b * 0.04 + (i + 1) * b * 0.92 / k - 0.004, 0, w, y1 + 0.01 + j * (y2 - y1 - 0.02) / m + 0.004, y1 + 0.01 + (j + 1) * (y2 - y1 - 0.02) / m - 0.004); };
    rows(0, y, max(1, round(y / 0.047)), n); rows(y, h, max(1, round((h - y) / 0.05)), n);
  }),
  /* Air vent on the wall with slanted slats in a frame. */
  slattedAirVent: model((f, b, d, h) => { const t = min(b, h) * 0.16, g = d * 0.2, n = max(3, round((h - 2 * t) / 0.034)), s = (h - 2 * t) / n; f.box("a", 0, b, g, d, 0, h); f.box("a", 0, b, 0, g, 0, t); f.box("a", 0, b, 0, g, h - t, h); f.box("a", 0, t, 0, g, t, h - t); f.box("a", b - t, b, 0, g, t, h - t); for (const k of N(n, (k) => k)) f.box("b", t, b - t, g * 0.35, g * 0.95, t + k * s + 0.002, t + (k + 1) * s - 0.002); }),
  /* Training board on the wall with hooks, resistance bands and handles. */
  resistanceBandBoard: model((f, b, d, h) => {
    const w = d * 0.5, n = max(2, round(b / 0.18)), y = h * 0.86; f.box("a", 0, b, w, d, 0, h); const rope = (c, u, low) => f.pipe(c, [[u - 0.025, w * 0.6, y], [u - 0.025, w * 0.6, low + 0.02], [u, w * 0.6, low], [u + 0.025, w * 0.6, low + 0.02], [u + 0.025, w * 0.6, y]], 0.011, 5);
    for (const k of N(n, (k) => k)) { const u = (k + 0.5) * b / n; f.box("b", u - 0.006, u + 0.006, 0, w, y, y + 0.012); if (k % 3 === 1) { wheel(f, "b", u - 0.06, u + 0.06, w * 0.5, h * 0.47, min(0.014, w * 0.5), 0.014, 8); f.box("dark", u - 0.006, u + 0.006, w * 0.35, w * 0.65, h * 0.49, y); } else rope(k % 6 === 3 || k % 6 === 5 ? "dark" : "rope", u, h * (k % 6 === 3 || k % 6 === 5 ? 0.17 : 0.27)); }
  }),
  /* Strength rack with a loaded bar, a bench in front, a weight stack and spare plates at the back. */
  rackWithBench: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 220, 175, 219.5), pole = (u, w, y1, y2, r) => f.rings("b", [y1, y2].map((y) => { const q = P(u, w, y); return [q[0], q[1], r, r, q[2]]; }), 8), disk = (c, u1, u2, w, y, r) => { const [a, v, z] = P(u1, w, y), e = P(u2, w, y)[0]; wheel(f, c, a, e, v, z, r * d / 1.75, r * h / 2.195, 18); };
    for (const u of [47, 165.5]) { B("a", u, u + 7.5, 52.5, 60, 0, 219.5); B("a", u, u + 7.5, 167.5, 175, 0, 219.5); B("a", u, u + 7.5, 15, 167.5, 0, 7.5); B("a", u, u + 7.5, 60, 167.5, 212, 219.5); B("a", u + 1, u + 6.5, 15, 52.5, 66.5, 73.5); B("a", u, u + 7.5, 45, 53, 139.5, 143); }
    for (const w of [52.5, 167.5]) B("a", 54.5, 165.5, w, w + 7.5, 212, 219.5); B("a", 54.5, 165.5, 167.5, 175, 0, 7.5); B("stack", 100, 120, 155, 173, 5, 99.5); for (const k of N(11, (k) => 13 + 8 * k)) B("line", 99.9, 120.1, 154.9, 173.1, k, k + 0.4); for (const u of [103, 117]) pole(u, 164, 99.5, 212, 0.009);
    disk("b", 0, 220, 48, 144.5, 0.014); for (const [u1, u2, w, y] of [[34, 40, 48, 144.5], [180, 186, 48, 144.5], [30, 46, 145, 36.5], [174, 190, 145, 36.5]]) disk("plate", u1, u2, w, y, 0.225);
    B("pad", 96, 124, 0, 43.5, 32.5, 40.5); B("pad", 96, 124, 46.5, 133, 32.5, 40.5); B("a", 107, 113, 10, 123, 24.5, 32.5); for (const w of [12, 115]) { B("a", 107, 113, w, w + 6, 5, 24.5); B("a", 85, 135, w, w + 6, 0, 5); }
  }),
  /* Seated leg machine: a padded seat and back on a frame, two foot rollers and a pin for plates. */
  seatedLegMachine: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 85, 107, 96.5), roll = (c, u1, u2, w, y, q) => { const [a, v, z] = P(u1, w, y); wheel(f, c, a, P(u2, w, y)[0], v, z, q * d / 1.07, q * h / 0.965, 12); }; B("a", 37, 43, 0, 107, 0, 6); for (const w of [10, 95]) { B("a", 0, 37, w, w + 6, 0, 5); B("a", 43, 80, w, w + 6, 0, 5); } B("a", 37, 43, 28, 34, 6, 40.5); B("a", 37, 43, 85, 91, 6, 69.5);
    B("b", 23, 57, 22, 81, 40.5, 48.5); f.loft("b", [24, 56].map((u) => [P(u, 79, 48.5), P(u, 88, 48.5), P(u, 101, 95), P(u, 92, 96.5)])); roll("b", 15, 65, 8, 16.5, 0.055); roll("b", 15, 65, 20, 36.5, 0.055); roll("metal", 43, 85, 25, 24.5, 0.024); B("a", 38, 42, 6, 24, 15, 38);
  }),
  /* Treadmill seen from behind: a long belt, a motor cover, leaning posts with handrails and a tilted panel. */
  leaningTreadmill: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 77, 183, 126.5); B("a", 0.5, 76.5, 0, 183, 0, 10.5); B("belt", 12.5, 64.5, 3, 143, 10.5, 11); f.loft("b", [6.5, 70.5].map((u) => [P(u, 143, 10.5), P(u, 178, 10.5), P(u, 178, 14), P(u, 150, 19.5), P(u, 143, 18)]));
    for (const u of [0, 70]) { f.loft("b", [u, u + 7].map((v) => [P(v, 166, 6), P(v, 174.4, 6), P(v, 165, 62), P(v, 150, 113.4), P(v, 143.6, 112), P(v, 157, 60)])); B("a", u + 1.7, u + 5.3, 111, 149, 105.5, 110.5); }
    f.loft("panel", [0.5, 76.5].map((u) => [P(u, 137, 107), P(u, 141, 105.5), P(u, 164, 125), P(u, 160, 126.5)]));
  }),
  /* Training bench with a long and a short pad with piping, on two feet. */
  twoPadBench: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 126, 50, 40.8); for (const [p, q] of [[0, 84.5], [87.5, 126]]) { B("a", p, q, 9, 41, 32.5, 40.5); for (const w of [9, 40]) B("piping", p, q, w, w + 1, 40.5, 40.8); for (const u of [p, q - 1]) B("piping", u, u + 1, 10, 40, 40.5, 40.8); } B("b", 10, 116, 22, 28, 24.5, 32.5); for (const u of [12, 108]) { B("b", u, u + 6, 22, 28, 5, 24.5); B("b", u, u + 6, 0, 50, 0, 5); }
  }),
  /* Two wooden rings hanging in straps with buckles. The height covers rings and straps. */
  hangingRings: model((f, b, d, h) => {
    const R = d / 2 - 0.012, t = min(0.03, b * 0.05), n = 20; for (const u of [t, b - t]) { f.pipe("a", N(n, (k) => [u, d / 2 + R * cos(2 * PI * k / n), d / 2 + R * sin(2 * PI * k / n)]), 0.012, 6, true); f.box("b", u - t / 2, u + t / 2, d / 2 - 0.002, d / 2 + 0.002, d * 0.91, h); f.box("b", u - t, u + t, d / 2 - 0.02, d / 2 + 0.02, d + (h - d) * 0.05, d + (h - d) * 0.32); }
  }),
  /* Low stand with a pair of dumbbells on top. */
  dumbbellStand: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 75, 44, 73.5), disk = (c, u, w1, w2, y, q, m) => { const [a, v, z] = P(u, w1, y), e = P(u, w2, y)[1]; f.loft(c, [v, e].map((w) => N(m, (k) => [a + q * b / 0.75 * cos(2 * PI * k / m), w, z + q * h / 0.735 * sin(2 * PI * k / m)]))); }; for (const u of [8, 62]) { B("a", u, u + 5, 0, 44, 0, 5); B("a", u, u + 5, 19, 25, 5, 49.5); } B("a", 0, 75, 8, 36, 49.5, 53.5);
    for (const u of [17, 58]) { disk("metal", u, 0, 44, 63.5, 0.017, 8); for (const w of [0, 30]) disk("b", u, w + 0.2, w + 13.8, 63.5, 0.1, 16); }
  }),
  /* Weight plates of three sizes on pins on the wall. */
  wallPlateHolder: model((f, b, d, h) => { const D = [[0.16, 0.5], [0.555, 0.42], [0.916, 0.263]]; for (const [y, q] of D) { disc(f, "a", b / 2, 0, d * 0.56, y * h, q * b, 20); disc(f, "b", b / 2, d * 0.56, d, y * h, b * 0.065, 10); } }),
  /* Exercise machine under a fabric cover. */
  coveredMachine: model((f, b, d, h) => {
    const n = 9, side = (q, y, e) => { const c = [[0, 0], [1, 0], [1, 1], [0, 1]], i = (1 - q) / 2; return c.flatMap(([u1, w1], k) => { const [u2, w2] = c[(k + 1) % 4]; return N(n, (j) => { const t = j / n, o = j % 2 ? e : 0, u = u1 + (u2 - u1) * t, w = w1 + (w2 - w1) * t; return [i * b + (1 - 2 * i) * b * u + (u2 === u1 ? (u ? -o : o) : 0), i * d + (1 - 2 * i) * d * w + (w2 === w1 ? (w ? -o : o) : 0), y]; }); }); };
    f.loft("a", [side(1, 0, 0.045), side(0.985, h * 0.5, 0.025), side(0.95, h * 0.97, 0.004), side(0.93, h, 0)]); f.sheet("b", [[[b * 0.04, d * 0.04, h - 0.002], [b * 0.96, d * 0.04, h - 0.002], [b * 0.96, d * 0.96, h - 0.002], [b * 0.04, d * 0.96, h - 0.002]].map(([u, w]) => [u, w, h + 0.0005])], [0]);
  }),
  /* Digital clock for the wall with glowing figures. */
  digitalWallClock: model((f, b, d, h) => {
    const g = min(0.003, d * 0.1), lit = { 1: "cf", 2: "abged", 5: "afgcd", 8: "abcdefg" }; f.box("a", 0, b, g, d, 0, h);
    [1, 2, 1, 5].forEach((v, k) => { const u = b * (0.1 + 0.19 * k + (k > 1 ? 0.07 : 0)), W = b * 0.12, y = h * 0.22, H = h * 0.56, t = b * 0.018; const seg = { a: [0, W, H - t, H], d: [0, W, 0, t], g: [0, W, H / 2 - t / 2, H / 2 + t / 2], b: [W - t, W, H / 2, H], c: [W - t, W, 0, H / 2], f: [v === 1 ? W - t : 0, v === 1 ? W : t, H / 2, H], e: [0, t, 0, H / 2] }; for (const s of lit[v]) { const [p, q, r, z] = seg[s]; f.box("b", u + p, u + q, 0, g, y + r, y + z); } });
    for (const q of [0.38, 0.58]) f.box("b", b * 0.485, b * 0.505, 0, g, h * q, h * q + b * 0.02);
  }),
  /* Station for a robot vacuum: water tanks under two lids and a flat plate in front. */
  vacuumDock: model((f, b, d, h) => { const w = d * 0.375, i = b * 0.026; f.box("a", 0, b, w, d, 0, h - 0.01); f.box("b", i, b - i, w - 0.005, w, h * 0.1, h * 0.96); f.box("line", i, b - i, w - 0.01, w - 0.005, h * 0.62, h * 0.64); f.box("b", i, b - i, 0, w, 0, 0.02); for (const u of [b * 0.053, b * 0.526]) f.box("b", u, u + b * 0.42, w + 0.03, d - 0.03, h - 0.01, h); }),
  /* Standing desk with two monitors on one arm, a mat, a keyboard, a mouse and a closed laptop. */
  monitorDesk: model((f, b, d, h) => {
    const y = h * 0.528, m = b / 2 + 0.08, w = d - 0.2, s = min(0.61, b * 0.38), H = min(0.365, h * 0.27), z = y + min(0.16, h * 0.12); f.box("a", 0, b, 0, d, y - 0.025, y); for (const u of [0.24, b - 0.24]) { f.box("b", u - 0.035, u + 0.035, d / 2 - 0.05, d / 2 + 0.05, 0.03, y - 0.025); f.box("b", u - 0.035, u + 0.035, 0.04, d - 0.06, 0, 0.03); } f.box("b", 0.2, b - 0.2, d / 2 - 0.03, d / 2 + 0.03, y - 0.07, y - 0.026);
    f.box("mat", b - 0.96 * b / 1.6, b - 0.08, 0.05, 0.37, y, y + 0.004); f.box("a", b - 0.82 * b / 1.6, b - 0.38 * b / 1.6, 0.13, 0.27, y + 0.004, y + 0.022); f.box("a", b - 0.29 * b / 1.6, b - 0.22 * b / 1.6, 0.14, 0.25, y + 0.004, y + 0.035); f.box("a", 0.12, 0.12 + b * 0.225, d - 0.38, d - 0.14, y, y + 0.02);
    f.rings("b", [[m, w + 0.07, 0.02, 0.02, y], [m, w + 0.07, 0.02, 0.02, y + 0.42]], 10); f.box("b", m - 0.06, m + 0.06, w + 0.02, w + 0.13, y, y + 0.012); f.box("b", m - s / 2, m + s / 2, w + 0.02, w + 0.05, y + 0.35, y + 0.38); f.box("camera", m + s * 0.44, m + s * 0.54, w - 0.03, w + 0.01, h - 0.063, h); f.box("camera", m + s * 0.48, m + s * 0.5, w - 0.015, w - 0.003, z + H - 0.03, h - 0.063);
    for (const k of [-1, 1]) { const Q = (e, g, v) => [m + k * s * 0.515 + e * 0.9925 - k * g * 0.122, w - 0.01 + k * e * 0.122 * k * k + g * 0.9925, v], face = (g, i) => [Q(-s / 2 + i, g, z + i), Q(s / 2 - i, g, z + i), Q(s / 2 - i, g, z + H - i), Q(-s / 2 + i, g, z + H - i)]; f.loft("b", [face(-0.012, 0), face(0.02, 0)]); f.sheet("screen", [face(-0.0135, 0.01)], [0]); }
  }),
  /* Large picture that stands on the floor and leans against the wall: soft colour fields and three round shapes. */
  leaningArt: model((f, b, d, h) => {
    const t = min(0.02, d * 0.2), Q = (u, y, o = 0) => [u * b, (d - t) * y + o, y * h], q = (c, u1, u2, y1, y2, o = -0.0015) => f.sheet(c, [[Q(u1, y1, o), Q(u2, y1, o), Q(u2, y2, o), Q(u1, y2, o)]], [0]); f.loft("a", [0, t].map((o) => [Q(0, 0, o), Q(1, 0, o), Q(1, 1, o), Q(0, 1, o)]));
    q("c1", 0.035, 0.6, 0.03, 0.15); q("c2", 0.6, 0.965, 0.03, 0.15); q("c3", 0.035, 0.965, 0.15, 0.41); q("c1", 0.035, 0.47, 0.28, 0.41, -0.002); q("c2", 0.47, 0.965, 0.41, 0.55); q("c3", 0.035, 0.965, 0.55, 0.71); q("c4", 0.035, 0.965, 0.71, 0.97); for (const [u, y] of [[0.24, 0.744], [0.52, 0.768], [0.78, 0.816]]) f.sheet("b", [N(18, (k) => Q(u + 0.11 * cos(2 * PI * k / 18), y + 0.095 * sin(2 * PI * k / 18), -0.003))], [0]);
  }),
  /* ---- fireplaces ---- */
  /* Free-standing open fire: a plinth, a hearth, side panels with slots, brass doors at the back, a wide hood and a flue to the ceiling. */
  hoodedFireplace: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 70.7, 59.1, 238.8); B("a", 9, 61.7, 11, 59.1, 0, 34.8); B("a", 2, 68.7, 2, 59.1, 34.8, 46.8); B("stone", 5, 65.7, 5, 57.1, 46.8, 48.8); for (const u of [4, 57.7]) { B("a", u, u + 9, 21, 59.1, 48.8, 96.8); for (const k of N(11, (k) => k)) B("slot", u + 0.5, u + 8.5, 20, 21, 52.2 + 4 * k, 52.8 + 4 * k); }
    B("b", 13, 57.7, 22, 24, 48.8, 96.8); B("a", 29.3, 41.3, 19, 22, 70.8, 72.8); B("a", 13, 57.7, 57.1, 59.1, 48.8, 96.8); f.loft("a", [0, 59.1].map((w) => [P(0, w, 96.8), P(70.7, w, 96.8), P(70.7, w, 98.8), P(54.3, w, 140.8), P(16.3, w, 140.8), P(0, w, 98.8)])); B("a", 16.3, 54.3, 17, 59.1, 140.8, 238.8); B("a", 22.3, 48.3, 16, 17, 186.8, 194.8);
  }),
  /* Stone slabs on the floor in front of and under a fire, with a wooden strip round three sides. */
  slabHearth: model((f, b, d, h) => {
    const t = min(0.045, b * 0.1), n = max(2, round((b - 2 * t) / 0.196)), s = (b - 2 * t) / n, y = h * 0.9; f.box("b", 0, b, 0, t, 0, h); for (const u of [0, b - t]) f.box("b", u, u + t, t, d, 0, h); f.box("a", t, b - t, t, d, 0, y);
    for (const k of N(n - 1, (k) => k + 1)) f.box("joint", t + k * s - 0.002, t + k * s + 0.002, t, d, y, y + 0.003); for (const k of N(n, (k) => k)) { const w = t + (d - t) * [0.36, 0.52, 0.42, 0.56][k % 4]; f.box("joint", t + k * s, t + (k + 1) * s, w - 0.002, w + 0.002, y, y + 0.003); }
  }),
  /* Painted brick fireplace in a corner: two pillars, a raised hearth, a deep mantel and a stepped hood. The walls are at the back and on the right. */
  cornerBrickFireplace: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 125, 125, 240), S = 9.5, course = (k, u, w1, u2, w2, y) => { for (const i of N(k, (i) => i)) { B("a", u, u2, w1, w2, y + i * S, y + i * S + 8.5); B("b", u + 1, u2 - (u2 < 125 ? 1 : 0), w1 + 1, w2, y + i * S + 8.5, y + (i + 1) * S); } };
    B("floor", 0, 125, 0, 125, 0, 4.5); for (const i of N(8, (i) => (i + 1) * 13.9)) { B("joint", i - 0.2, i + 0.2, 0, 125, 4.5, 4.8); B("joint", 0, 125, i - 0.2, i + 0.2, 4.5, 4.8); }
    course(10, 35, 83, 55, 125, 4); course(10, 83, 35, 125, 55, 4); B("a", 37, 125, 37, 125, 32, 43); B("soot", 36, 125, 36, 125, 43, 45); B("soot", 115, 123, 55, 123, 45, 99); B("soot", 55, 115, 115, 123, 45, 99); B("screen", 41, 42, 41, 81, 45, 91); B("screen", 41, 81, 41, 42, 45, 91);
    B("a", 30, 125, 30, 125, 99, 113); for (const i of N(7, (i) => i)) { const u = 39 + i * 6; B("a", u, 125, u, 125, 113 + i * S, 113 + i * S + 8.5); B("b", u + 2, 125, u + 2, 125, 113 + i * S + 8.5, 113 + (i + 1) * S); } B("a", 81, 125, 81, 125, 179.5, 240);
  }),
  /* Basket with split logs. */
  logBasket: model((f, b, d, h) => { const { B } = ref(f, b, d, h, 45, 40, 41); B("a", 0, 45, 0, 40, 0, 27); for (const [w, y] of [[3, 36], [15, 41], [27, 36]]) B("b", 2, 43, w, w + 10, 27, y); }),
  /* ---- outdoors ---- */
  /* Entrance porch: a floor with steps, two posts, railings with balusters and a flat roof. The steps are in the left part of the front. */
  entrancePorch: model((f, b, d, h) => {
    const { B } = ref(f, b, d, h, 270.4, 214, 279); B("b", 17.3, 234.3, 60, 214, 32, 44); B("b", 32.7, 149.3, 30, 60, 0, 30); B("step", 24.7, 157.3, 0, 30, 0, 16); for (const u of [17.3, 221]) B("a", u, u + 12, 60, 72, 0, 259); B("a", 0, 270.4, 30, 214, 259, 279);
    for (const u of [17.3, 228.3]) { B("a", u, u + 6, 60, 209, 129, 137); const n = max(4, round(d * 0.7 / 0.12)); for (const k of N(n, (k) => 64 + 139 * k / (n - 1) - 0)) B("a", u + 1, u + 5, k, k + 7, 44, 129); }
    B("a", 23.3, 32.7, 60, 66, 129, 137); B("a", 23.3, 30.3, 61, 65, 44, 129); B("a", 149.3, 228.3, 60, 66, 129, 137); const m = max(2, round(b * 0.29 / 0.12)); for (const k of N(m, (k) => 155.3 + 72 * k / m)) B("a", k, k + 7, 61, 65, 44, 129);
  }),
  /* Flat patio roof of translucent sheets on rafters, a beam and posts along the front. */
  sheetPatioRoof: model((f, b, d, h) => {
    const t = min(0.12, b * 0.04), y = h * 0.967, n = max(2, round(b / 1.45) + 1), m = max(2, round(b / 0.6)); for (const k of N(n, (k) => k)) f.box("a", k * (b - t) / (n - 1), k * (b - t) / (n - 1) + t, d * 0.094, d * 0.094 + t, 0, y); f.box("a", 0, b, d * 0.094, d * 0.094 + 0.1, y - 0.16, y); f.box("b", 0, b, 0, d, y, y + 0.06);
    for (const k of N(m, (k) => (k + 0.5) * b / m)) f.box("a", k - 0.025, k + 0.025, 0, d, y - 0.12, y); const q = max(1, round(b / 1.05) - 1); for (const k of N(q, (k) => (k + 1) * b / (q + 1))) f.box("metal", k - 0.025, k + 0.025, 0, d, y + 0.06, h);
  }),
  /* Shed with a roof that slopes one way, corner boards and a door with crossed boards in the left end. The low side is the front. */
  pitchedShed: model((f, b, d, h) => {
    const e = b * 0.0445, w = d * 0.1, y = h * 0.845, r = h * 0.1, t = h * 0.056, Y = (v) => y + r * (v / d), u2 = b - e; f.loft("a", [e, u2].map((u) => [[u, w, 0], [u, d - 0.01, 0], [u, d - 0.01, Y(d - 0.01)], [u, w, Y(w)]])); f.loft("roof", [0, b].map((u) => [[u, 0, Y(0)], [u, d, Y(d)], [u, d, Y(d) + t], [u, 0, Y(0) + t]]));
    const D1 = d * 0.56, D2 = min(D1 + 1.14, d * 0.95), T = 0.07, H = min(2.04, y * 0.96), board = (c, w1, y1, w2, y2, o, q) => { const l = Math.hypot(w2 - w1, y2 - y1), p = -(y2 - y1) / l * T * 0.7, s = (w2 - w1) / l * T * 0.7; f.loft(c, [e - o, e - q].map((u) => [[u, w1 + p, y1 + s], [u, w1 - p, y1 - s], [u, w2 - p, y2 - s], [u, w2 + p, y2 + s]])); };
    f.box("b", e - 0.042, e, D1, D2, 0, H); f.box("a", e - 0.062, e - 0.042, D1 + T, D2 - T, 0, H - T); board("b", D1 + T + 0.05, 0.06, D2 - T - 0.05, H - T - 0.04, 0.08, 0.062); board("b", D2 - T - 0.05, 0.06, D1 + T + 0.05, H - T - 0.04, 0.08, 0.062);
  }),
  /* Playhouse with a pitched roof over a small veranda, a scalloped gable board, railings, a door and a side window. */
  porchPlayhouse: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 304.2, 389.6, 232), G = (c, w, u1, u2, y1, y2) => f.sheet(c, [[P(u1, w, y1), P(u2, w, y1), P((u1 + u2) / 2, w, y2)]]); B("a", 22, 282.2, 112, 369.6, 0, 152); G("a", 112, 22, 282.2, 152, 232); G("a", 369.6, 22, 282.2, 152, 232);
    f.loft("b", [0, 389.6].map((w) => [P(2, w, 147), P(152.1, w, 231), P(152.1, w, 232), P(2, w, 148)])); f.loft("b", [0, 389.6].map((w) => [P(302.2, w, 147), P(152.1, w, 231), P(152.1, w, 232), P(302.2, w, 148)])); for (const u of [0, 302.2]) B("trim", u, u + 2, 0, 389.6, 134, 147);
    B("deck", 22, 282.2, 10, 112, 0, 7); B("door", 122.1, 182.1, 108, 112, 0, 132); for (const u of [22, 275.2]) { B("trim", u, u + 7, 5, 12, 7, 132); B("trim", u + 1.5, u + 5.5, 12, 112, 57, 64); } B("trim", 22, 282.2, 2, 8, 132, 142); B("trim", 149.1, 155.1, 2, 8, 142, 222);
    f.sheet("trim", [2, 302.2].map((u) => [P(u, 4.9, 132), P(152.1, 4.9, 217), P(152.1, 4.9, 232), P(u, 4.9, 147)])); for (const k of N(14, (k) => 22 + 18.586 * k)) G("trim", 5, k + 18.586, k, 132, 123);
    B("glass", 282.2, 283.7, 190.8, 290.8, 62, 117); for (const [p, q, r, s] of [[185.8, 295.8, 56, 62], [185.8, 295.8, 117, 122], [185.8, 190.8, 62, 117], [290.8, 295.8, 62, 117], [238.4, 243.4, 62, 117]]) B("trim", 282.2, 286.2, p, q, r, s);
  }),
  /* Large wheeled bin with four compartments, a flat lid and labels on the front. */
  sortingBin: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 82, 106, 110); B("a", 6, 76, 5, 96, 3, 52); B("a", 1, 81, 2, 99, 52, 56); B("a", 2, 80, 3, 98, 56, 102); B("b", 0, 82, 0, 100, 102, 105); B("b", 8, 74, 94, 106, 100, 110); for (const u of [11, 63]) B("b", u, u + 8, 6, 16, 0, 3); for (const u of [0, 78]) wheel(f, "wheel", u * b / 82, (u + 4) * b / 82, d * 0.849, h * 0.127, d * 0.132, h * 0.124, 14);
    const flat = (c, u1, u2, y1, y2, w) => f.sheet(c, [[P(u1, w, y1), P(u2, w, y1), P(u2, w, y2), P(u1, w, y2)]], [0]); flat("label1", 12, 28, 74, 90, 1.8); flat("label2", 54, 70, 74, 90, 1.8); flat("paper", 12, 28, 70, 74, 1.8); flat("paper", 54, 70, 70, 74, 1.8); flat("paper", 64, 71, 59, 66, 1.8);
  }),
  /* Trellis of thin bars between posts, with a few climbing plants. */
  climbingTrellis: model((f, b, d, h) => {
    const p = min(0.092, d * 0.6), m = d / 2, n = max(1, round(b / 2.45)), q = 0.008, c = max(2, round(b / 0.445)), r = max(2, round(h / 0.288)), y1 = h * 0.03, y2 = h * 0.967; for (const k of N(n + 1, (k) => k * (b - p) / n)) f.box("a", k, k + p, m - p / 2, m + p / 2, 0, h);
    for (const k of N(c + 1, (k) => 0.045 + k * (b - 0.09) / c)) f.box("b", k - q, k + q, m - q, m + q, y1, y2); for (const k of N(r, (k) => (k + 1) * (y2 - y1) / r + y1)) f.box("b", 0.045, b - 0.045, m - q, m + q, k - q, k);
    for (const [u, y, s] of [[0.05, 0.38, 0.07], [0.06, 0.57, 0.06], [0.42, 0.13, 0.08], [0.66, 0.65, 0.14], [0.72, 0.78, 0.2], [0.79, 0.51, 0.12], [0.85, 0.72, 0.18], [0.89, 0.3, 0.1], [0.95, 0.59, 0.13], [0.755, 0.2, 0.08]]) f.box("leaf", max(0, u * b - s), min(b, u * b + s), 0, d, y * h - s * 0.4 * 2, y * h + s * 0.8);
  }),
  /* Long low planter with tufts of ornamental grass. */
  grassPlanter: model((f, b, d, h) => {
    const y = h * 0.18, t = min(0.05, d * 0.2), n = max(2, round(b / 0.3)); f.box("a", 0, b, 0, t, 0, y); f.box("a", 0, b, d - t, d, 0, y); for (const u of [0, b - t]) f.box("a", u, u + t, t, d - t, 0, y); f.box("soil", t, b - t, t, d - t, 0, y - 0.02); const leaf = [], plume = [], stem = [];
    for (const k of N(n, (k) => k)) { const u = 0.17 + (b - 0.34) * k / (n - 1), w = d / 2 + (k % 3 - 1) * d * 0.05; for (const j of N(12, (j) => j)) { const a = 2 * PI * (j + k * 0.37) / 12, r = min(d * 0.42, 0.13) * (0.7 + 0.3 * sin(j * 5 + k)), z = y - 0.02 + (h - y) * (0.5 + 0.12 * cos(j * 3 + k)), c = cos(a), s = sin(a); leaf.push([[u - s * 0.008, w + c * 0.008, y - 0.02], [u + s * 0.008, w - c * 0.008, y - 0.02], [u + c * r, w + s * r, z]]); }
      for (const j of N(6, (j) => j)) { const a = 2 * PI * j / 6 + k, x = u + 0.05 * cos(a), v = w + min(0.045, d * 0.12) * sin(a), z = h - (h - y) * 0.09 * ((j * 2 + k) % 4) / 2; stem.push([[u - 0.002, w, y - 0.02], [u + 0.002, w, y - 0.02], [x, v, z - 0.1]]); plume.push([[x - 0.012, v, z - 0.1], [x, v, z - 0.2], [x + 0.012, v, z - 0.1], [x, v, z]]); } }
    f.sheet("b", leaf, [0]); f.sheet("b", stem, [0]); f.sheet("plume", plume, [0]);
  }),
  /* Open wood store with slats at the back, a sloping roof and split logs. The open side is the front. */
  slopedWoodStore: model((f, b, d, h) => {
    const { B, P } = ref(f, b, d, h, 279, 109.6, 170); B("a", 12, 267, 12, 97.6, 0, 17); for (const u of [12, 262]) f.loft("a", [u, u + 5].map((v) => [P(v, 12, 17), P(v, 97.6, 17), P(v, 97.6, 153), P(v, 12, 152)])); const n = max(2, round(h * 0.7 / 0.3)); for (const k of N(n, (k) => 32 + 90 * k / (n - 1))) B("a", 17, 262, 93.6, 97.6, k, k + 10);
    f.loft("b", [0, 279].map((u) => [P(u, 0, 169), P(u, 109.6, 151), P(u, 109.6, 152), P(u, 0, 170)])); B("log", 18, 261, 24, 91.6, 17, 127); const m = max(3, round(b * 0.87 / 0.16)), q = []; for (const i of N(m, (i) => i)) for (const j of N(7, (j) => j)) { const u = 18 + 243 * (i + 0.5) / m, y = 17 + 110 * (j + 0.5) / 7, r = 6.4; q.push(N(6, (k) => P(u + r * cos(PI * k / 3), 23.8, y + r * sin(PI * k / 3)))); } f.sheet("cut", q, [0]);
  }),
  /* Privacy screen of lying slats between two posts. */
  lyingSlatScreen: model((f, b, d, h) => { const t = min(0.07, b * 0.2), n = max(2, round((h - 0.08) / 0.065)), s = (h - 0.08) / n, e = d * 0.14; for (const u of [0, b - t]) f.box("a", u, u + t, 0, d, 0, h); for (const k of N(n, (k) => 0.04 + k * s)) f.box("b", t, b - t, e, d - e, k, k + s * 0.69); }),
  /* Folded parasol: cloth round the pole; a wide size also gets a round base. */
  foldedParasol: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, base = b > 0.5, r = base ? 0.18 : u, q = base ? 0.17 : w, ring = (c, l, n) => f.rings(c, l.map(([k, y]) => [u, w, r * k, q * k, y]), n); if (base) f.rings("a", [[u, w, u, w, 0], [u, w, u, w, min(0.1, h * 0.05)]], 16); f.rings("a", [[u, w, 0.03, 0.03, 0], [u, w, 0.03, 0.03, h]], 8);
    ring("b", [[1, h * (base ? 0.042 : 0.397)], [1, h * (base ? 0.4 : 0.6)], [0.9, h * 0.93], [0.3, h * (base ? 1 : 0.935)]], 10);
  }),
  /* Concrete planting box filled with soil. */
  concretePlanter: model((f, b, d, h) => { const t = min(0.1, b * 0.15, d * 0.15); f.box("a", 0, b, 0, t, 0, h); f.box("a", 0, b, d - t, d, 0, h); f.box("a", 0, t, t, d - t, 0, h); f.box("a", b - t, b, t, d - t, 0, h); f.box("b", t, b - t, t, d - t, h * 0.7, h - 0.002); }),
  /* Outdoor sofa or armchair: a dark frame, ropes across the back and the sides, wooden armrests and thick cushions. */
  ropeLoungeSeat: model((f, b, d, h) => {
    const t = 0.04, e = 0.03, y = h * 0.42, D = d - 0.02; for (const u of [e - t / 2, b - e - t / 2]) for (const w of [0.02, D - t]) f.box("a", u, u + t, w, w + t, 0, h * 0.765); f.box("a", e, b - e, 0.04, D, h * 0.37, y); f.box("b", e + 0.04, b - e - 0.04, 0.04, D - 0.1, y, h * 0.568); f.box("b", e + 0.05, b - e - 0.05, D - 0.15, D - 0.03, h * 0.568, h * 0.963); f.box("a", e, b - e, D - 0.02, d, h * 0.963, h);
    for (const u of [0, b - 0.06]) f.box("arm", u, u + 0.06, 0, D, h * 0.765, h * 0.802); for (const k of N(9, (k) => h * (0.469 + 0.0617 * k))) f.tube("a", [[e, D - 0.02, k], [b - e, D - 0.02, k]], 0.006, 4); for (const u of [e, b - e]) for (const k of N(4, (k) => h * (0.469 + 0.074 * k))) f.tube("a", [[u, 0.04, k], [u, D, k]], 0.006, 4);
  }),
  /* Round lounge chair with a bowl of bands, a cushion and three thin legs. */
  bandedBowlChair: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, R = (r, y) => [u, w, u * r, w * r, y * h], n = 18; const shell = [R(0.02, 0.33), R(0.49, 0.35), R(0.878, 0.55), R(0.976, 0.985)]; f.sheet("a", shell.slice(1).flatMap((q, i) => N(n, (k) => { const V = (s, j) => [s[0] + s[2] * cos(2 * PI * j / n), s[1] + s[3] * sin(2 * PI * j / n), s[4]]; return [V(shell[i], k), V(shell[i], k + 1), V(q, k + 1), V(q, k)]; })));
    f.pipe("a", N(16, (k) => [u + (u - 0.012) * cos(PI * k / 8), w + (w - 0.012) * sin(PI * k / 8), h - 0.012]), 0.012, 5, true); f.rings("b", [R(0.63, 0.43), R(0.63, 0.52)], 16); for (const k of [0, 1, 2]) { const a = 2 * PI * k / 3; f.pipe("a", [[u, w, h * 0.33], [u + u * 0.8 * cos(a), w + w * 0.8 * sin(a), 0]], 0.012, 5); }
  }),
  /* Outdoor sofa or armchair of square tubes with loose cushions. */
  squareTubeSofa: model((f, b, d, h) => {
    const t = 0.04, y = h * 0.827; for (const u of [0, b - t]) { f.box("a", u, u + t, 0, t, 0, y); f.box("a", u, u + t, d - t, d, 0, h); f.box("a", u, u + t, t, d - t, y - t, y); f.box("a", u, u + t, t, d - t, h * 0.053, h * 0.053 + t); } f.box("a", t, b - t, d - t, d, h - t, h); f.box("a", t, b - t, 0, d, h * 0.267, h * 0.32);
    f.soft("b", t, b - t, 0, d - 0.14, h * 0.32, h * 0.533, 0.02); f.soft("b", t, b - t, d - 0.16, d - t, h * 0.32, h * 0.96, 0.02);
  }),
  /* Wheeled steel table with a shelf below and a gas bottle on it. */
  wheeledPrepCart: model((f, b, d, h) => {
    const { B, ring } = ref(f, b, d, h, 92, 57, 82); B("a", 0, 92, 0, 57, 80, 82); B("b", 0, 92, 0, 57, 76, 80); B("b", 2, 90, 2, 55, 16, 18); for (const u of [1, 88]) for (const w of [1, 53]) { B("b", u, u + 3, w, w + 3, 8, 76); B("wheel", u - 0.5, u + 3.5, w - 1, w + 4, 0, 8); } ring("bottle", 24, 28.5, [[13, 18], [15, 21], [15, 60], [9, 69], [6, 70]], 14); ring("a", 24, 28.5, [[4, 70], [4, 76]], 10);
  }),
  /* Thin light pole on a round foot. */
  lightPole: model((f, b, d, h) => { const u = b / 2, w = d / 2, t = 0.011; f.rings("a", [[u, w, u, w, 0], [u, w, u, w, min(0.035, h * 0.1)]], 18); f.box("l", u - t, u + t, w - t, w, min(0.035, h * 0.1), h); f.box("b", u - t, u + t, w, w + t, min(0.035, h * 0.1), h); }),
  /* Plate in the ceiling with sunken spots in a row; a round size gives a single spot in a ring. */
  recessedSpotPlate: model((f, b, d, h, roof) => {
    const n = max(1, round(b / d)), y = roof - h, r = min(b / n, d) * 0.3, c = d / 2; if (n > 1) f.box("a", 0, b, 0, d, y + h * 0.25, roof); else f.rings("a", [[b / 2, c, b / 2, c, y + h * 0.25], [b / 2, c, b / 2, c, roof]], 16);
    for (const k of N(n, (k) => (k + 0.5) * b / n)) { f.rings("b", [[k, c, r, r, y + h * 0.1], [k, c, r, r, y + h * 0.3]], 14); f.rings("l", [[k, c, r * 0.8, r * 0.8, y], [k, c, r * 0.8, r * 0.8, y + h * 0.12]], 14); }
  }),
  /* ---- hall, bathroom and doorway after photos ---- */
  /* Front door with three small windows in a row, a lever and a lock on both sides. */
  threePaneDoor: model((f, b, d, h) => {
    const e = min(0.045, d * 0.3), W = min(0.36, b * 0.5), H = min(0.17, h * 0.1), u1 = (b - W) / 2, u2 = u1 + W, y1 = h * 0.735, y2 = y1 + H, r = 0.028, m = 0.02, s = (W - 2 * r - 2 * m) / 3;
    for (const [p, q, y, z] of [[0, b, 0, y1], [0, b, y2, h], [0, u1, y1, y2], [u2, b, y1, y2]]) f.box("a", p, q, e, d - e, y, z);
    for (const [y, z] of [[y1, y1 + r], [y2 - r, y2]]) f.box("frame", u1, u2, e - 0.008, d - e + 0.008, y, z); for (const [u, w] of [[u1, r], [u1 + r + s, m], [u1 + r + 2 * s + m, m], [u2 - r, r]]) f.box("frame", u, u + w, e - 0.008, d - e + 0.008, y1 + r, y2 - r);
    f.box("b", u1 + r, u2 - r, d / 2 - 0.006, d / 2 + 0.006, y1 + r, y2 - r); const u = 0.06, y = h * 0.48, k = min(0.13, b * 0.2);
    for (const [w0, g] of [[e, -1], [d - e, 1]]) { const w = (q) => w0 + g * q; f.pipe("metal", [[u, w0, y], [u, w(0.008), y]], 0.024, 12); f.pipe("metal", [[u, w0, y], [u, w(e - 0.009), y]], 0.009, 8); f.pipe("metal", [[u - 0.008, w(e - 0.009), y], [u + k, w(e - 0.009), y]], 0.009, 8); f.pipe("metal", [[u, w0, y + 0.11], [u, w(0.014), y + 0.11]], 0.024, 12); }
  }),
  /* Narrow window beside a front door: a panel at the bottom and glass above it. */
  doorSidelight: model((f, b, d, h) => {
    const s = min(0.03, b * 0.15), y1 = h * 0.11, y2 = h * 0.94; f.box("a", 0, b, 0, d, 0, y1); f.box("a", 0, b, 0, d, y2, h); for (const u of [0, b - s]) f.box("a", u, u + s, 0, d, y1, y2); f.box("b", s, b - s, d / 2 - 0.008, d / 2 + 0.008, y1, y2);
  }),
  /* Clothes rail of black pipe with two round wall plates, full of coats on wire hangers. */
  pipeCoatRail: model((f, b, d, h) => {
    const r = 0.0165, R = 0.045, y = h - R, w = min(d - 0.12, max(d * 0.45, 0.06)), u1 = R, u2 = b - R, n = max(3, min(12, round((b - 0.3) / 0.075))), q = min(w - 0.005, d - w - 0.03, 0.3), c = ["b", "coat1", "b", "coat2", "coat3"];
    for (const u of [u1, u2]) { f.pipe("a", [[u, d, y], [u, d - 0.008, y]], R, 16); f.pipe("a", [[u, d - 0.008, y], [u, d - 0.03, y]], 0.024, 10); }
    f.pipe("a", [[u1, d - 0.01, y], [u1, w + 0.05, y], [u1 + 0.015, w + 0.015, y], [u1 + 0.05, w, y], [u2 - 0.05, w, y], [u2 - 0.015, w + 0.015, y], [u2, w + 0.05, y], [u2, d - 0.01, y]], r, 8);
    for (const k of N(n, (k) => k)) {
      const u = u1 + 0.1 + k * (u2 - u1 - 0.2) / (n - 1), t = 0.02 + 0.006 * (k * 7 % 3), top = y - 0.11, low = k === 1 ? 0 : (top * 0.3) * (k * 5 % 4) / 4, z = (v) => top - (top - low) * v;
      f.pipe("a", [[u, w, top], [u, w - 0.02, y - 0.006], [u, w, y + r + 0.004], [u, w + 0.02, y]], 0.003, 3);
      f.loft(c[(k * 3 + (k > 4)) % 5], [[-0.6, 0.94], [-1, 1], [1, 1], [0.6, 0.94]].map(([s, v]) => [[0.05, 0], [q * v, 0.09], [q * v, 0.5], [q * v * 0.94, 1], [-q * v * 0.94, 1], [-q * v, 0.5], [-q * v, 0.09], [-0.05, 0]].map(([g, a]) => [u + s * t, w + g, z(a)])));
      if (k % 4 === 2) f.rings("fur", [[u, w, t, 0.05, top - 0.05], [u, w, t + 0.02, 0.1, top - 0.02], [u, w, t + 0.02, 0.09, top + 0.02], [u, w, t, 0.05, top + 0.04]], 10);
    }
  }),
  /* Door mat with rounded corners and fine ribs. */
  ribbedDoorMat: model((f, b, d, h) => {
    const r = min(0.04, b * 0.1, d * 0.1), n = max(4, min(30, round(d / 0.025))), edge = (y) => [[b - r, r, -1], [b - r, d - r, 0], [r, d - r, 1], [r, r, 2]].flatMap(([u, w, k]) => N(5, (j) => { const a = PI / 2 * (k + j / 4); return [u + r * cos(a), w + r * sin(a), y]; }));
    f.loft("b", [edge(0), edge(h * 0.7)]); const s = (d - 0.02) / n; for (const k of N(n, (k) => k)) { const i = k && k < n - 1 ? 0.01 : r * 0.6; f.box("a", i, b - i, 0.01 + k * s + s * 0.12, 0.01 + (k + 1) * s - s * 0.12, h * 0.7, h); }
  }),
  /* Room thermostat: a square box with a round dial low on the right. */
  dialThermostat: model((f, b, d, h) => {
    const w = d * 0.35, u = b * 0.63, y = h * 0.34, r = min(b, h) * 0.23; f.box("a", 0, b, w, d, 0, h); f.pipe("b", [[u, w, y], [u, 0, y]], r, 18); f.box("mark", u - r * 0.06, u + r * 0.06, -0.0005, 0.001, y + r * 0.45, y + r * 0.9);
    f.box("mark", b * 0.13, b * 0.24, w - 0.001, w, h * 0.15, h * 0.3); f.box("mark", b * 0.48, b * 0.52, w - 0.001, w, h * 0.76, h * 0.8);
  }),
  /* Small round sensor on a wall with a slot in the lid. */
  roundWallSensor: model((f, b, d, h) => { disc(f, "a", b / 2, d * 0.3, d, h / 2, min(b, h) / 2, 20); disc(f, "a", b / 2, 0, d * 0.3, h / 2, min(b, h) * 0.44, 20); f.box("b", b * 0.47, b * 0.53, -0.0008, 0.001, h * 0.36, h * 0.64); }),
  /* Bathrobe on a hook: sleeves along the sides and a belt round the waist. */
  bathrobeHook: model((f, b, d, h) => {
    const u = b / 2, y = h - 0.05, w = d * 0.52, R = (k, g, v) => [u, w, b * k, d * g, y * v]; f.box("b", u - 0.012, u + 0.012, d - 0.006, d, h - 0.06, h); f.pipe("b", [[u, d - 0.006, h - 0.04], [u, w, h - 0.045], [u, w - 0.015, h - 0.015]], 0.005, 6);
    f.rings("a", [R(0.38, 0.42, 0), R(0.4, 0.44, 0.03), R(0.36, 0.42, 0.3), R(0.3, 0.38, 0.56), R(0.33, 0.44, 0.76), R(0.27, 0.42, 0.9), R(0.1, 0.24, 0.985), R(0.03, 0.1, 1)], 16);
    f.rings("belt", [R(0.315, 0.4, 0.55), R(0.325, 0.42, 0.565), R(0.325, 0.42, 0.585), R(0.315, 0.4, 0.6)], 16); for (const s of [-1, 1]) { f.pipe("a", curve([[u + s * b * 0.24, w, y * 0.9], [u + s * b * 0.38, w, y * 0.76], [u + s * b * 0.415, w - d * 0.06, y * 0.58], [u + s * b * 0.4, w - d * 0.1, y * 0.42]], 2), min(0.05, b * 0.085), 8); f.pipe("belt", [[u + s * 0.025, w - d * 0.44, y * 0.57], [u + s * 0.05, w - d * 0.48, y * 0.3]], 0.008, 5); }
    f.sheet("belt", [[[u - 0.045, w - d * 0.27, y * 0.96], [u + 0.045, w - d * 0.27, y * 0.96], [u + 0.012, w - d * 0.45, y * 0.62], [u - 0.012, w - d * 0.45, y * 0.62]]], [0]);
  }),
  /* Round hooks in a row on the wall, with towels on every second one. */
  towelHooks: model((f, b, d, h) => {
    const n = max(1, round(b / (h > 0.75 ? 0.3 : 0.12))), s = b / n, y = h - 0.018, q = min(n > 1 ? s * 1.05 : b / 2, 0.17), row = (u, k, v, g) => [[-1, d], [-0.45, d * 0.3], [0, 0], [0.5, d * 0.34], [1, d]].map(([a, w]) => [u + a * k, d - (d - w) * g, v]);
    for (const k of N(n, (k) => k)) {
      const u = n > 1 ? q + k * ((n % 2 ? b - q : b - 0.018) - q) / (n - 1) : b / 2, on = k % 2 === 0; f.pipe("b", [[u, d, y], [u, d - 0.03, y]], 0.006, 6); f.pipe("b", [[u, d - 0.03, y], [u, d - 0.045, y]], 0.018, 12); if (!on) continue;
      const low = n > 1 && k % 4 ? h * 0.18 : 0, H = y - low, P = (v) => row(u, q * (v > 0.75 ? 0.16 + (1 - v) * 2.9 : 0.885 + (0.75 - v) * 0.153), low + H * v, v > 0.75 ? 0.45 + (1 - v) * 1.4 : 0.8 + (0.75 - v) * 0.267); f.loft("a", [0, 0.2, 0.75, 0.9, 1].map(P));
      for (const v of [0.08, 0.2, 0.32, 0.44, 0.56, 0.68]) f.sheet("stripe", N(4, (j) => { const [l, m] = [P(v), P(v + 0.03)], o = (z) => [z[0], z[1] - 0.002, z[2]]; return [o(l[j]), o(l[j + 1]), o(m[j + 1]), o(m[j])]; }), [0]);
    }
  }),
  /* Toilet roll on a holder with a bent arm. */
  toiletRollHolder: model((f, b, d, h) => {
    const r = min(d * 0.5, h * 0.42), y = r, w = r, l = min(0.1, b * 0.75); f.pipe("a", [[b - 0.02, d, h - 0.02], [b - 0.02, d - 0.008, h - 0.02]], 0.02, 12); f.pipe("a", [[b - 0.02, d, h - 0.02], [b - 0.02, w + 0.01, h - 0.02], [b - 0.014, w, h - 0.035], [b - 0.008, w, y + 0.012], [b - 0.02, w, y], [0, w, y]], 0.005, 6);
    wheel(f, "b", 0.012, 0.012 + l, w, y, r, r, 18); for (const u of [0.0115, 0.0125 + l]) wheel(f, "core", u - 0.0005, u + 0.0005, w, y, r * 0.38, r * 0.38, 12);
  }),
  /* Toilet brush in a round cup. */
  toiletBrush: model((f, b, d, h) => { const c = (r, y) => [b / 2, d / 2, b / 2 * r, d / 2 * r, y]; f.rings("a", [c(0.86, 0), c(1, h * 0.03), c(1, h * 0.3), c(0.9, h * 0.32), c(0.3, h * 0.325)], 16); f.rings("b", [c(0.14, h * 0.32), c(0.14, h * 0.6), c(0.2, h * 0.64), c(0.2, h * 0.97), c(0.1, h)], 10); }),
  /* Round pedal bin with a domed lid. */
  pedalBin: model((f, b, d, h) => {
    const e = min(0.03, d * 0.13), D = d - e, c = (r, y) => [b / 2, e + D / 2, b / 2 * r, D / 2 * r, y]; f.rings("b", [c(0.94, 0), c(0.94, h * 0.05)], 20); f.rings("a", [c(0.92, h * 0.05), c(0.96, h * 0.8)], 20); f.rings("b", [c(0.97, h * 0.8), c(0.97, h * 0.82)], 20);
    f.rings("a", [c(1, h * 0.82), c(1, h * 0.88), c(0.86, h * 0.95), c(0.5, h * 0.99), c(0.12, h)], 20); f.box("b", b / 2 - 0.025, b / 2 + 0.025, 0, e + D * 0.12, h * 0.03, h * 0.055);
  }),
  /* Low step stool with splayed sides. */
  stepStool: model((f, b, d, h) => {
    const t = 0.012, i = b * 0.08, j = d * 0.08, y = h - 0.025; f.soft("a", i / 2, b - i / 2, j / 2, d - j / 2, y, h, 0.01); f.box("b", i + 0.015, b - i - 0.015, j + 0.015, d - j - 0.015, h - 0.001, h + 0.001);
    for (const s of [0, 1]) { const U = (u) => (s ? b - u : u), leg = (g) => [[U(g), 0, 0], [U(g), d * 0.26, 0], [U(g + i * 0.45), d * 0.34, h * 0.5], [U(g + i * 0.45), d * 0.66, h * 0.5], [U(g), d * 0.74, 0], [U(g), d, 0], [U(g + i), d - j, y], [U(g + i), j, y]], [o, q] = [leg(0), leg(t)], face = (l) => [[0, 1, 2, 7], [4, 5, 6, 3], [2, 3, 6, 7]].map((k) => k.map((v) => l[v])); f.sheet("a", [...face(o), ...face(q), ...o.map((v, k) => [v, o[(k + 1) % 8], q[(k + 1) % 8], q[k]])]); }
    f.box("a", i, b - i, j, j + t, h * 0.55, y); f.box("a", i, b - i, d - j - t, d - j, h * 0.55, y);
  }),
  /* Woven rag rug with knotted fringes at both ends. */
  fringedRagRug: model((f, b, d, h) => {
    const e = min(0.07, d * 0.1), n = max(6, min(40, round((d - 2 * e) / 0.028))), s = (d - 2 * e) / n, m = max(5, min(24, round(b / 0.04))), rnd = (k) => { const v = sin(k * 12.99) * 43758.55; return v - Math.floor(v); };
    for (const k of N(n, (k) => k)) { const i = 0.006 * rnd(k + 3); f.box(k * 7 % 5 < 3 ? "a" : "b", i, b - i, e + k * s, e + (k + 1) * s, 0, h * (0.8 + 0.2 * rnd(k))); }
    f.sheet("a", N(m, (k) => k).flatMap((k) => [[e, -1], [d - e, 1]].map(([w, g]) => { const u = (k + 0.5) * b / m, v = u + (rnd(k + g) - 0.5) * 0.03, l = e * (k % 5 ? 0.75 + 0.25 * rnd(k + 9) : 1), y = h * 0.4; return [[u - 0.005, w, y], [u + 0.005, w, y], [v + 0.004, w + g * l, h * 0.1], [v - 0.004, w + g * l, h * 0.1]]; })), [0]);
  }),
  /* Round shaggy rug: an uneven pile in two close tones. */
  roundShaggyRug: model((f, b, d, h) => {
    const m = max(3, min(9, round(min(b, d) / 0.1))), n = 28, rnd = (i, k) => { const v = sin(i * 12.99 + k * 78.23) * 43758.55; return v - Math.floor(v); }, parts = { a: [], b: [] };
    const q = (i, k) => { k %= n; const r = i === m ? 1 : (i + (i ? (rnd(k, i) - 0.5) * 0.5 : 0)) / m, a = 2 * PI * (k + (i && i < m ? (rnd(i, k) - 0.5) * 0.5 : 0)) / n; return [b / 2 * (1 + r * cos(a)), d / 2 * (1 + r * sin(a)), h * (i === m ? 0.45 : 0.55 + 0.45 * rnd(i, i ? k : 0))]; };
    for (const i of N(m, (i) => i)) for (const k of N(n, (k) => k)) parts[rnd(i + 3, k + 7) < 0.6 ? "a" : "b"].push(i ? [q(i, k), q(i, k + 1), q(i + 1, k + 1), q(i + 1, k)] : [q(0, 0), q(1, k + 1), q(1, k)]);
    f.rings("b", [[b / 2, d / 2, b / 2, d / 2, 0], [b / 2, d / 2, b / 2, d / 2, h * 0.44]], n); for (const [c, quads] of Object.entries(parts)) f.sheet(c, quads, [0]);
  }),
  /* Round air valve in the ceiling: a ring and a disc below it. */
  ceilingAirValve: model((f, b, d, h, roof) => { const y = roof - h, c = (r, v) => [b / 2, d / 2, b / 2 * r, d / 2 * r, y + h * v]; f.rings("a", [c(0.8, 0.45), c(1, 0.6), c(1, 1)], 22); f.rings("b", [c(0.62, 0.4), c(0.62, 0.46)], 22); f.rings("a", [c(0.3, 0), c(0.56, 0.12), c(0.6, 0.3), c(0.2, 0.42)], 22); }),
  /* Fixed glass beside a shower: a profile at the wall and a thin stay from the free corner up to the ceiling. */
  showerGlassStay: model((f, b, d, h) => {
    const y = h * 5 / 6, e = min(0.02, b * 0.05), w = d / 2, t = min(0.006, d * 0.4); f.box("b", e, b, w - t / 2, w + t / 2, 0.006, y); f.box("a", 0, e, 0, d, 0, y); f.box("a", 0, b, w - t, w + t, 0, 0.012); f.box("a", b - 0.03, b, 0, d, y - 0.035, y + 0.005); f.pipe("a", [[b - 0.015, w, y], [b - 0.015, w, h - 0.006]], 0.006, 8); f.pipe("a", [[b - 0.015, w, h - 0.006], [b - 0.015, w, h]], min(0.018, max(0.008, d / 2)), 12);
  }),
  /* Panel curtain drawn to the right on a track: bars at the top and bottom, a pull rod and thin leaf lines in the cloth. The track has a colour of its own: Walk around measures each colour as one box, and the way beside the panel must stay open. */
  panelCurtainTrack: model((f, b, d, h) => {
    const W = min(0.62, b * 0.5), u1 = b - W, w = d / 2, y = h - 0.055, t = 0.008; f.box("track", 0, b, d * 0.12, d * 0.84, y, h - 0.015); f.pipe("track", [[0, w, h - 0.01], [b, w, h - 0.01]], 0.01, 8); for (const u of [b * 0.12, b * 0.88]) f.box("track", u - 0.02, u + 0.02, 0, d, h - 0.03, h - 0.005);
    f.box("b", u1, b, w - t, w + t, 0.02, y); f.box("a", u1, b, w - t - 0.003, w + t + 0.003, y - 0.03, y); f.box("a", u1, b, w - t - 0.003, w + t + 0.003, 0, 0.022); f.pipe("a", [[u1 + 0.006, w - t - 0.008, y - 0.03], [u1 + 0.006, w - t - 0.008, max(0.1, h * 0.42)]], 0.004, 6);
    const P = (p, q) => [u1 + W * p, w - t - 0.0015, 0.03 + (y - 0.07) * q], line = (l) => l.map((v) => P(...v)); f.bands("line", [line([[0.35, 0], [0.42, 0.2], [0.55, 0.45], [0.75, 0.72]]), line([[0.42, 0], [0.5, 0.22], [0.62, 0.45], [0.8, 0.68]]), ...[0.08, 0.2, 0.32, 0.44, 0.56, 0.68].flatMap((q, k) => { const p = 0.37 + 0.55 * q; return [line([[p, q], [p + 0.12, q + 0.07], [p + 0.27, q + 0.085]]), line([[p, q], [p - 0.1, q + 0.09], [p - 0.2 - 0.02 * (k % 2), q + 0.12]])]; })], [0.003, 0, 0.003]);
  }),
  /* ---- on the roof ---- */
  /* Chimney clad with sheet metal: the stack, a wider cover, a short pipe and a low hat with two sloping sides. */
  coveredChimney: model((f, b, d, h) => {
    const e = min(0.03, b * 0.06), H = min(0.255, h * 0.5), y = h - H, r = min(0.1, b * 0.2, d * 0.2), Y = (q) => y + H * q; f.box("a", e, b - e, e, d - e, 0, y); f.box("b", 0, b, 0, d, y - H * 0.02, Y(0.22)); f.rings("a", [[b / 2, d / 2, r, r, Y(0.22)], [b / 2, d / 2, r, r, Y(0.75)]], 14);
    f.sheet("b", [[[b * 0.17, d * 0.21, Y(0.63)], [b * 0.83, d * 0.21, Y(0.63)], [b * 0.83, d / 2, h], [b * 0.17, d / 2, h]], [[b * 0.17, d * 0.79, Y(0.63)], [b * 0.83, d * 0.79, Y(0.63)], [b * 0.83, d / 2, h], [b * 0.17, d / 2, h]]]);
  }),
  /* Ventilation pipe with a round cap. */
  roofVentPipe: model((f, b, d, h) => { const R = (r, y) => [b / 2, d / 2, b / 2 * r, d / 2 * r, h * y]; f.rings("a", [R(0.75, 0), R(0.75, 0.88)], 12); f.rings("b", [R(1, 0.84), R(1, 0.97), R(0.7, 1)], 14); }),
  /* Hatch in a sloping roof: a frame and a raised lid. The low side is the front; depth and height give the pitch. */
  roofHatch: model((f, b, d, h) => {
    const t = min(0.13, h * 0.3), e = min(0.07, b * 0.1, d * 0.1), s = (h - t) / d, part = (c, u1, u2, w1, w2, o1, o2) => f.loft(c, [u1, u2].map((u) => [[u, w1, w1 * s + o1], [u, w2, w2 * s + o1], [u, w2, w2 * s + o2], [u, w1, w1 * s + o2]])); part("a", 0, b, 0, d, 0, t * 0.9); part("b", e, b - e, e, d - e, t * 0.9, t);
  }),
  /* Ladder that lies on the roof. The size follows the slope: depth and height give the pitch. */
  roofLadder: model((f, b, d, h) => { const t = 0.04, y = 0.05, bar = (u) => f.loft("a", [u, u + t].map((v) => [[v, 0, 0], [v, d, h - y], [v, d, h], [v, 0, y]])), n = max(2, round(Math.hypot(d, h) / 0.36)); bar(0); bar(b - t); for (const k of N(n, (k) => (k + 0.5) / n)) f.box("b", t, b - t, k * d - 0.015, k * d + 0.015, k * (h - y), k * (h - y) + 0.04); }),
  /* ---- fitted parts first drawn for one home: hob island, sinks, garage ---- */
  /* Kitchen island: drawers on the front, cupboards on the back, an overhanging worktop and a hob. */
  islandHob: model((f, b, d, h) => island(f, b, d, h, false)),
  /* The same island with a sunk sink at the right end. The height includes the tap. */
  islandHobSink: model((f, b, d, h) => island(f, b, d, h - 0.332, true)),
  /* Sink for a worktop: a thin rim, a bowl and a half bowl, draining grooves and a tap at the back. */
  insetSink: model((f, b, d, h) => {
    const l = 0.014, w1 = d * 0.09, w2 = d * 0.81, x1 = b - 0.03, x2 = x1 - b * 0.42, x3 = x2 - 0.03, x4 = x3 - b * 0.18; f.box("a", 0, b, 0, d, 0, 0.003); f.box("bowl", x4, x1, w1, w2, 0.003, 0.007); for (const [p, q] of [[x1, b], [x3, x2], [x4 - 0.03, x4]]) f.box("a", p, q, w1, w2, 0.003, l); f.box("a", x4 - 0.03, b, 0, w1, 0.003, l); f.box("a", x4 - 0.03, b, w2, d, 0.003, l);
    const n = max(3, round((x4 - 0.03) / 0.05)), s = (x4 - 0.03) / n; for (const k of N(n, (k) => (k + 0.5) * s)) f.box("a", k - 0.009, k + 0.009, d * 0.07, d * 0.93, 0.003, l * 0.7); for (const u of [(x1 + x2) / 2, (x3 + x4) / 2]) f.rings("b", [[u, d * 0.45, 0.035, 0.035, 0.007], [u, d * 0.45, 0.035, 0.035, 0.011]], 16);
    const u = (x2 + x3) / 2, H = h - l - 0.011, w = d - 0.045, r = d * 0.42; f.pipe("b", curve([[u, w, l], [u, w, l + H * 0.8], [u, w - r * 0.35, l + H], [u, w - r * 0.8, l + H * 0.94], [u, w - r, l + H * 0.76]], 2), 0.011, 6); f.box("b", u + 0.015, u + 0.085, w - 0.009, w + 0.009, l + 0.02, l + 0.038);
  }),
  /* Wall-hung sink for a utility room with a tap and a waste pipe. */
  utilitySink: model((f, b, d, h) => {
    const rim = h - 0.18, g = min(0.15, h * 0.16), O = (i, j, y) => { const q = min(b, d) * 0.2, u1 = b * i, u2 = b - u1, w1 = d * j; return [[u1 + q, w1, y], [u2 - q, w1, y], [u2, w1 + q, y], [u2, d, y], [u1, d, y], [u1, w1 + q, y]]; }, I = (i, y) => [[i * 2, i, y], [b - i * 2, i, y], [b - i, i * 2, y], [b - i, d - 0.1, y], [i, d - 0.1, y], [i, i * 2, y]];
    f.loft("a", [O(0.2, 0.4, rim - g), O(0.03, 0.05, rim - g * 0.45), O(0, 0, rim - 0.02), O(0, 0, rim), I(0.03, rim), I(0.06, rim - g * 0.7)]); f.rings("b", [[b / 2, d * 0.42, 0.022, 0.022, rim - g * 0.7], [b / 2, d * 0.42, 0.022, 0.022, rim - g * 0.7 + 0.004]], 12);
    const w = d - 0.045, H = 0.168, r = d * 0.45; f.pipe("b", curve([[b / 2, w, rim], [b / 2, w, rim + H * 0.8], [b / 2, w - r * 0.35, rim + H], [b / 2, w - r * 0.8, rim + H * 0.94], [b / 2, w - r, rim + H * 0.76]], 2), 0.011, 6); for (const s of [-1, 1]) f.box("b", b / 2 + s * 0.055 - 0.025, b / 2 + s * 0.055 + 0.025, w - 0.01, w + 0.01, rim, rim + 0.025);
    f.rings("a", [[b / 2, d * 0.7, 0.02, 0.02, 0], [b / 2, d * 0.7, 0.02, 0.02, rim - g]], 10);
  }),
  /* Row of wall cabinets with doors in pairs, bow handles and a wooden rail below. */
  wallCabinetRow: model((f, b, d, h) => {
    const e = 0.036, n = max(1, round(b / 0.51)), s = b / n, y = 0.045, H = h - y - min(0.12, h * 0.13); f.box("b", 0, b, e + 0.012, d, 0.02, h); f.box("wood", 0, b, e, e + 0.02, 0, 0.035);
    for (const k of N(n, (k) => k)) { const l = k * s + (k % 2 ? 0.006 : 0.015), r = (k + 1) * s - (k % 2 || k === n - 1 ? 0.015 : 0.006); f.box("a", l, r, e, e + 0.02, y, y + H); bow(f, "metal", k % 2 ? l + 0.05 : r - 0.05, y + 0.15, 0.13, e, true); }
  }),
  /* Tall storage cabinet: doors in a light frame on a low plinth. */
  tallCabinet: model((f, b, d, h) => {
    const e = 0.036, n = max(1, round(b / 0.42)), s = b / n, y = 0.06, g = 0.016; f.box("b", 0.02, b - 0.02, e + 0.04, d, 0, y); f.box("b", 0, b, e + 0.004, d, y, h); for (const k of N(n, (k) => k)) { f.box("a", k * s + g / 2, (k + 1) * s - g / 2, e, e + 0.02, y + g, h - g); bow(f, "metal", (k + 0.5) * s + (k % 2 ? -1 : 1) * (s / 2 - 0.055), h * 0.55, 0.14, e, true); }
  }),
  /* Steel drawer unit for tools with an overhanging top. */
  toolDrawers: model((f, b, d, h) => {
    const e = 0.036, t = 0.03, y = 0.06, n = max(2, round((h - t - y) / 0.175)), s = (h - t - y) / n; f.box("top", 0, b, 0.016, d, h - t, h); f.box("a", 0.01, b - 0.01, e + 0.016, d - 0.02, 0, h - t); f.box("metal", 0.006, b - 0.006, e + 0.004, e + 0.016, y, h - t); for (const k of N(n, (k) => k)) { f.box("a", 0.006, b - 0.006, e, e + 0.004, y + k * s + 0.005, y + (k + 1) * s - 0.005); bow(f, "b", b / 2, y + (k + 0.62) * s, min(0.15, b * 0.4), e, false); }
  }),
  /* Automatic hose reel on the wall: a round drum under a ribbed half-round hood, a carry handle and a bit of hose. */
  hoseReel: model((f, b, d, h) => {
    const m = d * 0.46, r = min((h - 0.05) / 2, d * 0.45), y = h - 0.05 - r, q = m / r * 0.98, W = b - 0.02, D = (c, u1, u2, k, a0 = 0, a1 = 2 * PI, n = 22) => f.loft(c, [u1, u2].map((u) => N(n, (i) => { const a = a0 + (a1 - a0) * i / (a1 - a0 > 6 ? n : n - 1); return [u, m + r * k * q * cos(a), y + r * k * sin(a)]; })));
    D("a", b / 2 - W * 0.42, b / 2 + W * 0.42, 0.93); D("a", 0.01, b - 0.01, 0.98, -0.3, PI + 0.3); for (const k of [-0.3, 0, 0.3]) D("a", b / 2 + W * (k - 0.07), b / 2 + W * (k + 0.07), 1.01, 0.15, PI - 0.15, 14); for (const u of [0.004, b - 0.008]) D("b", u, u + 0.004, 0.42, 0, 2 * PI, 16);
    f.pipe("a", [[b * 0.18, m, y + r - 0.005], [b * 0.24, m, h - 0.01], [b * 0.76, m, h - 0.01], [b * 0.82, m, y + r - 0.005]], 0.01, 6); f.box("a", b / 2 - 0.05, b / 2 + 0.05, d - 0.016, d, y - r * 0.7, y + r * 0.7); f.pipe("b", curve([[b * 0.62, 0.02, y - r * 0.44], [b * 0.62, 0.012, max(0.03, y - r * 0.8)], [b * 0.55, d * 0.25, 0.01], [b * 0.2, m, 0.01]], 2), 0.008, 6); f.box("stop", b * 0.62 - 0.018, b * 0.62 + 0.018, 0.004, 0.04, y - r * 0.44, y - r * 0.28);
  }),
  /* Large family car (SUV) with windows, lamps, mirrors, roof rails and five-spoke wheels. The nose points to the left. */
  suvCar: model((f, b, d, h) => {
    const L = 4.63, P = (u, v, y) => [v * b / L, d / 2 - u * d / 1.98, y * h / 1.75], S = (l) => (v) => { for (let k = 0; k + 1 < l.length; k++) { const [p, a] = l[k], [q, e] = l[k + 1]; if (v <= q) { let t = max(0, (v - p) / (q - p)); t = t * t * (3 - 2 * t); return a + (e - a) * t; } } return l[l.length - 1][1]; };
    const roof = S([[0, .76], [.12, .88], [.55, .97], [1.12, 1.03], [1.55, 1.38], [1.98, 1.66], [2.35, 1.71], [3.3, 1.68], [3.85, 1.58], [4.25, 1.36], [4.5, 1.14], [L, 1.06]]), waist = S([[0, .84], [1.15, 1], [3.2, 1.06], [4.05, 1.2], [4.4, 1.12], [L, 1.06]]), low = S([[0, .44], [.35, .36], [4.33, .36], [L, .46]]), half = S([[0, .74], [.18, .9], [.5, .95], [4.2, .95], [L, .88]]), belt = (v) => min(waist(v), roof(v));
    const cut = (v) => { const w = half(v), a = low(v), z = belt(v), g = max(0, roof(v) - z), t = S([[0, 0], [1, 1]])(min(1, g / 0.2)), e = 0.12 + 0.12 * min(1, min(v, L - v) / 0.6), i = 0.95 * w - g * 0.255, o = min(0.758 * w, i - 0.03), H = [[0.88 * w, z + 0.018], [0.5 * w, z + 0.035]], G = [[i, z + g * 0.85], [o, roof(v)]]; return { t, p: [[0.86 * w, a], [w, a + e], [w, max(a + e + 0.02, z - 0.17)], [0.95 * w, z], ...H.map((q, k) => q.map((x, j) => x + (G[k][j] - x) * t))] }; };
    const V = [0, .05, .18, .55, 1.12, 1.3, 1.55, 1.98, 2.45, 3.2, 3.85, 4.05, 4.22, 4.35, 4.5, 4.58, L], C = V.map(cut), F = {}, put = (c, ...q) => (F[c] ||= []).push(q); const side = (v, y) => { const p = cut(v).p; for (let k = 0; k + 1 < p.length; k++) if (y <= p[k + 1][1]) return p[k][0] + (p[k + 1][0] - p[k][0]) * max(0, (y - p[k][1]) / (p[k + 1][1] - p[k][1] || 1)); return p[p.length - 1][0]; };
    for (let k = 0; k + 1 < V.length; k++) {
      const m = (V[k] + V[k + 1]) / 2, A = C[k].p, B = C[k + 1].p, glazed = min(C[k].t, C[k + 1].t) > 0.6, slope = (m > 1.12 && m < 1.98) || (m > 3.85 && m < 4.5);
      for (let j = 0; j < 5; j++) { const c = j < 1 ? "b" : m > 4.5 && j > 1 && j < 4 ? "tail" : j === 3 && glazed && m > 1.3 && m < 4.22 ? "pane" : "a"; for (const s of [-1, 1]) put(c, P(s * A[j][0], V[k], A[j][1]), P(s * A[j + 1][0], V[k], A[j + 1][1]), P(s * B[j + 1][0], V[k + 1], B[j + 1][1]), P(s * B[j][0], V[k + 1], B[j][1])); }
      for (const [j, c] of [[5, slope ? "pane" : "a"], [0, "b"]]) put(c, P(-A[j][0], V[k], A[j][1]), P(A[j][0], V[k], A[j][1]), P(B[j][0], V[k + 1], B[j][1]), P(-B[j][0], V[k + 1], B[j][1]));
    }
    for (const k of [0, V.length - 1]) put("a", ...C[k].p.map(([u, y]) => P(u, V[k], y)), ...C[k].p.slice().reverse().map(([u, y]) => P(-u, V[k], y)));
    const plate = (c, back, pts, both, o = 0.006) => { for (const s of both ? [-1, 1] : [1]) put(c, ...pts.map(([u, y]) => P(s * u, back ? L + o : -o, y))); }; plate("b", 0, [[-.36, .56], [.36, .56], [.38, .75], [-.38, .75]]); plate("b", 0, [[-.42, .46], [.42, .46], [.4, .53], [-.4, .53]]); plate("head", 0, [[.4, .665], [.69, .69], [.7, .745], [.42, .755]], 1); plate("tail", 1, [[.6, .8], [.86, .8], [.85, 1.03], [.64, 1.04]], 1); plate("b", 1, [[-.8, .465], [.8, .465], [.84, .58], [-.84, .58]]); for (const e of [0, 1]) plate("head", e, e ? [[-.26, .72], [.26, .72], [.26, .83], [-.26, .83]] : [[-.26, .5], [.26, .5], [.26, .61], [-.26, .61]], 0, 0.012);
    for (const s of [-1, 1]) { for (const v of [2.41, 3.5]) put("b", ...[[v, .01], [v + .08, .01], [v + .08, .8], [v, .8]].map(([x, k]) => { const y = belt(x) + k * (roof(x) - belt(x)) * 0.95; return P(s * (side(x, y) + .008), x, y); })); for (const v of [1.4, 2.455, 3.42]) put("b", ...[[v - .006, .25], [v + .006, .25], [v + .006, 1], [v - .006, 1]].map(([x, k]) => { const y = k < 1 ? low(x) + k : belt(x) - .02; return P(s * (side(x, y) + .005), x, y); })); }
    for (const [c, q] of Object.entries(F)) f.sheet(c, q);
    for (const s of [-1, 1]) {
      f.pipe("rim", [2.05, 2.8, 3.55, 3.85].map((v) => P(s * .625, v, roof(v) + .02)), 0.018, 4); const M = P(s * .92, 1.5, belt(1.43) + .06), e = [0.065 * b / L, 0.07 * d / 1.98, 0.06 * h / 1.75]; f.box("a", M[0] - e[0], M[0] + e[0], M[1] - e[1], M[1] + e[1], M[2] - e[2], M[2] + e[2]);
      for (const v of [0.92, 3.694]) { const [u, , y] = P(0, v, .37), r = .37 * h / 1.75, W = (x) => P(s * x, 0, 0)[1]; disc(f, "b", u, W(.74), W(.945), y, r, 16); disc(f, "rim", u, W(.945), W(.955), y, r * .66, 14); for (const k of N(5, (k) => 2 * PI * k / 5 + 0.2)) f.sheet("b", [[[.2, k + .12], [.58, k], [.58, k + .85], [.2, k + .73]].map(([q, a]) => [u + q * r * cos(a), W(.957), y + q * r * sin(a)])]); }
    }
  }),
  /* Families: seats, mattresses, leaves, doors and shelves follow the size. */
  familySofa: familySofa(""),
  cornerSofaLeft: familySofa("corner", true), cornerSofaRight: familySofa("corner"),
  chaiseSofaLeft: familySofa("chaise", true), chaiseSofaRight: familySofa("chaise"),
  slatHeadBed: familyBed("slats"), drawerBed: familyBed("drawers"), boxBed: familyBed("box"),
  roundPedestalTable: familyRoundTable("pedestal"), roundLegTable: familyRoundTable("legs"), ovalDiningTable: familyRoundTable("legs"), ovalCoffeeTable: familyRoundTable("legs", true),
  extendingTable: familyExtendingTable(false), roundExtendingTable: familyExtendingTable(true),
  cubeShelf: model((f, b, d, h) => {
    const T = 0.035, t = 0.016, n = max(1, round((b - T) / 0.37)), m = max(1, round((h - T) / 0.37)), s = (b - 2 * T) / n, v = (h - 2 * T) / m;
    f.box("a", 0, b, 0, d, 0, T); f.box("a", 0, b, 0, d, h - T, h); for (const u of [0, b - T]) f.box("a", u, u + T, 0, d, T, h - T);
    N(n - 1, (k) => f.box("a", T + (k + 1) * s - t / 2, T + (k + 1) * s + t / 2, 0.004, d - 0.004, T, h - T)); N(m - 1, (k) => f.box("a", T, b - T, 0.004, d - 0.004, T + (k + 1) * v - t / 2, T + (k + 1) * v + t / 2));
    N(n, (k) => { const u = T + k * s, g = t / 2 + 0.006; f.box("b", u + g, u + s - g, 0.012, d - 0.02, T + 0.003, T + v - g - 0.01); f.box("gap", u + s / 2 - 0.035, u + s / 2 + 0.035, 0.01, 0.013, T + v * 0.72, T + v * 0.72 + 0.022); });
  }),
  doorBookcase: model((f, b, d, h) => {
    const t = 0.02, e = 0.025, cut = h * 0.4, n = max(1, round(b / 0.45)), m = max(1, round((h - cut) / 0.34));
    for (const u of [0, b - t]) f.box("a", u, u + t, e, d, 0, h); f.box("a", 0, b, e, d, h - t, h); f.box("a", t, b - t, d - 0.008, d, 0, h - t); f.box("a", t, b - t, e + 0.03, d, 0, 0.06); f.box("a", t, b - t, e + 0.02, d, 0.06, 0.08); f.box("a", t, b - t, e, d, cut, cut + t);
    N(m - 1, (k) => { const y = cut + (h - cut) * (k + 1) / m; f.box("a", t, b - t, e + 0.015, d, y - t / 2, y + t / 2); });
    N(n, (k) => { const s = (b - 0.004) / n, u = 0.002 + k * s, v = u + (k % 2 || n === 1 ? 0.04 : s - 0.04); f.box("b", u + 0.002, u + s - 0.002, e - 0.001, e + 0.018, 0.064, cut - 0.003); bar(f, "metal", v, cut - 0.12, 0.13, e, true); });
  }),
  ladderShelf: model((f, b, d, h) => {
    const n = max(3, round(h / 0.38)), t = 0.045, at = (y) => (d - t) * y / h;
    for (const u of [0, b - 0.028]) f.loft("b", [u, u + 0.028].map((v) => [[v, 0, 0], [v, t, 0], [v, d, h], [v, d - t, h]]));
    N(n, (k) => { const y = h * (k + 0.55) / n; f.box("a", 0.028, b - 0.028, at(y), d, y, y + 0.02); f.box("a", 0.028, b - 0.028, d - 0.015, d, y + 0.02, y + 0.06); });
  }),
  /* Kitchen modules */
  doorBaseCabinet: model((f, b, d, h) => {
    const { p, e, y } = kitchenBody(f, b, d, h), n = max(1, round(b / 0.5)), s = b / n;
    N(n, (k) => { f.box("a", k * s + 0.002, (k + 1) * s - 0.002, e, e + 0.016, p + 0.002, y - 0.004); bar(f, "metal", k * s + (k % 2 || n === 1 ? 0.05 : s - 0.05), y - 0.14, min(0.16, h * 0.2), e, true); }); f.box("gap", 0.003, b - 0.003, e + 0.014, e + 0.02, p + 0.003, y);
  }),
  ovenBaseCabinet: model((f, b, d, h) => {
    const { p, t, e, y } = kitchenBody(f, b, d, h), g = min(0.6, b), u = (b - g) / 2, k = y - 0.11, r = min(0.56, b - 0.03) / 2, q = min(0.5, d - 0.08) / 2;
    f.box("a", 0.002, b - 0.002, e, e + 0.018, p + 0.002, p + 0.09); f.box("metal", u + 0.003, u + g - 0.003, e, e + 0.02, k, y - 0.004); f.box("dark", u + 0.003, u + g - 0.003, e, e + 0.02, p + 0.095, k - 0.004); f.box("pane", u + 0.07, u + g - 0.07, e - 0.002, e, p + 0.16, k - 0.11);
    if (u > 0.01) for (const v of [0, b - u]) f.box("a", v + 0.002, v + u - 0.002, e, e + 0.018, p + 0.095, y - 0.004);
    bar(f, "metal", b / 2, k - 0.05, g * 0.76, e); for (const v of [-0.36, -0.2, 0.2, 0.36]) disc(f, "dark", b / 2 + v * g, e - 0.02, e, (k + y) / 2, 0.018, 8);
    f.box("dark", b / 2 - r, b / 2 + r, d / 2 - q, d / 2 + q, h - 0.001, h + 0.004); for (const [v, w, z] of [[-0.5, -0.5, 0.09], [0.5, -0.45, 0.075], [-0.5, 0.5, 0.075], [0.5, 0.45, 0.1]]) f.sheet("metal", N(16, (j) => { const P = (l, i) => [b / 2 + v * r + l * r / 0.28 * cos(PI * i / 8), d / 2 + w * q + l * q / 0.25 * sin(PI * i / 8), h + 0.006]; return [P(z, j), P(z, j + 1), P(z - 0.006, j + 1), P(z - 0.006, j)]; }), [0]);
  }),
  openBaseCabinet: model((f, b, d, h) => {
    const { p, t } = KITCHEN(h), y = h - t, s = 0.018, n = max(1, round((y - p) / 0.32)); f.box("b", 0, b, 0, d, y, h); f.box("plinth", 0.004, b - 0.004, 0.08, d, 0, p);
    for (const u of [0, b - s]) f.box("a", u, u + s, 0.03, d, p, y); f.box("a", s, b - s, d - 0.01, d, p, y); N(n, (k) => f.box("a", s, b - s, 0.034, d, p + (y - p) * k / n, p + (y - p) * k / n + s));
  }),
  cornerBaseCabinet: model((f, b, d, h) => {
    const { p, t, e } = KITCHEN(h), y = h - t, s = min(0.62, b * 0.7, d * 0.7), z = d - s; ell(f, "b", b, d, s, 0, y, h); ell(f, "a", b, d, s, e + 0.018, p, y); ell(f, "plinth", b, d, s, 0.09, 0, p);
    f.box("a", s - e, b - 0.002, z + e, z + e + 0.016, p + 0.002, y - 0.004); f.box("a", s - e - 0.016, s - e, 0.002, z + e, p + 0.002, y - 0.004);
    f.box("metal", b - 0.056, b - 0.044, z + 0.005, z + e, y - 0.22, y - 0.06); f.box("metal", s - e, s - 0.005, 0.044, 0.056, y - 0.22, y - 0.06);
  }),
  cornerWallCabinet: model((f, b, d, h) => {
    const s = min(0.37, b * 0.62, d * 0.62), l = Math.hypot(b - s, d - s), U = (b - s) / l, W = (d - s) / l, P = (k, o, y) => [s + U * k * l - W * o, W * k * l + U * o, y];
    f.loft("a", [0, h].map((y) => [P(0, 0.02, y), P(1, 0.02, y), [b, d, y], [0, d, y], [0, 0, y], [s - 0.02, 0, y]])); const slab = (c, k1, k2, o1, o2, y1, y2) => f.loft(c, [y1, y2].map((y) => [P(k1, o1, y), P(k2, o1, y), P(k2, o2, y), P(k1, o2, y)]));
    slab("b", 0.02, 0.98, 0, 0.018, 0.004, h - 0.004); slab("metal", 0.1, 0.13, -0.022, 0, 0.05, min(0.2, h * 0.4));
  }),
  glassWallCabinet: model((f, b, d, h) => {
    const t = 0.018, e = 0.025, n = max(1, round(b / 0.45)), m = max(1, round(h / 0.32)), s = b / n, r = 0.05;
    for (const u of [0, b - t]) f.box("a", u, u + t, e + t, d, 0, h); for (const y of [0, h - t]) f.box("a", 0, b, e + t, d, y, y + t); f.box("b", t, b - t, d - 0.01, d, t, h - t); N(m - 1, (k) => f.box("b", t, b - t, e + 0.04, d, h * (k + 1) / m - 0.008, h * (k + 1) / m + 0.008));
    N(n, (k) => { const p = k * s + 0.002, q = (k + 1) * s - 0.002; for (const u of [p, q - r]) f.box("a", u, u + r, e, e + t, 0.002, h - 0.002); for (const y of [0.002, h - r]) f.box("a", p + r, q - r, e, e + t, y, y + r - 0.002); f.sheet("glass", [[[p + r, e + 0.009, r], [q - r, e + 0.009, r], [q - r, e + 0.009, h - r], [p + r, e + 0.009, h - r]]]); bar(f, "metal", k % 2 || n === 1 ? p + 0.025 : q - 0.025, min(0.14, h * 0.3), 0.12, e, true); });
  }),
  /* Children */
  bunkbed: familyLoftBed(2), loftBed: familyLoftBed(1, true),
  juniorBed: model((f, b, d, h) => {
    const y = h * 0.36, m = 0.1, r = 0.05, p = 0.03, end = (u, k) => f.loft("a", [u, u + p].map((v) => [[v, 0, 0], [v, d, 0], [v, d, h * k - r], [v, d - r, h * k], [v, r, h * k], [v, 0, h * k - r]])); end(0, 1); end(b - p, 0.8);
    for (const w of [0.01, d - 0.03]) f.box("a", p, b - p, w, w + 0.02, y - 0.1, y + 0.03); f.box("a", p, b - p, 0.03, d - 0.03, y - 0.02, y); f.soft("linen", p, b - p, 0.03, d - 0.03, y, y + m, 0.03);
    f.soft("b", p + (b - 2 * p) * 0.38, b - p - 0.01, 0.03, d - 0.03, y + m - 0.05, y + m + 0.04, 0.035); f.soft("pillow", p + 0.04, p + min(0.42, b * 0.26), 0.12, d - 0.12, y + m - 0.01, y + m + 0.07, 0.035);
    for (const w of [0.01, d - 0.03]) { const q = w < 0.02 ? b * 0.5 : b - p; f.box("a", p, q, w, w + 0.02, h * 0.68, h * 0.76); f.box("a", q - 0.05, q, w, w + 0.02, y + 0.03, h * 0.68); }
  }),
  toyStorage: model((f, b, d, h) => {
    const p = 0.022, m = max(2, round(h / 0.31)), n = max(2, round((b - 2 * p) / 0.3)), s = (b - 2 * p) / n, v = (h - 0.05) / m, tones = ["b", "binA", "binB"];
    for (const u of [0, b - p]) f.box("a", u, u + p, 0, d, 0, h); f.box("a", p, b - p, d - 0.012, d, 0.05, h); f.box("a", p, b - p, 0, d, h - p, h); f.box("a", p, b - p, 0.03, d, 0.02, 0.04);
    N(m, (j) => { const y = 0.05 + j * v; for (const [w, q] of [[0.05, 0], [d * 0.72, 0.07]]) f.box("a", p, b - p, w, w + 0.02, y + q, y + q + 0.02); N(n, (k) => {
      const u = p + k * s, g = 0.012, c = tones[(j + k * 2) % 3], H = min(0.17, v * 0.6), w2 = d - 0.03, i = 0.018, low = y + 0.02, back = y + 0.09;
      f.loft(c, [[g + 0.02, 0], [g, 1]].map(([x, t]) => [[u + x, 0.02 + 0.02 * (1 - t), low + H * t], [u + s - x, 0.02 + 0.02 * (1 - t), low + H * t], [u + s - x, w2 - 0.02 * (1 - t), back + H * t], [u + x, w2 - 0.02 * (1 - t), back + H * t]]));
      const z = (w) => low + H + (back - low) * (w - 0.02) / (w2 - 0.02) + 0.001; f.sheet("shade", [[[u + g + i, 0.02 + i, z(0.02 + i)], [u + s - g - i, 0.02 + i, z(0.02 + i)], [u + s - g - i, w2 - i, z(w2 - i)], [u + g + i, w2 - i, z(w2 - i)]]], [0]); }); });
  }),
  /* Home office */
  sitStandDesk: model((f, b, d, h) => {
    const t = 0.025, y = h - t, i = min(0.22, b * 0.16); f.box("a", 0, b, 0, d, y, h); f.box("b", i, b - i, d / 2 - 0.03, d / 2 + 0.03, y - 0.045, y - 0.005);
    for (const u of [i, b - i]) { f.box("b", u - 0.035, u + 0.035, 0.05, d - 0.05, 0, 0.03); f.box("b", u - 0.04, u + 0.04, d / 2 - 0.03, d / 2 + 0.03, 0.03, y * 0.55); f.box("b", u - 0.032, u + 0.032, d / 2 - 0.022, d / 2 + 0.022, y * 0.55, y - 0.04); f.box("b", u - 0.025, u + 0.025, 0.08, d - 0.08, y - 0.03, y); }
    f.box("panel", b - i - 0.02, b - i + 0.08, 0.004, 0.05, y - 0.022, y);
  }),
  cornerDeskLeft: familyCornerDesk(false), cornerDeskRight: familyCornerDesk(true),
  drawerDesk: model((f, b, d, h) => {
    const t = 0.028, y = h - t, c = min(0.42, b * 0.36), e = 0.025, v = (y - 0.05) / 3; f.box("a", 0, b, 0, d, y, h); f.box("a", 0.01, 0.035, 0.03, d - 0.02, 0, y); f.box("a", 0.035, b - c, d - 0.06, d - 0.04, y * 0.45, y);
    f.box("a", b - c, b - 0.01, e + 0.016, d - 0.02, 0.05, y); f.box("a", b - c + 0.02, b - 0.03, 0.07, d - 0.04, 0, 0.05); N(3, (k) => { f.box("b", b - c + 0.003, b - 0.013, e, e + 0.018, 0.05 + k * v + 0.003, 0.05 + (k + 1) * v - 0.003); bar(f, "metal", b - c / 2 - 0.005, 0.05 + (k + 1) * v - 0.05, min(0.16, c * 0.45), e); });
  }),
  officechair: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, seat = min(0.48, h * 0.44), R = [(u - 0.023) / 0.951, w - 0.03], half = min(0.25, max(b * 0.2, b / 2 - 0.075)), dep = min(0.24, d * 0.4), top = h - 0.02;
    for (const k of N(5, (k) => 2 * PI * k / 5 - PI / 2)) { const p = [u + R[0] * cos(k), w + R[1] * sin(k)]; f.pipe("b", [[u, w, 0.115], [...p, 0.075]], [0.026, 0.016], 6); wheel(f, "b", p[0] - 0.022, p[0] + 0.022, p[1], 0.03, 0.03, 0.03, 10); }
    f.rings("b", [[u, w, 0.035, 0.035, 0.08], [u, w, 0.035, 0.035, 0.17], [u, w, 0.02, 0.02, 0.175], [u, w, 0.02, 0.02, seat - 0.08]], 10); f.box("b", u - 0.09, u + 0.09, w - 0.1, w + 0.12, seat - 0.09, seat - 0.06);
    f.soft("a", u - half, u + half, w - dep, max(w + dep * 0.92, d - 0.1), seat - 0.065, seat + 0.02, 0.035); const r = [[seat + 0.09, 0.82, 0], [seat + 0.2, 0.9, 0.012], [seat + (top - seat) * 0.6, 0.92, 0.03], [top, 0.76, 0.05]], W = max(w + dep * 0.78, d - 0.13);
    f.loft("a", r.map(([y, k, q]) => N(8, (j) => { const x = -1 + 2 * (j % 4) / 3, s = j < 4 ? 1 : -1; return [u + s * x * half * k, W + q - 0.03 * (1 - x * x) + (j < 4 ? 0.03 : 0.075), y]; }))); f.pipe("b", [[u, w + dep * 0.5, seat - 0.07], [u, W + 0.1, seat - 0.02], [u, W + 0.095, seat + 0.3]], 0.018, 6);
    for (const s of [-1, 1]) { f.pipe("b", [[u + s * half * 0.8, w, seat - 0.07], [u + s * (half + 0.04), w, seat - 0.05], [u + s * (half + 0.04), w + 0.02, seat + 0.17]], 0.014, 6); f.soft("b", u + s * (half + 0.04) - 0.035, u + s * (half + 0.04) + 0.035, w - 0.13, w + 0.12, seat + 0.165, seat + 0.195, 0.012); }
  }),
  drawerPedestal: model((f, b, d, h) => {
    const e = 0.025, r = 0.05, n = max(2, round((h - r) / 0.18)), v = (h - r - 0.02) / n; f.box("a", 0, b, e + 0.016, d, r, h - 0.02); f.box("a", 0, b, e - 0.005, d, h - 0.02, h);
    N(n, (k) => { f.box("b", 0.003, b - 0.003, e, e + 0.018, r + k * v + 0.002, r + (k + 1) * v - 0.003); bar(f, "metal", b / 2, r + (k + 1) * v - 0.045, min(0.16, b * 0.4), e); }); for (const u of [0.05, b - 0.05]) for (const w of [0.08, d - 0.06]) wheel(f, "metal", u - 0.014, u + 0.014, w, r / 2, r / 2, r / 2, 10);
  }),
  /* Laundry room */
  dryingRack: model((f, b, d, h) => {
    const y = h * 0.86, p = b * 0.29, q = b - p, r = 0.008, e = 0.02, Z = [e, d - e]; for (const w of Z) { f.pipe("b", [[0.01, w, h - r], [p, w, y], [q, w, y], [b - 0.01, w, h - r]], r, 5); f.pipe("b", [[p + 0.02, w, y], [q + b * 0.03, w, r]], r, 5); f.pipe("b", [[q - 0.02, w, y], [p - b * 0.03, w, r]], r, 5); }
    for (const [u, v] of [[0.01, h - r], [p, y], [q, y], [b - 0.01, h - r], [q + b * 0.03, r], [p - b * 0.03, r]]) f.pipe("b", [[u, e, v], [u, d - e, v]], r, 5);
    const n = max(3, round(d / 0.09)); N(n - 1, (k) => { const w = e + (d - 2 * e) * (k + 1) / n; f.pipe("a", [[0.01, w, h - r], [p, w, y], [q, w, y], [b - 0.01, w, h - r]], 0.0045, 4); });
  }),
  ironingBoard: model((f, b, d, h) => {
    const w = d / 2, T = min(1.05, b * 0.8), line = [[0, 0.06], [b * 0.05, 0.3], [b * 0.16, 0.6], [b * 0.34, 0.92], [b * 0.5, 1], [T, 1]], y = h - 0.035, o = [...line.map(([u, k]) => [u, w - k * w]), ...line.slice().reverse().map(([u, k]) => [u, w + k * w])];
    f.loft("a", [[0.012, y], [0, y + 0.012], [0, h - 0.008], [0.008, h]].map(([i, v]) => o.map(([u, z]) => [min(T - i, max(i, u)), z + (z < w ? i : -i), v]))); f.box("b", T, b, w - w * 0.7, w + w * 0.7, y, y + 0.012); for (const z of [-0.7, 0.62]) f.box("b", T - 0.05, b, w + z * w, w + z * w + 0.015, y - 0.012, y + 0.03);
    const foot = (u) => f.pipe("b", [[u, 0.02, 0.012], [u, d - 0.02, 0.012]], 0.012, 6); foot(b * 0.12); foot(b * 0.82); for (const z of [w - 0.06, w + 0.06]) f.pipe("b", [[b * 0.12, z, 0.012], [T * 0.86, z * 0.6 + w * 0.4, y]], 0.011, 6); f.pipe("b", [[b * 0.82, w, 0.012], [b * 0.24, w, y]], 0.013, 6);
  }),
  laundryBasket: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, n = max(5, round(h / 0.075)), y = h - 0.03, R = (k) => 0.84 + 0.13 * k; f.rings("a", N(2 * n, (j) => { const k = (j >> 1) + (j % 2 ? 0.86 : 0.06), q = R(k / n) - (j % 2 ? 0 : 0.03); return [u, w, u * q, w * q, y * k / n]; }), 22);
    f.rings("b", [[u, w, u * 0.97, w * 0.97, y - 0.012], [u, w, u, w, y], [u, w, u, w, h - 0.006], [u, w, u * 0.96, w * 0.96, h]], 22); f.sheet("shade", [N(22, (k) => [u + u * 0.88 * cos(2 * PI * k / 22), w + w * 0.88 * sin(2 * PI * k / 22), h + 0.001])], [0]);
    f.soft("cloth", u - u * 0.62, u + u * 0.3, w - w * 0.5, w + w * 0.55, h - 0.03, h + 0.012, 0.012); for (const s of [-1, 1]) f.box("b", u + s * u * 0.95 - 0.006, u + s * u * 0.95 + 0.006, w - 0.055, w + 0.055, h - 0.1, h - 0.07);
  }),
  wallDryingRack: model((f, b, d, h) => {
    const r = 0.008, n = max(3, round(d / 0.12)), s = (d - 0.03) / n, y = [r, h - r]; f.box("b", 0, b, d - 0.018, d, 0, h);
    for (const u of [0.03, b - 0.03]) for (const o of [0, 1]) f.pipe("b", N(n + 1, (k) => [u + (o ? 0.008 : -0.008), d - 0.02 - k * s, y[(k + o) % 2]]), 0.007, 4);
    N(n, (k) => { for (const o of [0, 1]) f.pipe("a", [[0.004, d - 0.02 - (k + 1) * s, y[(k + 1 + o) % 2]], [b - 0.004, d - 0.02 - (k + 1) * s, y[(k + 1 + o) % 2]]], r, 6); });
  }),
  /* ---- power, heating, water and shade ---- */
  solarRoofPanels: solarPanels(false), solarGroundPanels: solarPanels(true),
  /* Inverter on the wall: a rounded metal case with a groove, two small lamps and a dark cover over the cable glands. */
  solarInverter: model((f, b, d, h) => {
    const y = min(0.04, h * 0.09), u = b * 0.69, c = b * 0.07, g = (h - y) * 0.17, r = min(b, h) * 0.06, body = (w, i) => N(4, (k) => { const [cu, cy, a0] = [[b - r, h - r, 0], [r, h - r, 1], [r, y + r, 2], [b - r, y + r, 3]][k]; return N(4, (j) => { const a = (a0 + j / 3) * PI / 2; return [cu + (r - i) * cos(a), w, cy + (r - i) * sin(a)]; }); }).flat();
    f.loft("a", [body(d, 0), body(d * 0.18, 0), body(0.006, min(0.012, r * 0.5))]); f.box("b", u - 0.003, u + 0.003, 0.004, 0.01, y + g, h - 0.004); f.loft("b", [[0, 0.8], [0.02, 1]].map(([w, k]) => [[u - c * 1.05 * k, w, y - 0.002], [u + c * 1.05 * k, w, y - 0.002], [u + c * 0.6 * k, w, y + g], [u - c * 0.6 * k, w, y + g]]));
    f.box("b", u - c * 1.1, u + c * 1.1, d * 0.2, d * 0.7, y - 0.008, y + 0.002); for (const s of [-0.6, 0.6]) f.rings("b", [[u + s * c, d * 0.45, 0.02, 0.02, 0], [u + s * c, d * 0.45, 0.02, 0.02, y]], 10); for (const k of [0.23, 0.32]) f.box("led", u - 0.003, u + 0.003, 0.002, 0.005, y + (h - y) * k, y + (h - y) * k + 0.012);
  }),
  /* Home battery on the floor: a power unit on top of battery modules of 36 cm each. The height decides how many modules. */
  homeBattery: model((f, b, d, h) => {
    const n = max(1, round((h - 0.24) / 0.36)), s = h / (n + 2 / 3), y = min(0.03, h * 0.04), g = 0.003, r = min(0.02, d * 0.15), block = (y1, y2) => f.soft("a", 0, b, 0.004, d, y1 + g, y2 - g, r);
    f.box("b", 0.03, b - 0.03, d * 0.1, d * 0.95, 0, y + 0.01); f.box("b", 0.012, b - 0.012, 0.02, d - 0.01, y, h - 0.02); N(n, (k) => block(k ? k * s : y, (k + 1) * s)); block(n * s, h); f.box("led", b / 2 - 0.004, b / 2 + 0.004, 0, 0.008, n * s + (h - n * s) * 0.3, n * s + (h - n * s) * 0.7);
  }),
  /* Car charger on the wall with its cable wound around it and the plug in a holder below. */
  evCharger: model((f, b, d, h) => {
    const r = min(0.008, b * 0.03), U = min(b * 0.28, h * 0.2), u = b / 2, y = h - 2 * r - 0.004 - U, w = d * 0.38, sq = (z, k) => softSquare(u, z, y, U * k, U * k), v = y - U - h * 0.17;
    f.loft("a", [sq(d, 0.94), sq(d * 0.8, 1), sq(w + 0.02, 1), sq(w, 0.9)]); f.loft("b", [sq(w + 0.004, 0.74), sq(w - 0.004, 0.7)]); f.box("led", u - U * 0.16, u + U * 0.16, w - 0.006, w, y + U * 0.6, y + U * 0.66);
    N(3, (k) => { const o = [0, 0.05, 0.1][k] * h, ru = b / 2 - r - k * 0.004, ry = (h - o) / 2 - r, z = d - r - 0.004 - k * 2.2 * r; f.pipe("cable", N(22, (j) => { const a = 2 * PI * j / 22, g = (q) => Math.sign(q) * abs(q) ** 0.72; return [u + ru * g(sin(a)), z, o + r + ry + ry * g(cos(a))]; }), r, 5, true); });
    f.box("b", u - 0.04, u + 0.04, d * 0.62, d, v - 0.045, v + 0.045); f.pipe("b", [[u, d * 0.62, v], [u, d * 0.34, v - 0.004], [u, d * 0.16, v - 0.04], [u, 0.02, v - 0.1]], [0.034, 0.03, 0.022, 0.018], 10); f.pipe("cable", curve([[u, 0.022, v - 0.095], [u + b * 0.04, d * 0.2, v - 0.17], [u + b * 0.2, d * 0.5, v - 0.2], [u + b * 0.34, d - 0.02, v - 0.1]], 2), r, 5); f.pipe("cable", [[u - U * 0.5, d * 0.7, y - U * 0.8], [u - b * 0.3, d - 0.02, y - U * 1.6], [u - b * 0.42, d - 0.02, y - U * 2.1]], r, 5);
  }),
  /* Outdoor part of a heat pump: a fan behind a guard, or two above each other when it is tall, and the pipe valves on the right. */
  heatPumpOutdoorUnit: model((f, b, d, h) => {
    const y = min(0.04, h * 0.08), n = h / b > 1.2 ? 2 : 1, s = (h - y) / n, r = min(b * 0.34, s * 0.44), u = min(b * 0.41, r + b * 0.05), e = 0.014, x = b - 0.028; for (const q of [0.14, 0.78]) f.box("b", b * q, b * q + 0.05, 0, d, 0, y);
    f.soft("a", 0, x, e, d - 0.02, y, h, 0.012); f.box("b", 0.03, x - 0.03, d - 0.021, d - 0.012, y + 0.05, h - 0.05); f.box("b", b * 0.8, b * 0.8 + 0.004, e - 0.002, e + 0.004, y + 0.01, h - 0.01);
    N(n, (k) => { const v = y + (k + 0.5) * s; disc(f, "dark", u, e - 0.002, e + 0.004, v, r, 22); N(3, (j) => { const a = 2 * PI * j / 3 + 0.4; f.sheet("b", [[[u, e - 0.004, v], [u + r * 0.86 * cos(a), e - 0.004, v + r * 0.86 * sin(a)], [u + r * 0.9 * cos(a + 0.5), e - 0.004, v + r * 0.9 * sin(a + 0.5)], [u + r * 0.5 * cos(a + 0.8), e - 0.004, v + r * 0.5 * sin(a + 0.8)]]], [0]); }); for (const q of [0.3, 0.52, 0.74, 0.97]) hoop(f, "guard", u, 0.002, v, r * q - 0.004, r * q + 0.004); N(6, (j) => { const a = PI * j / 6 + 0.2, p = [r * cos(a), r * sin(a)]; f.sheet("guard", [[[u - p[0] - p[1] / r * 0.003, 0.001, v - p[1] + p[0] / r * 0.003], [u - p[0] + p[1] / r * 0.003, 0.001, v - p[1] - p[0] / r * 0.003], [u + p[0] + p[1] / r * 0.003, 0.001, v + p[1] - p[0] / r * 0.003], [u + p[0] - p[1] / r * 0.003, 0.001, v + p[1] + p[0] / r * 0.003]]], [0]); }); disc(f, "b", u, 0, e, v, r * 0.14, 12); });
    f.box("a", x, b - 0.006, d * 0.35, d * 0.85, y + 0.06, y + 0.06 + min(0.2, h * 0.3)); for (const q of [0.5, 0.7]) f.rings("copper", [[b - 0.016, d * q, 0.012, 0.012, y + 0.005], [b - 0.016, d * q, 0.012, 0.012, y + 0.065]], 8);
  }),
  /* Indoor part of an air heat pump, high on the wall: a rounded front with an air flap at the bottom. */
  airHeatPumpIndoorUnit: model((f, b, d, h) => {
    const e = min(0.012, b * 0.02), P = (o) => [[d, 0], [d * 0.45, 0], [d * 0.12, h * 0.2], [0.004, h * 0.4], [0, h * 0.62], [d * 0.03, h * 0.84], [d * 0.14, h * 0.96], [d * 0.28, h], [d, h]].map(([w, y]) => [w + (w < d * 0.5 ? o : 0), y]), skin = (c, u1, u2, o) => f.loft(c, [u1, u2].map((u) => P(o).map(([w, y]) => [u, w, y])));
    skin("a", e, b - e, 0); skin("b", 0, e, 0.003); skin("b", b - e, b, 0.003); const flap = (c, u1, u2, k1, k2, o) => f.loft(c, [u1, u2].map((u) => [[d * 0.45 - d * 0.33 * k1, h * 0.2 * k1], [d * 0.45 - d * 0.33 * k2, h * 0.2 * k2], [d * 0.45 - d * 0.33 * k2 - o, h * 0.2 * k2 - o * 0.6], [d * 0.45 - d * 0.33 * k1 - o, h * 0.2 * k1 - o * 0.6]].map(([w, y]) => [u, w, max(0, y)])));
    flap("dark", b * 0.05, b * 0.95, 0.06, 0.98, 0.002); flap("b", b * 0.055, b * 0.945, 0.2, 0.86, 0.006); const n = max(8, round(b / 0.05)); for (const k of N(n, (k) => (k + 0.5) / n)) f.box("dark", b * (0.04 + 0.92 * k) - 0.017, b * (0.04 + 0.92 * k) + 0.017, d * 0.4, d * 0.9, h - 0.001, h + 0.002); f.box("led", b * 0.86, b * 0.9, -0.001, 0.004, h * 0.48, h * 0.5);
  }),
  /* Ground source heat pump, a cabinet as tall as a fridge with the water heater inside: two front panels and a display between them. */
  groundSourceHeatPump: model((f, b, d, h) => {
    const y = min(0.03, h * 0.02), e = 0.02, m = h * 0.55, s = min(0.2, h * 0.11); for (const u of [0.05, b - 0.05]) for (const w of [0.07, d - 0.05]) f.rings("dark", [[u, w, 0.02, 0.02, 0], [u, w, 0.02, 0.02, y + 0.002]], 8);
    f.box("b", 0, b, e, d, y, h); f.box("a", 0.004, b - 0.004, 0, e + 0.002, y + 0.01, m - 0.004); f.box("a", 0.004, b - 0.004, 0, e + 0.002, m + s + 0.004, h - 0.006); f.box("dark", 0.004, b - 0.004, 0.004, e + 0.002, m, m + s); f.box("screen", b * 0.3, b * 0.58, 0.001, 0.006, m + s * 0.2, m + s * 0.8); disc(f, "a", b * 0.72, -0.012, 0.006, m + s / 2, min(0.03, s * 0.25), 16);
    for (const [u, w] of [[0.2, 0.86], [0.36, 0.86], [0.64, 0.86], [0.8, 0.86]]) f.rings("copper", [[b * u, d * w, 0.014, 0.014, h - 0.01], [b * u, d * w, 0.014, 0.014, h + 0.012]], 8);
  }),
  waterHeater: roundTank(false), wallWaterHeater: roundTank(true),
  /* Meter cabinet on the outside wall: a steel box with a plain door, hinges on the left and a lock. */
  electricityMeterCabinet: model((f, b, d, h) => {
    const e = 0.02, i = min(0.035, b * 0.07); f.box("a", i * 0.4, b - i * 0.4, e, d, 0, h - 0.012); f.box("a", 0, b, 0, d, h - 0.012, h); f.box("b", i - 0.004, b - i + 0.004, e - 0.003, e, i - 0.004, h - i + 0.004 - 0.012); f.box("a", i, b - i, 0.006, e - 0.002, i, h - i - 0.012);
    for (const q of [0.17, 0.83]) f.box("b", i - 0.012, i + 0.004, 0.002, e, h * q - 0.03, h * q + 0.03); disc(f, "b", b - i - 0.04, 0, 0.008, h * 0.5, 0.014, 12); f.box("dark", b - i - 0.043, b - i - 0.037, -0.001, 0.002, h * 0.5 - 0.007, h * 0.5 + 0.007); f.box("b", b * 0.42, b * 0.58, d * 0.35, d * 0.65, -0.001, 0.003);
  }),
  /* Gas meter: two pressed halves with a seam, a counter on the front and two pipe connections on top. */
  gasMeter: model((f, b, d, h) => {
    const p = min(0.02, h * 0.08), t = h - p, m = t * 0.43, w = d * 0.13, i = b * 0.03, r = min(0.035, d * 0.2), half = (y1, y2, up) => { const o = (k, y) => [[i + k + r, w + k], [b - i - k - r, w + k], [b - i - k, w + k + r], [b - i - k, d - k - r], [b - i - k - r, d - k], [i + k + r, d - k], [i + k, d - k - r], [i + k, w + k + r]].map(([u, z]) => [u, z, y]); f.loft("a", up ? [o(0, y1), o(0, y2 - 0.02), o(0.012, y2)] : [o(0.012, y1), o(0, y1 + 0.02), o(0, y2)]); };
    half(0, m, false); half(m, t, true); f.soft("a", 0, b, w - 0.008, d, m - 0.006, m + 0.006, 0.004); f.box("a", b * 0.36, b * 0.68, 0.004, w + 0.004, m + (t - m) * 0.3, m + (t - m) * 0.86); f.box("b", b * 0.38, b * 0.66, 0, 0.006, m + (t - m) * 0.36, m + (t - m) * 0.62); N(6, (k) => f.box(k > 4 ? "red" : "digit", b * 0.395 + k * b * 0.042, b * 0.395 + k * b * 0.042 + b * 0.032, -0.001, 0.002, m + (t - m) * 0.42, m + (t - m) * 0.56));
    for (const q of [0.12, 0.88]) f.rings("metal", [[b * q, (w + d) / 2, 0.018, 0.018, t - 0.004], [b * q, (w + d) / 2, 0.018, 0.018, t + p * 0.4], [b * q, (w + d) / 2, 0.022, 0.022, t + p * 0.4], [b * q, (w + d) / 2, 0.022, 0.022, h]], 12);
  }),
  /* Water meter on its pipe, with a motor valve before it that can shut off the water. */
  waterMeterShutoff: model((f, b, d, h) => {
    const w = d / 2, y = min(0.035, h * 0.24), r = min(0.013, y * 0.5), v = b * 0.25, m = b * 0.7, R = min(d * 0.48, b * 0.12), lie = (c, u1, u2, q, n = 12) => wheel(f, c, u1, u2, w, y, q, q, n), up = (c, u, q, y1, y2, n = 18) => f.rings(c, [[u, w, q, q, y1], [u, w, q, q, y2]], n), top = min(h, y + 0.085);
    lie("metal", 0, b, r); for (const u of [b * 0.09, b * 0.42, b * 0.5, b * 0.88]) lie("metal", u, u + b * 0.045, r * 1.7, 6); lie("metal", v - b * 0.07, v + b * 0.07, r * 1.5); up("metal", v, r * 0.9, y, y + 0.045, 10); f.soft("b", v - min(0.052, b * 0.125), v + min(0.052, b * 0.125), 0, d, y + 0.035, h, 0.012); f.box("led", v - 0.006, v + 0.006, -0.001, 0.002, y + (h - y) * 0.72, y + (h - y) * 0.76);
    f.rings("metal", [[m, w, R * 0.6, R * 0.6, 0], [m, w, R * 0.92, R * 0.92, y * 0.5], [m, w, R * 0.92, R * 0.92, y + 0.02], [m, w, R, R, y + 0.022], [m, w, R, R, y + 0.04]], 18); f.rings("a", [[m, w, R * 0.94, R * 0.94, y + 0.04], [m, w, R * 0.94, R * 0.94, top - 0.006], [m, w, R * 0.86, R * 0.86, top]], 18); up("face", m, R * 0.76, top, top + 0.001); f.box("dark", m - R * 0.5, m + R * 0.5, w - R * 0.1, w + R * 0.22, top + 0.001, top + 0.002);
  }),
  /* Folding arm awning. The size is the whole awning when it is out: the height decides how much it slopes. */
  awningOpen: model((f, b, d, h) => {
    const H = min(0.155, h * 0.6), D = min(0.24, d * 0.3), y = h - H, w0 = d - D, rail = [min(0.054, d * 0.1), min(0.089, h * 0.4)], s = b / max(2, round(b / 2.6)), fall = (w) => rail[1] + (y + H * 0.35 - rail[1]) * (w - rail[0] / 2) / (w0 - rail[0] / 2);
    f.soft("b", 0, b, w0, d, y, h, 0.035); f.soft("b", 0.02, b - 0.02, 0, rail[0], 0, rail[1], 0.014); f.loft("a", [0.05, b - 0.05].map((u) => [[rail[0] * 0.5, 0.008], [w0 + 0.02, 0.008], [w0 + 0.02, 0], [rail[0] * 0.5, 0]].map(([w, o]) => [u, w, fall(w) + o])));
    for (const k of [0, 1]) { const g = (u) => (k ? b - u : u), arm = min(1.6, d * 0.55), out = min(b * 0.3, sqrt(max(0.01, arm ** 2 - ((w0 - rail[0]) / 2) ** 2)) + 0.1), mid = (w0 + rail[0]) / 2, low = (w) => max(0.03, fall(w) - 0.06); f.pipe("b", [[g(b * 0.08), w0 + 0.03, low(w0)], [g(b * 0.08 + out), mid, low(mid)]], 0.024, 6); f.pipe("b", [[g(b * 0.08 + out), mid, low(mid)], [g(b * 0.1), rail[0] * 0.8, min(rail[1] * 0.7, low(rail[0]))]], 0.019, 6); f.rings("b", [[g(b * 0.08 + out), mid, 0.034, 0.034, max(0, low(mid) - 0.032)], [g(b * 0.08 + out), mid, 0.034, 0.034, low(mid) + 0.032]], 10); }
    N(round(b / s) - 1, (k) => f.sheet("seam", [[[(k + 1) * s - 0.004, rail[0], fall(rail[0]) + 0.01], [(k + 1) * s + 0.004, rail[0], fall(rail[0]) + 0.01], [(k + 1) * s + 0.004, w0, fall(w0) + 0.01], [(k + 1) * s - 0.004, w0, fall(w0) + 0.01]]], [0]));
  }),
  /* The same awning rolled in: the case with the front rail closing it. */
  awningClosed: model((f, b, d, h) => {
    const r = min(0.054, d * 0.22), t = min(0.089, h * 0.6); f.soft("b", 0, b, r * 0.7, d, 0, h, 0.035); f.soft("b", 0.02, b - 0.02, 0, r, h * 0.12, h * 0.12 + t, 0.014); f.box("a", 0.05, b - 0.05, r * 0.45, r + 0.004, h * 0.12 + t - 0.002, h * 0.12 + t + min(0.012, h * 0.08));
    for (const u of [0.02, b - 0.17]) f.box("b", u, u + 0.15, d - 0.012, d, 0, h);
  }),
  /* Outside venetian blind, lowered: a case above the window, rails at the sides and wide slats. The height decides the number of slats and the size of the case. */
  externalBlind: model((f, b, d, h) => {
    const H = min(h < 2.12 ? 0.22 : h < 2.86 ? 0.26 : 0.3, h * 0.25), y = h - H, w = d * 0.62, q = min(0.045, d * 0.32), foot = 0.03, n = max(3, round((y - foot) / 0.08)), s = (y - foot) / n; f.box("b", 0, b, 0, d, y, h);
    for (const u of [0, b - 0.025]) f.box("b", u, u + 0.025, w - 0.02, w + 0.02, 0, y); f.box("b", 0.03, b - 0.03, w - q * 0.9, w + q * 0.9, 0.004, foot); N(n, (k) => { const v = foot + (k + 0.5) * s, a = s * 0.2; f.loft("a", [0.028, b - 0.028].map((u) => [[u, w - q, v - a - 0.008], [u, w - q, v - a + 0.004], [u, w, v + 0.008], [u, w + q, v + a], [u, w, v + 0.002]])); });
  }),
  /* Round air purifier: air in all round through the lower part, and out through the top. */
  airPurifier: model((f, b, d, h) => {
    const u = b / 2, w = d / 2, R = (r, y) => [u, w, u * r, w * r, y], g1 = h * 0.08, g2 = h * 0.62, n = 40; f.rings("b", [R(0.86, 0), R(0.93, 0.012), R(0.93, h * 0.9)], 28); f.rings("a", [R(0.94, 0.01), R(1, 0.022), R(1, g1), R(0.94, g1 + 0.002)], 28); f.rings("a", [R(0.94, g2 - 0.002), R(1, g2), R(1, h * 0.93), R(0.95, h * 0.96), R(0.78, h * 0.965)], 28);
    f.sheet("a", N(n, (k) => { const a = 2 * PI * k / n, e = 0.05, p = (z, y) => [u + u * 0.985 * cos(z), w - w * 0.985 * sin(z), y]; return [p(a - e, g1), p(a + e, g1), p(a + e, g2), p(a - e, g2)]; }), [0]); f.rings("b", [R(0.76, h * 0.95), R(0.76, h * 0.975)], 24); f.rings("a", [R(0.6, h * 0.95), R(0.6, h * 0.99), R(0.5, h)], 22); f.box("led", u - 0.02, u + 0.02, -0.001, 0.004, h * 0.8, h * 0.808);
  }),
  /* Dehumidifier on castors: a grille on the upper front, the water tank below, a panel and a handle on top. */
  dehumidifier: model((f, b, d, h) => {
    const y = min(0.035, h * 0.07), t = h - min(0.02, h * 0.04), m = y + (t - y) * 0.42, e = 0.012, n = max(4, round((t - m) * 0.62 / 0.022)); for (const u of [b * 0.15, b * 0.85]) for (const w of [d * 0.22, d * 0.8]) wheel(f, "b", u - 0.01, u + 0.01, w, y * 0.55, y * 0.55, y * 0.55, 10);
    f.soft("a", 0, b, e, d, y, t, 0.03); f.soft("a", b * 0.05, b * 0.95, 0, e + 0.03, y + 0.012, m - 0.006, 0.01); f.box("water", b * 0.42, b * 0.58, -0.001, 0.006, y + (m - y) * 0.25, y + (m - y) * 0.8); f.box("b", b * 0.1, b * 0.9, e - 0.003, e + 0.004, m + 0.02, m + 0.02 + (t - m) * 0.68); N(n, (k) => { const v = m + 0.03 + ((t - m) * 0.68 - 0.02) * (k + 0.5) / n; f.box("a", b * 0.1, b * 0.9, e - 0.008, e, v - 0.004, v + 0.004); });
    f.box("b", b * 0.2, b * 0.8, d * 0.14, d * 0.34, t - 0.002, t + 0.003); f.pipe("b", [[b * 0.24, d * 0.62, t - 0.004], [b * 0.27, d * 0.62, h - 0.008], [b * 0.73, d * 0.62, h - 0.008], [b * 0.76, d * 0.62, t - 0.004]], 0.008, 6);
  }),
});
