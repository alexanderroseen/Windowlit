// Where the layer "Aircraft" (fn/aircraft.js) is chosen: off until somebody chooses it, and the choice is only there when Home Assistant has a list of aircraft.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.location ??= new URL("http://localhost/"); globalThis.screen ??= { width: 1280, height: 800 }; globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), addEventListener() {}, documentElement: { style: {} } };
const web = "../custom_components/windowlit/www/windowlit/", L = await import(web + "functions.js"), { moduleFile } = await import(web + "fn/module-file.js"), { SOURCES } = await import(web + "fn/aircraft-data.js"), ID = "aircraft";
const one = { latitude: 59, longitude: 18, altitude: 30000, heading: 90 }, features = (attributes, more = {}) => new L.Features({ _config: {}, _hass: { states: attributes ? { "sensor.any_name": { state: "1", attributes } } : {} }, _data: null, isAdmin: () => false, ...more });

test("a layer of its own that is off on every screen until somebody chooses it", () => {
  const f = L.FEATURES.find((x) => x.id === ID); assert.deepEqual([f.standard, !!f.admin, f.kind, f.layerGroup, moduleFile(ID)], [[0, 0, 0], false, "layer", "time", "aircraft"]); assert.ok(L.LAYER_TEXT[ID][1]);
  const F = features({ flights: [one] }); assert.deepEqual([F.finns(ID), F.active(ID)], [true, false]); F.custom[ID] = true; assert.equal(F.active(ID), true);
});
test("without a list of aircraft there is no choice, but one that is made can be taken back", () => {
  for (const a of [null, {}, { flights: "x" }, { flights: [{ callsign: "A" }] }]) assert.equal(features(a).finns(ID), false, JSON.stringify(a)); assert.equal(features({ flights: [] }).finns(ID), true, "nothing flies there right now");
  const F = features(null); F.custom[ID] = true; assert.deepEqual([F.finns(ID), F.active(ID)], [true, true], "the sensor can come back");
});
test("the choice and the layer mean the same by a list of aircraft", () => {
  for (const a of [{}, { flights: [] }, { flights: null }, { flights: [one] }, { traffic: [one] }, { traffic: [] }, { flights: [null, 3, { callsign: "A" }] }, { quakes: [{ latitude: 1, longitude: 2, depth: 3 }] }, { flights: [{ latitude: null, longitude: null, altitude: null, heading: null }] }]) assert.equal(features(a).finns(ID), SOURCES.state({ attributes: a }), JSON.stringify(a));
});
test("the screensaver shows it only when it is chosen", () => {
  const F = features({ flights: [one] }, { _rest: { idling: true, layer: () => false } }); assert.equal(F.active(ID), false); F.custom[ID] = true; assert.equal(F.active(ID), true); assert.equal(F.active("compass"), false, "the others are as before");
});
