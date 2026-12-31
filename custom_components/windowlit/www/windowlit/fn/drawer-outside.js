/* The measures over the outside of a building in the drawing tool: one line for the width and one for the depth, outside the walls, on the sides that the printed drawing chooses. The numbers come from
   dimensions.js, as those of the print and the receipt: this file only tells it where the walls of the drawing stand. rt = the drawing tool, metres until toSk. Nothing is saved. */
import { dimensionsOf, outsideSides } from "./dimensions.js";
import { bodyOf } from "./planbuild.js";
import { say } from "./lang.js";
import { arcOf, flat } from "./wall-arc.js";

const OFF = 24, TICK = 6, EDGE = 2, HALF = 8;   // pixels: from the wall to the line, past the sensor of a door; half a tick; from the edge of the drawing; half the height of the number
const SAME = 0.004, BESIDE = 0.05;              // metres: two measures that read the same; a wall this near the side of a room stands on it
const length = (w) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
const boxOf = (P) => { const x = P.map((p) => p[0]), z = P.map((p) => p[1]); return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]; };

/** One floor of the drawing as dimensions.js reads a house: the rooms, and every wall as a flat box one metre up. */
export function houseOf(plan, storey) {
  const several = plan.bodyList.length > 1, object = [];
  for (const w of plan.wallList.flatMap(flat)) {
    const L = length(w); if ((w.storey || 0) !== storey || L < 0.01) continue;
    const n = [-(w.b[1] - w.a[1]) / L * w.t / 2, (w.b[0] - w.a[0]) / L * w.t / 2], at = (p, s) => [(p[0] + n[0] * s) * 100, 100, (p[1] + n[1] * s) * 100];
    object.push({ n: "wall", d: [{ p: [at(w.a, 1), at(w.b, 1), at(w.b, -1), at(w.a, -1)].flat(), i: [0, 1, 2, 0, 2, 3] }] });
  }
  return { ceilHeight: 2.4, bodyList: plan.bodyList, object, room: plan.room.filter((r) => (r.storey || 0) === storey).map((r) => ({ id: r.id, nameLabel: r.nameLabel, storey, y: 0, box: boxOf(r.p), poly: r.p, ...(several ? { body: bodyOf(plan, r).id } : {}) })) };
}
/** The lines of one floor: [{ body, axis: 1 for the width and 0 for the depth, m, a, b: the ends on the face of the wall, n: the way outwards }]. */
export function outsideOf(plan, storey) {
  const { bodies } = dimensionsOf(houseOf(plan, storey), storey);
  return outsideSides(bodies).map(([k, axis, side]) => {
    const [x0, z0, x1, z1] = k.box, at = axis ? (side ? z1 : z0) : side ? x1 : x0, P = (u, v) => [k.x[0] * u + k.z[0] * v, k.x[1] * u + k.z[1] * v], v = axis ? k.z : k.x;
    return { body: k.id || plan.bodyList[0].id, axis, m: axis ? k.w : k.d, a: axis ? P(x0, at) : P(at, z0), b: axis ? P(x1, at) : P(at, z1), n: v.map((q) => (side ? q : -q)) };
  });
}
/** The line that says how long this wall is on the outside: the wall goes along a whole side of its building, on the edge of it. */
export function spanOf(plan, w, lines) {
  if (arcOf(w)) return null;   // it is longer than the side it stands on
  const L = length(w), u = [(w.b[0] - w.a[0]) / (L || 1), (w.b[1] - w.a[1]) / (L || 1)], own = bodyOf(plan, w).id;
  return lines.find((l) => {
    if (l.body !== own || Math.abs(u[0] * l.n[0] + u[1] * l.n[1]) > 0.02 || L > l.m + 0.01 || l.m - L > 2 * w.t + 0.1) return false;
    const other = plan.room.filter((r) => (r.storey || 0) === (w.storey || 0) && bodyOf(plan, r).id === own).flatMap((r) => r.p), way = (p) => p[0] * l.n[0] + p[1] * l.n[1], all = other.map(way);
    return all.length > 0 && Math.min(Math.abs(way(w.a) - Math.max(...all)), Math.abs(way(w.a) - Math.min(...all))) < w.t + BESIDE;
  }) || null;
}
/** Walls that stand opposite each other in a room and are as long: all but the first of them, which says it for the others. */
export function twins(rooms, walls) {
  const out = new Set();
  for (const r of rooms) {
    const by = walls.filter((w) => !arcOf(w) && r.p.some((a, i) => {
      const b = r.p[(i + 1) % r.p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.05) return false; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      if ([w.a, w.b].some((q) => Math.abs((q[0] - a[0]) * u[1] - (q[1] - a[1]) * u[0]) > BESIDE)) return false;
      const [s, t] = [w.a, w.b].map((q) => (q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1]).sort((p, q) => p - q); return Math.min(t, L) - Math.max(s, 0) > L / 2;
    }));
    by.forEach((w, i) => { if (by.slice(0, i).some((v) => { const L = length(v), M = length(w); return !out.has(v.id) && Math.abs(L - M) < SAME && Math.abs((v.b[0] - v.a[0]) * (w.b[1] - w.a[1]) - (v.b[1] - v.a[1]) * (w.b[0] - w.a[0])) / (L * M || 1) < 0.02; })) out.add(w.id); });
  }
  return out;
}

/** What the drawing on the screen needs: { lines with p, q (their ends on the screen) and room (the whole line is seen), quiet: the walls that say nothing of their own, over: the buildings with a line above them }.
    w, h: the screen, wide(text): pixels, taken: boxes on it that something else has. */
export function layout(rt, { w, h, wide, taken = [], text }) {
  const walls = rt.vg(), lines = outsideOf(rt.plan, rt.storey).map((l) => {
    const [p, q] = [l.a, l.b].map((e) => { const s = rt.toSk(e); return [s[0] + l.n[0] * OFF, s[1] + l.n[1] * OFF]; }), t = text(l.m), long = wide(t) / 2 + 3, upright = Math.abs(p[0] - q[0]) < 1, half = upright ? [HALF, long] : [long, HALF], mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const box = [Math.min(p[0], q[0], mid[0] - half[0]), Math.min(p[1], q[1], mid[1] - half[1]), Math.max(p[0], q[0], mid[0] + half[0]), Math.max(p[1], q[1], mid[1] + half[1])];
    const room = box[0] >= EDGE && box[1] >= EDGE && box[2] <= w - EDGE && box[3] <= h - EDGE && Math.hypot(q[0] - p[0], q[1] - p[1]) > 2 * long + 4 * TICK && !taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
    return { ...l, p, q, mid, half, upright, text: t, room };
  });
  const seen = lines.filter((l) => l.room), quiet = new Set(walls.filter((v) => spanOf(rt.plan, v, seen)).map((v) => v.id)); for (const id of twins(rt.rm(), walls.filter((v) => !quiet.has(v.id)))) quiet.add(id);
  return { lines, quiet, over: new Set(seen.filter((l) => l.n[1] < -0.7).map((l) => l.body)) };
}
/** Hands the lines to label-order.js: the line and its number come together or not at all, and what has no room stands in the list. */
export function labels(rt, { lines }, label, colour, bg) {
  for (const l of lines) {
    const { p, q, mid, half, upright, text } = l, L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], gap = Math.min(L / 2, Math.abs(u[0]) * half[0] + Math.abs(u[1]) * half[1]);
    if (l.room && (Math.abs(u[0]) < 0.02 || Math.abs(u[1]) < 0.02)) for (const [s, t] of [[p, [mid[0] - u[0] * (gap + 4), mid[1] - u[1] * (gap + 4)]], [[mid[0] + u[0] * (gap + 4), mid[1] + u[1] * (gap + 4)], q]]   /* a text keeps some air */) label.keep([Math.min(s[0], t[0]) - 1, Math.min(s[1], t[1]) - 1, Math.max(s[0], t[0]) + 1, Math.max(s[1], t[1]) + 1]);
    label.add({ kind: "outside", text, of: { type: "", id: `outside/${l.body}`, title: rt.plan.bodyList.length > 1 ? say("{a}, over the outside walls", { a: rt.krName(rt.plan.bodyList.find((k) => k.id === l.body)) }) : say("Over the outside walls") }, near: rt.toSk([(l.a[0] + l.b[0]) / 2, (l.a[1] + l.b[1]) / 2]), first: l.axis, w: 2 * half[0], h: 2 * half[1], small: !l.room, spots: [mid],
      draw: (x) => {
        x.save(); x.setLineDash([]); x.lineCap = "butt"; x.strokeStyle = colour; x.lineWidth = 1.5; x.beginPath();
        for (const [s, d] of [[p, 1], [q, -1]]) { x.moveTo(s[0] - l.n[0] * TICK, s[1] - l.n[1] * TICK); x.lineTo(s[0] + l.n[0] * TICK, s[1] + l.n[1] * TICK); x.moveTo(...s); x.lineTo(mid[0] - u[0] * gap * d, mid[1] - u[1] * gap * d); }
        x.stroke(); x.font = "600 13px system-ui, sans-serif"; x.lineWidth = 4; x.strokeStyle = bg; x.fillStyle = colour; const at = upright ? [0, 0] : mid; if (upright) { x.translate(...mid); x.rotate(-Math.PI / 2); } x.strokeText(text, ...at); x.fillText(text, ...at); x.restore();   // an upright measure is read from the right, as on the print
      } });
  }
}
