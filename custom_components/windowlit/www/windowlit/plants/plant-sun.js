

const RAD = Math.PI / 180;

export function solpos(t, lat, lon) {
  const jd = t.getTime() / 86400000 + 2440587.5, n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 0.0000004 * n) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dek = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (18.697374558 + 24.06570982441908 * n) % 24, lst = (gmst * 15 + lon) * RAD, ha = lst - ra;
  const fi = lat * RAD;
  const hojd = Math.asin(Math.sin(fi) * Math.sin(dek) + Math.cos(fi) * Math.cos(dek) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dek) * Math.cos(fi) - Math.sin(fi) * Math.cos(ha));
  return { hojd: hojd / RAD, az: ((az / RAD) + 360) % 360 };
}

export function hojdkarta(j) {
  const bin = atob(j.data), a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return { ...j, a };
}

function hojd(hk, x, y) {
  const i = Math.floor((x - hk.x0) / hk.steg), j = Math.floor((y - hk.y0) / hk.steg);
  if (i < 0 || j < 0 || i >= hk.w || j >= hk.h) return 0;
  return hk.a[j * hk.w + i] / 10;
}

function riktning(geo, az) {
  const c = Math.cos(geo.rot), s = Math.sin(geo.rot), de = Math.sin(az * RAD), dn = Math.cos(az * RAD);
  return [de * c + dn * s, -(-de * s + dn * c)];
}

function iSol(hk, geo, x, y, sol, start) {
  if (sol.hojd <= 0.5) return false;
  const [dx, dy] = riktning(geo, sol.az), tan = Math.tan(sol.hojd * RAD), max = Math.min(90, 26 / tan);
  for (let d = 0.75; d <= max; d += 0.5) {
    if (hojd(hk, x + dx * d, y + dy * d) > start + d * tan) return false;
  }
  return true;
}

/** The months the sun is counted over where care.json is written: the summer month and the growing season, in the order things grow. Another place: sunSeason() in fn/plant-climate.js. */
const NORTH = { summer: 6, months: [5, 6, 7, 8, 9] };
/* The longest day in the summer month, the last month before the frost, and the middle of the others. */
const days = ({ summer, months }) => months.map((m, i) => [m, m === summer ? 21 : summer && i === months.length - 1 ? 10 : 15]);
/* Where the sun stands every tenth minute it is up, for each month. Every plant of a garden asks for the same days. */
let paths = null;
function sunPaths(geo, season, yearNo) {
  const key = [geo.lat0, geo.lon0, yearNo, season.summer, ...season.months].join();
  if (paths?.key !== key) paths = { key, list: days(season).map(([m, d]) => [m, Array.from({ length: 144 }, (_, i) => solpos(new Date(Date.UTC(yearNo, m - 1, d, 0, i * 10)), geo.lat0, geo.lon0)).filter((s) => s.hojd > 0.5)]) };
  return paths.list;
}
const hours = (n) => Math.round((n * 10) / 6) / 10;
/** The hours of the longest day of the season at the place, without any shade. */
export const longestDay = (geo, season = NORTH, yearNo = new Date().getFullYear()) => Math.max(...sunPaths(geo, season, yearNo).map(([, l]) => hours(l.length)));

/** Hours of direct sun a day at x, y: { summer, season, perMonth }. summer = the longest day, or the mean of the year where no month is a summer (season.summer 0).
 *  hk = a file with heights (hojdkarta) or the heights of a drawn home (shadeMap). id = the plant, which gives no shade to itself. */
export function soltimmar(hk, geo, x, y, yearNo = new Date().getFullYear(), season = NORTH, id = null) {
  let start = 0.5; const perMonth = {}, own = hk.plants ? null : hojd(hk, x, y), me = hk.plants?.get(id);
  if (own > start + 1) start = own;
  if (hk.plants) start = hk.ground(x, y) + (me?.h > 1.5 ? me.h : 0.5);   // a tree is measured at its top, as with a file
  for (const [m, list] of sunPaths(geo, season, yearNo)) perMonth[m] = hours(list.filter((sun) => (hk.plants ? reaches(hk, geo, x, y, sun, start, me?.n || 0) : iSol(hk, geo, x, y, sun, start))).length);
  const v = Object.values(perMonth), mean = Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10;
  return { summer: season.summer ? perMonth[season.summer] : mean, season: mean, perMonth };
}

/* ---------- the heights of a drawn home ----------
 * The same thing as shadow.json, but out of the drawing: walls and roofs from the triangles of the house, sheds, hedges and trees from plantHeights(), and the houses of the neighbours.
 * Every cell knows both where the thing in it ends and where it begins, so the sun comes in under a crown and under a carport. Metres above the level of the ground. */
const CELL = 0.25, MOST = 400000, AROUND = 40, TOUCH = 0.4;   // metres, cells, metres round the plot, and how near a plant only what hangs over it counts
const FLAT = /^(ground|mark|hedge|tuja|racke)(_|$)/, CLEAR = /glass|railing/i, WALL = /^(vagg|fonster|dorr)_/;   // flat on the ground, counted as plants, or see-through
const HOUSE = { dwelling: [2.9, Math.tan(27 * RAD)], other: [2.4, Math.tan(18 * RAD)], low: [2.6, 0] };   // walls and slope, as surroundings.js draws them

/** Waits a moment when the page has been kept busy for ms. */
export function breather(ms = 8) {
  let since = performance.now();
  return () => (performance.now() - since < ms ? null : new Promise((go) => setTimeout(() => { since = performance.now(); go(); })));
}

/** data = the house data, list = plantHeights(), rise(x, z) = how much higher than the level the ground is, or null on flat ground. pause: see breather(). */
export async function shadeMap(data, list = [], { rise = null, pause = () => null } = {}) {
  const level = data.mark?.level || 0, flat = data.type === "apartment", about = flat ? [] : data.surroundings?.neighbours || [];   // from a flat on the third floor nobody knows how high the others are
  const objects = (data.object || []).filter((o) => !FLAT.test(o.n || "")).flatMap((o) => (o.d || []).filter((d) => d.p?.length && !CLEAR.test(d.m || "")).map((d) => ({ ...d, tall: flat && WALL.test(o.n) })));
  const core = [Infinity, Infinity, -Infinity, -Infinity], grow = (x, z) => { core[0] = Math.min(core[0], x); core[1] = Math.min(core[1], z); core[2] = Math.max(core[2], x); core[3] = Math.max(core[3], z); };
  for (const q of data.plotBoundary || []) grow(q[0], q[1]);
  for (const { p } of objects) for (let i = 0; i + 2 < p.length; i += 3) grow(p[i] / 100, p[i + 2] / 100);
  if (!Number.isFinite(core[0])) grow(0, 0);
  const near = (x, z, r) => x + r > core[0] - AROUND && x - r < core[2] + AROUND && z + r > core[1] - AROUND && z - r < core[3] + AROUND, box = core.slice();
  const reach = (x, z, r) => { box[0] = Math.min(box[0], x - r); box[1] = Math.min(box[1], z - r); box[2] = Math.max(box[2], x + r); box[3] = Math.max(box[3], z + r); };
  const green = list.map((s, i) => ({ ...s, n: i + 1 })).filter((s) => near(s.x, s.z, s.r)); for (const s of green) reach(s.x, s.z, s.r);
  const houses = about.flatMap((h) => (h.parts || []).map(([x, z, l, w, a]) => ({ x, z, l, w, a, r: Math.hypot(l, w) / 2, kind: Math.min(l, w) < 3 ? "low" : h.dwelling ? "dwelling" : "other" }))).filter((s) => near(s.x, s.z, s.r)); for (const s of houses) reach(s.x, s.z, s.r);
  const step = Math.max(CELL, Math.sqrt(((box[2] - box[0]) * (box[3] - box[1])) / MOST)), x0 = box[0] - step, z0 = box[1] - step, w = Math.ceil((box[2] - x0) / step) + 2, h = Math.ceil((box[3] - z0) / step) + 2;
  const layer = () => ({ lo: new Float32Array(w * h).fill(Infinity), hi: new Float32Array(w * h).fill(-Infinity) }), built = layer(), grown = { ...layer(), who: new Uint16Array(w * h) };
  let top = 0;
  const put = (k, a, b) => { if (a < built.lo[k]) built.lo[k] = a; if (b > built.hi[k]) { built.hi[k] = b; if (b > top) top = b; } };
  const cells = (ax, az, bx, bz, each) => {
    const i0 = Math.max(0, Math.floor((ax - x0) / step)), i1 = Math.min(w - 1, Math.floor((bx - x0) / step)), j0 = Math.max(0, Math.floor((az - z0) / step)), j1 = Math.min(h - 1, Math.floor((bz - z0) / step));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) each(j * w + i, x0 + (i + 0.5) * step, z0 + (j + 0.5) * step);
  };
  const edge = ([ax, az, ay], [bx, bz, by]) => { const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(bz - az)) / (step / 2)) + 1; for (let t = 0; t <= n; t++) { const y = ay + ((by - ay) * t) / n; put(Math.floor((az + ((bz - az) * t) / n - z0) / step) * w + Math.floor((ax + ((bx - ax) * t) / n - x0) / step), y, y); } };
  for (const { p, i: corner, tall } of objects) {
    const v = []; for (let k = 0; k + 2 < p.length; k += 3) v.push([p[k] / 100, p[k + 2] / 100, p[k + 1] / 100 - level]);
    const three = corner || v.map((_, k) => k);
    for (let k = 0; k + 2 < three.length; k += 3) {
      const a = v[three[k]], b = v[three[k + 1]], c = v[three[k + 2]], d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
      edge(a, b); edge(b, c); edge(c, a);
      if (Math.abs(d) > 1e-6) cells(Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1]), Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1]), (at, x, z) => {
        const s = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (z - c[1])) / d, t = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (z - c[1])) / d, u = 1 - s - t;
        if (s >= 0 && t >= 0 && u >= 0) { const y = s * a[2] + t * b[2] + u * c[2]; put(at, y, y); }
      });
      if (tall) for (const y of [-99, 99]) for (const [q, r] of [[a, b], [b, c], [c, a]]) edge([q[0], q[1], y], [r[0], r[1], y]);   // the house goes on above and below a flat
    }
    await pause();
  }
  for (const s of houses) {
    const [walls, slope] = HOUSE[s.kind], c = Math.cos(s.a), n = Math.sin(s.a), half = Math.min(s.l, s.w) / 2;
    cells(s.x - s.r, s.z - s.r, s.x + s.r, s.z + s.r, (k, x, z) => { const u = Math.abs((x - s.x) * c + (z - s.z) * n), v = Math.abs((z - s.z) * c - (x - s.x) * n); if (u <= s.l / 2 && v <= s.w / 2) put(k, 0, walls + slope * (half - (s.l >= s.w ? v : u))); });
    await pause();
  }
  for (const s of green) {
    const foot = s.y - level, b = foot + s.h, a = foot + (s.under || 0); if (b > top) top = b;
    cells(s.x - s.r, s.z - s.r, s.x + s.r, s.z + s.r, (k, x, z) => { if (b > grown.hi[k] && (s.p ? inRing(s.p, x, z) : Math.hypot(x - s.x, z - s.z) <= Math.max(s.r, step * 0.75))) { grown.hi[k] = b; grown.lo[k] = a; grown.who[k] = s.n; } });
    await pause();
  }
  return { x0, z0, step, w, h, top, built, grown, ground: rise || (() => 0), hill: rise && hillOf(rise, x0, z0, w * step, h * step), plants: new Map(green.map((s) => [s.id, s])) };
}
/* The ground by the metre, each square worked out the first time a ray passes it. */
function hillOf(rise, x0, z0, wide, deep) {
  const n = Math.ceil(wide) + 1, seen = new Float32Array(n * (Math.ceil(deep) + 1)).fill(NaN);
  return (x, z) => { const i = Math.floor(x - x0), j = Math.floor(z - z0), k = j * n + i; if (Number.isNaN(seen[k])) seen[k] = rise(x0 + i + 0.5, z0 + j + 0.5); return seen[k]; };
}
const inRing = (p, x, z) => { let hit = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit; return hit; };

/* Does the sun reach the point? Goes towards it one cell at a time. In each step the ray climbs from low to high, and nothing may stand between them. */
export function reaches(m, geo, x, z, sun, start, me) {
  const [dx, dz] = riktning(geo, sun.az), tan = Math.tan(sun.hojd * RAD), { built, grown } = m;
  for (let d = 0, low = start; low < m.top || (m.hill && d < AROUND); d += m.step, low = start + d * tan) {
    const px = x + dx * d, pz = z + dz * d, i = Math.floor((px - m.x0) / m.step), j = Math.floor((pz - m.z0) / m.step); 
    if (i < 0 || j < 0 || i >= m.w || j >= m.h) { if ((i < 0 && dx <= 0) || (j < 0 && dz <= 0) || (i >= m.w && dx >= 0) || (j >= m.h && dz >= 0)) return true; continue; }
    const k = j * m.w + i, high = low + m.step * tan, over = d < TOUCH ? start : -Infinity;
    if (built.hi[k] > low && built.lo[k] < high && built.lo[k] > over) return false;
    if (grown.hi[k] > low && grown.lo[k] < high && grown.lo[k] > over && grown.who[k] !== me) return false;
    if (m.hill && d >= 1 && m.hill(px, pz) > low) return false;
  }
  return true;
}
