// Care: what in the home needs a hand, in three parts: what does not answer, what soon needs a new battery, and filters and brushes.
// A device that has fallen silent is told whatever its battery said last: a smoke alarm can show 60 % and have been dead for two weeks.
// Warners and locks come first in every part. Phones and tablets are left out: they are charged by the one who carries them. So are players and TVs: one that is off is not a fault.
// What has been silent for more than two weeks, or nobody knows since when, lies folded together and is not counted. A warner or a lock always is.
//   careThings(h, c)            the devices to look after, seldom worked out anew      careNow(h, things, now, heard)   what they need right now
//   careCount(h, things, now)   the same without the words: Care and Devices in More both read it, so they cannot say different things
import { dom, dead, nameOf, clock, starting, restarted, isAlarm, isGuard, isPhone, isBattery, batteryOf, batteryLimit, deviceOf, heardAt, isStale, stale } from "./dashboard-state.js";
import { batteryFor, loadBatteries } from "./battery-types.js";
import { WAIT_MS } from "./quiet-sensors.js";
import { notHouse } from "./house-openings.js";
import { nameLabel } from "./home-status.js";
import { icon } from "./icons.js";
import { esc } from "./text.js";
import { t, byName } from "./lang.js";
import { homeTests, tongues, wordTest } from "./home-words.js";

const DAY = 864e5, MONTH = 30 * DAY, LONG = 14 * DAY, ASK_MOST = 40;
const LOW_PART = 10, LOW_HOURS = 10, LOW_DAYS = 7;   // a filter or a brush is told when this much is left: per cent, hours of use, days
const st = (h, e) => (h.states[e] ? String(h.states[e].state) : "unavailable"), at = (h, e) => (h.states[e] || {}).attributes || {}, cls = (h, e) => at(h, e).device_class, reg = (h, e) => (h.entities || {})[e] || {};
const changed = (h, e, k = "last_changed") => Date.parse((h.states[e] || {})[k] || 0) || 0;

// A button that has never been pressed, or a time that has never come, is "unknown" without anything being wrong.
const NEVER = /^(button|input_button|event|scene|notify|tts|stt|conversation|image|update|assist_satellite|ai_task)$/;
const asked = (h, x) => (x.ask ||= x.all.filter((e) => !NEVER.test(dom(e)) && cls(h, e) !== "timestamp"));
export const quietDevice = (h, x) => { const l = asked(h, x); return l.length ? l.every((e) => dead(h, e)) : x.all.every((e) => st(h, e) === "unavailable"); };
/** A device counts as silent when nothing it has answers. One dead value among living ones is not a silent device. */
const PLAYER = /^(media_player|remote)$/;
/** Only a player or its remote control, by domain: what is off says nothing, and that is as it should be. Buttons beside it never say anything. */
const onlyPlays = (h, l) => l.some((e) => PLAYER.test(dom(e))) && l.every((e) => PLAYER.test(dom(e)) || NEVER.test(dom(e)));

// One thing can be there through several integrations. The same address, serial number, or name in the same room, and never two devices from one integration.
const ADDRESS = /^(?:[a-z0-9]+[_-])?(?:0x)?((?:[0-9a-f]{2}[:-]?){5}(?:(?:[0-9a-f]{2}[:-]?){2})?[0-9a-f]{2})$/i, plainId = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");
function marks(D) {
  const out = new Set(); for (const [, v] of D.connections || []) if (v) out.add(plainId(v)); for (const [, v] of D.identifiers || []) { const m = ADDRESS.exec(String(v)); if (m) out.add(plainId(m[1])); }
  if (String(D.serial_number || "").length >= 8) out.add(plainId(D.serial_number)); for (const m of out) if (/^(0+|f+)$/.test(m)) out.delete(m); return out;
}
const sameName = (s) => String(s).toLowerCase().replace(/[\s_\-–.,]+/g, " ").trim();
function sameThing(a, b, rooms) {
  if (a.id === b.id || !a.from.size || !b.from.size || [...a.from].some((p) => b.from.has(p))) return false; if ([...a.marks].some((m) => b.marks.has(m))) return true;
  return !!a.name && sameName(a.name) === sameName(b.name) && (a.room === b.room || ((!a.room || !b.room) && rooms.get(sameName(a.name)).size < 2));
}
/** l: [row, thing] with the one to keep first. The row that is kept learns the room and the battery from the one that goes. */
function once(l, rooms) {
  const kept = []; for (const [r, x] of l) { const twin = kept.find(([o, y]) => sameThing(x, y, rooms) && (!r.part || r.part === o.part)); if (twin) { twin[0].room ||= r.room; twin[0].type ||= r.type; } else kept.push([r, x]); }
  return new Set(kept.map(([r]) => r));
}
export function byDevice(h) {
  const by = new Map(); for (const [e, r] of Object.entries(h.entities || {})) if (r.device_id && h.states[e]) { if (!by.has(r.device_id)) by.set(r.device_id, []); by.get(r.device_id).push(e); }
  return [...by].map(([id, all]) => { const d = (h.devices || {})[id] || {}; return { entity: all[0], id, all, name: d.name_by_user || d.name || "" }; });
}

// Filters and brushes. The registry's own key is the same in every language; the entity's name is what is left when there is none.
const LEFT = /left|remaining|life|kvar|återst|aterst|verbleib|restzeit|restlauf/i, USED = /used|usage|använd|anvand|total|since|sedan|reset|status/i;
const PARTS = [["filter", /filter/i, "Clean or replace the filter"], ["brush", /brush|borst|bürste|burste/i, "Clean or replace the brush"], ["mop", /(^|[^a-z])(mop|mopp)/i, "Wash or replace the mop"], ["bag", /dust_?bag|dammpåse|dammpase/i, "Replace the dust bag"], ["sensor", /sensor_(dirty|time)|(dirty|clean)_sensor|sensors?_(left|remaining|kvar)/i, "Wipe the sensors clean"]];
/* The same in the languages of the home, for an entity without a key of its own: * is any letters. The words of one language are never asked in a home that speaks another. Nine more are in names/<code>.json.
   The time that is used and the filter of a pool, an air purifier or a coffee machine are not told: what is not known for sure is left out. Nobody with these languages as a mother tongue has read the words. */
const MACHINE = "pool*|spa|whirlpool*|jacuzzi|piscin*|basen(?:u|ow*)?|zwembad*|svomme*|basseng*|uima*|*aquari*|*akvari*|*akvaario*|acuario*|acquario*|*kaff*|*koffie*|cafe*|caff*|*kahvi*|kaw[aey]|ekspres*|espresso*|cafetera*|coffee*|*luftrein*|*luftrens*|*luchtrein*|*ilmanpuhd*|purif*|oczyszcz*|depurator*|*zahnb*|tandenb*|tandbor*|tannbor*|hammas*|*dents?|*dient*|dental|spazzolin*|denti|zeb*|szczoteczk*|*batter*|*akku*|bater*|pilas?|accu|akumul*|dunstabzug*|afzuigkap*|emhaette*|ventilator*|liesituulet*|hotte|campana|cappa|okap*";
const WORDS = {
  de: { filter: "*filter|*filters", brush: "*b(?:u|ue)rste*", mop: "*mopp?|*moppe?s|wischtuch*|wischpad*|wischwalze*", bag: "staubbeutel*|staubsaugerbeutel*", sensor: "sensorreinigung|sensoren", left: "*verbleib*|*restzeit*|*restlauf*|*(?:ue|u)brig*|restlich*|*lebensdauer|rest", used: "*benutz*|*genutz*|*verwend*|*betriebs*|verbraucht*|gesamt*|*zuruck*|reset*|seit|status|verstrichen*|letzte*" },
  nl: { filter: "*filters?", brush: "*borstels?", mop: "dweil*|mop|moppen|mopdoek*", bag: "stofzak*|stofzuigerzak*", sensor: "sensorreiniging|sensoren", left: "resterend*|overgebleven|restant|resttijd|levensduur", used: "gebruikt*|gebruiks*|verbruikt*|totaal|totale|sinds|reset*|status|verstreken|laatste" },
  nb: { filter: "*filter|*filteret", brush: "*borster?|*borsten", mop: "mopp*|mop", bag: "stovpose*|stovsugerpose*", sensor: "sensorrengjoring|sensorene", left: "gjenst(?:ae|a)ende|gjenv(?:ae|a)rende|igjen|resterende|levetid|rest", used: "brukt*|bruks*|forbrukt*|total*|siden|siste|status|nullstill*|tilbakestill*|reset*" },
  da: { filter: "*filter|*filteret|*filtre", brush: "*borster?|*borsten", mop: "moppe*|mop", bag: "stovpose*|stovsugerpose*", sensor: "sensorrengoring|sensorerne", left: "resterende|tilbagev(?:ae|a)rende|tilbage|levetid|rest", used: "brugt*|brugs*|forbrugt*|total*|samlet|siden|sidste|status|nulstil*|reset*" },
  fi: { filter: "*suodat(?:in|timen|inta|timet)", brush: "*harja(?:n|t|a)?", mop: "mop(?:in|it|pi|pia)", bag: "polypuss*", sensor: "(?:anturi(?:en|t)|sensor(?:ien|it)) puhdist*|anturit|anturien", left: "jaljella*|kayttoika*|elinika*", used: "kaytetty*|kayttoaika|kayttotun*|yhteensa|viimei*|tila|nolla*" },
  fr: { filter: "filtres?", brush: "brosses?", mop: "serpill*|mop|lingettes?", bag: "sacs? (?:a |d )?(?:poussieres?|aspirateur)", sensor: "capteurs|nettoyage (?:des? |du )?capteurs?", left: "restant*|reste|vie", used: "utilis*|ecoul*|depuis|total*|derni*|statut|etat|reinit*" },
  es: { filter: "filtros?", brush: "cepillos?", mop: "mopas?|fregonas?|trapeador*", bag: "bolsas? (?:de |del |para )?(?:polvo|aspirador*)", sensor: "sensores|limpieza (?:de |del )?(?:los )?sensor*", left: "restantes?|restan?|quedan?|vida", used: "usad*|uso|utiliz*|transcurr*|desde|total*|ultim*|estado|restablec*|reinici*|reset*" },
  it: { filter: "filtr[oi]", brush: "spazzol[ae]", mop: "pann[oi]|mop|mocio", bag: "sacchett[oi] (?:della |per (?:la )?|raccogli |di )?(?:polver*|aspirapolver*)", sensor: "sensori|pulizia (?:dei |del )?sensor*", left: "rimanent[ei]|rimast*|residu[oaei]|restant[ei]|vita", used: "usat*|utilizz*|uso|trascors*|total*|ultim*|stato|reimpost*|ripristin*|reset*|azzer*" },
  pl: { filter: "filtr(?:a|u|y|ow)?", brush: "szczot(?:ka|ki|ke|ek)", mop: "mop(?:a|y|ow)?|sciereczk*", bag: "wor(?:ek|ka|ki|kow) (?:na |do )?(?:kurz*|pyl*|odkurz*)", sensor: "czujnikow|czyszczeni[ea] czujnik*", left: "pozostal*|zostalo|zywotnosc*", used: "uzyt*|uzyc*|zuzyt*|zuzyci*|przepracow*|calkowit*|lacz*|od|ostatni*|status|stan|reset*|zresetuj*" },
};
const ready = {}, READ = Object.fromEntries(Object.entries(WORDS).map(([l, w]) => [l, () => (ready[l] ||= { ...Object.fromEntries(Object.entries(w).map(([k, list]) => [k, wordTest(list)])), none: wordTest(MACHINE) })]));
const AIR = /^(fan|climate|humidifier|water_heater)\./;   // an air purifier, whatever it is called
const LITTLE = wordTest("robot*|zeit|dauer|tijd|tid|aika|temps|duree|tiempo|tempo|czas|d[aeiou]|d[aeo]s|du|d|del|la|le|les|el|los|il|v");
function partAtHome(h, e, yes) {
  const id = e.split(".")[1], dev = (h.devices || {})[reg(h, e).device_id] || {}, name = dev.name_by_user || dev.name || "";
  for (const w of [...tongues(h).filter((l) => READ[l]).map((l) => READ[l]()), ...homeTests("care")]) {
    const P = PARTS.find(([k]) => w[k](id)); if (!P || w.none(id) || (name && w.none(name)) || !(yes || w.left(id)) || w.used(id)) continue;
    return { what: P[2], same: id.split("_").filter((x) => !w.left(x) && !LITTLE(x)).sort().join("_") };   // "brush left" and "brush time left" are one brush
  }
  return null;
}
const GERMAN = /verbleib|restzeit|restlauf/i;   // in LEFT since before: in a German home the German rules go first, so that the filter of a pool is left out
const TIME = { d: 24, h: 1, min: 1 / 60, s: 1 / 3600 };
function partOf(h, e, all = []) {
  const k = dom(e), unit = at(h, e).unit_of_measurement; if (k === "binary_sensor" ? cls(h, e) !== "problem" : k !== "sensor" || !(unit === "%" || TIME[unit])) return null;   // the quick questions first: most entities are no such thing
  const key = [reg(h, e).translation_key || "", e.split(".")[1]].join(" "), P = PARTS.find((x) => x[1].test(key)), other = () => (reg(h, e).translation_key || all.some((x) => AIR.test(x)) ? null : partAtHome(h, e, k === "binary_sensor"));
  if (!P) { const o = other(); return o && (k === "binary_sensor" ? { entity: e, what: o.what } : { entity: e, what: o.what, unit, same: o.same }); }
  if (k === "binary_sensor") return { entity: e, what: P[2] }; if (USED.test(key)) return null; if (!LEFT.test(key) || (GERMAN.test(key) && !reg(h, e).translation_key && tongues(h).includes("de"))) { const o = other(); return o && { entity: e, what: o.what, unit, same: o.same }; }
  return { entity: e, what: P[2], unit, same: key.split(" ").pop().replace(/_?(time|life|level|hours|tid|livslängd|percent(age)?)(?=_|$)/g, "") };   // "brush left" and "brush time left" are one brush
}
function partNow(h, p) {
  if (dead(h, p.entity)) return null; if (!p.unit) return st(h, p.entity) === "on" ? { left: 0, text: "" } : null;
  const v = Number(st(h, p.entity)); if (!Number.isFinite(v)) return null; const hours = v * (TIME[p.unit] || 0), low = p.unit === "%" ? v <= LOW_PART : p.unit === "d" ? v <= LOW_DAYS : hours <= LOW_HOURS; if (!low) return null;
  const n = Math.max(0, Math.round(p.unit === "%" || p.unit === "d" ? v : hours));
  return { left: p.unit === "%" ? v : hours, text: p.unit === "%" ? t(h, "{n} % left", { n }) : t(h, "{v} left", { v: n + " " + (p.unit === "d" ? "d" : "h") }) };
}

/** "2 × AA", as Battery Notes and ZHA tell it, or "" when nobody knows. */
export function batteryType(h, all) {
  for (const e of all) {
    const a = at(h, e), n = Number(a.battery_quantity) || 0, own = /_battery_type$/.test(e) || reg(h, e).translation_key === "battery_type", type = a.battery_type || a.battery_size || (own && !dead(h, e) ? st(h, e) : "");
    if (type && !/^(unknown|other|manual|none|no battery)$/i.test(String(type))) return (n > 1 && !/^\d+\s*[x×]/i.test(type) ? `${n} × ` : "") + type;
  }
  return "";
}

/** Every device there is something to say about, now or later. c: the dashboard's setting (battery: the limit in per cent). */
export function careThings(h, c = {}) {
  const other = notHouse(h), guard = (e) => isGuard(h, e) && !other.has(e), shared = { limit: batteryLimit(c), start: restarted(h.states) };
  const area = (id) => (id && ((h.areas || {})[id] || {}).name) || "", out = [];
  for (const d of byDevice(h)) {
    const D = (h.devices || {})[d.id] || {}, all = d.all.filter((e) => !reg(h, e).hidden), guards = all.filter(guard); if (!all.length || D.entry_type === "service" || all.every((e) => dom(e) === "device_tracker")) continue;
    if (!guards.length && (onlyPlays(h, all) || all.some((e) => isPhone(h, e, d.name)))) continue;
    // A robot goes home and charges itself, and a car is not a thing one changes the battery of.
    const charges = all.some((e) => /^(vacuum|lawn_mower|device_tracker)$/.test(dom(e)) || other.has(e) && dom(e) === "lock"), batteries = all.filter((e) => isBattery(h, e)), parts = new Map();
    for (const e of all) { const p = partOf(h, e, all); if (p) { const k = p.same || e, old = parts.get(k); if (!old || (old.unit !== "%" && p.unit === "%")) parts.set(k, p); } }
    out.push({ ...d, all, ask: null, of: shared, guards, entity: guards[0] || batteries[0] || all.find((e) => !reg(h, e).entity_category && !NEVER.test(dom(e))) || all.find((e) => !reg(h, e).entity_category) || all[0], marks: marks(D), from: new Set(all.map((e) => reg(h, e).platform).filter(Boolean)), name: d.name || nameLabel(h, all[0]), room: area(D.area_id) || area((all.map((e) => reg(h, e)).find((r) => r.area_id) || {}).area_id),
      robot: charges, batteries: charges ? [] : batteries, powered: batteries.length > 0 && !charges, charge: all.some((e) => cls(h, e) === "battery_charging"), type: batteryType(h, all), parts: [...parts.values()], read: [...guards, ...batteries, ...[...parts.values()].map((p) => p.entity)] });
  }
  // A warner or a lock without a device, or one that has gone from Home Assistant. A group is told through its members.
  for (const e in h.states) if (guard(e) && !deviceOf(h, e) && !Array.isArray(at(h, e).entity_id)) out.push({ entity: e, id: e, all: [e], of: shared, guards: [e], marks: new Set(), from: new Set([reg(h, e).platform].filter(Boolean)), name: nameOf(h, { entity: e }), room: area(reg(h, e).area_id), batteries: [], powered: false, type: "", parts: [], read: [e] });
  return out;
}

/** Since when a device is silent (ms), or -1 when it answers. What has only just gone, or has not spoken yet after a restart, is waited for. A warner or a lock is not. */
function silentSince(h, x, now) {
  const mute = x.guards.filter((e) => dead(h, e)); if (mute.length) return Math.max(...mute.map((e) => changed(h, e)));
  if (x.guards.some((e) => stale(h, e, now))) return heardAt(h, x.id);
  if (!quietDevice(h, x)) { const at = x.powered && !x.guards.length ? heardAt(h, x.id) : 0; return isStale(at, now) ? at : -1; }
  const l = asked(h, x).length ? asked(h, x) : x.all, since = Math.max(...l.map((e) => changed(h, e)));
  return now - since < (l.some((e) => st(h, e) === "unavailable") ? WAIT_MS : DAY) ? -1 : since;
}
/** When it answered last, in words. heard: what the recorder remembers, Map(entity -> { at, least }). */
function answered(h, x, since, now, heard) {
  const sensor = heardAt(h, x.id), start = x.of.start; if (sensor) return t(h, "Last answered {k}", { k: clock(h, sensor, now) });
  if (since < 0) { const l = asked(h, x).filter((e) => !dead(h, e)).map((e) => changed(h, e, "last_updated")), at = l.length ? Math.max(...l) : 0; return at > start ? t(h, "Last answered {k}", { k: clock(h, at, now) }) : t(h, "Not known when it last answered"); }
  if (since > start) return t(h, "No answer since {k}", { k: clock(h, since, now) });
  const m = heard && heard.get(x.entity); return m ? t(h, m.least ? "No answer since {k}, or longer" : "Last answered {k}", { k: clock(h, m.at, now) }) : t(h, "Not known when it last answered");
}
/** Silent for more than two weeks, or nobody knows since when. The times after a restart are those of the restart, so then it takes the recorder to know. */
function longGone(h, x, since, now, heard) {
  if (x.guards.length) return false; const sensor = heardAt(h, x.id); if (sensor || since > x.of.start) return now - (sensor || since) > LONG;
  const m = heard && heard.get(x.entity); return !m || m.least || now - m.at > LONG;
}
/** { silent, long, battery, parts, unknown, count, urgent, checked, wait }. A device is told once: one that is silent is not also said to have a flat battery. count: without long. urgent: a warner or a lock is silent or has a flat battery. */
/* list: from loadBatteries(), which battery a model takes. words: false when only the number is wanted. Writing out times is slow, and the row in More is worked out at every change. */
export function careNow(h, things, now = Date.now(), heard = null, words = true, list = null) {
  const told = (x, since, m) => (words ? answered(h, x, since, now, m) : "");
  // What Home Assistant says goes first, then the list. One that is charged has no battery to buy. A robot goes home and charges itself, so it is not looked up.
  const kind = (x) => (x.charge ? { type: "", charge: true } : batteryFor(x.robot ? null : list, (h.devices || {})[x.id], x.type));
  const out = { silent: [], long: [], battery: [], parts: [], unknown: [], count: 0, urgent: false, checked: things.length, wait: starting(h) }, of = new Map(); if (out.wait) return out;
  for (const x of things) {
    const guard = x.guards.length > 0, since = silentSince(h, x, now), row = (id, more) => { const r = { id, entity: x.entity, name: x.name, room: x.room, guard, type: "", ...more }; of.set(r, x); return r; };
    if (since >= 0) {
      const gone = (h.states[x.entity] || {}).gone, b = kind(x), flat = x.powered || !!b.type;
      out[longGone(h, x, since, now, heard) ? "long" : "silent"].push(row(x.id, { type: b.type, since, ask: !gone && since <= x.of.start && !heardAt(h, x.id), what: t(h, gone ? "Not in Home Assistant" : !flat ? "Check that it has power" : b.charge ? "Charge the battery" : guard && x.guards.some((e) => isAlarm(h, e)) ? "Try a new battery, then test it" : "Try a new battery"), when: gone ? "" : told(x, since, heard) })); continue;
    }
    const said = x.batteries.map((e) => ({ e, b: batteryOf(h, e, x.of.limit) })), low = said.filter((y) => y.b && y.b.low).sort((a, b) => (a.b.left ?? 101) - (b.b.left ?? 101))[0];
    const b = low && kind(x); if (low) out.battery.push(row(x.id, { entity: low.e, type: b.type, left: low.b.left ?? 0, what: t(h, b.charge ? "Charge the battery" : guard && x.guards.some((e) => isAlarm(h, e)) ? "Replace the battery, then test it" : "Replace the battery"), facts: low.b.left === null ? "" : t(h, "{n} % left", { n: low.b.left }), when: told(x, -1) }));
    else if (said.length && said.every((y) => !y.b)) out.unknown.push(row(x.id, { entity: said[0].e }));   // no figure is not a good figure
    for (const p of x.parts) { const n = partNow(h, p); if (n) out.parts.push(row(p.entity, { entity: p.entity, part: p.what, left: n.left, what: t(h, p.what), facts: n.text, when: told(x, -1) })); }
  }
  const rooms = new Map(); for (const x of things) { const k = sameName(x.name); if (!rooms.has(k)) rooms.set(k, new Set()); if (x.room) rooms.get(k).add(x.room); }
  // Which of two rows for one thing is kept: a warner that is silent, then the one that answers and wants a battery, then the silent, last what is gone for long.
  const pairs = (l) => [...l].sort((a, b) => b.guard - a.guard || !!b.type - !!a.type || !!b.room - !!a.room).map((r) => [r, of.get(r)]), told1 = (l) => l.sort((a, b) => b[0].guard - a[0].guard);
  const one = once(told1([...pairs(out.silent.filter((r) => r.guard)), ...pairs(out.battery), ...pairs(out.silent.filter((r) => !r.guard)), ...pairs(out.long)]), rooms), part = once(pairs(out.parts), rooms);
  for (const k of ["silent", "battery", "long"]) out[k] = out[k].filter((r) => one.has(r)); out.parts = out.parts.filter((r) => part.has(r));
  const first = (by) => (a, b) => b.guard - a.guard || by(a, b) || byName(a.name, b.name);
  out.silent.sort(first(() => 0)); out.long.sort(first(() => 0)); out.battery.sort(first((a, b) => a.left - b.left)); out.parts.sort(first((a, b) => a.left - b.left)); out.unknown.sort(first(() => 0));
  out.count = out.silent.length + out.battery.length + out.parts.length; out.urgent = [...out.silent, ...out.battery].some((r) => r.guard); return out;
}
// What the recorder has told, for every view on the page: the row in More and the page must not know different things.
const HEARD = new Map(), ASKED = new Set(); let answers = 0; const counted = new WeakMap();
/** careNow() with what the recorder has told, without the words. Asked for by several rows at each drawing, worked out once. */
export function careCount(h, things, now = Date.now()) {
  const old = counted.get(things); if (old && old.states === h.states && old.config === h.config && old.now === now && old.answers === answers) return old.n;
  const n = careNow(h, things, now, HEARD, false); counted.set(things, { states: h.states, config: h.config, now, answers, n }); return n;
}

/** What the recorder remembers of those whose silence is older than the last restart: when they last said something, or how long the silence is known to be. */
export async function askHeard(h, ents, now = Date.now(), span = MONTH) {
  const r = await h.callWS({ type: "history/history_during_period", start_time: new Date(now - span).toISOString(), end_time: new Date(now).toISOString(), entity_ids: ents.slice(0, ASK_MOST), minimal_response: true, no_attributes: true, significant_changes_only: false }), out = new Map();
  for (const e of ents) {
    const l = ((r && r[e]) || []).filter((s) => s && s.s !== undefined), time = (s) => (s.lu || s.lc) * 1000; if (!l.length) continue;
    let i = l.length - 1; while (i >= 0 && /^(unavailable|unknown)$/.test(l[i].s)) i--;
    const at = time(i < 0 ? l[0] : l[i + 1] || l[i]); if (Number.isFinite(at)) out.set(e, { at, least: i < 0 });
  }
  return out;
}

export const CSS = `
  .mer .all[hidden],.mer .care[hidden]{display:none}
  .mer .care .top{align-items:center;gap:4px 12px}.mer .care .top h1{flex:1;min-width:min-content}.mer .care .top p{flex:1 0 100%;margin:0 0 12px 4px}.mer .care .top p:empty{margin:0}
  .mer .care h2{display:flex;gap:8px}.mer .care section+section{margin-top:18px}
  .mer .care .r{align-items:center;padding:8px 0}.mer .care .who{flex:1 1 38%;min-width:0}.mer .care .do{flex:1 1 62%;min-width:0}.mer .care .who>*,.mer .care .do>*{display:block;overflow-wrap:break-word}
  .mer .care b{font-weight:500}.mer .care small{font-size:.9375rem;color:var(--d-dim)}.mer .care .guard>.sg-i:first-child{color:var(--d-alert)}
  .mer .care h2.fold{margin:0}.mer .care .fold button{display:flex;align-items:center;gap:8px;width:100%;min-height:48px;padding:4px;border:0;background:none;color:inherit;font:inherit;text-align:left}.mer .care .fold .sg-i{width:18px;height:18px;transition:transform .2s}.mer .care .fold [aria-expanded=true] .sg-i{transform:rotate(90deg)}@media (prefers-reduced-motion:reduce){.mer .care .fold .sg-i{transition:none}}.mer .care .fold+.note{padding:8px 4px 10px}
  .mer .care .fine{display:flex;align-items:center;gap:12px;padding:16px}.mer .care .fine>.sg-i{color:var(--d-ok)}.mer .care .fine p,.mer .care .note{margin:0}.mer .care .note{padding:10px 4px 0;font-size:.9375rem;color:var(--d-dim)}
  .narrow .mer .care .r{flex-wrap:wrap;gap:2px 12px}.narrow .mer .care .who{flex:1 1 calc(100% - 64px)}.narrow .mer .care .do{flex:1 1 100%;padding-left:34px;order:3}
`;
const PARTS_OF = [["silent", "noSignal", "Not responding"], ["battery", "battery", "Replace the battery soon"], ["parts", "robot", "Filters and brushes"]];
/** Those that were there keep their places, new ones come after them. Warners and locks stay first. */
export const keep = (rows, order) => { const i = (r) => { const n = order.indexOf(r.id); return n < 0 ? order.length : n; }; return order.length ? [...rows].sort((a, b) => b.guard - a.guard || i(a) - i(b)) : rows; };
/** unfolded: whether those gone for a long time are shown. */
export function careHtml(h, n, lost = 0, now = Date.now(), order = {}, unfolded = false) {
  const off = lost ? ' aria-disabled="true"' : "", k = clock(h, lost || now, now), dot = (l) => l.filter(Boolean).map(esc).join(" · ");
  const row = (r, ik) => `<li><button type="button" class="r${r.guard ? " guard" : ""}" data-c="${esc(r.id)}" data-e="${esc(r.entity)}"${off}>${icon(ik)}<span class="who"><b>${esc(r.name)}</b> ${r.room ? `<small>${esc(r.room)}</small>` : ""}</span> <span class="do">${r.what ? `<span>${esc(r.what)}</span> ` : ""}<small>${dot([r.facts, r.when, r.type && t(h, "Battery: {a}", { a: r.type }).replace(/ /g, "\u00a0")])}</small></span>${icon("pil-h", { cls: "go" })}</button></li>`;
  const told = lost ? t(h, "No connection. Last known {k}", { k }) : n.wait ? t(h, "Home Assistant is starting") : n.count ? `${t(h, "{n} to do", { n: n.count })} · ${t(h, "Checked {k}", { k })}` : "";
  const long = n.wait || !n.long.length ? "" : `<section><h2 class="fold"><button type="button" data-long aria-expanded="${unfolded}">${icon("pil-h")}${esc(t(h, "Gone for a long time"))} <span>${n.long.length}</span></button></h2>${unfolded ? `<p class="note">${esc(t(h, "Silent for more than two weeks, or nobody knows since when. What you no longer have can be removed in Home Assistant."))}</p><ul class="card">${keep(n.long, order.long || []).map((r) => row({ ...r, what: "" }, "noSignal")).join("")}</ul>` : ""}</section>`;
  const names = n.unknown.slice(0, 3).map((r) => r.name).join(", ") + (n.unknown.length > 3 ? " …" : "");
  return `<div class="top"><button type="button" class="round fill" data-back aria-label="${esc(t(h, "Back"))}">${icon("returnTo")}</button><h1 id="mer-care">${esc(t(h, "Care"))}</h1><p role="status">${esc(told)}</p></div>${PARTS_OF.filter(([id]) => n[id].length).map(([id, ik, title]) => `<section><h2>${esc(t(h, title))} <span>${n[id].length}</span></h2><ul class="card">${keep(n[id], order[id] || []).map((r) => row(r, ik)).join("")}</ul></section>`).join("")}${n.count || n.wait ? ""
    : `<div class="card${lost ? "" : " fine"}">${icon(lost ? "info" : "trestle")}<p><b>${esc(t(h, "Nothing needs doing"))}</b><br><small>${esc(t(h, "Everything checked {k}", { k }))}</small></p></div>`}${long}${n.unknown.length ? `<p class="note">${esc(t(h, "Has not said how much battery is left: {a}", { a: names }))}</p>` : ""}`;
}

/** The view itself, inside More. The card closes it with Back, as it closes a list. */
export class CarePage {
  constructor(card, el, done) { this.card = card; this.el = el; this.done = done; this.open = false; this.unfolded = false; }
  show() { this.open = true; this.order = {}; this.unfolded = false; if (!this.list) loadBatteries().then((l) => { this.list = l; if (this.open) this.card.redraw(); }, () => {}); }   // without the list the rows only lack the type
  close() { if (!this.open) return; this.open = false; this.done(); }
  fold() { this.unfolded = !this.unfolded; this.card.redraw(); }
  /** The page as it is now. */
  html(h, things, lost, now) {
    const n = careNow(h, things, now, HEARD, true, this.list); for (const id of [...PARTS_OF.map((p) => p[0]), "long"]) this.order[id] = keep(n[id], this.order[id] || []).map((r) => r.id);
    return careHtml(h, n, lost, now, this.order, this.unfolded);
  }
  /** Asks the recorder since when they are silent, each of them once. The row in More needs it too: until it is known they are not counted. */
  ask(h, things, now) {
    if (typeof h.callWS !== "function" || this.asking) return; const key = (r) => r.entity + r.since, n = careCount(h, things, now), l = [...n.silent, ...n.long].filter((r) => r.ask && !ASKED.has(key(r))).slice(0, ASK_MOST); if (!l.length) return;
    for (const r of l) ASKED.add(key(r)); this.asking = true; const got = (m) => m.forEach((v, e) => HEARD.set(e, v)), of = (guard, span) => { const e = l.filter((r) => r.guard === guard).map((r) => r.entity); return e.length ? askHeard(h, e, now, span).then(got, () => {}) : null; };   // without the recorder the row says that it is not known
    Promise.all([of(true, MONTH), of(false, LONG + DAY)]).then(() => { this.asking = false; answers++; this.card.redraw(); });
  }
}
