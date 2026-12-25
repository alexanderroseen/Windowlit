
import { t } from "./lang.js";
const leaves = (h, e, seen) => {   // a group counts as the lamps in it, as in the preview
  const m = h?.states?.[e]?.attributes?.entity_id; if (seen.has(e)) return [];
  return Array.isArray(m) && m.length ? m.flatMap((x) => leaves(h, x, new Set([...seen, e]))) : [e];
};
export const sceneLights = (h, s) => [...new Set([].concat(s?.attributes?.entity_id || []).filter((e) => String(e).startsWith("light.")).flatMap((e) => leaves(h, e, new Set())))];
export const sceneCount = (h, s) => sceneLights(h, s).length;
/** A scene that has never been run is "unknown" and works. Only "unavailable" cannot be turned on. */
export const sceneDead = (s) => !s || s.state === "unavailable";
export const sceneLamps = (h, s) => { if (s && sceneDead(s)) return t(h, "not responding"); const n = sceneCount(h, s); return n ? t(h, n === 1 ? "{n} lights" : "{n} lights", { n }) : ""; };
