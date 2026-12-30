
import { t } from "./lang.js";
const leaves = (h, e, seen) => {   // a group counts as the lamps in it, as in the preview
  const m = h?.states?.[e]?.attributes?.entity_id; if (seen.has(e)) return [];
  return Array.isArray(m) && m.length ? m.flatMap((x) => leaves(h, x, new Set([...seen, e]))) : [e];
};
export const sceneLights = (h, s) => [...new Set([].concat(s?.attributes?.entity_id || []).filter((e) => String(e).startsWith("light.")).flatMap((e) => leaves(h, e, new Set())))];
export const sceneCount = (h, s) => sceneLights(h, s).length;
/** What a scene is called beside the name of its room: "Bastun (mys)" in Bastu is "Mys". The whole name when nothing else is left. */
export function sceneShort(name, room) {
  const n = String(name).trim(), r = String(room || "").trim().toLowerCase(); if (!r || !n.toLowerCase().startsWith(r)) return n;
  const [, end, rest] = /^(\p{L}*)([^]*)$/u.exec(n.slice(r.length)); if (end.length > 3) return n;   // the ending of a word, as in Bastun and Sovrummet
  const s = rest.replace(/^[\s:·,–—-]+/, "").replace(/^\(([^()]*)\)$/, "$1").trim(); return s ? s[0].toUpperCase() + s.slice(1) : n;
}
/** A scene that has never been run is "unknown" and works. Only "unavailable" cannot be turned on. */
export const sceneDead = (s) => !s || s.state === "unavailable";
export const sceneLamps = (h, s) => { if (s && sceneDead(s)) return t(h, "not responding"); const n = sceneCount(h, s); return n ? t(h, n === 1 ? "{n} lights" : "{n} lights", { n }) : ""; };
