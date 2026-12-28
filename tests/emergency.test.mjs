import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
class El {
  constructor() { this.html = ""; this.dataset = {}; this.style = {}; this.on = {}; }
  set innerHTML(v) { this.html = v; } get innerHTML() { return this.html; }
  setAttribute() {} append() {} addEventListener(n, f) { this.on[n] = f; } contains() { return true; } querySelectorAll() { return []; } getContext() { return null; }
}
globalThis.document = { createElement: () => new El(), hidden: false, addEventListener() {}, documentElement: { style: {} } };
const web = "../custom_components/windowlit/www/windowlit/", at = (f) => import(web + f), { THREE } = await at("overview.js"), { demoSource } = await at("datasource/demo.js"), { buildHouseEverything, readPlan } = await at("fn/planbuild.js");
const { roomAt } = await at("fn/room-at.js");
const raw = readFileSync(new URL(web + "demo_homes/show-home.json", import.meta.url), "utf8"), kit = await at("fn/kit.js"), items = await (await demoSource({ plan: JSON.parse(raw), planName: "show-home", language: "en", permanent: false })).readOut("sg_foremal"); await kit.templates(items);
// Use the demo's staircase, but supply all emergency equipment in each case.
for (const [id, p] of Object.entries(items)) if (p.type === "breakerPanel") delete items[id];
const house = kit.layerOn(await buildHouseEverything(await readPlan(JSON.parse(raw)), {}), items).d;
const WHERE = Object.fromEntries(Object.values(items).filter((x) => x.type === "motionSensor").map((x) => [x.entity.match(/demo_(\w+)_motion/)[1], [x.x, x.y, x.z]]));

const { equipment, leakDirections } = await at("fn/emergency.js"), { emergencySheet } = await at("fn/emergency-sheet.js");
const { printPage } = await at("fn/plan-sheet-view.js"), { Alarm } = await at("fn/alarm.js");
const leak = "binary_sensor.test_leak";
function thing(type, [x, y, z]) { return { type, x, y, z, nameLabel: "private label", ent: "sensor.private" }; }
const tap = thing("waterMeterShutoff", WHERE.hall), panel = thing("breakerPanel", WHERE.hall), extinguisher = thing("fireExtinguisher", WHERE.landing);
function card(extra, start = WHERE.landing) {
  return {
    _data: house, _fmStorage: { ...items, ...extra }, _objBox: () => new Map(),
    _entRoom: () => null, _roomAt: (x, z, y) => roomAt(house.room, x, z, { y }),
    _entMesh: new Map([[leak, { userData: { place: "saved" }, position: new THREE.Vector3(...start) }]]),
  };
}
test("a real stair connects the leak upstairs to the marked tap downstairs", async () => {
  const k = card({ tap }), [line] = await leakDirections(k, [leak]);
  assert.match(line, /Route to the main water shut-off: .*Landing.* → Stairs → .*Hall/i);
  assert.match((await leakDirections(card({ tap }, WHERE.hall), [leak]))[0], /^Main water shut-off: .*Hall/i);
  assert.match((await leakDirections(k, ["binary_sensor.unplaced"]))[0], /Hall.*No route found/i);
});
test("no path across an unconnected floor, no directions to hidden or missing taps", async () => {
  const k = card({ tap });
  for (const [id, p] of Object.entries(k._fmStorage)) if (["stairs", "returnStairs", "stairPost"].includes(p.type)) k._fmStorage[id] = { hidden: true };
  k._data = { ...house, planItems: {} };
  assert.match((await leakDirections(k, [leak]))[0], /No route found/);
  for (const extra of [{}, { tap: { ...tap, hidden: true } }, { tap: { ...tap, x: -10000 } }]) {
    const k = card(extra);
    assert.deepEqual(equipment(k), []);
    assert.deepEqual(await leakDirections(k, [leak]), ["No main water shut-off is marked on the plan."]);
    assert.equal(emergencySheet(house, 0, equipment(k), {}), null);
  }
});
test("only drawn equipment on each page, with numbered keys, no sensor data or address", () => {
  const k = card({ tap, panel, extinguisher, copy: { copyOf: "panel", x: tap.x, y: tap.y, z: tap.z } });
  const list = equipment(k), data = { ...house, nameLabel: "<private address>" };
  assert.equal(list.length, 4);
  const pages = [0, 1].map((n) => emergencySheet(data, n, list, { floorName: "Floor <" + n + ">" }));
  assert.match(pages[0].alt, /1. Main water shut-off: .*Hall.*2. Electrical panel/i);
  assert.doesNotMatch(pages[0].svg, /Fire extinguisher/);
  assert.match(pages[1].alt, /3. Fire extinguisher: .*Landing/i);
  assert.doesNotMatch(pages[1].svg, /water shut-off|Electrical panel/);
  const html = printPage(pages, "Emergency sheet");
  assert.equal(html.match(/<div class="s/g).length, 2);
  assert.match(html, /Floor &lt;1&gt;/);
  assert.doesNotMatch(html, /private|sensor\.|<private|Scale 1:/);
  assert.doesNotMatch(emergencySheet(data, 0, equipment(card({ panel })), {}).svg, /water shut-off/);
});
test("an alarm that clears during loading cannot leave directions on the next alert", async () => {
  const k = card({ tap }), route = {}, part = {};
  k._hassLive = { states: { [leak]: { state: "on", last_changed: "2026-01-01T10:00:00Z", attributes: { device_class: "moisture" } } } };
  k._card = { classList: { toggle() {} } }; k._name = () => "Leak";
  const a = new Alarm(k);
  a.el = { querySelector: () => part, querySelectorAll: () => [route] };
  a.update(); k._hassLive.states[leak].state = "off"; a.update();
  await new Promise((done) => setImmediate(done));
  assert.equal(route.textContent, undefined); assert.equal(a.el.hidden, true);
  k._hassLive.states[leak].state = "on"; a.update();
  await new Promise((done) => setImmediate(done));
  assert.match(route.textContent, /Stairs/);
});

test("the drawing menu skips empty floors and saves the chosen emergency sheet without the home name", async () => {
  const { open } = await at("fn/plan-sheet-view.js"), k = card({ extinguisher });
  k._storey = 0;
  let change, reply, html, saved, printed;
  const old = globalThis.document, parts = {}, levels = { options: [{ value: "0" }, { value: "1" }] };
  const dlg = {
    el: {
      querySelector: (q) => q === "[data-ps=floor]" ? levels : (parts[q] ??= {}),
      querySelectorAll: () => [], addEventListener: (_, fn) => { change = fn; },
    },
    onClose(fn) { this.close = fn; },
    content(s) { html = s; return new Promise((ok) => { reply = ok; }); },
  };
  globalThis.document = {
    querySelector: () => null, body: { append() {} },
    createElement: () => ({ dataset: {}, style: {}, setAttribute() {}, addEventListener() {}, remove() {},
      click() { saved = this.download; }, set srcdoc(v) { printed = v; } }),
  };
  try {
    open(k, null, () => dlg);
    assert.match(html, /value="emergency"/);
    await change({ target: { dataset: { ps: "view" }, value: "emergency" } });
    assert.deepEqual(levels.options.map((o) => o.disabled), [true, false]);
    assert.match(parts[".psskala"].textContent, /Fire extinguisher/);
    reply("save"); await new Promise((done) => setImmediate(done));
    assert.match(saved, /^emergency-sheet-.*\.svg$/);
    reply("read"); await new Promise((done) => setImmediate(done));
    assert.equal(printed.match(/<div class="s/g).length, 1);
    assert.match(printed, /Fire extinguisher/);
    await change({ target: { dataset: { ps: "view" }, value: "drawing" } });
    assert.ok(levels.options.every((o) => !o.disabled));
    assert.match(parts[".psskala"].textContent, /^Scale 1:/);
    dlg.close();
  } finally { globalThis.document = old; }
});

test("the key is in number order, and a marker covers neither another one nor the name of a room", async () => {
  const { dimensionsOf } = await at("fn/dimensions.js"), hall = WHERE.hall, near = (dx, dz) => [hall[0] + dx, hall[1], hall[2] + dz];
  const ring = house.room.find((r) => r.id === "hall"), mid = [(ring.box[0] + ring.box[2]) / 2, 1, (ring.box[1] + ring.box[3]) / 2];
  const { alt, svg } = emergencySheet(house, 0, equipment(card({ extinguisher: thing("fireExtinguisher", mid), panel: thing("breakerPanel", near(-0.1, 0)), tap: thing("waterMeterShutoff", near(-0.2, 0.1)) })), {});
  assert.ok(alt.indexOf("1. ") < alt.indexOf("2. ") && alt.indexOf("2. ") < alt.indexOf("3. "), alt);
  const marks = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="4"/g)].map((m) => [+m[1], +m[2]]).slice(0, 3); assert.equal(new Set(marks.map(String)).size, 3);
  for (const [i, a] of marks.entries()) for (const b of marks.slice(i + 1)) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= 8, String([a, b]));
  const names = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)" font-weight="600">([^<]+)</g)].map((m) => [+m[1], +m[2] - m[3] * 0.35, m[4]]); assert.ok(names.length >= dimensionsOf(house, 0).rooms.length - 1);
  for (const m of marks) for (const n of names) assert.ok(Math.hypot(m[0] - n[0], m[1] - n[1]) > 4, `${n[2]} is under a marker`);
});

test("the rooms in the key and in the leak alert have the language of the screen", async () => {
  const L = await at("fn/lang.js"), old = globalThis.fetch, h = { language: "sv", states: {}, connection: {}, callWS: async (m) => (/data_info/.test(m.type) ? { url: "/d/", files: { "lang/sv.json": 1 } } : { language: "sv" }) };
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ Hall: "Farstu", Landing: "Trapphall" }) });
  try {
    await L.options(h); await L.loadLanguage(h); assert.equal(L.say("Hall"), "Farstu");
    assert.match(emergencySheet(house, 0, equipment(card({ tap })), {}).svg, />Farstu</); assert.match((await leakDirections(card({ tap }), [leak]))[0], /Trapphall.*Farstu/);
  } finally { globalThis.fetch = old; }
});
