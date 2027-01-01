// What an entity is called and which kind it is. Apart from home-status.js, so that asking for a name does not fetch the whole status of the home.
export const DEAD = new Set(["unavailable", "unknown"]);
export const OPENING = new Set(["door", "window", "garage_door", "opening"]);
export const ALARM = new Set(["smoke", "gas", "moisture", "carbon_monoxide", "heat", "safety"]);
export const NOT_PERSON = /mqtt|tablet|kiosk|(?<![\p{L}\p{M}])(?:\p{L}*platta|surf|g[äa]st|guest|invit[ée]|invitad[oa]|ospite|gość)(?![\p{L}\p{M}])/iu;

const shortLabel = (label, suffix) => String(label).replace(suffix, "").trim() || label;
export const lockLabel = label => shortLabel(label, /\s+(?:lås|las|dörrlås|(?:door )?lock|schloss|türschloss|serrure|cerradura|serratura|slot|zamek|lukko)$/iu);
export const batteryLabel = label => shortLabel(label, /(?:\s*(?:batteri|battery)(?: level| low)?|\s+(?:batterie|batería|batteria|batterij|bateria|paristo|akku))\s*$/iu);
export const dom = (e) => { const s = String(e), i = s.indexOf("."); return i < 0 ? s : s.slice(0, i); };   // asked for every entity at every change: no list is made
export const nameLabel = (h, e) => { const s = h && h.states[e]; return String((s && s.attributes?.friendly_name) || e.split(".")[1].replace(/_/g, " ")).trim(); };
export const large = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// ---------- the one rule for what is unlocked, open, ringing and flat ----------
// The 3D card (all-ok.js), the quick card (home-status.js) and the dashboard (dashboard-state.js) ask here, so that no view says that all is well while another warns.
/** A cover that lets somebody or the rain in. A blind or an awning does not. */
export const GATES = new Set(["garage", "door", "gate", "window"]);
const CLOSED = new Set(["off", "closed"]);
/** Does a finding of all-ok.js need somebody, or can it wait? The same answer in Control and in Check: what is important, smoke, water and what stands open, and a lamp or thing that can be turned off. */
export const needsYou = (p) => !!(p.important || (p.order != null && p.order <= 3) || p.turnOff);
/** Which of the things that are watched an entity is: "lock" (also a sensor that says whether something is locked), "opening", "alarm", "siren", "cold", "battery", or "" for all else.
 *  Left out on purpose: `problem` is mostly a printer out of paper, and `tamper` stays on for good in a sensor without its back plate. A home where they matter has them in its alarm, which is told. */
export function kindOf(e, s) {
  const d = dom(e), a = (s && s.attributes) || {}, c = a.device_class;
  if (d === "binary_sensor") return !c ? "" : c === "lock" || c === "battery" || c === "cold" ? c : OPENING.has(c) ? "opening" : ALARM.has(c) ? "alarm" : "";
  if (d === "sensor") return c === "battery" && (a.unit_of_measurement || "%") === "%" ? "battery" : "";
  return d === "lock" || d === "siren" ? d : d === "cover" ? (GATES.has(c) ? "opening" : "") : d === "alarm_control_panel" ? "alarm" : "";
}
/** What is wrong with it: "unlocked", "jammed", "open", "alarm", "waits" (the alarm is on and waits for the code), "cold", "flat", or "". One that does not answer is "": that is told in other words.
 *  A lock or a gate on its way is not locked or closed until it is. as: what a chosen entity is used as, whatever it is. limit: the battery is flat below it (%). */
export function amiss(e, s, limit = 15, as = kindOf(e, s)) {
  const v = s ? String(s.state) : "unavailable"; if (!as || DEAD.has(v)) return "";
  if (as === "lock") return v === (dom(e) === "lock" ? "locked" : "off") ? "" : v === "jammed" ? v : "unlocked";
  if (as === "opening") return CLOSED.has(v) ? "" : "open";
  if (dom(e) === "alarm_control_panel") return v === "triggered" ? "alarm" : v === "pending" ? "waits" : "";
  if (as === "battery") return (dom(e) === "sensor" ? parseFloat(v) < limit : v === "on") ? "flat" : "";
  return v !== "on" ? "" : as === "cold" ? "cold" : "alarm";
}
const PHONE_APP = new Set(["mobile_app", "fully_kiosk", "kiosker", "browser_mod", "icloud", "wallpanel"]), PHONE = /(^|[^\p{L}])(tele(f|ph)on|phone|smartphone|mobil(en|telefon)?|iphone|ipad|surfplatta|tablet|smartwatch|watch|klocka|galaxy (s|z|a|note|tab)|pixel \d)/iu;
/** Phones, tablets and watches are charged by the one who carries them. */
export const isPhone = (h, e, name = "") => { const r = (h.entities || {})[e] || {}, d = (h.devices || {})[r.device_id] || {}; return PHONE_APP.has(r.platform) || PHONE.test([name || d.name_by_user || d.name || nameLabel(h, e), d.model || ""].join(" ")); };
/** Of these entities: the batteries that need somebody, the emptiest first. One for each device, the one with a percentage when both say it. No phones. */
export function flatOnes(h, ids, limit) {
  const by = new Map(), left = (e) => (dom(e) === "sensor" ? parseFloat(h.states[e].state) : 0);
  for (const e of ids) {
    if (amiss(e, h.states[e], limit) !== "flat" || isPhone(h, e) || PHONE.test(`${e.replace(/[._]/g, " ")} ${nameLabel(h, e)}`)) continue;
    const k = ((h.entities || {})[e] || {}).device_id || e, l = by.get(k), same = l && l.findIndex((x) => dom(x) !== dom(e));   // a device with two batteries has two sensors of the same sort
    if (!l) by.set(k, [e]); else if (same < 0) l.push(e); else if (dom(e) === "sensor") l[same] = e;
  }
  return [...by.values()].flat().sort((a, b) => left(a) - left(b));
}

/** Not to be shown: hidden, switched off, or a setting of its device. */
export const hidden = (h, id) => { const r = h.entities && h.entities[id]; return !!(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category)); };
