import test from "node:test";
import assert from "node:assert/strict";
// The line at the top of Security overview: what is open, unlocked or silent in the house, and nothing else.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://ha.example:8123/"); globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const { Security } = await import("../custom_components/windowlit/www/windowlit/fn/security.js");
const at = new Date(Date.now() - 36e5).toISOString(), S = (state, name, dc) => ({ state, last_changed: at, attributes: { friendly_name: name, ...(dc ? { device_class: dc } : {}) } });
function line(extra) {
  const states = { "lock.front": S("locked", "Front door"), "cover.garage": S("closed", "Garage door", "garage"), "binary_sensor.back": S("off", "Back door", "door"), ...extra };
  for (const [id, s] of Object.entries(states)) s.entity_id = id;
  const h = { states, language: "en", entities: { "lock.car": { device_id: "car" }, "sensor.car_km": { device_id: "car" } }, devices: { car: { name: "XC60" } } };
  const k = { _hass: h, _config: {}, _data: { room: [], openings: [{ ent: "binary_sensor.back", door: true }] }, profileAllows: () => true, _name: (e) => states[e].attributes.friendly_name };
  const o = new Security(k); o.plan = () => ""; const html = o.html(), m = /<p class="sgk-sam"[^>]*data-niva="(\w+)">([^<]*)</.exec(html); return { level: m[1], text: m[2], html };
}
test("everything closed and locked is calm", () => { const l = line(); assert.equal(l.level, "lugnt"); assert.match(l.text, /All quiet/); });
test("an open or moving garage door is open", () => { for (const s of ["open", "opening", "closing"]) { const l = line({ "cover.garage": S(s, "Garage door", "garage") }); assert.equal(l.level, "ser", s); assert.match(l.text, /open: Garage door/); } });
test("a lock that is unlocked or has got stuck", () => { for (const s of ["unlocked", "jammed", "unlocking"]) assert.match(line({ "lock.front": S(s, "Front door") }).text, /unlocked: Front door/, s); });
test("silence is never calm", () => { for (const [e, n, dc] of [["lock.front", "Front door"], ["cover.garage", "Garage door", "garage"], ["binary_sensor.back", "Back door", "door"]]) { const l = line({ [e]: S("unavailable", n, dc) }); assert.equal(l.level, "ser", e); assert.match(l.text, new RegExp(`not responding: .*${n}`, "i")); assert.doesNotMatch(l.text, /All quiet|unlocked/); } });
test("the car is listed, but it is not the house that is unlocked", () => { const l = line({ "lock.car": S("unlocked", "XC60 lock"), "sensor.car_km": { ...S("91000", "XC60 odometer", "distance"), attributes: { unit_of_measurement: "km", device_class: "distance", friendly_name: "XC60 odometer" } } }); assert.match(l.html, /XC60 lock/); assert.equal(l.level, "lugnt", l.text); assert.match(l.text, /All quiet/); });
