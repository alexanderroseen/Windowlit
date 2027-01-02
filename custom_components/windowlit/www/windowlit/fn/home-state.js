
import { partOn, partEnt } from "./part-on.js";
import { mowRest } from "./home-units.js";
import { guestName, plainName } from "./name-words.js";
import { homeWords, says } from "./home-words.js";
import { t } from "./lang.js";

const GUEST = /^input_boolean\.(.*_)?(gast|gaster|gastlage|guest|guests|guest_mode)(_.*)?$/;
// German and Dutch names that begin as the Swedish "gast_": the light or the wifi of the guests, never the mode
const NOT_GUEST = /[._]gast_(wlan|netz(werk)?|netwerk|zimmer|kamer|toilette?|licht|lampe?|dusche|lufter|heizung|verwarming)(_|$)/;
const DOMAIN = "input_boolean.", known = new Map(); let words = null;   // the words of the home when the names were read
const fresh = () => { if (words !== homeWords()) { words = homeWords(); known.clear(); sitters.clear(); } };
/** Is this switch the home's own guest mode? By its id or by the name it shows. The words of eleven languages are in name-words.js. */
export function isGuest(e, name) {
  if (!e.startsWith(DOMAIN)) return false; fresh(); const k = known.get(e); if (k && k.name === name) return k.is;   // asked at every change: the words are read once for each name
  const id = e.slice(DOMAIN.length), is = (GUEST.test(e) && !NOT_GUEST.test(e)) || guestName(id) || guestName(name); if (known.size > 2000) known.clear();
  known.set(e, { name, is }); return is;
}
// The babysitter in the same eleven languages. The rules are those of the guests: the word is put in the place of theirs and guestName() is asked, so what may stand
// beside it ("mode", "at home", "on") is the same list. "Babysitter lamp" is a lamp, as "Guest lamp" is.
const SITTER = /barnvakts?|barnepass(?:er)?|barnevakts?|barnepi[gk]e[rn]?|(?:baby|kinder) ?sitter|babysitting|nanny|child ?minder|kinderbetreuungs?|kindermadchen|(?:kinder)?oppas(?:ser)?|la(?:ps|st)envah(?:ti|din)|lastenhoitaja|nounou|garde d ?enfants|nin?era|canguro|bambinaia|tata|opiekun(?:ka|ki)|nian(?:ia|i)/g;
const AS_GUEST = ["gast", "vieras", "invite", "huesped", "ospite", "goscia"], sitters = new Map();   // one for each way a language says the mode
const sitterName = (text) => { const s = plainName(text); return s.search(SITTER) >= 0 && AS_GUEST.some((w) => guestName(s.replace(SITTER, w))) || says("home", "sitter", String(text ?? "").replace(/[ _]\d+$/, ""), "all"); };   // the last: the nine languages with files of their own
/** Is this switch the home's own babysitter mode? By its id or by the name it shows. */
export function isSitter(e, name) {
  if (!e.startsWith(DOMAIN)) return false; fresh(); const k = sitters.get(e); if (k && k.name === name) return k.is;
  const is = sitterName(e.slice(DOMAIN.length)) || sitterName(name); if (sitters.size > 2000) sitters.clear();
  sitters.set(e, { name, is }); return is;
}
const label = (s) => s && s.attributes && s.attributes.friendly_name;
/** The switches the home itself has for guests: what is listened to when nobody has chosen one. */
export const guestSwitches = (st) => Object.keys(st).filter((e) => isGuest(e, label(st[e])));
/** For the settings: which switch is listened to when none is chosen, or that there is none. "" when one is chosen. */
export function guestNote(h, c) {
  if (!partOn(c || {}, "guest")) return t(h, "Guests is turned off in the settings, so nothing is hidden."); if (partEnt(c, "guest") || (c && c.guest)) return "";
  const st = (h && h.states) || {}, l = guestSwitches(st);
  return l.length ? t(h, "Found in your home: {a}", { a: l.map((e) => label(st[e]) || e).join(", ") }) : t(h, "No switch for guests was found, so nothing is hidden. Choose one here, or give a switch the name Guest mode.");
}
const UNKNOWN = /^(unknown|unavailable|)$/;
/** Where a guest mode can be, and what tells that someone went out or in: rules for home-lists.js. A name can change without the entity being another, so guestOn() reads the names. */
export const GUESTS = { kinds: { input_boolean: true } };
/** ids: the switches of the home (GUESTS), for one that has them already. Without it the whole home is gone through. */
export function guestOn(st, c, ids) {
  if (!partOn(c || {}, "guest")) return false;
  const chosen = partEnt(c, "guest") || (c && c.guest);
  if (chosen) return [].concat(chosen).some((e) => st[e] && st[e].state === "on");
  return (ids || Object.keys(st)).some((e) => e.startsWith(DOMAIN) && st[e] && st[e].state === "on" && isGuest(e, label(st[e])));
}
/** The account is one of the people in the home. A tablet on the wall has an account of its own. */
const livesHere = (h, ids) => { const u = (h.user || {}).id; return !!u && (ids || Object.keys(h.states)).some((e) => e.startsWith("person.") && ((h.states[e] || {}).attributes || {}).user_id === u); };
export const resident = (h) => livesHere(h);
/** One current list for the resident check and this decision's switches. Never keep it between events. */
export function livePeople(h, config) {
  const ids = h.user?.id ? Object.keys(h.states) : config ? liveSwitches(h.states, config) : undefined;
  return { resident: livesHere(h, ids), ids };
}
/** Is the babysitter mode on? The switch that is chosen (childGuard_entity), else those of the home. ids: as in guestOn(), the same list. */
export function sitterOn(st, c, ids) {
  const chosen = c && c.childGuard_entity; if (chosen) return [].concat(chosen).some((e) => st[e] && st[e].state === "on");
  return (ids || Object.keys(st)).some((e) => e.startsWith(DOMAIN) && st[e] && st[e].state === "on" && isSitter(e, label(st[e])));
}
// Share one enumeration within a decision, even for a live snapshot outside the normal update cycle.
// Explicit switches are looked up directly. Never cache a decision across events.
export function liveSwitches(st, c) {
  return c.childGuard_entity || c.guest || partEnt(c, "guest") || !partOn(c, "guest")
    ? undefined : Object.keys(st).filter(e => e.startsWith(DOMAIN));
}
const ENTRANCE = new Set(["door", "garage_door"]);
export const ENTRANCES = { kinds: { binary_sensor: ENTRANCE, lock: true } };

/** lists: listsOf(h) of the same states, for one that asks at every change. */
export function changedSince(st, pers, c, lists) {
  if (!pers.length || guestOn(st, c, lists?.of(GUESTS)) || !pers.every((e) => st[e].state !== "home" && !UNKNOWN.test(st[e].state))) return [];

  const left = Math.max(...pers.map((e) => Date.parse(st[e].last_changed))) + 120e3;
  const chosen = partEnt(c, "since"), ids = chosen ? [].concat(chosen) : lists ? lists.of(ENTRANCES) : Object.keys(st).filter((e) =>
    (e.startsWith("binary_sensor.") && ENTRANCE.has((st[e].attributes || {}).device_class)) || e.startsWith("lock."));
  return ids.filter((e) => {
    const s = st[e];
    return s && Date.parse(s.last_changed) > left && !UNKNOWN.test(s.state) && (!e.startsWith("lock.") || s.state === "unlocked");
  }).sort((a, b) => Date.parse(st[b].last_changed) - Date.parse(st[a].last_changed));
}


export const mowerWinter = (c, h) => mowRest(h, c && c.mowSeason);
/** Lit so weakly that it is meant to be: a night light, which is nothing to tell about. */
export const nightLight = (s) => !!s && s.state === "on" && s.attributes?.brightness > 0 && s.attributes.brightness <= 26;   // 26 of 255 is 10 %

export function robotState(st, c, h) {   // h: where the home lies, for the winter of the mower
  const winter = mowerWinter(c, h), chosen = partEnt(c, "robot");
  let run = null;
  for (const e of chosen ? [].concat(chosen) : Object.keys(st)) {
    const lawn = e.startsWith("lawn_mower."); if ((!lawn && !e.startsWith("vacuum.")) || !st[e]) continue;
    const s = st[e].state;
    if (s === "error" && !(lawn && winter)) return { ent: e, error: true, lawn };
    if (!run && s === (lawn ? "mowing" : "cleaning")) run = { ent: e, error: false, lawn };
  }
  return run;
}
