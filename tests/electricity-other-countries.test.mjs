/* Electricity, prices, habits and drawings outside Sweden (assignment 248): what the integrations really call the current of a phase and the price of an hour, homes with one phase or two legs, the days off,
   and what is filled in when a drawing has no measure. The same cases in twelve countries, and Sweden as it always was. The names of the fields are from the integrations' own code, with links in phases.js and price-list.js. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('./lamp-home.mjs');
const W = '../custom_components/windowlit/www/windowlit/', F = new URL(W + 'fn/', import.meta.url), at = (f) => import(W + 'fn/' + f), was = globalThis.fetch;
globalThis.fetch = async (u) => (String(u).includes('/names/') ? new Response(fs.readFileSync(new URL('names/' + String(u).split('/names/')[1].split('?')[0], F))) : was(u));
const P = await at('system/phases.js'), L = await at('system/price-list.js'), { findPrice } = await at('system/energy-find.js'), { powerPriceCurve } = await at('ui/price-bars.js'), { phasesHtml } = await at('dashboard-energy.js');
const { suggestion, automation } = await at('patterns.js'), { daysOff } = await at('land.js'), { lang } = await at('lang.js'), { check, read: readText } = await at('plan-check.js'), { instructions, INSTRUCTIONS } = await at('plan-paste.js');
const { guessed, ceilingGuessed } = await at('opening-source.js'), { planForm } = await at('planbuild-format.js'), { writeIfc } = await at('plan-export-ifc.js'), Ifc = await at('plan-import-ifc.js'), { readHome } = await at('plan-import.js'), { edit } = await at('plan-edit.js'), { stamp, seen } = await at('plan-edit.js');

//     language, currency, time zone,        fuses that are not in the usual list, days off,  ceiling, door between rooms, outer door, the three lowest floors in the IFC file
const LAND = {
  US: ['en', 'USD', 'America/New_York', [60, 125, 150, 200, 225, 400], [0, 6], 2.44, [0.81, 2.03], [0.91, 2.03], ['Basement', 'Ground floor', 'Floor 2']],
  CA: ['en', 'CAD', 'America/Toronto', [60, 125, 150, 200, 225, 400], [0, 6], 2.44, [0.81, 2.03], [0.91, 2.03], ['Basement', 'Ground floor', 'Floor 2']],
  GB: ['en-GB', 'GBP', 'Europe/London', [30, 60], [0, 6], 2.4, [0.76, 1.98], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 1']],
  FR: ['fr', 'EUR', 'Europe/Paris', [15, 30, 45, 60, 75, 90], [0, 6], 2.5, [0.73, 2.04], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 1']],
  ES: ['es', 'EUR', 'Europe/Madrid', [15, 30, 45], [0, 6], 2.5, [0.83, 2.03], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 1']],
  IT: ['it', 'EUR', 'Europe/Rome', [], [0, 6], 2.7, [0.8, 2.1], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 1']],
  DE: ['de', 'EUR', 'Europe/Berlin', [], [0, 6], 2.4, [0.86, 1.99], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 1']],
  NL: ['nl', 'EUR', 'Europe/Amsterdam', [], [0, 6], 2.6, [0.9, 2.1], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 1']],
  NO: ['nb', 'NOK', 'Europe/Oslo', [], [0, 6], 2.4, [0.9, 2.1], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 2']],
  AU: ['en', 'AUD', 'Australia/Sydney', [60], [0, 6], 2.4, [0.82, 2.04], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 1']],
  IL: ['he', 'ILS', 'Asia/Jerusalem', [], [5, 6], 2.4, [0.9, 2.1], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 2']],
  EG: ['ar', 'EGP', 'Africa/Cairo', [], [5, 6], 2.4, [0.9, 2.1], [0.9, 2.1], ['Basement', 'Ground floor', 'Floor 2']],
}, LANDS = Object.keys(LAND);
const home = (country, more = {}) => { const [language, currency, time_zone] = LAND[country] || ['sv', 'SEK', 'Europe/Stockholm']; return { language, locale: { language, time_format: 'language', time_zone: 'server' }, config: { country, currency, time_zone, unit_system: {} }, states: {}, entities: {}, devices: {}, areas: {}, ...more }; };
const amp = (friendly_name, state = '12', unit_of_measurement = 'A', device_class = 'current') => ({ state, attributes: { device_class, unit_of_measurement, friendly_name } });
/** [entity, name, device, what the registry says more] → a home with these sensors. */
const withSensors = (country, rows, devices = { m: {} }) => home(country, { states: Object.fromEntries(rows.map(([e, n, , , s]) => [e, s || amp(n)])), entities: Object.fromEntries(rows.map(([e, , d = 'm', r]) => [e, { entity_id: e, device_id: d, ...r }])), devices: Object.fromEntries(Object.entries(devices).map(([k, d]) => [k, { id: k, ...d }])) });
const names = (h, meter, fuse) => P.phasesNow(h, [meter], fuse)?.list.map((x) => x.name + ':' + x.id) ?? null;

// ---------------------------------------------------------------- the current of the phases, as each integration has it
const abc = ['a', 'b', 'c'], K = (translation_key, platform, more) => ({ translation_key, platform, ...more });
const pro = (up) => ({ m: { model: 'Shelly Pro 3EM', name: 'Meter', identifiers: [['shelly', 'AABBCC']] }, ...Object.fromEntries(abc.map((x) => ['p' + x, { name: `Meter Phase ${x.toUpperCase()}`, identifiers: [['shelly', `AABBCC-em:0-${x}`]], [up]: 'm' }])) });
const THREE = {
  'Shelly Pro 3EM, a device for each phase': [abc.map((x) => [`sensor.meter_phase_${x}_current`, `Meter Phase ${x.toUpperCase()} Current`, 'p' + x, K(null, 'shelly')]).concat([['sensor.meter_power', 'Meter Power', 'm', K(null, 'shelly'), amp('Meter Power', '900', 'W', 'power')], ['sensor.meter_phase_n_current', 'Meter Phase N Current', 'm', K(null, 'shelly')]]), pro('via_device_id'), 'sensor.meter_power'],
  'the same with parent_device_id, and names of its own': [abc.map((x, i) => [`sensor.${['kitchen', 'garage', 'upstairs'][i]}_current`, ['Kitchen', 'Garage', 'Upstairs'][i], 'p' + x, K(null, 'shelly')]).concat([['sensor.meter_power', 'Meter Power', 'm', K(null, 'shelly'), amp('Meter Power', '900', 'W', 'power')]]), pro('parent_device_id'), 'sensor.meter_power'],
  'Shelly 3EM, the first generation': [[0, 1, 2].map((i) => [`sensor.meter_channel_${abc[i]}_current`, `Meter channel ${abc[i].toUpperCase()} current`, 'p' + i, K(null, 'shelly')]), { m: { model: 'Shelly 3EM', model_id: 'SHEM-3', identifiers: [['shelly', 'AABBCC']] }, ...Object.fromEntries([0, 1, 2].map((i) => ['p' + i, { identifiers: [['shelly', `AABBCC-emeter_${i}`]], via_device_id: 'm' }])) }, 'sensor.meter_channel_a_current'],
  'HomeWizard: the key says phase_a for all three': [['l1', 'l2', 'l3'].map((x) => [`sensor.p1_meter_current_${x}`, `P1 meter Current ${x.toUpperCase()}`, 'm', K('active_current_phase_a', 'homewizard')]), undefined, 'sensor.p1_meter_current_l1'],
  'DSMR: a diagnostic value, with the figure in the key': [['l1', 'l2', 'l3'].map((x, i) => [`sensor.stroom_${['een', 'twee', 'drie'][i]}`, 'Stroom', 'm', K(`instantaneous_current_${x}`, 'dsmr', { entity_category: 'diagnostic' })]), undefined, 'sensor.stroom_een'],
  'Tibber Pulse': [[1, 2, 3].map((n) => [`sensor.stromverbrauch_${'xyz'[n - 1]}`, 'Strom', 'm', K('current_l' + n, 'tibber')]), undefined, 'sensor.stromverbrauch_x'],
  'P1 Monitor': [[1, 2, 3].map((n) => [`sensor.p1_monitor_${'xyz'[n - 1]}`, 'Current', 'm', K('current_phase_l' + n, 'p1_monitor')]), undefined, 'sensor.p1_monitor_x'],
  'Fronius Smart Meter beside its inverter': [[1, 2, 3].map((n) => [`sensor.smart_meter_current_phase_${n}`, `Smart Meter Current phase ${n}`, 'm', K('current_ac_phase_' + n, 'fronius')]), { m: { name: 'Smart Meter TS 65A-3', via_device_id: 'i' }, i: { name: 'Fronius Symo inverter' } }, 'sensor.smart_meter_current_phase_1'],
  'SMA: the meter, not the inverter it is connected to': [[1, 2, 3].flatMap((n) => [[`sensor.sma_metering_current_l${n}`, `SMA Metering current L${n}`, 'm', K('metering_current_l' + n, 'sma')], [`sensor.sma_current_l${n}`, `SMA Current L${n}`, 'm', K('current_l' + n, 'sma')]]), { m: { name: 'SMA Sunny Tripower' } }, 'sensor.sma_metering_current_l1'],
  'fase R, S and T': [['r', 's', 't'].map((x) => [`sensor.contador_fase_${x}_corriente`, `Contador fase ${x.toUpperCase()} corriente`]), undefined, 'sensor.contador_fase_r_corriente'],
  'phase_a in a template': [abc.map((x) => [`sensor.main_phase_${x}_current`, `Main phase ${x.toUpperCase()} current`]), undefined, 'sensor.main_phase_a_current'],
};
const never = (x) => /neutral|_n_|sensor\.sma_current/.test(x);
test('every integration: the same three phases in twelve countries', () => {
  for (const c of LANDS) for (const [n, [rows, devices, meter]] of Object.entries(THREE)) {
    const h = withSensors(c, rows, devices), v = P.phasesNow(h, [meter], 25); assert.ok(v, `${c} ${n}`); assert.deepEqual(v.list.map((x) => x.name), ['L1', 'L2', 'L3'], `${c} ${n}`);
    const want = rows.map((r) => r[0]).filter((e) => h.states[e].attributes.device_class === 'current' && !never(e)); assert.deepEqual(v.list.map((x) => x.id), want, `${c} ${n}`); assert.equal(v.one, undefined); assert.equal(v.level, ''); assert.ok(P.anyPhases(h));
  }
});

const NONE = {
  'Shelly EM: two channels are two circuits, and no phases': [[0, 1].map((i) => [`sensor.em_channel_${abc[i]}_current`, `EM channel ${abc[i].toUpperCase()} current`, 'p' + i, K(null, 'shelly')]), { m: { model: 'Shelly EM', model_id: 'SHEM', identifiers: [['shelly', 'AA']] }, ...Object.fromEntries([0, 1].map((i) => ['p' + i, { identifiers: [['shelly', `AA-emeter_${i}`]], via_device_id: 'm' }])) }, 'sensor.em_channel_a_current'],
  'the inverter': [[1, 2, 3].map((n) => [`sensor.inverter_phase_${n}_current`, `Inverter phase ${n} current`]), { m: { name: 'SolarEdge Inverter' } }, 'sensor.inverter_phase_1_current'],
  'a German inverter that has only its model to tell it by': [[1, 2, 3].map((n) => [`sensor.symo_l${n}`, `Symo L${n}`]), { m: { name: 'Dach', model: 'Hybridwechselrichter' } }, 'sensor.symo_l1'],
  'SMA without a meter': [[1, 2, 3].map((n) => [`sensor.sma_current_l${n}`, `SMA Current L${n}`, 'm', K('current_l' + n, 'sma')]), { m: { name: 'Sunny Tripower' } }, 'sensor.sma_current_l1'],
  'the charger': [[1, 2, 3].map((n) => [`sensor.wallbox_l${n}`, `Wallbox L${n}`]), { m: { name: 'Wallbox Pulsar' } }, 'sensor.wallbox_l1'],
  'a charger with a name of its own': [[1, 2, 3].map((n) => [`sensor.garage_l${n}`, `Garage L${n}`, 'm', K('current_phase_' + n, 'easee')]), { m: { name: 'Garage' } }, 'sensor.garage_l1'],
  'what the panels give, at an Enphase gateway': [[1, 2, 3].map((n) => [`sensor.envoy_production_ct_current_l${n}`, `Envoy Production CT current l${n}`, 'm', K('production_ct_current_phase', 'enphase_envoy')]), { m: { name: 'Envoy' } }, 'sensor.envoy_production_ct_current_l1'],
  'a home battery': [[1, 2, 3].map((n) => [`sensor.battery_current_l${n}`, `Battery current L${n}`]), { m: { name: 'Akku' } }, 'sensor.battery_current_l1'],
  'one sum for three phases': [[['sensor.meter_current', 'Meter Current', 'm', K('active_current_a', 'homewizard')], ...[1, 2, 3].map((n) => [`sensor.meter_power_l${n}`, `Meter power L${n}`, 'm', {}, amp(`Meter power L${n}`, '900', 'W', 'power')])], undefined, 'sensor.meter_current'],
  'phases that belong to another device than the meter': [[1, 2, 3].map((n) => [`sensor.heat_pump_l${n}`, `Heat pump L${n}`, 'x']).concat([['sensor.meter_power', 'Meter power', 'm', {}, amp('Meter power', '900', 'W', 'power')]]), { m: {}, x: { name: 'Heat pump' } }, 'sensor.meter_power'],
};
test('an inverter, a charger, a battery, a channel and a sum are never the phases of the home', () => { for (const c of [...LANDS, 'SE']) for (const [n, [rows, devices, meter]] of Object.entries(NONE)) assert.equal(P.phasesNow(withSensors(c, rows, devices), [meter], 25), null, `${c} ${n}`); });
test('the grid of an Enphase gateway is taken, and not the panels beside it', () => { for (const c of LANDS) {
  const rows = ['l1', 'l2'].flatMap((x) => [[`sensor.envoy_net_consumption_ct_current_${x}`, `Envoy Net consumption CT current ${x}`, 'm', K('net_ct_current_phase', 'enphase_envoy')], [`sensor.envoy_production_ct_current_${x}`, `Envoy Production CT current ${x}`, 'm', K('production_ct_current_phase', 'enphase_envoy')]]), h = withSensors(c, rows, { m: { name: 'Envoy' } });
  assert.deepEqual(names(h, 'sensor.envoy_production_ct_current_l1'), ['L1:sensor.envoy_net_consumption_ct_current_l1', 'L2:sensor.envoy_net_consumption_ct_current_l2'], c);
} });

test('a home with one phase or two legs: what there is is shown, and Sweden is as before', () => {
  const one = [['sensor.house_meter_current', 'House meter current']], legs = ['l1', 'l2'].map((x) => ['sensor.main_current_' + x, 'Main current ' + x.toUpperCase()]);
  for (const c of LANDS) {
    const h = withSensors(c, one), v = P.phasesNow(h, [one[0][0]], 60); lang(h); assert.deepEqual([v.list.length, v.list[0].name, v.list[0].a, v.one], [1, '', 12, true], c); assert.ok(P.anyPhases(h)); assert.equal(v.list[0].share, 20);
    const card = phasesHtml(h, {}, one[0][0], 14); const word = ['US', 'CA'].includes(c) ? 'breaker' : 'fuse'; assert.match(card, new RegExp(`>Current through the main ${word}<`), c); assert.match(card, />The whole home</); assert.doesNotMatch(card, />Current per (phase|leg)<|undefined|NaN|<dt><\/dt>/); assert.match(card, new RegExp(`The whole home is close to what the main ${word} is made for`));
    const two = withSensors(c, legs), w = P.phasesNow(two, [legs[0][0]], 200); assert.deepEqual(w.list.map((x) => x.name), ['L1', 'L2'], c); assert.equal(w.one, undefined); const two2 = phasesHtml(two, {}, legs[0][0], 200), none = phasesHtml(two, {}, legs[0][0], 0); assert.match(two2, word === 'fuse' ? />Current per phase</ : />Current per leg</); for (const x of [card, two2, none]) { assert.ok(x.includes('main ' + word), c); assert.ok(!x.includes(word === 'fuse' ? 'breaker' : 'fuse'), c); } assert.ok(P.anyPhases(two));
  }
  assert.equal(P.phasesNow(withSensors('SE', one), [one[0][0]], 16), null); assert.equal(P.phasesNow(withSensors('SE', legs), [legs[0][0]], 16), null);
  for (const n of ['Shelly Pro 3EM, a device for each phase', 'fase R, S and T', 'DSMR: a diagnostic value, with the figure in the key']) assert.equal(P.phasesNow(withSensors('SE', THREE[n][0], THREE[n][1]), [THREE[n][2]], 16), null, n);
  const l = [1, 2, 3].map((n) => [`sensor.elmatare_l${n}`, `Elmätare L${n}`]); assert.deepEqual(names(withSensors('SE', l), l[0][0]), l.map((x, i) => `L${i + 1}:${x[0]}`));
});
test('one phase: a neutral, a peak and a plug are something else', () => { for (const c of LANDS) {
  const h = withSensors(c, [['sensor.meter_current', 'Meter current'], ['sensor.meter_neutral_current', 'Meter neutral current'], ['sensor.meter_max_current', 'Meter max current'], ['sensor.meter_total', 'Meter total current']]); assert.deepEqual(names(h, 'sensor.meter_current'), [':sensor.meter_current'], c);
  const plug = withSensors(c, [['sensor.kettle_current', 'Kettle current', 'k'], ['switch.kettle', 'Kettle', 'k', {}, { state: 'on', attributes: {} }]], { k: {} }); assert.equal(P.anyPhases(plug), false); assert.equal(P.phasesNow(plug, ['sensor.meter'], 16), null);
  const away = withSensors(c, [['sensor.meter_current', 'Meter current', 'm', {}, amp('Meter current', 'unavailable')]]), v = P.phasesNow(away, ['sensor.meter_current'], 16); assert.deepEqual([v.list[0].a, v.most, v.level], [null, null, '']); assert.equal(P.phasesNow(home(c), ['sensor.x'], 16), null);
} });
test('the main fuse has the sizes of the country', () => {
  for (const c of LANDS) { const h = home(c), own = LAND[c][3], l = P.fusesHere(h); assert.deepEqual(l, [...new Set([...P.FUSES, ...own])].sort((a, b) => a - b), c); for (const a of l) assert.equal(P.fuseOf({ main_fuse: a }, h), a); assert.equal(P.fuseOf({ main_fuse: 1000 }, h), 0); }
  for (const h of [home('SE'), home('XX'), undefined]) assert.deepEqual(P.fusesHere(h), P.FUSES); assert.equal(P.fuseOf({ main_fuse: 225 }, home('SE')), 0); assert.equal(P.fuseOf({ main_fuse: 225 }, home('US')), 225); assert.equal(P.fuseOf({ main_fuse: 125 }, home('SE')), 125);
});

// ---------------------------------------------------------------- the price hour by hour
const HOUR = 3600e3, iso = (t) => new Date(t).toISOString(), utc = (t) => Date.parse(t);
const price = (h, id, platform, attributes, state = '0.1', more = {}) => { h.states[id] = { entity_id: id, state, attributes }; h.entities[id] = { entity_id: id, platform, ...more }; return h.states[id]; };
const local = (h, t) => Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: h.config.time_zone }).format(t));
const noon = { US: 17, CA: 17, GB: 12, FR: 11, ES: 11, IT: 11, DE: 11, NL: 11, NO: 11, AU: 1, IL: 10, EG: 10 };   // 12 o'clock there on 15 December 2026, in UTC
test('PVPC, Amber and Frank Energie: the whole day, in twelve countries', () => { for (const c of LANDS) {
  const h = home(c); lang(h); const now = utc(`2026-12-15T${String(noon[c]).padStart(2, '0')}:00:00Z`), first = now - 12 * HOUR; assert.equal(local(h, now), 12, c);
  const pv = price(h, 'sensor.esios_pvpc', 'pvpc_hourly_pricing', { unit_of_measurement: '€/kWh', ...Object.fromEntries([...Array(24).keys()].flatMap((i) => [[`price_${String(i).padStart(2, '0')}h`, i / 100], [`price_next_day_${String(i).padStart(2, '0')}h`, 1 + i / 100]])) });
  const day = L.priceHours(h, pv, 'today', now); assert.equal(day.length, 24, c); assert.deepEqual([day[0].t, day[0].v, day[23].v], [first, 0, 0.23]); assert.deepEqual(L.priceHours(h, pv, 'tomorrow', now).map((x) => x.v).slice(0, 2), [1, 1.01]); assert.equal(L.listNote(h, pv), '');
  const row = (i) => ({ duration: 30, start_time: iso(first + i * HOUR / 2 + 1000), end_time: iso(first + (i + 1) * HOUR / 2), per_kwh: 0.3 + (i % 2) / 10, spot_per_kwh: 0.1, renewables: 40, descriptor: 'neutral' });   // Amber's intervals begin a second late
  const own = price(h, 'sensor.home_general_price', 'amberelectric', { unit_of_measurement: '$/kWh', ...row(24) }, '0.3', { translation_key: 'general' }); price(h, 'sensor.home_general_forecast', 'amberelectric', { unit_of_measurement: '$/kWh', channel_type: 'general', forecasts: [...Array(40).keys()].map((i) => row(i + 25)) }, '0.4', { translation_key: 'general' });
  const am = L.priceHours(h, own, 'today', now); assert.deepEqual([am.length, am[0].t], [12, now], c); assert.ok(Math.abs(am[0].v - 0.35) < 1e-9 && Math.abs(am[3].v - 0.35) < 1e-9); assert.equal(L.priceHours(h, own, 'tomorrow', now).length, 9); assert.equal(L.listNote(h, own), '');
  const fr = price(h, 'sensor.current_electricity_price_all_in', 'frank_energie', { unit_of_measurement: '€/kWh', prices: [...Array(48).keys()].map((i) => ({ from: iso(first + i * HOUR), till: iso(first + (i + 1) * HOUR), price: i / 100 })) });
  const fd = L.priceHours(h, fr, 'today', now); assert.deepEqual([fd.length, fd[0].t, fd[23].v], [24, first, 0.23], c); assert.equal(L.priceHours(h, fr, 'tomorrow', now).length, 24); assert.doesNotMatch(powerPriceCurve(fr, 'Price', 'today', h), /cannot read/);
} });
test('PVPC: the hour that comes twice in October has a name of its own, and in March one is missing', () => {
  const h = home('ES'); lang(h); const a = Object.fromEntries([...Array(24).keys()].map((i) => [`price_${String(i).padStart(2, '0')}h`, i])), oct = L.priceHours(h, price(h, 'sensor.a', 'pvpc_hourly_pricing', { unit_of_measurement: '€/kWh', ...a, price_02h_d: 2.5 }), 'today', utc('2026-10-25T12:00:00Z'));
  assert.equal(oct.length, 25); assert.deepEqual(oct.slice(1, 5).map((x) => x.v), [1, 2, 2.5, 3]); const { price_02h, ...march } = a, mar = L.priceHours(h, price(h, 'sensor.b', 'pvpc_hourly_pricing', { unit_of_measurement: '€/kWh', ...march }), 'today', utc('2026-03-29T12:00:00Z')); assert.equal(mar.length, 23); assert.deepEqual(mar.slice(0, 4).map((x) => x.v), [0, 1, 3, 4]);
});
test('PVPC goes by the clock of the home, also for somebody who looks from another time zone', () => {
  const h = home('ES'); lang({ ...h, config: { ...h.config, time_zone: 'Pacific/Auckland' } }); const at12 = utc('2026-12-15T11:00:00Z'), s = price(h, 'sensor.a', 'pvpc_hourly_pricing', { unit_of_measurement: '€/kWh', ...Object.fromEntries([...Array(24).keys()].map((i) => [`price_${String(i).padStart(2, '0')}h`, i])) });
  const l = L.priceHours(h, s, 'today', at12); assert.equal(l.find((x) => x.t === at12 + 2 * HOUR)?.v, 14); lang(h);
});
test('what is paid for sold electricity, a tax, gas and the price of the exchange are not taken for the price of the home', () => {
  const list = (v) => ({ unit_of_measurement: '€/kWh', prices: [...Array(24).keys()].map((i) => ({ from: iso(i * HOUR), till: iso((i + 1) * HOUR), price: v })) }), nl = home('NL'); price(nl, 'sensor.current_electricity_marketprice', 'frank_energie', list(0.1)); price(nl, 'sensor.current_electricity_price_all_in', 'frank_energie', list(0.3)); price(nl, 'sensor.current_gas_price_all_in', 'frank_energie', { ...list(1), unit_of_measurement: '€/m³' }); assert.equal(findPrice(nl), 'sensor.current_electricity_price_all_in');
  const au = home('AU'); for (const k of ['controlled_load', 'feed_in', 'general']) price(au, `sensor.home_${k}_price`, 'amberelectric', { unit_of_measurement: '$/kWh', per_kwh: 0.3 }, '0.3', { translation_key: k }); assert.equal(findPrice(au), 'sensor.home_general_price');
  const es = home('ES'), a = { unit_of_measurement: '€/kWh', price_12h: 0.1 }; price(es, 'sensor.esios_injection_price', 'pvpc_hourly_pricing', a); price(es, 'sensor.esios_mag_tax', 'pvpc_hourly_pricing', a); price(es, 'sensor.esios_pvpc', 'pvpc_hourly_pricing', a); assert.equal(findPrice(es), 'sensor.esios_pvpc');
});
test('"$" is the dollar of the home', () => { for (const [c, want] of Object.entries({ US: 'USD', CA: 'CAD', AU: 'AUD', DE: 'USD', GB: 'USD' })) assert.equal(L.priceUnit(home(c), { entity_id: 'sensor.p', state: '1', attributes: { unit_of_measurement: '$/kWh' } }).unit, want, c); });
test('a list that cannot be read is said, and not passed over in silence', () => { for (const c of LANDS) {
  const h = home(c); lang(h); const rows = [...Array(24).keys()].map((i) => ({ start_timestamp: i * HOUR, cost: 90 })), s = price(h, 'sensor.p', 'template', { unit_of_measurement: '€/kWh', data: rows });
  assert.match(L.listNote(h, s), /cannot read \(data\)/, c); assert.match(powerPriceCurve(s, 'Price', 'today', h), /<p class="kalla">[^<]*cannot read/, c); assert.deepEqual(L.unknownList(h, price(h, 'sensor.q', 'template', { unit_of_measurement: '€/kWh', by_hour: Object.fromEntries(rows.map((r, i) => [i, 0.1])) })), ['by_hour']);
  for (const attributes of [{ unit_of_measurement: '€/kWh' }, { unit_of_measurement: '€/kWh', options: Array(20).fill('a') }, { unit_of_measurement: '€/kWh', prices: [1, 2, 3] }]) assert.equal(L.listNote(h, price(h, 'sensor.r', 'template', attributes)), '', c);
  assert.equal(L.listNote(home('SE'), s), ''); assert.equal(L.listNote(h, undefined), '');
} });

test('nothing is asked for in a home without a meter and a price', async () => {
  for (const c of LANDS) { let asked = 0; const no = () => { asked++; return Promise.reject(new Error('no')); }, h = home(c, { callWS: no, callApi: no, callService: no, connection: { sendMessagePromise: no, subscribeMessage: no }, services: {} }); lang(h); await null; asked = 0;   // the language asks for its own setting, as it always did
    h.states['light.x'] = { entity_id: 'light.x', state: 'on', attributes: {} }; const before = globalThis.fetch; globalThis.fetch = no;
    try { const id = findPrice(h); assert.equal(id, null); assert.equal(await L.askPrices(h, id), false); assert.equal(P.anyPhases(h), false); assert.equal(P.phasesNow(h, []), null); assert.equal(phasesHtml(h, {}, null, 0), ''); assert.equal(L.listNote(h, h.states[id]), ''); } finally { globalThis.fetch = before; } assert.equal(asked, 0, c); }
});

// ---------------------------------------------------------------- the days off
const DAY = 24 * HOUR, WHEN = utc('2026-11-28T10:00:00Z');
/** A lamp for two weeks: at 6.30 on the working days and at about ten on the others, or at 6.30 every day but the ones missed. */
function weeks(off, { late = true, miss = () => false } = {}) { const r = []; for (let i = 14; i > 0; i--) { const d = new Date(WHEN - i * DAY), b = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()), o = off.includes(d.getUTCDay()); if (miss(d, i)) continue; for (const [s, m] of [['on', o && late ? 600 + i * 17 : 390], ['off', o && late ? 700 + i * 17 : 450]]) r.push({ s, lu: (b + m * 6e4) / 1000 }); } return { 'light.kitchen': r }; }
const lamp = { 'light.kitchen': { state: 'off', attributes: { friendly_name: 'Kitchen' } } }, ask = (h, r) => suggestion(r, lamp, WHEN, 'UTC', daysOff(h)).filter((x) => x.type === 'turnedOn');
const SHORT = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
test('a habit of the working days is suggested for the working days of the country', () => { for (const c of [...LANDS, 'SE', 'AE', 'IR', 'AF', 'IN']) {
  const h = home(c), off = { SE: [0, 6], AE: [0, 6], IR: [5], AF: [4, 5], IN: [0] }[c] || LAND[c][4]; assert.deepEqual([...daysOff(h)].sort(), off, c); const [f, ...rest] = ask(h, weeks(off)); assert.equal(rest.length, 0, c); assert.deepEqual([f.group, f.time], ['weekday', 390], c); assert.equal(f.n, f.of);
  const days = automation(f, '2026.12').conditions[0].weekday; assert.deepEqual([...days].sort(), SHORT.filter((_, i) => !off.includes(i)).sort(), c);
  const all = ask(h, weeks(off, { late: false })); assert.deepEqual(all.map((x) => x.group), ['alla'], c); assert.deepEqual(automation(all[0], '2026.12').conditions, []); const gone = ask(h, weeks(off, { late: false, miss: (d, i) => i === 5 })); assert.deepEqual(gone.map((x) => x.group), ['alla'], c + ' one day away');
} });

// ---------------------------------------------------------------- a drawing without measures
const bare = () => ({ v: 1, bodies: [{ id: 'k1' }], walls: [{ id: 'a', a: [0, 0], b: [8, 0], t: 0.2 }, { id: 'b', a: [8, 0], b: [8, 4], t: 0.2 }, { id: 'c', a: [8, 4], b: [0, 4], t: 0.2 }, { id: 'd', a: [0, 4], b: [0, 0], t: 0.2 }, { id: 'e', a: [4, 0], b: [4, 4], t: 0.1 }], rooms: [{ id: 'r', name: 'Kitchen', p: [[0, 0], [4, 0], [4, 4], [0, 4]] }, { id: 's', name: 'Hall', p: [[4, 0], [8, 0], [8, 4], [4, 4]] }], openings: [{ id: 'in', wall: 'e', pos: 2, type: 'door' }, { id: 'out', wall: 'a', pos: 2, type: 'door' }, { id: 'known', wall: 'c', pos: 2, type: 'door', width: 1, height: 2.2 }, { id: 'half', wall: 'c', pos: 6, type: 'door', width: 1.1 }] });
const said = (r) => r.fixed.map((x) => (Array.isArray(x) ? x[0] : x)).join('\n'), size = (p, id) => { const o = p.openings.find((x) => x.id === id); return [o.width, o.height]; };
test('a drawing without measures gets those of the country, and says that they are guesses', () => {
  for (const c of LANDS) {
    const h = home(c), [, , , , , ceiling, inner, outer] = LAND[c]; lang(h); const r = check(bare(), h), p = r.plan; assert.equal(p.bodyList[0].ceilHeight ?? p.ceilHeight, ceiling, c); assert.ok(ceilingGuessed(p.bodyList[0]), c); assert.deepEqual(size(p, 'in'), inner, c); assert.deepEqual(size(p, 'out'), outer, c); assert.deepEqual(size(p, 'known'), [1, 2.2]); assert.deepEqual(size(p, 'half'), [1.1, outer[1]], c);
    const g = (id) => guessed(p.openings.find((o) => o.id === id)); assert.deepEqual([g('in'), g('known'), g('half')], [['width', 'height'], [], ['height']], c); assert.match(said(r), /ceiling height was missing/); assert.match(said(r), /Doors without a size/);
    const full = bare(); full.bodies[0].ceiling = 2.31; full.openings = full.openings.filter((o) => o.id === 'known'); const q = check(full, h); assert.equal(q.plan.bodyList[0].ceilHeight, 2.31, c); assert.equal(ceilingGuessed(q.plan.bodyList[0]), false); assert.doesNotMatch(said(q), /guess/);
    const again = check(JSON.parse(JSON.stringify(p)), h); assert.deepEqual(again.plan, p, c + ' read again'); assert.doesNotMatch(said(again), /guess/);
    assert.ok(instructions({}).includes(`"ceiling": ${ceiling},`), c);
  }
  for (const c of ['SE', undefined]) { const h = c ? home(c) : { language: 'en', locale: { language: 'en' }, config: {} }; lang(h); const r = check(bare(), h); assert.equal(r.plan.ceilHeight, 2.4); assert.ok(!ceilingGuessed(r.plan.bodyList[0])); assert.deepEqual([size(r.plan, 'in'), size(r.plan, 'out')], [[0.9, 2.1], [0.9, 2.1]]); assert.doesNotMatch(said(r), /guess/); assert.equal(instructions({}), INSTRUCTIONS); }
});
test('a door that an assistant adds without a size gets that of the country, as a guess', () => { for (const c of [...LANDS, 'SE']) {
  const h = home(c); lang(h); const plan = check({ ...bare(), bodies: [{ id: 'k1', ceiling: 2.6 }], openings: [] }, h).plan, add = (more) => edit(plan, { drawing: stamp(seen(plan)), changes: [{ do: 'add_opening', wall: 'e', type: 'door', pos: 2, ...more }] }, h), o = add({}).plan.openings[0]; assert.deepEqual([o.width, o.height], c === 'SE' ? [0.9, 2.1] : LAND[c][6], c); assert.deepEqual(guessed(o), c === 'SE' ? [] : ['width', 'height'], c); assert.deepEqual(guessed(add({ width: 0.7, height: 2 }).plan.openings[0]), []);
} });

// ---------------------------------------------------------------- the floors in an IFC file
const cellar = () => planForm({ v: 2, bodies: [{ id: 'k1', floor: -2.7, floors: 3, ceiling: 2.4 }], wallList: [0, 1, 2].flatMap((n) => [[[0, 0], [6, 0]], [[6, 0], [6, 4]], [[6, 4], [0, 4]], [[0, 4], [0, 0]]].map(([a, b], i) => ({ id: `w${n}${i}`, a, b, t: 0.2, storey: n }))), room: [0, 1, 2].map((n) => ({ id: 'r' + n, nameLabel: 'Room ' + n, storey: n, p: [[0, 0], [6, 0], [6, 4], [0, 4]] })), openings: [] });
const floors = (text) => [...text.matchAll(/IFCBUILDINGSTOREY\('[^']+',\$,'([^']*)'/g)].map((m) => m[1]);
test('the floors of an IFC file are called what they are called there, and the file can be read again', async () => {
  for (const c of [...LANDS, 'SE']) {
    const h = home(c); lang(h); const p = cellar(), text = writeIfc(p, {}, h), want = c === 'SE' ? ['Floor 1', 'Floor 2', 'Floor 3'] : LAND[c][8]; assert.deepEqual(floors(text), want, c);
    const { drawing } = await Ifc.read(new File([text], 'home.ifc'), { home: h }); assert.deepEqual([drawing.bodies[0].floors, drawing.rooms.map((r) => [r.name, r.floor])], [3, [['Room 0', 0], ['Room 1', 1], ['Room 2', 2]]], c); const { plan } = await readHome(new File([text], 'home.ifc'), h); assert.deepEqual([plan.room.length, plan.wallList.length], [3, 12], c);
  }
});

// ---------------------------------------------------------------- windows without measures
const WINDOW = { US: [0.91, 1.22], CA: [0.91, 1.22], ES: [1.5, 1.2], IT: [1.2, 1.4] };   // land-sizes.js has the sources
const withWindows = (...l) => ({ ...bare(), bodies: [{ id: 'k1', ceiling: 2.6 }], openings: l.map((o, i) => ({ id: 'w' + i, wall: 'c', pos: 2, type: 'window', ...o })) });
test('a window that is read without a size gets the usual one of the country, as a guess, and where no source tells one it is as before', () => { for (const c of [...LANDS, 'SE']) {
  const h = home(c), own = WINDOW[c]; lang(h); const r = check(withWindows({}, { pos: 6, width: 1.1 }, { wall: 'a', width: 0.6, height: 0.7, sill: 1.4 }), h), O = r.plan.openings, now = O.map((o) => [o.width, o.height, o.sill]);
  assert.deepEqual(now, [[...(own || [1.2, 1.2]), 0.9], [1.1, own ? own[1] : 1.2, 0.9], [0.6, 0.7, 1.4]], c); assert.deepEqual(O.map((o) => guessed(o)), own ? [['width', 'height', 'sill'], ['height', 'sill'], []] : [[], [], []], c);
  if (own) assert.match(said(r), /Windows without a size/); else assert.doesNotMatch(said(r), /Windows without/); const again = check(JSON.parse(JSON.stringify(r.plan)), h); assert.deepEqual(again.plan, r.plan, c + ' read again');
  const plan = check(withWindows(), h).plan, o = edit(plan, { drawing: stamp(seen(plan)), changes: [{ do: 'add_opening', wall: 'c', type: 'window', pos: 2 }] }, h).plan.openings[0]; assert.deepEqual([o.width, o.height, guessed(o).length > 0], [...(own || [1.2, 1.2]), !!own], c);
} });
test('a window of the country that has no room is as before: a short wall, a low ceiling, another window beside it', () => {
  const of = (c, d) => { const h = home(c); lang(h); return check(d, h).plan.openings.map((o) => [o.width, o.height]); };
  const short = withWindows({ wall: 'f', pos: 0.7 }); short.walls.push({ id: 'f', a: [0, 5], b: [1.4, 5], t: 0.1 }); assert.deepEqual(of('ES', short), [[1.2, 1.2]]);
  const low = withWindows({ sill: 1.25 }); assert.deepEqual(of('IT', low), [[1.2, 1.2]]); assert.deepEqual(of('ES', withWindows({ pos: 2 }, { pos: 3.3, width: 1.1, height: 1 })), [[1.2, 1.2], [1.1, 1]]);
});
