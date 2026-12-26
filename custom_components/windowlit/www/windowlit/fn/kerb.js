/* A kerb along a line on the plot: one piece with its corners cut askew, that follows the ground and goes ten centimetres down into it. */
import { along } from "./ground-height.js";
const DOWN = 0.1, SHARP = 0.35;

/* The joints: a groove across the top and the sides, in the same part as the stones, so that they cost no draw call. */
const HALF = 0.01, DEEP = 0.025, TURN = 0.4;   // half the width of a groove and how deep it is, in metres; a corner sharper than TURN (radians) has a joint in it
/** The points of the line with three more at each joint, the middle one marked: [x, z, up, true]. The stones between two corners are equally long, as near the wanted length as they can be. */
function joints(at, stone, ring) {
  const n = at.length, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]));
  const way = (i) => Math.atan2(at[i + 1][1] - at[i][1], at[i + 1][0] - at[i][0]), corner = [0]; for (let i = 1; i < n - 1; i++) if (Math.abs(Math.atan2(Math.sin(way(i) - way(i - 1)), Math.cos(way(i) - way(i - 1)))) > TURN) corner.push(i); corner.push(n - 1);
  const cuts = []; corner.forEach((c, k) => { if (k || ring) cuts.push(s[c]); if (k + 1 === corner.length) return; const L = s[corner[k + 1]] - s[c], m = Math.max(1, Math.round(L / stone)); for (let j = 1; j < m; j++) cuts.push(s[c] + L * j / m); });
  if (!ring) cuts.splice(cuts.indexOf(s[n - 1]), 1);
  const point = (t) => { let i = 0; while (i < n - 2 && s[i + 1] < t) i++; const f = (t - s[i]) / (s[i + 1] - s[i]); return [0, 1, 2].map((e) => at[i][e] + (at[i + 1][e] - at[i][e]) * f); };
  const out = at.map((q, i) => [s[i], q]).filter(([t]) => !cuts.some((c) => Math.abs(c - t) < HALF + 0.002));
  for (const c of cuts) { for (const t of [c - HALF, c + HALF]) if (t > 0 && t < s[n - 1]) out.push([t, point(t)]); out.push([c, [...point(c), true]]); }
  return out.sort((a, b) => a[0] - b[0]).map((q) => q[1]);
}

/** line: the points of the drawing in the house, in metres. d.mark says where the ground is. Gives a part in cm. */
export function kerb(d, line, { w, h, stone }) {
  const pts = line.filter((q, i) => !i || Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1]) > 0.005), ring = pts.length > 3 && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 0.005;
  if (pts.length < 2) return null;
  const at = stone ? joints(along(d, pts), stone, ring) : along(d, pts), n = at.length, dir = (i) => { const a = at[i], b = at[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const level = d.mark.level, p = [], idx = [], mm = (v) => Math.round(v * 1000) / 10;
  const deep = Math.min(DEEP, h * 0.6), thin = Math.min(DEEP, w * 0.3);
  at.forEach(([x, z, up, cut], i) => {
    const e = i < n - 1 ? dir(i) : ring ? dir(0) : dir(i - 1), b = i ? dir(i - 1) : ring ? dir(n - 2) : e, m = [-(b[1] + e[1]), b[0] + e[0]], l = Math.hypot(...m) || 1;
    const s = (w - (cut ? thin : 0)) / 2 / Math.max(SHARP, (m[0] * -e[1] + m[1] * e[0]) / l), side = [m[0] / l * s, m[1] / l * s];   // a corner that turns nearly all the way round does not get a spike
    for (const y of [cut ? h - deep : h, -DOWN]) for (const o of [1, -1]) p.push(mm(x + side[0] * o), mm(level + up + y), mm(z + side[1] * o));
  });
  const quad = (a, b, c, e) => idx.push(a, b, c, a, c, e);   // corners of a point: 0 left on top, 1 right on top, 2 left below, 3 right below
  for (let i = 0; i + 1 < n; i++) { const a = i * 4, b = a + 4; quad(a, b, b + 1, a + 1); quad(a + 2, b + 2, b, a); quad(a + 1, b + 1, b + 3, a + 3); }
  if (!ring) { const z = (n - 1) * 4; quad(0, 1, 3, 2); quad(z, z + 2, z + 3, z + 1); }
  return { p, i: idx };
}
