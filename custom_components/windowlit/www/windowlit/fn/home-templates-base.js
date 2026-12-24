/* The drawing tools that the parts of the catalogue share: home-templates-<part>.js. They are described in CATALOGUE.md. */
const { PI, sin, cos, abs, min, max, round } = Math;

/* A solid between outlines with the same number of points. The same function as in garden-templates.js, so that a sofa does not fetch the garden. */
export function solid(rings, c) {
  const p = [], i = [], m = rings[0].length;
  for (const r of rings) for (const q of r) p.push(...q);
  for (let k = 0; k < rings.length - 1; k++) for (let j = 0; j < m; j++) { const a = k * m + j, b = k * m + (j + 1) % m, d = (k + 1) * m + j, e = (k + 1) * m + (j + 1) % m; i.push(a, b, e, a, e, d); }
  const cap = (k, flip) => { for (let j = 1; j < m - 1; j++) i.push(...(flip ? [k * m, k * m + j + 1, k * m + j] : [k * m, k * m + j, k * m + j + 1])); };
  cap(0, false); cap(rings.length - 1, true);
  let v = 0; for (let t = 0; t < i.length; t += 3) { const [a, b, d] = [i[t], i[t + 1], i[t + 2]].map((k) => p.slice(k * 3, k * 3 + 3)); v += (a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0])); }
  if (v < 0) for (let t = 0; t < i.length; t += 3) [i[t + 1], i[t + 2]] = [i[t + 2], i[t + 1]];
  return { f: "mesh", c, p, i };
}

export const N = (n, f) => Array.from({ length: n }, (_, k) => f(k));
/* A smooth line (Catmull-Rom) through the points, n steps between two points. */
export const curve = (p, n = 2) => p.slice(1).flatMap((_, i) => N(n, (k) => {
  const t = k / n, [a, b, c, d] = [p[max(0, i - 1)], p[i], p[i + 1], p[min(p.length - 1, i + 2)]];
  return b.map((v, j) => 0.5 * (2 * v + (c[j] - a[j]) * t + (2 * a[j] - 5 * v + 4 * c[j] - d[j]) * t * t + (3 * v - a[j] - 3 * c[j] + d[j]) * t ** 3));
})).concat([p[p.length - 1]]);
/* A model seen from the front: u from the left edge, w inwards from the front (negative = sticks out), y up. */
export function frame(b, d) {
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
  /* A box with round edges: what is upholstered or moulded. */
  const plump = (c, u1, u2, w1, w2, y1, y2, r = 0.03) => {
    const q = min(r, (u2 - u1) / 2.1, (w2 - w1) / 2.1, (y2 - y1) / 2.1), S = [0, PI / 4, PI / 2]; if (!(q > 1e-4)) return;
    const ring = (i, y) => [[u2, w1, -1, 1, 3], [u2, w2, -1, -1, 0], [u1, w2, 1, -1, 1], [u1, w1, 1, 1, 2]].flatMap(([u, w, s, t, k]) => S.map((v) => P(u + s * q + (q - i) * cos(k * PI / 2 + v), w + t * q + (q - i) * sin(k * PI / 2 + v), y)));
    out.push(solid([...S.map((v) => ring(q * (1 - sin(v)), y1 + q * (1 - cos(v)))), ...S.map((v) => ring(q * (1 - cos(v)), y2 - q * (1 - sin(v))))], c));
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
  /* What moves or lights up is a part of its own. where = the side its hinge is on, seen from the front: left, right or down. "back" is a lid that opens upwards from its back edge,
     "slide" goes to the left along the front, "up" is a blind that is pulled up, "led" is a lamp.
     Only the first n of what draw makes, if n is given. The shape is the same with and without: the card takes the parts apart when a sensor is connected. */
  const part = (where, draw, n = Infinity) => { const from = out.length, done = draw(); out.slice(from).forEach((p, k) => { if (k < n) p.move = where; }); return done; };
  return { out, part, box, sheet, rings, tube, pipe, bands, soft, plump, loft, doors, pull, bow, knob, shell, basin, tap, spot };
}
export const model = (fn) => (b, d, h, roof) => { const f = frame(b, d); fn(f, b, d, h, roof); return f.out; };
export const cabinet = (grip) => model((f, b, d, h) => {
  f.box("b", 0.005, b - 0.005, 0.018, d, 0, h); f.shell("a", 0, h);
  const n = max(1, round(b / 0.45)), y = h > 1.2 ? h * 0.5 : h * 0.25;
  f.doors("a", n, 0, b, 0, h).forEach((u, k) => grip && f.pull("metal", u + (b / n / 2 - 0.04) * (k % 2 || n === 1 ? -1 : 1), y, min(0.16, h * 0.3)));
});
/* Boxes and points written in the centimetres of one reference size, stretched to the size that is asked for. */
export const ref = (f, b, d, h, W, D, H) => {
  const U = b / W, V = d / D, Y = h / H, P = (u, w, y) => [u * U, w * V, y * Y];
  return { P, B: (c, u1, u2, w1, w2, y1, y2) => f.box(c, u1 * U, u2 * U, w1 * V, w2 * V, y1 * Y, y2 * Y),
    ring: (c, u, w, l, n = 12) => f.rings(c, l.map(([r, y]) => [u * U, w * V, r * U, r * V, y * Y]), n),
    loft: (c, outlines) => f.loft(c, outlines.map((o) => o.map((v) => P(...v)))), soft: (c, u1, u2, w1, w2, y1, y2, r) => f.soft(c, u1 * U, u2 * U, w1 * V, w2 * V, y1 * Y, y2 * Y, r),
    sheet: (c, quads, sides) => f.sheet(c, quads.map((q) => q.map((v) => P(...v))), sides), pipe: (c, pts, r, n, closed) => f.pipe(c, pts.map((v) => P(...v)), r, n, closed) };
};
/* A round disc standing on edge: the axis runs along w (front to back) or along u. */
export const disc = (f, c, u, w1, w2, y, r, n = 14) => f.loft(c, [w1, w2].map((w) => N(n, (k) => [u + r * cos(2 * PI * k / n), w, y + r * sin(2 * PI * k / n)])));
export const wheel = (f, c, u1, u2, w, y, rw, ry, n = 14) => f.loft(c, [u1, u2].map((u) => N(n, (k) => [u, w + rw * cos(2 * PI * k / n), y + ry * sin(2 * PI * k / n)])));
/* A bar handle on two feet: flat along u, or upright. Everything stays inside the depth: the front of the doors is at w = reach. */
export const bar = (f, c, u, y, l, reach = 0.025, upright = false) => {
  const t = 0.012; if (upright) { f.box(c, u - t / 2, u + t / 2, 0, t, y - l / 2, y + l / 2); for (const s of [-1, 1]) f.box(c, u - t / 2, u + t / 2, t, reach, y + s * (l / 2 - 0.02) - t / 2, y + s * (l / 2 - 0.02) + t / 2); }
  else { f.box(c, u - l / 2, u + l / 2, 0, t, y - t / 2, y + t / 2); for (const s of [-1, 1]) f.box(c, u + s * (l / 2 - 0.02) - t / 2, u + s * (l / 2 - 0.02) + t / 2, t, reach, y - t / 2, y + t / 2); }
};
/* A board or cabinet with an L shape: the back arm along the wall, the other one on the left. s = depth of the arms, o = how far the front is set back. */
export const ell = (f, c, b, d, s, o, y1, y2) => f.loft(c, [y1, y2].map((y) => [[s - o, d - s + o, y], [b, d - s + o, y], [b, d, y], [0, d, y], [0, 0, y], [s - o, 0, y]]));
