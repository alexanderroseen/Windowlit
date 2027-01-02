import { offline } from "./contact-state.js";


import { esc } from "./text.js";
import { t as T, hhmm, zoneOf } from "./lang.js";
import { daysFrom } from "./night-hours.js";
import { silentWords } from "./silent-words.js";
import { NEWS, NEWS_MANY } from "./house-news.js";

let H;
const itemList = (a) => a.length <= 1 ? a.join("") : a.slice(0, -1).join(", ") + T(H, " and ") + a[a.length - 1];
const tt = (s, v) => T(H, s, v);
const large = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const ms = (iso) => Date.parse(iso || 0) || 0;

export function sinceTxt(t, now = Date.now(), h) {
  if (!t) return "";
  const kl = hhmm(h, new Date(t)), z = zoneOf(h);
  const days = daysFrom(t, now, z);
  if (days === 0) return T(h, "since {k}", { k: kl });
  if (days === 1) return T(h, "since yesterday {k}", { k: kl });
  return T(h, "for {n} days", { n: Math.max(2, days) });
}

// Which entities stand on the same device, worked out once per registry: this is asked once per lit room on every change.
const DEVICES = new WeakMap(), WATT = { mW: 1e-3, W: 1, kW: 1e3, MW: 1e6 };
function devicesOf(h) {
  const R = h?.entities; if (!R) return new Map();
  if (!DEVICES.has(R)) { const m = new Map(); for (const id in R) { const d = R[id].device_id; if (d) { if (!m.has(d)) m.set(d, []); m.get(d).push(id); } } DEVICES.set(R, m); }
  return DEVICES.get(R);
}
// The power sensor that measures this lamp and nothing else, or null. A plug with a switch of its own measures whatever is plugged in.
function lampMeter(h, id) {
  const all = devicesOf(h).get(h.entities?.[id]?.device_id) || [], shown = (e) => !h.entities[e].hidden && !h.entities[e].entity_category;
  if (all.some((e) => /^(switch|fan|climate|media_player|cover|humidifier)\./.test(e) && shown(e))) return null;
  const meters = all.filter((e) => e.startsWith("sensor.") && h.states[e]?.attributes?.device_class === "power");
  if (meters.length < 2) return meters[0] || null;
  const own = meters.filter((e) => e.startsWith(`sensor.${id.slice(6)}_`)); return own.length === 1 ? own[0] : null;   // several channels: only by the lamp's own name
}
/** What these lit lamps draw by their own power sensors: { watts, measured, of, sensors }. watts is null until every one of them is measured.
 *  Each sensor counts once. It is a part of the room's sum in energy.js (perRoom), never something to add to it. */
export function lampPower(h, ids) {
  const S = h?.states || {}, lamps = new Set(), open = [...(ids || [])], seen = new Set();
  while (open.length) {                                // a group is the lamps in it that are lit
    const id = open.pop(); if (seen.has(id)) continue; seen.add(id);
    const m = S[id]?.attributes?.entity_id, live = Array.isArray(m) ? m.filter((x) => S[x]) : [];
    if (live.length) open.push(...live); else if (id?.startsWith?.("light.") && S[id]?.state === "on") lamps.add(id);
  }
  const by = new Map(); let measured = 0;
  if (!h?.timeTravel) for (const id of lamps) {        // back in time the lamps are as they were, but the power is not known
    const e = lampMeter(h, id), s = e && S[e], v = s && String(s.state).trim() !== "" ? Number(s.state) * WATT[s.attributes.unit_of_measurement || "W"] : NaN;
    if (Number.isFinite(v) && v >= 0) { measured++; by.set(e, v); }
  }
  return { watts: lamps.size && measured === lamps.size ? [...by.values()].reduce((a, b) => a + b, 0) : null, measured, of: lamps.size, sensors: [...by.keys()] };
}

// The third value was the power of everything in the room, which is not what the lamps draw. It is no longer used.
export function litNote(h, stats, _roomWatts, now = Date.now()) {
  const lit = stats.filter(Boolean), since = Math.min(...lit.filter((s) => s.last_changed).map((s) => ms(s.last_changed)).filter(Boolean)), watts = lampPower(h, lit.map((s) => s.entity_id)).watts;
  return [Number.isFinite(since) ? sinceTxt(since, now, h) : "", watts >= 1 ? `${watts >= 1000 ? (watts / 1000).toLocaleString(globalThis.sgLoc || "sv-SE", { maximumFractionDigits: 1 }) + " kW" : Math.round(watts) + " W"}` : ""]
    .filter(Boolean).join(" · ");
}

const WORD = {
  read: (n) => tt(n > 1 ? "{n} unlocked locks" : "1 unlocked lock", { n }),
  door: (n) => tt(n > 1 ? "{n} open doors" : "1 open door", { n }),
  port: (n) => tt(n > 1 ? "{n} open gates" : "1 open gate", { n }),
  windowPane: (n) => tt(n > 1 ? "{n} open windows" : "1 open window", { n }),
};
const ONE = { read: "is <em>unlocked</em>", door: "stands <em>open</em>", port: "stands <em>open</em>", windowPane: "stands <em>open</em>" };

// Control lists lights separately under On now. Standalone announcements can include them.
// out: how many lamps are lit outside. They are told beside the rooms, and nothing is said to be off while one of them is lit.
// lampsAnswer: false when the home has no lights, or when one of them is silent. Then nothing is said to be off.
export function story({ includeLights = false, alarm = [], poster = null, idling = new Set(), hiddenOnes = [], isLit = [], lit = 0, out = 0, give = null, lampsAnswer = true, waits = false, now = Date.now(), h }) {
  H = h;
  if (offline(h)) return { level: "lugnt", sentence: tt("No connection to Home Assistant"), under: "" };
  const koll = Array.isArray(poster);
  const openUpAll = koll ? [...poster, ...hiddenOnes].filter((p) => p.type && !p.other) : [];   // other: the lock of a car, the door of a freezer. Listed, but the sentence is about the house
  const openUp = koll ? poster.filter((p) => p.type && !p.other && !idling.has(p.keyName)) : [];
  const batteryCell = koll ? poster.filter((p) => p.order === 5 && !idling.has(p.keyName)) : [];
  // Only locks and doors are counted here. That all of them answer is said where the sentence is about them, never beside a battery or a lamp.
  // What does not answer is always said, and what it is.
  const missing = give?.silent?.length ? silentWords(h, give.silent) : give && give.tot && give.responding < give.tot ? tt("{n} sensors not responding", { n: give.tot - give.responding }) : "";
  const source = missing || (give && give.tot > 1 ? tt("all {n} locks and doors answer", { n: give.tot }) : "");
  const under = (...a) => large(a.filter(Boolean).join(" · "));

  // Clip only plain labels, before escaping, so an entity or a tag is never cut in half.
  const label = (name, fixed) => {
    const room = 60 - fixed.replace(/<[^>]*>/g, "").length;
    if (name.length <= room) return name;
    let short = "";
    for (const ch of name) { if (short.length + ch.length >= room) break; short += ch; }
    return short.trimEnd() + "…";
  };
  if (alarm.length) {
    const f = alarm[0], type = label(f.type, " ".repeat(12));
    const sentence = alarm.length === 1 ? `<em>${esc(type)}</em>: ${esc(label(f.nameLabel || "", type + " : ."))}.` : tt("<em>{n} alarms</em>: {a}.", { n: alarm.length, a: esc(itemList(alarm.map((x) => x.type.toLowerCase()))) });
    return { level: "alarm", sentence, under: under(sinceTxt(ms(alarm[alarm.length - 1].t), now, h), tt("see the box at the top"), missing) };
  }

  const hasReadDoor = koll && give && (give.read || give.opened);
  const safe = hasReadDoor && give.tot > 0 && give.responding === give.tot && !openUpAll.length
    ? tt(give.read && give.opened ? "Everything is locked and closed." : give.read ? "Everything is locked." : "Everything is closed.") : "";
  const safeSince = safe && give.latest ? tt(give.read && give.opened ? "locks and doors untouched {k}" : give.read ? "locks untouched {k}" : "doors untouched {k}", { k: sinceTxt(give.latest, now, h) }) : "";

  const idlingIsOpen = hasReadDoor && openUpAll.length ? tt("{n} open or unlocked hidden or snoozed", { n: openUpAll.length }) : "";
  // What makes an open window matter right now is said first, in parts that each lead to their place: parts = [{ html, ents }]. The rest that is open is one part more.
  const told = openUp.filter((p) => p.news);
  if (told.length) {
    const parts = ["rain", "heat"].map((kind) => [kind, told.filter((p) => p.news === kind)]).filter(([, l]) => l.length).map(([kind, l]) => {
      const fixed = tt(NEWS[kind], { a: "" }) + ".";
      return { ents: l.map((p) => p.ent), html: `${l.length === 1 ? tt(NEWS[kind], { a: `<em>${esc(label(l[0].nameLabel || "", fixed))}</em>` }) : tt(NEWS_MANY[kind], { n: l.length })}.` }; });
    const others = openUp.filter((p) => !p.news), count = (t) => others.filter((p) => p.type === t).length;
    if (others.length) parts.push({ ents: others.map((p) => p.ent), html: `<em>${esc(itemList(["read", "port", "door", "windowPane"].filter(count).map((t) => WORD[t](count(t)))))}</em>.` });
    const since = Math.min(...told.map((p) => ms(p.t)));
    return { level: "isOpen", parts, sentence: parts.map((p) => p.html).join(" "), under: under(since ? (told.length > 1 ? tt("oldest ") : "") + sinceTxt(since, now, h) : "", source) };
  }
  if (openUp.length) {
    let sentence;
    if (openUp.length === 1) { const p = openUp[0], end = " " + tt(ONE[p.type] || "stands <em>open</em>") + "."; sentence = esc(label(large(p.nameLabel || ""), end)) + end; }
    else {
      const per = {}; for (const p of openUp) per[p.type] = (per[p.type] || 0) + 1;
      sentence = `<em>${esc(itemList(["read", "port", "door", "windowPane"].filter((t) => per[t]).map((t) => WORD[t](per[t]))))}</em>.`;
    }
    const oldest = Math.min(...openUp.map((p) => ms(p.t)));   // 0 when nobody knows how long one of them has been open
    const nameLabel = openUp.length <= 1 ? "" : openUp.length <= 3 ? itemList(openUp.map((p) => p.nameLabel)) : tt("{a} and {n} more", { a: openUp.slice(0, 3).map((p) => p.nameLabel).join(", "), n: openUp.length - 3 });
    return { level: "isOpen", sentence, under: under(nameLabel, Number.isFinite(oldest) && oldest ? (openUp.length > 1 ? tt("oldest ") : "") + sinceTxt(oldest, now, h) : "", source) };
  }

  if (batteryCell.length) {
    const sentence = `${includeLights && safe ? esc(safe) + " " : ""}${tt(batteryCell.length === 1 ? "A battery needs <em>replacing</em>." : "{n} batteries need <em>replacing</em>.", { n: batteryCell.length })}`;
    return { level: "battery", sentence, under: under(itemList(batteryCell.slice(0, 2).map((p) => p.text.replace(/^Batter[iy]\s+/, "").replace(/^(?:Lågt batteri|Low battery):\s*/, ""))) + (batteryCell.length > 2 ? tt(" and {n} more", { n: batteryCell.length - 2 }) : ""), includeLights && safe ? source : missing) };
  }

  if (!includeLights) {
    // Never that all is well when something cannot be seen, and never only that it is unknown: what is missing is said.
    const calm = give?.tot && !give.responding ? (give.all?.responding ? tt("No lock or door sensor is responding") + "." : tt("No sensor <em>answers</em>.")) : (give?.tot && give.responding !== give.tot) || give?.silent?.length ? tt("All is calm according to the sensors that <em>answer</em>.")
      : waits ? tt("Loading status …") : !hasReadDoor || !give?.tot ? tt("Nothing needs you, but the doors are <em>not measured</em>.") : tt("Nothing needs you right now.");
    return { level: "lugnt", sentence: esc(safe) || calm,
      under: under(safeSince || idlingIsOpen, safe ? source : missing, !koll && !waits && tt("locks and doors show when Is everything OK? is on")) };
  }

  const outdoors = out ? tt("{n} outdoors", { n: out }) : "", dark = !lampsAnswer ? "" : tt(out ? "Off indoors" : "no lights on");
  const turnedOff = !safe ? "" : !lampsAnswer || out ? esc(safe) : tt(give.read && give.opened ? "Everything is locked, closed and <em>off</em>." : give.read ? "Everything is locked and <em>off</em>." : "Everything is closed and <em>off</em>.");

  if (isLit.length) {
    const nameLabel = isLit.map((x) => esc(tt(x.nameLabel).toLowerCase()));
    const room = nameLabel.length <= 2 ? itemList(nameLabel) : tt("{a}, {b} and {n} more rooms", { a: nameLabel[0], b: nameLabel[1], n: nameLabel.length - 2 });
    return { level: "lamps", sentence: `${safe ? esc(safe) + " " : ""}${tt("The light is <em>lit</em> in {a}.", { a: room })}`,
      under: under(out ? tt(lit === 1 ? "{n} light on indoors" : "{n} lights on indoors", { n: lit }) : tt(lit === 1 ? "{n} light on" : "{n} lights on", { n: lit }), outdoors, safeSince || idlingIsOpen, safe ? source : missing, !koll && !waits && tt("locks and doors show when Is everything OK? is on")) };
  }

  return { level: "lugnt", sentence: turnedOff || tt(idlingIsOpen ? "Nothing needs you right now." : "All is calm."),
    under: under(out && dark, outdoors, safe ? safeSince : idlingIsOpen || (out ? "" : dark), safe ? source : missing, !koll && !waits && tt("locks and doors show when Is everything OK? is on")) };
}
