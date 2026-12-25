// A bath that gets colder although it is on: a hot tub, a wood-fired tub or a pool with a thermostat. A broken heater is found before the water is cold.
// Pure except for coolingNow, which asks Home Assistant for the history: at most once in a quarter of an hour for each bath, and only when the water is already 3 °C below what it is set to.
// Fetched by all-ok.js the first time that a home has a thermostat or a water heater. No texts here, and no drawing. Described in projekt/KONTO2-HANDELSER.md.
import { workOf } from "./item-state.js";
import { named, plainName, thingIn } from "./name-words.js";
import { tempC } from "./home-units.js";

const MIN = 6e4, HOUR = 60 * MIN;
export const HOLD = 2 * HOUR, ASK_AGAIN = 15 * MIN, WINDOW = 12 * HOUR;   // WINDOW: how far back is read, to say for how long
const BRIDGE = 15 * MIN;        // a shorter silence, pause or look under the lid does not start the two hours again
const STEP = 0.3, SLOW = 6 * HOUR;   // °C: less is noise. SLOW: the longest wait for the next step of something large that has shown that it climbs slowly
const DEAD = new Set(["unavailable", "unknown", ""]), WARMS = /^(climate|water_heater)\./;

// ---------- which baths ----------
const BATH = named("spa(?! ?(?:room|house|hall|area|rum|raum|hus|haus|huis|ruimte|rom|huone))|(?:swim|ute|outdoor) ?spa|spabad*|spa ?pool*|badtunn*|hot ?tubs?|jacuzzi*|(?:swimming ?|bubbel|ute|inne)?pool(?! ?(?:room|house|hall|area|bar|table|rum|hus))*"
  + "|schwimmb*|badetonne*|badefass*|badezuber*|zwembad*|bubbelbad*|boble ?bad*|vildmarksbad*|svømmeba*|badestamp*|basseng*|palju|paljun|poreal*|uima ?al*|kylpytynnyri*|piscin(?:a|e)*|bain (?:à remous|nordique)|bañera de hidromasaje|vasca idromassaggio|idromassaggio*|basen|basenu|basenie|balia|balii|hydromasaż*", 1);
const BRAND = named("whirlpool*", 1);          // a hot tub in German, and a maker of water heaters
const NOT_WATER = named("sauna*|bastu*|badstu*|kiuas*|aquari*|akvari*|acquari*|terrari*|golvvärm*|(?:under)?floor*|fussboden*|vloer*|gulvvarm*|lattia*|plancher|suelo|pavimento|podłog*|air ?con*|ac|klimaanlage*");   // the air or the floor beside the pool, and what else is kept warm
const MADE_FOR = /^(balboa|gecko|smarttub|bestway|layzspa|mspa|intex_spa|iaqualink)$/;   // integrations that only know baths
const AIR = (a) => a.current_humidity != null || (a.hvac_modes || []).some((m) => m === "dry" || m === "fan_only");
const HEATER = /\s+(thermostat|termostat|termostaatti|thermostaat|water heater|heater|värmare|heizung)$/i;
const BUBBLES = named("bubbl*|bubbel*|boble*|sprudel*|bulles|burbuja*|bolle|porea*|kupl*|babelk*|air ?jets?|jets?|massage*|hieron*|masaje*|massaggio|masaz*");
const OPENS = /^(door|opening|window|garage_door)$/, OPEN = /^(on|open|opening|unlocked|unlocking)$/;

const entOf = (f) => ("entity" in f ? f.entity : f.ent) || "";
/** Is it a bath, from its name? Never the water heater, the heat pump or the thermostat of a room in the house. */
export function namedBath(h, id) {
  const s = h.states[id], reg = h.entities?.[id] || {}, dev = h.devices?.[reg.device_id] || {}, a = s?.attributes || {}; if (!s || !WARMS.test(id) || AIR(a)) return false;
  const words = [a.friendly_name, id.split(".")[1], dev.name_by_user || dev.name].filter(Boolean); if (words.some(NOT_WATER)) return false;
  if (MADE_FOR.test(reg.platform || "") || words.some(BATH)) return true;
  return words.some((w) => BRAND(w) && !thingIn(w, "water")) && !/whirlpool/i.test(`${reg.platform || ""} ${dev.manufacturer || ""}`);
}
/** The switches and sensors of the same device that say that the lid is off or that somebody bathes. The name of the device is taken away first: "AirJet" in it says nothing. (bubblesOf in item-state.js reads it.) */
function beside(h, id) {
  const reg = h.entities || {}, device = reg[id]?.device_id, dev = h.devices?.[device] || {}; if (!device) return [];
  const own = [dev.name_by_user, dev.name].filter(Boolean).map(plainName);
  return Object.keys(reg).filter((e) => {
    if (reg[e].device_id !== device || !h.states[e]) return false;
    const [dom, name] = e.split("."), a = h.states[e].attributes || {}, dc = a.device_class || "";
    if (dom === "cover") return true;
    if (dom === "binary_sensor" && (OPENS.test(dc) || dc === "occupancy")) return true;
    return /^(switch|fan|binary_sensor)$/.test(dom) && (BUBBLES(reg[e].translation_key) || BUBBLES(own.reduce((n, d) => n.replace(d, " "), plainName(a.friendly_name || name))));
  });
}
/** The baths of the home: [{ id, name, beside }]. things: what is drawn ({ type, ent, nameLabel }). visible(id): false for what is hidden in Home Assistant. */
export function bathsOf(h, things = [], visible = () => true) {
  const out = new Map(), drawn = things.filter((f) => f && f.type && workOf(f.type) === "bath");
  for (const f of drawn) { const id = entOf(f); if (WARMS.test(id) && h.states[id] && !out.has(id)) out.set(id, { id, name: f.nameLabel || "" }); }
  for (const id of Object.keys(h.states)) if (WARMS.test(id) && !out.has(id) && visible(id) && namedBath(h, id)) out.set(id, { id, name: "" });
  const l = [...out.values()], device = (b) => h.entities?.[b.id]?.device_id, water = (b) => h.states[b.id].attributes?.current_temperature;
  // one bath that is told both as a thermostat and as a water heater
  const baths = l.filter((b) => !(b.id.startsWith("water_heater.") && l.some((c) => c.id.startsWith("climate.") && device(b) && device(c) === device(b) && water(c) === water(b))));
  const lids = drawn.map(entOf).filter((e) => /^(lock|binary_sensor)\./.test(e) && h.states[e]);
  return baths.map((b) => {
    const s = h.states[b.id], dev = h.devices?.[device(b)] || {}, full = String(dev.name_by_user || s.attributes?.friendly_name || b.id.split(".")[1].replace(/_/g, " ")).trim();
    return { id: b.id, name: b.name || full.replace(HEATER, "") || full, beside: [...new Set([...beside(h, b.id), ...(baths.length === 1 && lids.length === 1 ? lids : [])])] };
  });
}

// ---------- the rule ----------
const UNDER = 3 - 1e-6;         // °C, whatever the home measures in
/** How far the water is below what it is set to, in °C, or null when the thermostat does not say both. */
function offGoal(h, a) { const d = tempC(h, null, a?.temperature) - tempC(h, null, a?.current_temperature); return Number.isFinite(d) ? d : null; }
const SAVES = /eco|energy|saving|away|rest\b|rest_|_rest|sleep|vacation|holiday|standby|weekender/i, WORKS = /^(heating|preheating|defrosting)$/;
/** What one state says: "off", "silent" (no answer, no goal or no water), "rest" (saves energy, or the bath itself says that it does not heat now), "near" or "under" (3 °C or more below). */
export function modeOf(h, state, a = {}) {
  const s = String(state ?? "").toLowerCase(); if (DEAD.has(s)) return "silent";
  if (/^(off|cool|dry|fan_only)$/.test(s)) return "off";
  const d = offGoal(h, a); if (d === null) return "silent";
  if (d < UNDER) return "near";
  return s === "eco" || a.away_mode === "on" || SAVES.test(a.preset_mode || "") || (a.hvac_action && !WORKS.test(String(a.hvac_action).toLowerCase())) ? "rest" : "under";
}
/** Has the bath been 3 °C or more below its goal for two hours in a row, on and without getting warmer? { since, more } or null. more: it was already so when the rows begin.
 *  rows: { entity: [{ t, s, a, fresh }] } with t in ms, the oldest first. fresh: the state was set anew, as after a restart of Home Assistant. from: where the rows begin. */
export function cooling(h, id, rows, now, from = 0) {
  if (!rows?.[id]?.length) return null;
  const all = Object.entries(rows).flatMap(([e, l]) => l.filter((r) => r.t <= now).map((r) => ({ ...r, e, t: Math.max(r.t, from) }))).sort((x, y) => x.t - y.t || (x.e === id) - (y.e === id));
  const open = new Set(); let since = null, pause = null, goal = null, last = null, mode = "silent", low, high, ups = [];
  const again = (t) => { since = t; ups = []; low = high = undefined; };
  for (const r of all) {
    if (r.e !== id) { if (OPEN.test(r.s)) open.add(r.e); else open.delete(r.e); } else {
      mode = modeOf(h, r.s, r.a);
      // Nobody knows for how long Home Assistant was away, only when the bath was heard before that.
      if (last && since !== null && ((r.fresh && r.s === last.s) || r.a?.restored) && r.t - last.t > BRIDGE) again(null);
      if (mode === "off" || mode === "near") { again(null); pause = null; }
      if (mode !== "silent" && mode !== "off") { const to = tempC(h, null, r.a.temperature); if (goal !== null && to > goal + 0.05 && since !== null) again(null); goal = to; }   // set higher just now
      last = r;
    }
    if (mode === "off" || mode === "near") continue;
    if (mode !== "under" || open.size) { pause ??= r.t; continue; }
    if (pause !== null && r.t - pause > BRIDGE) again(null);
    pause = null; if (since === null) again(r.t);
    const v = tempC(h, null, last.a.current_temperature);
    if (low === undefined) low = v;
    else if (v >= low + STEP - 1e-6) { ups.push(r.t); low = high = v; } else { low = Math.min(low, v); if (v <= high - STEP + 1e-6) ups = []; }   // warmer, or colder again after that
  }
  if (since === null || pause !== null || now - since < HOLD) return null;
  // A pool can need three hours for a degree: it gets the time that it has shown that it needs.
  const [a, b] = ups.slice(-2), wait = b ? Math.min(SLOW, Math.max(HOLD, 1.5 * (b - a))) : HOLD;
  return ups.length && now - ups.at(-1) < wait ? null : { since, more: since <= from + 1000 };
}
/** A bath that is off and close to freezing: water below 5 °C, and below 0 °C outside. */
export function freezes(h, id, outC) {
  const s = h.states[id], v = s?.state === "off" ? tempC(h, null, s.attributes?.current_temperature) : NaN; return v < 5 && Number.isFinite(outC) && outC < 0;
}

// ---------- the history ----------
const homes = new WeakMap();   // one memory per connection: two homes can have the same entity id
const time = (v, or) => { const x = Date.parse(v || ""); return Number.isFinite(x) ? x : or; };
const rowOf = (r) => ({ t: r.lu * 1000, s: r.s, a: r.a || {}, fresh: r.lc == null || r.lc === r.lu });
/** { since, more } when the bath cools although it is on, or null: it does not, or nobody knows. again() is called when the history has come. */
export function coolingNow(h, bath, again, now = Date.now()) {
  const { id } = bath, s = h.states[id], key = h.connection || h.callWS; if (!s || typeof h.callWS !== "function" || h.timeTravel != null) return null;
  if (modeOf(h, s.state, s.attributes) !== "under" || bath.beside.some((e) => OPEN.test(h.states[e]?.state))) return null;
  let home = homes.get(key); if (!home) homes.set(key, (home = new Map()));
  let m = home.get(id); if (!m) home.set(id, (m = { asked: -Infinity, at: -Infinity, rows: null, told: new Set() }));
  if (again) m.told.add(again);
  if (now - m.asked >= ASK_AGAIN || now < m.asked) { m.asked = now; ask(h, bath, m, now); }
  if (!m.rows || now - m.at > ASK_AGAIN + 2 * MIN) return null;   // a screen that has slept knows nothing about the time in between
  for (const e of [id, ...bath.beside]) {   // what has happened after the answer
    const x = h.states[e], l = (m.rows[e] ||= []), before = l.at(-1), t = x && Math.min(now, time(x.last_updated || x.last_changed, now)); if (!x || (before && t <= before.t)) continue;
    l.push({ t, s: x.state, a: x.attributes || {}, fresh: x.last_updated === x.last_changed });
  }
  return cooling(h, id, m.rows, now, m.at - WINDOW);
}
async function ask(h, bath, m, now) {
  let r = null;
  try { r = await h.callWS({ type: "history/history_during_period", start_time: new Date(now - WINDOW).toISOString(), end_time: new Date(now).toISOString(), entity_ids: [bath.id, ...bath.beside], minimal_response: false, no_attributes: false, significant_changes_only: false }); }
  catch (e) { /* asked again in a quarter of an hour; until then nothing is claimed */ }
  m.rows = r?.[bath.id]?.length ? Object.fromEntries(Object.entries(r).map(([e, l]) => [e, l.map(rowOf)])) : null; m.at = now;
  const told = [...m.told]; m.told.clear(); for (const f of told) f();
}
