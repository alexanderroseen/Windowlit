// The arithmetic of the map around the home. The world is a square from 0 to 1 (Web Mercator, the same as the map tiles): x to the east, y to the south.
const R = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const AROUND = 40075.017;   // km round the equator
export const EXTENT = 4096;        // steps across one tile
export const SCALE = { least: 2048, most: 2 ** 30, rough: 128 * 5600, home: 4 };   // pixels across the world, and how many km the window is wide when the map opens: the town and what is beside it, as when one has just come up through the clouds

export const worldOf = (lat, lon) => ({ x: (lon + 180) / 360, y: (1 - Math.asinh(Math.tan(clamp(lat, -85, 85) * R)) / Math.PI) / 2 });
export const placeOf = ({ x, y }) => ({ lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / R, lon: x * 360 - 180 });
/** km of one world width at this height: a degree is shorter in the north. */
export const kmAcross = (y) => AROUND * Math.cos(placeOf({ x: 0, y }).lat * R);

export function kmBetween(a, b) {
  const p = placeOf(a), q = placeOf(b), s = Math.sin((q.lat - p.lat) * R / 2) ** 2 + Math.cos(p.lat * R) * Math.cos(q.lat * R) * Math.sin((q.lon - p.lon) * R / 2) ** 2;
  return AROUND / Math.PI * Math.asin(Math.min(1, Math.sqrt(s)));
}
export const LONG = { km: 1, mi: 1.609344, m: 0.001, ft: 0.0003048 };   // km
/** The longest round number that fits in `px` pixels, its unit, and how long it is drawn. Less than one km is said in metres, and less than one mile in feet. */
export function scaleBar(view, px = 90, unit = "km") {
  const per = kmAcross(view.y) / view.s / LONG[unit], most = per * px, ten = 10 ** Math.floor(Math.log10(most)), n = [5, 2, 1].find((x) => x * ten <= most * 1.0001) * ten;
  const short = n < 1 && { km: "m", mi: "ft" }[unit]; return short ? scaleBar(view, px, short) : { n, unit, px: n / per };
}
/** One ring around the home says how far things are: a round number, the largest that is seen whole. { n, r in pixels }, or null when none fits. */
export function ringOf(home, view, w, h, unit = "km") {
  const per = kmAcross(home.y) / view.s / LONG[unit], most = Math.min(w, h) * 0.46, n = [500, 200, 100, 50, 20, 10, 5, 2, 1].find((v) => v / per <= most); return n && n / per >= 48 ? { n, r: n / per } : null;
}
/** Where on the ring its distance can be read: the first place that is in sight and free, or null. taken: rectangles in pixels. */
export function ringLabel(x, y, r, w, h, taken) {
  const k = Math.SQRT1_2; return [[0, -1], [k, -k], [-k, -k], [1, 0], [-1, 0], [k, k], [-k, k], [0, 1]].map(([a, b]) => [x + a * r, y + b * r])
    .find(([a, b]) => a > 38 && b > 16 && a < w - 38 && b < h - 16 && !taken.some((q) => a - 34 < q[2] && a + 34 > q[0] && b - 12 < q[3] && b + 12 > q[1])) || null;
}
/** How many pixels above the middle the home stands when a box `low` pixels high lies at the bottom: in the middle of what is left, with the buttons at the top left out. */
export const liftOver = (h, low) => clamp((low - 60) / 2, 0, Math.max(0, h / 2 - 90));
/** How far in the map may go: the tiles say where it ends. */
export function boundsOf(tiles) {
  const low = Math.min(...tiles.map((t) => t.z)), wide = tiles.filter((t) => t.z === low), n = 2 ** low;
  return { x0: Math.min(...wide.map((t) => t.x)) / n, x1: (Math.max(...wide.map((t) => t.x)) + 1) / n, y0: Math.min(...wide.map((t) => t.y)) / n, y1: (Math.max(...wide.map((t) => t.y)) + 1) / n };
}
/** The world is round: a tile on the other side of the date line is moved to the side where the home is. */
export const beside = (tile, homeX) => ({ ...tile, x: tile.x + 2 ** tile.z * Math.round(homeX - (tile.x + 0.5) / 2 ** tile.z) });

/** Keeps the view inside the map. Where the map is smaller than the window it stands in the middle. */
export function hold(view, b, w, h) {
  const s = clamp(view.s, Math.max(SCALE.least, Math.min(w / (b.x1 - b.x0), h / (b.y1 - b.y0))), SCALE.most), at = (v, a, z, half) => (z - a < 2 * half ? (a + z) / 2 : clamp(v, a + half, z - half));
  return { s, x: at(view.x, b.x0, b.x1, w / 2 / s), y: at(view.y, b.y0, b.y1, h / 2 / s) };
}
/** Zooms so that what lies under the point (px from the middle) stays there. */
export function zoomAt(view, f, px = 0, py = 0) {
  const s = clamp(view.s * f, SCALE.least, SCALE.most); return { s, x: view.x + px / view.s - px / s, y: view.y + py / view.s - py / s };
}
export const FINE = 250;   // a tile narrower than this on the screen is left out: the level below it is enough
/** The tiles that are seen, the coarse ones first, so that the finer ones are drawn over them. */
export function tilesIn(tiles, view, w, h) {
  const low = Math.min(...tiles.map((t) => t.z)), l = view.x - w / 2 / view.s, r = view.x + w / 2 / view.s, t = view.y - h / 2 / view.s, b = view.y + h / 2 / view.s;
  return tiles.filter(({ z, x, y }) => { const n = 2 ** z; return (z === low || view.s / n >= FINE) && (x + 1) / n > l && x / n < r && (y + 1) / n > t && y / n < b; }).sort((p, q) => p.z - q.z);
}

const SLACK = Math.log(1.25), FULL = Math.log(2.2), FIRST = 0.1;
/** The way through the clouds, held by the fingers: 0 is the house, 1 the map. The first bit only brings the first thin clouds, so that nobody gets there by mistake and the house does not seem to have hit a wall. */
export class Gate {
  constructor() { this.sum = 0; }
  /** f > 1: further out. Returns how far through the clouds that is. */
  push(f) { this.sum = clamp(this.sum + Math.log(f), 0, SLACK + FULL); return this.part; }
  get part() { return this.sum < SLACK ? FIRST * this.sum / SLACK : Math.min(1, FIRST + (1 - FIRST) * (this.sum - SLACK) / FULL); }
  get held() { return this.sum > 0; }
  letGo() { const p = this.part; this.sum = 0; return p >= 0.35; }
}
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** What hides the house while it is changed for the map, how much is left of the clouds, and whether the map is what lies under them. */
export const cloudsAt = (p) => ({ veil: smooth(0.2, 0.45, p) * (1 - smooth(0.55, 0.86, p)), left: 1 - smooth(0.66, 1, p), map: p >= 0.5 });
/** The clouds of the way, by how much of the sky is covered (0–1): each lies at its own height q and beside the middle at x, y. A clear sky has a few thin veils only. */
export function cloudsFor(cover) {
  const thin = cover < 0.2, n = thin ? 4 : Math.round(7 + 11 * Math.min(1, cover)), l = [];
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + 0.7, far = 0.3 + 0.55 * ((i * 0.618) % 1); l.push({ q: 0.02 + 0.6 * (i / (n - 1)), x: Math.cos(a) * far, y: Math.sin(a) * far, big: 0.75 + 0.5 * ((i * 0.382) % 1), pic: i % 3, thin }); }
  return l;
}
/** One cloud when p of the way is gone: not there until it is passed, then very near and at the edge of the picture, and further and further below. The way home is the same way back: it comes nearer and slides past. */
export function cloudAt(c, p) { const d = p - c.q; if (d <= 0) return null; const near = 1 / (0.24 + 3 * d); return { x: c.x * near, y: c.y * near, size: c.big * near, seen: smooth(0, 0.07, d) * cloudsAt(p).left * (c.thin ? 0.4 : 1) }; }
