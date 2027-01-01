/* The card of a connected thing that is tapped in 3D: every kind with all, some and none of its values, a device that does not answer, two cars, guests, and what never happens: a tap that starts something. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/', json = async (path) => JSON.parse(await readFile(new URL(W + path, import.meta.url), 'utf8'));
const { TYPES, linksOf, types } = await import(W + 'kit.js'); await types(json);
const { cardFor, showCard } = await import(W + 'thing-card.js'), { cardOf, kindOf, workOf } = await import(W + 'item-state.js'), { Control } = await import(W + 'control.js'), { updateThing } = await import(W + 'thing-signs.js'), { levelOf } = await import(W + 'system/ev-find.js');

/* As much of a panel as the card needs. */
class Panel {
  constructor() { this.hidden = true; this.nodes = []; this.drawn = 0; this.wrote = 0; this.attrs = {}; }
  set innerHTML(v) { this.html = v; this.drawn++; this.nodes = this.read(v); }
  get innerHTML() { return this.html; }
  read(html) {
    return [...html.matchAll(/<(\w+)([^>]*)>([^<]*)/g)].map(([, tag, attrs, text]) => {
      const P = this, un = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&'), a = Object.fromEntries([...attrs.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, n, v]) => [n, un(v)])); let said = un(text);
      return { tag, a, dataset: Object.fromEntries(Object.entries(a).filter(([n]) => n.startsWith('data-')).map(([n, v]) => [n.slice(5), v])), get textContent() { return said; }, set textContent(x) { said = x; P.wrote++; }, set innerHTML(x) { P.wrote++; P.nodes = P.nodes.filter((q) => !(q.a['data-e'] === a['data-control'] && q.a.role === 'switch')).concat(P.read(x)); }, focus() { P.focused = this; }, get firstElementChild() { return P.nodes.find((q) => q.a['data-e'] === a['data-control'] && q.a.role === 'switch'); } };
    });
  }
  querySelectorAll(s) { const [, n, v] = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(s) || []; return this.nodes.filter((q) => (s === '.x' ? q.a.class === 'x' : n && n in q.a && (v === undefined || q.a[n] === v))); }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  setAttribute(n, v) { this.attrs[n] = v; }
  contains(q) { return this.nodes.includes(q); }
}
/* devices: { id: { name, e: { entity_id: [state, attributes, registry] } } }. things: { id: [type, entity] }. */
function home(devices, things, { user = {}, config = {}, fn = null, states = {}, hides } = {}) {
  const h = { connected: true, language: 'en', locale: { language: 'en', time_format: '24' }, user, config: { unit_system: { temperature: '°C' } }, devices: {}, entities: {}, states: {}, sent: [], callService: async (...a) => { h.sent.push(a.slice(0, 3)); } };
  for (const [d, { name, e }] of Object.entries(devices)) { h.devices[d] = { id: d, name }; for (const [id, [state, attributes = {}, r = {}]] of Object.entries(e)) { h.entities[id] = { entity_id: id, device_id: d, ...r }; if (state !== null) h.states[id] = { entity_id: id, state, attributes: { friendly_name: `${name} ${id.split('.')[1].replace(/_/g, ' ')}`, ...attributes }, last_changed: new Date().toISOString(), last_updated: new Date().toISOString() }; } }
  Object.assign(h.states, states);
  const panel = new Panel(), more = [], said = [], k = { _hass: h, _hassLive: h, _config: config, _panel: panel, _fn: fn, _data: { planItems: Object.fromEntries(Object.entries(things).map(([id, [type, ent]]) => [id, { type, nameLabel: TYPES[type].nameLabel, ent }])) }, _fmStorage: {}, shadowRoot: { activeElement: null }, _common: { ask: {} },
    _stat: (e) => k._hass.states[e], _name: (e) => k._hass.states[e]?.attributes?.friendly_name || e, _closePanel() { panel.hidden = true; }, _moreInfo: (e) => more.push(e), _interlockMedd: () => said.push('blocked'), profileAllows: (e) => !hides?.(e), _hides: (e) => !!hides?.(e), isAdmin: () => false, getAttribute: () => null };
  const c = (k._control = Object.assign(Object.create(Control.prototype), { k, waiting: new Map(), ver: 0, receipt: (x) => said.push(x), draw() {} }));
  const set = (id, state, attributes) => { const s = h.states[id]; k._hass = k._hassLive = { ...k._hass, states: { ...k._hass.states, [id]: { ...s, state, attributes: { ...s.attributes, ...attributes } } } }; updateThing(k); };
  const tap = async (ent) => { panel.hidden = true; more.length = 0; const r = c.press(ent); for (let i = 0; i < 6; i++) await new Promise((ok) => setImmediate(ok)); clearInterval(k._thingT); return r; };
  /* What a person reads: State first, then the rows, and the switches. */
  const read = () => (panel.hidden ? null : { name: panel.nodes.find((q) => q.tag === 'h2').textContent, state: panel.querySelector('[data-thing]').textContent, rows: Object.fromEntries(panel.querySelectorAll('[data-value]').map((q) => [q.a['data-value'], q.textContent])), buttons: panel.nodes.filter((q) => q.a.role === 'switch').map((q) => q.a['data-e']), info: !!panel.querySelector('[data-act="info"]') });
  return { h, k, c, panel, more, said, set, tap, read };
}
/* A card that fails falls back to the box of Home Assistant, and says so in the console: here that is an error. */
const wrong = [], log = console.error; console.error = (...a) => { if (String(a[0]).startsWith('sg-hus-3d: thing')) wrong.push(a[1]); log(...a); }; test.afterEach(() => assert.deepEqual(wrong.splice(0), []));
const T = (u = '°C') => ({ device_class: 'temperature', unit_of_measurement: u }), P = { device_class: 'power', unit_of_measurement: 'W' }, KW = { device_class: 'power', unit_of_measurement: 'kW' }, KWH = { device_class: 'energy', unit_of_measurement: 'kWh' }, PCT = { device_class: 'battery', unit_of_measurement: '%' }, KM = { device_class: 'distance', unit_of_measurement: 'km' }, B = (device_class) => ({ device_class });

/* Each kind: the thing, what it is connected to, everything its device can have, which half is left, and what the card says then. */
const car = (more = {}) => ({ 'device_tracker.volt': ['home'], 'sensor.volt_battery': ['64.4', PCT], 'sensor.volt_12v_battery': ['91', PCT], 'sensor.volt_charge_limit': ['80', PCT], 'binary_sensor.volt_charging': ['on', B('battery_charging')], 'sensor.volt_range': ['312', KM], 'sensor.volt_odometer': ['48211', KM], 'sensor.volt_charger_power': ['7.4', KW], ...more });
const KINDS = {
  car: { type: 'carSedan', ent: 'device_tracker.volt', name: 'Volt', e: car(), half: ['sensor.volt_battery'], full: ['Home · Charging', { battery: '64 %', power: '7.4 kW', range: '312 km' }], some: ['Home', { battery: '64 %' }] },
  charger: { type: 'evCharger', ent: 'sensor.box_status', name: 'Box', e: { 'sensor.box_status': ['charging', B('enum')], 'sensor.box_power': ['7360', P], 'sensor.box_power_phase_1': ['2400', P], 'sensor.box_session_energy': ['5.25', KWH], 'sensor.box_lifetime_energy': ['4211', KWH] }, half: ['sensor.box_power'], full: ['Charging', { power: '7,360 W', charged: '5.25 kWh' }], some: ['Charging', { power: '7,360 W' }] },
  pump: { type: 'airHeatPumpIndoorUnit', ent: 'climate.air', name: 'Heat pump outdoor unit', e: { 'climate.air': ['heat', { hvac_action: 'heating', current_temperature: 20.5, temperature: 21 }], 'sensor.air_outside_temperature': ['-4.5', T()], 'sensor.air_compressor_temperature': ['61', T()], 'sensor.air_power': ['870', P], 'sensor.air_heat_output': ['3100', P] }, half: ['sensor.air_power'], full: ['Heating', { outside: '-4.5 °C', inside: '20.5 °C', goal: '21 °C', power: '870 W' }], some: ['Heating', { inside: '20.5 °C', goal: '21 °C', power: '870 W' }] },
  bath: { type: 'roundTub', ent: 'climate.spa', name: 'AirJet Spa', e: { 'climate.spa': ['heat', { hvac_action: 'heating', current_temperature: 34, temperature: 38 }], 'binary_sensor.spa_bubbles': ['off'], 'sensor.spa_power': ['2010', P] }, half: ['binary_sensor.spa_bubbles'], full: ['Heating · 34 → 38 °C', { goal: '38 °C', bubbles: 'Off', power: '2,010 W' }], some: ['Heating · 34 → 38 °C', { goal: '38 °C', bubbles: 'Off' }] },
  washer: { type: 'washer', ent: 'sensor.wash_status', name: 'Washer', e: { 'sensor.wash_status': ['running'], 'binary_sensor.wash_door': ['off', B('door')], 'sensor.wash_power': ['410', P] }, half: ['binary_sensor.wash_door'], full: ['Running', { door: 'Closed', power: '410 W' }], some: ['Running', { door: 'Closed' }] },
  fridge: { type: 'twinDoorFridge', ent: 'binary_sensor.cold_fridge_door', name: 'Kitchen cold', e: { 'binary_sensor.cold_fridge_door': ['off', B('door')], 'binary_sensor.cold_freezer_door': ['on', B('door')], 'sensor.cold_fridge_temperature': ['4', T()], 'sensor.cold_freezer_temperature': ['-18', T()], 'sensor.cold_fridge_target_temperature': ['3', T()] }, half: ['sensor.cold_fridge_temperature'], full: ['Open', { fridge: '4 °C', freezer: '-18 °C' }], some: ['Closed', { temperature: '4 °C' }] },
  freezer: { type: 'freezerchest', ent: 'binary_sensor.box_door', name: 'Freezer', e: { 'binary_sensor.box_door': ['off', B('door')], 'sensor.box_temperature': ['-19.5', T()], 'sensor.box_power': ['62', P] }, half: ['sensor.box_temperature'], full: ['Closed', { temperature: '-19.5 °C', power: '62 W' }], some: ['Closed', { temperature: '-19.5 °C' }] },
  oven: { type: 'ugn', ent: 'binary_sensor.oven_door', name: 'Oven', e: { 'binary_sensor.oven_door': ['off', B('door')], 'sensor.oven_temperature': ['180', T()], 'sensor.oven_power': ['2100', P] }, half: ['sensor.oven_temperature'], full: ['Closed', { temperature: '180 °C', power: '2,100 W' }], some: ['Closed', { temperature: '180 °C' }] },
  thermostat: { type: 'waterHeater', ent: 'water_heater.tank', name: 'Tank', e: { 'water_heater.tank': ['eco', { current_temperature: 52, temperature: 55 }], 'sensor.tank_power': ['1990', P] }, half: ['sensor.tank_power'], full: ['On', { temperature: '52 °C', goal: '55 °C', power: '1,990 W' }], some: ['On', { temperature: '52 °C', goal: '55 °C', power: '1,990 W' }] },
  meter: { type: 'weatherStation', ent: 'sensor.yard_temperature', name: 'Yard', e: { 'sensor.yard_temperature': ['3.5', T()], 'sensor.yard_humidity': ['88', { device_class: 'humidity', unit_of_measurement: '%' }] }, half: ['sensor.yard_humidity'], full: ['3.5 °C', { humidity: '88 %' }], some: ['3.5 °C', { humidity: '88 %' }] },
};
const only = (e, keep) => Object.fromEntries(Object.entries(e).filter(([id]) => keep.includes(id))), silentE = (e) => Object.fromEntries(Object.entries(e).map(([id, [, a, r]]) => [id, ['unavailable', Object.fromEntries(Object.entries(a || {}).filter(([n]) => /^(device_class|unit_of_measurement)$/.test(n))), r]]));
for (const [name, K] of Object.entries(KINDS)) {
  const at = (e, o) => home({ d: { name: K.name, e } }, { fm_1: [K.type, K.ent] }, o);
  test(`${name}: all values, half of them, and the same layout`, async () => {
    for (const [e, [state, rows]] of [[K.e, K.full], [only(K.e, [K.ent, ...K.half]), K.some]]) {
      const x = at(e); assert.equal(await x.tap(K.ent), false); const c = x.read(); assert.ok(c, name); assert.equal(c.name, TYPES[K.type].nameLabel); assert.equal(c.state, state); assert.deepEqual(c.rows, rows); assert.deepEqual(Object.keys(c.rows), Object.keys(rows), 'in the same order'); assert.equal(c.info, true);
      assert.match(x.panel.html, /^<div class="ph"><h2>[\s\S]*<dl><dt>State<\/dt><dd role="status" data-thing=[\s\S]*<\/dl><\/div>[\s\S]*data-act="info"[^>]*>More info<\/button>$/); assert.equal(x.panel.focused.a.class, 'x'); assert.deepEqual([x.h.sent, x.more], [[], []], 'nothing is sent, and no other box opens');
    }
  });
  test(`${name}: nothing more than its own entity is as it was`, async () => {
    const e = only(K.e, [K.ent]); if (/climate|water_heater/.test(K.ent)) e[K.ent] = [e[K.ent][0], {}];
    for (const x of [at(e), (() => { const y = at(e); y.h.entities = {}; return y; })()]) {
      await x.tap(K.ent); const c = x.read(); if (!workOf(K.type)) { assert.equal(c, null); assert.deepEqual(x.more, [K.ent], 'the dialog of Home Assistant, as before'); continue; }
      assert.deepEqual([c.rows, c.buttons, c.info], [{}, [], true]); assert.equal(x.k._thingCard, null); assert.equal(x.panel.html.replace(/\s+/g, ' ').match(/<d[td]/g).length, 2, 'the panel as before');
    }
  });
  test(`${name}: a device that does not answer says so, and has no rows`, async () => {
    const x = at(silentE(K.e)); await x.tap(K.ent); const c = x.read(); assert.deepEqual([c.state, c.rows, c.info], ['Not responding', {}, true]); assert.doesNotMatch(x.panel.html, /NaN|undefined|null|unavailable/);
    const y = at(K.e); await y.tap(K.ent); for (const id of Object.keys(K.e)) y.set(id, 'unavailable', { current_temperature: null }); assert.deepEqual([y.read().state, y.read().rows], ['Not responding', {}], 'also while it is open');
  });
}

test('the values follow while the card is open, and only what has changed is written', async () => {
  const K = KINDS.car, x = home({ d: { name: K.name, e: K.e } }, { fm_1: [K.type, K.ent] }); await x.tap(K.ent); assert.equal(x.panel.drawn, 1); updateThing(x.k); assert.equal(x.panel.wrote, 0);
  x.set('sensor.volt_battery', '65'); assert.equal(x.read().rows.battery, '65 %'); assert.deepEqual([x.panel.drawn, x.panel.wrote], [1, 1]);
  x.k.shadowRoot.activeElement = x.panel.querySelector('[data-act="info"]'); x.set('binary_sensor.volt_charging', 'off'); assert.equal(x.read().state, 'Home · Not charging'); assert.equal('power' in x.read().rows, false); assert.equal(x.panel.focused.a['data-act'], 'info', 'the focus stays on the button');
  x.set('device_tracker.volt', 'not_home'); assert.equal(x.read().state, 'Away · Not charging'); x.panel.hidden = true; const n = x.panel.wrote; x.set('sensor.volt_battery', '10'); assert.equal(x.panel.wrote, n, 'a closed panel is left alone'); assert.equal(x.k._thingCard, null);
});
test('another panel in the same place is never written in', async () => {
  const K = KINDS.car, x = home({ d: { name: K.name, e: K.e } }, { fm_1: [K.type, K.ent] }); await x.tap(K.ent); x.panel.innerHTML = '<h2>The Wi-Fi network</h2>'; const n = x.panel.wrote; x.set('sensor.volt_battery', '12'); assert.equal(x.panel.wrote, n); assert.equal(x.k._thingCard, null);
});
test('the car of the house file itself, which is not put out as a thing, has the same card', async () => {
  const at = (o) => { const x = home({ a: { name: 'Volt', e: car() } }, {}, o); x.k._data.entityList = { car_place: 'device_tracker.volt' }; return x; }, x = at();
  assert.equal(await x.tap('device_tracker.volt'), false); assert.deepEqual([x.read().name, x.read().state, x.read().rows.battery, x.h.sent, x.more], ['Car', 'Home · Charging', '64 %', [], []]);
  x.k._data.entityList = {}; await x.tap('device_tracker.volt'); assert.equal(x.read(), null, 'a tracker that is not the car is as before');
  const hidden = at({ hides: () => true }); await hidden.tap('device_tracker.volt'); assert.equal(hidden.read(), null, 'not on the screen of a child');
  const both = home({ a: { name: 'Volt', e: car() } }, { fm_1: ['carSedan', 'device_tracker.volt'] }); both.k._data.entityList = { car_place: 'device_tracker.volt' }; await both.tap('device_tracker.volt'); assert.equal(both.read().name, TYPES.carSedan.nameLabel, 'one that is put out keeps its name');
});
test('two cars: each has its own values, and the charger only names a car when there is one that it can be', async () => {
  const leaf = { 'device_tracker.leaf': ['not_home'], 'sensor.leaf_battery': ['22', PCT], 'binary_sensor.leaf_plug': ['off', B('plug')], 'sensor.leaf_range': ['70', KM] }, box = { 'sensor.box_status': ['charging', B('enum')], 'sensor.box_power': ['7360', P] };
  const all = (more = {}, things = {}) => home({ a: { name: 'Volt', e: car() }, b: { name: 'Leaf', e: { ...leaf, ...more } }, c: { name: 'Box', e: box }, d: { name: 'Second box', e: { 'sensor.second_status': [more.second || 'disconnected', B('enum')] } } }, { fm_1: ['carSedan', 'device_tracker.volt'], fm_2: ['carHatchback', 'device_tracker.leaf'], fm_3: ['evCharger', 'sensor.box_status'], ...things });
  const x = all(); await x.tap('device_tracker.volt'); assert.deepEqual([x.read().state, x.read().rows.battery, x.read().rows.range], ['Home · Charging', '64 %', '312 km']);
  await x.tap('device_tracker.leaf'); assert.deepEqual([x.read().state, x.read().rows], ['Away · Not charging', { battery: '22 %', range: '70 km' }]);
  await x.tap('sensor.box_status'); assert.equal(x.read().rows.car, 'Volt · 64 %');
  const both = all({ 'device_tracker.leaf': ['home'], 'binary_sensor.leaf_plug': ['on', B('plug')] }); await both.tap('sensor.box_status'); assert.equal('car' in both.read().rows, false, 'both have a cable in: nobody knows');
  const mute = all({ 'device_tracker.leaf': ['home'], 'binary_sensor.leaf_plug': ['on', B('plug')], 'sensor.leaf_battery': [null] }); await mute.tap('sensor.box_status'); assert.equal('car' in mute.read().rows, false, 'also when the other one does not say how full it is');
  const away = all({ 'binary_sensor.leaf_plug': ['on', B('plug')] }); await away.tap('sensor.box_status'); assert.equal(away.read().rows.car, 'Volt · 64 %', 'a car that charges somewhere else is not at this charger');
  const two = home({ a: { name: 'Volt', e: car() }, c: { name: 'Box', e: box }, d: { name: 'Second box', e: { 'sensor.second_status': ['charging', B('enum')] } } }, { fm_1: ['carSedan', 'device_tracker.volt'], fm_3: ['evCharger', 'sensor.box_status'], fm_4: ['evCharger', 'sensor.second_status'] }); await two.tap('sensor.box_status'); assert.equal('car' in two.read().rows, false, 'two chargers at work');
});
test('the battery of a car is the one that the energy view reads, never the small one or the limit', () => {
  const x = home({ d: { name: 'Volt', e: car() } }, { fm_1: ['car', 'device_tracker.volt'] }); assert.equal(levelOf(x.h, 'd').id, 'sensor.volt_battery'); assert.equal(cardFor(x.k, 'device_tracker.volt').rows[0].text, '64 %');
});
test('the values are found by the device, in any language, and not by what the thing or its neighbour is called', async () => {
  const x = home({ d: { name: 'Bilen', e: { 'device_tracker.bilen': ['home'], 'sensor.bilen_batteriniva': ['40', PCT], 'sensor.bilen_rackvidd': ['200', KM], 'sensor.bilen_bransleniva': ['55', { unit_of_measurement: '%' }] } }, n: { name: 'Bilen 2', e: { 'sensor.bilen_range': ['999', KM] } } }, { fm_1: ['carEstate', 'device_tracker.bilen'] });
  await x.tap('device_tracker.bilen'); assert.deepEqual(x.read().rows, { battery: '40 %', fuel: '55 %', range: '200 km' });
  for (const [out, inside] of [['utomhustemperatur', 'inomhustemperatur'], ['aussentemperatur', 'innentemperatur'], ['buitentemperatuur', 'binnentemperatuur'], ['temperature_exterieure', 'temperature_interieure'], ['ulkolampotila', 'sisalampotila'], ['utendorstemperatur', 'innendorstemperatur']]) {
    const y = home({ d: { name: 'Outdoor unit', e: { 'sensor.vp_status': ['heating'], [`sensor.vp_${out}`]: ['-7', T()], [`sensor.vp_${inside}`]: ['20', T()], 'sensor.vp_framledning': ['41', T()] } } }, { fm_1: ['groundSourceHeatPump', 'sensor.vp_status'] }); await y.tap('sensor.vp_status'); assert.deepEqual(y.read().rows, { outside: '-7 °C', inside: '20 °C' }, out);
  }
});
test('what is hidden, turned off or a setting in Home Assistant has no row', async () => {
  for (const r of [{ hidden: true }, { disabled_by: 'user' }, { entity_category: 'config' }]) { const x = home({ d: { name: 'Washer', e: { 'sensor.w': ['running'], 'binary_sensor.w_door': ['off', B('door'), r] } } }, { fm_1: ['washer', 'sensor.w'] }); await x.tap('sensor.w'); assert.deepEqual(x.read().rows, {}, JSON.stringify(r)); }
});
test('a washing machine that is connected by its door says what the machine says, and a time left is still said', async () => {
  const x = home({ d: { name: 'Washer', e: { 'binary_sensor.w_door': ['off', B('door')], 'sensor.w_status': ['running'] } } }, { fm_1: ['washer', 'binary_sensor.w_door'] }); await x.tap('binary_sensor.w_door'); assert.deepEqual([x.read().state, x.read().rows], ['Running', { door: 'Closed' }]);
  const end = new Date(Date.now() + 25 * 60e3).toISOString(), r = (translation_key) => ({ platform: 'home_connect', translation_key }), y = home({ d: { name: 'Dishwasher', e: { 'sensor.dw_state': ['run', B('enum'), r('operation_state')], 'sensor.dw_end': [end, B('timestamp'), r('program_finish_time')], 'binary_sensor.dw_door': ['off', B('door'), r('door')] } } }, { fm_1: ['dishwasher', 'sensor.dw_state'] });
  await y.tap('sensor.dw_state'); assert.match(y.read().state, /^Running · 2[45] min left, done \d\d:\d\d$/); assert.deepEqual(y.read().rows, { door: 'Closed' });
});

// ---------- a tap never starts anything ----------
const CONNECTABLE = Object.keys(TYPES).filter((type) => linksOf(TYPES[type]).length), CARD = CONNECTABLE.filter((type) => cardOf(type));
test('a tap on a thing with a card sends nothing, whatever it is connected to and how it is', async () => {
  assert.ok(CARD.length > 80); let n = 0;
  for (const type of CARD) for (const d of linksOf(TYPES[type])) {
    if (d === 'media_player' || !cardOf(type, `${d}.x`)) continue; n++;   // a speaker opens its player
    const x = home({ d: { name: 'Thing', e: { [`${d}.x`]: ['off'], 'sensor.x_power': ['5', P] } } }, { fm_1: [type, `${d}.x`] }); for (const s of ['off', 'on', 'unavailable']) { x.set(`${d}.x`, s); await x.tap(`${d}.x`); await x.tap(`${d}.x`); assert.deepEqual(x.h.sent, [], `${type} ${d} ${s}`); assert.ok(x.read() || x.more.length, `${type} ${d} ${s}: something is shown`); }
  }
  assert.ok(n > 120, String(n));
});
test('a fan, a coffee maker, a plug and a grill have a switch in the card, and it asks first where control.js asks', async () => {
  /* A question as in a browser: it is put, and it is answered by a press on one of its two buttons. */
  const asked = []; class Question extends EventTarget { setAttribute() {} querySelector() { return { focus() {} }; } remove() {} getRootNode() { return page; } set innerHTML(v) { this.html = v; } showModal() { asked.push(this); } close() { queueMicrotask(() => this.dispatchEvent(new Event('close'))); } answer(i) { const e = new Event('click'); Object.defineProperty(e, 'target', { value: { closest: () => ({ dataset: { i: String(i) } }) } }); this.dispatchEvent(e); } }
  const page = { nodeType: 11, activeElement: null, appendChild() {} }; globalThis.document ??= { hidden: false, body: page, addEventListener() {}, removeEventListener() {}, createElement: () => new Question() };
  for (const [type, ent] of [['ceilingFan', 'fan.x'], ['coffeeMaker', 'switch.x'], ['smartPlug', 'switch.x'], ['grill', 'switch.x'], ['humidifier', 'humidifier.x'], ['radiator', 'switch.x']]) {
    const x = home({ d: { name: 'Thing', e: { [ent]: ['off'], 'sensor.x_temperature': ['41', T()], 'sensor.x_power': ['5', P] } } }, { fm_1: [type, ent] }); await x.tap(ent); assert.deepEqual(x.read().buttons, [ent], type); assert.equal(x.read().rows.power, '5 W', type); if (type === 'smartPlug') assert.equal('temperature' in x.read().rows, false, 'how warm a plug is inside says nothing');
    const b = x.panel.nodes.find((q) => q.a.role === 'switch'); assert.equal(b.a['data-act'], 'toggle'); assert.equal(b.a['aria-checked'], 'false');
    Object.assign(x.k.shadowRoot, page);
    const toggled = x.c.toggle(ent);
    if (type === 'radiator') {
      await new Promise(ok => setImmediate(ok)); assert.equal(asked.length, 1); assert.deepEqual(x.h.sent, []);
      asked.pop().answer(0);
    }
    await toggled; for (const p of x.c.waiting.values()) clearTimeout(p.t); assert.deepEqual(x.h.sent, [[ent.split('.')[0], 'turn_on', { entity_id: ent }]]);
    x.c.waiting.clear(); x.set(ent, 'on'); assert.equal(x.panel.nodes.find((q) => q.a.role === 'switch').a['aria-checked'], 'true', 'the switch follows');
  }
  for (const type of ['garageDoorOpener', 'gardenGate', 'doubleGate']) {
    const x = home({ d: { name: 'Gate', e: { 'cover.gate': ['closed'] } } }, { fm_1: [type, 'cover.gate'] });
    Object.assign(x.k.shadowRoot, page);
    await x.tap('cover.gate'); assert.deepEqual(x.h.sent, []);
    const done = x.c.service('cover', 'open_cover', 'cover.gate');
    await new Promise(ok => setImmediate(ok)); assert.equal(asked.length, 1); assert.deepEqual(x.h.sent, []);
    asked.pop().answer(1); await done; assert.deepEqual(x.h.sent, []);
  }
  for (const type of ['evCharger', 'waterHeater', 'saunaHeater']) {
    const x = home({ d: { name: 'Unit', e: { 'switch.unit': ['off'] } } }, { fm_1: [type, 'switch.unit'] });
    Object.assign(x.k.shadowRoot, page);
    await x.tap('switch.unit'); assert.deepEqual(x.h.sent, []);
    const done = x.c.toggle('switch.unit');
    await new Promise(ok => setImmediate(ok)); assert.equal(asked.length, 1); assert.deepEqual(x.h.sent, []);
    asked.pop().answer(1); await done; assert.deepEqual(x.h.sent, []);
  }
  for (const [reply, sent] of [[1, []], [0, [['switch', 'turn_off', { entity_id: 'switch.freezer' }]]]]) {
    const x = home({ d: { name: 'Freezer', e: { 'switch.freezer': ['on'], 'sensor.freezer_power': ['60', P] } } }, { fm_1: ['smartPlug', 'switch.freezer'] }); Object.assign(x.k.shadowRoot, page); await x.tap('switch.freezer'); assert.equal(asked.length, 0, 'the tap asks nothing, it only shows');
    const done = x.c.toggle('switch.freezer'); await new Promise((ok) => setImmediate(ok)); assert.equal(asked.length, 1); assert.match(asked[0].html, /Turn off Freezer/); assert.deepEqual(x.h.sent, [], 'nothing before the answer'); asked.pop().answer(reply); await done; for (const p of x.c.waiting.values()) clearTimeout(p.t); assert.deepEqual(x.h.sent, sent);
  }
  const lost = home({ d: { name: 'Fan', e: { 'fan.x': ['off'] } } }, { fm_1: ['ceilingFan', 'fan.x'] }); await lost.tap('fan.x'); lost.k._hassLive = { ...lost.k._hassLive, connected: false }; await lost.c.toggle('fan.x'); assert.deepEqual(lost.h.sent, []); assert.match(lost.said.at(-1), /Connection lost/);
});
test('a plug with two outlets shows what its own outlet uses, and nothing when nobody knows which it is', async () => {
  const e = { 'switch.strip_outlet_1': ['on'], 'switch.strip_outlet_2': ['on'], 'sensor.strip_outlet_1_power': ['11', P], 'sensor.strip_outlet_2_power': ['22', P] };
  for (const [ent, power] of [['switch.strip_outlet_1', '11 W'], ['switch.strip_outlet_2', '22 W']]) { const x = home({ d: { name: 'Plug', e } }, { fm_1: ['smartPlug', ent] }); await x.tap(ent); assert.equal(x.read().rows.power, power); }
  const x = home({ d: { name: 'Plug', e: { 'switch.main': ['on'], 'sensor.strip_outlet_1_power': ['11', P], 'sensor.strip_outlet_2_power': ['22', P] } } }, { fm_1: ['smartPlug', 'switch.main'] }); await x.tap('switch.main'); assert.deepEqual(x.read().rows, {});
});
test('the bubbles of a hot tub: a switch in the card when they can be turned on, never the filter', async () => {
  const x = home({ d: { name: 'AirJet Spa', e: { 'climate.spa': ['heat', { current_temperature: 37, temperature: 38 }], 'switch.airjet_spa_filter': ['on'], 'switch.airjet_spa_bubbles': ['off'] } } }, { fm_1: ['hotTub', 'climate.spa'] }); await x.tap('climate.spa');
  assert.deepEqual([x.read().state, x.read().rows, x.read().buttons], ['On · 37 °C', { goal: '38 °C' }, ['switch.airjet_spa_bubbles']]); assert.match(x.panel.nodes.find((q) => q.a.role === 'switch').a['aria-label'], /^Bubbles/); assert.deepEqual(x.h.sent, []);
});

// ---------- who sees what ----------
const GUEST = { 'input_boolean.guest_mode': { entity_id: 'input_boolean.guest_mode', state: 'on', attributes: { friendly_name: 'Guest mode' }, last_changed: '' } }, SITTER = { 'input_boolean.babysitter_mode': { entity_id: 'input_boolean.babysitter_mode', state: 'on', attributes: { friendly_name: 'Babysitter mode' }, last_changed: '' } };
const garage = (o) => home({ a: { name: 'Volt', e: car() }, c: { name: 'Box', e: { ...KINDS.charger.e } }, l: { name: 'Front door', e: { 'lock.front': ['locked'] } } }, { fm_1: ['carSedan', 'device_tracker.volt'], fm_3: ['evCharger', 'sensor.box_status'], fm_5: ['smartLock', 'lock.front'] }, o);
test('guest and babysitter mode: nothing about the car, and not at the charger either', async () => {
  for (const [states, word] of [[GUEST, 'Guest mode is on'], [SITTER, 'Babysitter mode is on']]) {
    const x = garage({ states }); await x.tap('device_tracker.volt'); assert.deepEqual([x.read().state, x.read().rows, x.read().info, x.more], [word, {}, false, []]); assert.doesNotMatch(x.panel.html, /Home|Away|64|312|Charging/);
    await x.tap('sensor.box_status'); assert.deepEqual([x.read().state, x.read().rows], ['Charging', { power: '7,360 W' }]);
    await x.tap('lock.front'); assert.equal(x.read().state, states === GUEST ? word : 'Locked', 'the babysitter sees whether the door is locked, as in Home');
  }
  const bare = home({ d: { name: 'Volt', e: { 'device_tracker.volt': ['home'] } } }, { fm_1: ['car', 'device_tracker.volt'] }, { states: GUEST }); await bare.tap('device_tracker.volt'); assert.deepEqual(bare.more, [], 'the map of Home Assistant is not opened for a guest'); assert.equal(bare.read().state, 'Guest mode is on');
});
test('the mode comes on and goes off while the card is open, and the people of the home see everything', async () => {
  const x = garage({ states: { 'input_boolean.guest_mode': { ...GUEST['input_boolean.guest_mode'], state: 'off' } } }); await x.tap('device_tracker.volt'); assert.equal(x.read().rows.battery, '64 %'); x.set('input_boolean.guest_mode', 'on'); assert.deepEqual([x.read().state, x.read().rows, x.read().info], ['Guest mode is on', {}, false]); x.set('input_boolean.guest_mode', 'off'); assert.equal(x.read().rows.battery, '64 %');
  const y = garage({ states: { ...GUEST, 'person.a': { entity_id: 'person.a', state: 'home', attributes: { user_id: 'u1' } } }, user: { id: 'u1' } }); await y.tap('device_tracker.volt'); assert.equal(y.read().rows.battery, '64 %');
});
test('the screen of a child or a babysitter: the car is blocked, and what is blocked has no row and no button', async () => {
  const child = garage({ hides: (e) => !/^light\./.test(e) }); await child.tap('device_tracker.volt'); assert.equal(child.read(), null); assert.deepEqual(child.more, ['device_tracker.volt'], 'the card says that an adult controls this: _moreInfo asks profileAllows');
  const sitter = home({ d: { name: 'Fan', e: { 'fan.x': ['on'], 'sensor.x_power': ['30', P] } } }, { fm_1: ['ceilingFan', 'fan.x'] }, { hides: (e) => !/^(light|fan|media_player)\./.test(e) }); await sitter.tap('fan.x'); assert.deepEqual([sitter.read().rows, sitter.read().buttons], [{}, ['fan.x']]);
  const shows = garage({ fn: { only: () => true, fullTo: 0 } }); await shows.tap('device_tracker.volt'); assert.equal(shows.read(), null, 'a screen that only shows the house');
});

// ---------- what has no card ----------
/* Everything that can be connected and has no card of its own, and what a tap on it does instead. A new kind in the catalogue that is on neither side turns this red: choose for it. */
const WITHOUT = {
  'a lamp: turned on and off with two taps': (type) => linksOf(TYPES[type])[0] === 'light',
  'the panel of the robot, or Home Assistant': 'robotVacuum robotMower mowZone', 'its player': 'tv tvWall', 'the menu with Open and Close, which asks first': 'curtain openCurtain slidingPanel awningOpen awningClosed rolledBlind projectorScreen externalBlind venetianBlind rollerShutter',
  'the picture of the camera': 'babyCamera bulletCamera domeCamera',
  'what it controls, turned on and off': 'rockerSwitch wallDimmer',
  'Home Assistant, for its only entity': 'parcel parcelPile waterMeterShutoff wasteBin',
};
test('every type that can be connected has a card, or is on the list of those that have something else', () => {
  const listed = Object.values(WITHOUT).filter((v) => typeof v === 'string').flatMap((v) => v.split(' ')), lamp = Object.values(WITHOUT).find((v) => typeof v === 'function'); assert.equal(new Set(listed).size, listed.length);
  assert.deepEqual(CONNECTABLE.filter((type) => !cardOf(type) && !lamp(type)).sort(), listed.sort()); assert.deepEqual(CARD.filter(lamp), []);
  for (const type of ['car', 'evCharger', 'fridge', 'freezerchest', 'washer', 'dishwasher', 'ugn', 'airHeatPumpIndoorUnit', 'heatPumpOutdoorUnit', 'hotTub', 'homeBattery', 'grill']) assert.ok(cardOf(type), type); for (const type of CONNECTABLE.filter((x) => kindOf(x) === 'car')) assert.equal(cardOf(type), 'car');
});
test('the panel of a robot has the same layout: its name, how it is, its values, its buttons and More info', async () => {
  const code = await readFile(new URL(W + 'robots.js', import.meta.url), 'utf8'), at = ['class="ph" data-robot', '<h2>', 'class="vx"><dl>', 'dd("Battery"', '</dl></div>', 'button("info", "More info")'].map((s) => code.indexOf(s, code.indexOf('  drawPanel()'))); assert.ok(at.every((n, i) => n > 0 && (!i || n > at[i - 1])), at.join());
});
test('the card is fetched at the first tap, and not with the signs', async () => {
  for (const file of ['thing-signs.js', 'movable-thing.js', 'movable.js']) assert.doesNotMatch(await readFile(new URL(W + file, import.meta.url), 'utf8'), /thing-card\.js"/, file); const code = await readFile(new URL(W + 'control.js', import.meta.url), 'utf8'); assert.match(code, /import\("\.\/thing-card\.js"\)/); assert.doesNotMatch(code, /from "\.\/thing-card\.js"/); assert.equal(typeof showCard, 'function');
});

test('an example home: Home Assistant has no box for its things, so the card always comes', async () => {
  const e = { 'sensor.demo_charger_power': ['3.7', KW] }, x = home({ d: { name: 'Car charger', e } }, { fm_1: ['evCharger', 'sensor.demo_charger_power'] });
  await x.tap('sensor.demo_charger_power'); assert.equal(x.read(), null); assert.deepEqual(x.more, ['sensor.demo_charger_power'], 'a real home, as before');
  x.h.demo = true; await x.tap('sensor.demo_charger_power'); const c = x.read(); assert.deepEqual([c.state, c.rows], ['Charging', { power: '3.7 kW' }]); assert.deepEqual(x.more, []);
});
test('a name in the list of devices opens the same card, and never turns anything on: a lamp and a plug get the box of Home Assistant', async () => {
  const x = home({ d: { name: 'Fan', e: { 'fan.f': ['off'], 'sensor.p': ['12', KW] } }, l: { name: 'Lamp', e: { 'light.l': ['off'], 'switch.s': ['off'] } } }, { fm_1: ['fan', 'fan.f'] });
  const open = async (ent) => { x.panel.hidden = true; x.more.length = 0; x.c.open(ent); for (let i = 0; i < 6; i++) await new Promise((ok) => setImmediate(ok)); clearInterval(x.k._thingT); };
  await open('fan.f'); assert.equal(x.panel.hidden, false); assert.equal(x.panel.querySelector('[data-thing]').a['data-thing'], 'fan.f'); assert.deepEqual(x.more, []);
  for (const e of ['light.l', 'switch.s']) { await open(e); assert.equal(x.panel.hidden, true); assert.deepEqual(x.more, [e]); } assert.deepEqual(x.h.sent, []);
  assert.match(await readFile(new URL(W + 'devices3d.js', import.meta.url), 'utf8'), /this\._control\.open\(b\.dataset\.e\)/);
});

test('smoke, network, bell, contacts and gates keep their own state and a silent battery is not empty', async () => {
  for (const [type, dc] of [['smokeAlarm', 'smoke'], ['wifiRouter', 'connectivity'], ['videoDoorbell', 'motion'], ['gardenGate', 'opening'], ['doubleGate', 'opening'], ['garageDoorOpener', 'garage_door']]) {
    const x = home({ d: { name: 'Thing', e: { 'binary_sensor.x': ['on', B(dc)], 'sensor.level': ['23', PCT] } } }, { fm_1: [type, 'binary_sensor.x'] });
    await x.tap('binary_sensor.x'); assert.equal(x.read().rows.battery, '23 %', type);
    x.set('sensor.level', 'unavailable'); assert.equal(x.read().rows.battery, 'Not responding');
    x.set('binary_sensor.x', 'unavailable'); assert.equal(x.read().state, 'Not responding');
    assert.deepEqual(x.h.sent, []); assert.deepEqual(x.read().buttons, []);
  }
});

test('each tyre keeps its unit, only the car raises an alarm, guests never see it, the place or a lock', async () => {
  for (const unit of ['bar', 'kPa', 'psi']) {
    const x = home({ d: { name: 'Car', e: { 'device_tracker.car': ['School'], 'sensor.tyre_pressure': ['1', { unit_of_measurement: unit }], 'binary_sensor.tpms': ['off', B('problem')], 'lock.car': ['unlocked'], 'sensor.oil_pressure': ['3', { unit_of_measurement: 'bar' }] } } }, { fm_1: ['carSedan', 'device_tracker.car'] }, { states: { 'input_boolean.guest_mode': { ...GUEST['input_boolean.guest_mode'], state: 'off' } } });
    await x.tap('device_tracker.car'); assert.equal(x.read().state, 'School');
    assert.deepEqual(Object.values(x.read().rows), ['1 ' + unit, 'Unlocked']); assert.match(x.panel.html, /Last heard/);
    x.set('binary_sensor.tpms', 'on'); assert.deepEqual(Object.values(x.read().rows), ['1 ' + unit, 'Needs attention', 'Unlocked']);
    x.set('input_boolean.guest_mode', 'on'); assert.doesNotMatch(x.panel.html, /School|Unlocked|attention|Last heard|data-day/);
  }
});

test('one history call on opening, its response cannot change a different panel or a closed one', async () => {
  const { points } = await import(W + 'thing-details.js');
  assert.deepEqual(points([null, { lu: 1, s: ' ' }, { lu: 2, s: 'unknown' }, { lu: 3, s: '0' }], 1000, 4000), [{ t: 3000, v: 0 }]);
  await import(W + 'time.js');
  for (const how of ['close', 'replace', 'empty', 'error', 'ok']) {
    const x = garage({}), calls = []; let resolve;
    const pending = new Promise((ok) => { resolve = ok; });
    x.h.callWS = async (q) => { calls.push(q); await pending; if (how === 'error') throw Error('offline'); return how === 'empty' ? {} : { 'sensor.volt_battery': [{ lu: Date.now() / 1000 - 7200, s: '4' }] }; };
    cardFor(x.k, 'device_tracker.volt'); assert.equal(calls.length, 0);
    await x.tap('device_tracker.volt'); assert.equal(calls.length, 1); assert.deepEqual(calls[0].entity_ids, ['sensor.volt_battery']);
    assert.equal(Date.parse(calls[0].end_time) - Date.parse(calls[0].start_time), 86400000);
    if (how === 'close') x.panel.hidden = true;
    if (how === 'replace') x.panel.innerHTML = '<div data-day></div>';
    const was = x.panel.wrote;
    resolve(); await new Promise(ok => setImmediate(ok));
    if (how === 'replace' || how === 'close') assert.equal(x.panel.wrote, was);
    else if (how === 'ok') assert.ok(x.panel.querySelector('[aria-label]') && x.panel.nodes.some(n => n.tag === 'figure'));
    else assert.ok(x.panel.nodes.some(n => n.tag === 'p' && n.textContent === (how === 'error' ? 'Could not load history' : 'No history available')));
  }
});

test("the line breaks where the sensor did not answer, and not where the value stood still", async () => {
  const { points } = await import(W + 'thing-details.js');
  const read = (list, now) => points(list.map(([lu, s]) => ({ lu, s })), 0, 9e7, now).map(p => !!p.gap);
  const still = { t: 9e7 };
  assert.deepEqual(read([[1, "62"], [301, "61"], [40000, "60"]], still), [false, false, false]); assert.equal(still.gap, undefined);
  assert.deepEqual(read([[1, "unavailable"], [301, "10"], [901, "unavailable"], [1801, "12"], [2701, "13"]]), [false, true, false]);
  assert.deepEqual(read([[1, "10"], [50, "unknown"], [99, "11"], [120, "12"]]), [true], "one point per five minutes keeps the break");
  const now = { t: 9e7 }; read([[1, "10"], [901, "unavailable"]], now); assert.equal(now.gap, true);
});

test('a single power or status reading is enough to open the machine card', async () => {
  for (const type of ['kitchenRow','dishwasher','washer']) {
    for (const [value,attributes,expected] of [['75',{device_class:'power',unit_of_measurement:'W'},/Running/],['unavailable',{},/Not responding/]]) {
      const x = home({ d: { name: 'Appliance', e: { 'sensor.machine': [value,attributes] } } }, { fm_1: [type,'sensor.machine'] });
      await x.tap('sensor.machine'); assert.match(x.read().state,expected);
    }
    const y = home({ d: { name: 'Appliance', e: { 'sensor.machine': ['run',B('enum'),{translation_key:'operation_state'}], 'sensor.program': ['eco',{}, {translation_key:'active_program'}] } } }, { fm_1: [type,'sensor.machine'] });
    await y.tap('sensor.machine'); assert.equal(y.read().rows.program,'Eco');
  }
});
