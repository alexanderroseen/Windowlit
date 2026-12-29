// The current in each phase of the home's own meter, and how near it is to the main fuse. Only for a meter that tells the phases apart: nothing is worked out from the power.
import { deviceOf, okS, visible } from "./contract.js";

export const FUSES = [10, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100], NEAR = 80;   // NEAR: from so many per cent of the fuse it is said that it is close
/** What an administrator has chosen, in amperes. 0: not chosen. */
export const fuseOf = (c) => { const v = Number(c && c.main_fuse); return Number.isFinite(v) && v > 0 && v <= 200 ? v : 0; };
const PHASE = /(?:^|[^a-z0-9])(?:l|i|f|phase|fas)[ _-]?([123])(?![a-z0-9])/i;
const phaseOf = (s, e) => { const m = PHASE.exec(e.split(".")[1]) || PHASE.exec((s.attributes && s.attributes.friendly_name) || ""); return m ? Number(m[1]) : 0; };
/** Every device that tells the current of all three phases: Map of device id → [L1, L2, L3]. An average or a peak beside them is another number, and the shortest name is the plain one. */
function threePhase(h) {
  const by = new Map();
  for (const [e, s] of Object.entries(h.states || {})) {
    if (!e.startsWith("sensor.") || !s.attributes || s.attributes.device_class !== "current" || !/^m?A$/.test(s.attributes.unit_of_measurement || "") || !visible((h.entities || {})[e])) continue;
    const d = deviceOf(h, e), n = d && phaseOf(s, e); if (!n) continue; const l = by.get(d) || by.set(d, []).get(d); if (!l[n - 1] || e.length < l[n - 1].length) l[n - 1] = e;
  }
  return new Map([...by].filter(([, l]) => l[0] && l[1] && l[2]));
}
export const anyPhases = (h) => threePhase(h).size > 0;
/** The phases of the meter. meters: the entities that are known to measure the whole home; a car charger has three phases too, and is never taken for the meter. fuse: in amperes, 0 when not known.
 *  → { list: [{ name, id, a, share }], most, level: "" | "near" | "over" }, or null. a and share are null for a phase that does not answer. */
export function phasesNow(h, meters, fuse = 0) {
  const all = threePhase(h); if (!all.size) return null; const ids = (meters || []).filter(Boolean).map((e) => deviceOf(h, e)).find((d) => all.has(d)); if (!ids) return null;
  const list = all.get(ids).map((id, i) => { const s = h.states[id], v = okS(s) ? Math.abs(Number(s.state)) / (s.attributes.unit_of_measurement === "mA" ? 1000 : 1) : NaN, a = Number.isFinite(v) ? v : null; return { name: "L" + (i + 1), id, a, share: a !== null && fuse ? (a / fuse) * 100 : null }; });
  const most = list.filter((x) => x.a !== null).sort((x, y) => y.a - x.a)[0] || null, s = most && most.share; return { list, most, level: s === null ? "" : s >= 100 ? "over" : s >= NEAR ? "near" : "" };
}
