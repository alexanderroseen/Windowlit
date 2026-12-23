// The contract every system in the home follows (energy, heating, later water and vehicles):
//   propose  – look in Home Assistant and suggest. A suggestion is never shown as a fact.
//   confirm  – an administrator says what is right. That answer is the truth and is saved in sg_system.
//   view     – read the confirmed sensors and say what they show, or in plain words what is missing.
// This file is loaded with the card and stays small; the searching and the reading are fetched when they are needed.
// Described in projekt/KONTO2-SYSTEM.md.
import { t } from "../lang.js";
import { HEAT_SOURCES } from "./heat-sources.js";

export const KEY = "sg_system";
const ID_RE = /^[a-z_]+\.[a-z0-9_]+$/, STAT_RE = /^[a-z0-9_]+:[a-z0-9_]+$/, ROLE_RE = /^[a-z][a-z_]{0,29}$/i;
const MAX_LIST = 60, MAX_ROLES = 30;
// The names the first version saved. A saved answer keeps working whichever name it has.
const RENAMED = { termometrar: "thermometers", styrning: "thermostats", varmvatten: "hotWater", apparater: "appliances" };

export const isEntity = (id) => typeof id === "string" && ID_RE.test(id);
/** Statistics that are not an entity, for example the ones an electricity supplier adds ("supplier:home_energy"). */
export const isStat = (id) => typeof id === "string" && STAT_RE.test(id);
export const okS = (s) => !!s && s.state !== "unavailable" && s.state !== "unknown" && s.state !== "";
export const classOf = (h, e) => { const s = h.states[e]; return (s && s.attributes && s.attributes.device_class) || null; };
export const visible = (r) => !(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category));
export const deviceOf = (h, e) => { const r = h.entities && h.entities[e]; return (r && r.device_id) || null; };
const textIn = (v, n) => (typeof v === "string" && v ? v.slice(0, n) : null);

/** What is saved for one sensor: the id, and the device, class and key that find it again after a new name.
 *  more: inv (counts with the opposite sign), n (its own name), s (its energy statistic), sub (is part of another appliance) */
export function binding(h, e, more) {
  const r = h.entities && h.entities[e], out = { e, d: deviceOf(h, e), dc: classOf(h, e) };
  if (r && r.translation_key) out.tk = r.translation_key;
  return Object.assign(out, more);
}
function normBinding(k) {
  if (!k || !(isEntity(k.e) || isStat(k.e))) return null;
  const out = { e: k.e, d: typeof k.d === "string" && k.d.length <= 64 ? k.d : null, dc: typeof k.dc === "string" && k.dc.length <= 40 ? k.dc : null };
  const tk = textIn(k.tk, 80), n = textIn(k.n, 60);
  if (tk) out.tk = tk;
  if (n) out.n = n;
  if (isEntity(k.s) || isStat(k.s)) out.s = k.s;
  if (k.inv === true) out.inv = true;
  if (k.sub === true) out.sub = true;
  return out;
}
export function normSystem(v) {
  const out = { ver: 1, modules: {} }, m = v && typeof v.modules === "object" && v.modules ? v.modules : {};
  for (const [id, x] of Object.entries(m)) {
    const M = module(id); if (!M || !x || (x.reply !== "ja" && x.reply !== "no")) continue;
    const k = {};
    for (const [old, y] of Object.entries(x.bindings || {}).slice(0, MAX_ROLES)) {
      const role = Object.hasOwn(RENAMED, old) ? RENAMED[old] : old;
      if (!ROLE_RE.test(role) || (role !== old && x.bindings[role])) continue;
      if (Array.isArray(y)) { const l = y.map(normBinding).filter(Boolean).slice(0, MAX_LIST); if (l.length) k[role] = l; }
      else { const n = normBinding(y); if (n) k[role] = n; }
    }
    out.modules[id] = { reply: x.reply, when: textIn(x.when, 30), of: textIn(x.of, 60), bindings: k };
    if (M.sources) { const s = (Array.isArray(x.sources) ? x.sources : []).filter((q, i, a) => Object.hasOwn(M.sources, q) && a.indexOf(q) === i); if (s.length) out.modules[id].sources = s; }
  }
  return out;
}

/** The entity a saved sensor is today, or null. After a new name it is found on its device; if several fit it is better to say "gone" than to show the wrong one. */
export function looseUp(h, k) {
  if (!k || !h || !h.states) return null;
  if (h.states[k.e]) return k.e;
  if (!k.d || !h.entities) return null;
  const dom = k.e.split(".")[0] + ".";
  let l = Object.values(h.entities).filter((r) => r.device_id === k.d && r.entity_id.startsWith(dom) && h.states[r.entity_id] && classOf(h, r.entity_id) === k.dc);
  if (k.tk) l = l.filter((r) => r.translation_key === k.tk);
  return l.length === 1 ? l[0].entity_id : null;
}

export const MODULES = [
  {
    id: "energy", nameLabel: "Energy", icon: "lightning", features: ["energy"], requiresHA: true,
    desc: "What the house uses now, solar panels, home battery, gas, water, the electricity price and the appliances.",
    husfil: (d, c) => !!((d && d.surroundings && d.surroundings.energy && d.surroundings.energy.total) || (c && c.energy && c.energy.total)),
    discover: (h, card) => import("./energy-find.js").then((m) => m.findEnergy(h, card)),
    view: (h, bound, o) => import("./energy-view.js").then((m) => m.readEnergy(h, bound, o)),
  },
  {
    id: "heat", nameLabel: "Heating and climate", icon: "thermometer", features: ["climate"], requiresHA: false, sources: HEAT_SOURCES,
    desc: "What heats the home, thermostats, hot water, and temperature, humidity and carbon dioxide in the rooms.",
    husfil: (d) => !!(d && !d.drawn && (d.roomGroups || []).some((g) => g.temp)),
    discover: (h, card) => import("./heat-find.js").then((m) => m.findHeat(h, card)),
    view: (h, bound, o) => import("./heat-view.js").then((m) => m.readHeating(h, bound, o)),
  },
];
export const module = (id) => MODULES.find((m) => m.id === id) || null;

export function modeKey(card, sys, id) {
  const M = module(id); if (!M) return "fresh";
  if (M.husfil(card._data, card._config)) return "husfil";
  const h = card._hass;
  if (M.requiresHA && h && h.mqtt) return "requiresHA";
  const x = sys && sys.modules[id];
  return x ? x.reply : "fresh";
}
export const shows = (card, sys, id) => ["husfil", "ja"].includes(modeKey(card, sys, id));

// --- propose ---------------------------------------------------------------------------------------------------------
/** The suggestion of every module: { energy: { parts, sources, empty, … }, heat: … }. One module that fails does not stop the others. */
export async function propose(h, card) {
  const out = {};
  await Promise.all(MODULES.map(async (M) => {
    try { out[M.id] = h ? await M.discover(h, card || {}) : { parts: [], sources: [] }; }
    catch (e) { console.warn(`sg-hus-3d: the detection ${M.id}`, e); out[M.id] = { parts: [], sources: [], error: true }; }
  }));
  return out;
}
/** The suggestion and the saved answer as one list to tick. What was found new since the answer is there, but not ticked. */
export function choices(h, M, finding, saved) {
  const was = !!(saved && saved.reply === "ja"), have = (was && saved.bindings) || {}, f = finding || {};
  const parts = (f.parts || []).map((p) => {
    const more = p.more || {}, ids = p.itemList || [p.e];
    return { role: p.role, nameLabel: p.nameLabel, why: p.why, many: !!p.itemList, isShown: p.isShown !== false,
      items: ids.map((e) => ({ e, on: !was && !(p.unsure || []).includes(e), more: more[e] || null, there: !!h.states[e] || isStat(e) })) };
  });
  for (const [role, k] of Object.entries(have)) {
    let p = parts.find((y) => y.role === role);
    if (!p) parts.push((p = { role, nameLabel: roleName(h, role), why: t(h, "saved earlier"), many: Array.isArray(k), isShown: true, items: [] }));
    for (const y of [].concat(k)) {
      const e = looseUp(h, y) || y.e; let i = p.items.find((q) => q.e === e);
      if (!i) p.items.push((i = { e, more: keep(y), there: !!h.states[e] || isStat(e) }));
      i.on = true;
    }
  }
  const mine = (was && saved.sources) || [], hits = f.sources || [];
  const sources = Object.keys(M.sources || {}).map((id) => { const s = hits.find((x) => x.id === id); return { id, nameLabel: t(h, M.sources[id].nameLabel), why: s ? s.why : null, on: was ? mine.includes(id) : !!(s && s.sure) }; });
  return { parts, sources };
}
const keep = (y) => { const m = {}; for (const f of ["inv", "n", "s", "sub"]) if (y[f]) m[f] = y[f]; return Object.keys(m).length ? m : null; };
const ROLE_NAME = {
  total: "Power from the grid", house: "The whole house", price: "Electricity price", sun: "Solar panels", battery: "Home battery, charge", batteryPower: "Home battery, power", gas: "Gas", water: "Water", appliances: "Appliances",
  gridIn: "Bought electricity", gridOut: "Sold electricity", sunEnergy: "Solar panels, energy", batteryOut: "Out of the home battery", batteryIn: "Into the home battery", houseEnergy: "The whole house, energy",
  thermometers: "Room thermometers", thermostats: "Thermostats and heat pumps", hotWater: "Hot water", hotWaterTemp: "Hot water, temperature", supply: "Heating water, supply", returnTemp: "Heating water, return", power: "Electricity to the heating", heatPower: "Heat right now", heatEnergy: "Heat, energy", cop: "Efficiency (COP)",
};
export const roleName = (h, role) => (Object.hasOwn(ROLE_NAME, role) ? t(h, ROLE_NAME[role]) : role);

// --- confirm and save ------------------------------------------------------------------------------------------------
export async function load(card) {
  try { return normSystem(await card._readOut(KEY)); } catch (e) { console.warn("sg-hus-3d: sg_system could not be read", e); return normSystem(null); }
}
/** Reads, changes and writes, so that two screens do not write over each other. */
export async function save(card, others) {
  return normSystem(await card._others(KEY, (v) => { const n = normSystem(v); others(n); return { write: normSystem(n) }; }, normSystem));
}
/** What was ticked in the list from choices(): { bindings, sources }. Nothing ticked gives empty ones: then there is nothing to confirm. */
export function answer(h, list) {
  const bindings = {};
  for (const p of list.parts) {
    const l = p.items.filter((i) => i.on).map((i) => binding(h, i.e, i.more));
    if (l.length) bindings[p.role] = p.many || l.length > 1 ? l : l[0];
  }
  return { bindings, sources: list.sources.filter((s) => s.on).map((s) => s.id) };
}
export const isBlank = (a) => !Object.keys(a.bindings).length && !a.sources.length;
const put = (card, id, x) => save(card, (v) => { v.modules[id] = { when: new Date().toISOString(), of: card.displayName ? card.displayName() : null, bindings: {}, ...x }; });
export async function confirm(card, id, a) {
  if (!module(id) || isBlank(a)) throw new Error("Nothing to confirm");
  return put(card, id, { reply: "ja", ...a });
}
export const decline = (card, id) => put(card, id, { reply: "no" });

// --- the confirmed sensors -------------------------------------------------------------------------------------------
/** { role: entity id or [entity ids] } for what is confirmed and there right now. null = not confirmed. */
export function bindings(card, id) {
  const F = card._fn, sys = F && F.sys, x = sys && sys.modules[id], h = card._hass;
  if (!x || x.reply !== "ja" || !h) return null;
  const out = {};
  for (const [role, k] of Object.entries(x.bindings)) out[role] = Array.isArray(k) ? k.map((y) => looseUp(h, y)).filter(Boolean) : looseUp(h, k);
  return out;
}
/** The same with everything the views need: { parts: { role: [{ e, id, inv, n, s, sub }] }, sources }. id is null for a sensor that is gone. */
export function boundParts(h, x) {
  if (!x || x.reply !== "ja" || !h) return null;
  const parts = {};
  for (const [role, k] of Object.entries(x.bindings || {})) parts[role] = [].concat(k).map((y) => ({ ...y, id: isStat(y.e) ? y.e : looseUp(h, y) }));
  return { parts, sources: x.sources || [] };
}
export const bound = (card, id) => { const sys = card._fn && card._fn.sys; return boundParts(card._hass, sys && sys.modules[id]); };
