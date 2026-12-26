process.env.TZ = 'Europe/Stockholm';
import test from 'node:test';
import assert from 'node:assert/strict';

// Findings of the outside review before 1.0: G-003, G-008, G-009, G-010, G-011, G-012, G-013. Each was red in 0.4.7.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
const F = '../custom_components/windowlit/www/windowlit/fn/', { departures } = await import(F + 'dashboard-state.js'), { findEnergy } = await import(F + 'system/energy-find.js'), { Security } = await import(F + 'security.js');
const energy = (await import(F + 'energy.js')).default, idle = (await import(F + 'idle.js')).default;

test('G-003: a departure after midnight keeps its clock time the nights the clocks change', () => {
  const next = (day) => departures({ language: 'en', states: { 'sensor.b': { state: '0', attributes: {} }, 'sensor.l': { state: '00:10', attributes: {} } } }, { entity: 'sensor.b', later: 'sensor.l' }, +new Date(day + 'T23:50:00')).now;
  for (const day of ['2026-03-28', '2026-03-29', '2026-03-30', '2026-10-24', '2026-10-25', '2026-10-26']) assert.equal(next(day), 'In 20 min', day);
});

const P = (w, unit = 'W', more = {}) => ({ state: String(w), attributes: { device_class: 'power', state_class: 'measurement', unit_of_measurement: unit, ...more } });
const meter = (states, entities = {}) => { const h = { states, entities, language: 'en' }, e = Object.assign(Object.create(energy), { k: { _config: {}, _data: {}, _fn: null, _hass: h } }); return { e, h, total: () => e.cfg(h).total }; };
test('G-010: the 3D view reads a meter in the unit it has, as the dashboard does', () => {
  assert.equal(meter({ 'sensor.total_power': P(1500, 'mW'), 'sensor.house_total_power': P(2) }).total(), 'sensor.house_total_power', '2 W is more than 1 500 mW');
  assert.equal(meter({ 'sensor.total_power': P(1, 'MW'), 'sensor.house_total_power': P(900, 'kW') }).total(), 'sensor.total_power');
  assert.equal(meter({ 'sensor.total_power': P(5, 'horses') }).total(), null, 'an unknown unit is not watts');
});
test('G-012: a meter that is silent when the page opens is found when it answers, and one that is found stays', () => {
  const m = meter({ 'sensor.total_power': { ...P(0), state: 'unavailable' } }); assert.equal(m.total(), null); assert.equal(m.total(), null); m.h.states['sensor.total_power'] = P(500); assert.equal(m.total(), 'sensor.total_power');
  m.h.states['sensor.house_total_power'] = P(9000); m.h.entities = { 'sensor.house_total_power': { entity_id: 'sensor.house_total_power' } }; assert.equal(m.total(), 'sensor.total_power');
  const late = meter({}); assert.equal(late.total(), null); late.h.states['sensor.total_power'] = P(5); late.h.entities = { 'sensor.total_power': { entity_id: 'sensor.total_power' } }; assert.equal(late.total(), 'sensor.total_power', 'an entity that came later');
});
test('G-008: the entities of the home are read once, however many appliances there are', async () => {
  let reads = 0; const states = {}, list = {}, uses = [];
  for (let i = 0; i < 2000; i++) list['sensor.x' + i] = { entity_id: 'sensor.x' + i, device_id: 'd' + i };
  for (let i = 0; i < 100; i++) { states[`sensor.x${i}`] = { state: '1', attributes: { device_class: 'energy', state_class: 'total_increasing', unit_of_measurement: 'kWh' } }; list[`sensor.p${i}`] = { entity_id: `sensor.p${i}`, device_id: 'd' + i }; states[`sensor.p${i}`] = P(i + 1); uses.push({ stat_consumption: `sensor.x${i}` }); }
  const entities = new Proxy(list, { ownKeys: (t) => { reads++; return Reflect.ownKeys(t); } }), h = { language: 'en', config: { currency: 'SEK' }, states, entities, devices: {}, callWS: async (m) => (m.type === 'energy/get_prefs' ? { energy_sources: [], device_consumption: uses } : {}) };
  const found = JSON.stringify(await findEnergy(h)); assert.ok(found.includes('sensor.p7'), 'the power sensor beside the meter is still found'); assert.ok(reads <= 6, `${reads} times`);
});

test('G-011: a camera that does not answer is told at the top', () => {
  const at = new Date(Date.now() - 36e5).toISOString(), S = (state, name, dc) => ({ state, last_changed: at, attributes: { friendly_name: name, ...(dc && { device_class: dc }) } });
  const line = (cams) => { const states = { 'lock.front': S('locked', 'Front door'), ...Object.fromEntries(cams.map(([n, s]) => [`camera.${n.toLowerCase()}`, S(s, n)])) }; for (const [id, s] of Object.entries(states)) s.entity_id = id;
    const o = new Security({ _hass: { states, language: 'en', entities: {}, devices: {} }, _config: {}, _childMode: () => false, _data: { room: [], openings: [] }, profileAllows: () => true, _name: (e) => states[e].attributes.friendly_name }); o.plan = () => ''; return /<p class="sgk-sam"[^>]*data-niva="(\w+)">([^<]*)</.exec(o.html()).slice(1, 3); };
  const dead = line([['Drive', 'unavailable']]); assert.equal(dead[0], 'ser'); assert.match(dead[1], /not responding: .*Drive/); assert.doesNotMatch(dead[1], /All quiet/);
  const both = line([['Drive', 'unavailable'], ['Garden', 'idle']]); assert.match(both[1], /Drive/); assert.doesNotMatch(both[1], /Garden|All quiet/); assert.match(line([['Garden', 'idle']])[1], /All quiet/);
});

// ---------- the wall screen ----------
const listeners = {}; let ticks = [], focused = null;
const el = () => { const kids = {}, e = { style: {}, hidden: false, className: '', on: {}, setAttribute() {}, remove() {}, append() {}, replaceChildren() {}, contains: () => false, matches: () => e.over, addEventListener(n, f) { e.on[n] = f; }, querySelector: (s) => (kids[s] ??= el()), innerHTML: '', textContent: '' }; return e; };
function wall() {
  globalThis.document = { createElement: el, addEventListener() {}, removeEventListener() {} }; for (const n of Object.keys(listeners)) delete listeners[n]; ticks = [];
  globalThis.window.addEventListener = (n, f) => { listeners[n] = f; }; globalThis.window.removeEventListener = () => {};
  const real = globalThis.setInterval; globalThis.setInterval = (f, ms) => { ticks.push({ f, ms }); return ticks.length; };
  const k = { _config: {}, shadowRoot: { activeElement: null }, _canvas: { focus() { focused = 'canvas'; } }, _fn: { profile: () => 'alla' }, _hassLive: { states: { 'image.door': { attributes: { entity_picture: '/p?token=1' } } } } }, o = Object.assign(Object.create(idle), { update() {}, clearAll() {} });
  try { o.start({ card: k, rotation: { append() {} } }); o.showRing({ cctv: { nameLabel: 'Door', image: 'image.door' } }); } finally { globalThis.setInterval = real; } return { o, k };
}
test('G-013: Tab wakes the dark screen and still moves on; Shift alone does nothing', () => {
  const { o } = wall(); o.closeRing(); const key = (k) => { const e = { type: 'keydown', key: k, stopped: 0, preventDefault() { e.stopped++; }, stopPropagation() { e.stopped++; } }; listeners.keydown(e); return e; };
  o.night.hidden = false; assert.equal(key('Shift').stopped, 0); assert.equal(o.night.hidden, false); assert.equal(key('Tab').stopped, 0, 'the browser moves the focus'); assert.equal(o.night.hidden, true);
  o.night.hidden = false; assert.equal(key('Enter').stopped, 2, 'any other key only wakes'); assert.equal(o.night.hidden, true);
});
test('G-009: a mouse that lies still over the picture of the door does not fetch pictures for ever', () => {
  const real = Date.now; let now = 1e12; Date.now = () => now;
  try {
    const { o } = wall(), img = o.ringEl.querySelector('.inne') && o.ringEl.querySelector('img'), tick = ticks.find((t) => t.ms === 3000).f, src = () => { const was = img.src; now += 3000; tick(); return img.src !== was; };
    let n = 0; for (let i = 0; i < 100; i++) if (src()) n++; assert.ok(n >= 8 && n <= 10, `${n} pictures in five minutes`);
    o.ringEl.onpointermove(); assert.equal(src(), true, 'a movement fetches again'); assert.equal(o.ringEl.hidden, false, 'and the last picture has stayed');
  } finally { Date.now = real; }
});
