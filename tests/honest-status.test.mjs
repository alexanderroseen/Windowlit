import test from "node:test";
import assert from "node:assert/strict";
// "Everything looks good" needs at least one sensor that answers (UD-PK2). The whole path from states to text, for a card with no rooms.
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://ha.example:8123/");
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const { default: ok, STANDARD } = await import("../custom_components/windowlit/www/windowlit/fn/all-ok.js");
function says(states) {
  const S = Object.fromEntries(Object.entries(states).map(([id, [state, device_class]]) => [id, { entity_id: id, state, last_changed: new Date().toISOString(), attributes: { device_class, friendly_name: id } }]));
  const h = { states: S, entities: {}, devices: {}, connected: true, language: "en" }, indoor = { innerHTML: "", querySelector: () => null, contains: () => false };
  const k = { isAdmin: () => false, getAttribute: () => null, _config: {}, _data: { entityList: { garageDoor: {} }, roomGroups: [], room: [], surroundings: {} }, _entRoom: () => null, _roomGroup: {}, _hass: h, _scen: {},
    shadowRoot: { activeElement: null, querySelector: () => null }, _readOut: async () => null };
  const o = Object.assign(Object.create(ok), { k, h, g: { ...STANDARD }, indoor, statusEl: {}, rad: { classList: { toggle() {} }, querySelector: () => null, querySelectorAll: () => [] } });
  o.poster = o.verification(h); o.hiddenOnes = []; o.draw();
  return indoor.innerHTML;
}
test("a home without sensors is not called good", () => {
  for (const states of [{}, { "light.a": ["off"], "sun.sun": ["above_horizon"] }]) { const s = says(states); assert.match(s, /No sensors connected/); assert.doesNotMatch(s, /looks good/); }
});
test("sensors that do not answer are not called good", () => {
  const s = says({ "lock.a": ["unavailable"], "binary_sensor.b": ["unknown", "door"], "binary_sensor.c": ["unavailable", "smoke"] });
  assert.match(s, /No sensor is responding/); assert.doesNotMatch(s, /looks good/);
});
test("one answering sensor is enough, and the text says how many answered", () => {
  assert.match(says({ "lock.a": ["locked"], "binary_sensor.b": ["unavailable", "door"] }), /Everything looks good.*Sensors responding: 1/);
});

// The quick card's rows and its one-line summary, and the house check, make the same promise.
const { homeStatus } = await import("../custom_components/windowlit/www/windowlit/fn/home-status.js");
const { summary } = await import("../custom_components/windowlit/www/windowlit/fn/quick-model.js");
const { HouseCheck } = await import("../custom_components/windowlit/www/windowlit/fn/house-check.js");
const row = (state, device_class, extra) => ({ state, last_changed: new Date().toISOString(), attributes: { device_class, friendly_name: "x", ...extra } });
const BATTERY = { unit_of_measurement: "%" };
const HOMES = [
  ["no sensors", {}, "No locks or door sensors", "No alarms or battery sensors", false],
  ["only silent sensors", { "lock.a": row("unavailable"), "binary_sensor.d": row("unknown", "door"), "binary_sensor.r": row("unavailable", "smoke"), "sensor.b": row("unavailable", "battery", BATTERY) },
    "No lock or door sensor is responding", "No alarm or battery sensor is responding", false],
  ["everything answers", { "lock.a": row("locked"), "binary_sensor.d": row("off", "door"), "binary_sensor.r": row("off", "smoke"), "sensor.b": row("80", "battery", BATTERY) },
    "Everything is locked and closed", "Nothing needs you", true],
  ["only locks", { "lock.a": row("locked") }, "Everything is locked", "No alarms or battery sensors", true],
  ["only batteries", { "sensor.b": row("80", "battery", BATTERY) }, "No locks or door sensors", "Nothing needs you", true],
];
for (const [name, states, secure, needs, calm] of HOMES) test(`the quick card in a home with ${name}`, () => {
  const all = homeStatus({ states }, {});
  assert.equal(all[1].text, secure); assert.equal(all[2].text, needs);
  assert.equal(summary(all, "All calm") !== null, calm);
});
test("a silent alarm does not hide an open door or a flat battery", () => {
  const all = homeStatus({ states: { "binary_sensor.d": row("on", "door"), "lock.a": row("unavailable"), "binary_sensor.r": row("unavailable", "smoke"), "sensor.b": row("3", "battery", BATTERY) } }, {});
  assert.equal(all[1].level, "warning"); assert.equal(all[2].level, "warning");
});
test("the house check only says that everything is closed when the sensors answer", () => {
  const says = (give) => { const c = new HouseCheck({ _hass: { language: "en" } }); c.startUp({ poster: [], isLit: [], give }); return c.html(); };
  assert.match(says({ tot: 2, responding: 2 }), />Everything is closed, locked and off\.</);
  assert.match(says({ tot: 2, responding: 1 }), /Everything that responds is closed.*1 sensor not responding/s);
  assert.match(says({ tot: 2, responding: 0 }), /No sensor is responding.*Check doors and locks yourself/s);
  for (const none of [{ tot: 0, responding: 0 }, undefined]) { const s = says(none); assert.match(s, /No sensors connected/); assert.doesNotMatch(s, /Everything/); }
});

test('a smoke alarm that does not answer is told before a flat battery, and neither hides the other', async () => {
  const F = '../custom_components/windowlit/www/windowlit/fn/', { homeStatus } = await import(F + 'home-status.js'), { stripHtml, everything } = await import(F + 'quick-warnings.js');
  const at = (m) => new Date(Date.now() - m * 6e4).toISOString(), row = (state, device_class, name, m = 60, x = {}) => ({ state, last_changed: at(m), attributes: { device_class, friendly_name: name, ...x } });
  const home = (more) => ({ language: 'en', entities: {}, devices: {}, states: { 'binary_sensor.smoke_k': row('off', 'smoke', 'Kitchen smoke'), 'binary_sensor.door': row('off', 'door', 'Front door'), ...more } });
  const need = (h) => homeStatus(h).find((s) => s.id === 'need');
  const deaf = { 'binary_sensor.smoke_g': row('unavailable', 'smoke', 'Garage smoke') }, flat = { 'sensor.b': row('3', 'battery', 'Bedroom sensor battery', 60, { unit_of_measurement: '%' }) };
  const both = home({ ...deaf, ...flat }), s = need(both); assert.match(s.text, /Garage smoke is not responding/); assert.deepEqual(s.ents, ['binary_sensor.smoke_g', 'sensor.b']); assert.match(s.under, /Replace battery: Bedroom sensor/);
  assert.match(stripHtml(both, [s]), /Garage smoke is not responding.*\+ 1 more/s); assert.deepEqual(everything(both, [s]).ents, s.ents);
  const alone = need(home(deaf)); assert.equal(alone.level, 'warning'); assert.equal(alone.under, ''); assert.doesNotMatch(stripHtml(home(deaf), [alone]), /more/);
  assert.match(need(home(flat)).text, /Replace battery/); assert.equal(need(home({})).level, 'ok');
  assert.match(need(home({ 'binary_sensor.smoke_g': row('unavailable', 'smoke', 'Garage smoke', 3), ...flat })).text, /Replace battery/, 'a short break is waited out');
  assert.equal(need(home({ ...deaf, 'binary_sensor.smoke_k': row('on', 'smoke', 'Kitchen smoke') })).level, 'alarm');
});
