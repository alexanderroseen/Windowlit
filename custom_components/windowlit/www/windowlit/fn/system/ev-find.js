// The electric car: which of the measured appliances is a car charger, which car stands at it and how full that car is.
// What somebody has placed and connected in the drawing comes first, then the integration, then the name. Nothing is claimed about a car that cannot be told from a phone.
import { classOf, deviceOf, okS, visible } from "./contract.js";
import { says } from "./energy-words.js";
import { name, num, plain, unitOf } from "./units.js";
import { kindOf } from "../item-state.js";
import { linked } from "../inred-ha.js";
import { read } from "../ha-storage.js";
import { CHARGES_FROM, normChoice } from "./ev-plan.js";
export { CHARGES_FROM };

export const REACH = 15;   // metres: a car further away than this is not the one in the cable
const CHARGERS = /^(easee|zaptec|wallbox|ocpp|keba|goecharger\w*|openevse|myenergi|juicebox|chargepoint|tesla_wall_connector|garo_wallbox|peblar|v2c|webasto_\w+|alfen_\w+|evnex|ohme)$/;
const CARS = /^(tesla_fleet|teslemetry|tessie|tesla_custom|volvo|volvooncall|polestar_api|volkswagencarnet|volkswagen_we_connect_id|myskoda|skodaconnect|audiconnect|cupra_we_connect|seatconnect|bmw_connected_drive|cardata|mini_connected|mbapi2020|kia_uvo|renault|nissan_\w+|fordpass|toyota|mazda_cs|subaru|smarthashtag|mg_saic|psacc\w*|stellantis_vehicles|rivian|byd_vehicle|xpeng\w*)$/;
const CALLED = /\b(wallbox|ev ?se|(ev|car|vehicle) ?(wall ?)?charg(er|ing)|charge ?point|charging ?(station|point)|wall ?connector|laddbox\w*|laddstolpe\w*|laddstation\w*|(el)?bil(s)?ladd\w*|elbil\w*|ladeboks|elbillader|billader|ladestation|autoladestation|laadpaal|laadstation|borne de recharge|cargador (de|del) (coche|auto|vehiculo)|punto de carga|colonnina|stacja ladowania|latausasema|autolaturi)\b/;
const NOT_CAR = /\b(phone|tablet|robot|vacuum|mower|bike|scooter|battery charger|telefon\w*|cykel\w*|klippare\w*|dammsugare\w*)\b/;
const NOT_LEVEL = /\b(12 ?v\w*|aux\w*|key\w*|nyckel\w*|target\w*|limit\w*|min\w*|max\w*|goal|mal|health|halsa|soh|starter\w*|fob)\b/;
const SESSION = /\b(session\w*|this charge|since plugged|laddning\w*|laddat|laddad|ladevorgang|laadsessie|charge added|energy added|added)\b/;
const CAR_TYPES = /^(car|carModel|suvCar|carHatchback|carEstate|carSedan|carSmallElectric|carVan|carMinivan|carCrossover|carPickup|motorhome)$/;

const platformOf = (h, e) => String(((h.entities || {})[e] || {}).platform || "");
const sensorsOf = (h, d) => (d ? Object.values(h.entities || {}).filter((r) => r.device_id === d && r.entity_id.startsWith("sensor.") && visible(r) && h.states[r.entity_id]).map((r) => r.entity_id) : []);
const short = (h, l) => l.sort((a, b) => name(h, a).length - name(h, b).length || (a < b ? -1 : 1))[0] || null;

/** What is placed in the drawing of the 3D card k. */
export const placed = (k) => Object.entries({ ...(k._data || {}).planItems, ...k._fmStorage }).filter(([, f]) => f && f.type).map(([id, f]) => { const x = linked(f); return { id, type: x.type, ent: x.ent, nameLabel: x.nameLabel || x.name || "" }; });
/** Is this appliance a charger for a car? items: what is placed in the drawing, [{ id, type, ent, nameLabel }]. */
export function isCharger(h, x, items = []) {
  const d = deviceOf(h, x.id), D = d && (h.devices || {})[d];
  if (items.some((i) => kindOf(i.type) === "charger" && i.ent && (i.ent === x.id || (d && deviceOf(h, i.ent) === d)))) return true;
  if (CHARGERS.test(platformOf(h, x.id))) return true;
  const words = plain(x.nameLabel, h.states[x.id] && name(h, x.id), D && (D.name_by_user || D.name), D && D.model);
  return (CALLED.test(words) || says("charger", words)) && !NOT_CAR.test(words) && !says("notCar", words);
}
const levelSensor = (h, device) => short(h, sensorsOf(h, device).filter((e) => classOf(h, e) === "battery" && unitOf(h.states[e]) === "%" && !NOT_LEVEL.test(plain(e.slice(7), name(h, e)))));
/** How full the battery of a car is: the sensor on the same device as its tracker, never the small 12 V battery or the level it is to be charged to. */
export function levelOf(h, device) {
  const e = levelSensor(h, device), v = e ? num(h.states[e]) : null;
  return v == null || v < 0 || v > 100 ? null : { id: e, v };
}
/** What has gone into the car since the cable was put in, in kWh, when the charger says so. */
export function sessionOf(h, device) {
  const e = short(h, sensorsOf(h, device).filter((e) => classOf(h, e) === "energy" && SESSION.test(plain(e.slice(7), name(h, e))))), s = e && h.states[e], v = s ? num(s) : null, f = { Wh: 1e-3, kWh: 1, MWh: 1e3 }[s ? unitOf(s) : ""];
  return v == null || v < 0 || !f ? null : { id: e, kwh: v * f };
}
const deviceName = (h, d) => { const D = d && (h.devices || {})[d]; return (D && (D.name_by_user || D.name)) || ""; };
const ofCars = (h) => [...new Set(Object.values(h.entities || {}).filter((r) => r.device_id && CARS.test(String(r.platform || ""))).map((r) => r.device_id))];
/** The cars of the home. A tracker that says another place than home: the car is not there. The only car of an integration for cars belongs to the only car in the drawing. */
export function carsOf(h, items = [], place = () => null, house = null) {
  const own = items.filter((i) => CAR_TYPES.test(i.type)).map((i) => ({ key: i.id, nameLabel: i.nameLabel || "", ent: /^device_tracker\./.test(i.ent || "") ? i.ent : null, p: place(i) }));
  if (house) own.push({ key: "house", nameLabel: "", ent: house.ent || null, p: house.p });
  const known = ofCars(h).filter((d) => levelOf(h, d));
  const cars = own.filter((c) => c.p && (!c.ent || !okS(h.states[c.ent]) || h.states[c.ent].state === "home")).map((c) => ({ ...c, device: c.ent ? deviceOf(h, c.ent) : null }));
  if (own.length === 1 && cars.length === 1 && known.length === 1 && !(cars[0].device && levelOf(h, cars[0].device))) cars[0].device = known[0];
  return cars.map((c) => ({ ...c, nameLabel: deviceName(h, c.device) || c.nameLabel, level: levelOf(h, c.device) }));
}
/** Every charger that charges now: [{ x, w, p, car, session }]. car: the nearest one that no other charger has, or null. p: where the charger stands. */
export function charging(h, appliances, { items = [], cars = [], place }) {
  const free = new Set(cars), out = [];
  for (const x of [...appliances].sort((a, b) => (b.w || 0) - (a.w || 0))) {
    if (x.w == null || x.w < CHARGES_FROM || !isCharger(h, x, items)) continue;
    const p = place(x.id); if (!p) continue;
    const near = [...free].map((c) => [Math.hypot(c.p.x - p.x, c.p.y - p.y, c.p.z - p.z), c]).filter(([d]) => d <= REACH).sort((a, b) => a[0] - b[0])[0], car = near ? near[1] : null;
    if (car) free.delete(car);
    out.push({ x, w: x.w, p, car, session: sessionOf(h, deviceOf(h, x.id)) });
  }
  return out;
}

// --- for the advice on when to charge (ev-plan.js) -------------------------------------------------------------------------
/** The chargers of the home, whether they charge or not: [{ key, id, nameLabel, w }]. One per device, also when it measures each phase. saved: the keys somebody has chosen for, which were chargers in the drawing then. */
export function chargersOf(h, appliances, items = [], saved = []) {
  const out = new Map(); for (const x of appliances) {
    const key = deviceOf(h, x.id) || x.id; if (!saved.includes(key) && !isCharger(h, x, items)) continue;
    const was = out.get(key); if (!was) out.set(key, { key, id: x.id, nameLabel: x.nameLabel, w: x.w }); else if (x.w != null && !(was.w >= x.w)) was.w = x.w;
  }
  return [...out.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
}
/** The cars that can say how full they are, wherever they are: [{ device, nameLabel, level (% or null), away }]. Those of an integration for cars, and those that the drawing has connected. away: a tracker says another place than home. */
export function carsToAsk(h, items = []) {
  const drawn = items.filter((i) => CAR_TYPES.test(i.type) && /^device_tracker\./.test(i.ent || "")).map((i) => deviceOf(h, i.ent)).filter(Boolean), R = Object.values(h.entities || {});
  return [...new Set([...ofCars(h), ...drawn])].filter((d) => levelSensor(h, d)).map((d) => {
    const l = levelOf(h, d), at = R.filter((r) => r.device_id === d && r.entity_id.startsWith("device_tracker.") && okS(h.states[r.entity_id])).map((r) => h.states[r.entity_id].state);
    return { device: d, nameLabel: deviceName(h, d) || name(h, levelSensor(h, d)), level: l && l.v, away: at.length > 0 && !at.includes("home") };
  }).sort((a, b) => (a.device < b.device ? -1 : 1));
}

/** What is chosen for each charger, for the whole home: { charger → choice }. An administrator saves it. */
export const KEY = "sg_ev_plan";
const KEEP = 60e3, KEPT = new WeakMap(), slot = (h) => { const c = h.connection || h; if (!KEPT.has(c)) KEPT.set(c, { at: -Infinity, v: null, going: null, turn: 0, unread: false }); return KEPT.get(c); };
const normAll = (v) => Object.fromEntries(Object.entries((v && typeof v === "object" && v.chargers) || {}).filter(([, x]) => x && typeof x === "object").map(([k, x]) => [k, normChoice(x)]));
/** What is known now, without waiting: { v, unread }. v is null until the answer has come. unread: it did not come, and then nobody is asked to choose again. again() is called when there is something new. */
export function choicesNow(h, again = () => {}, now = Date.now()) {
  const x = slot(h); if (!x.going && now - x.at >= KEEP) {
    const turn = x.turn, was = JSON.stringify([x.v, x.unread]); x.at = now;
    x.going = Promise.resolve().then(() => read(h, KEY)).then((v) => { if (turn === x.turn) { x.v = normAll(v); x.unread = false; } }, () => { if (!x.v) x.unread = true; }).then(() => { x.going = null; if (JSON.stringify([x.v, x.unread]) !== was) again(); });
  }
  return x;
}
/** Saves the choice for one charger. Only what differs from what this screen knew is changed, so that what another screen has just saved stays. Throws when Home Assistant says no. */
export async function saveChoice(h, key, v) {
  const mine = normChoice(v), x = slot(h), base = x.v && x.v[key], L = await import(new URL("../../datasource.js" + new URL(import.meta.url).search, import.meta.url).href); let all = null;
  await L.readAndWrite(L.haSource(() => h), KEY, (was) => {
    all = normAll(was); const now = all[key];
    all[key] = base && now ? normChoice(Object.fromEntries(Object.keys(mine).map((k) => [k, mine[k] === base[k] ? now[k] : mine[k]]))) : mine;
    return { write: { ver: 1, chargers: all } };
  });
  x.turn++; x.v = all; x.unread = false; x.at = Date.now(); return all[key];
}
