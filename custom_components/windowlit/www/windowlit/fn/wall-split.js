/* A wall cut in two, with its doors and windows. Only counts, and what it is given is never changed. A cut through a door is refused, with the nearest places on both sides
   of it, so that whoever asks can say why or move the cut. Straight and round walls are the same here: lengths go along the wall (round-wall.js). */
import { arcOf, cut, lengthOf, nearest, openingAt, pointAt, reach, roomCut } from "./round-wall.js";

/** EDGE: the least wall beside a door, as planbuild.js keeps it. LEAST: the shortest wall that a cut may leave. */
const EDGE = 0.05, LEAST = 0.1, FINE = 0.006, r3 = (v) => Math.round(v * 1000) / 1000 + 0;

/** The stretches of a wall where it cannot be cut: [{ from, to, openings: [id] }] in metres from its start, in order. Those that leave no place between them are one. */
export function closedTo(wall, openings) {
  const out = [];
  for (const [from, to, id] of openings.filter((o) => o.wall === wall.id).map((o) => { const { s0, s1 } = openingAt(wall, o); return [s0 - EDGE, s1 + EDGE, o.id]; }).sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1]; if (last && from < last.to - 0.001) { last.to = Math.max(last.to, to); last.openings.push(id); } else out.push({ from, to, openings: [id] });
  }
  return out;
}
/** Cuts wall id at metres from its start. s = { walls, openings }, and rooms when those along a round wall are to get a corner in the cut. newId: the id of the second part, which goes from the cut to the old end.
    { ok: true, walls, openings, rooms, made, at }, or { ok: false, why, openings: [id], near: [place, …] } and then nothing is done:
      none: there is no such wall     short: a part would be shorter than 0.1 m     opening: a door or a window is there; near has the closest places before and after it where the wall can be cut */
export function splitWall(s, id, at, newId) {
  const w = s.walls.find((x) => x.id === id), no = (why, openings = [], near = []) => ({ ok: false, why, openings, near }); if (!w || !Number.isFinite(at)) return no("none");
  const L = lengthOf(w), fits = (v) => v >= LEAST - 1e-6 && v <= L - LEAST + 1e-6; if (!fits(at)) return no("short");
  const hit = closedTo(w, s.openings).find((x) => at > x.from + FINE && at < x.to - FINE); if (hit) return no("opening", hit.openings, [hit.from, hit.to].filter(fits).map(r3));
  // A length that is locked is that of the whole wall. What a side of the wall is painted with goes with both parts.
  const parts = cut(w, at).map((x, i) => { const { locked, ...y } = x; return { ...structuredClone(y), id: i ? newId : id }; });
  const openings = s.openings.map((o) => {
    if (o.wall !== id) return o; const part = parts[o.pos > at ? 1 : 0], room = reach(part, o.width), pos = nearest(part, pointAt(w, o.pos).p).s;   // the cut is in whole centimetres, so the door is found again by where it is
    return { ...o, wall: part.id, pos: r3(room ? Math.min(Math.max(pos, room[0]), room[1]) : pos) };
  });
  return { ok: true, walls: s.walls.flatMap((x) => (x === w ? parts : [x])), openings, ...(s.rooms ? { rooms: arcOf(w) ? s.rooms.map((r) => roomCut(r, w, parts[1].a, at)) : s.rooms } : {}), made: newId, at: r3(at) };
}
