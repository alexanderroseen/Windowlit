/* The doors and windows of a scanned drawing, read along the walls that were found in it (wall-suggest.js).
   Everything is in pixels of the picture; p is metres per pixel. A wall is { o: "h" | "v", c, t, s0, s1 }.
   A place with a door leaf is a door, one with two lines or more along it is a window. With nothing in it, it is a door in a thin wall and a window in a thick one. */

const SMALLEST = 0.45, WIDEST_DOOR = 2.4, WIDEST = 4.6, OUTER = 0.2;

const pixel = (dark, W, H, o) => (a, b) => { const x = o === "h" ? b : a, y = o === "h" ? a : b; return x >= 0 && y >= 0 && x < W && y < H ? dark[y * W + x] : 0; };

/** Where along a wall there is less than half a wall, from one place to another: [from, to] in whole pixels. */
function empty(at, c, t, from, to) {
  const half = t * 0.4, a0 = Math.round(c - half), a1 = Math.max(a0 + 1, Math.round(c + half)), out = []; let s = -1;
  for (let b = Math.ceil(from); b <= to; b++) {
    let n = 0; if (b < to) for (let a = a0; a < a1; a++) n += at(a, b);
    if (b < to && n < (a1 - a0) / 2) { if (s < 0) s = b; } else if (s >= 0) { out.push([s, b]); s = -1; }
  }
  return out;
}

/** How many lines run along a gap, inside the wall. */
function linesAlong(at, c, t, s0, s1) {
  const need = 0.85 * (s1 - s0); let lines = 0, on = false;
  for (let a = Math.round(c - t / 2) - 1; a <= Math.round(c + t / 2) + 1; a++) {
    let n = 0; for (let b = s0; b < s1; b++) n += at(a, b);
    if (n >= need) { if (!on) lines++; on = true; } else on = false;
  }
  return lines;
}

/** The leaf of an open door: a thin line straight out from one side of the gap, as long as the gap is wide. */
function leaf(at, c, t, s0, s1, p) {
  const L = s1 - s0, thin = Math.max(1, Math.round(0.03 / p)), clear = Math.max(3, Math.round(0.12 / p)); let best = null, most = 0.8;
  for (const side of [-1, 1]) for (const end of ["start", "end"]) {
    const from = Math.round(c + side * (t / 2 + 0.04 / p)), n = Math.round(L * 0.8 - t / 2), b0 = end === "start" ? s0 : s1;
    if (n < 4) continue;
    let line = 0, beside = 0;
    for (let i = 0; i < n; i++) {
      const a = from + side * i; let hit = 0; for (let d = -thin - 1; d <= thin + 1; d++) hit |= at(a, b0 + d);
      line += hit; beside += at(a, b0 - clear) || at(a, b0 + clear) ? 1 : 0;
    }
    if (line / n > most && beside < 0.4 * n) { most = line / n; best = { side, end }; }
  }
  return best;
}

/** Tells doors from windows in one gap, or null when it is neither. */
function kind(at, w, s0, s1, p) {
  const L = (s1 - s0) * p; if (L < SMALLEST || L > WIDEST) return null;
  const door = L <= WIDEST_DOOR ? leaf(at, w.c, w.t, s0, s1, p) : null;
  if (door) return { type: "door", s0, s1, leaf: door };
  if (linesAlong(at, w.c, w.t, s0, s1) >= 2) return { type: "window", s0, s1 };
  if (L > WIDEST_DOOR) return null;
  return { type: w.t * p >= OUTER ? "window" : "door", s0, s1 };   // nothing is drawn in it: an outside door is drawn with its leaf, a window is often just pale
}

/** Walls on one line with only doors and windows between them are one wall. A thin wall that goes on in a thick one keeps its thickness and reaches it. */
export function acrossGaps(L, dark, W, H, p) {
  L.sort((x, y) => x.s0 - y.s0);
  L = L.filter((x) => !L.some((y) => y !== x && Math.abs(x.c - y.c) <= y.t / 2 && x.s0 >= y.s0 - 1 && x.s1 <= y.s1 + 1 && x.s1 - x.s0 < y.s1 - y.s0));   // a piece of a wall that is whole already
  for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) {
    const a = L[i], b = L[j]; if (i === j || a.lin || b.lin || b.s0 <= a.s1 || b.s0 - a.s1 > (WIDEST + 1) / p) continue;
    if (Math.abs(a.c - b.c) > Math.max(0.04 / p, Math.min(a.t, b.t) / 2)) continue;
    if (L.some((x) => x !== a && x !== b && Math.abs(x.c - a.c) <= Math.max(a.t, x.t) / 2 && x.s0 > a.s1 && x.s1 < b.s0)) continue;
    const thin = a.t <= b.t ? a : b, at = pixel(dark, W, H, a.o), gaps = empty(at, thin.c, thin.t, a.s1 - 0.1 / p, b.s0 + 0.1 / p).filter(([x, y]) => (y - x) * p > 0.06);
    const holes = gaps.map(([x, y]) => kind(at, thin, x, y, p));
    if (holes.some((h) => !h || (h.type === "door" && !h.leaf && (h.s1 - h.s0) * p > 1.3))) continue;   // a wide gap with nothing in it can be the end of the wall
    if (Math.max(a.t, b.t) > 1.6 * thin.t) { if (thin === a) a.s1 = b.s0; else b.s0 = a.s1; continue; }
    const la = a.s1 - a.s0, lb = b.s1 - b.s0;
    L[i] = { ...a, c: (a.c * la + b.c * lb) / (la + lb), t: Math.max(a.t, b.t), s1: b.s1 }; L.splice(j, 1); return acrossGaps(L, dark, W, H, p);
  }
  return L;
}

/** Where a filled wall really is and how thick: the middle one of all the places along it. A wall drawn as two lines is left as it was. */
export function trueWall(w, dark, W, H, p) {
  const at = pixel(dark, W, H, w.o), most = 0.65 / p, found = [];
  for (let b = Math.ceil(w.s0 + w.t / 2); b < w.s1 - w.t / 2; b++) {
    const c = Math.floor(w.c); if (!at(c, b)) continue;
    let a0 = c, a1 = c; while (at(a0 - 1, b) && a1 - a0 < most) a0--; while (at(a1 + 1, b) && a1 - a0 < most) a1++;
    if (a1 - a0 + 1 < most && a1 - a0 + 1 >= w.t / 2) found.push([a0, a1 + 1]);
  }
  if (found.length < 0.3 * (w.s1 - w.s0)) return { ...w, filled: false };
  const mid = (i) => found.map((f) => f[i]).sort((x, y) => x - y)[found.length >> 1], a = mid(0), b = mid(1);
  return { ...w, c: (a + b) / 2, t: b - a, filled: true };
}

/** The doors and windows of one filled wall. */
export function holesOf(w, dark, W, H, p) {
  const at = pixel(dark, W, H, w.o);
  return empty(at, w.c, w.t, w.s0, w.s1).filter(([x, y]) => x > w.s0 + 1 && y < w.s1 - 1).map(([x, y]) => kind(at, w, x, y, p)).filter(Boolean);
}
