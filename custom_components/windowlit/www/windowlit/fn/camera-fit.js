// How a camera is turned, worked out from spots that somebody pointed out twice: in its picture and on the ground of the drawing. Nothing here draws.
const RAD = Math.PI / 180, FLAT = 120;
export const MOST = 8, APART = 0.5;   // spots, and metres between two of them
/** The fewest spots: four when the direction and the height are asked for too. */
export const least = (fields) => (fields.length > 2 ? 4 : 3);
const STEP = { dir: 0.01, tilt: 0.01, fov: 0.01, height: 0.001 };
// How well a finger hits: degrees in the picture, metres on the ground. And how far from the values before the spots the true ones may well be: a height is often measured, a direction is not known at all.
const PICTURE = 0.6 * RAD, GROUND = 0.12, BEFORE = { dir: 180, tilt: 25, fov: 30, height: 0.5 };
// Sure enough: the spread of each value in degrees. So many times more than a finger misses, and a spot does not belong with the others.
const SURE = { dir: 3, tilt: 4, fov: 4 }, STRAY = 3;

/** The ray through a point of the picture, u to the right and v upwards from -1 to 1: [forward, right, up] as the house sees it, with the camera tilted down.
 *  Up to 120 degrees as an ordinary lens. Wider pictures are put together from two lenses or straightened, and their width is then even in degrees. */
export function ray({ fov, tilt }, aspect, u, v) {
  const half = fov * RAD / 2, s = Math.sin(tilt * RAD), k = Math.cos(tilt * RAD);
  const [f, r, y] = fov <= FLAT ? [1, u * Math.tan(half), v * Math.tan(half) / aspect] : [Math.cos(u * half), Math.sin(u * half), v * half / aspect];
  return [f * k + y * s, r, y * k - f * s];
}

/** Where on the ground a point of the picture lies: (u, v) => [x, height, z], or null for the sky. dir: degrees in the plan. */
export function landing(c, dir, aspect, ground) {
  const [x0, z0] = c.modeKey, ca = Math.cos(dir * RAD), sa = Math.sin(dir * RAD), base = c.height - ground(x0, z0);
  return (u, v) => {
    const [f, r, y] = ray(c, aspect, u, v); if (!(y < -1e-6) || !(base > 0.05)) return null; let h = base, x, z, g;
    for (let i = 0; i < 3; i++) { const t = h / -y; x = x0 + (f * ca - r * sa) * t; z = z0 + (f * sa + r * ca) * t; g = ground(x, z); h = Math.max(0.05, c.height - g); }   // a slope moves the spot a little
    return [x, g, z];
  };
}

/** The values that turn the rays through the picture towards the spots on the ground, and how sure they are: { values, spread: { field: degrees or metres }, miss: [metres for each spot], stray: [times more than a finger misses] }.
 *  c: { modeKey, height, dir, tilt, fov } as it was before, spots: [{ u, v, x, z }], how: { fields, aspect, ground, limits: { field: [lo, hi] } }. */
export function fit(c, spots, { fields, aspect, ground, limits }) {
  const [x0, z0] = c.modeKey, at = spots.map((s) => { const g = ground(s.x, s.z), dx = s.x - x0, dz = s.z - z0; return [dx, g, dz, 1 / Math.hypot(PICTURE, GROUND / (Math.hypot(dx, g - c.height, dz) || 1))]; });
  const turned = (d) => ((d + 180) % 360 + 360) % 360 - 180, parts = (q) => {   // both as arrows one metre long: how far apart their points are, in so many misses of a finger
    const ca = Math.cos(q.dir * RAD), sa = Math.sin(q.dir * RAD);
    return spots.map((s, i) => { const [f, r, y] = ray(q, aspect, s.u, s.v), n = Math.hypot(f, r, y), [dx, g, dz, w] = at[i], dy = g - q.height, m = Math.hypot(dx, dy, dz) || 1; return [((f * ca - r * sa) / n - dx / m) * w, (y / n - dy / m) * w, ((f * sa + r * ca) / n - dz / m) * w]; });
  };
  const off = (q) => [...parts(q).flat(), ...fields.map((f) => (f === "dir" ? turned(q.dir - c.dir) : q[f] - c[f]) / BEFORE[f])];
  const cost = (e) => e.reduce((s, v) => s + v * v, 0), held = (f, v) => (f === "dir" ? v : Math.min(limits[f][1], Math.max(limits[f][0], v)));
  const slopes = (q, e) => fields.map((f) => off({ ...q, [f]: q[f] + STEP[f] }).map((v, i) => (v - e[i]) / STEP[f])), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  const facing = (q) => { let s = 0, k = 0; spots.forEach((p, i) => { const [f, r] = ray(q, aspect, p.u, p.v), d = Math.atan2(at[i][2], at[i][0]) - Math.atan2(r, f); s += Math.sin(d); k += Math.cos(d); }); return Math.atan2(s, k) / RAD; };
  let best = null;
  for (const tilt of fields.includes("tilt") ? [c.tilt, 15, 45, 75] : [c.tilt]) for (const fov of fields.includes("fov") ? [c.fov, 45, 75, 105, 140, 170] : [c.fov]) {
    let q = { ...c, tilt, fov }; if (fields.includes("dir")) q.dir = facing(q);
    let e = off(q), now = cost(e), soft = 1e-3;
    for (let n = 0; n < 60 && soft < 1e8; n++) {
      const J = slopes(q, e), d = solve(J.map((a, i) => [...J.map((b, j) => dot(a, b) * (i === j ? 1 + soft : 1)), -dot(a, e)])), p = { ...q }; fields.forEach((f, i) => { p[f] = held(f, q[f] + d[i]); });
      const e2 = off(p), c2 = cost(e2); if (!(c2 < now)) { soft *= 10; continue; }
      const gain = now - c2; q = p; e = e2; now = c2; soft = Math.max(1e-9, soft / 10); if (gain < 1e-9) break;
    }
    if (!best || now < best.now - 1e-6) best = { now, q, e };
  }
  const { q, e } = best, J = slopes(q, e), N = J.map((a) => J.map((b) => dot(a, b))), lands = landing(q, q.dir, aspect, ground);
  return { values: Object.fromEntries(fields.map((f) => [f, q[f]])), spread: Object.fromEntries(fields.map((f, i) => [f, Math.sqrt(Math.max(0, solve(N.map((r, j) => [...r, i === j ? 1 : 0]))[i]))])),
    miss: spots.map((s) => { const p = lands(s.u, s.v); return p ? Math.hypot(p[0] - s.x, p[2] - s.z) : Infinity; }), stray: parts(q).map((v) => Math.hypot(...v)) };
}

/** { values, off } when the spots agree and tell enough, off: how far beside the worst of them lands, in metres. Otherwise { why }: "wrong" (one, nr, does not belong with the others) or "unsure" (they lie too close together or are too few). */
export function judged(c, spots, how) {
  const r = fit(c, spots, how), worst = Math.max(...r.stray);
  if (worst > STRAY || r.miss.some((m) => m === Infinity)) {
    // The one without which the others agree best. With three there is nothing to compare with.
    const rest = spots.length > 3 ? spots.map((_, i) => Math.max(...fit(c, spots.filter((_, j) => j !== i), how).stray)) : [], best = Math.min(...rest); return { why: "wrong", nr: best <= STRAY && rest.filter((v) => v <= STRAY).length === 1 ? rest.indexOf(best) + 1 : 0 };
  }
  return how.fields.some((f) => r.spread[f] > SURE[f]) ? { why: "unsure" } : { values: r.values, off: Math.max(...r.miss), spread: r.spread };
}

/** Rows of [..., answer], with the largest number first in turn. */
function solve(A) {
  const n = A.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    [A[i], A[p]] = [A[p], A[i]]; if (!A[i][i]) return A.map(() => 0);
    for (let j = 0; j < n; j++) if (j !== i) { const m = A[j][i] / A[i][i]; for (let k = i; k <= n; k++) A[j][k] -= m * A[i][k]; }
  }
  return A.map((r, i) => r[n] / r[i]);
}
