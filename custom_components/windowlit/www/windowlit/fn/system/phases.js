// The current in each phase of the home's own meter, and how near it is to the main fuse. Nothing is worked out from the power.
// A home has three phases, two legs (North America) or one phase: what there is is shown. A Swedish home needs three, with the figure in the name, as before (assignment 248).
import { landOf, swedish } from "../land.js";
import { deviceOf, okS, visible } from "./contract.js";

export const FUSES = [10, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100], NEAR = 80;   // NEAR: from so many per cent of the fuse it is said that it is close
/* What a home has there besides those, in amperes. Read 2026-12-31. NL (3 x 80 at most: rvo.nl/form/stappenplan-registratie-batterij) and DE (35, 50, 63: photovoltaik.info/hausanschluss-pv-speicher-wallbox-waermepumpe) need nothing more.
   US 60 to 400, the main breakers of a home: media.cityelectricsupply.com/media/documents/squared_brochure_stepid-449490.pdf. CA 100, 200, 400: saveonenergy.ca, "Fact Sheet Assessing Electrical Service Capacity"; the others as US.
   GB 30, 60, 80, 100: ukpowernetworks.co.uk/electricity/fuse-upgrade (told in a search, the page itself could not be read)
   FR 15 to 60, and 75 and 90 in old homes: fournisseurs-electricite.com/compteur/linky/amperage
   ES the sizes of the ICP: ocu.org/vivienda-y-energia/gas-luz/noticias/potencias-normalizadas
   AU 60, 80, 100: sparkydirect.com.au/c/242091/service-fuse-links-500v-100amp.html */
const US = [60, 125, 150, 200, 225, 400], MORE = { US, CA: US, GB: [30, 60], FR: [15, 30, 45, 60, 75, 90], ES: [15, 30, 45], AU: [60] };
/** The sizes to choose between in the country of the home. */
export const fusesHere = (h) => { const land = landOf(h); return [...new Set([...FUSES, ...(Object.hasOwn(MORE, land) ? MORE[land] : [])])].sort((a, b) => a - b); };
/** North America: a home has a main breaker and two legs, and nobody there says fuse or phase. */
export const breakerHere = (h) => ["US", "CA"].includes(landOf(h));
/** What an administrator has chosen, in amperes. 0: not chosen, or more than a home has there. */
export const fuseOf = (c, h) => { const v = Number(c && c.main_fuse); return Number.isFinite(v) && v > 0 && v <= Math.max(200, ...fusesHere(h)) ? v : 0; };

const PHASE = /(?:^|[^a-z0-9])(?:l|i|f|phase|fas)[ _-]?([123])(?![a-z0-9])/i;
const phaseOf = (s, e) => { const m = PHASE.exec(e.split(".")[1]) || PHASE.exec((s.attributes && s.attributes.friendly_name) || ""); return m ? Number(m[1]) : 0; };

/* How the integrations tell the phases apart. Their own code, read 2026-12-31 (github.com/home-assistant/core/blob/dev/homeassistant/components/…):
   translation_key with the figure: dsmr/sensor.py (instantaneous_current_l1), tibber/sensor.py (current_l1), p1_monitor/sensor.py (current_phase_l1), dsmr_reader/definitions.py (phase_power_current_l1)
   translation_key WITHOUT it: homewizard/sensor.py and youless/sensor.py have active_current_phase_a for all three, where a is for ampere, so a letter in a key is never a phase. The figure is in the name.
   shelly/sensor.py and shelly/utils.py: every phase is a device of its own under the meter, with the identifier <mac>-em:0-a (Pro 3EM) or <mac>-emeter_0 (3EM, model SHEM-3 in github.com/home-assistant-libs/aioshelly/blob/main/aioshelly/const.py; a Shelly EM has two channels that are no phases)
   enphase_envoy/sensor.py: net_ct_current is the grid, and production, storage, load, evse, backfeed and pv3p are not, on one and the same device
   sma/sensor.py: current_l1 is what the inverter gives, metering_current_l1 is the meter
   fronius/sensor.py: current_ac_phase_1, on the meter's own device */
const FIGURE = /(?:^|[^a-z0-9])(?:l|i|f|phase|phasen|fas[ei]?|faz[aey]?|fazis|vaihe|leg)[ _-]?l?([123])(?![a-z0-9])/, LETTER = /(?:^|[^a-z0-9])(phase|fas[ei]?|faz[aey]?|fazis|vaihe|leg|channel|canal|kanal)[ _-]?([abcrst])(?![a-z0-9])/;
const plainText = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");
const said = (h, e) => { const r = (h.entities || {})[e] || {}, s = h.states[e]; return [r.translation_key, e.split(".")[1], s && s.attributes && s.attributes.friendly_name].map(plainText); };
const idsOf = (d) => (Array.isArray(d && d.identifiers) ? d.identifiers : []).filter((x) => Array.isArray(x) && x.length > 1).map((x) => x.map(String));
/** The device a phase belongs to: itself, or the meter it is a part of. Another device it is only reached through (via) is not that. */
function rootOf(h, id) {
  const D = h.devices || {}, d = D[id]; if (!d) return id; if (d.parent_device_id && D[d.parent_device_id]) return d.parent_device_id;
  const via = d.via_device_id && D[d.via_device_id]; return via && idsOf(d).some(([a, b]) => idsOf(via).some(([c, e]) => a === c && b.startsWith(e + "-"))) ? d.via_device_id : id;
}
/** 1, 2 or 3, or 0. First what the integration calls the sensor and the device, last the name, which anybody can change. loose(): only the word channel says it, so there have to be three. */
function phaseHere(h, e, loose) {
  const d = (h.devices || {})[deviceOf(h, e)], [key, id, name] = said(h, e), own = FIGURE.exec(key); if (own) return Number(own[1]);
  for (const [, x] of idsOf(d)) { const a = /-em:\d+-([abc])$/.exec(x), b = /-emeter_([012])$/.exec(x), up = b && (h.devices || {})[rootOf(h, d.id || deviceOf(h, e))]; if (a) return "abc".indexOf(a[1]) + 1; if (b && up && (up.model_id === "SHEM-3" || /3EM/i.test(up.model || ""))) return Number(b[1]) + 1; }
  for (const x of [id, name]) { const n = FIGURE.exec(x), l = n ? null : LETTER.exec(x); if (n) return Number(n[1]); if (l) { if (loose && /nn?el|nal/.test(l[1])) loose(); return ("abc".indexOf(l[2]) + 1) || "rst".indexOf(l[2]) + 1; } }
  return 0;
}
const words = (...l) => l.map((x) => plainText(x).replace(/[^a-z0-9]+/g, " ")).join(" ");
// An inverter, a battery or a charger measures its own current, not that of the home. This holds in every country. An inverter that has a meter connected says so of those sensors.
const INVERTER = /\b(\w*inverter|\w*wechselrichter|omvormer|\w*onduleur|inversor|\w*vaxelriktare|falownik|invertteri|powerwall)\b/, CHARGER = /\b(wall ?box|wall connector|charger|charging|ladestation|laadpaal|laadstation|borne de recharge|cargador|carregador|laddbox|laddstation|ladeboks|colonnina|ladowarka|evse|easee|zaptec|go e ?charger)\b/;
const NOT_GRID = /\b(production|produccion|produktion|solar|solaire|pv\w*|storage|battery|batterie|bateria|akku|accu|backfeed|load ct|evse|ev)\b/, NOT_PLAIN = /\b(neutral|neutre|neutro|max|maximum|min|minimum|peak|average|limit|rated|offered|dc)\b/, METERED = /\b(meter|metering|smart ?meter|zahler|contador|compteur|contatore|matare|elmatare|net consumption)\b/;
const CHARGERS = new Set(["easee", "zaptec", "wallbox", "goecharger_api2", "keba", "ocpp", "tesla_wall_connector"]);   // integrations of a charger, whatever the device is called. Easee's own meter tells only the highest of the three phases (github.com/nordicopen/easee_hass/blob/master/custom_components/easee/const.py)
const isOther = (h, e) => { const d = (h.devices || {})[deviceOf(h, e)] || {}, up = (h.devices || {})[rootOf(h, deviceOf(h, e))] || {}, r = (h.entities || {})[e] || {}, own = words(...said(h, e)), all = words(d.name, d.model, up.name, up.model, own); return NOT_GRID.test(own) || CHARGERS.has(r.platform) || CHARGER.test(all) || ((r.platform === "sma" || INVERTER.test(all)) && !METERED.test(own)); };

/** Every device that tells the current of its phases: Map of device id → [L1, L2, L3]. An average or a peak beside them is another number, and the shortest name is the plain one. */
function threePhase(h, only) {   // only: the devices that are asked about, or all
  const by = new Map(), swe = swedish(h), one = new Map(), more = new Set(), plugs = new Set(), loose = new Set(), rest = new Map(), of = (e) => (swe ? deviceOf(h, e) : rootOf(h, deviceOf(h, e))), asked = (d) => d && (!only || only.has(d));
  for (const [e, s] of Object.entries(h.states || {})) {
    const r = (h.entities || {})[e]; if (!swe && /^(switch|light)\./.test(e)) plugs.add(deviceOf(h, e));
    if (!e.startsWith("sensor.") || !s.attributes) continue;
    if (s.attributes.device_class !== "current" || !/^m?A$/.test(s.attributes.unit_of_measurement || "")) { if (!swe && /^(power|voltage|energy)$/.test(s.attributes.device_class)) { const d = of(e); if (asked(d)) rest.set(d, [...(rest.get(d) || []), e]); } continue; }
    if (swe ? !visible(r) : r && (r.hidden || r.hidden_by || r.disabled_by)) continue;   // DSMR says that the current is a diagnostic value
    const d = of(e); if (!asked(d) || (swe && !phaseOf(s, e)) || isOther(h, e) || (!swe && NOT_PLAIN.test(words(...said(h, e))))) continue;
    const n = swe ? phaseOf(s, e) : phaseHere(h, e, () => loose.add(d));
    if (!n) { if (!swe && !/\b(total|sum|summa|gesamt|totaal|totale)\b/.test(words(...said(h, e)))) one.set(d, [...(one.get(d) || []), e]); continue; }
    const l = by.get(d) || by.set(d, []).get(d); if (!l[n - 1] || e.length < l[n - 1].length) l[n - 1] = e;
  }
  if (swe) return new Map([...by].filter(([, l]) => l[0] && l[1] && l[2]));
  for (const d of new Set([...by.keys(), ...one.keys()])) if ((rest.get(d) || []).some((e) => phaseHere(h, e) > 1)) more.add(d);   // the watts, volts or kWh of a second phase
  for (const [d, l] of by) { if (loose.has(d) && !(l[0] && l[1] && l[2])) by.delete(d); else if (more.has(d)) l.part = true; }
  // One sensor that names no phase is the one phase of the home, unless something else on the meter tells of a second phase: then it is a sum.
  for (const [d, l] of one) if (!by.has(d) && !more.has(d) && !loose.has(d) && l.length === 1) by.set(d, Object.assign([l[0]], { plain: true, plug: plugs.has(d) }));
  return by;
}
/** Is there a meter to choose a main fuse for? The one sensor of a plug is not that. */
export const anyPhases = (h) => [...threePhase(h).values()].some((l) => !l.plug);
/** The phases of the meter. meters: the entities that are known to measure the whole home; a car charger has three phases too, and is never taken for the meter. fuse: in amperes, 0 when not known.
 *  → { list: [{ name, id, a, share }], most, level: "" | "near" | "over", one }, or null. a and share are null for a phase that does not answer. one: the home has one phase, and its name is "" when the meter does not name it. */
export function phasesNow(h, meters, fuse = 0) {
  const swe = swedish(h), own = (meters || []).filter(Boolean).map((e) => (swe ? deviceOf(h, e) : rootOf(h, deviceOf(h, e)))).filter(Boolean); if (!own.length) return null;
  const all = threePhase(h, new Set(own)), ids = own.find((d) => all.has(d)); if (!ids) return null;
  const L = all.get(ids), list = [0, 1, 2].filter((i) => L[i]).map((i) => { const id = L[i], s = h.states[id], v = okS(s) ? Math.abs(Number(s.state)) / (s.attributes.unit_of_measurement === "mA" ? 1000 : 1) : NaN, a = Number.isFinite(v) ? v : null; return { name: L.plain ? "" : "L" + (i + 1), id, a, share: a !== null && fuse ? (a / fuse) * 100 : null }; });
  const most = list.filter((x) => x.a !== null).sort((x, y) => y.a - x.a)[0] || null, s = most && most.share; return { list, most, level: s === null ? "" : s >= 100 ? "over" : s >= NEAR ? "near" : "", ...(list.length === 1 && !L.part ? { one: true } : {}) };
}
