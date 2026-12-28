/* How high every storey of a building is and where its floor lies: the only place that reckons it. A building has one ceiling height (ceilHeight) and may have another on some
   of its storeys: ceilings, by the number of the storey, with null or nothing where that of the building counts. All in metres. No other modules: everything that draws reads this one. */

export const SLAB = 0.3;   // what lies between a ceiling and the floor above it
const own = (k, s) => { const v = k.ceilings?.[s]; return Number.isFinite(v) ? v : null; };

/** The ceiling over the floor of storey s, in a building of a drawing. */
export const ceilingOf = (k, s = 0) => own(k, s || 0) ?? k.ceilHeight;
/** The ceiling of the highest storey that has any of these walls. */
export const topCeiling = (k, walls) => ceilingOf(k, Math.max(0, ...walls.map((w) => w.storey || 0)));
/** How far the floor of storey s lies above that of storey from, the lowest when nothing is said. */
export function riseOf(k, s = 0, from = 0) {
  let y = (s - from) * (k.ceilHeight + SLAB); if (k.ceilings) for (let i = from; i < s; i++) y += ceilingOf(k, i) - k.ceilHeight;
  return y;
}
/** Where the floor of storey s lies, from the zero of the house. */
export const floorOf = (k, s = 0) => (k.floor || 0) + riseOf(k, s);
/** The highest storey whose floor lies at y or below it, at least the lowest. */
export function storeyAt(k, y, slack = 0.15) { let s = 0; while (s + 1 < (k.storeys || 1) && floorOf(k, s + 1) <= y + slack) s++; return s; }

/** The building of a wall or a room in a drawing that somebody is working on: there the measures of the house itself lie on the drawing and not on its first building. */
export function bodyIn(plan, x) {
  const L = plan.bodyList || [], k = (x && x.body && L.find((q) => q.id === x.body)) || L[0] || {};
  return k === L[0] || !L.length ? { ...k, ceilHeight: plan.ceilHeight ?? k.ceilHeight ?? 2.4, storeys: plan.storeys || k.storeys || 1 } : k;
}
/** The heights of a file, tidied: null when no storey has one of its own. */
export function normCeilings(list, storeys, [low, high] = [2, 5]) {
  if (!Array.isArray(list)) return null;
  const out = Array.from({ length: Math.min(storeys, list.length) }, (_, i) => { const v = list[i], n = v == null || v === "" || typeof v === "boolean" ? NaN : Number(v); return Number.isFinite(n) ? Math.min(high, Math.max(low, n)) : null; });
  while (out.length && out[out.length - 1] == null) out.pop(); return out.length ? out : null;
}
/** The same list with another height on storey s, null for that of the building. */
export function withCeiling(k, s, v) { const list = Array.from({ length: Math.max(s + 1, k.ceilings?.length || 0) }, (_, i) => own(k, i)); list[s] = v; return normCeilings(list, list.length); }
/** What the floors of a drawing lie at, as a text: two drawings with the same one have every floor and ceiling at the same height. */
export const heightsKey = (plan) => JSON.stringify((plan.bodyList || []).map((q) => { const k = bodyIn(plan, { body: q.id }); return [q.id, ...Array.from({ length: k.storeys || 1 }, (_, s) => [floorOf(k, s), ceilingOf(k, s)])]; })) + JSON.stringify((plan.room || []).map((r) => [r.id, r.floor || 0, r.ceilHeight ?? null]).filter((r) => r[1] || r[2] != null));
