/* What does not answer, in words: one by its name, several as what they are. "6 sensors not responding" did not say whether it was the front door or a thermometer. */
import { kindOf, nameLabel } from "./entity-names.js";
import { t } from "./lang.js";

const WORDS = [["lock", "{n} locks"], ["opening", "{n} doors and windows"], ["alarm", "{n} alarms"], ["other", "{n} other sensors"]];
const groupOf = (h, id) => { const k = kindOf(id, h.states[id] || { attributes: {} }); return k === "siren" ? "alarm" : k === "lock" || k === "alarm" ? k : k === "opening" || id.startsWith("cover.") ? "opening" : "other"; };   // a garage door can be named by the drawing and have no class in Home Assistant

/** "2 locks, 1 door or window" */
export function kinds(h, ids) {
  const n = {}; for (const id of ids) { const g = groupOf(h, id); n[g] = (n[g] || 0) + 1; }
  return WORDS.filter(([g]) => n[g]).map(([g, s]) => t(h, s, { n: n[g] })).join(", ");
}
/** "Front door is not responding", "Not responding: 2 locks, 1 alarm", or "" when all of them answer. */
export function silentWords(h, ids) {
  const l = [...new Set(ids || [])]; if (!l.length) return "";
  return l.length === 1 && h?.states?.[l[0]] ? t(h, "{a} is not responding", { a: nameLabel(h, l[0]) }) : `${t(h, "Not responding")}: ${kinds({ states: {}, ...h }, l)}`;
}
/** How many locks and doors a sentence about them rests on, in the words of the headline in Control. */
export const allAnswer = (h, n) => { const s = n > 1 ? t(h, "all {n} locks and doors answer", { n }) : t(h, "According to {n} sensors", { n }); return s.charAt(0).toUpperCase() + s.slice(1); };
