/* A kerb along a line on the plot: one piece with its corners cut askew, that follows the ground and goes ten centimetres down into it. */
import { along } from "./ground-height.js";
const DOWN = 0.1, SHARP = 0.35;

/** line: the points of the drawing in the house, in metres. d.mark says where the ground is. Gives a part in cm. */
export function kerb(d, line, { w, h }) {
  const pts = line.filter((q, i) => !i || Math.hypot(q[0] - line[i - 1][0], q[1] - line[i - 1][1]) > 0.005), ring = pts.length > 3 && Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 0.005;
  if (pts.length < 2) return null;
  const at = along(d, pts), n = at.length, dir = (i) => { const a = at[i], b = at[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const level = d.mark.level, p = [], idx = [], mm = (v) => Math.round(v * 1000) / 10;
  at.forEach(([x, z, up], i) => {
    const e = i < n - 1 ? dir(i) : ring ? dir(0) : dir(i - 1), b = i ? dir(i - 1) : ring ? dir(n - 2) : e, m = [-(b[1] + e[1]), b[0] + e[0]], l = Math.hypot(...m) || 1;
    const s = w / 2 / Math.max(SHARP, (m[0] * -e[1] + m[1] * e[0]) / l), side = [m[0] / l * s, m[1] / l * s];   // a corner that turns nearly all the way round does not get a spike
    for (const y of [h, -DOWN]) for (const o of [1, -1]) p.push(mm(x + side[0] * o), mm(level + up + y), mm(z + side[1] * o));
  });
  const quad = (a, b, c, e) => idx.push(a, b, c, a, c, e);   // corners of a point: 0 left on top, 1 right on top, 2 left below, 3 right below
  for (let i = 0; i + 1 < n; i++) { const a = i * 4, b = a + 4; quad(a, b, b + 1, a + 1); quad(a + 2, b + 2, b, a); quad(a + 1, b + 1, b + 3, a + 3); }
  if (!ring) { const z = (n - 1) * 4; quad(0, 1, 3, 2); quad(z, z + 2, z + 3, z + 1); }
  return { p, i: idx };
}
