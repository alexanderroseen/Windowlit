import test from "node:test";
import assert from "node:assert/strict";
import { plantRole, plantReadings, thirstyRooms, plantAdvice, watering, isPot } from "../custom_components/windowlit/www/windowlit/fn/indoor-plant.js";
import { POTTED_TYPES } from "../custom_components/windowlit/www/windowlit/fn/potted-plants.js";

function fixture() {
  const f = { type: "fern", nameLabel: "Fern", ent: "plant.a", plantSensors: { plant: "plant.a" }, minMoisture: 30 };
  const h = { language: "en", config: { latitude: -37, unit_system: { temperature: "°F" } },
    states: { "plant.a": { state: "ok", attributes: { min_moisture: 10, moisture: 2 } } } };
  for (const [key, value] of Object.entries({ moisture: 20, temperature: 20, illuminance: 2000, conductivity: 310, battery: 95 })) {
    const id = "sensor." + key;
    f.plantSensors[key] = id;
    h.states[id] = { state: String(value), attributes: { device_class: key } };
  }
  return { h, f };
}
test("every pot, no leak sensors, all readings and a single moisture history", () => {
  const { h, f } = fixture();
  for (const type of POTTED_TYPES) assert.ok(isPot(type), type);
  assert.equal(plantRole("binary_sensor.water", { attributes: { device_class: "moisture" } }), "");
  const r = plantReadings(h, f);
  assert.equal(r.rows.length, 5);
  assert.equal(r.history.ent, "sensor.moisture");
  assert.equal(r.dry, false);
  assert.equal(r.rows.find(x => x.key === "temperature").text, "68 °F");
  assert.match(r.rows.find(x => x.key === "illuminance").text, /lx/);
  assert.match(plantAdvice(h, {}, new Date("2026-07-01")), /winter/);
  assert.doesNotMatch(plantAdvice(h, {}, new Date("2026-01-01")), /winter/);
});
test("plant alone, moisture alone, no limit, silent probe and no links", () => {
  const { h, f } = fixture();
  assert.ok(plantReadings(h, { ent: f.ent }).dry);
  const probe = { ent: "sensor.moisture" };
  assert.equal(plantReadings(h, probe).dry, false);
  assert.equal(plantReadings(h, { ...probe, minMoisture: 21 }).dry, true);
  assert.equal(plantReadings(h, { ...probe, minMoisture: 20 }).dry, false);
  for (const state of ["unavailable", "unknown", "", "N/A"]) {
    h.states[probe.ent].state = state;
    const r = plantReadings(h, f);
    assert.equal(r.dry, false);
    assert.equal(r.state, "Not responding");
  }
  assert.deepEqual(plantReadings(h, { type: "fern" }).rows, []);
  assert.equal(plantReadings(h, f, id => id !== probe.ent).dry, false);
});
test("only thirsty plants in the room summary", () => {
  const { h, f } = fixture();
  const k = { _fmStorage: { a: f, b: { ...f, nameLabel: "Palm" } }, _entRoom: () => "hall" };
  assert.deepEqual(thirstyRooms(k, h), []);
  h.states["sensor.moisture"].state = "0";
  const rows = thirstyRooms(k, h);
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].names, ["Fern", "Palm"]);
  assert.ok(!rows[0].important);
});
test("water and undo, preserving other pots and refusing a stale undo", async () => {
  let version = 1, value = {}, conflict = true;
  const h = { callWS: async q => {
    if (q.type === "windowlit/read") return { exists: true, value, version };
    assert.equal(q.type, "windowlit/write");
    assert.equal(q.version, version);
    if (conflict) { conflict = false; value = { pot_b: 10 }; version++; throw { code: "conflict" }; }
    value = q.value; version++;
  } };
  assert.equal(await watering(h, "a"), null);
  await watering(h, "a", { expected: null, date: 20 });
  assert.equal(await watering(h, "b"), 10);
  await watering(h, "a", { expected: 20, date: null });
  assert.equal(await watering(h, "a"), null);
  await watering(h, "a", { expected: null, date: 30 });
  await assert.rejects(watering(h, "a", { expected: 20, date: null }), /changed/);
  assert.equal(await watering(h, "a"), 30);
});

test("separate screens without versions keep both plants and can undo", async () => {
  const values = new Map([["fam_plant_watered", { pot_a: 12 }]]);
  const screen = () => ({ callWS: async q => {
    if (q.type === "windowlit/read") return { exists:true, value:values.get(q.key) };
    assert.match(q.key, /^fam_plant_date_[0-9_]+$/);
    values.set(q.key,q.value);
  } });
  const a = screen(), b = screen();
  await Promise.all([watering(a,"a",{expected:12,date:21}),watering(b,"garden:b",{expected:null,date:22})]);
  assert.equal(await watering(b,"a"),21);
  assert.equal(await watering(a,"garden:b"),22);
  await watering(a,"garden:b",{expected:22,date:null});
  assert.equal(await watering(b,"garden:b"),null);
  assert.equal(await watering(a,"a"),21);
});
test("garden probes, quiet sensors, rain and unlinked plants in either hemisphere", async () => {
  const { needsWater,wetNight } = await import("../custom_components/windowlit/www/windowlit/fn/indoor-plant.js");
  for (const latitude of [-33,48]) {
    const v = { id:"b",type:"rose" }, k = { _alwaysReg:{ plants:[v] } };
    const h = { config:{latitude}, states:{ "sensor.soil":{ state:"8", attributes:{device_class:"moisture",unit_of_measurement:"%"} } } };
    assert.equal(needsWater(k,h),false);
    v.soilSensor = "sensor.soil"; assert.equal(needsWater(k,h),false);
    v.minMoisture = "9"; assert.equal(needsWater(k,h),true);
    h.states[v.soilSensor].state = "unavailable"; assert.equal(needsWater(k,h),false);
  }
  assert.equal(wetNight([{lu:1,s:"2"},{lu:3,s:"3"}],2000,4000,true),true);
  assert.equal(wetNight([{lu:1,s:"2"},{lu:3,s:"2"}],2000,4000,true),false);
});

test("the date follows when an old server gets versions", async () => {
  const values = new Map(); let versions = false;
  const h = { callWS: async q => {
    if (q.type === "windowlit/read") return { exists: true, value: values.get(q.key), ...(versions ? { version: 1 } : {}) };
    values.set(q.key, q.value);
  } };
  await watering(h, "a", { expected: null, date: 21 });
  versions = true;
  assert.equal(await watering(h, "a"), 21);
  await watering(h, "a", { expected: 21, date: 30 });
  assert.equal(await watering(h, "a"), 30);
  assert.equal(values.get("fam_plant_watered").pot_a, 30);
});

test("upgrading preserves a cleared date and undo cannot revive a legacy record", async () => {
  const store = "fam_plant_watered", values = new Map([[store, { pot_a: 12, pot_b: 14 }]]);
  let version = 0, clash = true;
  const h = { callWS: async q => {
    if (q.type === "windowlit/read") return { exists: true, value: values.get(q.key), version };
    if (version) {
      assert.equal(q.version, version++);
      if (clash) {
        clash = false;
        values.set(store, { ...values.get(store), pot_c: 25 });
        throw { code: "conflict" };
      }
    }
    values.set(q.key, q.value);
  } };
  await watering(h, "a", { expected: 12, date: 21 });
  await watering(h, "b", { expected: 14, date: null });
  await watering(h, "garden:d", { expected: null, date: 23 });
  await watering(h, "e", { expected: null, date: 24 });
  values.set(store, { ...values.get(store), pot_e: 38 });
  version = 1;
  assert.equal(await watering(h, "e"), 38);
  assert.equal(await watering(h, "a"), 21);
  assert.equal(await watering(h, "b"), null);
  await watering(h, "garden:d", { expected: 23, date: null });
  assert.equal(await watering(h, "garden:d"), null);
  assert.equal(await watering(h, "c"), 25);
  await watering(h, "a", { expected: 21, date: 33 });
  assert.equal(await watering(h, "a"), 33);
  await assert.rejects(watering(h, "a", { expected: 21, date: null }), /changed/);
});
