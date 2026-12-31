/* What is furnished goes with what it stands on when the floors or the ground get other heights in a drawing.
   A storey can get another ceiling height, and a building another floor: what stands on a floor or hangs on its walls goes with that floor, and what hangs from a ceiling with the ceiling.
   The floor of the house can stand higher or lower above the ground. The house stays at zero and the ground moves, so what belongs to the ground follows it and what belongs to the house stays:
   a deck against the house keeps its height to the door, one that lies by itself keeps its height to the grass, and every thing, lamp and symbol outdoors goes with what it stands on or hangs on.
   Loaded when the height is changed in the drawing tool, and when the drawing is saved. */
import { groundRise } from "./ground-height.js";
import { groundLevel, inside, normPlan, planMode } from "./planbuild.js";
import { say } from "./lang.js";
import { ceilingOf, floorOf, heightsKey, storeyAt } from "./storey-heights.js";
import { arcOf, flat, openingAt } from "./wall-arc.js";

const { abs, hypot, max, min, round } = Math, cm = (v) => round(v * 100) / 100, DECK = [0, 3], NEAR = 0.3, NOT_HOUSE = /^(garage|shed|carport|patioRoof)$/, STAIRS = /^(deck)?(stairs|step)$|(Stairs|Step|Steps)$/, DOORS = new Set(["door", "slidingDoor", "garageDoor"]);
const from = (q, a, b) => { const x = b[0] - a[0], z = b[1] - a[1], t = max(0, min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * z) / (x * x + z * z || 1))); return hypot(q[0] - a[0] - t * x, q[1] - a[1] - t * z); };
const along = (a, b, s) => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
const edges = (p) => p.map((q, i) => [q, p[(i + 1) % p.length]]), height = (d) => max(0.05, min(3, Number.isFinite(d.h) ? d.h : 0.3));
const every = (p) => edges(p).flatMap(([a, b]) => { const n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / 0.25)); return Array.from({ length: n }, (_, i) => along(a, b, i / n)); });

const narrow = (p) => [0, 1].some((i) => max(...p.map((q) => q[i])) - min(...p.map((q) => q[i])) <= 0.8);   // as deep as two steps at the most
/** A garage or a shed with its floor on the ground goes with the ground, and not with the house. */
const onGround = (plan, k) => !!k && k !== plan.bodyList[0] && (k.floor || 0) <= groundLevel(plan) + 0.1 && ((k.floor || 0) < -0.1 || NOT_HOUSE.test(k.type));
const body = (plan, x) => (x.body && plan.bodyList.find((k) => k.id === x.body)) || plan.bodyList[0];
/** What each deck belongs to: "house" when it lies against it, "step" when it is a narrow one against such a deck, otherwise "free". */
export function deckKinds(plan) {
  const decks = (plan.deck || []).filter((d) => Array.isArray(d.p) && d.p.length > 2), out = new Map(), walls = plan.wallList.filter((w) => !w.storey && !onGround(plan, body(plan, w))).flatMap(flat), rooms = plan.room.filter((r) => !r.storey && r.type !== "balcony" && !onGround(plan, body(plan, r)));
  for (const d of decks) if (every(d.p).some((q) => walls.some((w) => from(q, w.a, w.b) <= (w.t || 0.15) / 2 + NEAR) || rooms.some((r) => inside(q, r.p)))) out.set(d.id, "house");
  for (let i = 0; i < 2; i++) for (const d of decks) if (!out.has(d.id) && narrow(d.p) && height(d) >= 0.08) { const next = decks.find((o) => out.has(o.id) && height(o) > height(d) && (every(d.p).some((q) => inside(q, o.p) || edges(o.p).some(([a, b]) => from(q, a, b) <= 0.15)) || every(o.p).some((q) => inside(q, d.p)))); if (next) out.set(d.id, "step:" + next.id); }
  for (const d of decks) if (!out.has(d.id)) out.set(d.id, "free"); return out;
}
const same = (a, b) => abs(a - b) < 0.006;
const shapes = (plan) => JSON.stringify([(plan.deck || []).map((d) => [d.id, d.p]), plan.bodyList.map((k) => k.id)]);
/** Puts the ground at level (metres, 0 and down) in a drawing, and the decks and the buildings on the ground with it. was: what is kept from one time to the next while the tool is open, so that a height
 *  that is tried and taken back gives the decks they had. It begins again when a deck or a building has been drawn since. Gives was. */
export function setLevel(plan, level, was) {
  if (was && was.shapes !== shapes(plan)) was = null;
  const now = groundLevel(plan), old = was || { level: now, decks: {}, floors: {}, kinds: deckKinds(plan), said: {}, shapes: shapes(plan) }, first = !was, rise = old.level - level;
  const mine = (key, v) => first || !(key in old.said) || same(v, old.said[key]) || same(v, old[key[0] === "d" ? "decks" : "floors"][key.slice(1)]);
  if (first) { for (const d of plan.deck || []) old.decks[d.id] = height(d); for (const k of plan.bodyList) if (onGround(plan, k)) old.floors[k.id] = k.floor || 0; }
  const house = (id) => max(DECK[0], min(DECK[1], cm(old.decks[id] + rise)));
  for (const d of plan.deck || []) {
    const kind = old.kinds.get(d.id); if (!kind || kind === "free" || !(d.id in old.decks) || !mine("d" + d.id, height(d))) continue;   // one that was given another height by hand since is left alone
    let h; if (kind === "house") h = house(d.id); else { let o = kind.slice(5), share = old.decks[d.id] / old.decks[o]; while (old.kinds.get(o)?.startsWith("step:")) { const next = old.kinds.get(o).slice(5); share *= old.decks[o] / old.decks[next]; o = next; } h = max(0.05, cm(house(o) * share)); }
    if (!same(max(0.05, h), height(d))) d.h = h; old.said["d" + d.id] = height(d);
  }
  for (const k of plan.bodyList) if (k.id in old.floors && mine("k" + k.id, k.floor || 0)) { k.floor = max(-3, min(3, cm(old.floors[k.id] - rise))); old.said["k" + k.id] = k.floor; }
  plan.groundLevel = level; return old;
}
/** Doors out of the house, high above the ground, with no deck, step or stairs outside: how many. items: what is furnished. */
export function doorsWithoutSteps(plan, items = {}) {
  if (groundLevel(plan) > -0.25) return 0; const { m } = planMode(plan), rooms = plan.room.filter((r) => !r.storey && r.type !== "balcony"), decks = (plan.deck || []).filter((d) => Array.isArray(d.p)), steps = Object.values(items).filter((f) => f && STAIRS.test(f.type || "")); let n = 0;
  for (const o of plan.openings) {
    const w = DOORS.has(o.type) && !o.passage && plan.wallList.find((x) => x.id === o.wall && !x.storey && x.side !== "neighbour"); if (!w || onGround(plan, body(plan, w))) continue;
    const L = hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]) || 1, bent = arcOf(w) ? openingAt(w, o) : null, u = bent ? bent.u : [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], at = (s) => (bent ? [bent.p[0] - u[1] * s, bent.p[1] + u[0] * s] : [w.a[0] + u[0] * o.pos - u[1] * s, w.a[1] + u[1] * o.pos + u[0] * s]), out = [0.6, -0.6].map(at), free = out.filter((q) => !rooms.some((r) => inside(q, r.p)));
    if (free.length === 1 && !decks.some((d) => inside(free[0], d.p)) && !steps.some((f) => { const [x, z] = m(free[0]); return hypot(f.x - x, f.z - z) < 1.5; })) n++;
  }
  return n;
}

/** How far a point goes up or down when the ground, a floor or a ceiling does: a function (x, z, y, mounted, hung) in the metres of the scene, or null when all of them are where they were.
 *  mounted: true for what hangs on a wall, false for what stands, nothing when that is not known. hung: from the ceiling. rise(x, z): how the ground slopes. */
export function shifter(before, after, rise = () => 0) {
  const a = normPlan(before), b = normPlan(after), L0 = groundLevel(a), L1 = groundLevel(b); if (a.building.type !== b.building.type || L0 === L1 && heightsKey(a) === heightsKey(b)) return null;
  const { m } = planMode(a), mm = (v) => round(v * 1000) / 1000, twin = (k) => b.bodyList.find((q) => q.id === k.id) || k;
  // storey s of a building: its floor (low), its ceiling (top), and how far each of them moves (by, up). r: a room there, with a floor or a ceiling of its own
  const level = (k, s, r) => {
    const n = r && b.room.find((q) => q.id === r.id && q.storey === s), t = n ? body(b, n) : twin(k), low = floorOf(k, s) + (r?.floor || 0), top = low + (r?.ceilHeight || ceilingOf(k, s)), low2 = floorOf(t, s) + ((n || r)?.floor || 0);
    return { k, s, low, top, by: mm(low2 - low), up: mm(low2 + ((n || r)?.ceilHeight || ceilingOf(t, s)) - top) };
  };
  const rooms = a.room.map((r) => ({ p: r.p.map(m), balcony: r.type === "balcony", ...level(body(a, r), r.storey, r) })), walls = a.wallList.flatMap(flat).map((w) => ({ a: m(w.a), b: m(w.b), t: (w.t || 0.15) / 2, ...level(body(a, w), w.storey) }));
  /** The room a point is in: of those over each other the nearest floor below it, as in room-at.js. Where it is open to a storey above, as beside a loft, that storey. */
  const roomOf = (q, y) => {
    const here = rooms.filter((r) => (!r.balcony || y >= r.low - 0.12) && inside(q, r.p)); if (!here.length) return null;
    const under = here.filter((r) => r.low <= y + 0.15), r = under.length ? under.reduce((c, d) => (d.low > c.low ? d : c)) : here.reduce((c, d) => (d.low < c.low ? d : c)), s = r.balcony ? r.s : storeyAt(r.k, y); return s > r.s ? level(r.k, s) : r;
  };
  const decks = (a.deck || []).filter((d) => Array.isArray(d.p) && d.p.length > 2).map((d) => { const o = (b.deck || []).find((q) => q.id === d.id); return { p: d.p.map(m), top: L0 + height(d), by: o ? L1 + height(o) - L0 - height(d) : L1 - L0 }; });
  return (x, z, y, mounted, hung) => {
    const q = [x, z], room = roomOf(q, y); if (room) return !room.balcony && (hung || y > room.top - (mounted == null ? 0.15 : 0.05)) ? room.up : room.by;
    const up = rise(x, z), low = min(up, 0), deck = decks.filter((d) => inside(q, d.p) && d.top + low <= y + 0.12).sort((c, d) => d.top - c.top)[0], over = min(abs(y - (deck ? deck.top : L0)), abs(y - (deck ? deck.top : L0) - up)), rest = deck ? deck.by : L1 - L0;
    if (mounted === false || over <= 0.12) return rest;
    const near = walls.map((w) => ({ w, l: from(q, w.a, w.b) - w.t })).sort((c, d) => c.l - d.l), wall = near.filter((c) => c.w.k === near[0].w.k && c.l < near[0].l + 0.05 && c.w.low <= y + 0.15).sort((c, d) => d.w.low - c.w.low)[0] || near[0];   // the storey it hangs on
    return wall && (wall.l <= (mounted ? 0.6 : 0.35) || (!mounted && wall.l <= 1.3 && y >= 1.8)) ? wall.w.by : rest;   // on the wall, or under the eaves
  };
}
/* What the stairs lead to: just outside each of their sides, on the deck there or in the room behind the wall. */
const around = (f) => [0, 90, 180, 270].flatMap((v, i) => { const r = ((f.aimDir || 0) + v) * Math.PI / 180, l = f.m[i % 2 ? 0 : 1] / 200; return [0.2, 0.5].map((s) => [f.x + Math.sin(r) * (l + s), f.z + Math.cos(r) * (l + s)]); });
/** The things that move, { id: thing }, out of { id: thing }. types: TYPES of the catalogue. Stairs from the ground up to a door or a deck get as much higher as the way is. */
export function shiftItems(items, shift, types = {}) {
  const out = {};
  for (const [id, f] of Object.entries(items || {})) {
    if (!f || f.hidden || ![f.x, f.y, f.z].every(Number.isFinite)) continue; const t = types[f.type] || {}, mounted = !!f.type && (!!t.mount || ["roof", "height"].includes(t.modeKey)) && t.mount !== "floor", hung = t.modeKey === "roof" || t.mount === "ceiling";
    const by = (p) => shift(p.x, p.z, p.y, mounted, hung), y3 = (v) => round(v * 1000) / 1000, d = by(f), s = f.second && Number.isFinite(f.second.y) ? by(f.second) : 0; if (abs(d) < 0.001 && abs(s) < 0.001) continue;
    const q = { ...f, y: y3(f.y + d), ...(s ? { second: { ...f.second, y: y3(f.second.y + s) } } : {}) };
    if (STAIRS.test(f.type || "") && Array.isArray(f.m)) { const top = f.y + f.m[2] / 100, over = max(d, ...around(f).map(([x, z]) => shift(x, z, top, false))); if (abs(over - d) > 0.001 && top > -0.35 && top < 0.15) q.m = [f.m[0], f.m[1], max(5, min(300, round(f.m[2] + (over - d) * 100)))]; }
    out[id] = q;
  }
  return out;
}

const STORES = { sg_foremal: "the things outdoors", sg_lampor_pos: "the lights", sg_utelampor_pos: "the light strings", sg_enheter_pos: "the symbols", sg_nat_pos: "the network devices", sg_kameror: "the cameras" }, num = Number.isFinite;
/** One way for each store: changes what is saved, and gives how many. */
export const FOLLOWS = {
  sg_foremal: (v, shift, types) => { const l = Object.entries(shiftItems(v, shift, types)); for (const [id, f] of l) v[id] = f; return l.length; },
  sg_lampor_pos: heights, sg_enheter_pos: heights,
  sg_nat_pos: (v, shift) => { let n = 0; for (const [id, p] of Object.entries(v)) if (id !== "_manual" && Array.isArray(p) && p.length >= 3 && p.slice(0, 3).every(num)) { const d = shift(p[0], p[2], p[1]); if (d) { p[1] = cm(p[1] + d); n++; } } return n; },
  sg_utelampor_pos: (v, shift) => {
    let n = 0; const go = (q) => { if (!Array.isArray(q) || q.length !== 3 || !q.every(num)) return; const d = shift(q[0], q[2], q[1]); if (d) { q[1] = round((q[1] + d) * 1000) / 1000; n++; } };
    for (const p of Object.values(v)) { const e = Array.isArray(p) && p[2]; if (!e || typeof e !== "object") continue; for (const l of (e.form && Array.isArray(e.form.d) && e.form.d) || []) if (Array.isArray(l)) l.forEach(go); if (Array.isArray(e.p)) e.p.forEach(go); } return n;
  },
  sg_kameror: (v, shift) => { let n = 0; for (const c of Object.values((v && v.cameras) || {})) if (c && num(c.height) && Array.isArray(c.modeKey) && c.modeKey.every(num)) { const d = shift(c.modeKey[0], c.modeKey[1], c.height); if (d) { c.height = max(0.2, min(8, cm(c.height + d))); n++; } } return n; },
};
function heights(v, shift) {
  let n = 0;
  for (const p of Object.values(v)) { const at = Array.isArray(p) ? [p[0], p[1]] : p && [p.x, p.z], e = Array.isArray(p) ? p[2] : p; if (!at || !at.every(num) || !e || !num(e.h)) continue; const d = shift(at[0], at[1], e.h, undefined, e.modeKey === "roof"); if (d) { e.h = cm(e.h + d); n++; } }
  return n;
}
/** Everything that is saved goes with its floor or the ground, after the drawing has been saved. Gives what could not be written, as words: "" when all is well. */
export async function followStores(k, before, after, types) {
  const d = k._data, shift = shifter(before, after, (x, z) => groundRise(d, x, z)), lost = []; if (!shift) return "";
  for (const [key, name] of Object.entries(STORES)) {
    try { const v = await k._others(key, (all) => (FOLLOWS[key](all, shift, types) ? null : { write: null })); if (key === "sg_foremal" && v) k._fmStorage = v; else if (key === "sg_enheter_pos" && v && k._entPos) k._entPos = v; }
    catch (e) { lost.push(say(name)); k._error("the ground (" + key + ")", e); }
  }
  return lost.length ? say(groundLevel(before) === groundLevel(after) ? "Did not follow their floor: {a}. Check their heights." : "Did not follow the ground: {a}. Check their heights.", { a: lost.join(", ") }) : "";
}
