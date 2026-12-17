// NP-14: ”Tvätten är klar” – tvätt, tork och disk som gått klart. Delas av vilan (fn/vilorad.js) och hemmapanelen (fn/hemma.js).
// Utan val hittas tvättmaskin, torktumlare och diskmaskin på namnet och ett läge som säger klart. Kortets done_ent går före.
import { t } from "./sprak.js";

const APPLIANCE = /(washer|washing|dishwash|dryer|tvattmaskin|torktumlare|diskmaskin)/;
const DONE = /^(finished|finish|program_?ended|programme_?ended|end|complete|completed)$/i;
const FRESH_H = 12;   // äldre än så: någon har redan sett det, raden skulle annars ligga kvar i dagar
const TEXT = { dish: "Disken är klar", dryer: "Torken är klar", washer: "Tvätten är klar" };
const kindOf = (s) => (/dish|disk/.test(s) ? "dish" : /dry|tork/.test(s) ? "dryer" : /wash|tvatt|tvätt/.test(s) ? "washer" : "");

/** [{ id, kind, at }] – det som är klart nu, senast först; samma sorts maskin bara en gång */
export function doneList(st, choice, now = Date.now()) {
  const own = choice ? [].concat(choice) : null, ids = own || Object.keys(st).filter((e) => e.startsWith("sensor.") && APPLIANCE.test(e)), seen = new Set();
  return ids.map((id) => {
    const s = st[id]; if (!s || !(DONE.test(s.state) || (own && s.state === "on"))) return null;
    const at = Date.parse(s.last_changed); if (!(now >= at && now - at < FRESH_H * 3600e3)) return null;
    return { id, kind: kindOf(`${id} ${(s.attributes || {}).friendly_name || ""}`.toLowerCase()), at };
  }).filter(Boolean).sort((a, b) => b.at - a.at).filter((x) => { const key = x.kind || x.id; if (seen.has(key)) return false; seen.add(key); return true; });
}

/** "Tvätten är klar · Disken är klar" eller "" (ren text, anroparen escapar) */
export function doneText(h, st, choice, now) {
  return doneList(st, choice, now).map((x) => (x.kind ? t(h, TEXT[x.kind]) : t(h, "{a} är klar", { a: st[x.id].attributes?.friendly_name || x.id }))).join(" · ");
}
