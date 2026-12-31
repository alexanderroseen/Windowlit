/* What is different between two drawings, in words: difference(was, now, home) → { text: "wall 3 moved 30 cm", at: [{ type, id, storey }] }, or null when nothing is.
   Undo and Redo say it, so no button has to write what it did: the two drawings do. Only counts: nothing here knows about the page, and what it is given is left alone.
   What follows from something else is not told: a wall that is moved makes others longer, rooms larger, and the place of a door in its wall another one.
   home: { nameOf: (plan, opening) => "Door to Hall", kindOf: (opening) => "Sliding door", areaOf: (area id) => its name }. at: the walls, rooms, doors and windows it is about, the first one first.
   parts: everything that is said, one row each, however many there are: [{ t, at, out }]. out: { list, was, now } for what is outdoors, the things that are not the same. The picture of it is plan-diff-picture.js. */
import { doorLik } from "./opening-type.js";
import { say } from "./lang.js";
import { arcOf, curveOf, lengthOf } from "./wall-arc.js";
import { number } from "../overview.js";

const { abs, hypot, round, max, min } = Math, STILL = 0.004, level = (x) => x.storey || 0, text = JSON.stringify, body = (x) => x.body || "k1";
const far = (p, q) => hypot(q[0] - p[0], q[1] - p[1]), minus = (p, q) => [q[0] - p[0], q[1] - p[1]], alike = (u, v) => hypot(u[0] - v[0], u[1] - v[1]) < 0.0061, long = lengthOf;
const area = (P) => { let s = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; s += p[0] * q[1] - q[0] * p[1]; }); return abs(s) / 2; };
const metres = (v) => `${number(v, 2)} m`, dist = (v) => (v < 0.995 ? say("{n} cm", { n: number(max(v * 100, 0.1), v * 100 % 1 > 0.05 && v < 0.1 ? 1 : 0) }) : metres(v)), degrees = (v) => `${number(v, 1)}°`;
const fromTo = (a, b, c) => say("{a} from {b} to {c}", { a, b, c }), and = (l) => (l.length > 1 ? say("{a} and {b}", { a: l.slice(0, -1).join(", "), b: l[l.length - 1] }) : l.join(""));

/** A name inside a sentence: "door to Hall". German writes its nouns with a capital there too, and "TV" stays as it is. */
const inside = (s) => (/^\p{Lu}/u.test(say("wall {n}")) || /^\p{Lu}{2}/u.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
/** The things of one list: { added, gone, changed: [[was, now]] }. */
export function compare(a = [], b = []) {
  const A = new Map(a.map((x, i) => [x.id ?? i, x])), B = new Map(b.map((x, i) => [x.id ?? i, x]));
  return { added: b.filter((x, i) => !A.has(x.id ?? i)), gone: a.filter((x, i) => !B.has(x.id ?? i)), changed: b.flatMap((x, i) => { const w = A.get(x.id ?? i); return w && w !== x && text(w) !== text(x) ? [[w, x]] : []; }) };
}
const differs = (a, b, ...keys) => keys.some((k) => text(a[k] ?? null) !== text(b[k] ?? null)), others = (a, b, not) => [...new Set([...Object.keys(a), ...Object.keys(b)])].some((k) => !not.has(k) && differs(a, b, k));

/** Everything outdoors and the picture: [added, removed, changed], one of them, and then more of them. */
const LISTS = {
  underlay: () => [say("the picture added"), say("the picture removed"), say("the picture changed")], mark: () => [say("a ground surface added"), say("a ground surface removed"), say("a ground surface changed")], deck: () => [say("a deck added"), say("a deck removed"), say("a deck changed")],
  lines: () => [say("a line on the plot added"), say("a line on the plot removed"), say("a line on the plot changed")], tree: () => [say("a tree added"), say("a tree removed"), say("a tree changed")], height: () => [say("a height on the plot added"), say("a height on the plot removed"), say("a height on the plot changed")], beds: () => [say("a flowerbed added"), say("a flowerbed removed"), say("a flowerbed changed")],
};

export function difference(was, now, home = {}) {
  const loud = [], quiet = [], outdoors = (list, was, now) => { loud.at(-1).out = { list, was, now }; }, tell = (t, ...at) => { loud.push({ t, at }); }, whisper = (t, ...at) => { quiet.push({ t, at }); };
  const W = compare(was.wallList, now.wallList), R = compare(was.room, now.room), O = compare(was.openings, now.openings), K = compare(was.bodyList, now.bodyList);
  const nr = (w) => { const i = was.wallList.findIndex((x) => x.id === w.id); return (i < 0 ? now.wallList.findIndex((x) => x.id === w.id) : i) + 1; }, wall = (w) => ({ type: "wall", id: w.id, storey: level(w) }), room = (r) => ({ type: "room", id: r.id, storey: level(r) });
  const door = (plan, o) => ({ type: "opening", id: o.id, storey: level(plan.wallList.find((w) => w.id === o.wall) || {}) }), named = (r) => r.nameLabel || say("without a name"), name = (plan, o) => inside(home.nameOf?.(plan, o) || say(doorLik(o.type) ? "Door {n}" : "Window {n}", { n: plan.openings.indexOf(o) + 1 }));
  const things = (p) => p.wallList.length + p.room.length, left = things(was) - W.gone.length - R.gone.length;
  if (things(was) && !things(now)) tell(say("the drawing cleared"));
  else if (things(was) > 2 && things(now) > 2 && left < things(was) / 4 && W.added.length + R.added.length > things(now) / 2) tell(say("the whole drawing changed"));
  else drawn(); if (loud[0]?.t !== say("the drawing cleared") && loud[0]?.t !== say("the whole drawing changed")) rest();

  function drawn() {
    // a floor or a building comes and goes with everything in it
    const s0 = was.storeys || 1, s1 = now.storeys || 1, B = { added: K.added, gone: K.gone }, taken = new Set([...B.added, ...B.gone].map((k) => k.id)), inIt = (x) => taken.has(body(x)) || (s0 !== s1 && level(x) >= min(s0, s1));
    if (s1 > s0) tell(say("a floor added")); if (s1 < s0) tell(say("a floor removed"));
    for (const k of B.added) tell(k.nameLabel ? say("the building {a} added", { a: k.nameLabel }) : say("a building added")); for (const k of B.gone) tell(k.nameLabel ? say("the building {a} removed", { a: k.nameLabel }) : say("a building removed"));
    const added = W.added.filter((w) => !inIt(w)), gone = W.gone.filter((w) => !inIt(w)), newRooms = R.added.filter((r) => !inIt(r)), oldRooms = R.gone.filter((r) => !inIt(r)), shaped = W.changed.filter(([a, b]) => far(a.a, b.a) > STILL || far(a.b, b.b) > STILL), bent = W.changed.filter(([a, b]) => arcOf(a) !== arcOf(b) && far(a.a, b.a) <= STILL && far(a.b, b.b) <= STILL);

    // rooms that come. The walls that come with one follow from it
    const parts = newRooms.length && !oldRooms.length && R.changed.find(([a, b]) => { const less = area(a.p) - area(b.p); return less > 0.1 && abs(less - newRooms.reduce((n, r) => n + area(r.p), 0)) < 0.1 + 0.02 * area(a.p); });
    if (parts) tell(say("the room {a} split into {n} rooms", { a: named(parts[0]), n: newRooms.length + 1 }), room(parts[1]), ...newRooms.map(room));
    else if (newRooms.length) tell(newRooms.length === 1 ? say("the room {a} added", { a: named(newRooms[0]) }) : say("{n} rooms added", { n: newRooms.length }), ...newRooms.map(room));

    // walls that come and go
    const cut = !newRooms.length && !gone.length && added.length === 1 && shaped.length === 1 && abs(long(shaped[0][0]) - long(shaped[0][1]) - long(added[0])) < 0.02;
    if (cut) tell(say("wall {n} split in two", { n: nr(shaped[0][0]) }), wall(shaped[0][1]), wall(added[0]));
    else {
      if (added.length && !newRooms.length) tell(added.length === 1 ? say("wall {n} added", { n: nr(added[0]) }) : say("{n} walls added", { n: added.length }), ...added.map(wall));
      if (gone.length && !shaped.length) {
        const ids = new Set(gone.map((w) => w.id)), m = O.gone.filter((o) => ids.has(o.wall)).length;
        tell(gone.length > 1 ? say("{n} walls removed", { n: gone.length }) : m > 1 ? say("wall {n} removed with {m} doors and windows", { n: nr(gone[0]), m }) : m ? say("wall {n} removed with a door or window", { n: nr(gone[0]) }) : say("wall {n} removed", { n: nr(gone[0]) }), ...gone.map(wall));
      }
      if (bent.length) tell(bent.length > 1 ? say("{n} walls got another shape", { n: bent.length }) : arcOf(bent[0][1]) ? say("wall {n} bent, {a} deep", { n: nr(bent[0][0]), a: dist(abs(curveOf(bent[0][1]).height)) }) : say("wall {n} made straight", { n: nr(bent[0][0]) }), ...bent.map(([, w]) => wall(w)));
      else if (shaped.length) moved(shaped);
      if (gone.length && shaped.length) tell(gone.length === 1 ? say("wall {n} removed", { n: nr(gone[0]) }) : say("{n} walls removed", { n: gone.length }), ...gone.map(wall));
    }
    if (oldRooms.length) tell(oldRooms.length === 1 ? say("the room {a} removed", { a: named(oldRooms[0]) }) : say("{n} rooms removed", { n: oldRooms.length }), ...oldRooms.map(room));
    wallFields(); roomFields(shaped.length || cut || parts || s0 !== s1);

    // doors and windows
    const goneWalls = new Set(W.gone.map((w) => w.id)), newWalls = new Set(W.added.filter(inIt).map((w) => w.id)), here = O.added.filter((o) => !newWalls.has(o.wall)), away = O.gone.filter((o) => !goneWalls.has(o.wall)), lower = was.ceilHeight !== now.ceilHeight || K.changed.some(([a, b]) => differs(a, b, "ceilHeight", "ceilings")) || R.changed.some(([a, b]) => differs(a, b, "ceilHeight", "floor"));
    if (here.length) tell(here.length === 1 ? say("{a} was added", { a: name(now, here[0]) }) : say("{n} doors and windows added", { n: here.length }), ...here.map((o) => door(now, o)));
    if (away.length) tell(away.length === 1 ? say("{a} was removed", { a: name(was, away[0]) }) : say("{n} doors and windows removed", { n: away.length }), ...away.map((o) => door(was, o)));
    const told = O.changed.flatMap(([a, b]) => { const l = openingFields(a, b, shaped.length || bent.length || cut || goneWalls.size, lower); return l.map((x) => ({ ...x, o: b })); }), own = told.filter((x) => !x.quiet), many = new Set(own.map((x) => x.o.id));
    if (many.size > 2) tell(say("{n} doors and windows changed", { n: many.size }), ...own.map((x) => door(now, x.o))); else for (const x of own) tell(x.t, door(now, x.o));
    for (const x of told) if (x.quiet) whisper(x.t, door(now, x.o));
  }

  /** Walls that stand somewhere else. One that has kept its length and its way was moved; the others only follow. */
  function moved(list) {
    const T = list.filter(([a, b]) => alike(minus(a.a, b.a), minus(a.b, b.b))), go = T[0] && minus(T[0][0].a, T[0][1].a), N = (l) => and(l.map(([w]) => nr(w)).sort((p, q) => p - q));
    if (T.length) {
      const a = dist(hypot(...go)), same = T.every(([p, q]) => alike(minus(p.a, q.a), go)), at = T.map(([, w]) => wall(w)); if (!same) return tell(say("{n} walls moved", { n: T.length }), ...at);
      return tell(T.length === 1 ? say("wall {n} moved {a}", { n: N(T), a }) : T.length < 4 ? say("walls {n} moved {a}", { n: N(T), a }) : say("{n} walls moved {a}", { n: T.length, a }), ...at);
    }
    const ends = list.flatMap(([a, b]) => ["a", "b"].filter((k) => far(a[k], b[k]) > STILL).map((k) => ({ from: a[k], go: minus(a[k], b[k]), a, b }))), e = ends[0], at = list.map(([, w]) => wall(w)), one = ends.length === list.length && ends.every((x) => far(x.from, e.from) < 0.02 && alike(x.go, e.go)); if (!one) return tell(list.length === 1 ? say("wall {n} moved", { n: nr(e.a) }) : say("{n} walls changed", { n: list.length }), ...at);
    const a = dist(hypot(...e.go)); if (list.length > 1) return tell(list.length < 4 ? say("the corner of walls {n} moved {a}", { n: N(list), a }) : say("a corner moved {a}", { a }), ...at);
    const more = long(e.b) - long(e.a), n = nr(e.a), straight = abs(abs(more) - hypot(...e.go)) < 0.006; tell(!straight ? say("the end of wall {n} moved {a}", { n, a }) : more > 0 ? say("wall {n} {a} longer", { n, a }) : say("wall {n} {a} shorter", { n, a }), ...at);
  }
  function wallFields() {
    const by = (keys, one, many, value) => {
      const l = W.changed.filter(([a, b]) => differs(a, b, ...keys)); if (!l.length) return; const at = l.map(([, w]) => wall(w)), [[a, b]] = l, t = l.length === 1 ? one(nr(a), a, b) : many(l.length, a, b);
      tell(value && l.every(([x, y]) => value(x) === value(a) && value(y) === value(b)) ? fromTo(t, value(a), value(b)) : value ? say("{a} changed to {b}", { a: t, b: value(b) }) : t, ...at);
    };
    by(["t"], (n) => say("the thickness of wall {n}", { n }), (n) => say("the thickness of {n} walls", { n }), (w) => say("{n} cm", { n: number(w.t * 100, 1) }));
    by(["locked"], (n, a, b) => say(b.locked ? "the length of wall {n} locked" : "the length of wall {n} unlocked", { n }), (n, a, b) => say(b.locked ? "the lengths of {n} walls locked" : "the lengths of {n} walls unlocked", { n }));
    by(["tops"], (n, a, b) => say(b.tops ? "the height at the ends of wall {n}" : "wall {n} as high as the ceiling again", { n }), (n) => say("the height at the ends of {n} walls", { n }));
    by(["side"], (n) => say("what wall {n} faces changed", { n }), (n) => say("what {n} walls face changed", { n }));
    const plain = W.changed.filter(([a, b]) => others(a, b, new Set(["a", "b", "arc", "t", "locked", "side", "inside", "tops"]))); if (plain.length) tell(plain.length === 1 ? say("the surface of wall {n} changed", { n: nr(plain[0][0]) }) : say("the surface of {n} walls changed", { n: plain.length }), ...plain.map(([, w]) => wall(w)));
    const painted = W.changed.filter(([a, b]) => differs(a, b, "inside")); if (painted.length && !plain.length) (R.added.length || R.gone.length ? whisper : tell)(painted.length === 1 ? say("the surface of wall {n} changed", { n: nr(painted[0][0]) }) : say("the surface of {n} walls changed", { n: painted.length }), ...painted.map(([, w]) => wall(w)));
  }
  function roomFields(follows) {
    const usual = (v) => (v == null ? say("the building's") : metres(v)), linked = (r) => r.area_id && !r.areaByName;
    for (const [a, b] of R.changed) {
      const n = named(b), at = room(b), size = [area(a.p), area(b.p)];
      if (differs(a, b, "nameLabel")) tell(b.nameLabel ? say("the room {a} named {b}", { a: named(a), b: b.nameLabel }) : say("the room {a} without a name now", { a: named(a) }), at);
      if (differs(a, b, "area_id", "noArea", "areaByName")) { const t = b.area_id ? say("the room {a} linked to the area {b}", { a: n, b: home.areaOf?.(b.area_id) || b.area_id }) : say("the room {a} no longer linked to an area", { a: n }); (b.area_id !== a.area_id && (linked(b) || (linked(a) && !b.area_id)) || (b.noArea && !a.noArea) ? tell : whisper)(t, at); }
      if (differs(a, b, "type")) tell(b.type === "balcony" ? say("the room {a} made a balcony", { a: n }) : say("the balcony {a} made a room", { a: n }), at);
      if (differs(a, b, "ceilHeight")) tell(fromTo(say("the ceiling height in {a}", { a: n }), usual(a.ceilHeight), usual(b.ceilHeight)), at);
      if (differs(a, b, "floor")) tell(fromTo(say("the floor level in {a}", { a: n }), metres(a.floor || 0), metres(b.floor || 0)), at);
      if (differs(a, b, "floor_mat", "floor_colour") || (differs(a, b, "floors") && !(follows && a.floors?.length === b.floors?.length))) tell(say("the floor of the room {a} changed", { a: n }), at);
      if (differs(a, b, "holes") && !(follows && a.holes?.length === b.holes?.length)) { const p = a.holes?.length || 0, q = b.holes?.length || 0; tell(q > p ? say("a hole in the floor of {a}", { a: n }) : q < p ? say("a hole in the floor of {a} removed", { a: n }) : say("the hole in the floor of {a} changed", { a: n }), { ...at, hole: true }); }
      if (differs(a, b, "group")) tell(say("the group of the room {a} changed", { a: n }), at);
      if (differs(a, b, "p")) (follows ? whisper : tell)(abs(size[0] - size[1]) > 0.005 ? fromTo(say("the room {a}", { a: n }), `${number(size[0], 2)} m²`, `${number(size[1], 2)} m²`) : say("the corners of the room {a} changed", { a: n }), at);
      if (differs(a, b, "measured", "accepted")) (follows ? whisper : tell)(say("the measures of the room {a} changed", { a: n }), at);
    }
  }
  /** One door or window. walls: some wall stands somewhere else, so the place in it may only follow. lower: a ceiling is another one, and the height may follow. */
  function openingFields(a, b, walls, lower) {
    const n = name(now, b), out = [], t = (x, still) => out.push({ t: x, quiet: !!still });
    if (a.type !== b.type || !a.passage !== !b.passage) { t(say("{a} became {b}", { a: name(was, a), b: home.kindOf ? inside(home.kindOf(b)) : n })); if (a.ent && !b.ent) t(say("{a} was unlinked from {b}", { a: n, b: a.ent })); return out; }
    if (a.wall !== b.wall) t(say("{a} was moved to wall {n}", { a: n, n: now.wallList.findIndex((w) => w.id === b.wall) + 1 }), walls); else if (abs(a.pos - b.pos) > 0.0015) t(say("{a} was moved {b}", { a: n, b: dist(abs(a.pos - b.pos)) }), walls);
    for (const [k, noun] of [["width", say("the width of {a}", { a: n })], ["height", say("the height of {a}", { a: n })], ["sill", say("the sill of {a}", { a: n })]]) if (abs((a[k] || 0) - (b[k] || 0)) > 0.0015) t(fromTo(noun, metres(a[k] || 0), metres(b[k] || 0)), lower && k !== "width");
    if (a.out !== b.out) t(say("{a} opens the other way", { a: n })); if ((a.handle === "start") !== (b.handle === "start") && a.handle !== "none" && b.handle !== "none") t(say("{a} was hung on the other side", { a: n }));
    if ((a.ent || null) !== (b.ent || null)) t(b.ent ? say("{a} was linked to {b}", { a: n, b: b.ent }) : say("{a} was unlinked from {b}", { a: n, b: a.ent }));
    if (!out.some((x) => !x.quiet) && others(a, b, new Set(["id", "wall", "type", "pos", "width", "height", "sill", "out", "ent", "written", "size_from", ...(out.length ? ["form"] : [])]))) t(say("the look of {a} changed", { a: n }));
    if (!out.length && differs(a, b, "written", "size_from")) t(say("the measures of {a} are known", { a: n })); return out;
  }

  function rest() {
    if (differs(was, now, "nameLabel")) tell(say("the home named {a}", { a: now.nameLabel || say("without a name") }));
    if (differs(was, now, "building")) tell(was.building?.type !== now.building?.type ? say(now.building?.type === "apartment" ? "the home made an apartment" : "the home made a house") : fromTo(say("the stairs up to the apartment"), was.building?.tr || 0, now.building?.tr || 0));
    if (was.ceilHeight !== now.ceilHeight) tell(fromTo(say("the ceiling height"), metres(was.ceilHeight), metres(now.ceilHeight)));
    if ((was.groundLevel ?? -0.45) !== (now.groundLevel ?? -0.45)) tell(fromTo(say("the floor above the ground"), ...[was, now].map((p) => say("{n} cm", { n: round(-100 * (p.groundLevel ?? -0.45)) }))));
    if (was.north !== now.north) tell(fromTo(say("the direction of north"), degrees(was.north), degrees(now.north)));
    const pitch = was.roofPitch !== now.roofPitch, form = differs(was, now, "roof", "ridge"); if (form) tell(say("the roof changed")); else if (pitch) tell(fromTo(say("the pitch of the roof"), degrees(was.roofPitch), degrees(now.roofPitch)));
    for (const [a, b] of K.changed) {
      const first = b.id === "k1", n = b.nameLabel || (first && now.bodyList.length === 1 ? "" : a.nameLabel || say("without a name")), bare = (k) => { const { form: f, slope, ridge, ...r } = k.roof || {}; return first ? text(r) : text(k.roof); };
      if (bare(a) !== bare(b) && !form && !pitch) tell(n ? say("the roof of the building {a} changed", { a: n }) : say("the roof changed"));
      if (!first && a.ceilHeight !== b.ceilHeight) tell(fromTo(say("the ceiling height in the building {a}", { a: n }), metres(a.ceilHeight), metres(b.ceilHeight)));
      if (differs(a, b, "ceilings")) tell(n ? say("the ceiling height on a floor of the building {a} changed", { a: n }) : say("the ceiling height on a floor changed"));
      if (others(a, b, new Set(["roof", "ceilHeight", "ceilings", "ceiling_from", ...(first || a.storeys !== b.storeys && W.added.length + W.gone.length ? ["storeys"] : [])]))) tell(n ? say("the building {a} changed", { a: n }) : say("the building changed"));
      if (differs(a, b, "ceiling_from")) whisper(say("the ceiling height is known"));
    }
    for (const [k, words] of Object.entries(LISTS)) {
      if (!differs(was, now, k)) continue; const [added, gone, other] = words(), D = compare(was[k], now[k]), one = k === "underlay" && !D.added.length && !D.gone.length && D.changed.length === 1 && D.changed[0], by = one && hypot(one[1].x - one[0].x, one[1].z - one[0].z);
      tell(by && !others(one[0], one[1], new Set(["x", "z"])) ? say("the picture moved {a}", { a: dist(by) }) : D.added.length && !D.gone.length ? added : D.gone.length && !D.added.length ? gone : other); outdoors(k, [...D.gone, ...D.changed.map((x) => x[0])], [...D.added, ...D.changed.map((x) => x[1])]);
    }
    if (differs(was, now, "plot")) { tell(say(!was.plot ? "the plot boundary drawn" : !now.plot ? "the plot boundary removed" : "the plot boundary changed")); outdoors("plot", was.plot ? [was.plot] : [], now.plot ? [now.plot] : []); }
    if (differs(was, now, "trim")) tell(say("the casings and sills changed")); if (differs(was, now, "measure")) tell(say("a tick in the measuring guide changed"));
    if (differs(was, now, "shell")) tell(say("the 3D model changed")); const own = (p) => { const { home, left, withoutDevice, linkEdits, cuts, ...kept } = p.kept || {}; return { kept, withoutDevice, linkEdits }; }, [a, b] = [own(was), own(now)];   // where the house stands follows from the walls
    if (differs(a, b, "withoutDevice")) tell(say("what is meant to be without a device changed")); if (differs(a, b, "linkEdits")) tell(say("a link to a device changed")); if (differs(a, b, "kept")) tell(say("an answer in Check the drawing changed"));
  }
  const all = loud.length ? loud : quiet.slice(0, 1); if (!all.length) return text(was) === text(now) ? null : { text: say("the drawing changed"), at: [], parts: [{ t: say("the drawing changed"), at: [] }] };
  const by = new Map(); for (const x of all) { const p = by.get(x.t); if (p) p.at = [...p.at, ...x.at]; else by.set(x.t, { ...x }); }
  const T = [...by.keys()]; return { parts: [...by.values()], text: T.length > 3 ? say("{a} and {n} more", { a: T.slice(0, 2).join(", "), n: T.length - 2 }) : T.join(", "), at: all.flatMap((x) => x.at) };
}
