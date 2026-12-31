/* What hangs on a wall: how high it starts, and that it is put away while the walls are lowered. */
import { say } from "./lang.js";
import { surfaceUnder } from "./placement.js";
import { shapeHtml, startUp } from "./sockets.js";
import { TYPES } from "./kit.js";
import { ceilAt, ceilingY } from "./room-at.js";

/* Lowered walls have this much of their height left. */
export const LOWERED = 0.5;
/* The model's own furniture has no type: these names hang on a wall. */
const HANGING = /tavla|spegel|klocka|whiteboard|vagg(skap|platta|dosor)|overskap|disktorkskap|hyll(a|or)|termostat|boklist|krokar|sortiment|viktskivor/;
/* So close to a room, in metres, that the wall is one of the house's own: a fence in the garden is never lowered. */
const WALL = 0.6;

/* Measured from the ceiling: its height is how far it drops. */
export const fromCeiling = (t) => !!t && t.modeKey === "roof" && t.upDrawn === undefined;
export const hangs = (t) => !!t && t.mount === "wall" && Number.isFinite(t.up);
const round = (v) => Math.round(v * 10) / 10;

/* The names in the model that would be left in the air when the walls are lowered: more than a quarter is above the edge.
   What is connected to Home Assistant stays, because people tap it, and so does everything that reaches the floor. */
export function highOnWalls(d, rooms) {
  const out = new Set(), objects = d.object || [], byName = new Map(objects.map((o) => [o.n, o]));
  const tied = new Set([...objects.filter((o) => o.follows).map((o) => o.n), ...Object.keys((d.hooks && d.hooks.lampObject) || {}), ...Object.keys(d.clickable || {}), ...(d.tv || []).flatMap((t) => t.obj || []), ...(d.openings || []).flatMap((o) => o.object || [])]);
  const boxes = (rooms || []).filter((r) => Array.isArray(r.box) && r.box.length >= 4);
  /* What stands on a worktop or a chest does not hang, also when its sort most often does: a drying cabinet on the kitchen bench stays, like the oven beside it. */
  let all = null; const span = (o) => { const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (const { p } of o.d || []) for (let i = 0; i < p.length; i++) { const v = p[i] / 100, k = i % 3; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } return { o, a, b }; };
  const stands = (list) => {
    const S = list.map(span), a = [0, 1, 2].map((k) => Math.min(...S.map((q) => q.a[k]))), b = [0, 1, 2].map((k) => Math.max(...S.map((q) => q.b[k])));
    if (a[1] < 0.3 || b[0] - a[0] < 0.3 || b[2] - a[2] < 0.3) return false;
    all ||= objects.filter((o) => !/^(golv|vagg|tak|sockel|mark|ground|lampa|armatur)_/.test(o.n || "")).map(span);
    return all.some((q) => !list.includes(q.o) && Math.abs(q.b[1] - a[1]) < 0.03 && (Math.min(b[0], q.b[0]) - Math.max(a[0], q.a[0])) > (b[0] - a[0]) * 0.6 && (Math.min(b[2], q.b[2]) - Math.max(a[2], q.a[2])) > (b[2] - a[2]) * 0.6);
  };
  const add = (list) => { if (!stands(list) && above(list, boxes, d.ceilHeight || 2.5)) for (const o of list) out.add(o.n); };
  for (const o of objects) if (o.wall || o.ceiling || (o.copyOf && HANGING.test(o.copyOf))) add([o]);
  for (const [g, names] of Object.entries(d.furnishings || {})) {
    if (!HANGING.test(g) || !Array.isArray(names)) continue;
    const list = names.map((n) => byName.get(n)).filter(Boolean); if (list.length && !list.some((o) => tied.has(o.n))) add(list);
  }
  return out;
}
function above(list, rooms, ceilHeight) {
  const { a, b } = extent(list), room = a[1] < 0.05 ? null : roomBeside(a, b, rooms, ceilHeight); if (!room) return false;
  // the walls of the lowest floor shrink towards the ground, the others towards their own floor
  return a[1] + (b[1] - a[1]) * 0.75 > (room.storey ? room.y + room.h * LOWERED : (room.y + room.h) * LOWERED);
}
function extent(list) {
  const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
  for (const o of list) for (const { p } of o.d || []) for (let i = 0; i < p.length; i++) { const v = p[i] / 100, k = i % 3; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; }
  return { a, b };
}
/* The room whose wall it hangs on, or null when it hangs on nothing of the house. */
function roomBeside(a, b, rooms, ceilHeight) {
  let room = null;
  for (const r of rooms) {
    const [x1, z1, x2, z2] = r.box; if (a[0] > x2 + WALL || b[0] < x1 - WALL || a[2] > z2 + WALL || b[2] < z1 - WALL) continue;
    const y = r.y || 0, under = (v) => v <= a[1] + 0.3; if (!room || (under(y) ? !under(room.y) || y > room.y : y < room.y)) room = { y, h: r.ceilHeight || ceilHeight, storey: r.storey || 0 };
  }
  return room;
}
/* Further out from the wall than this it is a roof over a place, like an awning that is out: it stays over that place. */
const REACH = 1;
/* A thing of the model hangs on a wall when it is this close to one, and a lamp that ends this close to the ceiling hangs from the ceiling. */
const BESIDE = 0.2, CEILING = 0.3;
/** What hangs on a wall and is connected to Home Assistant, and the tablet one runs the home from, connected or not (follows, from kit.js): [{ names, ent, group, room: { y, h, storey } }]. It is lowered with its wall (fn/wall-follow.js), because people tap it.
    A piece of furniture of the model is one thing with all its parts, and group is its name. typeOf(name): its kind in the catalogue. */
export function connectedOnWalls(d, rooms, typeOf = (n) => (d.planItems || {})[n]?.type) {
  const objects = (d.object || []).filter((o) => o.d && o.d.length), byName = new Map(objects.map((o) => [o.n, o])), boxes = (rooms || []).filter((r) => Array.isArray(r.box) && r.box.length >= 4), high = d.ceilHeight || 2.5;
  const lamps = (d.hooks && d.hooks.lampObject) || {}, tap = d.clickable || {}, screens = (d.tv || []).flatMap((t) => t.obj || []), out = [], taken = new Set();
  const not = new Set([...((d.groups && d.groups.wall) || []), ...(d.openings || []).flatMap((o) => o.object || []), ...Object.values((d.entityList && d.entityList.garageDoor) || {})]);
  const walls = objects.filter((o) => /^vagg_/.test(o.n)).flatMap((o) => o.d.map((q) => extent([{ d: [q] }]))), family = new Map(Object.entries(d.furnishings || {}).flatMap(([g, l]) => (Array.isArray(l) ? l.map((n) => [n, g]) : [])));
  const beside = (a, b) => walls.some((w) => [0, 2].every((j) => a[j] < w.b[j] + BESIDE && b[j] > w.a[j] - BESIDE) && w.b[1] > a[1] && w.a[1] < b[1]);
  for (const n of [...screens, ...Object.keys(lamps), ...Object.keys(tap), ...objects.filter((o) => o.follows).map((o) => o.n)]) {
    if (!byName.has(n) || taken.has(n) || not.has(n) || /^(mark|ground|golv|vagg|tak|dorr|fonster|garageport|trad|bil|bilg)_/.test(n)) continue;
    const type = TYPES[typeOf(n)]; if (type && type.mount !== "wall") continue;
    const group = type ? undefined : family.get(n), names = (group ? d.furnishings[group] : [n]).filter((q) => byName.has(q) && !not.has(q)); for (const q of names) taken.add(q);
    const { a, b } = extent(names.map((q) => byName.get(q))), room = roomBeside(a, b, boxes, high); if (!room || a[1] < room.y + 0.05 || Math.min(b[0] - a[0], b[2] - a[2]) > REACH) continue;
    // the model does not say how its own things stand
    if (!type && (a[1] < room.y + 0.3 || b[1] > room.y + room.h - (n in lamps ? CEILING : 0.05) || !beside(a, b))) continue;
    out.push({ names, ent: lamps[n] || tap[n], group, room });
  }
  return out;
}

/** Does p hang on the wall, among what else is at that wall? Everything as { s1, s2, y1, y2, d } in metres. What stands on the floor or on another thing does not. name: of the model's own furniture. */
export function hangsAt(p, others, floor, name = "") {
  if (p.d > 0.3 || p.y1 < floor + (HANGING.test(name) ? 0.1 : 0.3)) return false;
  return HANGING.test(name) || !others.some((g) => g !== p && Math.abs(g.y2 - p.y1) < 0.05 && g.y2 > floor + 0.05 && Math.min(g.s2, p.s2) - Math.max(g.s1, p.s1) > 0.02 && !(g.y2 - g.y1 < 0.03));
}

/* What else can be given a height above the floor: an oven in a cabinet, a strip behind a television, a lamp lower than the ceiling. Not what follows a roof or is measured from the ceiling. */
export const canRaise = (u, t) => !!t && u.type !== "modelRef" && !hangs(t) && t.modeKey !== "height" && t.mount !== "roof" && !fromCeiling(t);
/* Closer than this, in centimetres, it stands where it would land by itself. A model's furniture that is replaced may be drawn without its legs. */
const SAME = 2, LEGS = 30;
/* Metres. What hangs from a ceiling could once only stand on the floor or on a table, and goes up when it is moved. Lower than this it is only kept when somebody chose it: raised is saved with it. */
const LOW = 1;

/* For fn/furnish-module.js. u.height is centimetres above the floor to the lowest point, only while the item is edited: y is what is saved. */
export const HANG = {
  hangBase(u) { const g = surfaceUnder(this.k, u.x, u.z, { floor: true, deck: true }); return g ? g.y : this.k._floorY != null ? this.k._floorY : 0; },
  /* An item that is already in the home keeps its height, also when it stands on the floor. */
  hangFill(u, t) { if (hangs(t)) u.height = round((u.y - this.hangBase(u)) * 100 + (t.upDrawn || 0)); },
  hangStart(u, t, before) {
    if (!hangs(t)) {
      if (before && before !== t && (hangs(before) || before.modeKey !== t.modeKey) && canRaise(u, t)) delete u.height;   // another shape, which stands or hangs in another way
      if (u.replaces && !before) this.raiseFill(u, t);
      return;
    }
    if (Number.isFinite(u.height) && (before === t || (hangs(before) && !(u.fresh && u.height === startUp(this.k._hass, before))))) return;
    t = { ...t, up: startUp(this.k._hass, t) };
    const was = u.replaces ? round((u.y - this.hangBase(u)) * 100) : 0, room = this.k._roomAt(u.x, u.z), d = this.k._data || {};
    u.height = was > 30 ? was : room ? Math.max(0, Math.min(t.up, Math.round(ceilAt(d, room, u.x, u.z) * 100 - u.m[2]))) : t.up;
  },
  hangLift(u, t) { return hangs(t) ? ((Number.isFinite(u.height) ? u.height : t.up) - (t.upDrawn || 0)) / 100 : 0; },
  /* The height of the lowest point in centimetres, whatever kind of thing it is. The model's own furniture counts in metres. */
  hangAt(u) { return u.type === "modelRef" ? u.height * 100 : u.height; },
  /* Hung at that height, but never through the floor or the ceiling. What is outside already may stay there. tall: metres. */
  hangTo(u, cm, tall, now = this.hangAt(u)) {
    const room = this.k._roomAt(u.x, u.z, u.y), top = room ? (ceilingY(this.k._data, room) - this.hangBase(u) - tall) * 100 : 2000, v = round(Math.max(Math.min(0, now), Math.min(Math.max(top, now, 0), 2000, cm)));
    u.height = u.type === "modelRef" ? v / 100 : v; return v;
  },
  raised(u, t = TYPES[u.type]) { return canRaise(u, t) && Number.isFinite(u.height); },
  /* Something that already is higher than it would land by itself keeps its height when it is moved. */
  raiseFill(u, t) {
    if (!canRaise(u, t) || !this.k._pickGoal || !Number.isFinite(u.y)) return;
    if (t.modeKey === "roof" && !u.raised && !u.replaces && u.y - this.hangBase(u) < LOW) return;
    const own = !u.replaces || !!(this.k._data.planItems || {})[u.replaces], h = (u.y - this.hangBase(u)) * 100;
    if (h > (own ? SAME : LEGS) && Math.abs(u.y - this.restAt(u, t).y) * 100 > SAME) u.height = round(h);
  },
  raiseHtml(u, t) {
    if (!canRaise(u, t)) return ""; const up = this.raised(u, t);
    return `<label>${say(u.mark ? "Height above the ground (cm)" : u.deck ? "Height above the deck (cm)" : "Height above the floor (cm)")}<input type="number" inputmode="decimal" min="0" max="2000" step="any" data-f="height" value="${up ? u.height : Math.max(0, round((u.y - this.hangBase(u)) * 100))}"></label>
      ${up ? `<button type="button" data-fm="setdown" style="align-self:flex-end">${say(t.modeKey === "roof" ? "Up to the ceiling" : "Set it down")}</button>` : ""}`;
  },
  setDown() { const u = this.draft; if (!u || this.busy()) return; delete u.height; this.land(true); this.showRatio(); this.draw(true); this.notify(this.placeText()); },
  hangHtml(u, t) { return hangs(t) ? `<label>${say(u.mark ? "Height above the ground (cm)" : u.deck ? "Height above the deck (cm)" : "Height above the floor (cm)")}<input type="number" inputmode="decimal" min="0" max="2000" step="any" data-f="height" value="${u.height}"></label>${shapeHtml(this.k._hass, u, TYPES)}` : ""; },
};
