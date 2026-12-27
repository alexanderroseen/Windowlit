import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';
globalThis.self ??= globalThis;
const FN = '../custom_components/windowlit/www/windowlit/fn/';
const C = await import(FN + 'system.js');
const { translateData } = await import(FN + 'field-names.js');
const { findEnergy, panelSources, readPrefs } = await import(FN + 'system/energy-find.js');
const { readEnergy, energyRows } = await import(FN + 'system/energy-view.js');
const { findHeat } = await import(FN + 'system/heat-find.js');
const { readHeating, heatingRows } = await import(FN + 'system/heat-view.js');
const { mainKind } = await import(FN + 'system/heat-sources.js');
const { powerText } = await import(FN + 'system/units.js');
const { number } = await import(FN + 'ui/kurva.js');
const FMT = { power: powerText, number };

const NO_PREFS = Object.assign(new Error('No prefs'), { code: 'not_found' });
// devices: { id: { name, model, platform, has: [[entity id, state, attributes, registry]] } }
function home(devices, prefs = NO_PREFS, more = {}) {
  const h = { states: {}, entities: {}, devices: {}, areas: {}, connected: true, asked: [], callWS: async (m) => { h.asked.push(m.type); if (prefs instanceof Error) throw prefs; return prefs; }, ...more };
  for (const [id, d] of Object.entries(devices)) {
    if (!d.loose) h.devices[id] = { id, name: d.name, model: d.model || null, manufacturer: d.maker || null, name_by_user: null };
    for (const [e, state, attributes = {}, reg = {}] of d.has) { h.states[e] = { state: String(state), attributes: { friendly_name: `${d.name} ${e.split('.')[1].replace(/_/g, ' ')}`, ...attributes }, last_changed: '2026-12-23T08:00:00Z' }; h.entities[e] = { entity_id: e, device_id: d.loose ? null : id, platform: d.platform || 'mqtt', ...reg }; }
  }
  return h;
}
const temp = { device_class: 'temperature', unit_of_measurement: '°C', state_class: 'measurement' }, W = { device_class: 'power', unit_of_measurement: 'W', state_class: 'measurement' }, KW = { ...W, unit_of_measurement: 'kW' };
const kWh = { device_class: 'energy', unit_of_measurement: 'kWh', state_class: 'total_increasing' }, pct = { device_class: 'battery', unit_of_measurement: '%', state_class: 'measurement' };
const valve = { hvac_modes: ['off', 'heat'], hvac_action: 'heating', current_temperature: 20.5, temperature: 21 };
const split = { hvac_modes: ['off', 'heat', 'cool', 'heat_cool', 'dry', 'fan_only'], fan_modes: ['auto', 'low'], current_temperature: 21, temperature: 22, hvac_action: 'heating' };

function card(h, stored = {}, data = { drawn: true, roomGroups: [] }) {
  const disk = { ...stored };   // reads through translateData, like the storage in Home Assistant
  const k = { _hass: h, _data: data, _config: {}, disk, displayName: () => 'Tester', _readOut: async (key) => (disk[key] === undefined ? null : translateData(JSON.parse(JSON.stringify(disk[key])))),
    _others: async (key, others, form) => { const v = form((await k._readOut(key)) || {}), r = others(v); disk[key] = JSON.parse(JSON.stringify((r && r.write) || v)); return form(disk[key]); } };
  k._fn = { sysLib: C, sys: C.normSystem(null) };
  return k;
}
/** Propose, accept what is ticked from the start, save, and read back from the storage. */
async function accept(k) {
  const f = await C.propose(k._hass, k);
  for (const M of C.MODULES) { const a = C.answer(k._hass, C.choices(k._hass, M, f[M.id], null)); if (!C.isBlank(a)) await C.confirm(k, M.id, a); }
  k._fn.sys = await C.load(k);
  return f;
}
const sure = (f) => f.heat.sources.filter((s) => s.sure).map((s) => s.id).sort(), maybe = (f) => f.heat.sources.filter((s) => !s.sure).map((s) => s.id).sort();
const role = (f, r) => { const p = f.parts.find((x) => x.role === r); return p ? p.itemList : null; };

// --- the four homes --------------------------------------------------------------------------------------------------
const flat = () => home({   // 1. A flat with district heating, valves on the radiators and the Energy dashboard filled in
  sub: { name: 'Undercentral', model: 'Fjärrvärme mätare', has: [['sensor.uc_framledning', 52.4, temp], ['sensor.uc_returledning', 31.2, temp], ['sensor.uc_effekt', 4.2, KW], ['sensor.uc_varmvatten', 55, temp]] },
  trv1: { name: 'Radiator kitchen', model: 'Thermostatic valve', has: [['climate.kitchen', 'heat', valve], ['sensor.kitchen_valve_battery', 80, pct]] },
  trv2: { name: 'Radiator bedroom', model: 'Thermostatic valve', has: [['climate.bedroom', 'heat', { ...valve, hvac_action: 'idle' }], ['sensor.bedroom_valve_battery', 70, pct]] },
  meter: { name: 'Meter', has: [['sensor.meter_power', 1500, W], ['sensor.meter_power_l1', 900, W], ['sensor.meter_energy', 10000, kWh]] },
  fridge: { name: 'Fridge plug', has: [['sensor.fridge_power', 80, W], ['sensor.fridge_energy', 300, kWh]] },
  tv: { name: 'TV plug', has: [['sensor.tv_power', 120, W], ['sensor.tv_energy', 200, kWh]] },
  price: { name: 'Price', has: [['sensor.spot', 0.8, { unit_of_measurement: 'SEK/kWh' }]] },
}, { energy_sources: [{ type: 'grid', stat_energy_from: 'sensor.meter_energy', stat_energy_to: null, entity_energy_price: 'sensor.spot' }], device_consumption: [{ stat_consumption: 'sensor.fridge_energy', name: 'Fridge' }] });

const villa = () => home({   // 2. A house with a ground source heat pump, solar panels and a battery, the format with rate_config
  pump: { name: 'Basement unit', model: 'X12', platform: 'acme_heatpump', has: [['climate.basement_unit', 'heat', { hvac_modes: ['off', 'heat', 'auto'], current_temperature: 21, temperature: 21.5, hvac_action: 'heating' }], ['sensor.bu_brine_in', 3.1, temp], ['sensor.bu_brine_out', 0.2, temp],
    ['sensor.bu_supply_temperature', 38, temp], ['sensor.bu_return_temperature', 32, temp], ['sensor.bu_power', 1800, W], ['sensor.bu_heating_power', 7200, W], ['sensor.bu_cop', 4, {}], ['sensor.bu_pool_temperature', 5, temp]] },
  tank: { name: 'Hot water', has: [['water_heater.tank', 'heat_pump', { current_temperature: 51, temperature: 53, operation_list: ['eco', 'heat_pump'] }]] },
  meter: { name: 'Meter', has: [['sensor.net_power', 600, W], ['sensor.bought', 5000, kWh], ['sensor.sold', 3000, kWh]] },
  inverter: { name: 'Inverter', has: [['sensor.pv_power', 2.5, KW], ['sensor.pv_energy', 9000, kWh]] },
  store: { name: 'Battery', has: [['sensor.store_soc', 64, pct], ['sensor.store_power', -700, W], ['sensor.store_out', 100, kWh], ['sensor.store_in', 120, kWh]] },
  spa: { name: 'Spa', has: [['climate.spa', 'heat', { hvac_modes: ['off', 'heat'], current_temperature: 37, temperature: 38 }], ['sensor.spa_power', 0, W]] },
  dryer: { name: 'Heat pump tumble dryer', has: [['sensor.dryer_power', 0, W]] },
}, { sources: [{ resource: 'electricity', type: 'meter', stat_energy_from: 'sensor.bought', stat_energy_to: 'sensor.sold', rate_config: { stat_rate_inverted: 'sensor.net_power' } }, { resource: 'electricity', type: 'production', stat_energy_from: 'sensor.pv_energy', stat_rate: 'sensor.pv_power' },
  { resource: 'electricity', type: 'storage', stat_energy_from: 'sensor.store_out', stat_energy_to: 'sensor.store_in', stat_rate: 'sensor.store_power', stat_soc: 'sensor.store_soc' }], devices: [] });

const cottage = () => home({   // 3. A cottage with a split unit, electric radiators and a wood stove; nobody has filled in the dashboard
  split: { name: 'Living room unit', has: [['climate.living', 'heat', split], ['sensor.living_outdoor', -3, temp]] },
  rad: { name: 'Bedroom radiator', has: [['climate.bedroom_rad', 'heat', valve], ['sensor.bedroom_rad_power', 400, W]] },
  stove: { name: 'Braskamin', has: [['sensor.stove_flue_temperature', 180, temp]] },
  tank: { name: 'Boiler', has: [['water_heater.tank', 'electric', { current_temperature: 60, temperature: 65 }]] },
  meter: { name: 'HAN reader', has: [['sensor.han_power', 3200, W], ['sensor.han_power_export', 0, W]] },
  car: { name: 'Zoomer 3', has: [['climate.zoomer_3', 'off', { hvac_modes: ['off', 'heat_cool', 'dry'] }], ['device_tracker.zoomer_3', 'home', { source_type: 'gps' }]] },
  light: { name: 'Fireplace lamp', has: [['light.fireplace', 'on']] },
});

const terrace = () => home({   // 4. A terraced house with a gas boiler, a meter with one sensor each way and solar panels, the format before 2026
  boiler: { name: 'CV ketel', has: [['climate.thermostat', 'heat', { hvac_modes: ['heat', 'off'], current_temperature: 19, temperature: 20, hvac_action: 'heating' }], ['binary_sensor.ketel_flame', 'on'], ['sensor.ketel_supply_temperature', 55, temp]] },
  meter: { name: 'Smart meter', has: [['sensor.sm_power_consumption', 0, KW], ['sensor.sm_power_production', 1.2, KW], ['sensor.sm_power_consumption_phase_l1', 0, KW], ['sensor.sm_low', 1, kWh], ['sensor.sm_normal', 2, kWh], ['sensor.sm_back', 3, kWh], ['sensor.sm_gas', 812.4, { device_class: 'gas', unit_of_measurement: 'm³', state_class: 'total_increasing' }]] },
  inv: { name: 'Roof', has: [['sensor.roof_power', 2000, W], ['sensor.roof_energy', 9, kWh]] },
}, { energy_sources: [{ type: 'grid', flow_from: [{ stat_energy_from: 'sensor.sm_low' }, { stat_energy_from: 'sensor.sm_normal' }], flow_to: [{ stat_energy_to: 'sensor.sm_back' }] }, { type: 'solar', stat_energy_from: 'sensor.roof_energy' }, { type: 'gas', stat_energy_from: 'sensor.sm_gas' }], device_consumption: [] });

test('home 1: district heating, valves on the radiators and only the appliances from the Energy dashboard', async () => {
  const k = card(flat()), h = k._hass, f = await accept(k);
  assert.deepEqual(sure(f), ['district']); assert.deepEqual(maybe(f), []);
  assert.equal(f.energy.source, 'panel');
  assert.deepEqual(role(f.energy, 'total'), ['sensor.meter_power']);           // found beside the meter, and not one phase of it
  assert.deepEqual(role(f.energy, 'appliances'), ['sensor.fridge_power']);     // the TV has a sensor too, but nobody put it in the dashboard
  const e = readEnergy(h, C.bound(k, 'energy')), v = readHeating(h, C.bound(k, 'heat'), { room: () => null });
  assert.equal(e.state, 'ok'); assert.equal(e.house.w, 1500); assert.equal(e.other, 1420); assert.equal(e.price, 'sensor.spot');
  assert.deepEqual(e.appliances.map((x) => [x.nameLabel, x.w]), [['Fridge', 80]]);
  assert.equal(v.kind, 'district'); assert.equal(v.heatPower, 4200); assert.equal(v.power, null);
  assert.ok(Math.abs(v.drop - 21.2) < 1e-9); assert.equal(v.heating, 1); assert.equal(v.thermostats.length, 2);
  assert.deepEqual(v.hotWater.map((x) => x.now), [55]);
  const rows = heatingRows(h, v, FMT).map((x) => x.text);
  assert.ok(rows.includes('Heated by district heating')); assert.ok(rows.includes('1 of 2 are heating now')); assert.ok(rows.includes('Heating water 52.4° out, 31.2° back'));
});

test('home 2: ground source heat pump, solar panels and battery add up to what the house uses', async () => {
  const k = card(villa()), h = k._hass, f = await accept(k);
  assert.deepEqual(sure(f), ['ground']); assert.deepEqual(maybe(f), []);
  const th = f.heat.parts.find((p) => p.role === 'thermostats');
  assert.deepEqual(th.unsure, ['climate.spa']);                                // listed, but not ticked: it does not heat the home
  assert.deepEqual(role(f.heat, 'power'), ['sensor.bu_power']); assert.deepEqual(role(f.heat, 'heatPower'), ['sensor.bu_heating_power']);
  const e = readEnergy(h, C.bound(k, 'energy')), v = readHeating(h, C.bound(k, 'heat'));
  assert.equal(e.grid.w, -600); assert.equal(e.sun.w, 2500); assert.equal(e.battery.w, -700); assert.equal(e.battery.pct, 64);
  assert.equal(e.house.w, 1200);                                               // −600 + 2500 − 700
  assert.deepEqual(energyRows(h, e, FMT).map((x) => x.text), ['Sells 600 W to the grid', 'Solar panels 2.5 kW', 'Home battery 64 %, charges with 700 W']);
  assert.deepEqual(v.thermostats.map((x) => x.id), ['climate.basement_unit']); assert.equal(v.cop, 4);
  assert.deepEqual(v.hotWater.map((x) => [x.now, x.goal, x.mode]), [[51, 53, 'heat_pump']]);
});

test('home 3: split unit, electric radiators and wood, and what is guessed without the Energy dashboard is said to be guessed', async () => {
  const k = card(cottage()), h = k._hass, f = await accept(k);
  assert.deepEqual(sure(f), ['air_air', 'electric', 'wood']); assert.deepEqual(maybe(f), []);
  assert.equal(f.energy.source, 'search'); assert.equal(f.energy.panel, 'missing');
  assert.deepEqual(role(f.energy, 'total'), ['sensor.han_power']); assert.match(f.energy.parts[0].why, /check/);
  assert.deepEqual(f.heat.parts.find((p) => p.role === 'thermostats').unsure, ['climate.zoomer_3']);
  const v = readHeating(h, C.bound(k, 'heat'));
  assert.deepEqual(v.sources.map((x) => x.id).sort(), ['air_air', 'electric', 'wood']);
  assert.deepEqual(v.thermostats.map((x) => x.kind).sort(), ['air', 'thermostat']); assert.equal(v.hotWater[0].now, 60);
  assert.equal(readEnergy(h, C.bound(k, 'energy')).house.w, 3200);
});

test('home 4: gas boiler, one power sensor each way, solar panels', async () => {
  const k = card(terrace()), h = k._hass, f = await accept(k);
  assert.deepEqual(sure(f), ['gas']); assert.deepEqual(maybe(f), []);
  const e = readEnergy(h, C.bound(k, 'energy'));
  assert.deepEqual(role(f.energy, 'total'), ['sensor.sm_power_consumption', 'sensor.sm_power_production']);
  assert.equal(e.grid.w, -1200); assert.equal(e.house.w, 800); assert.deepEqual(e.gas, [{ id: 'sensor.sm_gas', value: 812.4, unit: 'm³' }]);
  assert.equal(mainKind(k._fn.sys.modules.heat.sources), 'boiler');
});

test('more kinds of heating: air to water, exhaust air, electric boiler, pellets and oil', async () => {
  const one = async (d) => { const f = await findHeat(home({ d }), {}); return f.sources.map((s) => [s.id, s.sure]); };
  const wet = [['sensor.x_supply_temperature', 35, temp], ['sensor.x_hot_water', 50, temp]];
  assert.deepEqual(await one({ name: 'Luft/vatten värmepump', has: wet }), [['air_water', true]]);
  assert.deepEqual(await one({ name: 'Wärmepumpe', has: [...wet, ['binary_sensor.x_defrost', 'off']] }), [['air_water', true]]);
  assert.deepEqual(await one({ name: 'Frånluftsvärmepump', has: wet }), [['exhaust', true]]);
  assert.deepEqual(await one({ name: 'Erdwärmepumpe', has: [...wet, ['sensor.x_sole', 2, temp]] }), [['ground', true]]);
  assert.deepEqual(await one({ name: 'Pompe à chaleur', has: wet }), [['heatpump', true]]);
  assert.deepEqual(await one({ name: 'Elpanna', has: wet }), [['electric_boiler', true]]);
  assert.deepEqual(await one({ name: 'Pelletkessel', has: wet }), [['wood', true]]);
  assert.deepEqual(await one({ name: 'Oljepanna', has: wet }), [['oil', true]]);
  assert.deepEqual(await one({ name: 'Heizkessel', has: [...wet, ['binary_sensor.x_burner', 'on']] }), [['gas', false]]);   // it burns something, but what?
});

test('things that sound like heating but are not', async () => {
  const f = await findHeat(home({
    dryer: { name: 'Värmepumpstorktumlare', has: [['sensor.dryer_temperature', 40, temp]] }, pool: { name: 'Pool heat pump', has: [['climate.pool', 'heat', { hvac_modes: ['off', 'heat'] }], ['sensor.pool_power', 900, W]] },
    grill: { name: 'Pellet grill', has: [['sensor.grill_temperature', 90, temp]] }, ac: { name: 'Cooler', has: [['climate.cooler', 'off', { hvac_modes: ['off', 'cool', 'dry'] }]] },
    lamp: { name: 'Eldstad', has: [['light.eldstad', 'on']] }, air: { name: 'Air quality', has: [['sensor.gas_resistance', 12000, { unit_of_measurement: 'Ω' }]] }, room: { name: 'Hall', has: [['sensor.hall', 20, temp]] },
  }), {});
  assert.deepEqual(f.sources, []);
  assert.deepEqual(f.parts.map((p) => [p.role, p.itemList, p.unsure]), [['thermostats', ['climate.cooler', 'climate.pool'], ['climate.pool']]]);
});

// --- no sensors ------------------------------------------------------------------------------------------------------
test('a home without sensors says what is missing and what to do, and nothing can be confirmed by mistake', async () => {
  const k = card(home({ lamp: { name: 'Lamp', has: [['light.lamp', 'on']] } })), h = k._hass, f = await C.propose(h, k);
  for (const M of C.MODULES) {
    assert.deepEqual(f[M.id].parts, []); assert.deepEqual(f[M.id].sources, []); assert.ok(f[M.id].empty.text && f[M.id].empty.todo, M.id);
    const list = C.choices(h, M, f[M.id], null), a = C.answer(h, list);
    assert.ok(C.isBlank(a)); await assert.rejects(C.confirm(k, M.id, a));
  }
  assert.match(f.energy.empty.text, /No electricity meter/); assert.match(f.heat.empty.text, /No heating found/);
  assert.equal(readEnergy(h, C.bound(k, 'energy')).state, 'unlinked'); assert.equal(readHeating(h, C.bound(k, 'heat')).state, 'unlinked');
  assert.ok(readEnergy(h, null).empty.text); assert.ok(readHeating(h, null).empty.text);
  assert.deepEqual(energyRows(h, readEnergy(h, null), FMT), []); assert.deepEqual(heatingRows(h, readHeating(h, null), FMT), []);
  assert.deepEqual(k.disk, {});
  // Still possible to say what heats the home: 11 sources to choose from, none ticked.
  const list = C.choices(h, C.module('heat'), f.heat, null); assert.equal(list.sources.length, 11); assert.ok(list.sources.every((s) => !s.on));
  list.sources.find((s) => s.id === 'wood').on = true; await C.confirm(k, 'heat', C.answer(h, list)); k._fn.sys = await C.load(k);
  const v = readHeating(h, C.bound(k, 'heat')); assert.equal(v.state, 'ok'); assert.ok(v.unmeasured);
  assert.deepEqual(heatingRows(h, v, FMT).map((x) => x.text), ['Heated by wood or pellets', 'No sensor for the heating is linked.']);
});

test('the reason is told apart: no dashboard, an empty one, one that cannot be read, and MQTT', async () => {
  assert.equal((await readPrefs(home({}))).state, 'missing');
  assert.equal((await findEnergy(home({}, { energy_sources: [], device_consumption: [] }))).panel, 'empty');
  assert.equal((await readPrefs(home({}, new Error('not in the demo'), { demo: true }))).state, 'missing');
  const f = await findEnergy(home({}, new Error('boom'))); assert.equal(f.panel, 'unreadable'); assert.match(f.empty.text, /could not be read/);
  assert.equal((await readPrefs(home({}, null, { callWS: () => new Promise(() => {}) }), 20)).state, 'unreadable');
  const m = await findEnergy(home({}, NO_PREFS, { mqtt: true })); assert.equal(m.panel, 'unsupported'); assert.match(m.empty.text, /requires Home Assistant/);
});

test('one module that fails does not stop the other', async () => {
  const h = flat(), M = C.module('heat'), was = M.discover, warn = console.warn; M.discover = () => Promise.reject(new Error('x')); console.warn = () => {};
  try { const f = await C.propose(h, card(h)); assert.ok(f.heat.error); assert.ok(f.energy.parts.length); } finally { M.discover = was; console.warn = warn; }
});

// --- confirmed and saved ---------------------------------------------------------------------------------------------
test('the saved answer reads the same after the storage has translated old names, and answers from the first version still work', async () => {
  const k = card(villa()); await accept(k);
  assert.deepEqual(translateData(k.disk.sg_system), k.disk.sg_system); assert.deepEqual(C.normSystem(k.disk.sg_system), k.disk.sg_system);
  const b = { e: 'sensor.hall', d: null, dc: 'temperature' }, old = { modules: { heat: { reply: 'ja', bindings: { termometrar: [b], styrning: [{ e: 'climate.hall' }], varmvatten: [{ e: 'water_heater.tank' }] } }, energy: { reply: 'ja', bindings: { apparater: [{ e: 'sensor.tv_power' }] } } } };
  for (const v of [old, translateData(old)]) { const n = C.normSystem(v); assert.deepEqual(Object.keys(n.modules.heat.bindings), ['thermometers', 'thermostats', 'hotWater']); assert.deepEqual(Object.keys(n.modules.energy.bindings), ['appliances']); }
});

test('bad saved values are dropped, and the other module is kept when one is saved', async () => {
  const n = C.normSystem({ modules: { heat: { reply: 'ja', sources: ['ground', 'ground', 'magic', '__proto__'], bindings: { supply: [{ e: 'x' }, { e: 'sensor.a', inv: 'yes' }], '1': { e: 'sensor.a' } } }, energy: { reply: 'maybe' }, other: { reply: 'ja' } } });
  assert.deepEqual(n.modules, { heat: { reply: 'ja', when: null, of: null, sources: ['ground'], bindings: { supply: [{ e: 'sensor.a', d: null, dc: null }] } } });
  const k = card(villa()); await accept(k); await C.decline(k, 'energy'); const s = await C.load(k);
  assert.equal(s.modules.energy.reply, 'no'); assert.equal(s.modules.heat.reply, 'ja'); assert.equal(s.modules.heat.of, 'Tester');
  k._fn.sys = s; assert.equal(C.bound(k, 'energy'), null); assert.equal(C.shows(k, s, 'energy'), false);
});

test('a sensor with a new name is found again, but never exchanged for its neighbour', async () => {
  const k = card(villa()), h = k._hass; await accept(k);
  const rename = (a, b) => { h.states[b] = h.states[a]; h.entities[b] = { ...h.entities[a], entity_id: b }; delete h.states[a]; delete h.entities[a]; };
  rename('sensor.pv_power', 'sensor.roof_now'); assert.equal(readEnergy(h, C.bound(k, 'energy')).sun.w, 2500);
  rename('sensor.bu_supply_temperature', 'sensor.warm_out');                    // five temperatures on the same device
  const v = readHeating(h, C.bound(k, 'heat')); assert.equal(v.supply, null); assert.deepEqual(v.gone, [{ role: 'supply', e: 'sensor.bu_supply_temperature' }]);
  const list = C.choices(h, C.module('heat'), await findHeat(h, k), k._fn.sys.modules.heat), p = list.parts.find((x) => x.role === 'supply');
  assert.deepEqual(p.items.map((i) => [i.e, i.on, i.there]), [['sensor.warm_out', false, true], ['sensor.bu_supply_temperature', true, false]]);   // offered, for the administrator to choose
});

test('what is new since the answer is listed but not ticked', async () => {
  const k = card(flat()), h = k._hass; await accept(k);
  h.states['climate.hall'] = { state: 'heat', attributes: valve }; h.entities['climate.hall'] = { entity_id: 'climate.hall', device_id: null };
  const list = C.choices(h, C.module('heat'), await findHeat(h, k), k._fn.sys.modules.heat);
  assert.deepEqual(list.parts.find((p) => p.role === 'thermostats').items.map((i) => [i.e, i.on]), [['climate.kitchen', true], ['climate.bedroom', true], ['climate.hall', false]]);
});

test('the choice under Heat balance is an answer, and what is confirmed names the source there', async () => {
  const k = card(home({}), { sg_varme: { source: 'heatpump' } });
  assert.deepEqual((await findHeat(k._hass, k)).sources.map((s) => [s.id, s.sure]), [['heatpump', true]]);
  assert.equal(mainKind(['ground', 'wood', 'air_air']), 'heatpump'); assert.equal(mainKind(['district', 'gas']), null); assert.equal(mainKind([]), null);
});

// --- the energy sums -------------------------------------------------------------------------------------------------
test('a part that is not known never becomes a wrong sum; panels that sleep at night are 0', async () => {
  const k = card(villa()), h = k._hass; await accept(k); const see = () => readEnergy(h, C.bound(k, 'energy'));
  h.states['sensor.pv_power'].state = 'unavailable';
  let v = see(); assert.equal(v.house.w, null); assert.equal(v.house.why, 'sun'); assert.equal(v.silent[0].e, 'sensor.pv_power'); assert.match(energyRows(h, v, FMT)[1].text, /not responding/);
  h.states['sun.sun'] = { state: 'below_horizon', attributes: {} };
  v = see(); assert.equal(v.sun.w, 0); assert.equal(v.house.w, 0); assert.deepEqual(v.silent, []);
  for (const s of Object.values(h.states)) s.state = 'unavailable';
  assert.equal(see().state, 'silent'); assert.equal(readHeating(h, C.bound(k, 'heat')).state, 'silent');
});

test('what the first version saved as sun and battery is not mistaken for power or per cent', () => {
  const h = villa(), v = readEnergy(h, C.boundParts(h, C.normSystem({ modules: { energy: { reply: 'ja', bindings: { total: { e: 'sensor.net_power' }, sun: { e: 'sensor.pv_energy' }, battery: { e: 'sensor.store_power' } } } } }).modules.energy));
  assert.equal(v.sun.w, null); assert.equal(v.battery.pct, null); assert.equal(v.battery.w, -700); assert.equal(v.house.w, null);
  assert.match(energyRows(h, v, FMT).map((x) => x.text).join('|'), /only energy is measured.*charges with 700 W/);
});

test('the three ways to write a power sensor, and battery flows per direction', () => {
  const s = (k) => panelSources({ energy_sources: [k] })[0];
  assert.deepEqual(s({ type: 'grid', power_config: { stat_rate_from: 'sensor.a', stat_rate_to: 'sensor.b' }, stat_rate: 'sensor.made' }).rate, [{ e: 'sensor.a' }, { e: 'sensor.b', inv: true }]);
  assert.deepEqual(s({ type: 'grid', flow_from: [], flow_to: [], power: [{ stat_rate: 'sensor.p' }] }).rate, [{ e: 'sensor.p' }]);
  const b = s({ type: 'battery', stat_energy_from_grid: 'sensor.in1', stat_energy_from_solar: 'sensor.in2', stat_energy_to_home: 'sensor.out1', power_config: { stat_rate_from_solar: 'sensor.c', stat_rate_to_home: 'sensor.d' } });
  assert.deepEqual([b.from, b.to, b.rate], [['sensor.out1'], ['sensor.in1', 'sensor.in2'], [{ e: 'sensor.d' }, { e: 'sensor.c', inv: true }]]);
});

test('appliances: only energy measured, inside another one, from a supplier, and gone from Home Assistant', async () => {
  const h = home({ a: { name: 'Oven', has: [['sensor.oven_energy', 5, kWh]] }, b: { name: 'Kitchen', has: [['sensor.kitchen_power', 500, W], ['sensor.kitchen_energy', 5, kWh]] }, c: { name: 'Kettle', has: [['sensor.kettle_power', 100, W], ['sensor.kettle_energy', 5, kWh]] }, m: { name: 'M', has: [['sensor.m_power', 900, W], ['sensor.m_energy', 1, kWh]] } },
    { energy_sources: [{ type: 'grid', stat_energy_from: 'sensor.m_energy' }], device_consumption: [{ stat_consumption: 'sensor.kitchen_energy' }, { stat_consumption: 'sensor.kettle_energy', included_in_stat: 'sensor.kitchen_energy' }, { stat_consumption: 'sensor.oven_energy' }, { stat_consumption: 'supplier:car', name: 'Car' }, { stat_consumption: 'sensor.old_energy' }] });
  const k = card(h), f = await accept(k), v = readEnergy(h, C.bound(k, 'energy'));
  assert.deepEqual(f.energy.gone, ['sensor.old_energy']);
  assert.deepEqual(v.appliances.map((x) => [x.id, x.w, x.energyOnly, x.sub, x.energy]), [['sensor.kitchen_power', 500, false, false, 'sensor.kitchen_energy'], ['sensor.kettle_power', 100, false, true, 'sensor.kettle_energy'], ['sensor.oven_energy', null, true, false, 'sensor.oven_energy'], ['supplier:car', null, true, false, null]]);
  assert.equal(v.other, null);                                                 // two of them have no power, so the rest is not known
});

test('thermostats: a range, off, silent, and one that does not say what it does', () => {
  const h = home({ a: { name: 'A', has: [['climate.a', 'heat_cool', { target_temp_low: 19, target_temp_high: 24, current_temperature: 21 }], ['climate.b', 'off', { temperature: 21, current_temperature: 18 }], ['climate.c', 'unavailable'], ['climate.d', 'heat', { ...valve, hvac_action: 'defrosting' }]] } });
  const v = readHeating(h, C.boundParts(h, { reply: 'ja', sources: [], bindings: { thermostats: ['a', 'b', 'c', 'd'].map((x) => C.binding(h, 'climate.' + x)) } }), { room: (e) => e.slice(-1).toUpperCase() });
  assert.deepEqual(heatingRows(h, v, FMT).filter((x) => x.id).map((x) => x.text), ['A: 21°, target 19–24°', 'B: 18°, off', 'C: not responding', 'D: 20.5°, target 21°, defrosting']);
  assert.equal(v.says, 2); assert.equal(v.heating, 0); assert.equal(v.silent.length, 1);
});

test('a large home is searched quickly', async () => {
  const d = {}; for (let i = 0; i < 800; i++) d['d' + i] = { name: 'Thing ' + i, has: [[`sensor.t${i}`, 20, temp], [`sensor.p${i}`, 20, W], [`sensor.e${i}`, 2, kWh], [`switch.s${i}`, 'on'], [`climate.c${i}`, 'heat', valve]] };
  const h = home(d), t0 = performance.now(); await C.propose(h, card(h)); const ms = performance.now() - t0;
  assert.ok(ms < 2000, `${Math.round(ms)} ms`);
});

// --- where it is shown -----------------------------------------------------------------------------------------------
test('the list for somebody who may not change it: why comes before the gray boxes, and nothing asks them to tick', async () => {
  const { SystemList } = await import(FN + 'system-list.js'), h = villa(), k = card(h); k._fn.admin = false; k.isAdmin = () => false;
  const l = new SystemList(k); l.el = { innerHTML: '' }; l.findings = await C.propose(h, k); l.draw(); const html = l.el.innerHTML, box = html.indexOf('type="checkbox"');
  assert.ok(box > 0); assert.ok(html.lastIndexOf('Only an administrator can change this.', box) > 0, 'said above the first box');
  assert.equal(html.split('type="checkbox"').length, html.split(' disabled>').length); assert.doesNotMatch(html, /Tick everything that applies|data-sys=/);
});
test('the list: suggestions with reasons, the empty state, and what is ticked is what is saved', async () => {
  const { SystemList } = await import(FN + 'system-list.js');
  const list = async (h, ticked) => {
    const k = card(h); k._fn.admin = true; k._fn.apply = async () => {}; k.isAdmin = () => true;
    const l = new SystemList(k); l.el = { innerHTML: '', querySelector: () => null, querySelectorAll: () => ticked.map((dataset) => ({ dataset })) }; l.findings = await C.propose(h, k); l.draw(); return { k, l, said: () => l.said };
  };
  const { k, l } = await list(villa(), [{ m: 'heat', source: 'ground' }, { m: 'heat', role: 'thermostats', e: 'climate.basement_unit' }]), html = l.el.innerHTML;
  assert.match(html, /What heats the home/); assert.match(html, /data-source="ground" checked/); assert.match(html, /Suggested: Basement unit has a brine circuit/);
  assert.match(html, /data-e="climate.spa">/); assert.match(html, /data-e="climate.basement_unit" checked>/); assert.doesNotMatch(html, /undefined|\[object|data-empty/);
  const press = () => ({ target: { closest: () => ({ dataset: { sys: 'ja', m: 'heat' }, setAttribute() {}, removeAttribute() {} }) } });
  await l.click(press());
  assert.deepEqual(k.disk.sg_system.modules.heat.sources, ['ground']); assert.deepEqual(Object.keys(k.disk.sg_system.modules.heat.bindings), ['thermostats']);
  assert.match(l.el.innerHTML, /Linked – shown in the card/);
  const none = await list(home({}), []); assert.match(none.l.el.innerHTML, /data-empty="energy"><b>No electricity meter found/); assert.match(none.l.el.innerHTML, /data-empty="heat"><b>No heating found/);
  let said = ''; none.l.o = { status: (t) => { said = t; } }; await none.l.click(press());
  assert.match(said, /Tick at least one thing/); assert.deepEqual(none.k.disk, {});
  const flatK = (await list(flat(), [])).l; assert.doesNotMatch(flatK.el.innerHTML, /TV plug/);
  const evil = home({ x: { name: '<img src=x>', platform: 'heatpump', has: [['sensor.x', 1, temp]] } }); assert.doesNotMatch((await list(evil, [])).l.el.innerHTML, /<img/);
});

test('the energy row shows the whole house, only the chosen appliances, and says when it only knows the grid', async () => {
  const energy = (await import(FN + 'energy.js')).default;
  const row = async (h) => {
    const k = card(h); await accept(k); Object.assign(k, { _scen: {}, _timeT: null, getAttribute: () => '1' });
    const m = Object.assign(Object.create(energy), { k, source: { assign(_, l) { m.links = l; } }, drawPowerPrice() {}, draw() {}, draw3d() {} }); m.update(h, true); return m;
  };
  const a = await row(flat()); assert.equal(a.total, 1500); assert.deepEqual(a.appliances.map((x) => x.nameLabel), ['Fridge']); assert.match(a.summary(), /uses 1.5 kW/);
  const b = await row(villa()); assert.equal(b.total, 1200); assert.deepEqual(b.links.map((x) => x.id), ['sensor.net_power', 'sensor.pv_power', 'sensor.store_power']);
  const h = villa(); h.states['sensor.pv_power'].state = 'unknown'; const c = await row(h);
  assert.ok(c.gridOnly); assert.match(c.summary(), /Sells 600 W to the grid/); assert.doesNotMatch(c.summary(), /The house/);
});

test('the climate row keeps the confirmed thermometers and adds the heating', async () => {
  const climate = (await import(FN + 'climate.js')).default, h = villa(); h.states['sensor.hall_t'] = { state: '21', attributes: temp };
  const k = card(h, {}, { drawn: true, roomGroups: [{ id: 'hall', nameLabel: 'Hall', temp: 'sensor.hall_t', room: ['hall'] }] }); await accept(k);
  Object.assign(k, { _scen: {}, _timeT: null, _entRoom: () => null, _roomGroup: {} });
  const m = Object.assign(Object.create(climate), { k, source: { assign() {} }, draw() {} }); m.update(h, true);
  assert.equal(m.room[0].t, 21); const html = m.heatingHtml();
  assert.match(html, /Heated by ground source heat pump/); assert.match(html, /Thermostats and hot water \(2\)/); assert.match(html, /data-act="info" data-ent="climate.basement_unit"/);
  k._fn.sys = C.normSystem(null); m.update(h, true); assert.equal(m.heatingHtml(), '');
});
