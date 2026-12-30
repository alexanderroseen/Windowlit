/* Ten floor plans that are drawn as pictures, for the tests of tracing: what the walls are in metres, and the picture as shades of grey.
   Every wall is filled in, as in a plan from an estate agent, and round them is what makes it hard: doors with their arcs, windows, text, furniture against the walls, grey walls, noise and soft edges. */
const { max, min, round } = Math;
/** A wall as a box: its middle line and its thickness. */
const box = ([x0, z0, x1, z1, t]) => [min(x0, x1) - t / 2, min(z0, z1) - t / 2, max(x0, x1) + t / 2, max(z0, z1) + t / 2];
/** walls: [x0, z0, x1, z1, t] along their middle. holes: doors and windows [wall, from, to, "door" | "window" | "strip"] in metres along it. extra: [x0, z0, x1, z1, shade]. rooms: the corners to drag between, on the middles of the walls. */
export const PLANS = [
  { name: "one room, 10 cm", mpp: 0.01, walls: [[1, 1, 5.3, 1, 0.1], [5.3, 1, 5.3, 4.7, 0.1], [5.3, 4.7, 1, 4.7, 0.1], [1, 4.7, 1, 1, 0.1]], rooms: [[1, 1, 5.3, 4.7]] },
  { name: "15 cm, a door and a window", mpp: 0.01, walls: [[1, 1, 5.25, 1, 0.15], [5.25, 1, 5.25, 4.35, 0.15], [1, 4.35, 5.25, 4.35, 0.15], [1, 1, 1, 4.35, 0.15]], holes: [[0, 1, 2.6, "window"], [1, 0.4, 1.3, "door"], [2, 1.2, 2.4, "strip"]], rooms: [[1, 1, 5.25, 4.35]] },
  { name: "two rooms, thick outside walls", mpp: 0.0125, walls: [[1, 1, 8.4, 1, 0.3], [8.4, 1, 8.4, 5, 0.3], [1, 5, 8.4, 5, 0.3], [1, 1, 1, 5, 0.3], [4.62, 1, 4.62, 5, 0.12]], holes: [[4, 1.5, 2.4, "door"], [0, 1, 2.2, "window"]], rooms: [[1, 1, 4.62, 5], [4.62, 1, 8.4, 5]] },
  { name: "grey walls", mpp: 0.01, black: 150, walls: [[1, 1, 6.05, 1, 0.2], [6.05, 1, 6.05, 5.1, 0.2], [1, 5.1, 6.05, 5.1, 0.2], [1, 1, 1, 5.1, 0.2]], text: [[2, 2.5]], rooms: [[1, 1, 6.05, 5.1]] },
  { name: "a photo: soft edges and noise", mpp: 0.008, soft: 3, dots: 24, white: 225, black: 45, walls: [[1, 1, 5.137, 1, 0.12], [5.137, 1, 5.137, 4.413, 0.12], [1, 4.413, 5.137, 4.413, 0.12], [1, 1, 1, 4.413, 0.12]], holes: [[3, 1, 1.9, "door"]], rooms: [[1, 1, 5.137, 4.413]] },
  { name: "coarse, 2 cm to a pixel", mpp: 0.02, walls: [[1, 1, 6.5, 1, 0.25], [6.5, 1, 6.5, 4.85, 0.25], [1, 4.85, 6.5, 4.85, 0.25], [1, 1, 1, 4.85, 0.25]], holes: [[1, 1, 2.4, "window"]], rooms: [[1, 1, 6.5, 4.85]] },
  { name: "furniture with thin lines against the walls, and text", mpp: 0.01, walls: [[1, 1, 5.6, 1, 0.1], [5.6, 1, 5.6, 4.9, 0.1], [1, 4.9, 5.6, 4.9, 0.1], [1, 1, 1, 4.9, 0.1]], lines: [[1.05, 1.05, 3.4, 1.65], [4.9, 2.4, 5.55, 4.4], [1.05, 3.9, 1.95, 4.85]], text: [[2.6, 2.6], [2.4, 3.1]], rooms: [[1, 1, 5.6, 4.9]] },
  { name: "four rooms", mpp: 0.01, walls: [[1, 1, 8.1, 1, 0.2], [8.1, 1, 8.1, 7, 0.2], [1, 7, 8.1, 7, 0.2], [1, 1, 1, 7, 0.2], [4.35, 1, 4.35, 7, 0.1], [1, 3.85, 8.1, 3.85, 0.1]], holes: [[4, 1.2, 2.1, "door"], [5, 0.8, 1.7, "door"], [5, 5, 5.9, "door"], [2, 4, 5.4, "window"]], text: [[2, 2], [5.6, 5.2]], rooms: [[1, 1, 4.35, 3.85], [4.35, 1, 8.1, 3.85], [1, 3.85, 4.35, 7], [4.35, 3.85, 8.1, 7]] },
  { name: "turned 7 degrees and put straight", mpp: 0.01, rotation: 7, walls: [[1, 1, 5.05, 1, 0.15], [5.05, 1, 5.05, 4.2, 0.15], [1, 4.2, 5.05, 4.2, 0.15], [1, 1, 1, 4.2, 0.15]], rooms: [[1, 1, 5.05, 4.2]] },
  { name: "a pale grey floor and a black shelf", mpp: 0.01, floor: 222, walls: [[1, 1, 5.8, 1, 0.16], [5.8, 1, 5.8, 5.3, 0.16], [1, 5.3, 5.8, 5.3, 0.16], [1, 1, 1, 5.3, 0.16]], extra: [[2.6, 1.08, 3.4, 1.38, 30]], rooms: [[1, 1, 5.8, 5.3]] },
];
/** The picture of a plan: { u, grey, walls }. */
export function paint(p) {
  const { mpp, soft = 1, black = 20, white = 250, dots = 0, rotation = 0, floor = null } = p, W = max(...p.walls.flatMap((w) => [w[0], w[2]])) + 1, H = max(...p.walls.flatMap((w) => [w[1], w[3]])) + 1, b = round(W / mpp), h = round(H / mpp), px = new Float32Array(b * h).fill(white);
  const r = -rotation * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r), u = { x: W / 2, z: H / 2, b, h, mpp, rotation, isVisible: true };
  /** Pixel (x, y) is this place in metres. */
  const at = (x, y) => { const X = (x + 0.5 - b / 2) * mpp, Z = (y + 0.5 - h / 2) * mpp; return [W / 2 + X * cos + Z * sin, H / 2 - X * sin + Z * cos]; };
  /** The pixels a box can touch: from, to. */
  const span = (q, k, n) => { const v = [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]].map(([X, Z]) => (k ? (X - W / 2) * sin + (Z - H / 2) * cos : (X - W / 2) * cos - (Z - H / 2) * sin) / mpp + n / 2); return [max(0, Math.floor(min(...v) - soft - 1)), min(n, Math.ceil(max(...v) + soft + 1))]; };
  const fill = ([x0, z0, x1, z1], shade, hole = []) => { const [y0, y1] = span([x0, z0, x1, z1], 1, h), [b0, b1] = span([x0, z0, x1, z1], 0, b); for (let y = y0; y < y1; y++) for (let x = b0; x < b1; x++) { const [X, Z] = at(x, y), c = (v, a, e) => max(0, min(1, min(v - a, e - v) / (mpp * soft) + 0.5)), cover = c(X, x0, x1) * c(Z, z0, z1) * (1 - max(0, ...hole.map((q) => c(X, q[0], q[2]) * c(Z, q[1], q[3])))); if (cover) px[y * b + x] += (shade - px[y * b + x]) * cover; } };
  const ring = ([x0, z0, x1, z1], shade = 60, e = 1.5 * mpp) => { fill([x0, z0, x1, z0 + e], shade); fill([x0, z1 - e, x1, z1], shade); fill([x0, z0, x0 + e, z1], shade); fill([x1 - e, z0, x1, z1], shade); };
  const lying = (w) => w[1] === w[3], part = (w, from, to, t = w[4]) => (lying(w) ? [min(w[0], w[2]) + from, w[1] - t / 2, min(w[0], w[2]) + to, w[1] + t / 2] : [w[0] - t / 2, min(w[1], w[3]) + from, w[0] + t / 2, min(w[1], w[3]) + to]);
  if (floor != null) for (const q of p.rooms) fill(q, floor);
  for (const q of p.lines || []) ring(q); for (const q of p.extra || []) fill(q, q[4]);
  p.walls.forEach((w, i) => { const holes = (p.holes || []).filter((q) => q[0] === i); fill(box(w), black, holes.map((q) => part(w, q[1], q[2], w[4] + 0.02))); });
  for (const [i, from, to, kind] of p.holes || []) {
    const w = p.walls[i], q = part(w, from, to); if (kind === "window") ring(q, black); if (kind === "strip") fill(lying(w) ? [q[0], q[1], q[2], q[1] + 0.05] : [q[0], q[1], q[0] + 0.05, q[3]], black);
    if (kind === "door") { const L = to - from; for (let a = 0; a <= 90; a += 0.5) { const s = L * Math.cos(a * Math.PI / 180), o = L * Math.sin(a * Math.PI / 180), X = lying(w) ? q[0] + s : q[2] + o, Z = lying(w) ? q[3] + o : q[1] + s; fill([X - mpp * 0.7, Z - mpp * 0.7, X + mpp * 0.7, Z + mpp * 0.7], 90); } fill(lying(w) ? [q[0], q[3], q[0] + 0.03, q[3] + L] : [q[2], q[1], q[2] + L, q[1] + 0.03], 60); }
  }
  for (const [x, z] of p.text || []) for (let i = 0; i < 7; i++) { fill([x + i * 0.13, z, x + i * 0.13 + 0.03, z + 0.18], 30); fill([x + i * 0.13, z + 0.07 * (i % 3), x + i * 0.13 + 0.1, z + 0.07 * (i % 3) + 0.03], 30); }
  let seed = 7; if (dots) for (let i = 0; i < px.length; i++) { seed = (seed * 16807) % 2147483647; px[i] += (seed / 2147483647 - 0.5) * dots; }
  const shades = Uint8Array.from(px, (v) => max(0, min(255, round(v)))); return { u, grey: (x, y) => (x < 0 || y < 0 || x >= b || y >= h ? 255 : shades[y * b + x]) };
}
