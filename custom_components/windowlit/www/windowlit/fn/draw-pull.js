/* Drag to draw: a wall from where the finger is put down to where it is lifted, and a room, or an area on the plot, from one corner to the opposite one.
   A round enlarged picture above the finger shows the point that the finger covers. Tapping the points one by one works as before. */
const TAP = 20, LEAST_SIDE = 0.5, LEAST_OUTDOORS = 0.2, R = 46, ZOOM = 2, AREAS = ["tgrans", "tmark", "tdack", "tbed"];
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Does a drag draw an area on the plot? Not in the middle of one that is drawn point by point, and never over the plot boundary that is there: that is changed with Select. */
export const pullsArea = (g) => g.krMode === "plot" && AREAS.includes(g.tools) && !(g.roomP && g.roomP.length) && !(g.tools === "tgrans" && g.plan.plot);
/** Does a drag draw a piece of a line on the plot: a path, a hedge, a fence or a height along a line? Each drag goes on from the end of the one before. */
export const pullsLine = (g) => g.krMode === "plot" && !!g.lineTool?.();
/** Does a drag draw with the tool that is chosen? A half-drawn room and a floor part are drawn point by point. */
export const pulls = (g) => pullsLine(g) || pullsArea(g) || !g.krMode && !g.ulMode && !g.floorPart && !g.facadePick && (g.tools === "wall" || (g.tools === "room" && !(g.roomP && g.roomP.length)));

/** Where the drag begins: the end of the wall before it when the finger is put down there, else the point under the finger. */
export function begin(g, x, y) {
  if (pullsLine(g)) return { kind: "line", from: (g.roomP?.length ? g.roomP[g.roomP.length - 1] : pullTo(g, x, y)).slice(), at: [x, y] };
  const last = g.tools === "wall" && g.chain ? g.chain.last : null;
  const from = !g.freehand && !g.freeDrag && last && apart(g.toSk(last), [x, y]) < g.reach() * 1.5 ? last : pullTo(g, x, y), area = g.krMode === "plot";
  return { kind: area ? "room" : g.tools, area, from: from.slice(), at: [x, y] };
}
/** Where a drag is when the finger is at x, y. On the plot also a corner of what is drawn there, as when the corners are tapped. */
export const pullTo = (g, x, y, from = null) => { const { p } = g.snap(x, y, from); return !g.freeDrag && !g.freehand && g.krMode === "plot" ? g.outdoorCorner(p) || p : p; };
export const boxOf = (a, b) => [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];

/** What a drag that ends at the point to becomes: "tap" when the finger hardly moved, "small" for a room or an area without width, else "wall", "line" or "room". */
export function outcome(pull, to, x, y) {
  if (apart(pull.at, [x, y]) < TAP) return "tap";
  if (pull.kind === "wall") return apart(pull.from, to) < 0.05 ? "small" : "wall";
  if (pull.kind === "line") return apart(pull.from, to) < LEAST_OUTDOORS - 1e-6 ? "small" : "line";
  return Math.min(Math.abs(to[0] - pull.from[0]), Math.abs(to[1] - pull.from[1])) < (pull.area ? LEAST_OUTDOORS : LEAST_SIDE) - 1e-6 ? "small" : "room";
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
