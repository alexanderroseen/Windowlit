/* Furniture in a drawing that somebody else wrote (plan-check.js). Each row is found in the catalogue, put in metres and turned the right way, and what stands
   in a wall, outside its room, in front of a door or in something else is told with its name and its room. A piece that is wrong never stops the house.
   When the drawing is saved the pieces become furniture like any that somebody has put there, and nothing that is there already is moved or taken away. */
import { inside, planMode } from "./planbuild.js";
import { axes } from "./wall-surfaces.js";
import { makeFinder } from "./catalogue-search.js";
import { loadWords, withWords, wordsNow } from "./catalogue-words.js";
import { roomFloor } from "./lamps-in-file.js";
import { bodyIn, ceilingOf } from "./storey-heights.js";
import { say } from "./lang.js";
import { straightPlan } from "./round-wall.js";
import { fromCeiling } from "./wall-items.js";

const { abs, hypot, min, max, round, atan2, PI } = Math;
const obj = (v) => !!v && typeof v === "object" && !Array.isArray(v), has = (o, k) => Object.hasOwn(o, k);
const key = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, ""), r2 = (v) => round(v * 100) / 100;
const MAX = 300, FLOOR = 0.04;   // FLOOR: a floor is 4 cm thick, and things stand on top of it (room-at.js)

/** What the assistant can choose from: the kind in the catalogue and its width x depth in metres. tests/plan-furniture.test.mjs compares the sizes with catalog.json. */
export const KINDS = `sofa 2x0.9, cornerSofaLeft 2.75x2.03, cornerSofaRight 2.75x2.03, chaiseSofaLeft 2.5x1.6, chaiseSofaRight 2.5x1.6, armchair 0.85x0.85, pouffe 0.5x0.5, coffeeTable 1.1x0.6, sidetable 0.5x0.5, tvBench 1.8x0.4, tv 1.23x0.07, bookcase 0.8x0.3, sideboard 1.61x0.42, cabinet 0.9x0.4, rug 2x3, roundRug 2x2, fireplace 0.5x0.49, piano 1.5x0.6, plantItem 0.4x0.4, floorLamp 0.35x0.35,
  diningTable 1.8x0.9, roundPedestalTable 1.1x1.1, chair 0.45x0.5, barstool 0.4x0.42, desk 1.4x0.7, officechair 0.59x0.65, bed 1.6x2.1, nightstand 0.45x0.4, bunkbed 2.1x1, crib 0.66x1.24, wardrobe 1x0.6, slidingWardrobe 1.88x0.68, dresser 0.82x0.51,
  kitchenRow 1.8x0.61, baseCabinet 0.6x0.6, wallCabinet 0.6x0.39, sinkUnit 0.6x0.6, stove 0.6x0.6, fridge 0.6x0.65, dishwasher 0.6x0.56, tallPantryCabinet 0.6x0.63, kitchenIsland 1.26x0.79, freezerchest 1.12x0.7,
  toilet 0.36x0.66, washbasin 0.6x0.45, vanityUnit 1x0.5, shower 0.9x0.9, bathtub 1.7x0.75, mirror 0.6x0.03, washer 0.6x0.6, dryer 0.6x0.65, laundryCounter 1.4x0.65,
  hallBench 1.2x0.4, shoerack 0.8x0.3, hooks 1x0.16, stairs 0.9x2.6, returnStairs 2x3.1, treadmill 1.84x0.87, workbench 1.62x0.62`;
const LISTED = new Set(KINDS.split(",").map((s) => s.trim().split(" ")[0]));

/** Other names for a field. The first one that is there is used. */
const ALSO = { type: ["kind", "category", "item", "object", "sort"], floor: ["level", "storey", "story"], facing: ["faces", "direction", "front", "orientation"], rotation: ["rotate", "angle", "rot"], w: ["width"], d: ["depth"], h: ["height"], name: ["label"], room: ["room_id", "room_name", "in"] };
const FIELDS = new Set(["type", "name", "x", "y", "floor", "facing", "rotation", "w", "d", "h", "room", "length", "id"]), NOTE = /^(_|\$|note|comment|description|source)/i;
/** Which way the front looks, in degrees clockwise from the top of the page. */
const WAY = { up: 0, top: 0, n: 0, north: 0, upwards: 0, right: 90, e: 90, east: 90, down: 180, bottom: 180, s: 180, south: 180, downwards: 180, left: 270, w: 270, west: 270 };
const SIDE = ["up", "right", "down", "left"];

const SEAT = /^(chair|barstool|officechair|gamingChair|ladderBackChair|curvedBackChair|growingHighChair|slattedBench|stepStool)$|pouffe$/i, TABLE = /table|desk|island|counter|bureau/i;
const IN_OTHERS = /^(loftBed|insetSink|doubleInsetSink|faucet|showerScreen)$/, CORNER = /^(corner(Sofa|Desk)|chaiseSofa)(Left|Right)?$/;
const LEANS = new Set(["sofas", "beds", "wardrobes", "shelving", "kitchenUnits", "appliances", "basins"]);   // shelves where the back is to the wall
const FRONTLESS = /^(coffeeTable|sidetable|diningTable|pouffe|plantItem|kitchenIsland|shower|.*(rug|Rug|Table|Pouffe|Plant|Mat))$/;
const hasFront = (type, t) => t.turn !== "free" && !FRONTLESS.test(type) && t.shelf !== "pottedPlants" && t.shelf !== "ceilingLamps";
const outdoors = (t) => t.group === "Outdoor" || t.place === "outdoor";
const lies = (q) => q.y2 - q.y1 <= 0.06;

/** The rows of furniture in the drawing, taken out of it: a list, a list for each room, or in the rooms themselves. Null when there are none. "items" by id is Windowlit's own and stays. */
export function takeFurniture(d) {
  const rows = [];
  const take = (v, more) => {
    if (Array.isArray(v)) for (const q of v) rows.push(obj(q) ? { ...more, ...q } : q);
    else for (const [k, q] of Object.entries(v)) if (Array.isArray(q)) take(q, { ...more, room: k }); else rows.push(obj(q) ? { ...more, id: k, ...q } : q);
  };
  const own = (v) => obj(v) && Object.keys(v).some((k) => /^fm_/.test(k));
  for (const k of ["furniture", "items"]) if ((Array.isArray(d[k]) || obj(d[k])) && !own(d[k])) { take(d[k], {}); delete d[k]; }
  for (const r of Array.isArray(d.rooms) ? d.rooms : []) if (obj(r)) for (const k of ["furniture", "items"]) if (Array.isArray(r[k])) { take(r[k], { ...(r.floor == null ? {} : { floor: r.floor }), room: r.name ?? r.id }); delete r[k]; }
  return rows.length ? rows : null;
}

// ---- things as boxes on the floor: { x, z, w, d, aimDir, y1, y2 }. axes() gives the way its width and its front go.
const turned = (q, w) => { const { ax, az } = axes(q.aimDir); return abs(ax[0] * w[0] + ax[1] * w[1]) * q.w / 2 + abs(az[0] * w[0] + az[1] * w[1]) * q.d / 2; };
/** How deep p is in q, and every way out of it: null when they do not meet. */
function meets(p, q) {
  const out = []; let deep = Infinity;
  for (const n of [...Object.values(axes(p.aimDir)), ...Object.values(axes(q.aimDir))]) {
    const from = (q.x - p.x) * n[0] + (q.z - p.z) * n[1], reach = turned(p, n) + turned(q, n); if (abs(from) >= reach) return null;
    deep = min(deep, reach - abs(from)); out.push([n, from - reach], [n, from + reach]);
  }
  return { deep, ways: out.sort((a, b) => abs(a[1]) - abs(b[1])) };
}
/** An L is two boxes, so that the coffee table may stand in the corner of the sofa. */
export function boxes(q) {
  const c = CORNER.exec(q.type); if (!c) return [q];
  const { ax, az } = axes(q.aimDir), arm = min(1, q.w * 0.4), back = min(1, q.d * 0.62), s = c[3] === "Left" ? -1 : 1, u = s * (q.w - arm) / 2, v = -(q.d - back) / 2;
  return [{ ...q, d: back, x: q.x + az[0] * v, z: q.z + az[1] * v }, { ...q, w: arm, x: q.x + ax[0] * u, z: q.z + ax[1] * u }];
}
const depth = (p, q) => max(0, ...boxes(p).flatMap((a) => boxes(q).map((b) => meets(a, b)?.deep || 0)));
/** Does one stand in the other? What lies on the floor, a chair at its table and what is made to stand in or on something do not. */
function collides(p, q) {
  if (min(p.y2, q.y2) - max(p.y1, q.y1) < 0.05 || lies(p) || lies(q) || p.on || q.on || IN_OTHERS.test(p.type) || IN_OTHERS.test(q.type)) return false;
  if ((SEAT.test(p.type) && TABLE.test(q.type)) || (SEAT.test(q.type) && TABLE.test(p.type))) return false;
  return depth(p, q) > 0.1;
}
/** From the floor of its storey: how high it starts and ends. ceil: metres. */
function heights(t, m, ceil) {
  const h = m[2] / 100; if (t.modeKey === "roof") return { y1: max(0, ceil - h), y2: ceil };
  const up = t.mount === "wall" && Number.isFinite(t.up) ? max(0, min(t.up / 100, ceil - h)) : 0; return { y1: up, y2: up + h };
}
const wallBox = (w) => { const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1]; return { id: w.id, x: (w.a[0] + w.b[0]) / 2, z: (w.a[1] + w.b[1]) / 2, w: hypot(dx, dz), d: w.t, aimDir: -atan2(dz, dx) * 180 / PI }; };
/** The nearest wall from the edge of a thing in the way n, or null: how far it is. */
function ahead(q, n, walls) {
  const edge = turned(q, n), t = [-n[1], n[0]]; let best = null;
  for (const w of walls) {
    const { ax } = axes(w.aimDir); if (abs(ax[0] * n[0] + ax[1] * n[1]) > 0.1) continue;
    const gap = (w.x - q.x) * n[0] + (w.z - q.z) * n[1], side = abs((w.x - q.x) * t[0] + (w.z - q.z) * t[1]); if (gap < 0 || side > w.w / 2) continue;
    const free = gap - w.d / 2 - edge; if (best == null || free < best) best = free;
  }
  return best;
}

// ---- which kind it is
/** The catalogue for a drawing that is read, and the words for furniture in the language of the home. */
export const readKinds = async (h) => { const K = await import("./kit.js"), [types] = await Promise.all([K.types(), loadWords(h)]); return { types, shelves: K.SHELVES }; };
const FOUND = new WeakMap();
function finder({ types, shelves }) {
  let f = FOUND.get(types); if (f && f.words === wordsNow()) return f;
  const some = Object.fromEntries(Object.entries(types).filter(([, t]) => t.shelf && t.m && t.f && t.shelf !== "doorsWindows")), ids = new Map();
  for (const [id, t] of Object.entries(some)) if (!ids.has(key(t.nameLabel))) ids.set(key(t.nameLabel), id);
  for (const id of Object.keys(some)) ids.set(key(id), id);
  FOUND.set(types, f = { some, ids, words: wordsNow(), search: withWords(makeFinder(some, shelves || {}, say)) }); return f;
}
/** { type } for what is in the catalogue, { type, near } for the nearest one, { like } when nothing is near enough. */
function kindOf(text, F, indoors) {
  const k = key(text); if (k && F.ids.has(k)) return { type: F.ids.get(k) };
  const of = (s) => { const r = F.search(s), l = r.hits.filter((id) => !indoors || !outdoors(F.some[id])); return { l, sure: !r.near && l.length > 0 }; };
  let r = of(text); const last = String(text).trim().split(/[\s_-]+/).pop(); if (!r.sure && last.length > 2 && last !== text) { const s = of(last); if (s.sure) r = s; }   // an area rug is a rug
  const fits = r.l; if (!r.sure) return { like: fits[0] };
  return { type: fits.slice(0, 8).find((id) => LISTED.has(id)) || fits[0], near: true };
}

const listed = (names) => names.reduce((a, b) => ["{a}, {b}", { a, b }]);
/**
 * rows: from takeFurniture. plan: the drawing as it is used. o: { fix, bad } take the notes, length() reads a length, scale and shift are how the points of the
 * walls were put in metres, lowest is the floor they were counted from, ground the words for a floor, who() the wall's own name, kinds { types, shelves } the catalogue.
 * Gives [{ type, name, m, x, z, storey, aimDir }] in the metres of the drawing.
 */
export function checkFurniture(rows, plan, { fix, bad, length, scale = 1, shift = [0, 0], lowest = 0, ground = {}, who = (w) => w, kinds }) {
  if (!kinds) { bad("The furniture was not read: the furniture catalogue could not be loaded."); return []; }
  if (rows.length > MAX) { bad("There are {a} pieces of furniture. The first {b} are used.", { a: rows.length, b: MAX }); rows = rows.slice(0, MAX); }
  const F = finder(kinds), several = (plan.storeys || 1) > 1, W = straightPlan(plan).wallList.map((w) => ({ ...wallBox(w), storey: w.storey || 0 })), at = (x, z, s) => plan.room.find((r) => (r.storey || 0) === s && inside([x, z], r.p));
  const inWall = (x, z, s) => W.some((w) => w.storey === s && meets({ x, z, w: 0.01, d: 0.01, aimDir: 0 }, w)), named = (r) => r.nameLabel || r.id;

  // ---- the fields
  let L = rows.map((raw, i) => {
    if (!obj(raw)) { bad("Furniture number {n} is not an object with a type and a point.", { n: i + 1 }); return null; }
    const q = { ...raw };
    for (const [name, others] of Object.entries(ALSO)) if (q[name] == null) { const o = others.find((k) => q[k] != null); if (o) { q[name] = q[o]; delete q[o]; fix("{a}: {b} is called {c}.", { a: "furniture", b: o, c: name }); } }
    const p = [q.at, q.position, q.center, q.centre, q.pos].find((v) => v && typeof v === "object"); if (q.x == null && p) { [q.x, q.y] = Array.isArray(p) ? p : [p.x, p.y ?? p.z]; fix("Furniture had its point in a list. It now has x and y."); }
    if (q.x == null && q.x1 != null && q.x2 != null) {
      const [x1, y1, x2, y2] = ["x1", "y1", "x2", "y2"].map((k) => length(q[k])); q.x = (x1 + x2) / 2; q.y = (y1 + y2) / 2; q.w ??= abs(x2 - x1); q.d ??= abs(y2 - y1); fix("Furniture had two corners. It now has its middle, w and d.");
    }
    if (q.y == null && q.z != null) { q.y = q.z; delete q.z; }
    const size = q.size ?? q.dimensions; if (Array.isArray(size)) { q.w ??= size[0]; q.d ??= size[1]; q.h ??= size[2]; } else if (obj(size)) { q.w ??= size.w ?? size.width; q.d ??= size.d ?? size.depth; q.h ??= size.h ?? size.height; q.length ??= size.length; }
    for (const k of ["at", "position", "center", "centre", "pos", "size", "dimensions", "x1", "y1", "x2", "y2"]) delete q[k];
    for (const k of Object.keys(q)) if (!FIELDS.has(k) && !NOTE.test(k)) fix("{b} in {a} is not a part of the drawing and was left out.", { a: "furniture", b: k });
    q.x = length(q.x); q.y = length(q.y); q.n = i + 1; q.name = typeof q.name === "string" ? q.name.trim().slice(0, 60) : ""; return q;
  }).filter(Boolean);

  // ---- the points: written like those of the walls, or in a unit of their own
  const put = (q, s) => [q.x * s - shift[0], q.y * s - shift[1]], score = (s) => L.filter((q) => { const [x, z] = put(q, s); return plan.room.some((r) => inside([x, z], r.p) && !inWall(x, z, r.storey || 0)); }).length;
  let unit = scale, best = score(scale); for (const s of [1, 0.01, 0.001]) { const n = score(s); if (n > best) { unit = s; best = n; } }
  if (unit !== scale) fix("The points of the furniture were in another unit than the walls. They were put in metres.");

  const guessed = [], strange = [], swapped = [], own = new Map();
  L = L.map((q) => {
    // its kind
    const words = [q.type, q.name].filter((v) => typeof v === "string" && v.trim()); let type = null, like;
    if (!words.length) { bad("Furniture number {n} has no type.", { n: q.n }); return null; }
    const placed = put(q, unit).every(Number.isFinite), indoors = placed && plan.room.some((r) => inside(put(q, unit), r.p));
    for (const s of words) { const k = kindOf(s, F, indoors); like ||= k.like; if (k.type) { type = k.type; if (k.near) fix("There is no furniture called {a}. The nearest one was used: {b}.", { a: s, b: [F.some[type].nameLabel] }); break; } }
    if (!type) { if (like) bad("There is no furniture called {a}. It was left out. Something like it: {b}.", { a: words[0], b: [F.some[like].nameLabel] }); else bad("There is no furniture called {a}. It was left out.", { a: words[0] }); return null; }
    const t = F.some[type]; q.label = q.name || [t.nameLabel];
    if (!placed) { bad("{a}: it needs a point, x and y.", { a: q.label }); return null; }
    const [x, z] = put(q, unit);

    // its floor and its room
    const wanted = q.room == null ? null : plan.room.find((r) => key(r.nameLabel || "") === key(q.room) || r.id === String(q.room)), n = Number(q.floor), given = q.floor != null && q.floor !== "";
    let storey = given ? (Number.isFinite(n) ? round(n) - lowest : (ground[String(q.floor).trim().toLowerCase().replace(/[\s-]+/g, "_")] ?? NaN) - lowest) : wanted ? wanted.storey || 0 : 0;
    if (!Number.isFinite(storey)) { bad("{a}: the floor {b} is not a number. The ground floor is 0.", { a: q.label, b: String(q.floor) }); storey = 0; }
    if (!given && !wanted && several) { const r = plan.room.filter((s) => inside([x, z], s.p)).sort((a, b) => (a.storey || 0) - (b.storey || 0))[0]; storey = r ? r.storey || 0 : 0; fix("{a} has no floor. It was put on floor {n}.", { a: q.label, n: storey }); }

    // which way it looks
    let deg = null; const front = hasFront(type, t);
    if (q.facing != null && q.facing !== "") {
      const s = String(q.facing).trim().toLowerCase().replace(/^(to(wards)?|the|looks)\s+(the\s+)?|°|\s*deg(rees)?$/g, "");
      if (has(WAY, s)) deg = WAY[s]; else if (s !== "" && Number.isFinite(Number(s))) deg = Number(s); else bad("{a}: {b} is not a word for {c}. Use one of: {d}.", { a: q.label, b: String(q.facing), c: "facing", d: SIDE.join(", ") });
    } else if (q.rotation != null && Number.isFinite(parseFloat(q.rotation))) {   // as a picture is turned: clockwise, and 0 is the front down the page
      deg = 180 + parseFloat(q.rotation); if (front) { const s = (round(deg / 90) % 4 + 4) % 4; fix("{a}: rotation {b} was read as facing {c}.", { a: q.label, b: String(q.rotation), c: SIDE[s] }); }
    }

    // its size, in centimetres as it is saved
    const m = t.m.slice(), read = (v, k) => {
      if (v == null || v === "") return null; const n = length(v), s = [scale, 1, 0.01, 0.001].find((u) => n * u * 100 >= t.m[k] / 5 && n * u * 100 <= t.m[k] * 5) ?? [scale, 1, 0.01, 0.001].find((u) => n * u >= 0.02 && n * u <= 10);
      if (s == null) { bad("{a}: {b} is {c}. It has to be between {d} and {e} m. The usual size was used.", { a: q.label, b: "wdh"[k], c: String(v), d: 0.02, e: 10 }); return null; } return n * s * 100;
    };
    if (q.length != null) {   // the long side, and the width is then the short one
      const long = t.m[0] >= t.m[1] ? "w" : "d", short = long === "w" ? "d" : "w", other = q.w; if (q.d == null || long === "d") { if (long === "w" && other != null) q[short] = other; q[long] = q.length; }
    }
    let [w, d] = [read(q.w, 0), read(q.d, 1)]; const h = read(q.h, 2);
    if (front && deg != null && w && d && abs(Math.sin(deg * PI / 180)) > 0.7) { const as = t.m[0] / t.m[1], is = w / d; if ((as > 1.25 && is < 0.8) || (as < 0.8 && is > 1.25)) { [w, d] = [d, w]; swapped.push(q); } }
    if (w) m[0] = w; if (d) m[1] = d; if (h) m[2] = h; if (t.m[0] === t.m[1] && !w !== !d) m[0] = m[1] = w || d;   // something round
    const c = { ...q, type, t, x, z, storey, front, m: m.map((v) => max(0.5, round(v * 10) / 10)), aimDir: deg == null ? 0 : ((180 - round(deg)) % 360 + 360) % 360, wanted, on: t.modeKey === "surface" && t.mount !== "wall" };
    c.w = c.m[0] / 100; c.d = c.m[1] / 100; c.walls = W.filter((v) => v.storey === storey);
    if (deg == null && front) {   // its back to the nearest wall
      let near = null; for (const v of c.walls) { const { ax, az } = axes(v.aimDir), u = (x - v.x) * ax[0] + (z - v.z) * ax[1], off = (x - v.x) * az[0] + (z - v.z) * az[1]; if (abs(u) <= v.w / 2 && (!near || abs(off) < near.off)) near = { off: abs(off), v: off < 0 ? [-az[0], -az[1]] : az }; }
      if (near && near.off < max(c.w, c.d) / 2 + 0.6) { c.aimDir = (round(atan2(near.v[0], near.v[1]) * 180 / PI) + 360) % 360; guessed.push(c); }
      else if (!SEAT.test(type)) strange.push(c);
    }
    // on the middle of a wall: the room is the one it looks into
    const f = axes(c.aimDir).az; c.room = at(x, z, storey); if (inWall(x, z, storey)) c.room = at(x + f[0] * 0.5, z + f[1] * 0.5, storey) || c.room;
    Object.assign(c, heights(t, c.m, (c.room && (c.room.ceilHeight || ceilingOf(bodyIn(plan, c.room), c.room.storey))) || plan.ceilHeight || 2.4));
    if (!c.room && !outdoors(t)) { bad(several ? "{a}: its point, {b}, {c}, is in no room on floor {d}. It was left out." : "{a}: its point, {b}, {c}, is in no room. It was left out.", { a: c.label, b: r2(x), c: r2(z), ...(several ? { d: storey } : {}) }); return null; }
    const id = JSON.stringify([c.label, c.room && c.room.id]); own.set(id, [...(own.get(id) || []), c]); return c;
  }).filter(Boolean);
  // several of the same kind in a room are counted, in the order they were written
  for (const l of own.values()) l.forEach((c, i) => { const a = l.length > 1 ? ["{a} {n}", { a: c.label, n: i + 1 }] : c.label; c.title = c.room ? ["{a} in {b}", { a, b: named(c.room) }] : a; });
  if (guessed.length) fix("Which way they look was not said. They have their backs to the nearest wall: {l}.", { l: listed(guessed.map((c) => c.title)) });
  if (strange.length) fix("Which way they look was not said, and no wall is near. They look down the page: {l}.", { l: listed(strange.map((c) => c.title)) });
  if (swapped.length) fix("w and d were as on the page. w is now along the back: {l}.", { l: listed(L.filter((c) => swapped.some((q) => q.n === c.n)).map((c) => c.title)) });

  // ---- out of the walls, and what is left in them
  const moved = []; let most = 0;
  for (const c of L) if (c.room && !(outdoors(c.t) && !c.room)) {
    const from = { x: c.x, z: c.z }, home = c.room.p, step = ([n, by]) => ({ ...c, x: c.x + n[0] * by, z: c.z + n[1] * by });
    const worst = (q) => c.walls.map((w) => [w, meets(q, w)]).filter(([, m]) => m && m.deep > 0.01).sort((a, b) => b[1].deep - a[1].deep)[0], first = lies(c) ? null : worst(c); let hit = first;
    for (let k = 0; hit && k < 5; k++) { const way = hit[1].ways.find((v) => { const q = step(v); return inside([q.x, q.z], home); }); if (!way) break; const q = step(way); c.x = q.x; c.z = q.z; hit = worst(c); }
    if (first && ((hit && hit[1].deep > 0.1) || hypot(c.x - from.x, c.z - from.z) > 0.35)) { Object.assign(c, from); bad("{a} stands in wall {b}. x and y are its middle.", { a: c.title, b: who(first[0].id) }); c.stuck = true; }
    if (!c.stuck && c.t.mount === "wall") {   // what hangs on a wall hangs against it
      const { az } = axes(c.aimDir), gap = ahead(c, [-az[0], -az[1]], c.walls); if (gap == null || gap > 0.6) bad("{a} hangs on a wall, but there is no wall behind it.", { a: c.title }); else if (gap > 0.02) { c.x -= az[0] * gap; c.z -= az[1] * gap; }
    }
    const far = hypot(c.x - from.x, c.z - from.z); if (far > 0.005) { moved.push(c); most = max(most, far); }
    if (!c.stuck && c.front && c.t.mount !== "wall" && LEANS.has(c.t.shelf) && !guessed.includes(c) && !SEAT.test(c.type)) { const { az } = axes(c.aimDir), f = ahead(c, az, c.walls), b = ahead(c, [-az[0], -az[1]], c.walls); if (f != null && f < 0.15 && (b == null || b > 0.6)) bad("{a} has its front against the wall. facing is the way its front looks.", { a: c.title }); }
    if (c.wanted && c.wanted !== c.room) bad("{a}: it should be in {b}, but its point is in {c}.", { a: c.label, b: named(c.wanted), c: named(c.room) });
  }
  if (moved.length) fix("Moved to the inside of the wall, at most {n} cm: {l}.", { n: max(1, round(most * 100)), l: listed(moved.map((c) => c.title)) });

  // ---- in front of a door, and in each other
  const S = straightPlan(plan), doors = S.openings.filter((o) => /door/i.test(o.type)).flatMap((o) => { const w = S.wallList.find((q) => q.id === o.wall); if (!w) return []; const b = wallBox(w), { ax } = axes(b.aimDir), u = o.pos - b.w / 2; return [{ ...b, o, storey: w.storey || 0, x: b.x + ax[0] * u, z: b.z + ax[1] * u, w: max(0.3, o.width - 0.1), d: w.t + 1.2 }]; });
  const KIND = { door: "door {a}", slidingDoor: "sliding_door {a}", garageDoor: "garage_door {a}" };
  for (const c of L) if (c.room && !lies(c) && !c.on && c.y1 < 1.9) for (const o of doors) if (o.storey === c.storey && depth(c, { ...o, type: "" }) > 0.1) bad("{a} stands in front of {b}.", { a: c.title, b: [KIND[o.o.type] || "door {a}", { a: o.o.id }] });
  L.forEach((c, i) => { for (const q of L.slice(0, i)) if (q.storey === c.storey && collides(c, q)) bad("{a} stands in {b}.", { a: c.title, b: q.title }); });
  return L.map((c) => ({ type: c.type, name: c.name, x: r2(c.x), z: r2(c.z), storey: c.storey, aimDir: c.aimDir, m: c.m }));
}

/** The furniture in the small picture of the drawing: a box for each, with a line where its front is. */
export const picture = (list, storey) => list.filter((f) => f.storey === storey).map((f) => {
  const { ax, az } = axes(f.aimDir), w = f.m[0] / 200, d = f.m[1] / 200, p = (u, v) => `${r2(f.x + ax[0] * u * w + az[0] * v * d)},${r2(f.z + ax[1] * u * w + az[1] * v * d)}`;
  return `<polygon class="ppm" points="${p(-1, -1)} ${p(1, -1)} ${p(1, 1)} ${p(-1, 1)}"/><polyline class="ppm" points="${p(-0.8, 0.8)} ${p(0.8, 0.8)}"/>`;
}).join("");

/** What is saved for each piece, { id: value }, in the metres of the card, and how many were left out because something of the home's own stands there.
    from: { list, walls } as for the lamps of a file. there: the furniture of the home, { id: value }. */
/** Whether the drawing is still the house the furniture came with: not after Undo, and not when it is drawn over. */
export const sameHouse = (plan, from) => { const still = plan.wallList.filter((w) => from.walls.has(JSON.stringify([w.a, w.b]))).length; return !!plan.wallList.length && still * 2 >= plan.wallList.length; };
export function places(plan, from, there, { TYPES, newItemId, needsPot = () => false }) {
  const fresh = {}; let kept = 0;
  if (!sameHouse(plan, from)) return { fresh, kept };   // undone, or drawn over: the furniture belongs to another house
  const { dx, dz } = planMode(plan), box = (f, t, low) => ({ ...f, w: f.m[0] / 100, d: f.m[1] / 100, y1: low, y2: low + f.m[2] / 100, on: t.modeKey === "surface" && t.mount !== "wall" });
  const theirs = Object.values(there).filter((f) => f && TYPES[f.type] && Array.isArray(f.m)).map((f) => box(f, TYPES[f.type], f.y + (fromCeiling(TYPES[f.type]) ? 2 : (TYPES[f.type].upDrawn || 0) / 100))), mine = [];
  for (const q of from.list) {
    const t = TYPES[q.type]; if (!t) continue; const room = plan.room.find((r) => (r.storey || 0) === q.storey && inside([q.x, q.z], r.p)), low = room ? roomFloor(plan, q) + FLOOR : 0, H = heights(t, q.m, (room && (room.ceilHeight || ceilingOf(bodyIn(plan, room), room.storey))) || plan.ceilHeight || 2.4);
    let y = low + (fromCeiling(t) ? (room ? -FLOOR : 0) : t.modeKey === "roof" ? H.y1 - FLOOR : H.y1) - (t.mount === "wall" ? (t.upDrawn || 0) / 100 : 0);
    const f = { type: q.type, nameLabel: (q.name || say(t.nameLabel)).slice(0, 60), x: r2(q.x + dx), z: r2(q.z + dz), y, aimDir: q.aimDir, m: q.m.slice(), f: t.f.slice(0, 2) }, b = box(f, t, low + H.y1);
    const same = (o) => o.type === f.type && hypot(o.x - f.x, o.z - f.z) < 0.3 && abs(o.y1 - b.y1) < 0.5;
    if (theirs.some((o) => same(o) || collides(b, o))) { kept++; continue; }
    if (b.on) { const under = [...mine, ...theirs].filter((o) => !o.on && o.y2 - low < 1.6 && o.y2 > low && meets({ x: f.x, z: f.z, w: 0.02, d: 0.02, aimDir: 0 }, o)).sort((p, o) => o.y2 - p.y2)[0]; if (under) { y = under.y2; if (needsPot(q.type, under.type)) f.pot = true; } }   // on the table, the bench or the worktop under it
    f.y = round(y * 1000) / 1000; fresh[newItemId()] = f; mine.push(b);
  }
  return { fresh, kept };
}
// ---- the furniture of a home that Windowlit itself saved in a file (drawer-file.js): the same things, with the points in the metres of the drawing
const shifted = (f, dx, dz, n) => { const to = (q) => ({ ...q, ...(Number.isFinite(q.x) ? { x: round((q.x + dx) * n) / n } : {}), ...(Number.isFinite(q.z) ? { z: round((q.z + dz) * n) / n } : {}) }), u = to(f); if (obj(f.second)) u.second = to(f.second); return u; };
/** What the file has beside the drawing. things: the furniture of the home, painted: its surfaces. A photo on a surface lies in the home's own folder and cannot come along: photos says how many. */
export function packed(plan, things, painted) {
  const { dx, dz } = planMode(plan), own = Object.entries(things || {}).filter(([, f]) => obj(f)), all = Object.entries(painted?.surfaces || {}).filter(([, e]) => obj(e)), bib = all.filter(([, e]) => e.type === "bib");
  return { ...(own.length ? { furniture: Object.fromEntries(own.map(([id, f]) => [id, shifted(f, -dx, -dz, 1e4)])) } : {}), ...(bib.length ? { surfaces: Object.fromEntries(bib) } : {}), photos: all.length - bib.length };
}
/** The same out of a file, or null. A list is furniture that somebody else wrote. */
export function ownThings(file) {
  const some = (v) => obj(v) && Object.keys(v).length > 0, furniture = some(file.furniture) && Object.values(file.furniture).every(obj) ? file.furniture : null, surfaces = some(file.surfaces) ? file.surfaces : null;
  return furniture || surfaces ? { furniture: furniture || {}, surfaces: surfaces || {} } : null;
}
async function placeOwn(k, plan, from, K) {
  if (!sameHouse(plan, from)) return "";   // undone, or drawn over
  const { dx, dz } = planMode(plan); let n = 0, kept = 0, unknown = 0;
  if (Object.keys(from.own.furniture).length) k._fmStorage = await k._others(K.FM_KEY, (v) => {
    const there = { ...plan.items, ...v }, stands = Object.values(there); n = kept = unknown = 0; let written = 0;
    for (const [id, q] of Object.entries(from.own.furniture).slice(0, 2000)) {
      const f = shifted(q, dx, dz, 1e3);
      if (!f.type && !f.copyOf) { if (!(id in there) && K.validItems(id, f) === true) { v[id] = f; written++; } continue; }   // a thing of the house that was moved or hidden
      if (stands.some((o) => o && o.type === f.type && hypot(o.x - f.x, o.z - f.z) < 0.3 && abs(o.y - f.y) < 0.5)) { kept++; continue; }
      if (K.validItems(id, f) !== true) { unknown++; continue; }
      v[id in there ? K.newItemId() : id] = f; n++; written++;
    }
    return written ? null : { write: null };
  });
  if (Object.keys(from.own.surfaces).length) { const { norm } = await import("./surfaces.js"); await k._others("sg_ytor", (v) => { v.surfaces = { ...norm({ surfaces: from.own.surfaces }).surfaces, ...v.surfaces }; }, norm); }   // what is painted here already stays
  return [n && say("Pieces of furniture placed: {n}.", { n }), kept && say("Left out, because something of yours stands there: {n}.", { n: kept }), unknown && say("Furniture that this Windowlit does not know was left out: {n}.", { n: unknown })].filter(Boolean).join(" ");
}
/** The furniture that waits for Save, in the points of the home as what is there already: { id: value }. there: that, and what stands in the same place in both is left out. */
export function waiting(plan, from, there = {}) {
  if (!from?.own || !sameHouse(plan, from)) return {}; const { dx, dz } = planMode(plan), stands = Object.values(there), out = {};
  for (const [id, q] of Object.entries(from.own.furniture)) { const f = shifted(q, dx, dz, 1e3); if (f.type && !stands.some((o) => o && o.type === f.type && hypot(o.x - f.x, o.z - f.z) < 0.3 && abs((o.y || 0) - (f.y || 0)) < 0.5)) out["file:" + id] = f; }
  return out;
}
/** Puts them in the home as furniture that somebody has added there. What is there already stays as it is. Gives what to say about it. */
export async function place(k, plan, from) {
  try {
    const K = await import("./kit.js"); await K.types(); if (from.own) return await placeOwn(k, plan, from, K); let n = 0, kept = 0;
    k._fmStorage = await k._others(K.FM_KEY, (v) => { const r = places(plan, from, { ...plan.items, ...v }, K); n = 0; kept = r.kept; for (const [id, f] of Object.entries(r.fresh)) if (K.validItems(id, f) === true) { v[id] = f; n++; } return n ? null : { write: null }; });
    return [n && say("Pieces of furniture placed: {n}.", { n }), kept && say("Left out, because something of yours stands there: {n}.", { n: kept })].filter(Boolean).join(" ");
  } catch (e) { k._error("the furniture of the file", e); return say("The furniture could not be placed. Open the answer again to try once more."); }
}
