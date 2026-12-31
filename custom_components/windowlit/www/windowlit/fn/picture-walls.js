/* Drawing on a picture of a floor plan: how thick its walls are, where the middle of a wall is, and to what a point goes there. Only counts. A picture is { x, z, b, h, mpp, rotation } as in underlay.js: its middle in metres, its size in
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

// ---------- the middle of a wall ----------
const LONG = 0.45, SPAN = 5, THIN = 0.05, THICK = 0.5, LEAN = 0.0045, SAME = 0.006, SIDE = 0.3;
/** Half a centimetre, or an eighth of an inch: as fine as a picture can be read. */
export const settled = (v, feet = false) => { const n = feet ? 0.003175 : 0.005; return Math.round(v * 1000 / (n * 1000)) * n; };
/** Stripes along d that are dark all the way through, at least 30 cm of each: [{ lo, hi, solid, long, from, to, lean, thin }], metres from o across and along. rows: the shades, one row for each place along. */
function stripes(rows, T, { step, every, first, M, px }) {
  const runs = [], tol = Math.max(0.75 * px, SAME), out = [];
  rows.forEach((row, i) => { let from = null; for (let k = 1; k < row.length; k++) { const was = row[k - 1], v = row[k]; if ((was < T) === (v < T)) continue; const e = (k - 1 + (T - was) / (v - was) - M) * step; if (v < T) from = e; else { if (from != null && e - from <= THICK) runs.push({ s: first + i * every, lo: from, hi: e }); from = null; } } });
  for (let left = runs.sort((a, b) => a.lo - b.lo); left.length * every >= SIDE;) {
    let best = [], near = 0, last;
    for (const q of left) {
      // Equal edges select exactly the same runs, including ties.
      if (last && last.lo === q.lo && last.hi === q.hi) continue;
      last = q;
      while (left[near].lo < q.lo - tol) near++;
      const l = [];
      for (let j = near; j < left.length && left[j].lo <= q.lo + tol; j++) if (Math.abs(left[j].hi - q.hi) <= tol) l.push(left[j]);
      if (l.length > best.length) best = l;
    }
    if (best.length * every < SIDE) break; const lo = middle(best.map((r) => r.lo)), hi = middle(best.map((r) => r.hi)), mid = best.map((r) => (r.lo + r.hi) / 2), S = best.map((r) => r.s), s0 = S.reduce((a, b) => a + b, 0) / S.length, m0 = mid.reduce((a, b) => a + b, 0) / S.length;
    const lean = S.reduce((n, s, i) => n + (s - s0) * (mid[i] - m0), 0) / (S.reduce((n, s) => n + (s - s0) ** 2, 0) || 1);
    let solid = 0, piece = 0; S.sort((a, b) => a - b).forEach((s, i) => { piece = i && s - S[i - 1] < 1.6 * every ? piece + s - S[i - 1] : every; solid = Math.max(solid, piece); });   // the longest part of it without a gap
    out.push({ lo, hi, solid, long: best.length * every, from: Math.min(...S), to: Math.max(...S), lean, thin: hi - lo < Math.max(THIN, 4 * px) }); const mine = new Set(best); left = left.filter((r) => !mine.has(r) && !(Math.abs(r.lo - lo) <= tol && Math.abs(r.hi - hi) <= tol));
  }
  return out;
}
/** The wall among the stripes that is within reach: { at, t, from, to }, null when there is none, or false when there is one and it is not certain where its middle is. */
function wallAmong(S, reach, px) {
  const mid = (q) => (q.lo + q.hi) / 2, away = (q) => Math.max(0, q.lo, -q.hi), near = S.filter((q) => !q.thin && away(q) <= reach); if (!near.length) return null;
  let w = near.reduce((a, b) => (Math.abs(mid(b)) < Math.abs(mid(a)) - SAME || (Math.abs(mid(b) - mid(a)) <= SAME && b.long > a.long) ? b : a)); const e = Math.max(0.4 * px, 0.004), fine = Math.max(2.5 * px, 0.02);
  // Something lies against the wall for a part of the way, or a part of the wall is a window: which of the stripes is the wall? A line along its side takes the narrower one, and what is seen on both sides of
  // the other for a longer way is the wall. Anything else is not guessed at.
  const round_ = (a, b) => a.long >= b.long && a.from <= b.from - SIDE && a.to >= b.to + SIDE;
  for (const q of S) {
    if (q === w || q.lo > w.hi || q.hi < w.lo || Math.abs(mid(q) - mid(w)) <= e) continue; const more = q.hi - q.lo - (w.hi - w.lo);
    if ((q.thin && more < 0) || round_(w, q) || (more > 0 && more <= fine)) continue; if (!q.thin && (round_(q, w) || (more >= -fine && more < 0 && q.long >= LONG))) { w = q; continue; } return false;
  }
  if (w.solid < LONG - 0.07 || w.long < Math.max(LONG, 2.5 * (w.hi - w.lo)) || Math.abs(w.lean) > LEAN) return false;
  // A line or another wall close beside it, most of the way: two leaves of one wall, or a wall with something in front of it
  if (S.some((q) => q !== w && Math.max(q.lo - w.hi, w.lo - q.hi) > px * 0.5 && Math.max(q.lo - w.hi, w.lo - q.hi) < SIDE && q.long >= 0.5 * w.long)) return false;
  return { at: mid(w), t: w.hi - w.lo, from: w.from, to: w.to };
}
/** The wall in the picture that goes the way d (a unit vector) at the point o, or null when there is none within reach or it cannot be told for certain where its middle is: a wall that leans, two thin lines,
    a wall with something dark against it. Gaps for doors and windows do not matter. from, to: how far along d it is looked at, in metres from o.
    { at: from o to the middle of the wall, across, along [-d[1], d[0]] · t: its thickness · from, to: the part of it that was seen } */
export function wallNear(u, grey, o, d, { reach = 0.1, from = -SPAN, to = SPAN } = {}) {
  const px = u.mpp, n = [-d[1], d[0]], W = reach + THICK + SIDE, step = Math.max(px / 2, W / 400), M = Math.round(W / step), every = Math.max(px, (to - from) / 160), N = Math.floor((to - from) / every); if (N < 2 || px * 4 > THICK) return null;
  const O = pixelOf(u, o), A = pixelOf(u, [o[0] + d[0], o[1] + d[1]]), B = pixelOf(u, [o[0] + n[0], o[1] + n[1]]), D = [A[0] - O[0], A[1] - O[1]], C = [B[0] - O[0], B[1] - O[1]], rows = [], first = from + every / 2;
  const count = new Uint32Array(256);
  for (let i = 0; i < N; i++) {
    const s = first + i * every, x = O[0] + D[0] * s, y = O[1] + D[1] * s, row = new Float32Array(2 * M + 1);
    // Adjacent samples share a square or an edge. Keep interpolation and rounding order exact.
    let col = NaN, line = NaN, tl, tr, bl, br;
    for (let k = -M; k <= M; k++) {
      const u = x + C[0] * k * step - 0.5, v = y + C[1] * k * step - 0.5;
      const a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b;
      if (a !== col || b !== line) {
        if (a === col && b === line + 1) {
          tl = bl; tr = br; bl = grey(a, b + 1); br = grey(a + 1, b + 1);
        } else if (b === line && a === col - 1) {
          tr = tl; br = bl; tl = grey(a, b); bl = grey(a, b + 1);
        } else {
          tl = grey(a, b); tr = grey(a + 1, b); bl = grey(a, b + 1); br = grey(a + 1, b + 1);
        }
        col = a; line = b;
      }
      row[k + M] = (tl * (1 - f) + tr * f) * (1 - g) + (bl * (1 - f) + br * f) * g;
      if ((k + M) % 2 === 0) count[Math.max(0, Math.min(255, Math.round(row[k + M])))]++;
    }
    rows.push(row);
  }
  const all = N * (M + 1);
  const share = (f) => { let c = 0; for (let v = 0; v < 256; v++) { c += count[v]; if (c >= all * f) return v; } return 255; }, light = share(0.9), dark = share(0.005); if (light - dark < CLEAR) return null;
  const look = (T) => wallAmong(stripes(rows, T, { step, every, first, M, px }), reach, px);
  // Black walls are told from everything grey, and then once more with the grey: a wall that is black on one side and grey on the other is one wall
  const black = look((light + dark) / 2), grey_ = look(light - (light - dark) * 0.25); if (black === false) return null; if (!black) return grey_ && grey_.to - grey_.from > 2 * LONG ? grey_ : null; return grey_ && Math.abs(grey_.at - black.at) > Math.max(0.4 * px, 0.005) ? null : black;
}
/** The middle of the upright (k = 0) or lying (k = 1) wall in the picture near the point p: what coordinate k of p should be, and the wall { v, k, t, from, to } with from and to along the other coordinate. null: none, or not certain. */
export function middleNear(u, grey, p, k, reach, feet = false) {
  const w = wallNear(u, grey, p, k ? [1, 0] : [0, 1], { reach }); if (!w) return null; const c = p[1 - k];
  return { v: settled(p[k] + (k ? w.at : -w.at), feet), k, t: w.t, from: c + w.from, to: c + w.to };
}
