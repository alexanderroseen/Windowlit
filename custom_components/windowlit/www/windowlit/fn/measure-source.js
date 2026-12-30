/* Where a measure in the drawing comes from: somebody measured it, somebody wrote it, it follows from the others, or it is still a guess. To pull a wall is not to measure.
   Goes on from measure-check.js, which counts what follows from what. Only counts: nothing here knows about the page, and what it is given is left alone.

   Three fields on a room, none of them in a drawing that has no guesses and no kept differences, so an old drawing is saved just as it was:
     size_from: "guess"                                      the size of the room was guessed when it was drawn, as from the areas in Home Assistant. Stays there: what is known now is counted each time,
                                                             so a measure that is taken away, or a step back, makes it a guess again. Another word than "guess" is kept and says nothing here.
     written: [{ what, corners, m }]                         what somebody wrote in the drawing tool, in the same form as measured. Counts for as long as the drawing has that measure.
     accepted: [{ what, corners, m, drawn, note }]           a difference between what is measured (m) and what is drawn that somebody chose to keep. Counts for as long as both are the same. */
import { checkHouse, checkRoom, drawnLength, readMeasured, same, withMeasure } from "./measure-check.js";
import { corners, insideSize } from "./room-inside.js";

export const GUESS = "guess", NOTE = 200;
const { abs, max } = Math, HOLDS = 0.011, r3 = (v) => Math.round(v * 1000) / 1000, floorOf = (x) => x.storey || 0;
export const isGuess = (r) => r?.size_from === GUESS;
export const hasGuess = (plan) => (plan.room || []).some(isGuess);
const wallsBy = (plan) => { const m = new Map(); for (const w of plan.wallList || []) m.set(floorOf(w), [...(m.get(floorOf(w)) || []), w]); return (r) => m.get(floorOf(r)) || []; };
/** The room still has the corners that x was written for. */
const fits = (r, x) => !Array.isArray(x.what) || x.corners === corners(r.p).length;

// ---------- what somebody wrote ----------
/** What is written on a room and still is so in the drawing. When the wall is pulled away it is a guess again. */
export function standing(r, walls) {
  return readMeasured({ measured: r.written }).filter((x) => { const now = fits(r, x) ? drawnLength(r, walls, x.what) : null; return now != null && abs(now - x.m) <= HOLDS; });
}
/** The room with what somebody has written noted, or the same room when its size was never a guess. r and walls: the drawing as it is afterwards. whats: "width", "depth" or two corners. */
export function noteWritten(r, walls, whats) {
  if (!isGuess(r)) return r; let list = standing(r, walls);
  for (const what of whats) { const m = drawnLength(r, walls, what); if (m != null) list = withMeasure({ p: r.p, measured: list }, what, m) || []; }
  const { written, ...rest } = r; return list.length ? { ...rest, written: list } : written ? rest : r;
}
/** The two corners of side i, or the width or the depth when the room is square. */
function sideName(r, walls, i) {
  const C = corners(r.p), N = C.length; if (N !== 4 || !insideSize(r.p, walls)) return [i, (i + 1) % N].sort((a, b) => a - b);
  return i % 2 === (abs(C[1][0] - C[0][0]) >= abs(C[1][1] - C[0][1]) ? 0 : 1) ? "width" : "depth";
}
/** The rooms after somebody wrote how long wall id is: noted on every room that has the wall as one whole side. The others say nothing about it. */
export function noteWall(rooms, walls, id) {
  const w = walls.find((x) => x.id === id), on = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02; if (!w) return rooms;
  const mine = walls.filter((x) => floorOf(x) === floorOf(w));
  return rooms.map((r) => {
    if (!isGuess(r) || floorOf(r) !== floorOf(w)) return r; const C = corners(r.p), i = C.findIndex((a, k) => { const b = C[(k + 1) % C.length]; return (on(a, w.a) && on(b, w.b)) || (on(a, w.b) && on(b, w.a)); });
    return i < 0 ? r : noteWritten(r, mine, [sideName(r, mine, i)]);
  });
}
/** The room after somebody wrote its corners: every side that got another length is written. */
export function noteCorners(before, r, walls) {
  if (!isGuess(r)) return r; const C = corners(r.p), B = corners(before.p), long = (P, i) => { const a = P[i], b = P[(i + 1) % P.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const whats = C.map((_, i) => i).filter((i) => C.length !== B.length || abs(long(C, i) - long(B, i)) > 0.004).map((i) => sideName(r, walls, i));
  return noteWritten(r, walls, whats.filter((w, i) => whats.findIndex((x) => same(x, w)) === i));
}

/** What a measure says about the room, by the name it has there: a side of a square room is its width or its depth. */
const nameOf = (r, walls, { what }) => { if (!Array.isArray(what)) return what; const N = corners(r.p).length, [i, j] = what; return (i + 1) % N === j ? sideName(r, walls, i) : (j + 1) % N === i ? sideName(r, walls, j) : what; };

// ---------- a difference that is kept ----------
const readAccepted = (r) => (Array.isArray(r?.accepted) ? r.accepted : []).filter((x) => x && typeof x === "object" && Number.isFinite(x.drawn) && readMeasured({ measured: [x] }).length);
/** The difference that is kept for one measure, { m, drawn, note }, or null when there is none or when the drawing or the measure is another one now. */
export function acceptedOf(r, walls, what) {
  const m = readMeasured(r).find((x) => same(x.what, what)), x = m && readAccepted(r).find((y) => same(y.what, what) && fits(r, y)); if (!x) return null;
  const now = drawnLength(r, walls, what); return now != null && abs(x.m - m.m) < 0.0006 && abs(x.drawn - now) < 0.0055 ? { m: x.m, drawn: x.drawn, note: typeof x.note === "string" ? x.note.slice(0, NOTE) : "" } : null;
}
/** The room with a difference kept, and why, in somebody's own words. note = null takes it back. What does not hold any longer is cleared away. */
export function withAccepted(r, walls, what, note) {
  const list = readAccepted(r).filter((x) => !same(x.what, what) && acceptedOf(r, walls, x.what)), m = readMeasured(r).find((x) => same(x.what, what)), drawn = m && drawnLength(r, walls, what);
  if (note != null && drawn != null) { const text = String(note).replace(/\s+/g, " ").trim().slice(0, NOTE); list.push({ ...m, drawn, ...(text ? { note: text } : {}) }); }
  const { accepted, ...rest } = r; return list.length ? { ...rest, accepted: list } : rest;
}

// ---------- the whole drawing ----------
/** Where every measure of the rooms comes from, or null when nothing in the drawing was guessed.
    rooms: [{ id, guessed: ["width", …], spans: [{ what, m, state }] }] · state: "measured" with a tape · "written" · "follows" from others that are known · "guessed" · "drawn": by hand, nobody has said that it is a guess
    all, left: how many measures there are in the rooms that were guessed, and how many still are guesses.
    next: { room, what, m, why, settles } or null when none is left. why: as in checkHouse, or "draw": it is measured, but the drawing has not been changed to it. */
export function sources(plan) {
  if (!hasGuess(plan)) return null;
  const at = wallsBy(plan), off = [];
  const known = (all) => ({ ...plan, room: plan.room.map((r) => {
    const W = at(r), mine = readMeasured(r), own = standing(r, W).filter((x) => !mine.some((y) => same(x.what, y.what))); if (!mine.length && !own.length) return r;
    const wrong = all ? [] : (checkRoom(r, W)?.items || []).filter((i) => !i.ok); apart ||= wrong.length > 0; for (const i of wrong) if (!acceptedOf(r, W, i.what)) off.push({ room: r.id, what: i.what, m: i.drawn, why: "draw", settles: 0 });
    return { ...r, measured: [...mine.filter((x) => !wrong.some((i) => same(i.what, x.what))), ...own] };   // a measure that the drawing does not have says nothing about the rooms beside it, as they are drawn
  }) });
  let apart = false; const drawn = checkHouse(known(false)), told = apart ? checkHouse(known(true)) : drawn, byId = new Map(plan.room.map((r) => [r.id, r]));
  const rooms = drawn.rooms.map(({ id, spans }) => {
    const r = byId.get(id), W = at(r), has = (list, what) => list.some((x) => fits(r, x) && same(nameOf(r, W, x), what)), tape = readMeasured(r);
    const S = spans.map(({ what, m, state }) => ({ what, m, state: has(tape, what) ? "measured" : state === "guessed" ? (isGuess(r) ? "guessed" : "drawn") : state === "measured" ? "written" : state }));
    return { id, guessed: S.filter((x) => x.state === "guessed").map((x) => x.what), spans: S };
  });
  const mine = rooms.filter((x) => isGuess(byId.get(x.id))), open = mine.flatMap((x) => x.spans.filter((s) => s.state === "guessed").map((s) => ({ room: x.id, what: s.what, m: s.m }))), all = mine.reduce((n, x) => n + x.spans.length, 0);
  const isOpen = (n) => open.some((o) => o.room === n.room && same(o.what, n.what)), n = told.next; let next = null;
  if (n?.why === "disagree") next = n; else if (n?.why === "most" && isOpen(n)) next = n;
  else {   // what is left was known already if the drawing had been changed to what is measured
    const still = open.filter((o) => told.rooms.find((x) => x.id === o.room).spans.find((s) => same(s.what, o.what)).state === "guessed");
    next = still.length ? { ...still.reduce((a, b) => (b.m > a.m ? b : a)), why: "most", settles: 1 } : off[0] || null;
  }
  return { rooms, all, left: open.length, share: all ? r3(max(0, all - open.length) / all) : null, next };
}
