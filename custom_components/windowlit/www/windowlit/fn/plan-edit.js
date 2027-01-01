/* A change of a part of the drawing, written as JSON by an assistant: edit(plan, answer, home). "Make the kitchen 30 cm wider" is one line, and every other number in the house is left alone.
   What is in an answer is data. A word that is not known here is refused and never guessed at, and nothing in it can reach anything but the drawing.
     { "drawing": the word from plan-home-text.js, "changes": [{ "do": "size_room", "room": "Kitchen", "width": 3.9, "moves": "right" }, …] }
   The changes are made in their order, all of them or none. The answer has the same form as in wall-many.js and measure-choice.js:
     { ok: true, walls, rooms, openings, follows, sizes, breaks, mends }, and here also plan: the whole new drawing, steps: [{ n, was, now }] the drawing before and after each change,
       apart: walls on another floor that stood in line and stay, fresh: what is new in Check the drawing, news: rooms that get or keep an area by their name
     { ok: false, why, walls, rooms, openings, faults: [{ n, why, text, walls, rooms, openings }] }, one for every change that cannot be done. n is 0 when it is about the whole answer
   Walls are moved by wall-many.js, rooms sized by measure-choice.js, walls cut by wall-split.js and the result is looked through by plan-review.js. Only counts: what it is given is never changed, so Undo is the drawing that was. */
import { read } from "./plan-check.js";
import { LIMIT, OPENING_STD, inside, normPlan } from "./planbuild.js";
import { corners } from "./room-inside.js";
import { cornerName, drawnLength, withMeasure } from "./measure-check.js";
import { choices, differences } from "./measure-choice.js";
import { move, no } from "./wall-many.js";
import { lineOf } from "./wall-slide.js";
import { closedTo, splitWall } from "./wall-split.js";
import { arcOf, lengthOf } from "./round-wall.js";
import { bodyIn, ceilingOf } from "./storey-heights.js";
import { inTheWay } from "./tall-windows.js";
import { doorLik } from "./opening-type.js";
import { betweenRooms } from "./opening-styles.js";
import { fillsHere, openingHere, windowHere } from "./land-sizes.js";
import { areasBefore, chooseArea, linkedPlan, settleAreas } from "./room-areas.js";
import { review } from "./plan-review.js";

const { abs, max, min, sign } = Math, r2 = (v) => Math.round(v * 100) / 100 + 0, r3 = (v) => Math.round(v * 1000) / 1000 + 0, level = (x) => x.storey || 0, text = JSON.stringify, obj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
export const MOST = 50;
/** The ways on the page, as in the file: x to the right, y down. */
const WAYS = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] }, SIDE = { right: "right", left: "left", lower: "down", upper: "up" };
export const TYPES = { door: "door", window: "windowPane", sliding_door: "slidingDoor", garage_door: "garageDoor", glazing: "glazing", passage: "door" };
const NOTE = /^(note|reason|why|comment)$/i, plain = (s) => String(s).normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
/** The fields of every change. */
export const FIELDS = {
  size_room: ["room", "floor", "width", "depth", "side", "length", "wider", "deeper", "longer", "moves"], move_wall: ["wall", "by", "towards"], split_wall: ["wall", "at"],
  add_opening: ["wall", "type", "pos", "width", "height", "sill"], change_opening: ["opening", "wall", "pos", "by", "towards", "width", "height", "sill"], remove_opening: ["opening"],
  name_room: ["room", "floor", "name"], area_of_room: ["room", "floor", "area"], ceiling_height: ["height", "room", "floor", "building"],
};

// ---------- why not. The words are the ones of the drawing tool where it has some ----------
const WHY = {
  along: "Other walls hold these walls, so they can only go sideways.", locked: "The length is locked: {a}. Unlock it first.", short: "Too short or turned round: {a}.", opening: "No room in the wall for: {a}.", room: "Too small or too narrow: {b}.",
  open: "A side would have no wall: {b}.", overlap: "The rooms would lie on each other: {b}.", loose: "Walls would come loose: {a}.", cross: "Would go through another wall or end up in another room: {a}.", covers: "Would lie on another wall: {a}.", far: "That is outside the drawing.",
  range: "The distance has to be a number of metres.", across: "A measure from corner to corner is not decided by one wall. Change the width or the depth.", nowall: "There is no whole wall on that side.", shape: "The room would not get the measure that way.",
};
class Stop { constructor(why, note, more = {}) { this.fault = { ...no(why, more), text: note }; } }
const stop = (why, s, v = {}, more = {}) => { throw new Stop(why, [s, v], more); };
/** An answer that says no from one of the other files. */
const refuse = (x) => stop(x.why, WHY[x.why] || "The change cannot be made.", { a: x.why === "opening" ? { openings: x.openings } : { walls: x.walls }, b: { rooms: x.rooms } }, { walls: x.walls, rooms: x.rooms, openings: x.openings });

/** A fault as a sentence. say: lang.js for the person, english() of plan-check.js for the assistant, who has the ids and not the numbers. nameOf(plan, opening), number(v): only for the person. */
export function sentence([s, v = {}], plan, say, { nameOf = null, number = String } = {}) {
  const of = (list, id) => (list || []).find((x) => x.id === id), kind = (o) => Object.keys(TYPES).find((k) => TYPES[k] === o?.type) || "opening";
  const one = { walls: (id) => say("wall {n}", { n: nameOf ? plan.wallList.findIndex((w) => w.id === id) + 1 : id }), rooms: (id) => (nameOf ? of(plan.room, id)?.nameLabel || say("a room without a name") : say("room {a} ({b})", { a: id, b: text(of(plan.room, id)?.nameLabel || "") })), openings: (id) => (nameOf && of(plan.openings, id) ? nameOf(plan, of(plan.openings, id)) : `${kind(of(plan.openings, id))} ${id}`) };
  const value = (x) => (typeof x === "number" ? number(x) : Array.isArray(x) ? sentence(x, plan, say, { nameOf, number }) : obj(x) ? Object.entries(x).flatMap(([k, ids]) => ids.map(one[k])).join(", ") : String(x));
  return say(s, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, value(x)])));
}

// ---------- what a change is about ----------
const short = (v) => { const s = typeof v === "string" ? v : text(v) ?? String(v); return s.length > 60 ? s.slice(0, 59) + "…" : s; };
/** A number in metres. A length as text, or in centimetres, is refused: a guess here would be a wrong wall. */
function metres(c, field, low, high, { needed = false } = {}) {
  const v = c[field]; if (v == null) return needed ? stop("missing", "{a} is missing.", { a: field }) : null;
  if (typeof v !== "number" || !Number.isFinite(v)) stop("number", "{a} is {b}. It has to be a number of metres, such as 0.3 for 30 cm.", { a: field, b: short(v) });
  if (v < low || v > high) stop("number", "{a} is {b}. It has to be between {c} and {d} metres.", { a: field, b: v, c: low, d: high }); return v;
}
function word(c, field, list) { const v = c[field]; if (v == null) return null; return list.includes(v) ? v : stop("word", "{a} is {b}. It has to be one of: {c}.", { a: field, b: short(v), c: list.join(", ") }); }
const which = (list, name, what) => stop("many", "{a} can be more than one: {b}. Use its id.", { a: Array.isArray(name) ? name : short(name), b: { [what]: list.map((x) => x.id) } }, { [what]: list.map((x) => x.id) });
/** The one that is meant, by its id or its name. first: the drawing that the assistant has seen, so that two rooms can change names with each other. */
function find(lists, ref, what, nameOf, missing) {
  if (ref == null) stop("missing", "{a} is missing.", { a: missing }); if (typeof ref !== "string" || !ref.trim()) stop("unknown", "There is no {a} {b}.", { a: missing, b: short(ref) });
  for (const list of lists) { const hit = list.filter((x) => x.id === ref || plain(nameOf(x) || "") === plain(ref)); if (hit.length > 1) which(hit, ref, what); if (hit.length) return hit[0].id; }
  return stop("unknown", "There is no {a} {b}.", { a: missing, b: short(ref) });
}
function roomOf(s, c) {
  const floor = c.floor; if (floor != null && !Number.isInteger(floor)) stop("number", "{a} is {b}. It has to be a whole number.", { a: "floor", b: short(floor) });
  const on = (l) => (floor == null ? l : l.filter((r) => level(r) === floor)), id = find([on(s.first.room), on(s.plan.room)], c.room, "rooms", (r) => r.nameLabel, "room"); return s.plan.room.find((r) => r.id === id);
}
/** A wall by its id, or as { room, side }: the wall along that side of a room. */
function wallOf(s, c) {
  const { wallList } = s.plan; let id = null;
  if (obj(c.wall)) {
    const odd = Object.keys(c.wall).find((k) => !["room", "side", "floor"].includes(k)); if (odd) stop("field", "{a} is not a field of {b}. It can have: {c}.", { a: short(odd), b: "wall", c: "room, side, floor" });
    const r = roomOf(s, c.wall), way = word(c.wall, "side", Object.keys(WAYS)) || stop("missing", "{a} is missing.", { a: "side" }), C = corners(r.p), W = wallList.filter((w) => level(w) === level(r)), turn = sign(C.reduce((n, a, i) => { const b = C[(i + 1) % C.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0)) || 1;
    const on = C.flatMap((a, i) => { const b = C[(i + 1) % C.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / L * turn, -(b[0] - a[0]) / L * turn]; return n[0] * WAYS[way][0] + n[1] * WAYS[way][1] > 0.75 ? [[a, b]] : []; });
    const ids = on.map(([a, b]) => W.find((w) => !arcOf(w) && (({ on: at }) => at(a) && at(b))(lineOf(W, w.id)))?.id), lines = ids.filter((x, i) => x && !ids.slice(0, i).some((y) => y && lineOf(W, y).ids.has(x))); if (lines.length > 1) which(lines.map((x) => ({ id: x })), ["{a} of {b}", { a: way, b: r.nameLabel || r.id }], "walls");
    if (!lines.length) refuse(no("nowall")); id = lines[0];
  } else id = find([wallList], c.wall, "walls", () => "", "wall");
  return wallList.find((w) => w.id === id);
}
const openingOf = (s, c) => { const id = find([s.plan.openings], c.opening, "openings", (o) => s.home.nameOf?.(s.plan, o), "opening"); return s.plan.openings.find((o) => o.id === id); };

// ---------- the changes. Each gives what is new in the drawing ----------
const parts = (p) => ({ walls: p.wallList, rooms: p.room, openings: p.openings }), put = (x) => ({ wallList: x.walls, room: x.rooms, openings: x.openings });
const byId = (list, x) => list.map((q) => (q.id === x.id ? x : q)), direct = (w, way) => { const L = lengthOf(w), d = WAYS[way]; return ((w.b[0] - w.a[0]) * d[0] + (w.b[1] - w.a[1]) * d[1]) / L; };
/** How far and which way: by is more than 0, so that the way is only said once. */
function distance(c) { const by = metres(c, "by", 0.01, 20, { needed: true }), way = word(c, "towards", Object.keys(WAYS)); return way ? [by, way] : stop("missing", "{a} is missing.", { a: "towards" }); }

/** Which measure of the room, and what it is to be: { what, to }. */
function measure(r, W, c) {
  const has = ["width", "depth", "length", "wider", "deeper", "longer"].filter((k) => c[k] != null); if (has.length !== 1) stop("measure", "Give one measure in each change: width, depth, wider or deeper, or side with length or longer.");
  const [k] = has, side = k === "length" || k === "longer"; let what = /wid/.test(k) ? "width" : "depth"; const C = corners(r.p), N = C.length, names = C.map((_, i) => cornerName(i));
  if (side) { const at = typeof c.side === "string" ? c.side.toUpperCase().split("-").map((q) => names.indexOf(q.trim())) : []; if (at.length !== 2 || at.some((i) => i < 0) || at[0] === at[1]) stop("side", "{a} is {b}. It has to be two corners of the room, such as A-B. It has the corners {c}.", { a: "side", b: short(c.side), c: names.join(", ") }); what = at.sort((a, b) => a - b); }
  else if (c.side != null) stop("side", "A side goes with length or longer.");
  if (!side && N !== 4) stop("side", "The room has {n} corners, so it has no one width or depth. Give a side, such as A-B, and its length.", { n: N });
  const now = drawnLength(r, W, what); if (now == null) stop("shape", "There is no room between the walls to measure."); const more = /er$/.test(k), v = metres(c, k, more ? -20 : 0.3, more ? 20 : 100), to = more ? now + v : v;
  if (to < 0.3) stop("number", "The measure would be {a} m. It has to be at least {b} m.", { a: r2(to), b: 0.3 }); return { what, to };
}
/** An assistant never changes a round wall, not even as the neighbour of a wall that it moves. */
const roundStays = (s, x) => { const old = new Map(s.plan.wallList.map((w) => [w.id, w])), hit = x.walls.filter((w) => arcOf(w) && old.get(w.id) && ["a", "b"].some((k) => abs(w[k][0] - old.get(w.id)[k][0]) + abs(w[k][1] - old.get(w.id)[k][1]) > 1e-6)); if (hit.length) stop("round", "A round wall would change: {a}. Do it in the drawing.", { a: { walls: hit.map((w) => w.id) } }, { walls: hit.map((w) => w.id) }); };
const DO = {
  size_room(s, c) {
    const r = roomOf(s, c), P = parts(s.plan), W = P.walls.filter((w) => level(w) === level(r)), { what, to } = measure(r, W, c), moves = word(c, "moves", Object.keys(WAYS)), now = drawnLength(r, W, what), need = to - now; if (abs(need) < 0.0006) return {};
    // The measure is put on the room as if somebody had measured it, and measure-choice.js gives the answers: the wall on one side or on the other.
    const asked = (m) => choices({ ...P, rooms: byId(P.rooms, { ...r, accepted: undefined, measured: withMeasure({ p: r.p, measured: [] }, what, m) }) }, r.id, what)?.answers.slice(0, 2);
    let two = asked(to); if (!two) two = asked(now + 0.5).map((a) => (a.wall ? { ...move(P, [a.wall], a.by.map((v) => v * need / 0.5)), side: a.side, wall: a.wall } : a));   // so little that it would do for somebody with a tape
    if (two.every((a) => a.why === "across")) refuse(two[0]); const mine = moves ? two.filter((a) => SIDE[a.side] === moves) : two; if (!mine.length) stop("moves", "The wall that moves has to be one of: {a}.", { a: two.map((a) => SIDE[a.side]).join(", ") });
    const can = mine.filter((a) => a.ok); if (!can.length) refuse(mine[0]); if (can.length > 1) stop("moves", "Two walls can move: {a}. Say which with moves.", { a: can.map((a) => SIDE[a.side]).join(", ") }, { walls: can.map((a) => a.wall), rooms: [r.id] });
    const [x] = can, rooms = x.rooms.map((q) => { if (q.id !== r.id) return q; const { measured, accepted, ...rest } = q; return { ...rest, ...(r.measured ? { measured: r.measured } : {}), ...(r.accepted ? { accepted: r.accepted } : {}) }; });
    // sized says what it became: walls stand on the millimetre, so it is what was asked for. Where the walls lean it can be a few millimetres from it
    const got = drawnLength(rooms.find((q) => q.id === r.id), x.walls.filter((w) => level(w) === level(r)), what); if (!(abs(got - to) <= 0.0101)) refuse(no("shape", { rooms: [r.id] })); s.sized.push({ id: r.id, what, from: now, to: r3(got) }); s.apart.push(...(x.apart || [])); roundStays(s, x); return put({ ...x, rooms });
  },
  move_wall(s, c) {
    const w = wallOf(s, c), [by, way] = distance(c); if (arcOf(w)) stop("round", "A round wall cannot be moved here. Move it in the drawing."); const n = [-(w.b[1] - w.a[1]) / lengthOf(w), (w.b[0] - w.a[0]) / lengthOf(w)], lean = n[0] * WAYS[way][0] + n[1] * WAYS[way][1];
    const x = move(parts(s.plan), [w.id], abs(lean) > 0.5 ? n.map((v) => v * by * sign(lean)) : WAYS[way].map((v) => v * by)); if (x.ok) roundStays(s, x); return x.ok ? put(x) : refuse(x);   // a wall that leans goes its whole way sideways, and not only the part of it that is to the right
  },
  split_wall(s, c) {
    const w = wallOf(s, c), at = metres(c, "at", 0, 200, { needed: true }); if (s.plan.wallList.length >= LIMIT.wallList) stop("many", "At most {n} walls.", { n: LIMIT.wallList });
    const x = splitWall(parts(s.plan), w.id, at, fresh("v", [...s.first.wallList, ...s.plan.wallList])); if (x.ok) return { wallList: x.walls, openings: x.openings, room: x.rooms };
    return x.why === "opening" ? stop("opening", x.near.length ? "{a} is there. The wall can be cut at: {b}." : "{a} is there, and the wall has no place beside it to cut.", { a: { openings: x.openings }, b: x.near.join(", ") }, { openings: x.openings, walls: [w.id] }) : stop("short", "The wall is {a} m long, and each part has to be at least {b} m.", { a: r2(lengthOf(w)), b: 0.1 }, { walls: [w.id] });
  },
  add_opening(s, c) {
    const w = wallOf(s, c), type = word(c, "type", Object.keys(TYPES)) || stop("missing", "{a} is missing.", { a: "type" }), std = OPENING_STD[TYPES[type]]; if (s.plan.openings.length >= LIMIT.openings) stop("many", "At most {n} doors and windows.", { n: LIMIT.openings });
    const own = sizes(c), pos = metres(c, "pos", 0, 200, { needed: true }), here = !(own.width && own.height) && fillsHere(s.home) ? (type === "door" ? openingHere(s.home, "door", std, betweenRooms(s.plan, w, pos)) : type === "window" ? windowHere(s.home, std) : null) : null, guess = !!here && (type === "door" || Math.min(pos, lengthOf(w) - pos) >= (own.width || here.width) / 2 + 0.05);   // without a size a door or a window gets the usual one of the country, as in a whole drawing (plan-check.js)
    return stand(s, { id: fresh("o", [...s.first.openings, ...s.plan.openings]), wall: w.id, type: TYPES[type], ...(guess ? here : std), ...own, pos, out: 1, ent: null, ...(guess ? { size_from: "guess", written: ["width", "height", ...(type === "window" ? ["sill"] : []), "pos"].filter((k) => k === "pos" || own[k] != null).map((what) => ({ what, m: what === "pos" ? pos : own[what] })) } : {}), ...(type === "passage" ? { passage: "wall" } : {}) });
  },
  change_opening(s, c) {
    const o = openingOf(s, c), w = c.wall == null ? s.plan.wallList.find((q) => q.id === o.wall) : wallOf(s, c), more = { wall: w.id, ...sizes(c) }; if (c.pos != null && c.by != null) stop("measure", "Give either pos, or by and towards."); if (c.pos != null) more.pos = metres(c, "pos", 0, 200);
    else if (c.by != null || c.towards != null) { const [by, way] = distance(c), k = direct(w, way); if (abs(k) < 0.7 || arcOf(w)) stop("along", "The wall does not go that way. Give pos instead."); more.pos = r3(o.pos + by * sign(k)); }
    if (w.id !== o.wall && more.pos == null) stop("missing", "{a} is missing.", { a: "pos" }); if (Object.keys(more).length === 1) stop("missing", "Nothing is to be changed. Give at least one of: {a}.", { a: "pos, by, width, height, sill" }); return stand(s, { ...o, ...more });
  },
  remove_opening(s, c) { const o = openingOf(s, c); return { openings: s.plan.openings.filter((x) => x !== o) }; },
  name_room(s, c) {
    const r = roomOf(s, c); if (typeof c.name !== "string" || !c.name.trim()) stop("missing", "{a} is missing.", { a: "name" }); const name = c.name.replace(/[\s\p{Cc}]+/gu, " ").trim(); if (name.length > LIMIT.nameLabel) stop("long", "The name is longer than {n} letters.", { n: LIMIT.nameLabel });
    return { room: byId(s.plan.room, { ...r, nameLabel: name }) };
  },
  area_of_room(s, c) {
    const r = roomOf(s, c), A = Object.values(s.home.areas || {}).filter((a) => a?.area_id); if (!("area" in c)) stop("missing", "{a} is missing.", { a: "area" }); const x = { ...r };
    if (c.area === null) chooseArea(x, "");
    else {
      if (!A.length) stop("areas", "The areas of Home Assistant are not known here."); const hit = A.filter((a) => a.area_id === c.area || (typeof c.area === "string" && plain(a.name || "") === plain(c.area))); if (hit.length !== 1) stop(hit.length ? "many" : "unknown", hit.length ? "{a} can be more than one area. Use its area_id." : "There is no area {a} in Home Assistant.", { a: short(c.area) });
      const other = linkedPlan(s.plan, s.home.areas).room.find((q) => q.id !== r.id && q.area_id === hit[0].area_id); if (other) stop("taken", "The area is already linked to {a}.", { a: { rooms: [other.id] } }, { rooms: [other.id] }); chooseArea(x, hit[0].area_id);
    }
    return { room: byId(s.plan.room, x) };
  },
  ceiling_height(s, c) {
    const v = metres(c, "height", 2, 5, { needed: true }), p = s.plan; let next;
    if (c.room != null) next = { ...p, room: byId(p.room, { ...roomOf(s, c), ceilHeight: v }) };
    else {
      const K = p.bodyList || [], ids = K.map((k) => k.id), k = c.building != null ? K.find((q) => q.id === c.building) : K[0]; if (c.building == null && K.length > 1) stop("many", "There are {n} buildings. Say which with building: {a}.", { n: K.length, a: ids.join(", ") });
      if (c.building != null && !k) stop("unknown", "There is no {a} {b}.", { a: "building", b: short(c.building) }); if (c.floor != null || k?.ceilings?.some(Number.isFinite)) stop("many", "The floors of the building have ceilings of their own. Say which room.");
      next = !k || k.id === "k1" ? { ...p, ceilHeight: v } : { ...p, bodyList: byId(K, { ...k, ceilHeight: v }) };
    }
    // Doors and windows under a lower ceiling get lower, as in the drawing tool. One that would go away is a no.
    const now = new Map(normPlan(next).openings.map((o) => [o.id, o])), gone = p.openings.filter((o) => !now.has(o.id)).map((o) => o.id); if (gone.length) stop("opening", "No room under the ceiling for: {a}.", { a: { openings: gone } }, { openings: gone });
    return { ...next, openings: p.openings.map((o) => (abs(now.get(o.id).height - o.height) > 0.0015 || abs(now.get(o.id).sill - (o.sill || 0)) > 0.0015 ? now.get(o.id) : o)) };
  },
};
const fresh = (pre, list) => { let i = new Set(list.map((x) => x.id)).size + 1; while (list.some((x) => x.id === pre + i)) i++; return pre + i; };
const sizes = (c) => Object.fromEntries([["width", 0.15, 6], ["height", 0.3, 12], ["sill", 0, 6]].map(([k, a, b]) => [k, metres(c, k, a, b)]).filter(([, v]) => v != null));
/** A door or a window where it is asked for, or no: it is never moved or made smaller to get room. planbuild.js says what fits. */
function stand(s, o) {
  const p = s.plan, w = p.wallList.find((q) => q.id === o.wall), rest = p.openings.filter((q) => q.id !== o.id), n = normPlan({ ...p, openings: [...rest, o] }).openings.find((q) => q.id === o.id), at = { walls: [w.id] };
  if (doorLik(o.type) && o.sill) stop("fits", "A door begins at the floor, so it has no sill."); const top = ceilingOf(bodyIn(p, w), level(w));
  if (!n) stop("opening", "It has no room in {a}, which is {b} m long.", { a: { walls: [w.id] }, b: r2(lengthOf(w)) }, at); const odd = ["width", "height", "sill", "pos"].find((k) => abs((n[k] || 0) - (o[k] || 0)) > 0.0055);
  if (/height|sill/.test(odd) && o.sill + o.height > top - 0.05) stop("fits", "It would go from {a} to {b} m above the floor, and the ceiling is at {c} m.", { a: r2(o.sill), b: r2(o.sill + o.height), c: r2(top) }, at);
  if (odd) stop("fits", odd === "pos" ? "It does not fit there: its middle can be {b} m from the start of the wall at the nearest." : "{a} is {c} m, and there is room for {b} m.", { a: odd, b: r2(n[odd] || 0), c: r2(o[odd] || 0) }, at);
  const hit = rest.filter((q) => q.wall === o.wall && abs(q.pos - o.pos) < (q.width + o.width) / 2 - 0.011); if (hit.length) { const [x] = closedTo(w, hit); stop("taken", "{a} is there already, {b} to {c} m from the start of the wall.", { a: { openings: hit.map((q) => q.id) }, b: r2(max(x.from, 0)), c: r2(min(x.to, lengthOf(w))) }, { ...at, openings: hit.map((q) => q.id) }); }
  if (inTheWay({ ...p, openings: [...rest, n] }, n)) stop("taken", "A window from the floor below goes up through that place.", {}, at);
  const kept = { ...n, id: o.id }; return { openings: p.openings.some((q) => q.id === o.id) ? byId(p.openings, kept) : [...p.openings, kept] };
}

// ---------- the answer ----------
/** A short word for what the assistant has seen, so that an answer is not used on another drawing: "30 cm wider" twice would be 60. */
export function stamp(seen) { let h = 0x811c9dc5; for (const ch of text(seen)) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193) >>> 0; return h.toString(36).padStart(7, "0"); }
/** What of a drawing the assistant is shown, and what a change can hang on. Nothing that is linked, so a light that is moved makes no answer old. */
export const seen = (p) => [p.ceilHeight, (p.bodyList || []).map((k) => [k.id, k.ceilHeight, k.ceilings]), (p.wallList || []).map((w) => [w.id, w.a, w.b, w.t, level(w), w.arc, w.locked === true]), (p.room || []).map((r) => [r.id, r.nameLabel, r.p, level(r), r.ceilHeight]), (p.openings || []).map((o) => [o.id, o.wall, o.type, o.pos, o.width, o.height, o.sill, o.passage])];

/** The changes in a text, or null when it is something else, as a whole drawing. { data } or { error: note }. */
export function readEdit(raw) {
  const x = typeof raw === "string" ? read(raw) : { data: raw }, d = x.data; if (!obj(d)) return null; const whole = ["walls", "wallList", "rooms"].some((k) => Array.isArray(d[k]));
  if (!("changes" in d)) return typeof d.drawing === "string" && whole ? { error: ["This is your home as it was copied, and not an answer. Give it to the assistant and ask for a change."] } : null;
  return whole ? { error: ["The answer has both a whole drawing and changes. It has to be one of them."] } : !Array.isArray(d.changes) || !d.changes.length ? { error: ["There are no changes in the answer."] } : { data: d };
}
/** What a change does to the areas, done after each one of them as after every change in the tool: a room that gets a new shape and then a new name is still the same room. Only the rooms that it is about are new. */
function settled(plan, was, home, links) {
  const room = plan.room.map((r) => ({ ...r })); links.push(...settleAreas({ ...plan, room }, home.areas, areasBefore(was, home.areas))); return { ...plan, room: room.map((r, i) => (text(r) === text(plan.room[i]) ? plan.room[i] : r)) };
}
/** Makes the changes. answer: the text, or what it held. home: { areas: those of Home Assistant, nameOf: (plan, opening) => its name in the drawing tool }. null: the text has no changes in it. */
export function edit(plan, answer, home = {}) {
  const x = readEdit(answer); if (!x) return null; const whole = (why, note) => ({ ...no(why), faults: [{ n: 0, ...no(why), text: note }] });
  if (x.error) return whole("text", x.error); const { changes, drawing } = x.data, first = { ...plan, wallList: plan?.wallList || [], room: plan?.room || [], openings: plan?.openings || [] };
  if (!first.wallList.length && !first.room.length) return whole("empty", ["There is no drawing to change yet."]); if (changes.length > MOST) return whole("many", ["There are {a} changes. At most {b} can be made at once.", { a: changes.length, b: MOST }]);
  if (drawing == null) return whole("old", ["The answer does not say which drawing it is for. The word after drawing has to be copied from my home."]); if (drawing !== stamp(seen(first))) return whole("old", ["The drawing has changed since it was copied, or the change is made already. Copy it again and ask once more."]);
  const s = { plan: first, first, home, sized: [], apart: [] }, faults = [], steps = [], links = [];
  changes.forEach((c, i) => {
    try {
      if (!obj(c)) stop("text", "It has to be an object with do."); const F = Object.hasOwn(FIELDS, c.do) ? FIELDS[c.do] : stop("word", "{a} is {b}. It has to be one of: {c}.", { a: "do", b: short(c.do), c: Object.keys(FIELDS).join(", ") });
      const odd = Object.keys(c).find((k) => k !== "do" && !F.includes(k) && !NOTE.test(k)); if (odd) stop("field", "{a} is not a field of {b}. It can have: {c}.", { a: short(odd), b: c.do, c: F.join(", ") });
      const was = s.plan; s.plan = settled({ ...was, ...DO[c.do](s, c) }, was, home, links); steps.push({ n: i + 1, do: c.do, was, now: s.plan });
    } catch (e) { if (!(e instanceof Stop)) throw e; faults.push({ n: i + 1, do: String(c?.do ?? ""), ...e.fault }); }
  });
  const all = (k) => [...new Set(faults.flatMap((f) => f[k]))], away = () => ({ ok: false, why: faults[0].why, walls: all("walls"), rooms: all("rooms"), openings: all("openings"), faults }); if (faults.length) return away();
  // What was said of a room last, when it is still so.
  const end = new Map(s.plan.room.map((r) => [r.id, r.area_id || null])), news = [...new Map(links.filter((x) => x.sort !== "saved").map((x) => [x.room.id, x])).values()].filter((x) => end.get(x.room.id) === (x.sort === "taken" ? null : x.area));
  if (text(parts(s.plan)) === text(parts(settled(first, first, home, []))) && s.plan.ceilHeight === first.ceilHeight && s.plan.bodyList === first.bodyList) return whole("same", ["Nothing would be changed: the drawing is so already."]);
  // Nothing is lost when it is saved, and nothing that Check the drawing calls wrong is there that was not there before.
  const saved = normPlan(s.plan), lost = (k, list) => { const have = new Set(list.map((q) => q.id)); return s.plan[k].filter((q) => !have.has(q.id)).map((q) => q.id); }, bad = { walls: lost("wallList", saved.wallList), rooms: lost("room", saved.room), openings: lost("openings", saved.openings) }, had = new Set(review(first, {}, { all: true }).map((r) => r.key)), rows = review(s.plan).filter((r) => !had.has(r.key));
  for (const r of rows) if (["outside", "double", "overlap"].includes(r.sort)) for (const k of ["walls", "rooms", "openings"]) bad[k].push(...r[k]);
  if (bad.walls.length || bad.rooms.length || bad.openings.length) { faults.push({ n: 0, ...no("worse", bad), text: ["Something else in the drawing would be wrong then: {a}.", { a: bad }] }); return away(); }
  const D = differences(parts(first), parts(s.plan)), O = new Map(first.openings.map((o) => [o.id, o])), lower = s.plan.openings.filter((o) => { const b = O.get(o.id); return b && b !== o && (b.height !== o.height || b.sill !== o.sill) && !D.follows.openings.includes(o.id); }).map((o) => o.id);
  const R = new Map(first.room.map((q) => [q.id, q])), bare = (q) => text({ ...q, area_id: 0, areaByName: 0 }), moved = D.follows.rooms.filter((id) => bare(R.get(id)) !== bare(s.plan.room.find((q) => q.id === id)));   // a room that only got its area has not gone along
  return { ok: true, ...parts(s.plan), ...D, follows: { rooms: moved, openings: [...D.follows.openings, ...lower] }, sized: s.sized, apart: [...new Set(s.apart)], fresh: rows, news, steps, plan: s.plan };
}
