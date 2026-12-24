

import { t } from "./lang.js";

const APPLIANCE = /(washer|washing|dishwash|dryer|tvattmaskin|torktumlare|diskmaskin)/;
const DONE = /^(finished|finish|program_?ended|programme_?ended|end|complete|completed)$/i;
const FRESH_H = 12;
export const TEXT = { dish: "The dishes are done", dryer: "The drying is done", washer: "The washing is done" };
const kindOf = (s) => (/dish|disk/.test(s) ? "dish" : /dry|tork/.test(s) ? "dryer" : /wash|tvatt|tvätt/.test(s) ? "washer" : "");


export function doneList(st, choice, now = Date.now()) {
  const own = choice ? [].concat(choice) : null, ids = own || Object.keys(st).filter((e) => e.startsWith("sensor.") && APPLIANCE.test(e)), seen = new Set();
  return ids.map((id) => {
    const s = st[id]; if (!s || !(DONE.test(s.state) || (own && s.state === "on"))) return null;
    const at = Date.parse(s.last_changed); if (!(now >= at && now - at < FRESH_H * 3600e3)) return null;
    return { id, kind: kindOf(`${id} ${(s.attributes || {}).friendly_name || ""}`.toLowerCase()), at };
  }).filter(Boolean).sort((a, b) => b.at - a.at).filter((x) => { const key = x.kind || x.id; if (seen.has(key)) return false; seen.add(key); return true; });
}


export function doneText(h, st, choice, now) {
  return doneList(st, choice, now).map((x) => (x.kind ? t(h, TEXT[x.kind]) : t(h, "{a} is done", { a: st[x.id].attributes?.friendly_name || x.id }))).join(" · ");
}
