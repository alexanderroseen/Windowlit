/* The roofs that have two slopes on a side, or a small hip over the gable: which they are, what they usually measure, and where each of their surfaces is.
   A roof like that is the lowest of its planes at every point, so the surfaces meet without a gap whatever the slopes are. Heights are in metres over the top of the walls.
   The house in 3D (planbuild-roof.js) and the plan in the drawing tool (drawer-roof.js) read the same surfaces. */
const { tan, min, max, abs, hypot, round, PI } = Math, DEG = PI / 180;

/** What each shape usually has. slope: above the break, or the long sides of a half-hipped roof. lower: below the break. */
export const BROKEN = { gambrel: { slope: 30, lower: 65 }, mansard: { slope: 25, lower: 70 }, halfHip: { slope: 45 } };
export const SLOPING = ["gableRoof", "hipRoof", "monoPitch", ...Object.keys(BROKEN)];
export const isBroken = (form) => Object.hasOwn(BROKEN, form), isSloping = (form) => SLOPING.includes(form);
/** The slope a roof has until somebody has chosen one. */
export const usualSlope = (form) => (isBroken(form) ? BROKEN[form].slope : 27);
/** The limits of the slope below the break, of the slope of a half hip, and of how high up the break is. A roof that is steeper than 75° would be a wall for what is laid on it. */
/** How high the walls go under a sloping roof, in metres over the floor, as on a low upper floor. Left out they go up to the ceiling. */
export const WALL = [0.2, 5], wallUnder = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Math.min(WALL[1], Math.max(WALL[0], Number(v))) * 100) / 100);
export const LOWER = [50, 75], HIP = [15, 75], BREAK = [0.3, 6];
const STOREY = 2.2, SHARE = 0.55, GABLE = 0.6;   // the usual break: as high as a room, but at most this share of the way in to where the slopes would meet; the usual gable under a half hip: this share of the height of the ridge
const DROP = 0.15;   // how far a steep side may hang down below the top of the walls, as the eaves of a gable roof do: with their width it would hang before the windows
const SNOW = 60;   // degrees: snow does not stay on what is steeper

const kept = (v, [lo, hi], f) => { const n = v == null || v === "" || typeof v === "boolean" ? NaN : Number(v); return Number.isFinite(n) ? round(min(hi, max(lo, n)) * f) / f : null; };
/** The fields that only these roofs have, kept within limits. What has not been chosen is left out, and is as usual. */
export function brokenFields(t) {
  const lower = kept(t.lower, LOWER, 1), hip = kept(t.hip, HIP, 1), breakAt = kept(t.breakAt, BREAK, 100);
  return { ...(lower == null ? {} : { lower }), ...(hip == null ? {} : { hip }), ...(breakAt == null ? {} : { breakAt }) };
}
/** Which way the ridge goes: true along x. box: [x0, z0, x1, z1], the outside of the walls. */
export const alongX = (t, [x0, z0, x1, z1]) => t.ridge === "x" || (t.ridge !== "z" && x1 - x0 >= z1 - z0);

/** All the measures of such a roof over a box: { slope, lower, hip, breakAt, ridge }. ridge: the height of the ridge. */
export function measures(t, box) {
  const [x0, z0, x1, z1] = box, w = x1 - x0, d = z1 - z0, half = (t.form === "mansard" ? min(w, d) : alongX(t, box) ? d : w) / 2, slope = t.slope ?? usualSlope(t.form), k = tan(slope * DEG);
  if (t.form === "halfHip") { const ridge = half * k; return { slope, hip: t.hip ?? slope, breakAt: t.breakAt ?? max(BREAK[0], round(ridge * GABLE * 10) / 10), ridge }; }
  const lower = t.lower ?? BROKEN[t.form].lower, l = tan(lower * DEG), breakAt = t.breakAt ?? max(BREAK[0], round(min(STOREY, half * SHARE * l) * 10) / 10);
  return { slope, lower, breakAt, ridge: min(half * l, breakAt + (half - breakAt / l) * k) };
}

/** What is left of a ring of [x, z] where f is not above 0. */
function cut(ring, f) {
  const out = []; ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length], p = f(a), q = f(b); if (p <= 1e-9) out.push(a); if ((p < -1e-9 && q > 1e-9) || (p > 1e-9 && q < -1e-9)) out.push(a.map((v, j) => v + (b[j] - v) * p / (p - q))); });
  return out.filter((a, i) => { const b = out[(i + 1) % out.length]; return hypot(a[0] - b[0], a[1] - b[1]) > 1e-3; });
}
const area = (r) => abs(r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

/** The roof over a box: { m, planes, faces, out, height, face, gable }.
 *  planes: functions of x and z. faces: [{ ring, h, down, tilt, snow }], ring as [x, z] with the eaves, down: the way down, tilt: its slope as metres per metre. out: how far the eaves go on each side, as the box.
 *  gable: the ends that have one: { at, axis, inward }, axis 0 = at x, 1 = at z. */
export function brokenRoof(t, box) {
  const m = measures(t, box), lx = alongX(t, box), over = t.eaves ?? 0.3, k = tan(m.slope * DEG), P = [], side = (i, n, start = 0, run = 0) => {   // i: which side of the box. n: how steep. It is `start` high `run` metres in from the wall
    const c = i % 2, s = i < 2 ? 1 : -1, h = (x, z) => start + ((c ? z : x) - box[i]) * s * n - run * n; P.push({ h, down: c ? [0, -s] : [-s, 0], tilt: n, snow: n <= tan(SNOW * DEG) + 1e-9 });
  };
  const long = lx ? [1, 3] : [0, 2], ends = lx ? [0, 2] : [1, 3], out = [over, over, over, over];
  if (t.form === "halfHip") { for (const i of long) side(i, k); if (m.breakAt < m.ridge - 0.01) for (const i of ends) side(i, tan(m.hip * DEG), m.breakAt); }
  else {
    const l = tan(m.lower * DEG);
    for (const i of t.form === "mansard" ? [0, 1, 2, 3] : long) { out[i] = min(over, DROP / l); side(i, l); if (m.lower > m.slope) side(i, k, m.breakAt, m.breakAt / l); }
  }
  const whole = [[box[0] - out[0], box[1] - out[1]], [box[2] + out[2], box[1] - out[1]], [box[2] + out[2], box[3] + out[3]], [box[0] - out[0], box[3] + out[3]]];
  const faces = P.map((p) => ({ ...p, ring: P.reduce((r, q) => (q === p || !r.length ? r : cut(r, (a) => p.h(...a) - q.h(...a))), whole) })).filter((f) => f.ring.length > 2 && area(f.ring) > 0.01);
  const height = (x, z) => min(...P.map((p) => p.h(x, z))), face = (x, z) => P.reduce((a, b) => (b.h(x, z) < a.h(x, z) ? b : a));
  const gable = t.form === "mansard" ? [] : ends.map((i) => ({ at: box[i], axis: i % 2, inward: i < 2 ? 1 : -1 }));
  return { m, lx, planes: P.map((p) => p.h), faces, out, height, face, gable };
}
