

import { t } from "./lang.js";
import { machineOf, thingIn } from "./name-words.js";

const DONE = /^(finished|finish|program_?ended|programme_?ended|end|complete|completed)$/i;
const FRESH_H = 12;
export const TEXT = { dish: "The dishes are done", dryer: "The drying is done", washer: "The washing is done" };
/* What the machine is. A machine that does both has dried last. A short name ("Tvätt") is enough only for something that somebody has chosen. */
const machine = (s) => { const k = machineOf(s); return k === "both" ? "dryer" : TEXT[k] ? k : ""; };
const kindOf = (s) => machine(s) || (/dish|disk/.test(s) ? "dish" : /dry|tork/.test(s) ? "dryer" : /wash|tvatt|tvätt/.test(s) ? "washer" : "");


/** What says that it is done, a machine or not: a rule for home-lists.js. */
export const DONE_NOW = { kinds: { sensor: true }, state: (s) => DONE.test(s?.state) };
/** The machines that are done. entities: the registry, where the integration's key says what it is before the name does. among: the ids of DONE_NOW, for one that has them already. */
export function doneList(st, choice, now = Date.now(), entities = null, among = null) {
  const key = (e) => machine(entities?.[e]?.translation_key), own = choice ? [].concat(choice) : null, ids = own || (among || Object.keys(st)).filter((e) => e.startsWith("sensor.") && DONE.test(st[e]?.state) && (key(e) || /washer|washing|dishwash|dryer/.test(e) || thingIn(e, "dish washer dryer"))), seen = new Set();
  return ids.map((id) => {
    const s = st[id]; if (!s || !(DONE.test(s.state) || (own && s.state === "on"))) return null;
    const at = Date.parse(s.last_changed); if (!(now >= at && now - at < FRESH_H * 3600e3)) return null;
    return { id, kind: key(id) || kindOf(`${id} ${(s.attributes || {}).friendly_name || ""}`.toLowerCase()), at };
  }).filter(Boolean).sort((a, b) => b.at - a.at).filter((x) => { const key = x.kind || x.id; if (seen.has(key)) return false; seen.add(key); return true; });
}


export function doneText(h, st, choice, now, among) {
  return doneList(st, choice, now, h?.entities, among).map((x) => (x.kind ? t(h, TEXT[x.kind]) : t(h, "{a} is done", { a: st[x.id].attributes?.friendly_name || x.id }))).join(" · ");
}
