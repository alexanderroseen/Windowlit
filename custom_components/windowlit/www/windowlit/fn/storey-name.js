/* Which floor of a home lies at the ground, and what every floor is called: the only place that decides it.
   The rule: the ground floor is the one whose floor lies nearest the ground, however many lie under it. It goes by the height and not by the number, so a house with a cellar has
   its ground floor on storey 1. In a house on a slope it is the floor at the level the house was drawn at; the floor above or below it may have doors to the ground too.
   A name is the one the floor has in Home Assistant, else Basement, Ground floor, Floor 2 - or Floor 1, in a country that counts from the ground floor (land.js).
   h may be left out: the country is then that of the home that was seen last. Only reads, saves nothing. */
import { groundNumber } from "./land.js";
import { say } from "./lang.js";
import { bodyIn, floorOf } from "./storey-heights.js";
export { SLAB } from "./storey-heights.js";

export const LEVEL = -0.45;   // metres: the ground round a drawn house
const STOREY = 2.7, storeyOf = (r) => r.storey || 0;

/** Of floors at these heights, the number of the one nearest the ground. The lower one when two are as near. */
export function nearestGround(heights, level = LEVEL) {
  let best = 0; heights.forEach((y, i) => { if (Math.abs(y - level) < Math.abs(heights[best] - level) - 1e-6) best = i; }); return best;
}
const isPlan = (d) => Array.isArray(d.wallList);   // a drawing, and not the model that is built from it
/** The ground round a drawn house. groundLevel: a drawing that says how high its house stands. */
export const planLevel = (p) => (Number.isFinite(p.groundLevel) ? p.groundLevel : LEVEL);
const isFlat = (d) => (d.building?.type ?? d.type) === "apartment", isUpstairs = (d) => !!d && isFlat(d) && d.building?.tr > 0;
/** The rooms of the house itself: a garage beside it has storeys of its own, at other heights. */
function ownRooms(d) { const R = d.room || [], own = R.filter((r) => !r.body || r.body === "k1"); return own.length ? own : R; }

const built = new WeakMap();
function levelsOf(d) {   // of a built model: [{ storey, y }] from below, y = where most of its floors lie
  const R = d.room || [], had = built.get(R); if (had && had.n === R.length) return had.all;
  const by = new Map(); for (const r of ownRooms(d)) { const s = storeyOf(r); if (!by.has(s)) by.set(s, []); by.get(s).push(Number.isFinite(r.y) ? r.y : s * STOREY); }
  const all = [...by].map(([storey, l]) => ({ storey, y: l.sort((a, b) => a - b)[l.length >> 1] })).sort((a, b) => a.storey - b.storey); built.set(R, { n: R.length, all }); return all;
}
/** The number of the ground floor, of a drawing or of the model built from it. A flat has no ground: there it is the lowest floor. */
export function groundStorey(d) {
  if (!d) return 0;
  if (isPlan(d)) {
    if (isFlat(d)) return 0; const k = bodyIn(d);
    return nearestGround(Array.from({ length: k.storeys }, (_, i) => floorOf(k, i)), planLevel(d));
  }
  const L = levelsOf(d); if (!L.length) return 0;
  return isFlat(d) ? L[0].storey : L[nearestGround(L.map((q) => q.y), d.mark?.level ?? LEVEL)].storey;
}

/** The name of a floor without one in Home Assistant. up = how many floors above the ground floor it is; under it: -1, -2. */
export const plainName = (up, tell = say, h) => (up > 0 ? tell("Floor {n}", { n: up + groundNumber(h) }) : up === 0 ? tell("Ground floor") : up === -1 ? tell("Basement") : tell("Basement {n}", { n: -up }));
/** The figure on a narrow button: 1 at the ground, 2 above it, −1 under it. 0 at the ground and 1 above it where the floors are counted so. A flat some floors up counts its own floors, as in storeyNames(). */
export const storeyFigure = (d, i, h) => { const up = i - groundStorey(d); return up < 0 ? `−${-up}` : String(up + (isUpstairs(d) ? 1 : groundNumber(h))); };

/** The names in Home Assistant: Map storey -> name. A storey is the floor most of its rooms are on, and no two storeys are the same floor. */
function namesAtHome(d, h) {
  const out = new Map(), floors = h?.floors, areas = h?.areas; if (!floors || !areas) return out;
  const areaOf = new Map(Object.entries(d.regions || {}).filter(([, room]) => typeof room === "string").map(([a, room]) => [room, a])), votes = new Map();
  for (const r of ownRooms(d)) {
    const f = areas[r.area_id || areaOf.get(r.id)]?.floor_id; if (!f || !floors[f]?.name) continue;
    const key = storeyOf(r) + "/" + f, v = votes.get(key) || { storey: storeyOf(r), f, n: 0 }; v.n++; votes.set(key, v);
  }
  const taken = new Set();
  for (const v of [...votes.values()].sort((a, b) => b.n - a.n || a.storey - b.storey)) if (!out.has(v.storey) && !taken.has(v.f)) { out.set(v.storey, String(floors[v.f].name)); taken.add(v.f); }
  return out;
}
/** What floor i is called: (i, low) => name, for text and not for HTML. low = in the middle of a sentence, where a name from Home Assistant keeps its capitals.
 *  d = the drawing or the model, h = Home Assistant, tell = the translator. A flat some floors up has no ground floor: it counts its own floors. */
export function storeyNames(d, h, tell = say) {
  const own = d ? namesAtHome(d, h) : new Map(), ground = groundStorey(d), upstairs = isUpstairs(d);
  return (i, low) => { if (own.has(i)) return own.get(i); const s = upstairs ? tell("Floor {n}", { n: i + 1 }) : plainName(i - ground, tell, h); return low ? s.toLowerCase() : s; };
}
