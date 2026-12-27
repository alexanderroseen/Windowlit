// Where a plant stands now, told by one key, so that a lamp can follow any of them: "plant:<id>" from the plant list (saved without the word "plant:"), "tree:<n>" and "bed:<…>" from the drawing
// and "item:<id>" from the catalogue. The same keys as the light strings (plant-strings.js). Loaded with the lamps in every home, so it knows places only; plant-lamp.js does the counting.
import { bedKey, treeKey } from "./string-keys.js";

const ok = (x, z) => (Number.isFinite(x) && Number.isFinite(z) ? [x, z] : null);
/** A lamp for the ground that shines up into something, and what can be wound round it. */
export const SPOT_ITEM = new Set(["lm_outdoorSpot", "groundSpotlight"]), STRING_ITEM = new Set(["lm_lightString", "lm_list"]);
export const itemsOf = (k) => ({ ...((k._data || {}).planItems || {}), ...(k._fmStorage || {}) });
/** [x, z] of the plant, or null when it is gone. */
export function placeOf(k, key) {
  if (typeof key !== "string" || !key) return null;
  const d = k._data || {}, [kind, id] = /^(plant|tree|bed|item):/.test(key) ? [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)] : ["plant", key];
  if (kind === "item") { const f = itemsOf(k)[id]; return f && !f.hidden ? ok(f.x, f.z) : null; }
  if (kind === "tree") { const t = (d.tree || []).find((q) => treeKey(q) === key); return t ? ok(t.x, t.z) : null; }
  if (kind === "bed") { for (const b of d.beds || []) for (const q of b.plants || []) if (bedKey(b, q) === key) return ok(q.x, q.z); return null; }
  const v = ((k._alwaysReg && k._alwaysReg.plants) || []).find((q) => q.id === id), t = v ? null : (d.tree || []).find((q) => q.plantItem === id); if (!v && !t && !(d.always || {})[id]) return null;
  const g = v ? v.guess : t && [t.x, t.z], p = k._alwaysMode(id, g && g[0], g && g[1]); return p && ok(p[0], p[1]);
}
const KEY = /^(plant|tree|bed|item):.{1,300}$/;
/** What a lamp from the catalogue knows about its plant: by = { v: the plant, d: [x, z] from the plant to the lamp in metres, t: how many degrees up it looks }. */
export const validBy = (by) => !!by && typeof by === "object" && !Array.isArray(by) && Object.keys(by).every((n) => ["v", "d", "t"].includes(n)) && typeof by.v === "string" && KEY.test(by.v)
  && Array.isArray(by.d) && by.d.length === 2 && by.d.every((v) => Number.isFinite(v) && Math.abs(v) <= 100) && (!("t" in by) || (Number.isInteger(by.t) && by.t >= 0 && by.t <= 90));
