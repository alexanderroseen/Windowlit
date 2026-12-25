/* What hangs on a wall: how high it starts, and that it is put away while the walls are lowered. */
import { say } from "./lang.js";
import { surfaceUnder } from "./placement.js";
import { ceilingY } from "./room-at.js";

/* Lowered walls have this much of their height left. */
export const LOWERED = 0.5;
/* The model's own furniture has no type: these names hang on a wall. */
const HANGING = /tavla|spegel|klocka|whiteboard|vagg(skap|platta|dosor)|overskap|disktorkskap|hyll(a|or)|termostat|boklist|krokar|sortiment|viktskivor/;
/* So close to a room, in metres, that the wall is one of the house's own: a fence in the garden is never lowered. */
const WALL = 0.6;

export const hangs = (t) => !!t && t.mount === "wall" && Number.isFinite(t.up);
const round = (v) => Math.round(v * 10) / 10;

/* The names in the model that would be left in the air when the walls are lowered: more than a quarter is above the edge.
   What is connected to Home Assistant stays, because people tap it, and so does everything that reaches the floor. */
export function highOnWalls(d, rooms) {
  const out = new Set(), objects = d.object || [], byName = new Map(objects.map((o) => [o.n, o]));
  const tied = new Set([...Object.keys((d.hooks && d.hooks.lampObject) || {}), ...Object.keys(d.clickable || {}), ...(d.tv || []).flatMap((t) => t.obj || []), ...(d.openings || []).flatMap((o) => o.object || [])]);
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
  for (const o of objects) if (o.wall || (o.copyOf && HANGING.test(o.copyOf))) add([o]);
  for (const [g, names] of Object.entries(d.furnishings || {})) {
    if (!HANGING.test(g) || !Array.isArray(names)) continue;
    const list = names.map((n) => byName.get(n)).filter(Boolean); if (list.length && !list.some((o) => tied.has(o.n))) add(list);
  }
  return out;
}
function above(list, rooms, ceilHeight) {
  const a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
  for (const o of list) for (const { p } of o.d || []) for (let i = 0; i < p.length; i++) { const v = p[i] / 100, k = i % 3; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; }
  if (a[1] < 0.05) return false;
  let room = null;
  for (const r of rooms) {
    const [x1, z1, x2, z2] = r.box; if (a[0] > x2 + WALL || b[0] < x1 - WALL || a[2] > z2 + WALL || b[2] < z1 - WALL) continue;
    const y = r.y || 0, under = (v) => v <= a[1] + 0.3; if (!room || (under(y) ? !under(room.y) || y > room.y : y < room.y)) room = { y, h: r.ceilHeight || ceilHeight, storey: r.storey };
  }
  if (!room) return false;
  // the walls of the lowest floor shrink towards the ground, the others towards their own floor
  return a[1] + (b[1] - a[1]) * 0.75 > (room.storey ? room.y + room.h * LOWERED : (room.y + room.h) * LOWERED);
}

/** Does p hang on the wall, among what else is at that wall? Everything as { s1, s2, y1, y2, d } in metres. What stands on the floor or on another thing does not. name: of the model's own furniture. */
export function hangsAt(p, others, floor, name = "") {
  if (p.d > 0.3 || p.y1 < floor + (HANGING.test(name) ? 0.1 : 0.3)) return false;
  return HANGING.test(name) || !others.some((g) => g !== p && Math.abs(g.y2 - p.y1) < 0.05 && g.y2 > floor + 0.05 && Math.min(g.s2, p.s2) - Math.max(g.s1, p.s1) > 0.02 && !(g.y2 - g.y1 < 0.03));
}

/* For fn/furnish-module.js. u.height is centimetres above the floor to the lowest point, only while the item is edited: y is what is saved. */
export const HANG = {
  hangBase(u) { const g = surfaceUnder(this.k, u.x, u.z, { floor: true, deck: true }); return g ? g.y : this.k._floorY != null ? this.k._floorY : 0; },
  /* An item that is already in the home keeps its height, also when it stands on the floor. */
  hangFill(u, t) { if (hangs(t)) u.height = round((u.y - this.hangBase(u)) * 100 + (t.upDrawn || 0)); },
  hangStart(u, t, before) {
    if (!hangs(t)) return;
    if (Number.isFinite(u.height) && (before === t || (hangs(before) && !(u.fresh && u.height === before.up)))) return;
    const was = u.replaces ? round((u.y - this.hangBase(u)) * 100) : 0, room = this.k._roomAt(u.x, u.z), d = this.k._data || {};
    u.height = was > 30 ? was : room ? Math.max(0, Math.min(t.up, Math.round((room.ceilHeight || d.ceilHeight || 2.5) * 100 - u.m[2]))) : t.up;
  },
  hangLift(u, t) { return hangs(t) ? ((Number.isFinite(u.height) ? u.height : t.up) - (t.upDrawn || 0)) / 100 : 0; },
  /* The height of the lowest point in centimetres, whatever kind of thing it is. The model's own furniture counts in metres. */
  hangAt(u) { return u.type === "modelRef" ? u.height * 100 : u.height; },
  /* Hung at that height, but never through the floor or the ceiling. What is outside already may stay there. tall: metres. */
  hangTo(u, cm, tall, now = this.hangAt(u)) {
    const room = this.k._roomAt(u.x, u.z, u.y), top = room ? (ceilingY(this.k._data, room) - this.hangBase(u) - tall) * 100 : 2000, v = round(Math.max(Math.min(0, now), Math.min(Math.max(top, now, 0), 2000, cm)));
    u.height = u.type === "modelRef" ? v / 100 : v; return v;
  },
  hangHtml(u, t) { return hangs(t) ? `<label>${say(u.mark ? "Height above the ground (cm)" : u.deck ? "Height above the deck (cm)" : "Height above the floor (cm)")}<input type="number" inputmode="decimal" min="0" max="2000" step="any" data-f="height" value="${u.height}"></label>` : ""; },
};
