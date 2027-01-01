/* A drawing that somebody else wrote, most often an AI assistant with a floor plan in front of it. What is only written in another way (centimetres,
   points as {x, y}, a rectangle, floors counted from 1) is put right and told. What cannot be used is told with the wall or the room it is about.
   Nothing disappears without a word: planbuild.js leaves out what it cannot read, and says nothing. */
import { latin } from "./lang.js";
import { LIMIT, OPENING_STD, normPlan, planMode, surface, inside } from "./planbuild.js";
import { minWidth } from "./opening-type.js";
import { planForm, S_PLAN } from "./planbuild-format.js";
import { takeFurniture, checkFurniture } from "./plan-furniture.js";
import { leftOut } from "./plan-kept.js";
import { BREAK, HIP, LOWER, WALL } from "./roof-form.js";
import { ceilingOf, floorOf, bodyIn } from "./storey-heights.js";
import { axes } from "./wall-surfaces.js";
import { lowerPart } from "./over-rooms.js";
import { arcOf, lengthOf, nearest } from "./wall-arc.js";
import { straightPlan } from "./round-wall.js";
import { TOPS, leanIn } from "./wall-top.js";
import { HOLES, holeFault } from "./floor-holes.js";
import { tallLimit } from "./tall-windows.js";
import { ceilingHere, fillsHere, openingHere, windowHere } from "./land-sizes.js";
import { betweenRooms } from "./opening-styles.js";

const { abs, hypot, min, max, round } = Math;
const obj = (v) => !!v && typeof v === "object" && !Array.isArray(v), list = (v) => (Array.isArray(v) ? v : []);
const UNIT = { m: 1, meter: 1, meters: 1, metre: 1, metres: 1, cm: 0.01, centimeter: 0.01, centimeters: 0.01, centimetre: 0.01, centimetres: 0.01, mm: 0.001, millimeter: 0.001, millimeters: 0.001, millimetre: 0.001, millimetres: 0.001, ft: 0.3048, feet: 0.3048, foot: 0.3048, in: 0.0254, inch: 0.0254, inches: 0.0254 };
const word = (v) => String(v).trim().toLowerCase().replace(/[\s-]+/g, "_"), slug = (v) => String(v).normalize("NFKD").replace(/[^\w-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
const m2 = (n) => round(n * 100) / 100;
/** Corners that are less than a centimetre apart, or a wall that is less than a centimetre askew: nobody means that, and in whole centimetres they meet. A drawing without them keeps its millimetres. */
function uneven(d) {
  const pair = (a, b) => (Array.isArray(a) && Array.isArray(b) ? [[a, b]] : []), sides = [...d.walls.flatMap((w) => (obj(w) ? pair(w.a, w.b) : [])), ...d.rooms.flatMap((r) => (obj(r) && Array.isArray(r.p) ? r.p.flatMap((a, i) => pair(a, r.p[(i + 1) % r.p.length])) : []))], hair = (v) => abs(v) > 1e-6 && abs(v) < 0.01;
  if (sides.some(([a, b]) => hair(a[0] - b[0]) || hair(a[1] - b[1]))) return true;
  const P = sides.flat().sort((a, b) => a[0] - b[0]); return P.some((p, i) => { for (let j = i + 1; j < P.length && P[j][0] - p[0] < 0.01; j++) { const y = abs(P[j][1] - p[1]); if (y < 0.01 && (y > 1e-6 || P[j][0] - p[0] > 1e-6)) return true; } return false; });
}

/** Other names for a field. The first one that is there is used. */
const ALSO = {
  walls: { a: ["from", "start"], b: ["to", "end"], t: ["thickness", "width"], floor: ["level", "storey", "story"], facade: ["material"] },
  rooms: { p: ["points", "polygon", "corners", "outline", "vertices"], floor: ["level", "storey", "story"], area_id: ["area", "ha_area"], floor_material: ["material"], ceiling: ["ceiling_height"] },
  openings: { wall: ["wall_id"], pos: ["position", "offset"], entity: ["entity_id", "ha_entity"], sill: ["sill_height"] },
  bodies: { floors: ["storeys", "stories", "levels"], ceiling: ["ceiling_height", "height"] },
  roof: { shape: ["form", "type"], pitch: ["upper_pitch", "slope", "angle"], lower_pitch: ["steep_pitch", "lower_slope"], hip_pitch: ["end_pitch"], break: ["break_height", "break_at"] },
};
/** Everything else a wall, a room or an opening may hold, beside the names in S_PLAN. */
const TOP = { roof: "{a}: tops only counts under a flat roof. The roof decides how high the wall is.", floor: "{a}: tops does not count under another floor.", round: "{a}: tops is only for straight walls.", open: "{a}: tops does not count in a building without walls." };
const HOLE = { under: "{a}: hole {n} has no floor below it.", balcony: "{a}: hole {n} is in a balcony, which can have none.", out: "{a}: hole {n} is outside the room.", all: "{a}: the holes take the whole floor.", part: "{a}: a part of hole {n} is outside the room.", over: "{a}: hole {n} lies on another hole.", small: "{a}: hole {n} is very narrow." };
const OWN = { walls: ["id", "a", "b", "t", "locked", "arc", "tops"], rooms: ["id", "p", "holes", "area_id", "noArea", "measured", "written", "accepted", "size_from", "areaByName"], openings: ["id", "pos", "along", "at", "trim", "passage", "size_from", "written"], bodies: ["id", "ceiling_from"], top: ["v", "trim", "groundLevel", "items", "yard", "beds", "shell", "lights", "units", "unit", "type", "version", "created"] };
const NOTE = /^(_|\$|note|comment|description|title|source|author|area_m2|label|address)/i;
/** Other words for a value. */
const WORDS = {
  shape: { pitched: "gable", saddle: "gable", gabled: "gable", gable_roof: "gable", hipped: "hip", hip_roof: "hip", mono: "shed", mono_pitch: "shed", monopitch: "shed", skillion: "shed", lean_to: "shed", flat_roof: "flat",
    gambrel_roof: "gambrel", barn: "gambrel", dutch_gambrel: "gambrel", mansard_roof: "mansard", french: "mansard", halfhip: "half_hip", half_hipped: "half_hip", half_hip_roof: "half_hip", jerkinhead: "half_hip", clipped_gable: "half_hip", hipped_gable: "half_hip" },
  floor_material: { wood: "parquet", wooden: "parquet", hardwood: "parquet", laminate: "parquet", vinyl: "parquet", tiles: "tile", tiled: "tile", ceramic: "tile", stone: "slate", rug: "carpet" },
  get material() { return this.floor_material; },
  facade: { plaster: "puts", render: "puts", rendered: "puts", stucco: "puts", wood: "panel", wooden: "panel", timber: "panel", cladding: "panel", board_and_batten: "panel", vertical: "panel", horizontal: "lap", lap_siding: "lap", siding: "lap", weatherboard: "lap", clapboard: "lap", bricks: "brick" },
  openings: { windows: "window", doors: "door", garage: "garage_door", sliding: "sliding_door", patio_door: "sliding_door", front_door: "door", entrance: "door", interior_door: "door", exterior_door: "door", fixed_window: "window" },
  building: { villa: "house", detached: "house", townhouse: "house", flat: "apartment" }, bodies: { main: "house", villa: "house", patio: "patio_roof" },
};
const FACADE = { panel: "panel", lap: "lap", brick: "brick", puts: "puts", stone: "stone" };

/** Text with its values, in one language. say is lang.js for the person, english() for the assistant. */
export const english = (s, v = {}) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
/** What a note is about, with its own name in it: a part of the drawing, or a door or window by its type. The assistant reads the words of the file, the person a text in their language. */
const ABOUT = {
  walls: "walls {a}", rooms: "rooms {a}", openings: "openings {a}", bodies: "bodies {a}", ground: "ground {a}", decks: "decks {a}", lines: "lines {a}", trees: "trees {a}",
  door: "door {a}", window: "window {a}", sliding_door: "sliding_door {a}", garage_door: "garage_door {a}", glazing: "glazing {a}",
};
const about = (kind, a) => (a === "" ? [kind] : Object.hasOwn(ABOUT, kind) ? [ABOUT[kind], { a }] : ["{b} {a}", { a, b: kind }]);
const UNITS = ["centimetres", "millimetres", "feet", "inches"];
/** The notes as sentences. A value can be a note itself: ["walls {a}", { a: "north" }] or ["rooms"]. */
export const told = (notes, say) => notes.map(([s, v = {}]) => say(s, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Array.isArray(x) ? told([x], say)[0] : UNITS.includes(x) ? say(x) : x]))));

/** Resolve references before translating. Generic file notes have no geometry. */
export function noteParts(plan, [key, values = {}]) {
  const found = new Set(), add = v => { if (v) found.add(v); };
  const wall = id => add(plan.wallList.find(w => w.id === slug(id)));
  const room = id => plan.room.filter(r => r.id === slug(id) || r.nameLabel === id).forEach(add);
  for (const [k,v] of Object.entries(values)) {
    if (Array.isArray(v)) {
      const id = v[1]?.a;
      if (id == null) continue;
      if (/^walls? /.test(v[0])) wall(id);
      else if (/^rooms? /.test(v[0])) room(id);
      else {
        const opening = plan.openings.find(o => o.id === slug(id));
        if (opening) wall(opening.wall);
      }
    } else {
      const prefix = key.split("{" + k + "}")[0];
      if (/wall $/i.test(prefix)) wall(v);
      if (/room $/i.test(prefix) || (/^Rooms /.test(key) && ["a","b"].includes(k))) room(v);
    }
  }
  return [...found];
}

/** The drawing in an answer: the JSON alone, inside a code fence, or with words around it. */
export function read(raw, note = () => {}) {
  const text = String(raw || "").replace(/^\uFEFF/, "").trim();
  if (!text) return { error: ["There is nothing to read yet."] };
  const fence = [...text.matchAll(/```[\w-]*\s*\n([\s\S]*?)```/g)].map((q) => q[1].trim()).filter((q) => q[0] === "{" || q[0] === "[").sort((a, b) => b.length - a.length)[0];
  const from = text.indexOf("{"), to = text.lastIndexOf("}"), body = fence || (from >= 0 ? text.slice(from, to > from ? to + 1 : undefined) : "");
  if (!body) return { error: ["There is no drawing in the text. It has to be JSON that starts with {. If the assistant is asking you something, answer it there first."] };
  let x, last;
  for (const [s, mended] of [[body, false], [body.replace(/[\u201c\u201d]/g, '"').replace(/,(\s*[}\]])/g, "$1"), true]]) {
    try { x = JSON.parse(s); if (mended) note("Commas or quotation marks that JSON does not allow were put right."); break; } catch (e) { last = last || e; }
  }
  if (x === undefined) {
    const bare = body.replace(/"(?:[^"\\]|\\.)*"/g, ""), open = (bare.match(/[{[]/g) || []).length - (bare.match(/[}\]]/g) || []).length;
    if (open > 0) return { error: ["The drawing stops before it is finished (brackets never closed: {n}). Ask for the whole file again.", { n: open }] };
    const at = Number((/position (\d+)/.exec(last.message) || [])[1]);
    return { error: Number.isFinite(at) ? ["The text is not valid JSON. The fault is at line {n}.", { n: body.slice(0, at).split("\n").length }] : ["The text is not valid JSON."] };
  }
  if (obj(x) && !x.walls && !x.wallList && !x.rooms && !Array.isArray(x.floors)) { const inner = Object.values(x).filter((q) => obj(q) && (q.walls || q.wallList || q.rooms)); if (inner.length === 1) x = inner[0]; }
  return obj(x) ? { data: x } : { error: ["The drawing has to be one object with walls and rooms."] };
}

/** A length as a number: 3.5, "3,5" or "350 cm". */
function length(v) {
  if (typeof v === "number") return v;
  const q = typeof v === "string" && /^\s*(-?[\d.,]+)\s*([a-z]*)\s*$/i.exec(v); if (!q || (q[2] && !UNIT[q[2].toLowerCase()])) return NaN;
  return Number(q[1].replace(",", ".")) * (q[2] ? UNIT[q[2].toLowerCase()] : 1);
}
function crossing(p) {
  const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  for (let i = 0; i < p.length; i++) for (let k = i + 2; k < p.length; k++) {
    if (i === 0 && k === p.length - 1) continue;
    const a = p[i], b = p[i + 1], c = p[k], d = p[(k + 1) % p.length];
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return true;
  }
  return false;
}
// Check the opening cut by fitRoom in planbygge-stairs.js, in the local
// axes of the stairs. An L-shaped stair leaves its inner corner intact.
function checkStairs(plan, furniture, bad, who = x => x) {
  const stair = f => ["stairs", "stairPost", "returnStairs"].includes(f?.type) && Array.isArray(f.m);
  const items = Object.values(plan.items || {}).filter(stair), stairs = (furniture || []).filter(stair), above = straightPlan(plan);
  if (items.length) {
    const { dx, dz } = planMode(plan);
    for (const f of items) {
      const x = f.x - dx, z = f.z - dz;
      const room = plan.room.find(r => inside([x, z], r.p) && abs(floorOf(bodyIn(plan, r), r.storey) + (r.floor || 0) - f.y) < .12);
      if (room) stairs.push({ ...f, x, z, storey: room.storey });
    }
  }
  for (const f of stairs) {
    const { ax, az } = axes(f.aimDir), w = f.m[0] / 100, d = f.m[1] / 100;
    const size = min(.95, w * .48, d * .4);
    const runs = f.type === "stairPost" ? [[0, size, 0, d], [size, w, 0, size]] : [[0, w, 0, d]];
    for (const wall of above.wallList) {
      if (wall.storey !== f.storey + 1) continue;
      const dx = wall.b[0] - wall.a[0], dz = wall.b[1] - wall.a[1], length = hypot(dx, dz);
      if (!length) continue;
      const local = (s, n) => {
        const x = wall.a[0] + (s * dx - n * dz) / length - f.x, z = wall.a[1] + (s * dz + n * dx) / length - f.z;
        return [w / 2 + x * ax[0] + z * ax[1], d / 2 + x * az[0] + z * az[1]];
      };
      const hits = (a, b) => {
        if (b <= a) return false;
        const h = wall.t / 2, face = [local(a, h), local(b, h), local(b, -h), local(a, -h)];
        return runs.some(([left, right, back, front]) => {
          let cut = face;
          for (const edge of [p => left + .01 - p[0], p => p[0] - right + .01, p => back + .01 - p[1], p => p[1] - front + .01]) {
            cut = lowerPart(cut, edge);
            if (!cut) return false;
          }
          return true;
        });
      };
      const doors = above.openings.filter(o => o.wall === wall.id && /door/i.test(o.type)).sort((a,b) => a.pos - b.pos);
      let start = 0;
      for (const door of [...doors, { pos: length, width: 0 }]) {
        if (hits(start, door.pos - door.width / 2)) {
          bad("The stairs at ({x}, {z}) cross wall {a} on the floor above. Move the stairs or leave an opening in the wall.", { x: m2(f.x), z: m2(f.z), a: who(wall.of || wall.id) });
          break;
        }
        start = max(start, door.pos + door.width / 2);
      }
    }
  }
}

/** How much of the smaller room lies in the other one, 0 to 1. */
function shared(p, q) {
  const small = abs(surface(p)) <= abs(surface(q)) ? p : q, other = small === p ? q : p, xs = small.map((c) => c[0]), zs = small.map((c) => c[1]), x0 = min(...xs), z0 = min(...zs), w = max(...xs) - x0, h = max(...zs) - z0;
  let n = 0, both = 0;
  for (let i = 0; i < 24; i++) for (let k = 0; k < 24; k++) { const c = [x0 + w * (i + 0.5) / 24, z0 + h * (k + 0.5) / 24]; if (inside(c, small)) { n++; if (inside(c, other)) both++; } }
  return n ? both / n : 0;
}

/**
 * raw: the text, or what it held. home: { areas, states } from Home Assistant, to look up what the file links to, and kinds: { types, shelves }, the furniture catalogue.
 * Gives { plan, lights, count, fixed, wrong } or { error }, and furniture when there is some in it (plan-furniture.js). The notes are [text, values]: told() makes sentences of them.
 */
export function check(raw, home = {}) {
  const fixed = [], wrong = [], highOnes = [], seen = new Set();
  const once = (to) => (s, v) => { const id = s + JSON.stringify(v || {}); if (!seen.has(id)) { seen.add(id); to.push([s, v || {}]); } }, fix = once(fixed), bad = once(wrong);
  const got = typeof raw === "string" ? read(raw, fix) : obj(raw) ? { data: raw } : { error: ["The drawing has to be one object with walls and rooms."] };
  if (got.error) return { error: got.error, fixed: [], wrong: [] };
  if (Array.isArray(got.data.wallList)) { const plan = normPlan(got.data); checkStairs(plan, [], bad); return { plan, lights: [], count: counted(plan), fixed, wrong }; }   // saved from Windowlit
  const d = structuredClone(got.data);
  if (Number(d.v) > 2) bad("The drawing is of version {n}, which is newer than this Windowlit can read.", { n: Number(d.v) });

  // ---- where things stand: floors with walls of their own, doors and windows in lists of their own
  const nest = ["floors", "levels", "storeys"].find((k) => list(d[k]).some((q) => obj(q) && (q.walls || q.rooms)));
  if (nest) {
    const F = d[nest]; delete d[nest];
    for (const key of ["walls", "rooms", "openings", "doors", "windows", "lights", ...(F.some((q) => q && Array.isArray(q.furniture)) ? ["furniture"] : [])]) d[key] = [...list(d[key]), ...F.flatMap((q, i) => list(q && q[key]).map((x) => (obj(x) ? { floor: i, ...x } : x)))];
    fix("The walls and rooms were in a list for each floor. They were put together, with the number of the floor on each one.");
  }
  d.walls = list(d.walls); d.rooms = list(d.rooms); d.openings = list(d.openings); const things = takeFurniture(d);
  for (const [key, type] of [["doors", "door"], ["windows", "window"]]) if (Array.isArray(d[key])) { d.openings.push(...d[key].map((o) => (obj(o) ? { type, ...o } : o))); if (d[key].length) fix("The list {a} was moved into openings.", { a: key }); delete d[key]; }
  if (!d.walls.length && !d.rooms.length) return { error: ["The drawing has no walls and no rooms."], fixed: [], wrong: [] };
  d.walls.forEach((w, i) => { if (!obj(w)) return; for (const [key, type] of [["openings", ""], ["doors", "door"], ["windows", "window"]]) if (Array.isArray(w[key])) { w.id ??= "w" + (i + 1); d.openings.push(...w[key].filter(obj).map((o) => ({ ...(type ? { type } : {}), ...o, wall: w.id }))); delete w[key]; } });

  // ---- the names of the fields
  const rename = (part, items) => { for (const x of items) if (obj(x)) for (const [name, others] of Object.entries(ALSO[part])) if (!(name in x)) { const o = others.find((q) => q in x); if (o && !(part === "openings" && o === "position" && typeof x[o] === "object")) { x[name] = x[o]; delete x[o]; fix("{a}: {b} is called {c}.", { a: part, b: o, c: name }); } } };
  if (!Array.isArray(d.bodies)) d.bodies = obj(d.bodies) ? [d.bodies] : [];
  if (!obj(d.bodies[0])) d.bodies = [{ id: "k1" }];
  const body = d.bodies[0];
  for (const [from, to] of [["floors", "floors"], ["storeys", "floors"], ["ceiling", "ceiling"], ["ceiling_height", "ceiling"], ["roof", "roof"]]) if (from in d && !Array.isArray(d[from])) { if (!(to in body)) { body[to] = d[from]; fix("{a} was moved to the building, in bodies.", { a: from }); } delete d[from]; }
  for (const b of d.bodies) if (obj(b) && typeof b.roof === "string") b.roof = { shape: b.roof };
  for (const part of Object.keys(ALSO)) rename(part, part === "roof" ? d.bodies.map((b) => obj(b) && b.roof) : d[part]);
  if (typeof d.building === "string") d.building = { type: d.building };
  const areas = obj(home.areas) ? home.areas : null, states = obj(home.states) ? home.states : null;

  // ---- points: [x, y], and in metres
  const point = (v) => {
    const q = Array.isArray(v) && v.length === 2 ? v : obj(v) && "x" in v && ("y" in v || "z" in v) ? [v.x, "y" in v ? v.y : v.z] : null; if (!q) return null;
    if (q !== v) fix("Points were written as {x, y}. They are now [x, y].");
    const p = q.map(length); return p.every(Number.isFinite) ? p : null;
  };
  for (const w of d.walls) if (obj(w)) {
    if (!("a" in w) && "x1" in w && "x2" in w) { w.a = [w.x1, w.y1 ?? w.z1]; w.b = [w.x2, w.y2 ?? w.z2]; for (const k of ["x1", "y1", "z1", "x2", "y2", "z2"]) delete w[k]; fix("Walls had x1, y1, x2 and y2. They now have a and b."); }
    if (!("a" in w) && list(w.p || w.points).length === 2) { [w.a, w.b] = w.p || w.points; delete w.p; delete w.points; fix("Walls had a list of two points. They now have a and b."); }
    w.a = point(w.a); w.b = point(w.b);
  }
  for (const r of d.rooms) if (obj(r)) {
    if (!("p" in r) && "x" in r && ("y" in r || "z" in r)) {
      const x = length(r.x), z = length(r.y ?? r.z), w = length(r.w ?? r.width), h = length(r.h ?? r.d ?? r.depth ?? r.height ?? r.length);
      if ([x, z, w, h].every(Number.isFinite)) { r.p = [[x, z], [x + w, z], [x + w, z + h], [x, z + h]]; fix("Rooms were rectangles with x, y, width and depth. They now have corners."); for (const k of ["x", "y", "z", "w", "h", "d", "width", "depth", "height", "length"]) delete r[k]; }
    }
    r.asked = list(r.p).length; r.p = list(r.p).map(point).filter(Boolean);
    if (Array.isArray(r.floors)) r.floors = r.floors.filter(obj).map((f) => ({ ...f, p: list(f.p).map(point).filter(Boolean) }));
    if (r.holes != null) { r.holesAsked = list(r.holes).length || 1; r.holes = list(r.holes).map((h) => ({ p: list(Array.isArray(h) ? h : obj(h) && (h.p || h.points || h.corners)).map(point).filter(Boolean) })); }
    const a = r.p[0], b = r.p.at(-1); if (r.p.length > 3 && hypot(a[0] - b[0], a[1] - b[1]) < 1e-6) { r.p.pop(); r.asked--; }   // closed twice
  }
  const outdoor = [d.plot, ...["ground", "decks", "lines", "trees", "heights"].flatMap((k) => list(d[k]))].filter(obj);
  for (const x of outdoor) if (Array.isArray(x.p)) x.p = x.p.map((q) => point(q) || q);
  const lights = list(d.lights).filter(obj); delete d.lights;
  for (const q of lights) if (!("x" in q)) { const p = point(q.at || q.p || q.position); if (p) [q.x, q.z] = p; } else { q.x = length(q.x); q.z = length(q.z ?? q.y); delete q.y; }
  for (const o of d.openings) if (obj(o)) { const p = point(o.at || (obj(o.position) || Array.isArray(o.position) ? o.position : null) || ("x" in o ? o : null)); if (p) o.at = p; else delete o.at; for (const k of ["position", "x", "y", "z"]) delete o[k]; }
  const spots = () => [...d.walls.flatMap((w) => [w && w.a, w && w.b]), ...d.rooms.flatMap((r) => (r && r.p) || [])].filter(Boolean);
  const move = (f) => {
    const all = (p) => p.map((q) => (Array.isArray(q) && q.length === 2 ? f(q) : q));
    for (const w of d.walls) if (obj(w)) { if (w.a) w.a = f(w.a); if (w.b) w.b = f(w.b); }
    for (const r of d.rooms) if (obj(r)) { r.p = all(r.p); for (const f of [...list(r.floors), ...list(r.holes)]) f.p = all(f.p); }
    for (const o of d.openings) if (obj(o) && o.at) o.at = f(o.at);
    for (const x of outdoor) { if (Array.isArray(x.p)) x.p = all(x.p); else if (Number.isFinite(length(x.x))) { const k = "z" in x ? "z" : "y", q = f([length(x.x), length(x[k])]); x.x = q[0]; x.z = q[1]; } }
    for (const q of lights) { if (Number.isFinite(q.x) && Number.isFinite(q.z)) [q.x, q.z] = f([q.x, q.z]); }
  };
  const P = spots(), box = P.length ? [min(...P.map((q) => q[0])), min(...P.map((q) => q[1])), max(...P.map((q) => q[0])), max(...P.map((q) => q[1]))] : [0, 0, 0, 0], w0 = box[2] - box[0], h0 = box[3] - box[1];
  const said = UNIT[word(d.units || d.unit || "")], far = (s) => abs(Math.log(max(w0 * h0, 1e-9) * s * s / 100));   // a home covers about 100 m²
  let scale = said || 1, shift = [0, 0]; if (!said && max(w0, h0) > 100) scale = far(0.01) <= far(0.001) ? 0.01 : 0.001;
  const NAME = { 0.01: "centimetres", 0.001: "millimetres", 0.3048: "feet", 0.0254: "inches" };
  if (scale !== 1) { move((q) => [q[0] * scale, q[1] * scale]); fix("The points were in {a}. They are now in metres: the house is {b} × {c} m.", { a: NAME[scale], b: m2(w0 * scale), c: m2(h0 * scale) }); }
  if (P.length && max(...box.map((v) => abs(v * scale))) > LIMIT.coord && max(w0, h0) * scale < 2 * LIMIT.coord) { const x = box[0] * scale, z = box[1] * scale; shift = [x, z]; move((q) => [q[0] - x, q[1] - z]); fix("The house was far from the point 0, 0. It was moved there."); }
  if (P.length && max(w0, h0) * scale < 2) bad("The house is only {a} × {b} m. Points are in metres.", { a: m2(w0 * scale), b: m2(h0 * scale) });
  if (uneven(d)) move((q) => q.map((v) => round(v * 100) / 100));
  delete d.units; delete d.unit;

  // ---- ids, floors and words
  for (const w of d.walls) if (obj(w) && w.inside) { w.inside = list(w.inside).filter(obj); for (const s of w.inside) s.room = slug(s.room ?? ""); }
  const ids = new Map(), twice = new Set();
  const id = (x, i, pre) => { const own = x.id ?? pre + (i + 1), s = slug(own) || pre + (i + 1); x.id = s; return [String(own), s]; };
  const names = new Map(), who = (w) => names.get(w) ?? w;
  d.walls = d.walls.filter((w, i) => {
    if (!obj(w)) { bad("Wall number {n} is not an object with a and b.", { n: i + 1 }); return false; }
    const [own, s] = id(w, i, "w"); if (ids.has(own) || names.has(s)) twice.add(own); else { ids.set(own, s); names.set(s, own); }
    if (!w.a || !w.b) { bad("Wall {a}: a and b have to be two points, [x, y].", { a: own }); return false; }
    if (hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) < 0.05) { bad("Wall {a}: it starts and ends in the same place.", { a: own }); return false; }
    return true;
  });
  const roomName = (r) => String(r.name || r.id);
  d.rooms = d.rooms.filter((r, i) => {
    if (!obj(r)) { bad("Room number {n} is not an object with a name and corners.", { n: i + 1 }); return false; }
    id(r, i, "r"); const a = roomName(r), asked = r.asked; delete r.asked;
    if (r.holes) { const n = r.holesAsked; delete r.holesAsked; r.holes = r.holes.filter((h) => h.p.length > 2).slice(0, HOLES); if (r.holes.length < n) bad("Room {a}: holes that could not be used: {n}. Each needs at least three corners in p, and a room has at most {m}.", { a, n: n - r.holes.length, m: HOLES }); if (!r.holes.length) delete r.holes; }
    if (r.p.length < asked) bad("Room {a}: corners that are not points, [x, y]: {n}.", { a, n: asked - r.p.length });
    if (r.p.length < 3) { bad("Room {a}: it needs at least three corners in p.", { a }); return false; }
    if (r.p.length > LIMIT.corner) bad("Room {a}: at most {n} corners are used.", { a, n: LIMIT.corner });
    if (abs(surface(r.p)) < 0.25) { bad("Room {a}: it is smaller than 0.25 m².", { a }); return false; }
    if (crossing(r.p)) bad("Room {a}: its sides cross each other. Give the corners in order around the room.", { a });
    return true;
  });
  const GROUND = { basement: -1, cellar: -1, ground: 0, ground_floor: 0, first: 0, main: 0, second: 1, upper: 1, upstairs: 1, top: 1 }, levelled = [...d.walls, ...d.rooms, ...lights];
  for (const x of levelled) { if (x.floor == null || x.floor === "") { x.floor = 0; continue; } const n = Number(x.floor); x.floor = Number.isFinite(n) ? n : GROUND[word(x.floor)] ?? (bad("{a}: the floor {b} is not a number. The ground floor is 0.", { a: String(x.name || x.id || x.entity), b: String(x.floor) }), 0); }
  const lowest = levelled.length ? min(...levelled.map((x) => x.floor)) : 0;
  if (lowest !== 0) { for (const x of levelled) x.floor -= lowest; fix("The floors were counted from {n}. The lowest floor is now 0.", { n: lowest }); }
  if (lowest === -1 && body && body.base == null) { const c = Number(list(body.ceilings)[0]) || Number(body.ceiling) || 2.4; body.base = -min(3, c); fix("Floor −1 was drawn as a basement, {n} m below the ground floor.", { n: round((c + 0.3) * 10) / 10 }); }   // counted from the ground: what is under 0 is under the ground
  const several = d.bodies.length > 1;
  for (const b of d.bodies) if (obj(b)) {
    const mine = levelled.filter((x) => !several || (b === body ? !x.body || x.body === b.id || x.body === "k1" : x.body === b.id)), need = max(0, ...mine.map((x) => round(x.floor))) + 1, has = Number(b.floors) || 1;
    if (need > LIMIT.storeys) bad("There are {a} floors. Windowlit shows at most {b}.", { a: need, b: LIMIT.storeys });
    if (need > has) { b.floors = min(need, LIMIT.storeys); if (b.floors > has) fix("The building was given {n} floors, as many as its walls and rooms use.", { n: b.floors }); }
  }
  const known = new Set(d.bodies.filter(obj).map((b) => b.id));
  for (const x of [...d.walls, ...d.rooms]) if (x.body && x.body !== "k1" && !known.has(x.body)) { bad("{a}: there is no building {b} in bodies.", { a: String(x.name || who(x.id)), b: String(x.body) }); delete x.body; }

  const choose = (x, field, allowed, other, where) => {
    const v = x[field]; if (v == null || v === "") { delete x[field]; return; } if (allowed.includes(v)) return;
    const w = word(v), to = allowed.includes(w) ? w : (other || {})[w];
    if (to) { x[field] = to; if (w !== to) fix("{a}: {b} is written {c}.", { a: field, b: String(v), c: to === "puts" ? "plaster" : to }); return; }
    delete x[field]; bad("{a}: {b} is not a word for {c}. Use one of: {d}.", { a: where, b: String(v), c: field, d: allowed.map((q) => (q === "puts" ? "plaster" : q)).join(", ") });
  };
  const label = (part, x) => about(part, String((part === "walls" ? who(x.id) : part === "openings" ? x.id : x.name || x.id) ?? "").trim());
  const go = (x, schema, part, where) => { for (const [, en, s] of schema) if (en in x) { if (Array.isArray(s)) for (const q of Array.isArray(x[en]) ? x[en] : [x[en]]) { if (obj(q)) go(q, s, en, part === "plan" ? label(en, q) : where); } else if (s) choose(x, en, Object.values(s), en === "type" ? WORDS[part] : WORDS[en], where); } };
  go(d, S_PLAN, "plan", "");
  for (const w of d.walls) choose(w, "facade", Object.keys(FACADE), WORDS.facade, label("walls", w));
  for (const [part, extra] of Object.entries(OWN)) {
    const S = part === "top" ? S_PLAN : S_PLAN.find((q) => q[1] === part)[2], ok = new Set([...S.map((q) => q[1]), ...extra]);
    for (const x of part === "top" ? [d] : d[part]) if (obj(x)) for (const k of Object.keys(x)) if (!ok.has(k)) { if (!NOTE.test(k) && !(Array.isArray(x[k]) && !x[k].length)) fix(part === "top" ? "{a} is not known here. It is kept in the drawing, but not drawn." : "{b} in {a} is not known here. It is kept in the drawing, but not drawn.", part === "top" ? { a: k } : { a: part, b: k }); }
  }

  // ---- lengths that can only be in another unit
  // Unlabelled dimensions in a feet drawing are in feet too. Explicit suffixes take priority.
  const feet = value => said === 0.3048 && !/[a-z]\s*$/i.test(String(value));
  const size = (x, field, lo, hi, where) => {
    if (x[field] == null || x[field] === "") { delete x[field]; return; }
    const v = length(x[field]), s = (feet(x[field]) ? [said] : [1, 0.01, 0.001]).find((q) => v * q <= hi + 1e-9 && v * q >= lo - 1e-9 && (q === 1 || q === said || v > hi));
    if (!s) { delete x[field]; bad("{a}: {b} is {c}. It has to be between {d} and {e} m.", { a: where, b: field, c: String(Number.isFinite(v) ? m2(v) : v), d: lo, e: hi }); return; }
    x[field] = v * s; if (s !== 1) fix("{a} was in {b}. It is now in metres.", { a: field, b: NAME[s] });
  };
  for (const b of d.bodies) if (obj(b)) { size(b, "ceiling", 2, 5, label("bodies", b)); size(b, "base", -3, 3, label("bodies", b));
    if ("ceilings" in b) b.ceilings = list(b.ceilings).slice(0, LIMIT.storeys).map((v) => { const x = { ceiling: v }; if (v != null) size(x, "ceiling", 2, 5, label("bodies", b)); return x.ceiling ?? null; }); }
  { const v = d.groundLevel, n = typeof v === "number" ? v : Number.NaN; if (v != null && v !== "" && n > 0 && n <= 1.5) { d.groundLevel = -n; fix("groundLevel is how far down the ground is, so {a} became {b}.", { a: m2(n), b: m2(-n) }); } else if (v != null && v !== "" && !(n >= -1.5 && n <= 0)) { delete d.groundLevel; bad("groundLevel is {a}. It has to be between {b} and 0 m.", { a: String(v), b: -1.5 }); } }
  for (const b of d.bodies) if (obj(b) && obj(b.roof)) {   // only the roofs with a break have these, and they are told when they cannot be right
    const r = b.roof, where = label("bodies", b), broken = { gambrel: "gambrel", mansard: "mansard", half_hip: "halfHip" }[r.shape];
    const angle = (field, [lo, hi]) => { if (r[field] == null || r[field] === "") { delete r[field]; return; } const v = Number(String(r[field]).replace(/\s*(°|deg(rees)?)$/i, "")); if (v >= lo && v <= hi) r[field] = v; else { delete r[field]; bad("{a}: {b} is {c}. It has to be between {d} and {e} degrees.", { a: where, b: field, c: Number.isFinite(v) ? m2(v) : "?", d: lo, e: hi }); } };
    if (r.shape !== "flat" && r.shape !== "none") size(r, "wall_height", ...WALL, where); else delete r.wall_height;
    if (broken) { angle("pitch", [5, 50]); angle("lower_pitch", LOWER); angle("hip_pitch", HIP); size(r, "break", ...BREAK, where); }
    else for (const f of ["lower_pitch", "hip_pitch", "break"]) if (r[f] != null) { delete r[f]; bad("{a}: {b} is only for a roof with the shape {c}.", { a: where, b: f, c: f === "hip_pitch" ? "half_hip" : f === "break" ? "gambrel, mansard, half_hip" : "gambrel, mansard" }); }
  }
  const fills = fillsHere(home), metre = (v) => v.toLocaleString(latin(home.locale?.language || home.language || "en"), { minimumFractionDigits: 1, maximumFractionDigits: 2, useGrouping: false });   // what is not in the file gets the usual size of the country, and is said to be a guess (land-sizes.js)
  if (fills) for (const b of d.bodies) if (obj(b) && b.ceiling == null && !(list(b.ceilings).length >= (Number(b.floors) || 1) && b.ceilings.every((v) => v != null))) { b.ceiling = ceilingHere(home); b.ceiling_from = "guess"; fix("The ceiling height was missing. {a} m was used, which is a guess: measure it.", { a: metre(b.ceiling) }); }
  const ceil = (x) => { const b = d.bodies.find((q) => obj(q) && x.body && q.id === x.body) || body; return ceilingOf({ ceilings: b.ceilings, ceilHeight: b.ceiling || 2.4 }, round(x.floor || 0)); };
  for (const w of d.walls) size(w, "t", 0.05, 1, label("walls", w));
  for (const w of d.walls) if (w.arc != null && w.arc !== "" && !(abs(Number(w.arc)) <= 180)) { bad("{a}: {b} is {c}. It has to be between {d} and {e} degrees.", { a: label("walls", w), b: "arc", c: Number.isFinite(Number(w.arc)) ? m2(Number(w.arc)) : "?", d: -180, e: 180 }); delete w.arc; }   // how much a round wall turns (round-wall.js)
  for (const w of d.walls) if (w.tops != null) {   // the heights at a and b (wall-top.js)
    if (!Array.isArray(w.tops) || w.tops.length !== 2 || w.tops.some((v) => v == null || v === "")) { delete w.tops; bad("{a}: tops has to be two heights, [at a, at b].", { a: label("walls", w) }); continue; }
    const T = w.tops.map((v) => { const x = { tops: v }; size(x, "tops", ...TOPS, label("walls", w)); return x.tops; }); if (T.every(Number.isFinite)) w.tops = T; else delete w.tops;
  }
  for (const r of d.rooms) { size(r, "ceiling", 2, 5, label("rooms", r)); size(r, "base", -1.5, 1.5, label("rooms", r)); }

  // ---- doors and windows on their walls
  const W = Object.fromEntries(d.walls.map((w) => [w.id, w])), L = (w) => hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), along = (w, q) => arcOf(w) ? nearest(w, q).s * L(w) / lengthOf(w) : ((q[0] - w.a[0]) * (w.b[0] - w.a[0]) + (q[1] - w.a[1]) * (w.b[1] - w.a[1])) / L(w);
  const beside = (w, q) => { if (arcOf(w)) return nearest(w, q).d; const s = min(L(w), max(0, along(w, q))) / L(w); return hypot(w.a[0] + (w.b[0] - w.a[0]) * s - q[0], w.a[1] + (w.b[1] - w.a[1]) * s - q[1]); };
  d.openings = d.openings.filter((o, i) => {
    if (!obj(o)) { bad("Door or window number {n} is not an object.", { n: i + 1 }); return false; }
    id(o, i, "o"); const type = o.type || "door", a = about(type, o.id);
    if (o.wall == null && o.at) { const near = [...d.walls].sort((p, q) => beside(p, o.at) - beside(q, o.at))[0]; if (near && beside(near, o.at) < 0.5) { o.wall = who(near.id); fix("{a} had a point and no wall. It was put on wall {b}, the nearest one.", { a, b: who(near.id) }); } }
    const own = String(o.wall ?? ""), w = W[ids.get(own)];
    if (!w) { bad(own ? "{a}: there is no wall {b}." : "{a}: it does not say which wall it is on.", { a, b: own }); return false; }
    if (twice.has(own)) bad("{a}: more than one wall has the id {b}. It was put on the first one.", { a, b: own });
    o.wall = w.id; const len = L(w), top = ceil(w), std = OPENING_STD[{ window: "windowPane", garage_door: "garageDoor", sliding_door: "slidingDoor", glazing: "glazing", custom: "free" }[type] || "door"], doorlike = /door/.test(type), low = minWidth(type === "glazing" ? "glazing" : "door");
    for (const [k, l, h] of [["width", low, 6], ["height", 0.3, 5], ["sill", 0, 4]]) size(o, k, l, h, a);
    if (o.at) { o.pos ??= along(w, o.at); delete o.at; }
    const width = o.width ?? std.width;
    if (width > len - 0.1 + 1e-9) { bad("{a}: it is {b} m wide and wall {c} is {d} m long.", { a, b: m2(width), c: own, d: m2(len) }); if (len - 0.1 < low) return false; }
    if (o.pos == null || o.pos === "") { delete o.pos; fix("{a} has no pos. It was put in the middle of wall {b}.", { a, b: own }); }
    else {
      const v = length(o.pos), s = (feet(o.pos) ? [said] : [1, scale, 0.01, 0.001]).find((q) => v * q <= len + 0.01 && v >= 0);
      if (s == null) { bad("{a}: pos is {b} and wall {c} is {d} m long. pos is the distance from a to the middle of the opening.", { a, b: String(m2(v)), c: own, d: m2(len) }); delete o.pos; }
      else {
        o.pos = v * s; if (s !== 1) fix("{a} was in {b}. It is now in metres.", { a: "pos", b: NAME[s] });
        if (width <= len - 0.1 && (o.pos < width / 2 - 0.05 || o.pos > len - width / 2 + 0.05)) bad("{a}: it goes past the end of wall {b}. pos is the distance from a to the middle of the opening.", { a, b: own });
      }
    }
    const sill = doorlike ? 0 : o.sill ?? std.sill;
    if (o.height && (sill + o.height > top - 0.05 + 1e-9 || d.walls.some((q) => q.tops))) highOnes.push([o, a, top, sill]);   // a window may go up into the floor above: the finished drawing knows
    if (o.entity != null) { const e = String(o.entity); if (!/^[a-z_]+\.\w+$/.test(e) || (states && !states[e])) { bad("{a}: there is no {b} in Home Assistant.", { a, b: e }); delete o.entity; } }
    return true;
  });
  for (const w of d.walls) {
    const mine = d.openings.filter((o) => o.wall === w.id && o.pos != null).map((o) => [o, o.width ?? 0.9]).sort((a, b) => a[0].pos - b[0].pos);
    for (let i = 1; i < mine.length; i++) { const [p, a] = mine[i - 1], [q, b] = mine[i], sa = p.sill || 0, sb = q.sill || 0; if (q.pos - b / 2 < p.pos + a / 2 - 0.02 && !(p.height && sa + p.height <= sb) && !(q.height && sb + q.height <= sa)) bad("{a} and {b} are in the same place on wall {c}.", { a: about(p.type || "door", p.id), b: about(q.type || "door", q.id), c: who(w.id) }); }
  }
  if (twice.size && ![...twice].some((t) => d.openings.some((o) => o.wall === ids.get(t)))) fix("Walls with the same id were given ids of their own: {a}.", { a: [...twice].join(", ") });

  // ---- what the rooms are in Home Assistant, and whether they lie on each other
  const taken = new Map(), plain = (s) => slug(s).toLowerCase();
  for (const r of d.rooms) {
    if (r.area_id == null || r.area_id === "") { delete r.area_id; continue; }
    const v = String(r.area_id), a = roomName(r);
    if (areas && Object.keys(areas).length && !areas[v]) {
      const hit = Object.values(areas).find((q) => q && (plain(q.area_id) === plain(v) || plain(q.name || "") === plain(v)));
      if (hit) { r.area_id = hit.area_id; fix("Room {a}: the area {b} has the id {c}.", { a, b: v, c: hit.area_id }); } else { bad("Room {a}: there is no area {b} in Home Assistant.", { a, b: v }); delete r.area_id; continue; }
    }
    if (taken.has(r.area_id)) bad("Rooms {a} and {b} have the same area, {c}.", { a: taken.get(r.area_id), b: a, c: r.area_id }); else taken.set(r.area_id, a);
  }
  d.rooms.forEach((r, i) => { for (const q of d.rooms.slice(0, i)) if (round(q.floor) === round(r.floor) && shared(r.p, q.p) > 0.1) bad("Rooms {a} and {b} lie on top of each other.", { a: roomName(q), b: roomName(r) }); });
  for (const [k, part] of [["wallList", "walls"], ["room", "rooms"], ["openings", "openings"], ["bodyList", "bodies"]]) if (d[part].length > LIMIT[k]) bad("There are {a} {b}. The first {c} are used.", { a: d[part].length, b: [part], c: LIMIT[k] });

  // ---- lamps: a point and a floor
  const lamps = lights.flatMap((q) => {
    const ent = String(q.entity ?? q.entity_id ?? q.id ?? "");
    if (!/^light\.\w+$/.test(ent) || (states && !states[ent])) { bad("{a}: there is no {b} in Home Assistant.", { a: "lights", b: ent || "?" }); return []; }
    if (![q.x, q.z].every(Number.isFinite)) { bad("{a}: it needs a point, x and y.", { a: ent }); return []; }
    const r = d.rooms.find((s) => round(s.floor) === round(q.floor) && inside([q.x, q.z], s.p)); if (!r) { bad("{a}: its point is in no room.", { a: ent }); return []; }
    if (q.height != null) size(q, "height", 0, 5, ent);
    return [{ ent, x: q.x, z: q.z, storey: round(q.floor), ...(q.height != null ? { high: q.height } : {}) }];
  });

  for (const x of [...list(d.trees), ...list(d.heights)]) if (obj(x) && !("z" in x) && "y" in x) { x.z = x.y; delete x.y; }
  const before = { walls: d.walls.length, rooms: d.rooms.length, openings: d.openings.length }, first = planForm({ v: 2, ...d }), plan = fills && usualSizes(d.openings, first, home, (what, n, sizes) => fix(what === "door" ? "Doors without a size: {n}. They were given {a} m, which is a guess: measure them." : "Windows without a size: {n}. They were given {a} m, which is a guess: measure them.", { n, a: sizes.map((q) => q.map(metre).join(" × ")).join(", ") })) ? planForm({ v: 2, ...d }) : first, count = counted(plan);
  for (const [o, a, top, sill] of highOnes) { const q = plan.openings.find((x) => x.id === o.id); if (!q || q.sill + q.height < sill + o.height - 0.01) { const w = q && plan.wallList.find((x) => x.id === q.wall), at = w && tallLimit(plan, q, w); if (at && (at.why === "roof" || at.why === "top")) bad("{a}: the wall is only {b} m high there. It was made to fit.", { a, b: m2(at.top) }); else bad("{a}: it is higher than the ceiling, {b} m. It was made to fit.", { a, b: m2(top) }); } }
  const lean = leanIn(plan); for (const w of plan.wallList) if (w.tops && TOP[lean.why(w)]) bad(TOP[lean.why(w)], { a: about("walls", who(w.id)) });
  for (const r of plan.room) (r.holes || []).forEach((h, i) => { const f = HOLE[holeFault(r, i)]; if (f) bad(f, { a: about("rooms", String(r.nameLabel || r.id)), n: i + 1 }); });
  // Whatever was left out without a word above
  for (const [part, max_] of [["walls", LIMIT.wallList], ["rooms", LIMIT.room], ["openings", LIMIT.openings]]) { const n = min(before[part], max_) - count[part]; if (n > 0) bad("{n} of the {a} could not be used.", { n, a: [part] }); }
  for (const note of leftOut({ ...d, walls: [], rooms: [], openings: [], bodies: [] }, plan)) bad("{a} could not be used.", { a: note });
  const furniture = things && checkFurniture(things, plan, { fix, bad, length, scale, shift, lowest, ground: GROUND, who, kinds: home.kinds });
  checkStairs(plan, furniture, bad, who);
  return { plan, lights: lamps, count, fixed, wrong, ...(things ? { furniture } : {}) };
}
/** Has it room there, below the ceiling and beside the others on its wall? p: the opening as it is without the size of the country. */
const hasRoom = (plan, w, p, s) => p.pos - s.width / 2 >= 0.05 && p.pos + s.width / 2 <= hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) - 0.05 && p.sill + s.height <= plan.ceilHeight - 0.05 && !plan.openings.some((q) => q !== p && q.wall === p.wall && Math.abs(q.pos - p.pos) < (q.width + s.width) / 2);
/** Gives the doors and windows that lack a width or a height the usual one of the country, a door by whether it is between two rooms, and marks them as guesses (opening-source.js). A window is as before where the country has no size of its own or the wall no room for it.
 *  plan: the drawing as it is without. told("door" or "window", n, sizes). True when there were any. */
function usualSizes(openings, plan, home, told) {
  const seen = { door: new Map(), window: new Map() }, n = { door: 0, window: 0 };
  for (const o of openings) {
    const type = o.type || "door", p = Object.hasOwn(n, type) && (o.width == null || o.height == null) && !o.size_from && plan.openings.find((q) => q.id === o.id), w = p && plan.wallList.find((q) => q.id === p.wall); if (!w) continue;
    const s = type === "door" ? openingHere(home, "door", OPENING_STD.door, betweenRooms(plan, w, p.pos)) : windowHere(home, OPENING_STD.windowPane); if (!s || (type === "window" && !hasRoom(plan, w, p, { width: o.width ?? s.width, height: o.height ?? s.height }))) continue;
    const written = ["width", "height", ...(type === "window" ? ["sill"] : []), "pos"].filter((k) => o[k] != null).map((what) => ({ what, m: o[what] }));
    o.width ??= s.width; o.height ??= s.height; o.size_from = "guess"; if (written.length) o.written = written; seen[type].set(`${o.width}x${o.height}`, [o.width, o.height]); n[type]++;
  }
  for (const k of ["door", "window"]) if (n[k]) told(k, n[k], [...seen[k].values()]); return n.door + n.window > 0;
}
const counted = (p) => ({ walls: p.wallList.length, rooms: p.room.length, openings: p.openings.length });

/** What the person sends back: only what the assistant has to change. */
export const reply = (r) => ["Windowlit read the drawing, but this is not right yet:", "", ...told(r.error ? [r.error] : r.wrong, english).map((s) => "- " + s), "", "Correct it and answer with the whole JSON file again."].join("\n");
