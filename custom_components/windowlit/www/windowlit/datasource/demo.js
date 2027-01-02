import { asNew } from "../fn/old-words.js";
import { DRAWN_CENTRE } from "../fn/planbuild.js";
import { say } from "../fn/lang.js";
import { fromC, toC } from "../fn/home-units.js";
import { configOf, degrees, measure, moneyOf, movedTo, placeOf, priceIn, weatherWindOf } from "./demo-units.js";
import { wifiOf, zigbeeOf } from "./demo-network.js";
import { clockPlace, cloudAt, forecastFrom, lightThrough, nearClock, sunClock, weatherAt } from "./demo-weather.js";
import { duskAt } from "../fn/demo-dusk.js";
import { sunMode } from "../fn/sun.js";

const V = new URL(import.meta.url).search;
const HOUSE_URL = new URL("../house.json" + V, import.meta.url).href;
const ENH_URL = new URL("./demo-devices.json" + V, import.meta.url).href;
// The demo home's own cameras. The card finds them the same way as in any home; only the places are stored, as if somebody had placed them.
const DEMO_CAMERAS = [
  {"id": "entren", "name": "Entrance", "image": "camera.entren_main", "position": [5.6, 8.0], "aim": [5.6, 14], "height": 1.3, "fov": 140, "range": 7, "sensors": ["rorelse", "person", "fordon", "husdjur", "besokare"], "buttons": []},
  {"id": "uppfarten", "name": "The driveway", "image": "camera.uppfarten_lag_klarhet", "position": [20, -11], "aim": [23, -4], "height": 2.6, "fov": 90, "range": 14, "sensors": ["rorelse", "person", "fordon", "djur"], "buttons": ["ptz_vanster", "ptz_hoger", "ptz_upp", "ptz_nedat", "ptz_stopp"], "zoom": "The driveway camera: zoom"},
  {"id": "garaget", "name": "Garage", "image": "camera.garaget_lag_klarhet", "position": [13.4, -4.4], "aim": [17.5, -6.5], "height": 2.4, "fov": 90, "range": 7, "sensors": ["rorelse", "person", "husdjur"], "buttons": ["ptz_vanster", "ptz_hoger", "ptz_uppat", "ptz_nedat", "ptz_stopp", "aterga_till_skyddspunkt"]},
  {"id": "tradgarden", "name": "The garden", "image": "camera.tradgarden_clear", "position": [13, -11], "aim": [7, -15], "height": 2.6, "fov": 90, "range": 14, "sensors": ["rorelse", "person", "fordon", "animal"], "buttons": ["ptz_vanster", "ptz_hoger", "ptz_upp", "ptz_nedat", "ptz_stopp", "guard_ga_till"], "zoom": "The garden camera: zoom"},
];
const LS = "sg_demo_";
const needsHA = (asked) => Object.assign(new Error(say("{a} is only available with Home Assistant.", { a: say("This") })), { asked });   // the same sentence as with MQTT
const copyOf = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const pretty = (e) => e.split(".")[1].replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const lsWith = (LS) => ({
  P: LS,
  get(k) { try { const t = localStorage.getItem(LS + k); return t === null ? undefined : JSON.parse(t); } catch (e) { return undefined; } },
  set(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) {} },
  setStrict(k, v) { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { throw new Error("Local storage was refused (full?) – nothing was saved"); } },
  remove(k) { try { localStorage.removeItem(LS + k); } catch (e) {} },
  alla() { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(LS)) out.push(k); } } catch (e) {} return out; },
});
const retrieveJson = async (url) => { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw new Error(`${url}: ${r.status}`); return asNew(await r.json()); };

// A day of electricity in a home that has a meter: what an hour costs, and what the home draws in it.
const PRICE_DAY = [.09, .08, .08, .08, .09, .12, .19, .27, .29, .24, .18, .14, .12, .11, .12, .16, .22, .31, .34, .3, .23, .17, .13, .1];
const DRAW_DAY = [.42, .4, .38, .38, .4, .55, 1.35, 1.6, .9, .6, .55, .7, .85, .6, .55, .7, 1.4, 2.3, 2.6, 1.9, 1.5, 1.2, .8, .5];
const vary = (t) => 1 + 0.12 * Math.sin(t / 86400e3 * 2.3) + 0.06 * Math.sin(t / 3600e3 * 1.9);
const spotPrice = (t) => { const d = Math.floor(t / 3600e3) * 3600e3; return Math.round(PRICE_DAY[new Date(d).getHours()] * vary(d) * 1000) / 1000; };   // one price for the whole hour
const homeDraw = (t) => Math.round(DRAW_DAY[new Date(t).getHours()] * vary(t) * 1000) / 1000;
/* Solar panels and a home battery, in kW and per cent. The sun is where it is over the home (place) under the clouds of its weather; the battery takes what is left over by day and gives it back in the evening. */
const PEAK = 7.2, STORE = [38, 33, 29, 26, 24, 23, 22, 22, 26, 36, 50, 65, 78, 88, 95, 98, 97, 93, 85, 76, 67, 58, 50, 43];
const sunDraw = (t, place) => { const up = Math.sin(sunMode(new Date(t), place.latitude, place.longitude).elev * Math.PI / 180); return Math.round(PEAK * Math.max(0, up) ** 1.15 * lightThrough(cloudAt(t)) * (0.94 + 0.06 * vary(t)) * 1000) / 1000; };
const noonOf = (t, days, place) => { const d = new Date(t); d.setDate(d.getDate() + days); return Math.min(1, sunDraw(d.setHours(12, 30, 0, 0), place) / 3.5); };
const stored = (t, place) => {   // it goes over from the sun of yesterday to that of today while it charges, so that it never jumps at midnight
  const d = new Date(t), h = d.getHours(), a = STORE[h], b = STORE[(h + 1) % 24], x = Math.min(1, Math.max(0, (h + d.getMinutes() / 60 - 7) / 8)), noon = noonOf(t, -1, place) * (1 - x) + noonOf(t, 0, place) * x;
  return Math.round(15 + (a + (b - a) * d.getMinutes() / 60 - 15) * noon);
};
const batteryDraw = (t, house, place) => { const over = sunDraw(t, place) - house, h = new Date(t).getHours(); return Math.round((over > 0 ? (h < 16 ? -Math.min(over * 0.8, 3.6) : 0) : stored(t, place) > 20 && (h > 15 || h < 7) ? Math.min(-over * 0.8, 3) : 0) * 1000) / 1000; };   // minus while it charges
const FLOW = { sun: (t, house, place) => sunDraw(t, place), battery: batteryDraw, grid: (t, house, place) => house - sunDraw(t, place) - batteryDraw(t, house, place) };
function priceDay(days, currency) {
  const at = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return +d; }, l = [];
  // Use the very same UTC buckets as the recorded prices, including a partial first hour.
  for (let t = Math.floor(at(days) / 3600e3) * 3600e3; t < at(days + 1); t += 3600e3) l.push({ start: new Date(t).toISOString(), end: new Date(t + 3600e3).toISOString(), value: priceIn(currency, spotPrice(t)) });
  return l;
}

function busAttr(aboutMin, o = {}) {
  // Both occurrences of the same wall minute must keep their own instant.
  const instant = d => new Date(Math.floor(d.getTime() / 60000) * 60000).toISOString();
  const clock = d => [d.getHours(), d.getMinutes()].map(n => String(n).padStart(2, "0")).join(":");
  const upcoming = [].concat(aboutMin).map((m, i) => {
    const later = i === 0 ? +o.later || 0 : 0, plan = new Date(Date.now() + (m - later) * 60000), wait = new Date(plan.getTime() + later * 60000);
    return { index: i, line: "15", destination: "City centre", direction: "City centre", scheduled_time: instant(plan), expected_time: instant(wait), time_formatted: clock(wait),
      minutes_until: m, transport_mode: "BUS", real_time: !!later || !!o.realtime, delay: later * 60, delay_minutes: later, canceled: i === 0 && !!o.setting, platform: "B", agency: "Local Transit" };
  });
  const f = upcoming[0];
  return { line: f.line, destination: f.destination, direction: f.direction, scheduled_time: f.scheduled_time, expected_time: f.expected_time, real_time: f.real_time,
    delay: f.delay, canceled: f.canceled, platform: "B", upcoming, attribution: "Demo (Trafiklab-format)" };
}

export function houseOutOfPlan(planIn, language) {
  const plan = copyOf(planIn), en = language && !/^sv/i.test(language);
  plan.use = true;
  const neighbourhood = plan.neighbourhood || null; delete plan.neighbourhood;   // saved beside the drawing, as when it is fetched
  const systems = plan.systems || null; delete plan.systems;   // what the home has said yes to under Settings: heating, energy
  const bus = plan.bus || null; delete plan.bus;   // a bus route as it is saved when somebody draws it, with the sensor its departures come from
  const aircraft = plan.aircraft || null; delete plan.aircraft;   // the sensor with the aircraft that fly past
  if (en && plan.name_en) plan.nameLabel = plan.name_en;
  for (const r of plan.room || []) { if (!r.area_id) r.area_id = r.id; if (en && r.name_en) r.nameLabel = r.name_en; }
  const room = plan.room || [], regions = {}, byId = new Map(), decl = plan.devices || [];
  const roomGroups = room.map((r) => {
    regions[r.area_id] = r.nameLabel || r.id;
    const light = "light.demo_" + r.id + "_ceiling", temp = "sensor.demo_" + r.id + "_temperature", nm = r.nameLabel || r.id;
    byId.set(light, [light, "demo_" + r.id + "_ceiling", nm + " ceiling light", "ceiling light", r.area_id, "off", {}, "demo"]);
    if (r.type !== "balcony") byId.set(temp, [temp, "demo_" + r.id + "_temperature", nm + " temperature", "temperature sensor", r.area_id, "20.5", { device_class: "temperature", unit_of_measurement: "°C" }, "demo"]);
    return { id: r.id, nameLabel: nm, light: [light], temp: r.type === "balcony" ? null : temp };
  });
  for (const d of decl) { byId.set(d[0], d); if (!regions[d[4]]) regions[d[4]] = d[4][0].toUpperCase() + d[4].slice(1); }
  const deviceList = [...byId.values()].map((r) => [r[0], r[1], r[2], r[3], r[4], r[5], Object.assign({}, r[6]), r[7] || "demo"]);
  const ids = (dom, re) => deviceList.map((r) => r[0]).filter((e) => e.startsWith(dom + ".") && re.test(e));
  const outdoor = ids("light", /^light\.demo_outdoor_/);
  const house = { entityList: { garageDoor: Object.fromEntries(ids("cover", /_garage_door$/).map((e) => [e, e])), sun: "sun.sun" }, roomGroups, outdoorLamps: outdoor.length ? [{ ent: outdoor }] : [], tv: [], openings: [], regions: Object.fromEntries(room.map((r) => [r.area_id, r.id])) };
  return { plan, house, neighbourhood, systems, bus, aircraft, deviceList: { zigbee: [], deviceList, rest: [...(bus ? [[bus.sensor, "9", { friendly_name: "Bus departures", unit_of_measurement: "min", $departure_about_min: [9, 29, 49] }]] : []), ...(aircraft ? [[aircraft.sensor, "0", { friendly_name: "Aircraft nearby", flights: [] }]] : [])], regions } };
}

export async function demoSource(opt = {}) {
  const guest = !!opt.guest, haError = !!opt.haError, permanent = opt.permanent !== false;
  const P = opt.plan ? houseOutOfPlan(opt.plan, opt.language) : null, EN = opt.language && !/^sv/i.test(opt.language);
  const ls = lsWith(P ? "sg_demohus_" + String(opt.planName || "hus").replace(/[^\w-]/g, "") + "_" : LS);
  const [house, enh] = P ? [P.house, P.deviceList] : await Promise.all([opt.house || retrieveJson(HOUSE_URL), opt.deviceList || retrieveJson(ENH_URL)]);
  const CAMS = P ? [] : opt.cameras || DEMO_CAMERAS;
  const E = house.entityList;
  const S = {};
  let home = opt.home || null, own = placeOf(home), money = "EUR";   // whose measures, money and place the example is shown in (demo-units.js)
  const around = P && P.neighbourhood, madeUp = around && Array.isArray(around.at) ? nearClock({ latitude: around.at[0], longitude: around.at[1] }) : null;   // a made-up neighbourhood lies round a made-up place, or round the home
  const like = () => ({ config: home }), site = () => own || madeUp || clockPlace();
  const T0 = new Date().toISOString();
  const assign = (id, state, attributes = {}) => { S[id] = { entity_id: id, state, attributes, last_changed: T0, last_updated: T0 }; };

  for (const g of house.roomGroups) {
    g.light.forEach((e) => assign(e, "off", { friendly_name: g.light.length > 1 ? pretty(e) : g.nameLabel + (EN ? " light" : " lamp") }));
    if (g.temp) assign(g.temp, String(20 + (g.temp.length % 7) * 0.6 + 0.3), { friendly_name: EN ? "Temperature" : "Temperature", unit_of_measurement: "°C", device_class: "temperature" });
  }
  for (const u of house.outdoorLamps) for (const e of u.ent) assign(e, "off", { friendly_name: pretty(e) });
  for (const t of house.tv || []) if (t.player && t.player[0]) assign(t.player[0], "off", { friendly_name: t.nameLabel, volume_level: 0.3 });
  for (const e of Object.keys(E.garageDoor)) assign(e, "closed", { friendly_name: "Garage door" });
  for (const o of house.openings) assign(o.ent, "off", { friendly_name: pretty(o.ent) });
  if (E.read) assign(E.read, "locked", { friendly_name: "Exterior door" });
  if (E.car_place) assign(E.car_place, "home", { friendly_name: "Car" });
  if (E.car_choice) assign(E.car_choice, "Uppfarten", { friendly_name: "Bilens plats" });

  for (const c of CAMS) {
    assign(c.image, "idle", { friendly_name: c.name });
    for (const n of c.buttons) assign(`button.${c.id}_${n}`, "unknown", { friendly_name: `${c.name} PTZ` });
    if (c.zoom) assign(`number.${c.id}_zoom`, "0", { friendly_name: c.zoom, min: 0, max: 28, step: 1 });
    for (const n of c.sensors) assign(`binary_sensor.${c.id}_${n}`, c.id === "entren" ? "unavailable" : c.id === "uppfarten" && (n === "person" || n === "rorelse") ? "on" : "off", n === "besokare" ? { friendly_name: `${c.name} ${n}` } : { friendly_name: `${c.name} ${n}`, device_class: "motion" });
  }

  const gates = Object.keys(E.garageDoor);
  const entId = (e) => (/^\$garageport(\d)$/.test(e) ? gates[+e.slice(-1)] : e);
  const ZB = enh.zigbee.map(([id, nameLabel, area, model, ent]) => ({ id, nameLabel, area, model, ent }));
  const ENT = enh.deviceList.map((r) => [entId(r[0]), ...r.slice(1)]);
  const meters = new Set(), prices = new Set(), levels = new Set(), flows = new Map();
  for (const d of ZB) assign(d.ent, "on", { friendly_name: d.nameLabel });
  for (const [ent, , nameLabel, , , st, attr] of ENT) if (st !== null || !S[ent]) {
    const a = Object.assign({ friendly_name: nameLabel }, attr), left = a.$done_in_min; delete a.$done_in_min;   // a machine that is done so many minutes from now
    if (a.$prices) { delete a.$prices; prices.add(ent); a.tomorrow_valid = true; assign(ent, st, a); continue; }   // the hours: byPlace
    if (a.$meter) { delete a.$meter; meters.add(ent); assign(ent, String(Math.round(homeDraw(Date.now()) * 1000)), a); continue; }
    if (a.$flow) { const f = a.$flow; delete a.$flow; if (f === "level") levels.add(ent); else flows.set(ent, f); assign(ent, st, a); continue; }
    assign(ent, left ? new Date(Date.now() + left * 60000).toISOString() : st === null ? "off" : st, a);
  }

  if (P && !opt.dusk && sunDraw(Date.now(), site()) > 0) for (const u of house.outdoorLamps) for (const e of u.ent) S[e].state = "off";   // nobody lights the garden in daylight

  // The meter counts what the measured appliances draw as well, so that no appliance uses more than the whole home.
  for (const e of meters) S[e].state = String(+S[e].state + Object.values(S).filter((s) => s.attributes.device_class === "power" && !meters.has(s.entity_id) && !flows.has(s.entity_id)).reduce((w, s) => w + (+s.state || 0) * (s.attributes.unit_of_measurement === "kW" ? 1000 : 1), 0));

  /** What follows the money and the sun of the home: the price of every hour, the solar panels, the battery and the grid. */
  function byPlace() {
    const now = Date.now(), house = meters.size ? +S[[...meters][0]].state / 1000 : homeDraw(now);
    money = moneyOf(home);
    for (const e of prices) { S[e].state = String(priceIn(money, spotPrice(now))); Object.assign(S[e].attributes, { raw_today: priceDay(0, money), raw_tomorrow: priceDay(1, money), unit_of_measurement: money + "/kWh" }); }
    for (const e of levels) S[e].state = String(stored(now, site()));
    for (const [e, f] of flows) S[e].state = String(Math.round(FLOW[f](now, house, site()) * 1000));
  }
  byPlace();

  const OV = enh.rest || [];
  for (const [ent, st, attr, , , min] of OV) {
    const a = Object.assign({}, attr);
    if (a.$departure_about_min) { Object.assign(a, busAttr(a.$departure_about_min)); delete a.$departure_about_min; }
    assign(ent, st, a);
    if (min != null) S[ent].last_changed = S[ent].last_updated = new Date(Date.now() - min * 60000).toISOString();
  }

  // The weather of an example home and the thermometer outside are those of the season and the hour (demo-weather.js). What somebody has chosen, for a picture or a test, stays.
  const skies = P ? ENT.map((r) => r[0]).filter((e) => e.startsWith("weather.")) : [], outside = new Set(P ? ENT.filter((r) => r[4] === "outdoor" && r[6]?.device_class === "temperature").map((r) => r[0]) : []), chosen = new Set();
  function outdoors() {
    const w = weatherAt(Date.now(), site()), { state, ...rest } = w, all = [];
    for (const e of skies) if (!chosen.has(e)) { S[e] = { ...S[e], state, attributes: { ...S[e].attributes, ...rest, temperature_unit: "°C", wind_speed_unit: "km/h", pressure_unit: "hPa" }, last_updated: new Date().toISOString() }; all.push(e); }
    for (const e of outside) if (!chosen.has(e)) { S[e] = { ...S[e], state: String(w.temperature), attributes: { ...S[e].attributes, unit_of_measurement: "°C" }, last_updated: new Date().toISOString() }; all.push(e); }
    if (home) measure(Object.fromEntries(all.map((e) => [e, S[e]])), null, like());
  }

  if (home) measure(S, null, like());
  outdoors();

  const areas = Object.fromEntries(Object.entries(enh.regions).map(([k, v]) => [k, { area_id: k, name: v }]));
  const devices = {}, entities = {};
  for (const d of ZB) { devices[d.id] = { id: d.id, name: d.nameLabel, area_id: d.area, model_id: d.model, identifiers: [["mqtt", "zigbee2mqtt_0x" + d.id]] }; entities[d.ent] = { entity_id: d.ent, device_id: d.id }; }
  for (const [ent, dv, nameLabel, model, area, , , platform] of ENT) {
    devices[dv] = { id: dv, name: nameLabel, model, area_id: area, identifiers: [["demo", dv]] };
    entities[ent] = { entity_id: ent, device_id: dv, platform };
  }
  for (const [ent, , attr, area, dv] of OV) {
    if (dv && !devices[dv]) devices[dv] = { id: dv, name: dv === "volvo" ? "Volvo XC60" : String(attr.friendly_name || dv).replace(/ (batteri|luftfuktighet|effekt)$/i, ""), area_id: area, identifiers: [["demo", dv]] };
    entities[ent] = { entity_id: ent, device_id: dv || null, area_id: area || null, platform: dv === "volvo" ? "volvo" : "demo" };
  }

  // The network of an example home is worked out from its drawing (demo-network.js).
  let mesh = null;
  if (P && opt.wifi !== "of") {
    const N = wifiOf(P.plan, ENT, enh.regions); mesh = zigbeeOf(P.plan, ENT);
    for (const d of N.devices) devices[d.id] = { id: d.id, name: d.name, model: d.model, area_id: d.area, identifiers: [["demo", d.id]], connections: [["mac", d.mac]] };
    for (const [ent, st, attr, dv] of N.states) { assign(ent, st, attr); entities[ent] = { entity_id: ent, device_id: dv, platform: "demo" }; }
    for (const [dv, m] of N.links) if (devices[dv]) devices[dv].connections = [["mac", m]];
    for (const [dv, ieee] of mesh.ids) devices[dv].identifiers.push(["mqtt", "zigbee2mqtt_" + ieee]);
  }

  // The things of an example home are called what they are in the language of the reader, also when it is changed or its file comes late.
  const named = (o, k) => { const own = o[k]; if (typeof own === "string") Object.defineProperty(o, k, { get: () => say(own), set: (v) => Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true }), enumerable: true, configurable: true }); };
  if (P) for (const d of Object.values(devices)) named(d, "name");
  { const tv = house.roomGroups.find((g) => g.id === "tv"); if (tv) tv.light.forEach((e, i) => { if (S[e]) S[e].attributes.supported_color_modes = i === 0 ? ["color_temp", "rgb"] : i === 1 ? ["color_temp"] : i === 2 ? ["onoff"] : ["brightness"]; }); }

  for (const [ent, st, nameLabel] of P ? [] : [["switch.kaffebryggaren", "off", "Kaffebryggaren"], ["switch.frysen_uttag", "on", "Frysens uttag"], ["fan.koksflakten", "off", "The kitchen fan"], ["cover.koksrullgardin", "open", "Rullgardinen"], ["scene.koket_middag", "unknown", "Middag"]]) {
    assign(ent, st, { friendly_name: nameLabel }); entities[ent] = { entity_id: ent, device_id: null, area_id: Object.keys(house.regions || {}).find((x) => house.regions[x] === "kitchen") || null, platform: "demo" };
  }

  if (opt.wifi !== "of" && !P) {
    const DECO = [
      ["vardagsrummet_deco", "Vardagsrummet", "X60", "02-00-00-00-00-01", "02:00:00:00:00:02", "02:00:00:00:00:03", "", "", null, "0", "0", 22],
      ["deco", "Bedroom", "S7", "02-00-00-00-00-04", "", "", "02:00:00:00:00:02", "02:00:00:00:00:03", ["band2_4", "band5"], 3, 3, 10],
      ["elskapet_deco", "Electrical cabinet", "X60", "02-00-00-00-00-05", "02:00:00:00:00:06", "02:00:00:00:00:07", "02:00:00:00:00:02", "02:00:00:00:00:03", ["band2_4", "band5"], "2", "2", 7],
      ["kontoret_deco", "Kontoret", "X60", "02-00-00-00-00-08", "02:00:00:00:00:09", "02:00:00:00:00:0A", "02:00:00:00:00:06", "02:00:00:00:00:07", ["band2_4"], "2", "0", 15],
      ["deco_2", "Garage", "S7", "02-00-00-00-00-0B", "", "", "02:00:00:00:00:02", "02:00:00:00:00:03", ["band2_4", "band5"], 2, 1, 0],
      ["garden_deco", "garden", "X50-Outdoor", "02-00-00-00-00-0C", "02:00:00:00:00:0D", "02:00:00:00:00:0E", "02:00:00:00:00:0F", "02:00:00:00:00:10", ["band2_4", "band5"], "2", "2", 7]];
    const NAME = Array.from({length: 16}, (_, i) => "Client " + (i + 1));
    const hex = (n) => n.toString(16).padStart(2, "0").toUpperCase();

    const LINKED = [["Dammsugare ekonomidelen", "kontoret_deco", "band2_4", "r1"], ["Chromecast-Ultra kontoret", "kontoret_deco", "band2_4", "m7"],
      ["Outdoor kitchen speaker", "deco", "band2_4", "m6"], ["Uppfarten", "deco", "band5", "c2"], ["Doorbell Reolink", "vardagsrummet_deco", "band2_4", "c1"]];
    let nr = 0;
    const client = (nameLabel, d, band, dv) => {
      const mac = "02-5A-00-00-" + hex(nr >> 8) + "-" + hex(nr & 255); nr++;
      assign("device_tracker." + d[0] + "_klient_" + nr, "home", { source_type: "router", mac, host_name: nameLabel, ui_device_name: nameLabel, friendly_name: nameLabel, connection_type: band, device_type: "client",
        down_kilobytes_per_s: (nr * 7) % 40, up_kilobytes_per_s: (nr * 3) % 9, deco_device: d[1], deco_mac: d[3] });
      if (dv && devices[dv]) devices[dv].connections = [["mac", mac.toLowerCase().replace(/-/g, ":")]];
    };
    for (const d of DECO) {
      const off = opt.wifi === "offline" && d[0] === "deco_2";
      assign("device_tracker." + d[0], off ? "not_home" : "home", { source_type: "router", ip: "192.0.2." + (240 + DECO.indexOf(d)), mac: d[3], bssid_band2_4: d[4], bssid_band5: d[5],
        backhaul_bssid_band2_4: d[6], backhaul_bssid_band5: d[7], connection_type: d[8], device_model: d[2], device_type: "deco", internet_online: !off, master: !d[6],
        signal_band2_4: d[9], signal_band5: d[10], sw_version: "1.6.12 Build 20260513 Rel. 20500", deco_device: d[6] ? "Vardagsrummet" : undefined, deco_mac: d[6] ? DECO[0][3] : undefined, friendly_name: d[1] });
      assign("sensor." + d[0] + "_connected_clients", off ? "unavailable" : String(d[11]), { friendly_name: d[1] + " clients" });
      const custom = LINKED.filter((k) => k[1] === d[0]);
      for (const k of custom) client(k[0], d, k[2], k[3]);
      for (let i = custom.length; i < d[11]; i++) client(NAME[(nr * 5) % NAME.length], d, i % 9 === 8 ? "wired" : i % 3 ? "band2_4" : "band5");
    }
    assign("binary_sensor.vardagsrummet_deco_guest_wifi", "off", { friendly_name: "Guest network" });
    assign("binary_sensor.vardagsrummet_deco_iot_wifi", "on", { friendly_name: "IoT network" });
  }

  let sun = P ? null : [42, 190], snow = false;   // the sun of an example home goes with the clock, until somebody chooses where it is
  const sunNow = sunClock(), sunState = () => { if (sun) return { state: sun[0] > 0 ? "above_horizon" : "below_horizon", attributes: { elevation: sun[0], azimuth: sun[1] } };
    const dusk = opt.dusk && duskAt(home || madeUp || undefined); if (!dusk) return sunNow(Date.now(), site());
    const { next_rising, next_setting, ...attributes } = sunNow(dusk, site()).attributes; return { state: "below_horizon", attributes }; };   // an example that begins at dusk stays there
  const storage = {};
  if (CAMS.length && !(permanent && ls.get("sg_kameror") != null)) storage.sg_kameror = { cameras: Object.fromEntries(CAMS.map((c) => [c.id, { modeKey: c.position, goal: c.aim, height: c.height, fov: c.fov, range: c.range }])) };
  if (P) { const v = permanent ? ls.get("sg_planritning") : undefined; storage.sg_planritning = v !== undefined && v !== null ? v : P.plan; }
  const kept = permanent && ls.get("sg_grannskap") !== undefined; if (around && !kept) storage.sg_grannskap = movedTo(around, own || madeUp);
  if (P && P.systems && !(permanent && ls.get("sg_system") !== undefined)) storage.sg_system = P.systems;
  if (P && P.bus && !(permanent && ls.get("sg_buss") !== undefined)) storage.sg_buss = P.bus;
  if (P && (P.plan.furniture || []).length && !(permanent && ls.get("sg_foremal") != null)) {
    const pts = [...(P.plan.wallList || []).flatMap((w) => [w.a, w.b]), ...(P.plan.room || []).flatMap((r) => r.p)], xs = pts.map((q) => q[0]), zs = pts.map((q) => q[1]);
    const dx = DRAWN_CENTRE[0] - (Math.min(...xs) + Math.max(...xs)) / 2, dz = DRAWN_CENTRE[1] - (Math.min(...zs) + Math.max(...zs)) / 2;
    storage.sg_foremal = Object.fromEntries(P.plan.furniture.map((f, i) => ["fm_demo" + String(i).padStart(3, "0"), { type: f.type, nameLabel: f.name, x: Math.round((f.x + dx) * 100) / 100, z: Math.round((f.z + dz) * 100) / 100, y: f.y || 0, aimDir: f.aimDir || 0, m: f.m, f: f.f, ...(f.entity ? {entity: f.entity} : {}), ...("open" in f ? { open: f.open } : {}) }]));
  }
  const follower = new Map(); let together = null;   // the players that play together while the layer for music is on
  const listener = new Set(); let clock = null;
  const error = (t) => { const e = new Error(t); e.code = t === "Unauthorized" ? "unauthorized" : "unavailable"; return e; };

  function readOut(keyName) {
    if (haError) return Promise.reject(error("The source is not responding (pretend HA is down)"));
    if (!(keyName in storage) && permanent) { const v = ls.get(keyName); if (v !== undefined) storage[keyName] = v; }
    return Promise.resolve(copyOf(storage[keyName] ?? null));
  }
  function writeTo(keyName, varde) {
    if (haError) return Promise.reject(error("The source is not responding (pretend HA is down)"));
    if (guest) return Promise.reject(error("Unauthorized"));
    const fresh = copyOf(varde);
    if (permanent) { try { ls.setStrict(keyName, fresh); } catch (e) { return Promise.reject(e); } }
    storage[keyName] = fresh;
    for (const cb of follower.get(keyName) || []) setTimeout(() => cb(copyOf(storage[keyName])), 0);
    return Promise.resolve();
  }
  function follow(keyName, cb) {
    if (haError) return () => {};
    if (!follower.has(keyName)) follower.set(keyName, new Set());
    follower.get(keyName).add(cb);
    readOut(keyName).then(cb, () => {});
    return () => { const s = follower.get(keyName); if (s) s.delete(cb); };
  }

  function service(dom, t, data) {
    const ids = [].concat((data && data.entity_id) || []);
    for (const id of ids) {
      const s = S[id]; if (!s) continue;
      const before = s.state;
      if (t === "toggle") s.state = s.state === "on" ? "off" : s.state === "off" ? "on" : s.state === "open" ? "closed" : s.state === "closed" ? "open" : s.state;
      if (t === "turn_on") s.state = "on";
      if (t === "turn_off") s.state = "off";
      if (t === "set_value" && data && data.value != null) s.state = String(data.value);
      if (t === "press") s.state = new Date().toISOString();
      if (t === "lock") s.state = "locked";
      if (t === "unlock") s.state = "unlocked";
      if (t === "open_cover") s.state = "open";
      if (t === "close_cover") s.state = "closed";
      if (dom === "climate" && data) {
        const a = s.attributes; if (data.temperature != null) a.temperature = data.temperature;
        if (t === "set_hvac_mode" && data.hvac_mode) s.state = data.hvac_mode;
        if (a.hvac_action) a.hvac_action = s.state === "off" ? "off" : a.temperature > a.current_temperature ? "heating" : "idle";
      }
      if (dom === "fan" && data && data.percentage != null) { s.attributes.percentage = data.percentage; s.state = data.percentage > 0 ? "on" : "off"; }
      if (dom === "media_player") {
        const a = s.attributes, x = data || {};
        if (t === "media_play") s.state = "playing"; if (t === "media_pause" || t === "media_stop") s.state = "paused";
        if (t === "media_next_track" || t === "media_previous_track") { a.media_title = (t === "media_next_track" ? "Next song " : "Previous song ") + new Date().toLocaleTimeString("sv-SE"); s.state = "playing"; }
        if (t === "volume_set" && x.volume_level != null) a.volume_level = x.volume_level;
        if (t === "volume_up" || t === "volume_down") a.volume_level = Math.max(0, Math.min(1, Math.round(((a.volume_level || 0) + (t === "volume_up" ? 0.05 : -0.05)) * 100) / 100));
        if (t === "volume_mute") a.is_volume_muted = !!x.is_volume_muted;
        s.last_updated = new Date().toISOString();
      }
      if (s.state === "on" && dom === "light") {
        const a = s.attributes, x = data || {}; a.brightness = x.brightness != null ? x.brightness : x.brightness_pct != null ? Math.round(x.brightness_pct * 2.55) : a.brightness || 200;
        if (x.color_temp_kelvin) { a.color_temp_kelvin = x.color_temp_kelvin; a.color_mode = "color_temp"; delete a.rgb_color; }
        if (x.rgb_color) { a.rgb_color = x.rgb_color; a.color_mode = "rgb"; }
        if (t === "turn_on") s.last_updated = new Date().toISOString();
      }
      if (s.state !== before) s.last_changed = s.last_updated = new Date().toISOString();
    }
    changed();
  }

  function fro(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
  function periods(id, day0, dc) {
    const r = fro(id + "|" + new Date(day0).toDateString()), h = (x) => day0 + x * 3600e3, d = id.split(".")[0], out = [];
    const g = house.roomGroups.find((q) => q.light.includes(id)), weekend = [0, 6].includes(new Date(day0).getDay());
    if (d === "light") {
      const n = g ? g.id : id, rg = fro(n + "|" + new Date(day0).toDateString());
      if (g) { if (rg() < 0.7) out.push([h(6.6 + rg() * 0.5), h(7.6 + rg() * 0.4), "on"]); out.push([h(15.5 + rg() * 3), h(21 + rg() * 2.2), "on"]); }
      else if (house.outdoorLamps.some((u) => u.ent.includes(id))) out.push([h(15 + r() * 0.3), h(23), "on"]);
    } else if (d === "binary_sensor" && ["motion", "occupancy", "presence"].includes(dc)) {
      for (let t = 6.8 + r(); t < 22.5; t += 0.4 + r() * 1.4) out.push([h(t), h(t + 0.03 + r() * 0.1), "on"]);
    } else if (d === "binary_sensor" && ["door", "opening"].includes(dc)) {
      for (const t of [7.45, 12 + r() * 3, 16.9 + r() * 0.3]) out.push([h(t), h(t + 0.02 + r() * 0.06), "on"]);
    } else if (d === "binary_sensor" && dc === "window") {
      if (r() < 0.25) { const t = 9 + r() * 8; out.push([h(t), h(t + 0.3 + r()), "on"]); }
    } else if (d === "lock") {
      if (!weekend) out.push([h(7.4), h(7.48), "unlocked"]);
      out.push([h(16.85 + r() * 0.2), h(17.1), "unlocked"]);
    } else if (d === "cover") {
      if (!weekend) out.push([h(7.45), h(7.52), "open"]);
      out.push([h(16.9), h(17.0 + r() * 0.1), "open"]);
      if (id === gates[0] && new Date(day0).getDate() % 3 === 0) out.push([h(2.23), h(2.31), "open"]);
    } else if (d === "person") {
      if (!weekend) out.push([h(7.5 + r() * 0.2), h(16.4 + r() * 0.8), id.includes("anna") ? "Arbete" : "not_home"]);
      else if (r() < 0.6) { const t = 10 + r() * 4; out.push([h(t), h(t + 1 + r() * 3), "not_home"]); }
    } else if (d === "vacuum") out.push([h(10 + r()), h(11.2 + r() * 0.4), "cleaning"]);
    return out;
  }
  const IDLE = { light: "off", binary_sensor: "off", lock: "locked", cover: "closed", person: "home", vacuum: "docked" };
  const ownHistoryLog = new Map(); let walked = [];   // the sensors somebody walks past while the layer for it is on
  function historyLog(m) {
    const from = Date.parse(m.start_time), to = m.end_time ? Math.min(Date.parse(m.end_time), Date.now()) : Date.now(), attr = m.no_attributes === false, out = {};
    const sek = (t) => t / 1000;
    for (const id of m.entity_ids || []) {
      if (ownHistoryLog.has(id)) { out[id] = ownHistoryLog.get(id).filter((r) => r.lu * 1000 >= from && r.lu * 1000 <= to); continue; }
      const s = S[id]; if (!s) continue;
      if (id === "sensor.bus_departures_demo") {
        const l = []; for (let t = Math.ceil(from / 1200e3) * 1200e3; t <= to + 1200e3; t += 1200e3) {
          const a = busAttr((t - Date.now()) / 60000); const u = Math.max(from, t - 1200e3); if (u <= to) l.push({ s: "20", a, lu: sek(u) }); }
        out[id] = l.length ? l : [{ s: s.state, a: s.attributes, lu: sek(from) }]; continue;
      }
      if (skies.includes(id) || outside.has(id)) {   // hour by hour, up to what is shown now
        const sky = skies.includes(id), l = [], shown = (t) => { const { state, ...a } = weatherAt(t, site()), x = { attributes: { ...s.attributes, ...(sky ? { ...a, temperature_unit: "°C", wind_speed_unit: "km/h", pressure_unit: "hPa" } : { unit_of_measurement: "°C" }) }, entity_id: id, state: sky ? state : String(a.temperature) }; if (home) measure({ x }, null, like()); return Object.assign({ s: x.state, lu: sek(Math.max(from, t)) }, attr ? { a: x.attributes } : {}); };
        for (let t = Math.floor(from / 3600e3) * 3600e3; t <= to; t += 3600e3) l.push(shown(t));
        if (chosen.has(id) && l.length) Object.assign(l[l.length - 1], { s: s.state }, attr ? { a: s.attributes } : {});
        out[id] = l; continue;
      }
      if (id.startsWith("weather.")) {
        const now = Number(s.attributes.temperature), cold = !(toC(now, s.attributes.temperature_unit) > 3), t = (c) => degrees(like(), c), wind_speed = weatherWindOf(like(), 12), l = [], DAY = [[0, "cloudy"], [5, cold ? "snowy" : "rainy"], [8, "partlycloudy"], [12, "rainy"], [15, "cloudy"], [20, "clear-night"]];
        for (let day = new Date(from); day.getTime() < to + 86400e3; day.setDate(day.getDate() + 1)) {
          const d0 = new Date(day); d0.setHours(0, 0, 0, 0);
          for (const [h, st] of DAY) { const at = d0.getTime() + h * 3600e3; if (at <= to) l.push({ s: st, a: attr ? { temperature: st === "snowy" ? t(-4) : cold ? t(2) : now, wind_speed } : undefined, lu: sek(Math.max(from, at)) }); }
        }
        l.sort((x, y) => x.lu - y.lu); const u = l.filter((e, i) => i === l.length - 1 || l[i + 1].lu > e.lu);
        out[id] = u.length ? u : [{ s: s.state, lu: sek(from) }]; continue;
      }
      if (id.startsWith("device_tracker.")) {
        const a = s.attributes, DEVIATION = [];
        if (id === "device_tracker.deco_2") DEVIATION.push([3, 3 + 40 / 60, { s: "not_home", a: { internet_online: false } }], [13, 15, { a: { signal_band2_4: 1, signal_band5: 1 } }]);
        if (a.host_name === "Chromecast-Ultra kontoret") DEVIATION.push([9, 10.5, { a: { deco_device: "Electrical cabinet", deco_mac: "02-00-00-00-00-05" } }]);
        const gr = [from];
        for (let day = new Date(from); day.getTime() < to + 86400e3; day.setDate(day.getDate() + 1)) { const d0 = new Date(day); d0.setHours(0, 0, 0, 0); for (const [h0, h1] of DEVIATION) gr.push(d0.getTime() + h0 * 3600e3, d0.getTime() + h1 * 3600e3); }
        const modeKey = (t) => { const h = (t - new Date(t).setHours(0, 0, 0, 0)) / 3600e3, v = DEVIATION.find(([h0, h1]) => h >= h0 && h < h1); return v ? v[2] : {}; };
        const l = [...new Set(gr)].filter((t) => t >= from && t <= to).sort((x, y) => x - y).map((t) => { const v = modeKey(t); return Object.assign({ s: v.s || s.state, lu: sek(t) }, attr ? { a: Object.assign({}, a, v.a || {}) } : {}); });
        out[id] = l.filter((e, i) => i === 0 || JSON.stringify([e.s, e.a]) !== JSON.stringify([l[i - 1].s, l[i - 1].a])); continue;
      }
      const d = id.split(".")[0], idle = IDLE[d]; if (!idle) { out[id] = [{ s: s.state, lu: sek(from) }]; continue; }
      const p = [];
      for (let day = new Date(from); day.getTime() < to; day.setDate(day.getDate() + 1)) { const d0 = new Date(day); d0.setHours(0, 0, 0, 0); p.push(...periods(id, d0.getTime(), s.attributes.device_class)); day = d0; }
      p.sort((a, b) => a[0] - b[0]);
      const a0 = (st) => (attr && d === "light" ? { a: st === "on" ? { brightness: 150 + Math.round(fro(id)() * 100) } : {} } : {});
      const start = p.find(([a, b]) => a <= from && b > from);
      const l = [Object.assign({ s: start ? start[2] : idle, lu: sek(from) }, a0(start ? start[2] : idle))];
      for (const [a, b, st] of p) {
        if (a > from && a < to) l.push(Object.assign({ s: st, lu: sek(a) }, a0(st)));
        if (b > from && b < to && b > a) l.push(Object.assign({ s: idle, lu: sek(b) }, a0(idle)));
      }
      out[id] = l;
    }
    return out;
  }

  const STAT_BASE = [["badrum", 24.8, 0], ["laundry", 24.0, 0], ["hallen", 23.2, 0], ["kids", 22.1, 0.2], ["koket", 22.0, 0.2], ["kontoret", 21.0, 0.3],
    ["relax", 20.8, 0.4], ["sovrum", 20.6, 0.3], ["vardagsrum", 20.3, 0.8], ["sauna", 22.5, 0], ["garaget", 8.5, 0]];
  function statistics(m) {
    const out = {}, t0 = Math.floor(Date.parse(m.start_time) / 3600e3) * 3600e3, end = Date.now() - 3600e3;
    for (const id of m.statistic_ids || []) {
      if (meters.has(id) || flows.has(id)) {   // in kW, as it is asked for; the hour that is not over is there in the short statistics
        const short = m.period === "5minute", step = short ? 300e3 : 3600e3, l = [], by = (m.units || {}).power === "kW" ? 1 : 1000, till = m.end_time ? Math.min(Date.parse(m.end_time), Date.now()) : Date.now();
        for (let t = Math.floor(Date.parse(m.start_time) / step) * step; t + step <= till; t += step) { const v = (flows.has(id) ? FLOW[flows.get(id)](t + step / 2, homeDraw(t), site()) : homeDraw(t)) * by, r = Math.abs(v); l.push({ start: t, end: t + step, mean: v, min: v - r * 0.4, max: v + r * 0.5 }); }
        out[id] = l; continue;
      }
      if (prices.has(id)) {
        const l = []; for (let t = t0; t <= end; t += 3600e3) { const v = priceIn(money, spotPrice(t)); l.push({ start: t, end: t + 3600e3, mean: v, min: v, max: v }); }
        out[id] = l; continue;
      }
      if (outside.has(id)) {
        const hot = ((m.units || {}).temperature || S[id].attributes.unit_of_measurement) === "°F", of = (t) => { const c = weatherAt(t, site()).temperature; return Math.round((hot ? c * 1.8 + 32 : c) * 100) / 100; };
        const l = []; for (let t = t0; t <= end; t += 3600e3) { const v = [of(t), of(t + 1800e3), of(t + 3599e3)]; l.push({ start: t, end: t + 3600e3, mean: v[1], min: Math.min(...v), max: Math.max(...v) }); }
        out[id] = l; continue;
      }
      const sk = /luftfuktighet|humidity/.test(id) ? [46, 14] : /co2|koldioxid/.test(id) ? [640, 700] : null;
      const b = sk ? ["", sk[0], 0] : STAT_BASE.find(([k]) => id.includes(k)); if (!b) continue;
      const [, base, night] = b, l = [], hot = !sk && ((m.units || {}).temperature || S[id]?.attributes.unit_of_measurement) === "°F", shown = (c) => Math.round((hot ? fromC({ config: { unit_system: { temperature: "°F" } } }, c) : c) * 100) / 100;
      let fro = 0; for (const c of id) fro = (fro * 31 + c.charCodeAt(0)) % 9973;
      for (let t = t0; t <= end; t += 3600e3) {
        const h = new Date(t).getHours(), noise = Math.sin((t / 3600e3 + fro) * 1.7) * 0.15 + Math.sin(t / 86400e3 + fro) * 0.25;
        const mean = sk ? base + sk[1] * (0.35 * Math.sin((h - 9) / 24 * 2 * Math.PI) + noise) : base + 0.35 * Math.sin((h - 9) / 24 * 2 * Math.PI) - (h < 6 ? night : 0) + noise;
        l.push({ start: t, end: t + 3600e3, mean: shown(mean), min: shown(mean - 0.2), max: shown(mean + 0.2) });
      }
      out[id] = l;
    }
    return out;
  }

  const user = { id: guest ? "demo-gast" : "demo-admin", name: guest ? "Guest (demo)" : "Demo", is_admin: !guest };
  const connection = {
    subscribeMessage(cb, msg) {
      if (msg && msg.type === "frontend/subscribe_system_data") {
        if (haError) return Promise.reject(error("The source is not responding"));
        const of = follow(msg.key, (v) => cb({ value: v }));
        return Promise.resolve(of);
      }
      return Promise.reject(needsHA(msg && msg.type));
    },
  };
  const serviceReply = new Map([["roborock.get_vacuum_current_position", () => ({ "vacuum.saros_10r": { x: 26410, y: 25650 } })]]);
  let area, areaWeather;
  const skyHere = () => S["weather.smhi_home"] || S[skies[0]];
  async function callWS(m) {
    if (m.type === "windowlit/area_photo") return { exists:false };
    if (m.type === "windowlit/area_map") {
      if (m.only_whether) return { exists:true, detail:true };
      area ||= await import("../fn/demo-area.js");
    }
    if (area && /^windowlit\/area_(map|rain|rain_home|lightning)$/.test(m.type))
      return area.answer(m, site(), skyHere()?.state || areaWeather || weatherAt(Date.now(), site()).state);
    if (!area && m.type === "windowlit/area_rain_home") return { source:null, rain:[] };

    if (m.type === "windowlit/data_info") { const pk = new URLSearchParams(location.search).get("pack"); return pk ? { url: new URL("./", location.href).href, files: { ["lang/" + pk + ".json"]: 1 } } : { url: "", files: {} }; }
    if (m.type === "frontend/get_system_data") return { value: await readOut(m.key) };
    if (m.type === "history/history_during_period") { if (haError) throw error("The source is not responding (pretend HA is down)"); return historyLog(m); }
    if (m.type === "frontend/set_system_data") { await writeTo(m.key, m.value); return null; }
    if (m.type === "recorder/statistics_during_period") { if (haError) throw error("The source is not responding (pretend HA is down)"); return statistics(m); }

    if (m.type === "auth/sign_path") { const u = media.get(String(m.path).split("/").pop()); if (!u) throw error("The file does not exist"); return { path: u }; }
    if (m.type === "media_source/local_source/remove") { if (guest) throw error("Admin only"); const n = String(m.media_content_id).split("/").pop(); media.delete(n); ls.remove("media_" + n); return null; }

    const asks = m.type === "call_service" && m.return_response ? m.domain + "." + m.service : "";
    if (asks === "weather.get_forecasts") {
      const asked = [].concat(m.target?.entity_id || m.service_data?.entity_id || []).filter((e) => skies.includes(e)), c = (x) => degrees(like(), x);
      if (asked.length) return { context: { id: "demo" }, response: Object.fromEntries(asked.map((e) => [e, { forecast: forecastFrom(Date.now(), site(), m.service_data?.type).map((f) => ({ ...f, temperature: c(f.temperature), ...(f.templow != null ? { templow: c(f.templow) } : {}), wind_speed: weatherWindOf(like(), f.wind_speed) })) }])) };
    }
    if (serviceReply.has(asks)) return { context: { id: "demo" }, response: serviceReply.get(asks)(m) };
    throw needsHA(m.type);
  }

  const media = new Map();
  for (const k of ls.alla()) if (k.startsWith(ls.P + "media_")) { const n = k.slice((ls.P + "media_").length), v = ls.get("media_" + n); if (v) media.set(n, v); }
  async function fetchWithAuth(url, opt = {}) {
    const reply = (status, j) => new Response(JSON.stringify(j), { status, headers: { "Content-Type": "application/json" } });
    if (!/\/api\/media_source\/local_source\/upload$/.test(url) || opt.method !== "POST") return reply(404, { message: needsHA(url).message });
    if (guest) return reply(401, { message: "Unauthorized" });
    const fil = opt.body && opt.body.get("file"), folder = opt.body && opt.body.get("media_content_id");
    if (!fil || !folder) return reply(400, { message: "no file" });
    const u = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(fil); });
    if (permanent) ls.setStrict("media_" + fil.name, u);   // a picture that is gone when the page is loaded again must not look saved
    media.set(fil.name, u);
    return reply(200, { media_content_id: folder + "/" + fil.name });
  }

  function buildHass() {
    const states = copyOf(S); if (P) for (const s of Object.values(states)) named(s.attributes, "friendly_name");
    const config = configOf(home, madeUp);
    states[E.sun] = { entity_id: E.sun, ...sunState() };
    if (E.snow) states[E.snow] = { entity_id: E.snow, state: snow ? "on" : "off", attributes: {} };
    return { states, user, areas, devices, entities, callWS, connection, fetchWithAuth, language: opt.language || "sv", demo: true, areaPlace:site(), areaFlights:() => area?.flights(site()), ...(config ? { config } : {}),
      callService: (dom, t, data) => { service(dom, t, data); return Promise.resolve(); } };
  }
  let hass = buildHass();
  function changed() { hass = buildHass(); for (const cb of listener) try { cb(hass); } catch (e) { console.error("the demo source:", e); } }

  return {
    type: "demo",
    get hass() { return hass; },
    readOut, writeTo, follow,

    networkMapDelay: 1200,
    get coordinatorArea() { return mesh && mesh.area; },   // an example home knows where its adapter is, Home Assistant does not
    networkMap() {
      if (haError) return Promise.reject(error("The source is not responding"));
      if (guest) return Promise.reject(error("Admin only"));
      if (mesh) return new Promise((done) => setTimeout(() => done(copyOf(mesh.map)), this.networkMapDelay));
      const K = "0x00", type = { a1: "Router", a5: "Router" };
      const nodes = [{ ieeeAddr: K, type: "Coordinator", friendlyName: "Coordinator" }, ...ZB.map((d) => ({ ieeeAddr: "0x" + d.id, type: type[d.id] || "EndDevice", friendlyName: d.nameLabel }))];

      const L = [[K, "0xa1", 200, 2], ["0xa1", K, 190, 2], [K, "0xa5", 140, 2], ["0xa5", K, 150, 2], ["0xa1", "0xa5", 90, 2], ["0xa5", "0xa1", 85, 2],
        ["0xa1", "0xa2", 110, 0], ["0xa2", "0xa1", 115, 1], [K, "0xa3", 38, 0], ["0xa5", "0xa4", 55, 0], ["0xa1", "0xa6", 130, 0], ["0xa6", "0xa1", 128, 1]];
      const links = L.map(([s, t, lqi, relationship]) => ({ source: { ieeeAddr: s }, target: { ieeeAddr: t }, lqi, linkquality: lqi, relationship }));
      return new Promise((done) => setTimeout(() => done({ nodes, links }), this.networkMapDelay));
    },
    canWriteTo: () => !guest && !haError,

    house, S, gates, zigbee: ZB, deviceList: ENT,
    assign(id, state, attributes) { chosen.add(id); if (S[id] && attributes === undefined) S[id].state = state; else assign(id, state, attributes || {}); },
    assignHistoryLog(id, rows) { ownHistoryLog.set(id, rows); },
    assignServiceReply(nameLabel, fn) { serviceReply.set(nameLabel, fn); },
    /** What flies past now. The layer (fn/aircraft.js) tells it while somebody looks, and nothing moves otherwise. */
    aircraft(of) { const s = P && P.aircraft && S[P.aircraft.sensor]; if (!s) return; const list = of(P.aircraft.flights); s.state = String(list.length); s.attributes.flights = list; s.last_changed = s.last_updated = new Date().toISOString(); changed(); },
    /** Two players of the example home play the same in a group while somebody looks at the layer (fn/music-trails.js), and are as they were afterwards. What somebody did with one meanwhile stays. */
    music(on) {
      if (!P || on === !!together) return; const ids = Object.keys(S).filter((id) => id.startsWith("media_player.")).sort((a, b) => (S[b].state === "playing") - (S[a].state === "playing")).slice(0, 2); if (ids.length < 2) return;
      if (on) { together = ids.map((id) => [id, S[id].state, S[id].attributes]); for (const id of ids) { S[id].state = "playing"; S[id].attributes = { volume_level: 0.4, ...S[id].attributes, group_members: [...ids] }; } }
      else { for (const [id, state, attributes] of together) { if (S[id].state === "playing") S[id].state = state; const now = S[id].attributes; S[id].attributes = { ...now }; for (const k of ["group_members", "volume_level"]) if (k === "group_members" || (!(k in attributes) && now[k] === 0.4)) delete S[id].attributes[k]; } together = null; }
      for (const id of ids) S[id].last_changed = S[id].last_updated = new Date().toISOString(); changed();
    },
    /** Somebody walks past these sensors of the example home, one after another, while the layer (fn/motion-trail.js) is on. Only the history says it, and null takes it away. */
    walk(ids) {
      for (const id of walked) ownHistoryLog.delete(id); walked = P && ids ? ids.filter((id) => S[id] && !ownHistoryLog.has(id)) : []; const at = (min) => (Date.now() - min * 6e4) / 1000;
      walked.forEach((id, i) => { const min = 2 * (walked.length - i); ownHistoryLog.set(id, [{ s: "off", lu: at(60) }, { s: "on", lu: at(min) }, { s: "off", lu: at(min - 0.5) }]); });
    },
    assignSun(el, az) { sun = [el, az]; },
    assignSnow(v) { snow = !!v; },

    assignBus(o) { const b = S["sensor.bus_departures_demo"]; if (b) { Object.assign(b.attributes, busAttr(o.about || [7], o)); b.state = String((o.about || [7])[0]); } },
    assignWeather(state, attr) { const w = skyHere(); if (!w && state) areaWeather = state; if (w) { chosen.add(w.entity_id); if (state) w.state = state; Object.assign(w.attributes, attr || {}); } },
    changed,
    /** The home of the person has got other measures, other money or another place. */
    measures(next) {
      const before = like(); if (!next || JSON.stringify(configOf(next, madeUp)) === JSON.stringify(configOf(home, madeUp))) return;
      home = next; own = placeOf(home); measure(S, before, like()); byPlace(); outdoors(); if (around && !kept) storage.sg_grannskap = movedTo(around, own || madeUp); changed();
    },
    /** While somebody listens the sun, the weather and the electricity go on with the clock. */
    listen(cb) {
      listener.add(cb);
      if (P && !clock) { clock = setInterval(() => { byPlace(); outdoors(); changed(); }, 5 * 60e3); clock.unref?.(); }
      return () => { listener.delete(cb); if (!listener.size) { clearInterval(clock); clock = null; } };
    },
    storage,
    clearStorage() { for (const k of Object.keys(storage)) delete storage[k]; for (const k of ls.alla()) try { localStorage.removeItem(k); } catch (e) {} },
  };
}
