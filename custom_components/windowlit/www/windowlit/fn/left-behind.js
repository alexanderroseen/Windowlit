/* What stood by a wall that has been moved. The furniture stays where it is when a wall is pulled, so it can be left out on the floor, or have the wall through it. This is said in the list Check the drawing,
   until the thing has been moved, the wall is back, or somebody says that it is meant to be so.
   plan.kept.left  { id: [x, z, wall, gap] }: the thing at x, z in the scene, and how far from the face of the wall it stood, in metres. gap null: it stood free, and the wall came to it
   A thing: { id, name, x, z, storey, w, d, aimDir, mounted, lamp } in the metres of the scene. w and d in metres, 0 for a lamp or a symbol. Only counts: nothing here knows about the page. */
import { shiftOf } from "./house-place.js";
import { bodyIn, storeyAt } from "./storey-heights.js";
import { say } from "./lang.js";

const { abs, cos, hypot, round, sin, PI } = Math, num = Number.isFinite;
/** In metres. BY: so near a wall stands what stands by it. THROUGH: a piece of furniture may be drawn so far into a wall. LEAST: a wall that is moved by less has not been moved. END: past the end of a wall. */
const BY = 0.12, THROUGH = 0.1, LEAST = 0.03, END = 0.1, MOST = 60, TOLD = 2;
const level = (x) => x.storey || 0, r2 = (v) => round(v * 100) / 100 + 0, r3 = (v) => round(v * 1000) / 1000 + 0;

/** The furniture, the lamps and the symbols of a home. items: { id: furniture }, places: [{ entity: place }, …] as they are saved, nameOf: (entity) => its name. */
export function thingsOf(plan, items, places = [], nameOf = (e) => e) {
  const at = (q) => storeyAt(bodyIn(plan, q), q.y || 0), out = [];
  for (const [id, f] of Object.entries(items || {})) if (f && !f.hidden && num(f.x) && num(f.z) && Array.isArray(f.m)) out.push({ id, name: f.nameLabel || f.name || say("the furniture"), x: f.x, z: f.z, storey: f.storey ?? at(f), w: f.m[0] / 100, d: f.m[1] / 100, aimDir: f.aimDir || 0 });
  for (const l of places) for (const [id, p] of Object.entries(l || {})) {
    const q = Array.isArray(p) ? { x: p[0], z: p[1], ...(p[2] && typeof p[2] === "object" ? p[2] : {}) } : p; if (!q || !num(q.x) || !num(q.z) || id === "_manual") continue;
    out.push({ id, name: nameOf(id), x: q.x, z: q.z, storey: num(q.h) ? at({ y: q.h }) : 0, w: 0, d: 0, aimDir: 0, mounted: true });
  }
  return out;
}
/** A wall as a thing meets it: gap to its nearest face (below zero: into it), along: whether the wall goes as far as the thing. */
function meets(t, w, [dx, dz]) {
  const x = w.b[0] - w.a[0], z = w.b[1] - w.a[1], L = hypot(x, z); if (!L || w.arc) return null; const u = [x / L, z / L], n = [-u[1], u[0]], p = [t.x - dx - w.a[0], t.z - dz - w.a[1]], v = t.aimDir * PI / 180, c = [cos(v), -sin(v)], s = [sin(v), cos(v)];
  const reach = (q) => abs(q[0] * c[0] + q[1] * c[1]) * t.w / 2 + abs(q[0] * s[0] + q[1] * s[1]) * t.d / 2, off = p[0] * n[0] + p[1] * n[1], along = p[0] * u[0] + p[1] * u[1], half = reach(n);
  return { w, side: Math.sign(off), gap: abs(off) - half - (w.t || 0.15) / 2, deep: 2 * half + (w.t || 0.15), along: along > -END && along < L + END, over: along + reach(u) > 0.05 && along - reach(u) < L - 0.05 };
}
const all = (t, plan, by) => plan.wallList.filter((w) => level(w) === t.storey).map((w) => meets(t, w, by)).filter(Boolean);
/** Into the wall, but not on the other side of it. */
const inIt = (m) => m.over && m.gap < -THROUGH && m.gap > -m.deep;
const beside = (m) => m.along && m.gap < BY && m.gap > -THROUGH;

/** The walls that are not where they were, as they are now. */
function moved(before, after, from, to) {
  const was = new Map(before.wallList.map((w) => [w.id, w])), at = (w, by) => [...w.a, ...w.b].map((v, i) => v + by[i % 2]);
  return after.wallList.filter((w) => { const o = was.get(w.id); if (!o) return true; const p = at(o, from), q = at(w, to); return p.some((v, i) => abs(v - q[i]) > 0.005) || abs((o.t || 0.15) - (w.t || 0.15)) > 2 * LEAST; });
}
/** { id: [x, z, wall, gap] } for what stood by a wall of before and does not in after, with what was left earlier (before.kept.left) and still is. */
export function leftBehind(before, after, things) {
  const from = shiftOf(before), to = shiftOf(after), out = { ...before.kept?.left }, fresh = moved(before, after, from, to), ids = new Set(after.wallList.map((w) => w.id)); let n = Object.keys(out).length;
  if (!fresh.length && before.wallList.every((w) => ids.has(w.id))) return out;
  for (const t of things) {
    if (n >= MOST || out[t.id]) continue; const had = all(t, before, from), now = all(t, after, to), stood = had.filter(beside); let row = null;
    for (const m of stood) {   // another wall can have come in its place: a wall that is divided gets a new id
      if (now.some((q) => q.along && q.side === m.side && abs(q.gap - m.gap) < LEAST) || (!ids.has(m.w.id) && !t.mounted)) continue; row = [m.w.id, r3(m.gap)]; break;
    }
    if (!row) { const into = !t.mounted && now.find((m) => inIt(m) && fresh.includes(m.w) && !had.some((q) => inIt(q) && q.w.id === m.w.id)); if (into) row = [into.w.id, null]; }
    if (row) { out[t.id] = [r2(t.x), r2(t.z), ...row]; n++; }
  }
  return out;
}
/** Puts it in the drawing that is worked on. A drawing without any gets no field. */
export function note(before, after, things) {
  const { left: _, ...kept } = after.kept || {}, left = leftBehind(before, after, things); if (Object.keys(left).length) kept.left = left; if (after.kept || kept.left) after.kept = Object.keys(kept).length ? kept : null; return after;
}
/** What is still left behind: [{ thing, wall, how, cm }]. how: "gap" the wall is cm further away, "in" it stands in it, "gone" what hung on it hangs in the air. */
export function still(plan, things) {
  const by = shiftOf(plan), of = new Map(things.map((t) => [t.id, t])), W = new Map(plan.wallList.map((w) => [w.id, w])), out = [];
  for (const [id, l] of Object.entries(plan.kept?.left || {})) {
    const t = of.get(id); if (!t || !Array.isArray(l) || abs(t.x - l[0]) > 0.02 || abs(t.z - l[1]) > 0.02) continue; const w = W.get(l[2]), had = num(l[3]) ? l[3] : null, now = all(t, plan, by);
    if (had != null && now.some((m) => m.along && abs(m.gap - had) < LEAST)) continue; const m = w && meets(t, w, by), into = now.find(inIt);
    if (into && !t.mounted) out.push({ thing: t, wall: into.w, how: "in", cm: 0 }); else if (had != null && m && m.gap - had > LEAST) out.push({ thing: t, wall: w, how: "gap", cm: round((m.gap - had) * 100) }); else if (had != null && t.mounted) out.push({ thing: t, wall: w || null, how: "gone", cm: 0 });
  }
  return out;
}
/** The rows for the list Check the drawing. c: what build() in plan-review.js hands to each of its parts. */
export function rows(c) {
  const { p, home } = c; if (!p.kept?.left || !home.things) return; const [dx, dz] = shiftOf(p), L = still(p, home.things), by = new Map();
  for (const x of L) { const key = `${x.how}:${x.wall?.id || ""}:${x.thing.mounted ? 1 : 0}`; by.set(key, [...(by.get(key) || []), x]); }
  for (const [key, l] of by) {
    const [{ how, wall, thing, cm }] = l, a = l.length > TOLD + 1 ? say("{a} and {n} more", { a: l.slice(0, TOLD).map((x) => x.thing.name).join(", "), n: l.length - TOLD }) : l.map((x) => x.thing.name).join(", "), b = wall ? c.wall(wall) : "";
    const text = how === "in" ? say("{b} goes through {a} since the wall was moved.", { a, b }) : how === "gap" ? say("{a}: {b} is {n} cm further away since the wall was moved.", { a, b, n: cm }) : say("{a}: the wall is not there any more.", { a });
    c.add("left", "likely", `${key}|${l.map((x) => x.thing.id).sort().join()}`, { storey: thing.storey, at: [thing.x - dx, thing.z - dz], walls: wall ? [wall.id] : [], items: l.filter((x) => !x.thing.mounted).map((x) => x.thing.id), text });
  }
}
