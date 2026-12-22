

export const KEY = "sg_system";
const ID_RE = /^[a-z_]+\.[a-z0-9_]+$/;
const ROLL_RE = /^[a-z_]{1,30}$/;
const MAX_LIST = 60;

const okS = (s) => s && s.state !== "unavailable" && s.state !== "unknown";
const dc = (h, e) => { const s = h.states[e]; return (s && s.attributes.device_class) || null; };
const visible = (r) => !(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category));
const deviceOf = (h, e) => { const r = h.entities && h.entities[e]; return (r && r.device_id) || null; };
export const binding = (h, e) => ({ e, d: deviceOf(h, e), dc: dc(h, e) });

function normBinding(k) {
  if (!k || typeof k.e !== "string" || !ID_RE.test(k.e)) return null;
  return { e: k.e, d: typeof k.d === "string" && k.d.length <= 64 ? k.d : null, dc: typeof k.dc === "string" && k.dc.length <= 40 ? k.dc : null };
}
export function normSystem(v) {
  const out = { ver: 1, modules: {} }, m = v && typeof v.modules === "object" && v.modules ? v.modules : {};
  for (const [id, x] of Object.entries(m)) {
    if (!MODULES.some((M) => M.id === id) || !x || (x.reply !== "ja" && x.reply !== "no")) continue;
    const k = {};
    for (const [roll, y] of Object.entries(x.bindings || {})) {
      if (!ROLL_RE.test(roll)) continue;
      if (Array.isArray(y)) { const l = y.map(normBinding).filter(Boolean).slice(0, MAX_LIST); if (l.length) k[roll] = l; }
      else { const n = normBinding(y); if (n) k[roll] = n; }
    }
    out.modules[id] = { reply: x.reply, when: typeof x.when === "string" ? x.when.slice(0, 30) : null, of: typeof x.of === "string" ? x.of.slice(0, 60) : null, bindings: k };
  }
  return out;
}

export function looseUp(h, k) {
  if (!k || !h || !h.states) return null;
  if (h.states[k.e]) return k.e;
  if (!k.d || !h.entities) return null;
  const dom = k.e.split(".")[0] + ".";
  const x = Object.values(h.entities).find((r) => r.device_id === k.d && r.entity_id.startsWith(dom) && h.states[r.entity_id] && dc(h, r.entity_id) === k.dc);
  return x ? x.entity_id : null;
}

function neighbour(h, e, cls) {
  const d = deviceOf(h, e); if (!d || !h.entities) return null;
  const l = Object.values(h.entities).filter((r) => r.device_id === d && r.entity_id.startsWith("sensor.") && visible(r) && okS(h.states[r.entity_id]) && dc(h, r.entity_id) === cls);
  return (l.find((r) => h.states[r.entity_id].attributes.state_class === "measurement") || l[0] || {}).entity_id || null;
}
const entity = (h, id) => (typeof id === "string" && ID_RE.test(id) && h.states[id] ? id : null);
const METER = /(^|_)(ams|han|elmatare|elmätare|power_meter|energy_meter|import|total_power|huset)(_|$)/i;

async function energyPrefs(h) {
  if (!h.callWS || h.mqtt) return null;
  try { return await h.callWS({ type: "energy/get_prefs" }); } catch (e) { return null; }
}

const ENERGY = {
  id: "energy", nameLabel: "Energy", icon: "lightning", features: ["energy"], requiresHA: true,
  desc: "What the house uses now, the electricity price and the appliances. Solar panels, home battery, gas and water are saved and shown when the energy panel is extended.",
  husfil: (d, c) => !!((d && d.surroundings && d.surroundings.energy && d.surroundings.energy.total) || (c && c.energy && c.energy.total)),
  async discover(h) {
    const p = await energyPrefs(h), parts = [], S = h.states;
    const add = (roll, nameLabel, e, isShown, why) => { if (e && !parts.some((x) => x.roll === roll)) parts.push({ roll, nameLabel, e, isShown, why }); };
    if (p && Array.isArray(p.energy_sources)) {
      for (const k of p.energy_sources) {
        const from = entity(h, k.stat_energy_from || (k.flow_from && k.flow_from[0] && k.flow_from[0].stat_energy_from));
        const pace = entity(h, k.stat_rate || (k.power && k.power[0] && k.power[0].stat_rate));
        if (k.type === "grid") {
          add("total", "The house is using now", pace || (from && neighbour(h, from, "power")), true, "the power grid in the energy panel");
          add("price", "Electricity price", entity(h, k.entity_energy_price || (k.flow_from && k.flow_from[0] && k.flow_from[0].entity_energy_price)), true, "the power grid in the energy panel");
        } else if (k.type === "solar") {
          add("sun", "Solar panels", pace || (from && neighbour(h, from, "power")) || from, false, "solar panels in the energy panel");
        } else if (k.type === "battery") {
          add("battery", "Home battery", (from && neighbour(h, from, "battery")) || pace || from, false, "home battery in the energy panel");
        } else if (k.type === "gas") add("gas", "Gas", from, false, "gas in the energy panel");
        else if (k.type === "water") add("water", "Water", from, false, "water in the energy panel");
      }
      const app = (p.device_consumption || []).map((x) => entity(h, x.stat_rate) || (entity(h, x.stat_consumption) && neighbour(h, x.stat_consumption, "power")) || entity(h, x.stat_consumption)).filter(Boolean);
      if (app.length) parts.push({ roll: "apparater", nameLabel: "Appliances", itemList: app.slice(0, MAX_LIST), isShown: true, why: "individual appliances in the energy panel" });
    }
    const source = parts.length ? "energipanelen" : "search";

    if (!parts.some((x) => x.roll === "total")) {
      const R = h.entities || {};
      const k = Object.keys(S).filter((id) => id.startsWith("sensor.") && dc(h, id) === "power" && S[id].attributes.state_class === "measurement" && METER.test(id.slice(7)) && visible(R[id]) && okS(S[id]))
        .sort((a, b) => parseFloat(S[b].state) - parseFloat(S[a].state))[0];
      add("total", "The house is using now", k, true, "sensor named like an electricity meter – check");
    }
    if (!parts.some((x) => x.roll === "price")) add("price", "Electricity price", Object.keys(S).find((id) => id.startsWith("sensor.") && S[id].attributes.current_price != null), true, "sensor with electricity price");
    return { source, energyPanel: !!p, parts };
  },
};

const HEAT = {
  id: "heat", nameLabel: "Heating and climate", icon: "thermometer", features: ["climate"], requiresHA: false,
  desc: "Temperature, humidity and carbon dioxide in the rooms. Thermostats and hot water are saved and shown when the heating panel is extended.",
  husfil: (d) => !!(d && !d.drawn && (d.roomGroups || []).some((g) => g.temp)),
  async discover(h, card) {
    const S = h.states, R = h.entities || {}, parts = [], d = card._data || {};

    const term = (d.roomGroups || []).filter((g) => g.temp && S[g.temp]).map((g) => ({ g: g.id, e: g.temp }));
    if (term.length) parts.push({ roll: "termometrar", nameLabel: "Room thermometers", itemList: term.map((x) => x.e), room: term.map((x) => x.g), isShown: true, why: "temperature sensor in the room's area" });
    const dom = (p) => Object.keys(S).filter((id) => id.startsWith(p) && visible(R[id]));
    const cl = dom("climate."), wh = dom("water_heater.");
    if (cl.length) parts.push({ roll: "styrning", nameLabel: "Thermostats and heat pumps", itemList: cl.slice(0, MAX_LIST), isShown: false, why: "climate in Home Assistant" });
    if (wh.length) parts.push({ roll: "varmvatten", nameLabel: "Hot water", itemList: wh.slice(0, MAX_LIST), isShown: false, why: "water_heater in Home Assistant" });
    return { source: "search", parts };
  },
};

export const MODULES = [ENERGY, HEAT];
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

export async function load(card) {
  try { return normSystem(await card._readOut(KEY)); } catch (e) { console.warn("sg-hus-3d: sg_system could not be read", e); return normSystem(null); }
}

export async function save(card, others) {
  return normSystem(await card._others(KEY, (v) => { const n = normSystem(v); others(n); return { write: normSystem(n) }; }, normSystem));
}

export function bindings(card, id) {
  const F = card._fn, sys = F && F.sys, x = sys && sys.modules[id], h = card._hass;
  if (!x || x.reply !== "ja" || !h) return null;
  const out = {};
  for (const [roll, k] of Object.entries(x.bindings)) out[roll] = Array.isArray(k) ? k.map((y) => looseUp(h, y)).filter(Boolean) : looseUp(h, k);
  return out;
}
