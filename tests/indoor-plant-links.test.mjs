import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get: () => undefined, define() {} };
const path = "../custom_components/windowlit/www/windowlit/fn/";
const read = async file => JSON.parse(await readFile(new URL(path + file, import.meta.url), "utf8"));
const { types, validItems, linksOf, TYPES, understood } = await import(path + "kit.js");
const early = linksOf(TYPES.plantItem);
await types(read);
const { LAMP } = await import(path + "lamp-items.js");
const state = (device_class, friendly_name) => ({ state: "25", attributes: { device_class, friendly_name } });
const states = {
  "plant.a": { state: "ok", attributes: { friendly_name: "Fern" } },
  "sensor.dry": state("moisture", "Blomma <1>"),
  "sensor.other": state("moisture", "Another"),
  "sensor.sun": state("illuminance", "Window"),
  "sensor.hot": state("temperature", "Hall"),
  "sensor.cell": state("battery", "Battery"),
  "sensor.food": state("conductivity", "Food"),
  "binary_sensor.water": state("moisture", "Blomma leak")
};
function editor() {
  const draft = { type: "monstera", nameLabel: "Blomma", x: 1, y: 0, z: 2, aimDir: 0, m: [45, 50, 80], f: ["#345678"] };
  const k = {
    _hass: { states, entities: { "sensor.sun": { area_id: "office" } } },
    _roomAt: () => ({ id: "study", area_id: "office" }),
    _entRoom: id => id === "sensor.hot" ? "study" : null
  };
  return { ...LAMP, draft, k, notify() {} };
}
test("every pot is linkable before or after fetching the whole catalogue", () => {
  assert.deepEqual(early, ["plant", "sensor"]);
  for (const row of Object.values(TYPES).filter(t => t.shelf === "pottedPlants")) assert.deepEqual(linksOf(row), early);
});
test("suggestions use the pot name, drawing and area without linking or including a leak", () => {
  const m = editor(), html = m.lampConnectHtml(m.draft);
  for (const id of ["dry", "sun", "hot"]) assert.ok(html.includes('label="Suggested"><option value="sensor.' + id + '"'));
  assert.ok(html.includes("Blomma &lt;1&gt;"));
  assert.doesNotMatch(html, /binary_sensor| selected/);
  assert.deepEqual(m.lampField(m.draft), {});
});
test("save, reopen, change the primary reading and detach all links", () => {
  const m = editor(), u = m.draft;
  const choose = (role, value) => m.lampOthers("pot-" + role, { value }, true);
  const links = { battery: "sensor.cell", temperature: "sensor.hot", conductivity: "sensor.food", illuminance: "sensor.sun", moisture: "sensor.dry", plant: "plant.a" };
  for (const [key, id] of Object.entries(links)) choose(key, id);
  choose("limit", "22");
  const fields = m.lampField(u);
  assert.deepEqual(fields, { plantSensors: links, ent: "plant.a", minMoisture: 22 });
  assert.deepEqual(m.lampField(u, true), {});
  const saved = understood({ ...u, ...fields });
  assert.equal(validItems("fm_fern", saved), true);
  assert.match(m.lampConnectHtml(saved), /value="sensor.dry" selected/);
  assert.notEqual(validItems("fm_fern", { ...saved, minMoisture: 110 }), true);
  assert.notEqual(validItems("fm_fern", { ...saved, plantSensors: { ...links, moisture: "binary_sensor.water" } }), true);
  choose("plant", "");
  assert.equal(u.ent, "sensor.dry");
  for (const key of Object.keys(links)) choose(key, "");
  choose("limit", "");
  assert.deepEqual(m.lampField(u), {});
  assert.equal(saved.plantSensors.plant, "plant.a");
});
