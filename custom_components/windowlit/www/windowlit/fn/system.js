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
const MAX_LISTA = 60;

const okS = (s) => s && s.state !== "unavailable" && s.state !== "unknown";
const dc = (h, e) => { const s = h.states[e]; return (s && s.attributes.device_class) || null; };
const synlig = (r) => !(r && (r.hidden || r.hidden_by || r.disabled_by || r.entity_category));
const enhetAv = (h, e) => { const r = h.entities && h.entities[e]; return (r && r.device_id) || null; };
export const koppling = (h, e) => ({ e, d: enhetAv(h, e), dc: dc(h, e) });

// ---------- lagring ----------
function normKoppling(k) {
  if (!k || typeof k.e !== "string" || !ID_RE.test(k.e)) return null;
  return { e: k.e, d: typeof k.d === "string" && k.d.length <= 64 ? k.d : null, dc: typeof k.dc === "string" && k.dc.length <= 40 ? k.dc : null };
}
export function normSystem(v) {
  const ut = { ver: 1, moduler: {} }, m = v && typeof v.moduler === "object" && v.moduler ? v.moduler : {};
  for (const [id, x] of Object.entries(m)) {
    if (!MODULER.some((M) => M.id === id) || !x || (x.svar !== "ja" && x.svar !== "nej")) continue;
    const k = {};
    for (const [roll, y] of Object.entries(x.kopplingar || {})) {
      if (!ROLL_RE.test(roll)) continue;
      if (Array.isArray(y)) { const l = y.map(normKoppling).filter(Boolean).slice(0, MAX_LISTA); if (l.length) k[roll] = l; }
      else { const n = normKoppling(y); if (n) k[roll] = n; }
    }
    ut.moduler[id] = { svar: x.svar, nar: typeof x.nar === "string" ? x.nar.slice(0, 30) : null, av: typeof x.av === "string" ? x.av.slice(0, 60) : null, kopplingar: k };
  }
  return ut;
}

// entiteten just nu: samma id om den finns, annars samma enhet + domän + klass (namnbyte)
export function losUpp(h, k) {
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
function granne(h, e, klass) {
  const d = enhetAv(h, e); if (!d || !h.entities) return null;
  const l = Object.values(h.entities).filter((r) => r.device_id === d && r.entity_id.startsWith("sensor.") && synlig(r) && okS(h.states[r.entity_id]) && dc(h, r.entity_id) === klass);
  return (l.find((r) => h.states[r.entity_id].attributes.state_class === "measurement") || l[0] || {}).entity_id || null;
}
const entitet = (h, id) => (typeof id === "string" && ID_RE.test(id) && h.states[id] ? id : null);   // statistik-id:n med ":" är inte entiteter
const MATARE = /(^|_)(ams|han|elmatare|elmätare|power_meter|energy_meter|import|total_power|huset)(_|$)/i;

async function energiPrefs(h) {
  if (!h.callWS || h.mqtt) return null;
  try { return await h.callWS({ type: "energy/get_prefs" }); } catch (e) { return null; }   // SYS-6: ej provat med vanligt konto – faller tillbaka på sökning
}

const ENERGI = {
  id: "energi", namn: "Energi", ikon: "blixt", funktioner: ["energi"], kraverHA: true,
  beskr: "Vad huset drar nu, elpriset och apparaterna. Solceller, hembatteri, gas och vatten sparas och visas när energipanelen byggs ut.",
  husfil: (d, c) => !!((d && d.omgivning && d.omgivning.energi && d.omgivning.energi.total) || (c && c.energi && c.energi.total)),
  async upptack(h) {
    const p = await energiPrefs(h), delar = [], S = h.states;
    const lagg = (roll, namn, e, visas, varfor) => { if (e && !delar.some((x) => x.roll === roll)) delar.push({ roll, namn, e, visas, varfor }); };
    if (p && Array.isArray(p.energy_sources)) {
      for (const k of p.energy_sources) {
        const fran = entitet(h, k.stat_energy_from || (k.flow_from && k.flow_from[0] && k.flow_from[0].stat_energy_from));   // ny och gammal form
        const takt = entitet(h, k.stat_rate || (k.power && k.power[0] && k.power[0].stat_rate));
        if (k.type === "grid") {
          lagg("total", "Huset drar nu", takt || (fran && granne(h, fran, "power")), true, "elnätet i energipanelen");
          lagg("pris", "Elpris", entitet(h, k.entity_energy_price || (k.flow_from && k.flow_from[0] && k.flow_from[0].entity_energy_price)), true, "elnätet i energipanelen");
        } else if (k.type === "solar") {
          lagg("sol", "Solceller", takt || (fran && granne(h, fran, "power")) || fran, false, "solceller i energipanelen");
        } else if (k.type === "battery") {
          lagg("batteri", "Hembatteri", (fran && granne(h, fran, "battery")) || takt || fran, false, "hembatteri i energipanelen");
        } else if (k.type === "gas") lagg("gas", "Gas", fran, false, "gas i energipanelen");
        else if (k.type === "water") lagg("vatten", "Vatten", fran, false, "vatten i energipanelen");
      }
      const app = (p.device_consumption || []).map((x) => entitet(h, x.stat_rate) || (entitet(h, x.stat_consumption) && granne(h, x.stat_consumption, "power")) || entitet(h, x.stat_consumption)).filter(Boolean);
      if (app.length) delar.push({ roll: "apparater", namn: "Apparater", lista: app.slice(0, MAX_LISTA), visas: true, varfor: "enskilda apparater i energipanelen" });
    }
    const kalla = delar.length ? "energipanelen" : "sökning";
    // energipanelen saknas eller är tom: största effektsensorn med mätarnamn (samma regel som fn/energi.js gissade förut)
    if (!delar.some((x) => x.roll === "total")) {
      const R = h.entities || {};
      const k = Object.keys(S).filter((id) => id.startsWith("sensor.") && dc(h, id) === "power" && S[id].attributes.state_class === "measurement" && MATARE.test(id.slice(7)) && synlig(R[id]) && okS(S[id]))
        .sort((a, b) => parseFloat(S[b].state) - parseFloat(S[a].state))[0];
      lagg("total", "Huset drar nu", k, true, "sensor som heter som en elmätare – kontrollera");
    }
    if (!delar.some((x) => x.roll === "pris")) lagg("pris", "Elpris", Object.keys(S).find((id) => id.startsWith("sensor.") && S[id].attributes.current_price != null), true, "sensor med elpris");
    return { kalla, energipanel: !!p, delar };
  },
};

const VARME = {
  id: "varme", namn: "Värme och klimat", ikon: "termometer", funktioner: ["klimat"], kraverHA: false,
  beskr: "Temperatur, fukt och koldioxid i rummen. Termostater och varmvatten sparas och visas när värmepanelen byggs ut.",
  husfil: (d) => !!(d && !d.ritad && (d.rumgrupper || []).some((g) => g.temp)),   // handskriven husfil med termometrar (originalhuset)
  async upptack(h, kort) {
    const S = h.states, R = h.entities || {}, delar = [], d = kort._data || {};
    // termometrar per rum: områdets första temperatursensor (planbygge.rumTempFranHA har redan lagt dem på rummen)
    const term = (d.rumgrupper || []).filter((g) => g.temp && S[g.temp]).map((g) => ({ g: g.id, e: g.temp }));
    if (term.length) delar.push({ roll: "termometrar", namn: "Termometrar i rummen", lista: term.map((x) => x.e), rum: term.map((x) => x.g), visas: true, varfor: "temperatursensor i rummets område" });
    const dom = (p) => Object.keys(S).filter((id) => id.startsWith(p) && synlig(R[id]));
    const cl = dom("climate."), wh = dom("water_heater.");
    if (cl.length) delar.push({ roll: "styrning", namn: "Termostater och värmepumpar", lista: cl.slice(0, MAX_LISTA), visas: false, varfor: "climate i Home Assistant" });
    if (wh.length) delar.push({ roll: "varmvatten", namn: "Varmvatten", lista: wh.slice(0, MAX_LISTA), visas: false, varfor: "water_heater i Home Assistant" });
    return { kalla: "sökning", delar };
  },
};

export const MODULER = [ENERGI, VARME];
export const modul = (id) => MODULER.find((m) => m.id === id) || null;

// ---------- läget ----------
// det kortet vet om modulen just nu: "husfil" | "ja" | "nej" | "kraverHA" | "ny" (inget svar än)
export function lage(kort, sys, id) {
  const M = modul(id); if (!M) return "ny";
  if (M.husfil(kort._data, kort._config)) return "husfil";
  const h = kort._hass;
  if (M.kraverHA && h && h.mqtt) return "kraverHA";
  const x = sys && sys.moduler[id];
  return x ? x.svar : "ny";
}
export const visar = (kort, sys, id) => ["husfil", "ja"].includes(lage(kort, sys, id));

export async function ladda(kort) {
  try { return normSystem(await kort._lasa(KEY)); } catch (e) { console.warn("sg-hus-3d: sg_system kunde inte läsas", e); return normSystem(null); }
}
// läs om → ändra → skriv (bara admin; HA nekar annars). andra(v) får det normaliserade dokumentet.
export async function spara(kort, andra) {
  return normSystem(await kort._andra(KEY, (v) => { const n = normSystem(v); andra(n); return { skriv: normSystem(n) }; }, normSystem));
}

// kopplingarna för en modul, upplösta till dagens entity_id (null om modulen inte är bekräftad)
export function kopplingar(kort, id) {
  const F = kort._fn, sys = F && F.sys, x = sys && sys.moduler[id], h = kort._hass;
  if (!x || x.svar !== "ja" || !h) return null;
  const ut = {};
  for (const [roll, k] of Object.entries(x.kopplingar)) ut[roll] = Array.isArray(k) ? k.map((y) => losUpp(h, y)).filter(Boolean) : losUpp(h, k);
  return ut;
}
