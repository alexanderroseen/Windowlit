/* Doors that hit something and passages that are too narrow, as rows for the list Check the drawing (plan-review.js) and as small marks in the drawing.
   What is in the way is counted in room-to-move.js. Only counts: nothing here knows about the page, and what it is given is left alone.

   source(itemsOf, types) → what plan-review.js asks (home.clash): hits(plan), and free(plan, opening): a door as it could be hung instead hits nothing.
   clashes(c) adds the rows. A row also has hit: what room-to-move.js said, and seen: the drawing it was counted for.
   texts(rows, plan, …) → the marks for label-order.js. A mark goes to the first free place round what it is about, so it never lies on a chosen measure or on the name of a room. */
import { roomToMove } from "./room-to-move.js";
import { advice, byDoor } from "./drawer-clearance.js";
import { say } from "./lang.js";
import { arcOf, openingAt } from "./wall-arc.js";

export const CLASHES = new Set(["swing", "passage"]);
/** In metres: a passage under TIGHT is probably a mistake, a wider one may be meant. The mark is SIZE pixels wide, and a finger may miss it by a little. */
const TIGHT = 0.6, SIZE = 24, { hypot, cos, sin, max, round, PI } = Math;
const level = (x) => x.storey || 0, isItem = (x) => !!x?.m, cm = (h) => round(h.width * 100);

export function source(itemsOf, types) {
  let was = null, items = null; const of = (p) => { if (was !== p) { items = itemsOf(p); was = p; } return items; };
  return {
    items: of, hits: (p) => byDoor(roomToMove({ ...p, furniture: of(p) }, types)),
    free(p, o) {
      const w = p.wallList.find((x) => x.id === o.wall), L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, at = arcOf(w) ? openingAt(w, o).p : [0, 1].map((k) => w.a[k] + (w.b[k] - w.a[k]) * o.pos / L);
      const near = of(p).filter((f) => isItem(f) && hypot(f.x - at[0], f.z - at[1]) < 2 * o.width + hypot(f.m[0], f.m[1]) / 200); return !roomToMove({ ...p, room: [], openings: [o], furniture: near }, types).length;
    },
  };
}

/** The door and its wall, or the room, as they were when the row was counted. */
function seenIn(plan, h) {
  if (h.kind === "passage") { const r = plan.room.find((x) => x.id === h.room.id); return r ? JSON.stringify(r.p) : ""; }
  const o = plan.openings.find((x) => x.id === h.door.id), w = o && plan.wallList.find((x) => x.id === o.wall); return w ? JSON.stringify([o.pos, o.width, o.out, o.handle || "", w.a, w.b, ...(w.arc ? [w.arc] : [])]) : "";
}
/** The mark belongs to the drawing as it is: false while the door or the room is being moved, until it is counted again. */
export const holds = (row, plan) => !!row.seen && row.seen === seenIn(plan, row.hit);
/** The middle of what a leaf sweeps, or of the gap. */
export const middleOf = (h) => (h.b ? [(h.a[0] + h.b[0]) / 2, (h.a[1] + h.b[1]) / 2] : [0, 1].map((k) => h.a[k] + h.width * 0.42 * (h.u[k] + h.n[k])));

/** c: what build() in plan-review.js hands to each of its parts. */
export function clashes(c) {
  const { clash } = c.home, { p } = c; if (!clash) return; const put = (o, x) => ({ ...p, openings: p.openings.map((q) => (q === o ? x : q)) });
  for (const h of clash.hits(p)) {
    const things = (h.items || h.between).filter(isItem), ids = [...new Set(things.map((x) => x.id).filter((x) => x != null).map(String))].sort(), more = { storey: h.storey, at: middleOf(h), items: ids, hit: h, seen: seenIn(p, h) };
    if (h.kind === "swing") {
      const o = p.openings.find((x) => x.id === h.door.id), acts = {}; if (!o) continue;
      const other = { ...o, out: o.out === -1 ? 1 : -1 }; if (clash.free(p, other)) acts.turn = [say("Let it open the other way"), () => put(o, other)];
      if (o.handle !== "none") { const { handle, ...rest } = o, hung = handle === "start" ? rest : { ...rest, handle: "start" }; if (clash.free(p, hung)) acts.rehang = [say("Hang it on the other side"), () => put(o, hung)]; }
      c.add("swing", "likely", `${o.id}|${ids.join(",")}`, { ...more, walls: [o.wall], rooms: h.room ? [h.room.id] : [], openings: [o.id], text: advice(h) }, acts);
    } else {
      const walls = h.between.filter((x) => x && !isItem(x) && x.id != null).map((x) => String(x.id)), text = things.length ? advice(h) : say("The way through {a} is only {n} cm wide.", { a: c.room(h.room), n: cm(h) });
      c.add("passage", h.width < TIGHT ? "likely" : "maybe", `${h.room.id}|${[...walls, ...ids].sort().join(",")}|${cm(h)}`, { ...more, line: [h.a, h.b], walls, rooms: [h.room.id], openings: h.doors.map((x) => x.id), text });
    }
  }
}

/** The places a mark may have, from the one it belongs to and outwards, in pixels. */
const RINGS = [[0, 0], ...[26, 40, 54, 72, 92].flatMap((r, i) => Array.from({ length: 12 + 4 * i }, (_, k) => [r * cos(k * 2 * PI / (12 + 4 * i)), r * sin(k * 2 * PI / (12 + 4 * i))]))];
/** The marks of one floor for label-order.js. toSk: from metres to pixels. rows: those of the list that nobody has said are meant. at(row, x, y) is told where each of them came to stand. */
export function texts(rows, plan, storey, toSk, at = () => {}) {
  return rows.filter((r) => CLASHES.has(r.sort) && level(r) === storey && holds(r, plan)).map((row) => {
    const [x, y] = toSk(row.at); return { kind: "clash", mark: true, text: "!", row, near: [x, y], w: SIZE + 2, h: SIZE + 2, spots: RINGS.map(([a, b]) => [x + a, y + b]), draw: (c, a, b, chosen) => { at(row, a, b); paint(c, a, b, [x, y], chosen); } };
  });
}
/** Dark on light with a light edge, so it is seen on any ground, and a sign in it, so that it does not hang on the colour. A mark that had to go aside has a line to its place. c: a canvas. */
function paint(c, a, b, from, chosen) {
  c.save(); c.setLineDash([]);
  if (hypot(a - from[0], b - from[1]) > SIZE / 2) for (const [colour, width] of [["#101820", 4], ["#ffd166", 2]]) { c.strokeStyle = colour; c.lineWidth = width; c.beginPath(); c.moveTo(...from); c.lineTo(a, b); c.stroke(); }
  c.beginPath(); c.arc(a, b, SIZE / 2 - 1, 0, 7); c.fillStyle = chosen ? "#fff" : "#ffd166"; c.fill(); c.strokeStyle = "#101820"; c.lineWidth = chosen ? 4 : 2; c.stroke();
  c.font = "800 16px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#101820"; c.fillText("!", a, b + 1); c.restore();
}
/** The mark under a finger at x, y, the nearest one. marks: [{ row, x, y }]. */
export function markAt(marks, x, y, finger) {
  const l = (marks || []).map((m) => ({ ...m, d: hypot(m.x - x, m.y - y) })).filter((m) => m.d <= max(SIZE / 2 + 2, finger ? 22 : 0)).sort((p, q) => p.d - q.d); return l.length ? l[0].row : null;
}
