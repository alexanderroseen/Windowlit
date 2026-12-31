/* A path on the plot: a ground surface that is drawn as a line along its middle, with a width. The surface itself is kept as an outline like every other one, so the house, the snow and a file read it as before.
   In the drawing: mark = { …, p: the outline, way: { p: the middle, w: the width } }. Only counts, in metres, and what it is given is never changed. */
import { crosses } from "./deck-measure.js";

export const PATH = { least: 0.3, most: 10, usual: 1.2, points: 30 };
const r3 = (v) => Math.round(v * 1000) / 1000 + 0, far = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), SHARP = 0.55;   // a corner turned more than about 115° is cut off, so that it does not end in a long point

/** The outline round the line p, w metres wide, or null when it would lie across itself: the line turns too sharply for its width. */
export function pathOutline(p, w) {
  if (!Array.isArray(p) || p.length < 2 || p.length > PATH.points || !(w >= PATH.least && w <= PATH.most)) return null;
  const h = w / 2, u = []; for (let i = 1; i < p.length; i++) { const L = far(p[i - 1], p[i]); if (!(L > 0.05)) return null; u.push([(p[i][0] - p[i - 1][0]) / L, (p[i][1] - p[i - 1][1]) / L]); }
  const side = (k) => p.map((q, i) => {
    const at = (v, d = h) => [r3(q[0] - v[1] * d * k), r3(q[1] + v[0] * d * k)], a = u[i - 1] || u[0], b = u[i] || u[i - 1]; if (!u[i - 1] || !u[i]) return [at(b)];
    const turn = (a[0] * b[1] - a[1] * b[0]) * k, dot = a[0] * b[0] + a[1] * b[1], half = Math.sqrt(Math.max(0, (1 + dot) / 2)); if (half < 0.05) return [at(a), at(b)];
    if (turn < 0 && half < SHARP) return [at(a), at(b)]; const m = [(a[0] + b[0]) / (2 * half), (a[1] + b[1]) / (2 * half)]; return [at(m, h / half)];
  });
  const both = [side(1), side(-1)], out = [...both[0].flat(), ...both[1].flat().reverse()]; if (out.length > 64 || crosses(out)) return null;
  // Each edge goes the same way as the line: beside a piece that is shorter than the bend needs it would turn round.
  return both.every((l) => u.every((v, i) => { const a = l[i].at(-1), b = l[i + 1][0]; return (b[0] - a[0]) * v[0] + (b[1] - a[1]) * v[1] > 0.001; })) ? out : null;
}
/** The line of a ground surface that is a path: { p, w }, or null. The outline decides: has something else changed it, then it is a surface like any other. */
export function pathOf(m) {
  const v = m && m.way; if (!v || !Array.isArray(v.p) || !v.p.every((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1]))) return null; const out = pathOutline(v.p, v.w);
  return out && Array.isArray(m.p) && out.length === m.p.length && out.every((q, i) => far(q, m.p[i]) < 0.02) ? v : null;
}
export const lengthOf = (p) => p.slice(1).reduce((n, q, i) => n + far(p[i], q), 0);
