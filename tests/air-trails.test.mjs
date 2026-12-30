// The layer "Warmth and air" (fn/air-paths.js, fn/air-trails.js): which way warm air goes between the rooms of the example homes, what is drawn, and the same in words. What is not known is never told as known.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
class El {
  constructor() { this.html = ""; this.kids = []; this.dataset = {}; this.style = {}; this.on = {}; }
  set innerHTML(v) { this.html = v; } get innerHTML() { return this.html; }
  setAttribute() {} append(...x) { this.kids.push(...x); } addEventListener(n, f) { this.on[n] = f; } contains() { return true; } querySelectorAll() { return []; } getContext() { return null; }
}
globalThis.document = { createElement: () => new El(), hidden: false };
const web = "../custom_components/windowlit/www/windowlit/", at = (f) => import(web + f), { THREE } = await at("overview.js"), { demoSource } = await at("datasource/demo.js"), { buildHouseEverything, readPlan } = await at("fn/planbuild.js");
const { airNow, waysOf, stairsOf, fansOf, LEAST } = await at("fn/air-paths.js"), { default: AirTrails, MOST, widthOf, wordsOf } = await at("fn/air-trails.js"), { FLOW_MS } = await at("fn/network-visual.js");
const HOMES = ["show-home", "villa-1-storey", "flat-2-rooms", "flat-two-levels", "studio-stairs"], fresh = (v) => JSON.parse(JSON.stringify(v)), raw = Object.fromEntries(HOMES.map((n) => [n, JSON.parse(readFileSync(new URL(`${web}demo_homes/${n}.json`, import.meta.url), "utf8"))]));

/** An example home as the card has it. change(plan): before it is built. temps: { room: °C, or a whole state }, every other room keeps its own; only: no other room has one. */
const models = new Map();
async function built(name, plan) {
  const key = JSON.stringify([name, plan]);
  if (!models.has(key)) {
    const source = await demoSource({ plan: fresh(plan), planName: name, language: "en", permanent: false });
    const data = await buildHouseEverything(await readPlan(plan), {});
    models.set(key, { source, data });
  }
  const { source, data } = models.get(key);
  return { s: source, d: structuredClone(data) };
}
async function home(name, { change, temps = {}, only = false, states = {}, items = {}, unit = "°C", outside } = {}) {
  const plan = fresh(raw[name]); if (change) change(plan); const { s, d } = await built(name, plan); d.regions = structuredClone(s.house.regions);
  const S = Object.fromEntries(Object.entries(s.hass.states).map(([id, x]) => [id, { ...x, attributes: { ...x.attributes } }]));
  for (const g of d.roomGroups) {
    g.temp = (s.house.roomGroups.find((q) => q.id === g.id) || {}).temp || "sensor.t_" + g.id; const t = temps[g.id];
    if (only && t === undefined) delete S[g.temp]; else if (t !== undefined) S[g.temp] = typeof t === "object" ? t : warm(t, unit);
  }
  if (outside !== undefined) S["weather.demo_home"] = { entity_id: "weather.demo_home", state: "cloudy", attributes: { temperature: outside, temperature_unit: "°C" }, last_updated: new Date().toISOString() };
  Object.assign(S, states); const h = { language: "en", states: S, entities: s.hass.entities, devices: s.hass.devices, areas: s.hass.areas, config: { unit_system: { temperature: unit } } };
  return { _data: d, _hass: h, _fmStorage: { ...(await s.readOut("sg_foremal")), ...items }, _entRoom: (id) => { const e = h.entities[id] || {}; return d.regions[e.area_id || (h.devices[e.device_id] || {}).area_id] || null; }, _doorType: {} };
}
const warm = (c, unit = "°C", ago = 0) => ({ state: String(unit === "°F" ? Math.round((c * 1.8 + 32) * 100) / 100 : c), attributes: { device_class: "temperature", unit_of_measurement: unit }, last_updated: new Date(Date.now() - ago).toISOString() });
const on = (state, more = {}) => ({ state, attributes: { friendly_name: "Sensor", ...more }, last_updated: new Date().toISOString() });
const said = (r) => r.ways.map((x) => `${x.a ? x.a.id : "out"}>${x.b ? x.b.id : "out"} ${x.diff}${x.sure ? "" : "?"}`), now = (k) => airNow(k, k._hass), door = (id, ent) => (p) => { p.openings.find((o) => o.id === id).ent = ent; };

// ---------- the ways out of the model ----------
test("the doors between two rooms are found in every example home, and each one once", async () => {
  for (const [n, doors, gaps] of [["show-home", 10, 1], ["villa-1-storey", 6, 0], ["flat-2-rooms", 3, 0], ["flat-two-levels", 0, 0], ["studio-stairs", 1, 0]]) {
    const w = waysOf(await home(n)), inner = w.filter((x) => x.b); assert.deepEqual([inner.filter((x) => x.kind === "door").length, inner.filter((x) => x.kind === "gap").length], [doors, gaps], n);
    for (const x of w) assert.ok(Math.abs(Math.hypot(...x.n) - 1) < 1e-6 && x.half > 0.25, n);
  }
});
test("an arrow points from the room it says to the room it says, through the opening", async () => {
  const { roomAt } = await at("fn/room-at.js");
  for (const n of HOMES) { const k = await home(n), d = k._data; for (const w of waysOf(k)) for (const [r, s] of [[w.a, -1], [w.b, 1]]) { const q = roomAt(d.room.filter((x) => !x.outdoor), w.at[0] + w.n[0] * 0.5 * s, w.at[2] + w.n[1] * 0.5 * s, { y: w.at[1] }); if (r) assert.equal(q?.id, r.id, n + " " + w.names); else assert.ok(!q || q.id !== w.a.id, n + " " + w.names); } }
});
test("two rooms without a wall between them are one way that is always open, and a passage without a door too", async () => {
  const k = await home("show-home", { temps: { kitchen: 24, living_room: 20 }, only: true }); assert.deepEqual(said(now(k)), ["kitchen>living_room 4"]); assert.equal(waysOf(k).find((w) => w.kind === "gap").sure, true);
  const p = await home("show-home", { change: (q) => { q.openings.find((o) => o.id === "d_off").passage = "wall"; }, temps: { hall: 20, office: 23 }, only: true }); assert.deepEqual(said(now(p)), ["office>hall 3"]);
  const wall = await home("villa-1-storey", { temps: { bedroom: 25, children_room: 18 }, only: true }); assert.deepEqual([said(now(wall)), now(wall).why], [[], "thermometers"]);   // they lie side by side, with a wall
});
test("a house on the slant has its doors where they are", async () => {
  const turn = ([x, z]) => [x * 0.8 - z * 0.6, x * 0.6 + z * 0.8], k = await home("flat-2-rooms", { change: (p) => { for (const w of p.wallList) { w.a = turn(w.a); w.b = turn(w.b); } for (const r of p.room) r.p = r.p.map(turn); }, temps: { bathroom: 24, hall: 20 }, only: true });
  assert.equal(waysOf(k).filter((w) => w.b).length, 3); const [x] = now(k).ways, a = x.to.clone().sub(x.from).normalize(); assert.deepEqual([said(now(k)), Math.abs(a.x).toFixed(2), Math.abs(a.z).toFixed(2)], [["bathroom>hall 4?"], "0.80", "0.60"]);
});
test("a ready-made model without doors in its data: a narrow opening is not said to be open, a wide one is", () => {
  const box = (n, x0, x1, z0, z1) => ({ n, d: [{ m: "wall", p: [x0, 0, z0, x1, 0, z0, x1, 250, z0, x0, 250, z0, x0, 0, z1, x1, 0, z1, x1, 250, z1, x0, 250, z1], i: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2] }] });
  const make = (from, to) => ({ _data: { material: {}, room: [{ id: "a", nameLabel: "A", box: [0, 0, 4, 4] }, { id: "b", nameLabel: "B", box: [4, 0, 8, 4] }], roomGroups: [{ id: "a", room: ["a"], temp: "sensor.a" }, { id: "b", room: ["b"], temp: "sensor.b" }], object: [box("wall_1", 395, 405, 0, from), box("wall_2", 395, 405, to, 400)] } });
  const h = { states: { "sensor.a": warm(23), "sensor.b": warm(20) }, config: {} }; assert.deepEqual(said(airNow(make(100, 200), h)), ["a>b 3?"]); assert.deepEqual(said(airNow(make(100, 300), h)), ["a>b 3"]); assert.deepEqual(said(airNow(make(200, 200), h)), []);
});

// ---------- how warm it is ----------
test("the example homes: the greatest difference first, and nobody knows if their doors are open", async () => {
  assert.deepEqual(said(now(await home("show-home"))), ["laundry>garage 6.3?", "bathroom>landing 2.1?", "living_room>hall 1.2?", "landing>bedroom 1.1?", "teen_room>landing 1?"]);
  assert.deepEqual(said(now(await home("villa-1-storey"))), ["bathroom>bedroom 2.9?", "bathroom>hall 1.9?", "kitchen>hall 1.5?"]);
  assert.deepEqual(said(now(await home("flat-2-rooms"))), ["bathroom>hall 1.7?", "living_room_kitchen>hall 1.1?"]);
  assert.deepEqual([now(await home("flat-two-levels")).why, now(await home("studio-stairs")).why], ["even", "thermometers"]);
});
test("under one degree there is no arrow, at one there is", async () => {
  assert.equal(LEAST, 1); for (const [t, n] of [[20.9, 0], [20.99, 0], [21, 1], [19, 1], [19.01, 0]]) assert.equal(now(await home("flat-2-rooms", { temps: { hall: 20, bathroom: t }, only: true })).ways.length, n, String(t));
});
test("a home in °F: the limit is one degree Celsius, and the words are in °F", async () => {
  const less = await home("flat-2-rooms", { temps: { hall: 20, bathroom: 20.9 }, only: true, unit: "°F" }); assert.equal(now(less).ways.length, 0);   // 1.6 °F
  const k = await home("flat-2-rooms", { temps: { hall: 20, bathroom: 22 }, only: true, unit: "°F" }); assert.deepEqual(said(now(k)), ["bathroom>hall 2?"]); assert.equal(wordsOf(k._hass, now(k).ways[0])[1].replace(",", "."), "3.6° difference · not known if the door is open");
  const mixed = await home("flat-2-rooms", { temps: { hall: warm(20, "°F"), bathroom: warm(22, "°C") }, only: true }); assert.deepEqual(said(now(mixed)), ["bathroom>hall 2?"]);
});
test("all rooms as warm: no arrow in any home, and the panel says why", async () => {
  for (const n of HOMES.slice(0, 4)) { const k = await home(n, { temps: Object.fromEntries((raw[n].room || []).map((r) => [r.id, 21])), outside: 21 }), r = now(k); assert.deepEqual([r.ways, r.why], [[], "even"], n); }
});
test("a sauna and a garage: the arrow is never wider than 9 px, and a sauna that shares its thermometer says nothing about the room outside", async () => {
  const k = await home("villa-1-storey", { change: (p) => { p.room.find((r) => r.id === "bathroom").nameLabel = "Sauna"; }, temps: { bathroom: 82, hall: 21, living_room: 20, kitchen: 20 }, only: true }), [x] = now(k).ways; assert.deepEqual([said(now(k)), widthOf(x)], [["bathroom>living_room 62?", "bathroom>hall 61?", "hall>kitchen 1?"], 9]); assert.equal(widthOf({ kind: "door", diff: 1 }), 3);
  const d = k._data, one = d.roomGroups.find((g) => g.id === "bathroom"); one.room.push("living_room"); d.roomGroups.splice(d.roomGroups.findIndex((g) => g.id === "living_room"), 1); k._hass.states[one.temp] = warm(82);
  assert.deepEqual(said(now(k)), ["bathroom>hall 61?", "hall>kitchen 1?"]);   // and not 82 degrees from the living room to the kitchen: it stands in the same group as the sauna
  const g = await home("show-home", { temps: { garage: 5, laundry: 21 }, only: true }); assert.deepEqual(said(now(g)), ["laundry>garage 16?"]);
});
test("a thermometer that has gone silent, or never was, gives no arrow", async () => {
  const day = 25 * 3600e3; for (const t of [on("unavailable"), on("unknown"), on(""), on("warm"), warm(25, "°C", day)]) { const r = now(await home("flat-2-rooms", { temps: { hall: 20, bathroom: t }, only: true })); assert.deepEqual([r.ways, r.why], [[], "thermometers"], t.state); }
  assert.equal(now(await home("flat-2-rooms", { temps: { hall: 20, bathroom: warm(25, "°C", day / 2) }, only: true })).ways.length, 1); assert.equal(now(await home("flat-2-rooms", { temps: { bathroom: 25 }, only: true })).ways.length, 0);
});

// ---------- doors, windows and stairs ----------
test("a door with a sensor: shut gives no arrow, open a whole line, and one that does not answer is unknown", async () => {
  const id = "binary_sensor.bath_door"; for (const [state, want] of [["off", []], ["on", ["bathroom>hall 3"]], ["unavailable", ["bathroom>hall 3?"]], ["unknown", ["bathroom>hall 3?"]]])
    assert.deepEqual(said(now(await home("flat-2-rooms", { change: door("d3", id), temps: { hall: 20, bathroom: 23 }, only: true, states: { [id]: on(state, { device_class: "door" }) } }))), want, state);
});
test("two doors between the same rooms are one arrow, and the one that is known to be open decides", async () => {
  const id = "binary_sensor.second"; const k = await home("villa-1-storey", { change: (p) => { const o = p.openings.find((x) => x.id === "db"); p.openings.push({ ...o, id: "twin", pos: o.pos + 1.3, ent: id }); }, temps: { bathroom: 24, bedroom: 20 }, only: true, states: { [id]: on("on", { device_class: "door" }) } });
  assert.equal(waysOf(k).filter((w) => [w.a.id, w.b?.id].sort().join() === "bathroom,bedroom").length, 2); assert.deepEqual(said(now(k)), ["bathroom>bedroom 4"]);
});
test("an open window or front door: out when it is colder outside, in when it is warmer, nothing when it is shut or not known", async () => {
  const id = "binary_sensor.demo_bedroom_window_contact", win = (state, outside, unitless = {}) => home("show-home", { temps: { bedroom: 20 }, only: true, outside, states: { [id]: on(state, { device_class: "window", friendly_name: "Bedroom window" }), ...unitless } });
  const k = await win("on", 5); assert.deepEqual(said(now(k)), ["bedroom>out 15"]); assert.deepEqual(wordsOf(k._hass, now(k).ways[0]), ["Warm air goes out from Bedroom", "15° difference · Bedroom window open"]);
  const hot = await win("on", 28); assert.deepEqual(said(now(hot)), ["out>bedroom 8"]); assert.equal(wordsOf(hot._hass, now(hot).ways[0])[0], "Warm air comes in to Bedroom");
  assert.deepEqual([said(now(await win("off", 5))), said(now(await win("unavailable", 5))), said(now(await win("on", 5, { "weather.demo_home": on("unavailable") })))], [[], [], []]);
  const f = "binary_sensor.demo_front_door_contact"; assert.deepEqual(said(now(await home("show-home", { temps: { hall: 20 }, only: true, outside: 5, states: { [f]: on("on", { device_class: "door" }) } }))), ["hall>out 15"]);
  assert.deepEqual(said(now(await home("show-home", { temps: { garage: 12 }, only: true, outside: 2, states: { "cover.demo_garage_door": on("open", { device_class: "garage" }) } }))), ["garage>out 10"]);
});
test("a window sensor that is only in a room: it is the window of the room when there is one, and a guess when there are three", async () => {
  const id = "binary_sensor.demo_children_room_window_contact"; assert.deepEqual(said(now(await home("villa-1-storey", { temps: { children_room: 20 }, only: true, outside: 0, states: { [id]: on("on", { device_class: "window", friendly_name: "Children's room window" }) } }))), ["children_room>out 20"]);
  assert.deepEqual(said(now(await home("flat-two-levels", { temps: { living_room_kitchen: 20 }, only: true, outside: 0 }))), []);
  assert.deepEqual(said(now(await home("villa-1-storey", { temps: { bedroom: 20, kitchen: 20 }, only: true, outside: 0, states: { "binary_sensor.demo_fridge_door": on("on", { device_class: "door" }) } }))), []);   // the door of the fridge
  const f = "binary_sensor.demo_front_door_contact", k = await home("villa-1-storey", { temps: { hall: 20 }, only: true, outside: 0, states: { [f]: on("on", { device_class: "door" }) } }); assert.deepEqual(said(now(k)), []); k._doorType = { [f]: "outdoor" }; assert.deepEqual(said(now(k)), ["hall>out 20"]);   // it can be the door of a cupboard in the hall, until somebody has said that it is an outer door
});
test("two floors: warm air goes up the stairs when it is cooler up there, and never down", async () => {
  const k = await home("show-home", { temps: { hall: 22, landing: 19 }, only: true }), [x] = now(k).ways; assert.deepEqual(said(now(k)), ["hall>landing 3"]); assert.ok(x.to.y - x.from.y > 2.5 && x.storey === 1); assert.equal(wordsOf(k._hass, x)[0], "Warm air goes up from Hall to Landing");
  assert.deepEqual([now(await home("show-home", { temps: { hall: 19, landing: 22 }, only: true })).ways, stairsOf(await home("villa-1-storey"))], [[], []]);
  assert.deepEqual(said(now(await home("flat-two-levels", { temps: { stairs_0: 22, stairs_1: 20 }, only: true }))), ["stairs_0>stairs_1 2"]);
});

// ---------- what blows ----------
const pump = (action, state = "heat") => ({ "climate.demo_living_room_heat_pump": on(state, { friendly_name: "Heat pump", ...(action ? { hvac_action: action } : {}) }) });
test("a heat pump that runs blows the way it is turned in the drawing, and one that rests does not", async () => {
  const k = await home("show-home", { states: pump("heating") }), [x] = fansOf(k, k._hass); assert.ok(x.to.x < x.from.x - 1 && Math.abs(x.to.z - x.from.z) < 1e-6 && x.sure); assert.deepEqual(wordsOf(k._hass, x), ["Heat pump blows air into Living room", ""]);
  const v = await home("villa-1-storey", { states: pump("cooling", "cool") }), [y] = fansOf(v, v._hass); assert.ok(y.to.z > y.from.z + 1 && Math.abs(y.to.x - y.from.x) < 1e-6);
  for (const s of [pump("idle"), pump("defrosting"), pump("", "off"), pump("", "unavailable")]) { const q = await home("show-home", { states: s }); assert.deepEqual(fansOf(q, q._hass), []); }
  const q = await home("show-home", { states: pump("") }), [z] = fansOf(q, q._hass); assert.equal(z.sure, false); assert.equal(wordsOf(q._hass, z)[1], "it is on, but does not say if it blows now");
});
test("a fan, a ceiling fan and an air purifier; without a place or a direction there is nothing", async () => {
  const m = [30, 30, 90], base = { x: 12, z: 0.8, y: 0, m, entity: "fan.x" }, state = (more) => ({ "fan.x": on("on", more), "fan.demo_air_purifier": on("off") }), run = async (item, more) => { const k = await home("flat-2-rooms", { items: { fm_x: { ...base, ...item } }, states: state(more) }); return fansOf(k, k._hass); };
  const [f] = await run({ type: "fan", aimDir: 180 }); assert.ok(f.to.z < f.from.z - 1); const [c] = await run({ type: "ceilingFan", aimDir: 0, y: undefined }); assert.ok(c.to.y < c.from.y); const [r] = await run({ type: "ceilingFan", aimDir: 0 }, { direction: "reverse" }); assert.ok(r.to.y > r.from.y && r.way === "up");
  assert.deepEqual([await run({ type: "fan", aimDir: undefined }), await run({ type: "fan", aimDir: 0, x: undefined }), await run({ type: "fan", aimDir: 0, entity: undefined }), await run({ type: "fan", aimDir: 0, x: 900 }), await run({ type: "fan", aimDir: 0, hidden: true }), await run({ type: "bathroomFan", aimDir: 0 })], [[], [], [], [], [], []]);
  const L = { _data: { room: [{ id: "l", box: [0, 0, 6, 6], poly: [[0, 0], [6, 0], [6, 2], [2, 2], [2, 6], [0, 6]] }] } }, fan = (x) => fansOf({ ...L, _fmStorage: { fm_x: { ...base, type: "fan", aimDir: 0, x, z: 5 } } }, { states: { "fan.x": on("on") } }).length; assert.deepEqual([fan(1), fan(5)], [1, 0]);   // in the corner that is not the room
  const k = await home("flat-2-rooms"), [p] = fansOf(k, k._hass); assert.deepEqual([p.ent, p.way], ["fan.demo_air_purifier", "up"]);
});

// ---------- the layer ----------
async function layer(name, o = {}, more = {}) {
  const k = await home(name, o), rows = new Map(), flown = []; Object.assign(k, { _scen: new THREE.Scene(), _q: "high", _displayMode: 1, _storey: null, drawn: 0, flown, _hassLive: k._hass, _withoutMotion: () => false, _drawNow() { this.drawn++; }, _ovRow: (id) => { const e = new El(); rows.set(id, e); return e; }, _ovTakeAway: (id) => rows.delete(id), _flyTo: (...a) => flown.push(a), show: (m) => flown.push(m), shadowRoot: { activeElement: null } }, more);
  const l = new AirTrails(); l.start({ card: k }); return { k, l, rows, html: () => l.indoor.html, group: () => k._scen.getObjectByName("air_trails"), mesh: () => k._scen.getObjectByName("air_arrows"), dots: () => k._scen.getObjectByName("air_dots"), draws: () => { let n = 0; k._scen.traverseVisible((x) => { if (x.isMesh || x.isPoints) n++; }); return n; }, seen() { const m = this.mesh(); m.onBeforeRender({ getSize: (v) => v.set(800, 600), getPixelRatio: () => 1 }); return m.geometry.drawRange.count; } };
}
test("one draw call for all arrows and one for the dots, which stop after half a minute", async () => {
  const x = await layer("show-home"); try {
    assert.equal(x.draws(), 2); x.l.arrows.since -= FLOW_MS; x.l.arrows.step(); assert.deepEqual([x.draws(), x.l.arrows.timer, x.dots()], [1, 0, undefined]);
  } finally { x.l.stop(); }
});
test("reduced motion: the arrows are still from the start", async () => { const x = await layer("show-home", {}, { _withoutMotion: () => true }); assert.deepEqual([x.draws(), x.l.arrows.timer], [1, 0]); x.l.stop(); });
test("low picture quality: only the words", async () => { const x = await layer("show-home", {}, { _q: "low" }); assert.deepEqual([x.draws(), x.l.arrows.timer], [0, 0]); assert.match(x.html(), /Warm air may go from Laundry to Garage/); assert.match(x.html(), /only the words/); x.l.stop(); });
test("nothing is left when the layer is off: no mesh, no timer, no row, and a late message changes nothing", async () => {
  const x = await layer("show-home"); x.l.update(x.k._hass); assert.ok(x.l.tm); x.l.stop(); assert.deepEqual([x.k._scen.children.length, x.l.tm, x.l.arrows.timer, x.rows.size], [0, 0, 0, 0]); x.l.update(x.k._hass, true); x.l.displayMode(); assert.equal(x.k._scen.children.length, 0);
});
test("at most six arrows, the greatest differences first; the words tell of all", async () => {
  const t = { laundry: 24, garage: 5, guest_bathroom: 26, hall: 20, office: 23, living_room: 22, kitchen: 25, landing: 18, bathroom: 24, bedroom: 21, children_room: 14, teen_room: 19.5, dressing_room: 16 }, x = await layer("show-home", { temps: t }); try {
    const all = x.l.arrows.part().list; assert.ok(all.every((w) => w.storey === 0), 'no floor is chosen: only the ground floor is in the picture, so an arrow from upstairs would hang in the air'); assert.equal(all.length, MOST); assert.deepEqual(all.map((w) => w.diff), [...all.map((w) => w.diff)].sort((a, b) => b - a)); assert.equal(all[0].diff, 19); assert.ok(x.l.list.length > MOST && x.html().split('data-act="fly"').length - 1 === x.l.list.length); assert.match(x.html(), /at most 6 arrows/);
    x.k._storey = 1; const up = x.l.arrows.part(); assert.ok(up.list.length && up.list.every((w) => w.storey === 1)); assert.equal(x.seen(), up.n); x.k._storey = null; assert.equal(x.seen(), x.l.arrows.parts.find((p) => p.storey === 0).n);
  } finally { x.l.stop(); }
});
test("the arrows are inside: not through the roof, not at eye level and not between floors that are taken apart", async () => {
  const x = await layer("show-home", {}, { _displayMode: 0 }); try {
    assert.equal(x.draws(), 0); assert.match(x.html(), /Show the arrows indoors/); x.l.row.on.click({ target: { closest: () => ({ dataset: { act: "open" } }) } }); assert.deepEqual(x.k.flown, ["inomhus"]);
    x.k._displayMode = 1; x.l.displayMode(); assert.equal(x.draws(), 2); assert.ok(x.seen() > 0); assert.doesNotMatch(x.html(), /Show the arrows/); x.k._gaOn = true; assert.equal(x.seen(), 0); x.k._gaOn = false; x.k._storeys = { apart: {} }; assert.equal(x.seen(), 0);
  } finally { x.l.stop(); }
});
test("the panel says that it is an estimate, also when there is nothing to show, and the words are safe", async () => {
  const x = await layer("flat-2-rooms", { change: (p) => { p.room.find((r) => r.id === "bathroom").nameLabel = "<b>Bath"; } }); assert.match(x.html(), /An estimate from the thermometers, not a measurement/); assert.match(x.html(), /from &lt;b&gt;Bath to Hall/); assert.doesNotMatch(x.html(), /<b>Bath/); assert.match(x.html(), /not known if the door is open/);
  x.l.row.on.click({ target: { closest: () => ({ dataset: { act: "fly", i: x.l.list[0].key } }) } }); assert.equal(x.k.flown.length, 1); x.l.stop();
  const even = await layer("flat-two-levels"); assert.match(even.html(), /about as warm/); assert.match(even.html(), /An estimate/); assert.equal(even.draws(), 0); even.l.stop();
  const gone = await layer("flat-2-rooms", {}, { _hassLive: { connected: false } }); assert.match(gone.html(), /takes a thermometer that answers/); gone.l.stop();
});
test("a door is opened: the arrow becomes whole, and the same state again builds nothing anew", async () => {
  const id = "binary_sensor.bath_door", x = await layer("flat-2-rooms", { change: door("d3", id), temps: { hall: 20, bathroom: 23 }, only: true, states: { [id]: on("off", { device_class: "door" }), "fan.demo_air_purifier": on("off") } }); try {
    assert.equal(x.mesh(), undefined); const h = { ...x.k._hass, states: { ...x.k._hass.states, [id]: on("on", { device_class: "door", friendly_name: "Bathroom door" }) } }; x.k._hass = x.k._hassLive = h; x.l.update(h, true); const m = x.mesh(); assert.ok(m); assert.match(x.html(), /Warm air goes from Bathroom to Hall/); assert.match(x.html(), /Bathroom door open/);
    x.l.update({ ...h }, true); assert.equal(x.mesh(), m);
  } finally { x.l.stop(); }
});
