/* Where the surface of a roof is, and what is on it. How things are laid on it when somebody furnishes is in roof-place.js. */
const { PI, abs, atan2, hypot } = Math, DEG = PI / 180;
/* The parts of a roof that carry something: not the gables, the ceilings under it, the chimneys or the windows. */
const COVER = /^(tak|roof|dormer|altantak_tak|veranda_tak)/, NOT_COVER = /^tak_(gavel_|inne_|fasad)|^tak_platt_.*_kant$/, NOT_MADE_OF = /^(wall|roofGlass)$/;
const FLAT = 0.005;   // a roof that falls less than half a centimetre per metre is flat

const everyRoof = new WeakMap(), houseRoof = new WeakMap();
/* Every triangle of the roofs that is not upright, in metres: its corners, its normal upwards, and the name of the part. house = only what the house has itself. */
export function triangles(d, house) {
  const kept = house ? houseRoof : everyRoof; if (kept.has(d)) return kept.get(d);
  const out = [], roof = new Set((d.groups && d.groups.roof) || []);
  for (const o of d.object || []) {
    if (house || !o.carries) { if (!roof.has(o.n) || !COVER.test(o.n) || NOT_COVER.test(o.n)) continue; }
    for (const { m, p, i } of o.d || []) {
      if (NOT_MADE_OF.test(m)) continue;
      for (let k = 0; k + 2 < i.length; k += 3) {
        const [a, b, c] = [0, 1, 2].map((j) => [0, 1, 2].map((q) => p[i[k + j] * 3 + q] / 100)), u = b.map((v, q) => v - a[q]), w = c.map((v, q) => v - a[q]);
        const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = hypot(...n); if (l < 1e-6 || abs(n[1]) / l < 0.2) continue;
        out.push({ a, b, c, n: n.map((v) => v / l * (n[1] < 0 ? -1 : 1)), area: abs(n[1]) / 2, name: o.n });
      }
    }
  }
  kept.set(d, out); return out;
}
const across = ([x1, , z1], [x2, , z2], x, z) => (x2 - x1) * (z - z1) - (z2 - z1) * (x - x1);
export const covers = ({ a, b, c }, x, z) => { const s = [across(a, b, x, z), across(b, c, x, z), across(c, a, x, z)]; return s.every((v) => v > -1e-6) || s.every((v) => v < 1e-6); };
export const level = ({ a, n }, x, z) => a[1] - (n[0] * (x - a[0]) + n[2] * (z - a[2])) / n[1];

/** The top of the roof straight above or below a point: { y, fall, turn, name }, or null. fall = how much it falls per metre, turn = the way down, as aimDir, name = the part of the model. */
export function roofAt(d, x, z, house) {
  let best = null, y = -Infinity;
  for (const t of triangles(d, house)) if (covers(t, x, z)) { const h = level(t, x, z); if (h > y + 1e-6) { y = h; best = t; } }
  if (!best) return null;
  const fall = hypot(best.n[0], best.n[2]) / best.n[1];
  return fall < FLAT ? { y, fall: 0, turn: null, name: best.name } : { y, fall, turn: atan2(best.n[0], best.n[2]) / DEG, name: best.name };
}
/** The names in the model that are on a roof of the house: they are put away with it. What stands on the ground or lies on a carport stays. */
export function onRoofs(d) {
  const out = [];
  for (const o of d.object || []) {
    if (!o.roof) continue;
    const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
    for (const { p } of o.d) for (let i = 0; i < p.length; i++) { const k = i % 3, v = p[i] / 100; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; }
    const r = roofAt(d, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, true); if (r && b[1] >= r.y && a[1] >= r.y - hypot(b[0] - a[0], b[2] - a[2]) / 2 * r.fall - 0.3) out.push(o.n);
  }
  return out;
}
