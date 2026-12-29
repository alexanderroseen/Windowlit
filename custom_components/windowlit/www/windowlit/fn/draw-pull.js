/* Drag to draw: a wall from where the finger is put down to where it is lifted, and a room from one corner to the opposite one.
   A round enlarged picture above the finger shows the point that the finger covers. Tapping the points one by one works as before. */
const TAP = 20, LEAST_SIDE = 0.5, R = 46, ZOOM = 2;
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Does a drag draw with the tool that is chosen? A half-drawn room, a floor part and the plot are drawn point by point. */
export const pulls = (g) => !g.krMode && !g.ulMode && !g.floorPart && !g.facadePick && (g.tools === "wall" || (g.tools === "room" && !(g.roomP && g.roomP.length)));

/** Where the drag begins: the end of the wall before it when the finger is put down there, else the point under the finger. */
export function begin(g, x, y) {
  const last = g.tools === "wall" && g.chain ? g.chain.last : null;
  const from = last && apart(g.toSk(last), [x, y]) < g.reach() * 1.5 ? last : g.snap(x, y, null).p;
  return { kind: g.tools, from: from.slice(), at: [x, y] };
}
export const boxOf = (a, b) => [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];

/** What a drag that ends at the point to becomes: "tap" when the finger hardly moved, "small" for a room without width, else "wall" or "room". */
export function outcome(pull, to, x, y) {
  if (apart(pull.at, [x, y]) < TAP) return "tap";
  if (pull.kind === "wall") return apart(pull.from, to) < 0.05 ? "small" : "wall";
  return Math.min(Math.abs(to[0] - pull.from[0]), Math.abs(to[1] - pull.from[1])) < LEAST_SIDE - 1e-6 ? "small" : "room";
}

/** The middle of the enlarged picture: above the finger, and beside it at the top of the drawing. */
export function lensAt([a, b], w) {
  const inside = (v) => Math.max(R + 4, Math.min(w - R - 4, v));
  return b - R * 2 - 24 >= R * 0.5 ? [inside(a), b - R - 44] : [inside(a < w / 2 ? a + R + 52 : a - R - 52), Math.max(R + 30, b - 10)];
}
/** Draws it from the picture that is there already. s = { w, h, d }, at = the point in the picture, t = the measure above it. */
export function drawLens(x, canvas, s, at, t, colours) {
  const [cx, cy] = lensAt(at, s.w), r = R / ZOOM;
  x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fillStyle = colours.bg; x.fill(); x.clip();
  x.drawImage(canvas, (at[0] - r) * s.d, (at[1] - r) * s.d, 2 * r * s.d, 2 * r * s.d, cx - R, cy - R, 2 * R, 2 * R); x.restore();
  x.save(); x.strokeStyle = colours.current; x.lineWidth = 2; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.stroke();
  if (t) {
    x.font = "600 15px system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
    const wide = x.measureText(t).width + 16, tx = Math.max(wide / 2 + 2, Math.min(s.w - wide / 2 - 2, cx)), ty = cy - R - 14;
    x.fillStyle = colours.bg; x.fillRect(tx - wide / 2, ty - 12, wide, 24); x.fillStyle = "#fff"; x.fillText(t, tx, ty);
  }
  x.restore();
}
