// Largest placement of the picture where every room stays inside the frame and clear of what lies on top of it (buttons, texts).
// Only the empty edges of the picture may leave the frame. All sizes in px; rooms = [[[x, y], …], …] as shares of the picture.
const GAP = 6, STEPS = 28, SHIFT = [0.5, 0.35, 0.65, 0.2, 0.8, 0, 1];

/** The zoom that shows a room (px in the frame, before zoom) with some of what is round it: { s, x, y }, never outside the picture. */
export function zoomTo([x0, y0, x1, y1], W, H, least = 2, most = 4) {
  const s = Math.min(most, Math.max(least, Math.min(W / Math.max(1, x1 - x0), H / Math.max(1, y1 - y0)) * 0.8)), at = (lo, hi, L) => Math.min(0, Math.max(L - L * s, L / 2 - (lo + hi) / 2 * s));
  return { s, x: at(x0, x1, W), y: at(y0, y1, H) };
}

export function fitRooms(rooms, ai, W, H, taken = []) {
  const boxes = rooms.filter((p) => p.length).map((p) => { const x = p.map((q) => q[0]), y = p.map((q) => q[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; });
  if (!boxes.length || !(W > 40 && H > 40 && ai > 0)) return null;
  const x0 = Math.min(...boxes.map((b) => b[0])), y0 = Math.min(...boxes.map((b) => b[1])), x1 = Math.max(...boxes.map((b) => b[2])), y1 = Math.max(...boxes.map((b) => b[3]));
  const most = Math.min((W - 2 * GAP) / (x1 - x0) / ai, (H - 2 * GAP) / (y1 - y0)), least = Math.min(W / ai, H) * 0.5;   // height of the picture
  if (!(most > 0)) return null;
  const free = (h, l, t) => { const w = h * ai; return !boxes.some((b) => taken.some((r) => l + b[0] * w < r[2] + GAP && l + b[2] * w > r[0] - GAP && t + b[1] * h < r[3] + GAP && t + b[3] * h > r[1] - GAP)); };
  for (let i = 0; i <= STEPS; i++) {
    const h = most - (most - least) * i / STEPS, w = h * ai, sx = W - 2 * GAP - (x1 - x0) * w, sy = H - 2 * GAP - (y1 - y0) * h;
    if (h <= 0) break;
    for (const dy of SHIFT) for (const dx of SHIFT) {
      const l = GAP + sx * dx - x0 * w, t = GAP + sy * dy - y0 * h;
      if (free(h, l, t)) return { ox: l / W, oy: t / H, w: w / W, h: h / H };
    }
  }
  return null;
}
