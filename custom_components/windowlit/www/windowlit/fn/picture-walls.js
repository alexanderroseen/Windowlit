/* Drawing on a picture of a floor plan: how thick its walls are, and to what a point goes there. Only counts. A picture is { x, z, b, h, mpp, rotation } as in underlay.js: its middle in metres, its size in
   pixels, metres to a pixel and degrees. */
const RAD = Math.PI / 180, REACH = 0.6, NEAR = 0.15, CLEAR = 80, round = (v, n) => Math.round(v * n) / n + 0;
/** A point in metres -> pixels from the top left corner of the picture. */
export function pixelOf(u, p) { const r = -u.rotation * RAD, c = Math.cos(r), s = Math.sin(r), X = (p[0] - u.x) / u.mpp, Z = (p[1] - u.z) / u.mpp; return [X * c - Z * s + u.b / 2, X * s + Z * c + u.h / 2]; }
/** Is any of the points on the picture? */
export const onPicture = (u, points) => !!u && u.isVisible !== false && points.some((p) => { const [x, y] = pixelOf(u, p); return x >= 0 && y >= 0 && x <= u.b && y <= u.h; });

/** A coordinate that is drawn on a picture. The walls in it are seldom on the grid, so it goes to the centimetre, or to a quarter of an inch. Where the grid is closer than half a pixel on the screen nobody can
    have meant anything else, and it goes there. cell: the grid, scale: pixels to a metre. */
export function onto(v, { cell, scale, feet = false }) { const g = Math.round(v / cell) * cell; if (Math.abs(v - g) <= 0.5 / scale + 1e-9) return g; const fine = feet ? 0.00635 : 0.01; return Math.round(v / fine) * fine; }

const middle = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
/** The thickness in metres of the wall that is drawn along a–b (metres), or null when it cannot be told for certain. grey(x, y): 0 black to 255 white, for whole pixels.
    Only a wall that is filled in counts: dark all the way through, at least 4 pixels, equally thick along most of the line and alone there. Two thin lines can be a wall, a window or a cupboard. */
export function wallInPicture(u, grey, a, b) {
  const A = pixelOf(u, a), B = pixelOf(u, b), L = Math.hypot(B[0] - A[0], B[1] - A[1]); if (L * u.mpp < 0.5) return null;
  const d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [-d[1], d[0]], N = 40, R = Math.min(400, REACH / u.mpp), step = Math.max(0.25, R / 400), M = Math.round(R / step), rows = [];
  const at = (x, y) => { x -= 0.5; y -= 0.5; const i = Math.floor(x), k = Math.floor(y), f = x - i, g = y - k; return (grey(i, k) * (1 - f) + grey(i + 1, k) * f) * (1 - g) + (grey(i, k + 1) * (1 - f) + grey(i + 1, k + 1) * f) * g; };
  for (let i = 0; i < N; i++) { const s = L * (0.1 + 0.8 * (i + 0.5) / N), x = A[0] + d[0] * s, y = A[1] + d[1] * s, row = []; for (let k = -M; k <= M; k++) row.push(at(x + n[0] * k * step, y + n[1] * k * step)); rows.push(row); }
  const all = rows.flat().sort((p, q) => p - q), dark = all[Math.floor(all.length * 0.02)], light = all[Math.floor(all.length * 0.9)]; if (light - dark < CLEAR) return null;
  const T = (light + dark) / 2, found = []; let others = 0;
  for (const row of rows) {
    const runs = []; let from = null;
    row.forEach((v, k) => { const was = k ? row[k - 1] : v; if (k && (was < T) !== (v < T)) { const e = k - 1 + (T - was) / (v - was); if (v < T) from = e; else { if (from != null) runs.push([from, e]); from = null; } } });   // one that goes on outside the row is not measured
    const wide = (r) => (r[1] - r[0]) * step, off = (r) => Math.max(0, r[0] - M, M - r[1]) * step * u.mpp, near = runs.filter((r) => off(r) <= NEAR).sort((p, q) => off(p) - off(q) || wide(q) - wide(p))[0]; if (!near) continue;
    found.push(wide(near)); if (runs.some((r) => r !== near && wide(r) > wide(near) * 0.5)) others++;
  }
  if (found.length < N * 0.6) return null; const w = middle(found), same = found.filter((x) => Math.abs(x - w) <= Math.max(0.75, 0.005 / u.mpp)).length;
  return same < N * 0.6 || others > N * 0.3 || w < 4 || w * u.mpp < 0.05 || w * u.mpp > 0.5 ? null : w * u.mpp;
}
/** What to suggest for the walls in the picture, in metres: whole centimetres, or half inches. null when the sides that were drawn do not say the same. A room needs two of them. */
export function suggestThickness(u, grey, sides, feet = false) {
  const l = sides.map(([a, b]) => wallInPicture(u, grey, a, b)).filter((t) => t != null); if (l.length < Math.min(2, sides.length) || Math.max(...l) - Math.min(...l) > 0.015) return null;
  const t = middle(l); return feet ? round(Math.round(t / 0.0127) * 0.0127, 1e4) : round(t, 100);
}
