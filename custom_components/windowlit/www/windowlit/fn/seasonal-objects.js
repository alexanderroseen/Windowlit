// Named seasons and inclusive month ranges may span New Year. A named season follows the half of the earth that the home lies on; months that somebody has written are those months.
import { south } from "./home-units.js";
const SUMMER = [4, 10];
export function seasonMonth(now = new Date()) {
  try { const q = new URLSearchParams(location.search).get("sg_datum"), m = /^\d{4}-(\d{2})-\d{2}$/.exec(q || ""); if (m && +m[1] >= 1 && +m[1] <= 12) return +m[1]; } catch (e) { /* no location */ }
  return now.getMonth() + 1;
}
export function inSeason(spec, month, inSouth = false) {
  if (spec == null || spec === "") return true;
  const named = /^(summer|sommar)$/.test(spec) ? SUMMER : /^(winter|vinter)$/.test(spec) ? [11, 3] : null; if (named && inSouth) month = ((month + 5) % 12) + 1;
  const r = named ? named : Array.isArray(spec) && spec.length === 2 ? spec : null;
  if (!r || !r.every(value => Number.isInteger(value) && value >= 1 && value <= 12)) return true;   // unknown value: draw (never hide by mistake)
  const [a, b] = r;
  return a <= b ? month >= a && month <= b : month >= a || month <= b;
}

/** "summer", "winter" or [first month, last month], 1–12, for a thing from the catalogue. It may go past New Year. */
export const validSeason = (v) => v === "summer" || v === "winter" || (Array.isArray(v) && v.length === 2 && v.every((m) => Number.isInteger(m) && m >= 1 && m <= 12));

export function hiddenNames(data, month, inSouth = false) {
  const hidden = new Set();
  for (const period of Object.values(data?.seasonal?.periods || {})) {
    if (!Array.isArray(period?.nameLabel) || inSeason(period.man, month, inSouth)) continue;
    for (const name of period.nameLabel) if (typeof name === "string") hidden.add(name);
  }
  for (const item of Array.isArray(data?.object) ? data.object : []) {
    if (typeof item?.n === "string" && !inSeason(item.season ?? item.sasong, month, inSouth)) hidden.add(item.n);
  }
  return hidden;
}

export function updateSeasonalObjects(card, month) {
  const hidden = hiddenNames(card._data, month, south(card._hass, card._data));
  let changed = false;
  for (const name of new Set([...hidden, ...(card._seasonHidden || [])])) {
    const meshes = card._meshPerName[name];
    if (!Array.isArray(meshes)) continue;
    for (const mesh of meshes) {
      const visible = !hidden.has(name);
      if (mesh.visible !== visible) {
        mesh.visible = visible;
        changed = true;
      }
    }
  }
  card._seasonHidden = hidden;
  return changed;
}
