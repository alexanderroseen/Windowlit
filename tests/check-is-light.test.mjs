/* The house check runs at every change in Home Assistant. It must not go through the whole 3D model for each entity: on a wall tablet that stopped the picture for seconds (HACK-VADER). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { lampHome, drawn, THREE } from "./lamp-home.mjs";
const FN = "../custom_components/windowlit/www/windowlit/fn/";
const { default: ok, STANDARD, mayMatter } = await import(FN + "all-ok.js"), { default: robots } = await import(FN + "robots.js");

const box = [0, 0, 5, 4], plan = { use: true, room: [{ id: "hall", nameLabel: "Hall", box, area_id: "hall" }], items: {} };
const st = (state, device_class, extra) => ({ state, last_changed: new Date().toISOString(), attributes: { device_class, ...extra } });

function check(states) {
  const S = Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { entity_id: id, ...s, attributes: { friendly_name: id, ...s.attributes } }])), h = { states: S, entities: {}, devices: {}, language: "en" }, asked = [];
  const k = { isAdmin: () => false, getAttribute: () => "2", _config: {}, _data: { entityList: { garageDoor: {} }, roomGroups: [{ id: "g", nameLabel: "Hall", room: ["hall"], light: [] }], room: [], surroundings: {} }, _entRoom: () => null, _roomGroup: {}, _hass: h, _scen: {},
    _room: [{ id: "hall", box }], _entPoint: (id) => { asked.push(id); return new THREE.Vector3(1, 1, 1); }, _readOut: async () => null };
  const o = Object.assign(Object.create(ok), { k, h, g: { ...STANDARD } }); return { list: o.verification(h), asked };
}

test("only what is on the list is looked up in the model", () => {
  const states = { "lock.a": st("unlocked"), "lock.b": st("locked"), "binary_sensor.leak": st("on", "moisture"), "binary_sensor.dry": st("off", "moisture"), "sensor.low": st("3", "battery"), "sensor.full": st("90", "battery") };
  for (let i = 0; i < 500; i++) { states["sensor.t" + i] = st("20", "temperature"); states["light.l" + i] = st("on"); states["binary_sensor.m" + i] = st("on", "motion"); }
  const { list, asked } = check(states);
  assert.deepEqual(list.map((p) => p.keyName).sort(), ["binary_sensor.leak", "lock.a", "sensor.low"]);
  assert.deepEqual([...new Set(asked)].sort(), ["binary_sensor.leak", "lock.a", "sensor.low"]); assert.ok(asked.length <= 6, String(asked.length));
  for (const p of list) assert.match(p.cat, /Hall/, "the room is still said");
});

test("everything that can be on the list gets through", () => {
  const g = { battery: 15 }, yes = [["lock.a", st("jammed")], ["cover.a", st("open", "garage"), "garage"], ...["door", "window", "opening", "garage_door", "smoke", "gas", "carbon_monoxide", "moisture", "battery"].map((dc) => ["binary_sensor.a", st("on", dc), dc]), ["sensor.a", st("14", "battery"), "battery"]];
  for (const [id, s, dc = ""] of yes) assert.ok(mayMatter(id, s, dc, g), id + " " + dc);
  for (const [id, s, dc = ""] of [["light.a", st("on")], ["lock.a", st("locked")], ["cover.a", st("closed", "door"), "door"], ["sensor.a", st("15", "battery"), "battery"], ["sensor.a", st("x", "battery"), "battery"], ["binary_sensor.a", st("on", "motion"), "motion"], ["binary_sensor.a", st("off", "door"), "door"]]) assert.ok(!mayMatter(id, s, dc, g), id + " " + dc);
});

test("one entity is found in the same place as when all are, without the whole scene", async () => {
  const k = await lampHome(await drawn(plan)), names = ["door_x", "table_x"], group = new THREE.Group(); group.position.set(3, 0, 2); k._scen.add(group);
  names.forEach((n, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)); m.position.set(i, 0.5, i); (i ? group : k._scen).add(m); k._meshPerName[n] = [m]; });
  k._data.house = undefined; k._data.clickable = { [names[0]]: "sensor.a", [names[1]]: "sensor.c" }; k._entConn = { "sensor.b": names[0] }; k._isItems = () => true;
  const all = k._entAnchor(); assert.deepEqual(Object.keys(all).sort(), ["sensor.a", "sensor.b", "sensor.c"]);
  let whole = 0; const real = k._scen.updateMatrixWorld; k._scen.updateMatrixWorld = function (f) { whole++; return real.call(this, f); };
  for (const id of Object.keys(all)) { const p = k._entAnchor(id)[id]; assert.deepEqual([p.x, p.y, p.z, p.obj], [all[id].x, all[id].y, all[id].z, all[id].obj], id); }
  assert.deepEqual(k._entAnchor("light.none"), {}); assert.equal(whole, 0);
});

test("robots are found among thousands of entities, in the same order", () => {
  const states = { "vacuum.b": st("docked"), "lawn_mower.a": st("docked"), "vacuum.a": st("docked") }; for (let i = 0; i < 50; i++) states["sensor.x" + i] = st("1");
  assert.deepEqual(robots.find.call({ k: {} }, { states, entities: {} }).map((r) => r.id), ["vacuum.a", "vacuum.b", "lawn_mower.a"]);
});
