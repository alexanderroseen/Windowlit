// A mid-size SUV drawn after photographs: cross sections along the car, real wheel openings, glass, lamps, mirrors and wheels.
// Drawn in metres for 4.63 x 2.13 (over the mirrors) x 1.71 and stretched to the size that is asked for. At most 1500 triangles (CATALOGUE.md). v runs from the nose backwards, u to the side, y up.
const L = 4.63, W = 2.13, H = 1.71, R = 0.365, ARCH = 0.405, AXLES = [0.92, 3.694];
export const CAR_PAL = { chrome: "#c9cdd3", pane: "#28313d", tail: "#a81e28", lamp: "#f4f7ff", rim: "#b4b9c0" };

// A smooth curve through the points that never swings past them (monotone cubic).
function curve(pts) {
  const n = pts.length, s = pts.slice(1).map((p, k) => (p[1] - pts[k][1]) / (p[0] - pts[k][0]));
  const m = pts.map((_, k) => (k === 0 ? s[0] : k === n - 1 ? s[n - 2] : s[k - 1] * s[k] <= 0 ? 0 : 2 * s[k - 1] * s[k] / (s[k - 1] + s[k])));
  return (v) => {
    if (v <= pts[0][0]) return pts[0][1]; if (v >= pts[n - 1][0]) return pts[n - 1][1];
    let k = 0; while (v > pts[k + 1][0]) k++;
    const h = pts[k + 1][0] - pts[k][0], t = (v - pts[k][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[k][1] + (t3 - 2 * t2 + t) * h * m[k] + (3 * t2 - 2 * t3) * pts[k + 1][1] + (t3 - t2) * h * m[k + 1];
  };
}
const top = curve([[0, 0.76], [0.06, 0.86], [0.3, 0.97], [0.7, 1.06], [1.14, 1.12], [1.28, 1.165], [1.7, 1.46], [1.98, 1.62], [2.2, 1.68], [2.6, 1.71], [3.4, 1.685], [4.05, 1.61], [4.22, 1.56], [4.4, 1.27], [4.5, 1.13], [4.57, 1.06], [L, 0.93]]);
const belt = curve([[0, 0.72], [0.06, 0.81], [0.3, 0.9], [0.7, 0.99], [1.28, 1.09], [2.2, 1.12], [3.2, 1.16], [3.7, 1.205], [3.99, 1.25], [4.2, 1.23], [4.4, 1.13], [4.5, 1.07], [4.57, 1.0], [L, 0.88]]);
const under = curve([[0, 0.34], [0.25, 0.25], [0.6, 0.24], [4.1, 0.26], [4.4, 0.32], [L, 0.44]]);
const wide = curve([[0, 0.6], [0.05, 0.72], [0.16, 0.82], [0.4, 0.905], [0.8, 0.94], [2.3, 0.95], [3.9, 0.95], [4.3, 0.915], [4.5, 0.85], [L, 0.72]]);
const roofHalf = curve([[1.1, 0.74], [1.98, 0.62], [2.6, 0.64], [3.6, 0.63], [4.22, 0.58], [4.46, 0.68]]);
const glassy = curve([[1.14, 0], [1.28, 0.35], [1.46, 1], [4.2, 1], [4.4, 0.6], [4.52, 0]]);   // 0 = bonnet or tailgate, 1 = cabin

function half(v) {   // the right half of the cross section, from the sill to the middle of the roof
  const w = wide(v), t = glassy(v), zt = top(v), zl = Math.min(belt(v), zt - 0.02), zb = under(v);
  const a = AXLES.reduce((q, ax) => (Math.abs(v - ax) < ARCH ? Math.max(q, R + Math.sqrt(ARCH * ARCH - (v - ax) ** 2)) : q), 0), low = Math.max(zb, a), mid = Math.max(Math.min(0.72, zl - 0.13), low + 0.05);
  const wb = w * 0.965, r = roofHalf(v), mix = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  return [[w * 0.985, low], [w, mid], [w * 0.99, Math.max(mid + 0.012, zl - 0.07)], [wb, zl],
    mix([w * 0.88, zl + (zt - zl) * 0.55], [Math.min(wb - 0.02, r + 0.11), Math.max(zl + 0.012, zt - 0.165)]), mix([w * 0.76, zl + (zt - zl) * 0.8], [r * 0.93, zt - 0.014]), [0, zt]];
}
function sideAt(v, y) {
  const p = half(v);
  for (let k = 0; k < p.length - 1; k++) if (y >= p[k][1] && y <= p[k + 1][1]) return p[k][0] + (p[k + 1][0] - p[k][0]) * (y - p[k][1]) / ((p[k + 1][1] - p[k][1]) || 1);
  return y < p[0][1] ? p[0][0] : 0;
}

// bar: the slanted bar across the grille that some makes have; left out in the catalogue
export function carParts(b, d, h, { along = "z", bar = false } = {}) {
  const across = along === "z" ? b : d, length = along === "z" ? d : b, sx = across / W, sy = h / H, sz = length / L, M = {};
  const P = along === "z" ? (u, v, y) => [u * sx, y * sy, length / 2 - v * sz] : (u, v, y) => [v * sz - length / 2, y * sy, u * sx];
  const add = (c, pts, faces) => { const m = (M[c] ||= { f: "mesh", p: [], i: [], c }), o = m.p.length / 3; for (const q of pts) m.p.push(...P(...q)); for (const f of faces) for (let k = 1; k < f.length - 1; k++) m.i.push(o + f[0], o + f[k], o + f[k + 1]); };
  const both = (fn) => { for (const s of [1, -1]) fn(s, (f) => (s > 0 ? f : [...f].reverse())); };

  // body
  const V = [0, 0.04, 0.12, 0.28]; for (const ax of AXLES) for (const k of [-1, -0.94, -0.7, -0.35, 0, 0.35, 0.7, 0.94, 1]) V.push(ax + k * ARCH + (Math.abs(k) === 1 ? k * 0.004 : 0));
  V.push(1.28, 1.46, 1.66, 1.98, 2.3, 2.8, 4.22, 4.42, 4.5, 4.57, L); V.sort((x, y) => x - y);
  const S = V.filter((v, k) => !k || v - V[k - 1] > 0.008), rows = S.map(half);
  for (let i = 0; i < S.length - 1; i++) {
    const v = (S[i] + S[i + 1]) / 2, A = rows[i], B = rows[i + 1], glass = (v > 1.28 && v < 1.98) || (v > 4.22 && v < 4.42);
    for (let k = 0; k < 5; k++) {
      const c = k === 3 && v > 1.46 && v < 3.97 ? "pane" : "a";
      both((s, turn) => add(c, [[s * A[k][0], S[i], A[k][1]], [s * A[k + 1][0], S[i], A[k + 1][1]], [s * B[k + 1][0], S[i + 1], B[k + 1][1]], [s * B[k][0], S[i + 1], B[k][1]]], [turn([3, 2, 1, 0])]));
    }
    add(glass ? "pane" : "a", [A, B].flatMap((r, j) => [[r[5][0], S[i + j], r[5][1]], [-r[5][0], S[i + j], r[5][1]]]), [[2, 3, 1, 0]]);
    add("b", [[A[0][0], S[i], A[0][1]], [-A[0][0], S[i], A[0][1]], [-B[0][0], S[i + 1], B[0][1]], [B[0][0], S[i + 1], B[0][1]]], [[0, 1, 2, 3]]);
  }
  for (const [r, v, back] of [[rows[0], 0, 0], [rows[rows.length - 1], L, 1]]) { const ring = [...r.map((q) => [q[0], v, q[1]]), ...[...r].reverse().slice(1).map((q) => [-q[0], v, q[1]])], f = ring.map((_, k) => k); add("a", ring, [back ? f.reverse() : f]); }

  // thin surfaces just outside the body: a band that follows the side, and a patch on the front or the back
  const band = (c, rowsOf, out = 0.006) => both((s, turn) => add(c, rowsOf.flatMap(([v, y1, y2]) => [[s * (sideAt(v, y1) + out), v, y1], [s * (sideAt(v, y2) + out), v, y2]]), rowsOf.slice(1).map((_, k) => turn([2 * k + 2, 2 * k + 3, 2 * k + 1, 2 * k]))));
  const noseV = (u, y) => { let v = 0; while (v < 0.5 && sideAt(v, y) < Math.abs(u)) v += 0.01; return v; }, tailV = (u, y) => { let v = L; while (v > 4.1 && (sideAt(v, y) < Math.abs(u) || top(v) < y)) v -= 0.01; return v; };
  const patch = (c, poly, { back = false, out = 0.012, mirror = true } = {}) => { for (const s of mirror ? [1, -1] : [1]) { const q = poly.map(([u, y]) => [s * u, back ? tailV(u, y) + out : noseV(u, y) - out, y]), f = q.map((_, k) => k); add(c, q, [(s > 0) !== back ? f : f.reverse()]); } };
  const strip = (c, u1, u2, y1, y2, o) => { const n = 1; for (let k = 0; k < n; k++) { const a = u1 + (u2 - u1) * k / n, e = u1 + (u2 - u1) * (k + 1) / n; patch(c, [[a, y1], [e, y1], [e, y2], [a, y2]], o); } };
  strip("chrome", -0.44, 0.44, 0.535, 0.735, { mirror: false, out: 0.006 }); strip("b", -0.42, 0.42, 0.55, 0.72, { mirror: false, out: 0.014 });   // grille
  for (const y of [0.585, 0.62, 0.655, 0.69]) strip("chrome", -0.4, 0.4, y, y + 0.007, { mirror: false, out: 0.02 });
  if (bar) patch("chrome", [[-0.36, 0.56], [-0.32, 0.56], [0.36, 0.71], [0.32, 0.71]], { mirror: false, out: 0.024 });
  patch("chrome", Array.from({ length: 10 }, (_, k) => [0.062 * Math.cos(k * Math.PI / 5), 0.635 + 0.062 * Math.sin(k * Math.PI / 5)]), { mirror: false, out: 0.028 });
  strip("b", -0.56, 0.56, 0.365, 0.44, { mirror: false }); patch("b", [[0.56, 0.365], [0.72, 0.42], [0.72, 0.445], [0.56, 0.44]]); strip("chrome", -0.46, 0.46, 0.335, 0.365, { mirror: false, out: 0.016 });   // lower intake and skid plate
  patch("b", [[0.47, 0.6], [0.6, 0.6], [0.6, 0.735], [0.47, 0.725]], { out: 0.008 }); patch("lamp", [[0.52, 0.63], [0.6, 0.625], [0.6, 0.7], [0.52, 0.695]], { out: 0.014 });   // headlamps sweep round the corner
  band("b", [[0, 0.6, 0.69], [0.02, 0.6, 0.73], [0.05, 0.605, 0.77], [0.12, 0.625, 0.82], [0.25, 0.685, 0.865], [0.37, 0.755, 0.885], [0.46, 0.84, 0.9]], 0.008); band("lamp", [[0, 0.625, 0.68], [0.02, 0.63, 0.71], [0.05, 0.635, 0.745], [0.12, 0.665, 0.785], [0.22, 0.725, 0.825]], 0.018);
  band("chrome", [[0.08, 0.4, 0.55], [0.13, 0.4, 0.565]], 0.012); band("lamp", [[0.09, 0.415, 0.535], [0.12, 0.415, 0.55]], 0.02);   // daytime running lights
  const tail = [[0.9, 4.46, 0.74], [0.975, 4.17, 0.76], [1.05, 4.23, 0.75], [1.14, 4.3, 0.73], [1.26, 4.27, 0.69], [1.38, 4.22, 0.64], [1.51, 4.17, 0.6]];   // tall tail lamps from the roof down to a foot round the corner: height, front edge, how far in over the back
  both((s, turn) => add("tail", tail.flatMap(([y, v1, u]) => { const v2 = Math.max(v1 + 0.03, tailV(u, y)); return [v1, (v1 + v2) / 2, v2].map((v) => [s * (sideAt(v, y) + 0.036), v + 0.034, y]); }), tail.slice(1).flatMap((_, k) => [0, 1].map((j) => turn([3 * k + 1 + j, 3 * k + 4 + j, 3 * k + 3 + j, 3 * k + j])))));
  strip("chrome", -0.5, 0.5, 0.45, 0.475, { back: true, mirror: false }); strip("b", -0.6, 0.6, 0.655, 0.675, { back: true, mirror: false }); strip("b", -0.275, 0.275, 0.72, 0.845, { back: true, mirror: false }); strip("lamp", -0.26, 0.26, 0.735, 0.83, { back: true, mirror: false, out: 0.02 }); strip("chrome", -0.42, 0.42, 0.855, 0.88, { back: true, mirror: false, out: 0.02 }); patch("tail", [[0.46, 0.5], [0.66, 0.5], [0.66, 0.54], [0.46, 0.53]], { back: true });   // bumper, number plate, handle bar and reflectors

  // sides: window trim, door gaps, handles, the bright strip on the doors
  const line = S.filter((v) => v >= 1.46 && v <= 3.99); band("chrome", line.map((v) => [v, belt(v) - 0.016, belt(v) + 0.002]), 0.007);
  for (const v of [1.36, 2.48, 3.36]) for (const [y1, y2] of [[0.3, 0.72], [0.72, belt(v) - 0.075], [belt(v) - 0.075, belt(v) - 0.02]]) if (v < 3 || y1 > 0.7) band("b", [[v, y1, y2], [v + 0.012, y1, y2]], 0.006);
  for (const v of [2.45, 3.42]) band("b", [[v, belt(v) + 0.01, top(v) - 0.17], [v + 0.07, belt(v + 0.07) + 0.01, top(v + 0.07) - 0.17]], 0.005);   // pillars between the windows
  for (const v of [2.24, 3.24]) band("chrome", [[v, 0.965, 0.995], [v + 0.19, 0.97, 1.0]], 0.03);
  band("chrome", [[1.42, 0.4, 0.43], [2.3, 0.4, 0.43], [3.2, 0.4, 0.43]], 0.012);
  // mirrors and roof rails
  both((s, turn) => {
    const m = [[0.9, 1.52, 1.08], [1.05, 1.48, 1.1], [1.06, 1.62, 1.1], [0.9, 1.62, 1.08], [0.92, 1.52, 1.2], [1.05, 1.49, 1.24], [1.06, 1.62, 1.24], [0.92, 1.62, 1.2]].map(([u, v, y]) => [s * u, v, y]);
    add("a", m, [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [3, 0, 4, 7].reverse()].map((f) => turn([...f].reverse()))); add("pane", m.slice(0).map(([u, v, y]) => [u, v + 0.004, y]), [turn([7, 6, 2, 3])]);
    const rv = [2.05, 2.5, 3.1, 3.7, 4.05], q = rv.flatMap((v) => [[0.6, -0.03], [0.6, 0.025], [0.635, 0.025], [0.635, -0.05]].map(([u, y]) => [s * (u - (v > 3.6 ? (v - 3.6) * 0.05 : 0)), v, top(v) + y]));
    add("chrome", q, rv.slice(1).flatMap((_, i) => [0, 1].map((j) => turn([4 * i + j, 4 * i + 4 + j, 4 * i + 5 + j, 4 * i + 1 + j]))));
  });

  // wheels: tyre, rim and the dark openings between five spokes
  const N = 18, ring = (r, u, ax) => Array.from({ length: N }, (_, k) => [u, ax + r * Math.cos(2 * Math.PI * k / N), R + r * Math.sin(2 * Math.PI * k / N)]), hoop = Array.from({ length: N }, (_, k) => [k, (k + 1) % N, N + (k + 1) % N, N + k]), disc = [Array.from({ length: N }, (_, k) => k)];
  for (const ax of AXLES) both((s, turn) => {
    add("b", [...ring(R, s * 0.7, ax), ...ring(R, s * 0.93, ax)], hoop.map(turn)); add("b", ring(R, s * 0.93, ax), disc.map(turn)); add("rim", ring(0.262, s * 0.936, ax), disc.map(turn));
    for (let k = 0; k < 5; k++) { const a = 2 * Math.PI * k / 5 + 0.22, q = [[0.09, -0.3], [0.235, -0.44], [0.235, 0], [0.235, 0.44], [0.09, 0.3]].map(([r, t]) => [s * 0.941, ax + r * Math.cos(a + t), R + r * Math.sin(a + t)]); add("b", q, [turn([0, 1, 2, 3, 4])]); }
  });
  return Object.values(M);
}
