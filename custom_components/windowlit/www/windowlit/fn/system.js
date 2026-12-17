// PR-2b Systemmoduler (REGISTER SYS-1–4, ARKITEKT-SYSTEMMODULER.md): kortet i hem som inte är originalhuset.
// En modul = förmåga, inte märke (Energi, Värme …). Kontraktet:
//   upptäck (förslag ur HA:s egna begrepp, byggs om när som helst) → bekräfta (installationslistan, sparas i sg_system)
//   → visa (funktionen i fn/ laddas först när modulen är bekräftad eller husfilen redan säger hur).
// Aldrig en gissning som fakta: inget visas innan någon sagt "Stämmer" i listan (fn/systemlista.js).
// sg_system = { ver: 1, moduler: { <id>: { svar: "ja"|"nej", nar, av, kopplingar: { <roll>: koppling | [koppling] } } } }
// koppling = { e: entity_id, d: enhets-id, dc: device_class }. Byter entiteten namn hittas den igen på enhet + klass (SYS-2:
// HA:s visningsregister saknar unikt id, så enhets-id:t är det som håller).
// Krav: modulerna som kräver Home Assistant säger det i MQTT-läget i stället för att visa tomt (SYS-4).

export const KEY = "sg_system";
const ID_RE = /^[a-z_]+\.[a-z0-9_]+$/;
const ROLL_RE = /^[a-z_]{1,30}$/;
const MAX_LIST = 60;

const okS = (s) => s && s.state !== "unavailable" && s.state !== "unknown";
const dc = (h, e) => { const s = h.states[e]; return (s && s.attributes.device_class) || null; };
const visible = (r) => !(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category));
const deviceOf = (h, e) => { const r = h.entities && h.entities[e]; return (r && r.device_id) || null; };
export const binding = (h, e) => ({ e, d: deviceOf(h, e), dc: dc(h, e) });

// ---------- lagring ----------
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

// entiteten just nu: samma id om den finns, annars samma enhet + domän + klass (namnbyte)
export function looseUp(h, k) {
  if (!k || !h || !h.states) return null;
  if (h.states[k.e]) return k.e;
  if (!k.d || !h.entities) return null;
  const dom = k.e.split(".")[0] + ".";
  const x = Object.values(h.entities).find((r) => r.device_id === k.d && r.entity_id.startsWith(dom) && h.states[r.entity_id] && dc(h, r.entity_id) === k.dc);
  return x ? x.entity_id : null;
}

// ---------- modulerna ----------
// Varje modul: id, namn, ikon, funktioner (id i funktioner.js som visar den), kraverHA,
//   husfil(d, config) → true om hus.json/kortets YAML redan säger hur (originalhuset: överstyrning, SYS-3),
//   upptack(h, kort) → Promise<{ kalla, delar: [{ roll, namn, e | lista, visas, varfor }] }>
// visas = det kortet visar redan i dag; annars sparas kopplingen och visas när den panelen byggs (PR-3–PR-8).

// enheten bredvid: samma HA-enhet, given klass, mäts löpande (t.ex. effekten bredvid elmätarens kWh)
function neighbour(h, e, cls) {
  const d = deviceOf(h, e); if (!d || !h.entities) return null;
  const l = Object.values(h.entities).filter((r) => r.device_id === d && r.entity_id.startsWith("sensor.") && visible(r) && okS(h.states[r.entity_id]) && dc(h, r.entity_id) === cls);
  return (l.find((r) => h.states[r.entity_id].attributes.state_class === "measurement") || l[0] || {}).entity_id || null;
}
const entity = (h, id) => (typeof id === "string" && ID_RE.test(id) && h.states[id] ? id : null);   // statistik-id:n med ":" är inte entiteter
const METER = /(^|_)(ams|han|elmatare|elmätare|power_meter|energy_meter|import|total_power|huset)(_|$)/i;

async function energyPrefs(h) {
  if (!h.callWS || h.mqtt) return null;
  try { return await h.callWS({ type: "energy/get_prefs" }); } catch (e) { return null; }   // SYS-6: ej provat med vanligt konto – faller tillbaka på sökning
}

const ENERGY = {
  id: "energy", nameLabel: "Energi", icon: "lightning", features: ["energy"], requiresHA: true,
  desc: "Vad huset drar nu, elpriset och apparaterna. Solceller, hembatteri, gas och vatten sparas och visas när energipanelen byggs ut.",
  husfil: (d, c) => !!((d && d.surroundings && d.surroundings.energy && d.surroundings.energy.total) || (c && c.energy && c.energy.total)),
  async discover(h) {
    const p = await energyPrefs(h), parts = [], S = h.states;
    const add = (roll, nameLabel, e, isShown, why) => { if (e && !parts.some((x) => x.roll === roll)) parts.push({ roll, nameLabel, e, isShown, why }); };
    if (p && Array.isArray(p.energy_sources)) {
      for (const k of p.energy_sources) {
        const from = entity(h, k.stat_energy_from || (k.flow_from && k.flow_from[0] && k.flow_from[0].stat_energy_from));   // ny och gammal form
        const pace = entity(h, k.stat_rate || (k.power && k.power[0] && k.power[0].stat_rate));
        if (k.type === "grid") {
          add("total", "Huset drar nu", pace || (from && neighbour(h, from, "power")), true, "elnätet i energipanelen");
          add("price", "Elpris", entity(h, k.entity_energy_price || (k.flow_from && k.flow_from[0] && k.flow_from[0].entity_energy_price)), true, "elnätet i energipanelen");
        } else if (k.type === "solar") {
          add("sun", "Solceller", pace || (from && neighbour(h, from, "power")) || from, false, "solceller i energipanelen");
        } else if (k.type === "battery") {
          add("battery", "Hembatteri", (from && neighbour(h, from, "battery")) || pace || from, false, "hembatteri i energipanelen");
        } else if (k.type === "gas") add("gas", "Gas", from, false, "gas i energipanelen");
        else if (k.type === "water") add("water", "Vatten", from, false, "vatten i energipanelen");
      }
      const app = (p.device_consumption || []).map((x) => entity(h, x.stat_rate) || (entity(h, x.stat_consumption) && neighbour(h, x.stat_consumption, "power")) || entity(h, x.stat_consumption)).filter(Boolean);
      if (app.length) parts.push({ roll: "apparater", nameLabel: "Apparater", itemList: app.slice(0, MAX_LIST), isShown: true, why: "enskilda apparater i energipanelen" });
    }
    const source = parts.length ? "energipanelen" : "sökning";
    // energipanelen saknas eller är tom: största effektsensorn med mätarnamn (samma regel som fn/energi.js gissade förut)
    if (!parts.some((x) => x.roll === "total")) {
      const R = h.entities || {};
      const k = Object.keys(S).filter((id) => id.startsWith("sensor.") && dc(h, id) === "power" && S[id].attributes.state_class === "measurement" && METER.test(id.slice(7)) && visible(R[id]) && okS(S[id]))
        .sort((a, b) => parseFloat(S[b].state) - parseFloat(S[a].state))[0];
      add("total", "Huset drar nu", k, true, "sensor som heter som en elmätare – kontrollera");
    }
    if (!parts.some((x) => x.roll === "price")) add("price", "Elpris", Object.keys(S).find((id) => id.startsWith("sensor.") && S[id].attributes.current_price != null), true, "sensor med elpris");
    return { source, energyPanel: !!p, parts };
  },
};

const HEAT = {
  id: "heat", nameLabel: "Värme och klimat", icon: "thermometer", features: ["climate"], requiresHA: false,
  desc: "Temperatur, fukt och koldioxid i rummen. Termostater och varmvatten sparas och visas när värmepanelen byggs ut.",
  husfil: (d) => !!(d && !d.drawn && (d.roomGroups || []).some((g) => g.temp)),   // handskriven husfil med termometrar (originalhuset)
  async discover(h, card) {
    const S = h.states, R = h.entities || {}, parts = [], d = card._data || {};
    // termometrar per rum: områdets första temperatursensor (planbygge.rumTempFranHA har redan lagt dem på rummen)
    const term = (d.roomGroups || []).filter((g) => g.temp && S[g.temp]).map((g) => ({ g: g.id, e: g.temp }));
    if (term.length) parts.push({ roll: "termometrar", nameLabel: "Termometrar i rummen", itemList: term.map((x) => x.e), room: term.map((x) => x.g), isShown: true, why: "temperatursensor i rummets område" });
    const dom = (p) => Object.keys(S).filter((id) => id.startsWith(p) && visible(R[id]));
    const cl = dom("climate."), wh = dom("water_heater.");
    if (cl.length) parts.push({ roll: "styrning", nameLabel: "Termostater och värmepumpar", itemList: cl.slice(0, MAX_LIST), isShown: false, why: "climate i Home Assistant" });
    if (wh.length) parts.push({ roll: "varmvatten", nameLabel: "Varmvatten", itemList: wh.slice(0, MAX_LIST), isShown: false, why: "water_heater i Home Assistant" });
    return { source: "sökning", parts };
  },
};

export const MODULES = [ENERGY, HEAT];
export const module = (id) => MODULES.find((m) => m.id === id) || null;

// ---------- läget ----------
// det kortet vet om modulen just nu: "husfil" | "ja" | "nej" | "kraverHA" | "ny" (inget svar än)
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
  try { return normSystem(await card._readOut(KEY)); } catch (e) { console.warn("sg-hus-3d: sg_system kunde inte läsas", e); return normSystem(null); }
}
// läs om → ändra → skriv (bara admin; HA nekar annars). andra(v) får det normaliserade dokumentet.
export async function save(card, others) {
  return normSystem(await card._others(KEY, (v) => { const n = normSystem(v); others(n); return { write: normSystem(n) }; }, normSystem));
}

// kopplingarna för en modul, upplösta till dagens entity_id (null om modulen inte är bekräftad)
export function bindings(card, id) {
  const F = card._fn, sys = F && F.sys, x = sys && sys.modules[id], h = card._hass;
  if (!x || x.reply !== "ja" || !h) return null;
  const out = {};
  for (const [roll, k] of Object.entries(x.bindings)) out[roll] = Array.isArray(k) ? k.map((y) => looseUp(h, y)).filter(Boolean) : looseUp(h, k);
  return out;
}
