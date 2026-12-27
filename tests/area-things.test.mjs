// Things without an area: which they are, which area is suggested, and what the automations notice. Every name is made up.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self = globalThis;
const { withoutArea, areaInName, suggest, affected, targetOf, followers, movesOut, moved, namedBy, areaOf } = await import("../custom_components/windowlit/www/windowlit/fn/area-things.js");
const A = Object.fromEntries([["kitchen", "Kitchen"], ["sauna", "Sauna"], ["bedroom", "Bedroom"], ["garden", "Garden"], ["koket", "Köket"], ["sov", "Sovrummet"], ["olle", "Olles rum"]].map(([area_id, name]) => [area_id, { area_id, name }]));
const st = (name, at = {}) => ({ state: "on", attributes: { friendly_name: name, ...at } });
function home() {
  const devices = { d1: { id: "d1", name: "Kitchen ceiling", area_id: null, manufacturer: "Acme", model: "One" }, d2: { id: "d2", name: "Plug", area_id: null }, d3: { id: "d3", name: "Car", area_id: null }, d4: { id: "d4", name: "Service", area_id: null, entry_type: "service" }, d5: { id: "d5", name: "Thermometer", area_id: null }, d6: { id: "d6", name: "Has one", area_id: "sauna" } };
  const e = (entity_id, device_id, more = {}) => [entity_id, { entity_id, device_id, area_id: null, ...more }];
  const entities = Object.fromEntries([e("light.ceiling", "d1"), e("sensor.ceiling_power", "d1", { entity_category: "diagnostic" }), e("switch.plug", "d2"), e("lock.car", "d3"), e("device_tracker.car", "d3"), e("switch.service", "d4"), e("sensor.temp", "d5"), e("light.sauna", "d6"), e("light.own", "d6", { area_id: "bedroom" }), e("light.loose", null), e("light.group", null), e("sensor.loose", null), e("light.hidden", null, { hidden: true })]);
  const states = { "light.ceiling": st("Kitchen ceiling"), "sensor.ceiling_power": st("p"), "switch.plug": st("Coffee"), "lock.car": st("Car"), "device_tracker.car": st("Car", { source_type: "gps" }), "switch.service": st("S"), "sensor.temp": st("Temp"), "light.sauna": st("Sauna"), "light.own": st("Own"), "light.loose": st("Loose lamp"), "light.group": st("All", { entity_id: ["light.loose"] }), "sensor.loose": st("x"), "light.hidden": st("h"), "automation.evening": st("Evening"), "automation.named": st("Named") };
  return { states, entities, devices, areas: A, labels: [], floors: [], services: null, partial: [], scenes: {}, blueprints: {}, dashboards: [], now: Date.now(), configs: {
    "automation.evening": { triggers: [{ trigger: "sun", event: "sunset" }], actions: [{ action: "light.turn_on", target: { area_id: "kitchen" } }] }, "automation.named": { triggers: [], actions: [{ action: "light.turn_off", target: { entity_id: "light.ceiling" } }] } } };
}

test("what is without an area: things in a room, not groups, cars, services or settings", () => {
  const r = withoutArea(home());
  assert.deepEqual(r.map((x) => x.key), ["device:d1", "entity:light.loose", "device:d2", "device:d5"]);
  assert.deepEqual(r.map((x) => x.control), [true, true, true, false]);
  assert.deepEqual([r[0].about, r[0].ents], ["Acme One", ["light.ceiling"]]);
});

test("an area is found in a name", () => {
  for (const [name, area] of [["Kitchen ceiling", "kitchen"], ["Köksfläkten", "koket"], ["Taklampa kök", "koket"], ["Sovrum fönster", "sov"], ["Sovrumslampan", "sov"], ["Olles rum lampa", "olle"], ["Spotlight utanför sauna", null], ["Curtain", null], ["Gardin", null], ["Garden light", "garden"], ["Zyx", null], ["", null], ["Kitchen and sauna switch", "kitchen"]]) assert.equal(areaInName(name, A), area, name);
  assert.equal(areaInName("Bath fan", { a: { area_id: "a", name: "Bath" }, b: { area_id: "b", name: "Bath" } }), null, "two areas that fit as well");
  assert.equal(areaInName("Snug lamp", { a: { area_id: "a", name: "Living room", aliases: ["Snug"] } }), "a");
});

test("a place in the house says more than a name", () => {
  const h = home(), t = withoutArea(h)[0];
  assert.deepEqual(suggest(h, t), { area: "kitchen", from: "name" });
  assert.deepEqual(suggest(h, t, { "light.ceiling": "sauna" }), { area: "sauna", from: "place" });
  assert.deepEqual(suggest(h, t, { "light.ceiling": "gone" }), { area: "kitchen", from: "name" });
  assert.equal(suggest(h, withoutArea(h)[2]), null);
});

test("the automations that are aimed at an area notice, the others do not", () => {
  const h = home(), to = (area) => [{ kind: "device", id: "d1", area }];
  assert.deepEqual(affected(h, to("kitchen")), [{ id: "automation.evening", name: "Evening", gains: ["light.ceiling"], loses: [] }]);
  assert.deepEqual(affected(h, to("sauna")), []);
  assert.deepEqual(affected(moved(h, to("kitchen")), to("sauna")).map((x) => [x.gains, x.loses]), [[[], ["light.ceiling"]]]);
  assert.equal(h.devices.d1.area_id, null, "nothing given is changed");
});

test("the whole device moves, except an entity with an area of its own", () => {
  const h = home();
  assert.deepEqual(targetOf(h, "light.sauna"), { kind: "device", id: "d6" }); assert.deepEqual(followers(h, targetOf(h, "light.sauna")), ["light.sauna"]);
  assert.deepEqual(targetOf(h, "light.own"), { kind: "entity", id: "light.own" }); assert.deepEqual(targetOf(h, "light.loose"), { kind: "entity", id: "light.loose" });
  assert.equal(targetOf(h, "light.unknown"), null); assert.deepEqual([areaOf(h, "light.sauna"), areaOf(h, "light.own"), areaOf(h, "light.loose")], ["sauna", "bedroom", null]);
});

test("areas that are put together, and what still names the one that is left", () => {
  const h = home();
  assert.deepEqual(movesOut(h, "sauna", "bedroom"), [{ kind: "device", id: "d6", area: "bedroom" }]); assert.deepEqual(movesOut(h, "bedroom", "sauna"), [{ kind: "entity", id: "light.own", area: "sauna" }]);
  assert.deepEqual(namedBy(h, "kitchen"), { runners: ["automation.evening"], dashboards: false });
  assert.deepEqual(namedBy({ ...h, configs: { "automation.t": { actions: [{ action: "light.turn_on", target: { entity_id: "{{ area_entities('sauna') }}" } }] } }, dashboards: [{ views: [{ cards: [{ type: "area", area: "sauna" }] }] }] }, "sauna"), { runners: ["automation.t"], dashboards: true });
  assert.deepEqual(namedBy(h, "sauna"), { runners: [], dashboards: false });
});
