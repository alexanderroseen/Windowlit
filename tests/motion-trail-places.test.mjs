// Where the layer "The way through the house" (fn/motion-trail.js) is chosen, who has it, and that the choice lasts for one visit only.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const kept = new Map();
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k), key: () => null, length: 0 };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.location ??= new URL("http://localhost/"); globalThis.screen ??= { width: 1280, height: 800 }; globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {}, getContext() { return null; } }), addEventListener() {}, documentElement: { style: {} } };
const web = "../custom_components/windowlit/www/windowlit/", L = await import(web + "functions.js"), { moduleFile } = await import(web + "fn/module-file.js"), ID = "motion-trail", source = (f) => readFileSync(new URL(web + f, import.meta.url), "utf8");
const features = (admin = true, config = {}, card = {}) => { const F = new L.Features({ _config: config, _hass: { states: {}, callWS: async () => null }, _data: null, isAdmin: () => admin, ...card }); F.written = 0; F.write = async () => { F.written++; }; return F; };

test("a layer of its own in the part for administrators, off on every screen", () => {
  const f = L.FEATURES.find((x) => x.id === ID); assert.deepEqual([f.standard, f.admin, f.visit, f.kind, f.layerGroup, moduleFile(ID)], [[0, 0, 0], true, true, "layer", "planera", ID]); assert.ok(L.LAYER_TEXT[ID][1]); const F = features(); assert.deepEqual([F.active(ID), F.finns(ID)], [false, true]);
  assert.match(source("windowlit-card.js"), /const OV_ORDER = \[[^\]]*"atHome", "motion-trail",/); assert.deepEqual(L.FEATURES.filter((x) => x.visit).map((x) => x.id), [ID]);
});
test("nobody but an administrator, and not on a screen for a child or a babysitter, also when it was chosen", async () => {
  for (const [admin, profile] of [[false], [true, "barn"], [true, "barnvakt"], [false, "barn"], [false, "barnvakt"]]) { const F = features(admin, profile ? { profile } : {}); await F.assign(ID, true); F.visit.add(ID); assert.deepEqual([F.active(ID), F.finns(ID)], [false, false], `${admin} ${profile}`); }
  const F = features(false); await F.assign(ID, true); assert.equal(F.visit.size, 0);
});
test("the choice is for this visit: nothing is saved here or in Home Assistant, and the next visit begins without it", async () => {
  for (const choose of [(F, on) => F.assign(ID, on), (F, on) => F.assignSeveral({ [ID]: on })]) { kept.clear(); const F = features(), was = [...kept.keys()]; await choose(F, true); assert.deepEqual([F.active(ID), F.varde(ID), F.written, [...kept.keys()].filter((k) => !was.includes(k)), F.custom[ID]], [true, true, 0, [], undefined]); assert.equal(features().active(ID), false); await choose(F, false); assert.equal(F.active(ID), false); }
  const F = features(); await F.assignSeveral({ [ID]: true, pets: true }); assert.deepEqual([F.active(ID), F.written, JSON.stringify([...kept]).includes(ID)], [true, 1, false]); F.haltAll(true); assert.equal(F.varde(ID), true); F.haltAll(); assert.equal(F.varde(ID), false);
  assert.match(source("windowlit-card.js"), /haltAll\(warm\)/);
});
test("what an old choice, another screen, the card settings or a start mode says does not turn it on", async () => {
  const F = features(); F.custom[ID] = true; F.data = { standard: { computer: { [ID]: true }, telefon: { [ID]: true }, tile: { [ID]: true } }, displays: { [F.display.id]: { features: { [ID]: true } }, other: { features: { [ID]: true } } } }; assert.deepEqual([F.active(ID), F.varde(ID, "other"), F.varde(ID, null, "tile")], [false, false, false]);
  await F.assign(ID, true, { display: "other" }); await F.assign(ID, true, { type: "tile" }); await F.lend([ID], true); assert.deepEqual([F.active(ID), F.written], [false, 0]);
  assert.equal(ID in F.startModeModule("allt"), false); assert.equal(F.startModeModule("simple")[ID], false); assert.equal(features(true, { features: { [ID]: true } }).active(ID), false);
  const no = features(true, { features: { [ID]: false } }); assert.equal(no.last(ID), "yaml"); await no.assign(ID, true); assert.equal(no.active(ID), false); assert.equal(features().last(ID), "");
});
test("the screensaver, a lost right and a profile for a child take it away, and it does not come back by itself", async () => {
  for (const [take, back] of [[(k) => (k._rest = { idling: true, layer: () => false }), (k) => (k._rest.idling = false)], [(k) => (k.isAdmin = () => false), (k) => (k.isAdmin = () => true)], [(k) => (k._config = { profile: "barn" }), (k) => (k._config = {})]]) {
    const F = features(true, {}, { _scen: null }); await F.assign(ID, true); assert.equal(F.active(ID), true); take(F.card); assert.equal(F.active(ID), false); await F.apply(); back(F.card); assert.equal(F.active(ID), false);
  }
});
test("not in the list of what other screens show from the start", () => { assert.match(source("fn/settings.js"), /f\.kind === "layer" && !f\.visit\)/); });
test("somebody walks through the example homes while the layer is on, and their history is as it was afterwards", async () => {
  const { demoSource } = await import(web + "datasource/demo.js"), copy = (v) => JSON.parse(JSON.stringify(v));
  for (const n of ["show-home", "villa-1-storey"]) {
    const s = await demoSource({ plan: JSON.parse(source(`demo_homes/${n}.json`)), planName: n, language: "en", permanent: false }), ids = Object.keys(s.hass.states).filter((e) => /^binary_sensor\..*_motion$/.test(e)), now = Date.now(); assert.ok(ids.length >= 2, n);
    const read = () => s.hass.callWS({ type: "history/history_during_period", start_time: new Date(now - 61 * 6e4).toISOString(), end_time: new Date(now + 1000).toISOString(), entity_ids: ids, no_attributes: true }), ons = (r) => ids.map((id) => (r[id] || []).filter((x) => x.s === "on" && x.lu * 1000 > now - 15 * 6e4).length), states = copy(s.hass.states);
    const was = copy(await read()); s.walk(ids); const r = await read(); assert.deepEqual(ons(r), ids.map(() => 1)); assert.ok(r[ids[0]].find((x) => x.s === "on").lu < r[ids[1]].find((x) => x.s === "on").lu); s.walk(null); assert.deepEqual(ons(await read()), ons(was)); assert.deepEqual(copy(s.hass.states), states);
  }
});
