
import { partOn, partEnt } from "./part-on.js";
import { mowRest } from "./home-units.js";
import { guestName } from "./name-words.js";
import { t } from "./lang.js";

const GUEST = /^input_boolean\.(.*_)?(gast|gaster|gastlage|guest|guests|guest_mode)(_.*)?$/;
// German and Dutch names that begin as the Swedish "gast_": the light or the wifi of the guests, never the mode
const NOT_GUEST = /[._]gast_(wlan|netz(werk)?|netwerk|zimmer|kamer|toilette?|licht|lampe?|dusche|lufter|heizung|verwarming)(_|$)/;
const DOMAIN = "input_boolean.", known = new Map();
/** Is this switch the home's own guest mode? By its id or by the name it shows. The words of eleven languages are in name-words.js. */
export function isGuest(e, name) {
  if (!e.startsWith(DOMAIN)) return false; const k = known.get(e); if (k && k.name === name) return k.is;   // asked at every change: the words are read once for each name
  const id = e.slice(DOMAIN.length), is = (GUEST.test(e) && !NOT_GUEST.test(e)) || guestName(id) || guestName(name); if (known.size > 2000) known.clear();
  known.set(e, { name, is }); return is;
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
