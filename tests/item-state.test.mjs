/* What a thing shows for the state of its entity, and that the drawings that were taken apart are the same as before when everything is shut. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { AIR_LIMITS, LINKS, WORK_LINKS, awningAt, fits, fitsWork, itemState, kindOf, workOf, workState, workText } = await import(new URL('item-state.js', base)), { homeTemplates } = await import(new URL('home-templates.js', base));
const { N, bar, curve, model } = await import(new URL('home-templates-base.js', base)), { types: rows } = JSON.parse(await readFile(new URL('catalog.json', base), 'utf8')), drawings = homeTemplates();

/* The drawings before they were taken apart, in three sizes. Change a line only when the shape itself is meant to change. */
const BEFORE = {
  glassOven: '256782c87efeccc5',
  builtInMicrowave: '8958124ae692172f',
  ovenBaseCabinet: 'aa62360121b94baf',
  washerDryerStack: 'ae230ab9f94962cc',
  builtInWardrobe: 'd07a6ebcac46f189',
  drawerWardrobe: '5fc36e239c2614b3',
  topCupboardWardrobe: '887dc6728828ae18',
  evCharger: 'f3f6ab608b5cd51e',
  waterMeterShutoff: 'd18ed82d1ef5b9dc',
  externalBlind: 'ac8a16e382b05828',
  projector: '21d5642f567c69f6',
};
const drawn = (type, s = 1) => drawings[type](...rows[type].m.map((v) => v * s / 100));
test('a shut door and a dark lamp look exactly as before: the same points in the same order', () => {
  for (const [type, before] of Object.entries(BEFORE)) {
    const hash = createHash('sha256'); for (const s of [0.8, 1, 1.3]) for (const { c, p, i } of drawn(type, s)) hash.update(JSON.stringify([c, p.map((v) => Math.round(v * 1e5)), i]));
    assert.equal(hash.digest('hex').slice(0, 16), before, type);
  }
});

/* These were one box before, so the door is cut out of it: the same body, in other boxes. The drawings as they were before: */
const WHOLE = {
  freezerchest: model((f, b, d, h) => f.box('a', 0, b, 0, d, 0, h)),
  photoFridge: model((f, b, d, h) => {
    const w = 0.048; f.box('a', 0, b, w, d, 0, h); bar(f, 'b', b - 0.05, h * 0.68, h * 0.42, w, true);
    const keys = ['light', 'p1', 'p2', 'p3', 'light', 'p4'], n = Math.max(1, Math.floor((b - 0.2) / 0.105));
    for (const k of N(4 * n, (k) => k)) { const u = 0.07 + 0.105 * (k % n) + 0.012 * (k % 3), y = h * 0.58 + 0.145 * ((k / n) | 0) + 0.02 * ((k * 5) % 3), wide = k % 3 === 1; f.box(keys[(k * 5 + 1) % 6], u, u + (wide ? 0.09 : 0.07), w - 0.003, w, y, y + (wide ? 0.07 : 0.1)); }
  }),
  twinDoorFridge: model((f, b, d, h) => {
    const w = 0.055, m = b / 2; f.box('a', 0, b, w, d, 0, h); f.box('gap', m - 0.002, m + 0.002, w - 0.002, w, h * 0.033, h); f.box('gap', 0, b, w - 0.003, w, h * 0.945, h * 0.948); for (const s of [-1, 1]) f.pipe('b', curve([[m + s * 0.05, w, h * 0.5], [m + s * 0.05, 0.008, h * 0.52], [m + s * 0.05, 0.008, h * 0.62], [m + s * 0.05, w, h * 0.64]], 2), 0.008, 6);
    const c = ['m1', 'm2', 'm3', 'm4']; for (const i of N(5, (i) => i)) for (const j of N(9, (j) => j)) { const u = m + m * (0.17 + 0.155 * i), y = h * (0.25 + 0.068 * j + 0.02 * (i % 3)); f.box(c[(i * 2 + j * 3) % 4], u, u + 0.06, w - 0.002, w, y, y + 0.05); }
  }),
};
const mm = (v) => Math.round(v * 1e5) / 1e5, sorted = (l) => [...new Set(l)].sort((a, b) => a - b);
const span = ({ p }) => [0, 1, 2].map((k) => { const l = p.filter((_, i) => i % 3 === k).map(mm); return [Math.min(...l), Math.max(...l)]; });
/* Which cells of space a list of boxes fills. The edges of both lists give the cells, so nothing falls between them. */
const filled = (boxes, edges) => edges[0].slice(1).flatMap((x, i) => edges[1].slice(1).flatMap((y, j) => edges[2].slice(1).map((z, k) => { const at = [[edges[0][i], x], [edges[1][j], y], [edges[2][k], z]].map(([a, b]) => (a + b) / 2); return +boxes.some((q) => q.every(([a, b], n) => at[n] > a && at[n] < b)); }))).join('');
test('a door that is cut out of a box leaves the same body when it is shut, and everything else as it was', () => {
  for (const [type, before] of Object.entries(WHOLE)) for (const s of [0.8, 1, 1.3, 'thin']) {   // thin: only the front, as on a fridge that is built in
    const m = rows[type].m.map((v, k) => (s === 'thin' ? (k === 1 ? 8 : v) : v * s) / 100), was = before(...m), now = drawings[type](...m), body = (l) => l.filter((p) => p.c === 'a').map(span), rest = (l) => l.filter((p) => p.c !== 'a').map(({ c, p, i }) => JSON.stringify([c, p.map(mm), i])).sort();
    assert.deepEqual(rest(now), rest(was), type); const edges = [0, 1, 2].map((k) => sorted([...body(was), ...body(now)].flatMap((q) => q[k])));
    assert.equal(filled(body(now), edges), filled(body(was), edges), `${type} ${s}`); assert.ok(now.every((p) => p.c !== 'a' || p.p.length === 24), 'the body is boxes');
    const part = body(now).map((q) => q.reduce((v, [a, b]) => v * (b - a), 1)).reduce((a, b) => a + b, 0), whole = body(was)[0].reduce((v, [a, b]) => v * (b - a), 1); assert.ok(Math.abs(part - whole) < 1e-4, `${type}: the boxes do not overlap`);
  }
});
test('every drawing that was taken apart has one door with a known hinge, a blind or a lamp, in at most two colours that it shares', () => {
  for (const type of [...Object.keys(BEFORE), ...Object.keys(WHOLE), 'projectorScreen', 'wineFridge', 'gardenGate', 'doubleGate']) for (const s of [0.4, 1, 1.6]) {
    const all = drawn(type, s), own = all.filter((p) => p.move), still = new Set(all.filter((p) => !p.move).map((p) => p.c)), where = new Set(own.map((p) => p.move));
    assert.equal(where.size, 1, type); assert.ok(type === 'freezerchest' ? where.has('back') : kindOf(type) === 'door' ? ['left', 'right', 'down'].includes([...where][0]) : where.has(kindOf(type) === 'blind' ? 'up' : 'led'), type);
    assert.ok([...new Set(own.map((p) => p.c))].filter((c) => still.has(c)).length <= 2, type + ' costs more than two draw calls');
  }
  const sides = (type, m) => new Set(drawings[type](...m).filter((p) => p.move).map((p) => p.move));
  assert.deepEqual([...sides('builtInWardrobe', [0.5, 0.6, 2.3])], ['right'], 'one door has its handle on the left'); assert.deepEqual([...sides('builtInWardrobe', [2, 0.6, 2.3])], ['left']);
});

const e = (id, state, attributes = {}) => ({ entity_id: id, state, attributes });
/* type, what it is connected to, then state -> what it shows. */
const DOORS = Object.keys(rows).filter((type) => kindOf(type) === 'door'), CARS = Object.keys(rows).filter((type) => kindOf(type) === 'car');
const CASES = [
  ...DOORS.map((type) => [type, 'binary_sensor.x', { device_class: 'door' }, { on: 1, off: 0 }, 0]),
  ['hotTub', 'lock.x', {}, { locked: 1, unlocked: 0, open: 0 }, 0], ['hotTub', 'binary_sensor.x', { device_class: 'opening' }, { on: 0, off: 1 }, 0],
  ['evCharger', 'binary_sensor.x', { device_class: 'battery_charging' }, { on: 1, off: 0 }, 0], ['evCharger', 'sensor.x', {}, { charging: 1, Charging: 1, connected: 0, awaiting_start: 0, completed: 0 }, 0],
  ['evCharger', 'sensor.x', { device_class: 'power', unit_of_measurement: 'kW' }, { 0: 0, 0.004: 0, 1.4: 1, 11: 1 }, 0], ['evCharger', 'sensor.x', { device_class: 'power', unit_of_measurement: 'W' }, { 4: 0, 7360: 1 }, 0],
  ['waterMeterShutoff', 'valve.x', {}, { open: 'open', closed: 'shut', closing: 'open', opening: 'open' }, ''],
  ['awningOpen', 'cover.x', {}, { open: 1, closed: 0 }, 1], ['awningClosed', 'cover.x', {}, { open: 1, closed: 0 }, 0], ['externalBlind', 'cover.x', {}, { open: 1, closed: 0 }, 0], ['projectorScreen', 'cover.x', {}, { open: 1, closed: 0 }, 0], ['rolledBlind', 'cover.x', {}, { open: 1, closed: 0 }, 1],
  ['parcel', 'sensor.x', {}, { 0: 0, 1: 1, 3: 1 }, 0], ['parcel', 'binary_sensor.x', {}, { on: 1, off: 0 }, 0], ['parcelPile', 'sensor.x', {}, { 0: 0, 1: 1, 2: 1 }, 0], ['parcelPile', 'binary_sensor.x', {}, { on: 1, off: 0 }, 0],
  ...CARS.map((type) => [type, 'device_tracker.x', {}, { home: 1, not_home: 0, Work: 0 }, 1]),
  ['projector', 'media_player.x', {}, { on: 1, playing: 1, paused: 1, buffering: 1, idle: 1, off: 0, standby: 0 }, 0], ['projector', 'media_player.x', { device_class: 'projector' }, { on: 1, off: 0 }, 0], ['projector', 'binary_sensor.x', { device_class: 'running' }, { on: 1, off: 0 }, 0], ['projector', 'binary_sensor.x', {}, { on: 1, off: 0 }, 0],
  ...[['smokeAlarm', 'smoke', 'carbon_monoxide', 'gas'], ['videoDoorbell', 'occupancy', 'motion'], ...['wifiRouter', 'meshNode', 'networkCabinet', 'nasBox'].map((type) => [type, 'connectivity', 'running']), ['coffeeMaker', 'running', 'power'], ['smartLock', 'lock']].flatMap(([type, ...classes]) => [{}, ...classes.map((device_class) => ({ device_class }))].map((a) => [type, 'binary_sensor.x', a, { on: 1, off: 0 }, 0])),
  ['coffeeMaker', 'switch.x', {}, { on: 1, off: 0 }, 0], ['smartLock', 'lock.x', {}, { locked: 0, unlocked: 1, locking: 1, unlocking: 1, open: 1, opening: 1, jammed: 'shut' }, 0],
  ['alarmPanel', 'alarm_control_panel.x', {}, { disarmed: 0, arming: 0, pending: 1, disarming: 1, armed_home: 1, armed_away: 1, armed_night: 1, armed_vacation: 1, armed_custom_bypass: 1, triggered: 'shut' }, 0],
  ['catFlap', 'lock.x', {}, { locked: 0, unlocked: 1, locking: 1, jammed: 'shut' }, 0], ['bed', 'binary_sensor.x', { device_class: 'occupancy' }, { on: 1, off: 0 }, 0], ['bed', 'binary_sensor.x', {}, { on: 1, off: 0 }, 0],
  ...[{}, { device_class: 'garage' }, { device_class: 'gate', current_position: 40 }].map((a) => ['garageDoorOpener', 'cover.x', a, { open: 1, opening: 1, closing: 1, closed: 0 }, 0]), ...[{}, { device_class: 'garage_door' }, { device_class: 'opening' }].map((a) => ['garageDoorOpener', 'binary_sensor.x', a, { on: 1, off: 0 }, 0]),
  ['sitStandDesk', 'cover.x', {}, { open: 1, closed: 0 }, 0], ['appliance', 'binary_sensor.x', { device_class: 'door' }, { on: 1, off: 0 }, 0],
];
test('on and off show what they mean, and no answer gives the resting state', () => {
  assert.ok(DOORS.length >= 20 && CARS.length === 15 && ['caravan', 'motorhome', 'boatOnTrailer', 'electricBicycle'].every((type) => CARS.includes(type) && rows[type].linking === 'device_tracker'), `${DOORS.length} ${CARS.length}`);
  for (const [type, id, attributes, answers, rest] of CASES) {
    for (const [state, v] of Object.entries(answers)) assert.deepEqual(itemState(type, e(id, state, attributes)), { known: true, v }, `${type} ${id} ${state}`);
    for (const nothing of [undefined, null, e(id, 'unknown', attributes), e(id, 'unavailable', attributes), e(id, '', attributes), {}]) assert.deepEqual(itemState(type, nothing), { known: false, v: rest }, `${type} ${id} ${nothing?.state}`);
  }
  assert.deepEqual(itemState('sofa', e('binary_sensor.x', 'on')), { known: false, v: 0 });
});
test('a sensor for something else never opens a door, puts out a parcel or charges a car', () => {
  assert.equal(itemState('washer', e('binary_sensor.x', 'on', { device_class: 'running' })).known, false); assert.equal(itemState('evCharger', e('binary_sensor.x', 'on', { device_class: 'plug' })).known, false);
  assert.equal(itemState('wardrobe', e('light.x', 'on')).known, false); assert.equal(itemState('parcel', e('sensor.x', '7', { device_class: 'temperature' })).known, false); assert.equal(itemState('parcel', e('sensor.x', 'delivered')).known, false);
  assert.equal(itemState('fridge', e('binary_sensor.x', 'garbled')).known, false); assert.equal(itemState('hotTub', e('lock.x', 'jammed')).known, false); assert.equal(itemState('awningOpen', e('cover.x', 'closing')).known, false);
  assert.equal(fits('fridge', 'binary_sensor.x'), true); assert.equal(fits('fridge', 'binary_sensor.x', { device_class: 'motion' }), false); assert.equal(fits('fridge', 'sensor.x'), false); assert.equal(fits('sofa', 'binary_sensor.x'), false);
});
test('the lid can be chosen by hand, and the choice stands when nothing answers', () => {
  assert.equal(itemState('hotTub', undefined, { open: false }).v, 1); assert.equal(itemState('hotTub', undefined, { open: true }).v, 0);
  assert.equal(itemState('hotTub', e('lock.x', 'unavailable'), { open: false }).v, 1); assert.equal(itemState('hotTub', e('lock.x', 'unlocked'), { open: false }).v, 0);
});
test('with both parcel models on one sensor, one of them is seen', () => {
  const seen = (n) => ['parcel', 'parcelPile'].map((type) => itemState(type, e('sensor.x', String(n)), { pair: true }).v);
  assert.deepEqual([0, 1, 2, 5].map(seen), [[0, 0], [1, 0], [0, 1], [0, 1]]); assert.deepEqual(['parcel', 'parcelPile'].map((type) => itemState(type, e('binary_sensor.x', 'on'), { pair: true }).v), [1, 0]);
});
test('an awning comes as far out as its position, and its case stays on the wall', () => {
  const at = (p) => itemState('awningOpen', e('cover.x', 'open', { current_position: p })).v; assert.deepEqual([0, 40, 100, 140, -5].map(at), [0, 0.4, 1, 1, 0]);
  /* The back edge and the top of the awning, in metres. */
  const wall = (f) => { const v = f.aimDir * Math.PI / 180, r = f.m[1] / 200; return [f.x - r * Math.sin(v), f.z - r * Math.cos(v), f.y + f.m[2] / 100]; };
  for (const aimDir of [0, 90, 215]) for (const type of ['awningOpen', 'awningClosed']) {
    const item = { type, x: 3, y: 1.8, z: -2, aimDir, m: rows[type].m.slice() }; let last = 0;
    for (const out of [0, 0.1, 0.5, 1]) { const f = awningAt(item, out); wall(item).forEach((v, k) => assert.ok(Math.abs(v - wall(f)[k]) < 1e-9, `${type} ${out}`)); assert.ok(f.m[1] > last); last = f.m[1]; assert.equal(f.m[0], item.m[0]); assert.equal(f.type, out ? 'awningOpen' : 'awningClosed'); }
    assert.equal(last, 300); assert.equal(awningAt(item, type === 'awningOpen' ? 1 : 0), item, 'at rest it is the thing itself');
  }
});
test('a blind is up as far as its position says, and down when nobody knows', () => {
  const at = (p, s = 'open') => itemState('externalBlind', e('cover.x', s, { current_position: p })).v; assert.deepEqual([0, 40, 100, 140, -5].map((p) => at(p)), [0, 0.4, 1, 1, 0]); assert.equal(at(0, 'closed'), 0); assert.equal(at(70, 'unavailable'), 0);
  assert.equal(fits('externalBlind', 'cover.x', { device_class: 'blind' }), true); assert.equal(fits('externalBlind', 'binary_sensor.x'), false);
});
/* What a machine is doing. type, entity, attributes, then state -> [sign, words]. */
const W = { device_class: 'power', unit_of_measurement: 'W' }, RUN = ['run', 'Running'], HEAT = ['heat', 'Heating'], REST = ['', 'Idle'], OFF = ['', 'Turned off'], ON = ['', 'On'], NOW = Date.parse('2026-12-23T18:00:00Z'), JUST = '2026-12-23T17:00:00Z';
const of = (kind) => Object.keys(rows).filter((type) => workOf(type) === kind), DONE = { washer: 'The washing is done', washerDryerStack: 'The washing is done', topLoadWasher: 'The washing is done', dryer: 'The drying is done', dryingCabinet: 'The drying is done', dishwasher: 'The dishes are done', kitchenRow: 'The dishes are done' };
const hvac = (type) => [[type, 'climate.x', { hvac_action: 'heating' }, { heat: HEAT, auto: HEAT, off: OFF }], [type, 'climate.x', { hvac_action: 'idle' }, { heat: REST, off: OFF }], [type, 'climate.x', { hvac_action: 'preheating' }, { heat: ['heat', 'Preheating'] }],
  [type, 'climate.x', { hvac_action: 'cooling' }, { cool: ['cool', 'Cooling'] }], [type, 'climate.x', {}, { heat: ON, cool: ON, off: OFF }]];
const PLAY = ['play', 'Playing'], PAUSED = ['', 'Paused'], PRINT = ['print', 'Printing'], WRONG = ['error', 'Needs attention'], MOIST = ['air', 'Humidifying'], PRINTED = ['done', 'The print is done'], ENUM = { device_class: 'enum' };
/* Every state of the entity that each integration has for this, as in the code of Home Assistant and of Bambu Lab. The links are in KONTO3-RAPPORT-DELAR.md. */
const PRINTERS = [
  ['IPP', 'sensor.x', { ...ENUM, options: ['idle', 'printing', 'stopped'], state_message: null, state_reason: null }, { idle: REST, printing: PRINT, stopped: WRONG }],
  ['IPP', 'sensor.x', { ...ENUM, state_reason: 'media-empty-error' }, { stopped: ['error', 'Out of paper'], printing: PRINT, idle: REST }],
  ['IPP', 'sensor.x', { ...ENUM, state_reason: ['marker-supply-low-warning', 'media-jam'] }, { stopped: ['error', 'Paper jam'] }], ['IPP', 'sensor.x', { ...ENUM, state_reason: 'media-empty-report,cover-open' }, { stopped: ['error', 'A cover is open'] }],
  ['IPP', 'sensor.x', { ...ENUM, state_reason: 'toner-empty' }, { stopped: ['error', 'Out of ink or toner'] }], ['IPP', 'sensor.x', { ...ENUM, state_reason: 'paused' }, { stopped: PAUSED }], ['IPP', 'sensor.x', { ...ENUM, state_reason: 'paused media-needed' }, { stopped: ['error', 'Out of paper'] }],
  ['Brother', 'sensor.x', { ...ENUM, options: ['idle', 'other', 'printing', 'warmup'] }, { idle: REST, printing: PRINT, warmup: ON }],
  ['Brother, device status', 'sensor.x', { ...ENUM, options: ['down', 'running', 'testing', 'warning'] }, { running: ON, testing: ON, warning: ['', 'Needs attention'], down: WRONG }],
  ['OctoPrint', 'sensor.x', ENUM, { open_serial: ON, detect_serial: ON, connecting: ON, operational: REST, starting_sd: PRINT, starting_streaming: ON, starting: PRINT, printing_sd: PRINT, printing_streaming: ON, printing: PRINT, cancelling: REST, pausing: PAUSED, paused: PAUSED, resuming: PRINT, finishing: PRINT, error: WRONG, offline_after_error: WRONG, transferring_file: ON }],
  ['OctoPrint, older', 'sensor.x', {}, { Printing: PRINT, Operational: REST, 'Offline after error': WRONG }],
  ['OctoPrint', 'binary_sensor.octoprint_printing', { friendly_name: 'OctoPrint Printing' }, { on: PRINT, off: REST }], ['OctoPrint', 'binary_sensor.octoprint_printing_error', { friendly_name: 'OctoPrint Printing Error' }, { on: WRONG, off: ['', 'No problems'] }],
  ['PrusaLink', 'sensor.x', ENUM, { idle: REST, busy: ON, printing: PRINT, paused: PAUSED, finished: PRINTED, stopped: REST, error: WRONG, attention: WRONG, ready: REST }],
  ['Bambu Lab', 'sensor.x', ENUM, { failed: ['error', 'The print did not finish'], finish: PRINTED, idle: REST, init: ON, pause: PAUSED, prepare: PRINT, running: PRINT, slicing: PRINT }],
  ['Bambu Lab', 'binary_sensor.x', { device_class: 'problem' }, { on: WRONG, off: ['', 'No problems'] }],
];
/* type, class, unit, then what the sensor says -> what the panel says. */
const GOOD = 'The air is good', WORSE = 'The air could be better', POOR = 'The air is poor';
const READINGS = [
  ['gasMeter', 'gas', 'm³', { 0: '0 m³', 1234.567: '1,234.57 m³' }], ['gasMeter', 'gas', 'ft³', { 12: '12 ft³' }],
  ['electricityMeterCabinet', 'energy', 'kWh', { 45210.4: '45,210.4 kWh' }], ['electricityMeterCabinet', 'power', 'W', { 830: '830 W', '-1200': '-1,200 W' }],
  ['solarInverter', 'power', 'kW', { 4.2: '4.2 kW', 0: '0 kW' }], ['solarInverter', 'energy', 'MWh', { 9.31: '9.31 MWh' }],
  ['wallThermometer', 'temperature', '°C', { 21.5: '21.5 °C', '-3': '-3 °C' }], ['wallThermometer', 'temperature', '°F', { 70: '70 °F' }],
  ['roundWallSensor', 'temperature', '°C', { 19: '19 °C' }], ['roundWallSensor', 'humidity', '%', { 44: '44 %' }],
  ...['roundWallSensor', 'airPurifier'].flatMap((type) => [
    [type, 'carbon_dioxide', 'ppm', { 640: `${GOOD} · 640 ppm`, 1000: `${GOOD} · 1,000 ppm`, 1001: `${WORSE} · 1,001 ppm`, 1400: `${WORSE} · 1,400 ppm`, 1401: `${POOR} · 1,401 ppm` }],
    ...['µg/m³', 'μg/m³'].map((unit) => [type, 'pm25', unit, { 0: `${GOOD} · 0 ${unit}`, 15: `${GOOD} · 15 ${unit}`, 15.1: `${WORSE} · 15.1 ${unit}`, 50: `${WORSE} · 50 ${unit}`, 51: `${POOR} · 51 ${unit}` }]),
    [type, 'pm10', 'µg/m³', { 45: `${GOOD} · 45 µg/m³`, 46: `${WORSE} · 46 µg/m³`, 121: `${POOR} · 121 µg/m³` }]]),
  ...['solarRoofPanels', 'solarGroundPanels'].flatMap((type) => [[type, 'power', 'kW', { 2.1: 'The sun gives 2.1 kW', 0: '0 kW' }], [type, 'power', 'W', { 830: 'The sun gives 830 W', '-3': '-3 W' }], [type, 'energy', 'kWh', { 12.4: '12.4 kWh' }]]),
  ['weatherStation', 'temperature', '°C', { '-7.5': '-7.5 °C' }], ['weatherStation', 'humidity', '%', { 88: '88 %' }], ['weatherStation', 'wind_speed', 'm/s', { 6.4: '6.4 m/s', 0: '0 m/s' }], ['weatherStation', 'wind_speed', 'km/h', { 23: '23 km/h' }],
  ['appliance', 'temperature', '°C', { 4: '4 °C', '-18': '-18 °C' }], ['aquarium', 'temperature', '°C', { 25.2: '25.2 °C' }], ...['saunaHeater', 'barrelSauna'].map((type) => [type, 'temperature', '°C', { 78: '78 °C' }]),
  ['breakerPanel', 'power', 'W', { 2300: '2,300 W' }], ['breakerPanel', 'energy', 'kWh', { 45210.4: '45,210.4 kWh' }], ['waterTank', 'volume_storage', 'L', { 640: '640 L', 0: '0 L' }], ['waterTank', 'volume_storage', 'gal', { 170: '170 gal' }], ['solarWaterHeater', 'temperature', '°C', { 61.5: '61.5 °C' }],
  ['sitStandDesk', 'distance', 'm', { 0.74: '0.74 m', 1.12: '1.12 m' }], ['sitStandDesk', 'distance', 'cm', { 112: '112 cm' }],
];
/* Every status code of a Litter-Robot, from components/litterrobot/sensor.py. offline is no answer, and has a test of its own. */
const LITTER_ROBOT = { br: WRONG, ccc: REST, ccp: ['run', 'Cleaning'], cd: ['', 'The cat is inside'], csf: WRONG, csi: PAUSED, cst: PAUSED, df1: ['', 'The drawer is almost full'], df2: ['', 'The drawer is almost full'], dfs: ['error', 'The drawer is full'], dhf: WRONG, dpf: WRONG, ec: ['run', 'Cleaning'], hpf: WRONG, off: OFF, otf: WRONG, p: PAUSED, pd: WRONG, pwrd: OFF, pwru: ON, rdy: REST, scf: WRONG, sdf: ['error', 'The drawer is full'], spf: WRONG };
const WORKING = [
  ...of('cycle').flatMap((type) => [
    [type, 'sensor.x', { device_class: 'enum' }, { running: RUN, Running: RUN, in_use: RUN, 'main wash': RUN, rinsing: RUN, spin: RUN, drying: RUN, running_maincycle: RUN, off: OFF, idle: REST, ready: REST, pause: ['', 'Paused'], finished: ['done', DONE[type]], program_ended: ['done', DONE[type]], Complete: ['done', DONE[type]], end: ['done', DONE[type]] }],
    [type, 'binary_sensor.x', { device_class: 'running' }, { on: RUN, off: REST }], [type, 'binary_sensor.x', { device_class: 'power' }, { on: RUN, off: REST }], [type, 'sensor.x', W, { 0: REST, 2.4: REST, 9.9: REST, 10: RUN, 2100: RUN }], [type, 'sensor.x', { ...W, unit_of_measurement: 'kW' }, { 0.004: REST, 1.9: RUN }]]),
  ...of('heat').flatMap((type) => [...hvac(type), [type, 'switch.x', {}, { on: HEAT, off: OFF }], [type, 'binary_sensor.x', {}, { on: HEAT, off: REST }], [type, 'sensor.x', W, { 3: REST, 750: HEAT }], [type, 'sensor.x', {}, { heating: HEAT, idle: REST, off: OFF }]]),
  ...of('thermo').flatMap((type) => [...hvac(type), [type, 'climate.x', { hvac_action: 'off' }, { heat: REST }], [type, 'climate.x', { hvac_action: 'preheating' }, { heat: ['heat', 'Preheating'] }]]),
  ...READINGS.map(([type, device_class, unit_of_measurement, answers]) => [type, 'sensor.x', { device_class, unit_of_measurement }, Object.fromEntries(Object.entries(answers).map(([state, text]) => [state, ['', text]]))]),
  ...of('tank').flatMap((type) => [...hvac(type), [type, 'water_heater.x', {}, { eco: ON, electric: ON, off: OFF }], [type, 'binary_sensor.x', { device_class: 'running' }, { on: HEAT, off: REST }], [type, 'sensor.x', W, { 5: REST, 3000: HEAT }]]),
  ...of('pump').flatMap((type) => [...hvac(type), [type, 'climate.x', { hvac_action: 'defrosting' }, { heat: ['run', 'Defrosting'] }], [type, 'climate.x', { hvac_action: 'fan' }, { fan_only: ['air', 'On'] }], [type, 'climate.x', { hvac_action: 'drying' }, { dry: ['dry', 'Drying'] }], [type, 'binary_sensor.x', { device_class: 'running' }, { on: RUN, off: REST }], [type, 'sensor.x', W, { 35: REST, 900: RUN }], [type, 'sensor.x', { device_class: 'enum' }, { cooling: ['cool', 'Cooling'], running: RUN, standby: REST }]]),
  ...of('air').flatMap((type) => [[type, 'fan.x', { percentage: 40 }, { on: ['air', 'On · 40 %'], off: OFF }], [type, 'fan.x', { percentage: null, preset_mode: 'auto' }, { on: ['air', 'On'], off: OFF }], [type, 'fan.x', { percentage: 0 }, { on: ['air', 'On'] }], [type, 'fan.x', { percentage: 33.4 }, { on: ['air', 'On · 33 %'] }], [type, 'switch.x', {}, { on: ['air', 'On'], off: OFF }], [type, 'sensor.x', W, { 0.6: REST, 6: ['air', 'On'] }]]),
  ...of('dry').flatMap((type) => [[type, 'humidifier.x', { device_class: 'dehumidifier' }, { on: ['dry', 'Drying'], off: OFF }], [type, 'humidifier.x', { action: 'idle' }, { on: REST, off: OFF }], [type, 'humidifier.x', { action: 'drying' }, { on: ['dry', 'Drying'] }], [type, 'switch.x', {}, { on: ['dry', 'Drying'], off: OFF }], [type, 'sensor.x', W, { 30: REST, 250: ['dry', 'Drying'] }]]),
  ...of('battery').map((type) => [type, 'sensor.x', { device_class: 'battery', unit_of_measurement: '%' }, { 0: ['level', '0 %'], 64: ['level', '64 %'], 99.6: ['level', '100 %'] }]),
  ...of('leak').flatMap((type) => [[type, 'binary_sensor.x', { device_class: 'moisture' }, { on: ['leak', 'Leak'], off: ['', 'Dry'] }], [type, 'binary_sensor.x', {}, { on: ['leak', 'Leak'], off: ['', 'Dry'] }]]),
  ...of('play').flatMap((type) => [{}, { device_class: 'speaker' }, { device_class: 'receiver' }].map((attributes) => [type, 'media_player.x', attributes, { playing: PLAY, buffering: PLAY, paused: PAUSED, idle: REST, on: ON, off: OFF, standby: OFF }])),
  ...of('moist').flatMap((type) => [[type, 'humidifier.x', { device_class: 'humidifier' }, { on: MOIST, off: OFF }], [type, 'humidifier.x', { action: 'idle' }, { on: REST, off: OFF }], [type, 'humidifier.x', { action: 'humidifying' }, { on: MOIST }], [type, 'switch.x', {}, { on: MOIST, off: OFF }], [type, 'sensor.x', W, { 0.8: REST, 24: MOIST }]]),
  ['coffeeMaker', 'switch.x', {}, { on: ON, off: OFF }], ['smartPlug', 'switch.x', {}, { on: ON, off: OFF }], ['coffeeMaker', 'binary_sensor.x', { device_class: 'running' }, { on: ON, off: OFF }],
  ['smartLock', 'lock.x', {}, { locked: ['', 'Locked'], unlocked: ['', 'Unlocked'], locking: ['', 'Unlocked'], open: ['', 'Open'], jammed: ['', 'Jammed'] }], ['smartLock', 'binary_sensor.x', { device_class: 'lock' }, { on: ['', 'Unlocked'], off: ['', 'Locked'] }],
  ['alarmPanel', 'alarm_control_panel.x', {}, { disarmed: ['', 'Disarmed'], arming: ['', 'Arming'], armed_away: ['', 'Armed'], armed_home: ['', 'Armed'], pending: ['', 'Armed'], triggered: ['', 'Alarm'] }],
  ...['projector'].flatMap((type) => [[type, 'media_player.x', {}, { on: ON, playing: ON, idle: ON, off: OFF, standby: OFF }], [type, 'binary_sensor.x', {}, { on: ON, off: OFF }]]),
  ...of('print').flatMap((type) => PRINTERS.map(([, ...x]) => [type, ...x])),
  /* Saunum says what it does, Huum is only on while it heats. */
  ...of('sauna').flatMap((type) => [
    [type, 'climate.x', { hvac_action: 'heating', current_temperature: 41, temperature: 80 }, { heat: ['warming', 'Heating · 41 → 80 °C'], off: ['', 'Turned off · 41 °C'] }], [type, 'climate.x', { current_temperature: 41, temperature: 80 }, { heat: ['warming', 'Heating · 41 → 80 °C'], off: ['', 'Turned off · 41 °C'] }],
    ...['heating', 'idle', undefined].map((hvac_action) => [type, 'climate.x', { hvac_action, current_temperature: 76, temperature: 80 }, { heat: ['degrees', 'The sauna is warm · 76 °C'], off: ['', 'Turned off · 76 °C'] }]),
    [type, 'climate.x', { hvac_action: 'idle', current_temperature: 41, temperature: 80 }, { heat: ['degrees', 'On · 41 °C'] }], [type, 'climate.x', { hvac_action: 'heating', current_temperature: null, temperature: 80 }, { heat: ['heat', 'Heating'], off: OFF }]]),
  ...of('fish').flatMap((type) => [[type, 'climate.x', { hvac_action: 'heating', current_temperature: 23.6, temperature: 26 }, { auto: ['warming', 'Heating · 24 → 26 °C'], off: ['', 'Turned off · 24 °C'] }], [type, 'climate.x', { hvac_action: 'idle', current_temperature: 26, temperature: 26 }, { auto: ['degrees', 'On · 26 °C'] }]]),
  ...of('post').flatMap((type) => { const [none, some] = type === 'parcelBox' ? ['No parcel', 'A parcel has arrived'] : ['No post', 'The post has arrived'], YES = ['done', some], NO = ['', none]; return [[type, 'binary_sensor.x', {}, { on: YES, off: NO }], [type, 'binary_sensor.x', { device_class: 'occupancy' }, { on: YES, off: NO }], [type, 'binary_sensor.x', { device_class: 'door' }, { on: ['', 'Open'], off: ['', 'Closed'] }], [type, 'binary_sensor.x', { device_class: 'opening' }, { on: ['', 'Open'] }], [type, 'sensor.x', {}, { 0: NO, 1: YES, 12: YES }], [type, 'sensor.x', { unit_of_measurement: 'piece(s)' }, { 0: NO, 3: YES }]]; }),
  ...of('sprinkle').flatMap((type) => { const WATER = ['run', 'Watering']; return [...[{}, { device_class: 'water' }].map((a) => [type, 'valve.x', a, { open: WATER, opening: WATER, closing: WATER, closed: REST }]), ...[{}, { device_class: 'running' }].map((a) => [type, 'binary_sensor.x', a, { on: WATER, off: REST }])]; }),
  ...of('litter').map((type) => [type, 'sensor.x', { device_class: 'enum', options: Object.keys(LITTER_ROBOT) }, LITTER_ROBOT]),
  ['catFlap', 'lock.x', {}, { locked: ['', 'Locked'], unlocked: ['', 'Unlocked'], jammed: ['', 'Jammed'] }], ...[{}, { device_class: 'occupancy' }].map((a) => ['bed', 'binary_sensor.x', a, { on: ['', 'Somebody is in the bed'], off: ['', 'Nobody is in the bed'] }]),
  ...[{}, { device_class: 'door' }].map((a) => ['appliance', 'binary_sensor.x', a, { on: ['', 'Open'], off: ['', 'Closed'] }]), ['sitStandDesk', 'cover.x', { current_position: 40 }, { open: ['', 'Raised · 40 %'], opening: ['', 'Raised · 40 %'] }], ['sitStandDesk', 'cover.x', { current_position: 0 }, { closed: ['', 'Lowered'] }], ['sitStandDesk', 'cover.x', {}, { open: ['', 'Raised'], closed: ['', 'Lowered'] }],
];
const at = (id, state, attributes) => ({ ...e(id, state, attributes), last_changed: JUST }), said = (type, x, now = NOW) => { const { known, sign } = workState(type, x, now); return { known, sign, text: workText(null, type, x, now) }; };
test('every machine says when it works, is done and rests, and no answer looks like today', () => {
  assert.deepEqual(Object.fromEntries(Object.keys(WORK_LINKS).map((kind) => [kind, of(kind).length])), { cycle: 7, heat: 3, tank: 11, pump: 6, air: 7, dry: 1, moist: 1, battery: 2, leak: 1, play: 8, print: 2, show: 10, thermo: 1, bath: 4, gauge: 13, sauna: 2, fish: 1, post: 3, sprinkle: 3, litter: 1, flow: 2, salt: 1, food: 1, fire: 6, clean: 1 });
  for (const [type, id, attributes, answers] of WORKING) {
    for (const [state, [sign, text]] of Object.entries(answers)) assert.deepEqual(said(type, at(id, state, attributes)), { known: true, sign, text }, `${type} ${id} ${JSON.stringify(attributes)} ${state}`);
    for (const [nothing, text] of [[undefined, 'Not responding'], [at(id, 'unavailable', attributes), 'Not responding'], [at(id, 'unknown', attributes), 'Unknown'], [at(id, '', attributes), 'Not responding']]) assert.deepEqual(said(type, nothing), { known: false, sign: '', text }, `${type} ${id} ${nothing?.state}`);
  }
  assert.equal(workState('homeBattery', at('sensor.x', '64', { unit_of_measurement: '%' })).level, 0.64);
});
test('the wrong kind of entity, and an answer nobody knows, shows nothing', () => {
  const none = (type, id, state, attributes) => assert.deepEqual([workState(type, at(id, state, attributes), NOW).known, workState(type, at(id, state, attributes), NOW).sign], [false, ''], `${type} ${id} ${state} ${JSON.stringify(attributes)}`);
  for (const type of Object.keys(rows).filter(workOf)) { none(type, 'light.x', 'on'); none(type, 'binary_sensor.x', 'on', { device_class: 'motion' }); if (!/^(wallThermometer|roundWallSensor|airQualityMonitor|weatherStation|saunaHeater|barrelSauna|aquarium|appliance|solarWaterHeater)$/.test(type) && workOf(type) !== 'fire') none(type, 'sensor.x', '21', { device_class: 'temperature', unit_of_measurement: '°C' }); none(type, 'sensor.x', 'garbled'); none(type, 'sensor.x', 'much', W); }
  for (const type of of('cycle')) { none(type, 'binary_sensor.x', 'on', { device_class: 'door' }); none(type, 'binary_sensor.x', 'on'); none(type, 'switch.x', 'on'); assert.equal(itemState(type, e('binary_sensor.x', 'on')).v, 1, 'a sensor without a class is still the door'); for (const x of [e('binary_sensor.x', 'on', { device_class: 'running' }), e('sensor.x', 'running'), e('sensor.x', '900', W)]) assert.deepEqual(itemState(type, x), { known: false, v: 0 }, 'the door stays shut'); }
  for (const type of [...of('tank'), ...of('pump')]) none(type, 'switch.x', 'on');
  none('homeBattery', 'sensor.x', '130', { unit_of_measurement: '%' }); none('homeBattery', 'sensor.x', '3', { device_class: 'energy', unit_of_measurement: 'kWh' }); none('homeBattery', 'sensor.x', '40', { device_class: 'humidity', unit_of_measurement: '%' }); none('dehumidifier', 'humidifier.x', 'on', { device_class: 'humidifier' }); none('waterLeakSensor', 'sensor.x', 'wet'); none('waterLeakSensor', 'binary_sensor.x', 'garbled'); none('sofa', 'binary_sensor.x', 'on');
  assert.equal(fitsWork('washer', 'sensor.x', W), true); assert.equal(fitsWork('washer', 'binary_sensor.x', { device_class: 'door' }), false); assert.equal(fitsWork('sofa', 'sensor.x', W), false);
});
test('what measures shows only its own class, in a unit of that class, and a number', () => {
  const rest = (type, state, attributes, text = 'Unknown') => { const x = at('sensor.x', state, attributes); assert.deepEqual(said(type, x), { known: false, sign: '', text }, `${type} ${state} ${JSON.stringify(attributes)}`); };
  for (const [type, device_class, unit_of_measurement] of READINGS) {
    assert.equal(fitsWork(type, 'sensor.x', { device_class, unit_of_measurement }), true);
    for (const unit of [undefined, '', 'lx', 'ppb', 'mg/m³', 'V']) { assert.equal(fitsWork(type, 'sensor.x', { device_class, unit_of_measurement: unit }), false, `${type} ${device_class} ${unit}`); rest(type, '12', { device_class, unit_of_measurement: unit }); }
    for (const state of ['garbled', 'NaN', 'Infinity', '12 kWh']) rest(type, state, { device_class, unit_of_measurement }); rest(type, 'unavailable', { device_class, unit_of_measurement }, 'Not responding'); rest(type, 'unknown', { device_class, unit_of_measurement });
  }
  const other = { gasMeter: ['energy', 'kWh'], electricityMeterCabinet: ['gas', 'm³'], solarInverter: ['temperature', '°C'], wallThermometer: ['humidity', '%'], roundWallSensor: ['power', 'W'], airPurifier: ['temperature', '°C'], solarRoofPanels: ['temperature', '°C'], solarGroundPanels: ['battery', '%'], weatherStation: ['power', 'W'] };
  for (const [type, [device_class, unit_of_measurement]] of Object.entries(other)) { assert.equal(fitsWork(type, 'sensor.x', { device_class, unit_of_measurement }), false, type); rest(type, '12', { device_class, unit_of_measurement }); }
  for (const type of of('gauge')) { for (const [id, a] of [['sensor.x', {}], ['sensor.x', { device_class: 'enum' }], ['switch.x', {}], ['climate.x', {}], ['binary_sensor.x', { device_class: 'running' }], ['number.x', {}]]) assert.equal(fitsWork(type, id, a), false, `${type} ${id}`); }
  for (const type of ['roundWallSensor', 'airPurifier']) { rest(type, '0', { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' }); rest(type, '-1', { device_class: 'pm25', unit_of_measurement: 'µg/m³' }); assert.equal(fitsWork(type, 'sensor.x', { device_class: 'carbon_monoxide', unit_of_measurement: 'ppm' }), false); }
  for (const type of ['fan', 'ceilingFan']) assert.equal(fitsWork(type, 'sensor.x', { device_class: 'pm25', unit_of_measurement: 'µg/m³' }), false, 'a fan does not say how the air is');
});
test('a value is written as Home Assistant writes it, and otherwise in the language of the person who looks', () => {
  const x = at('sensor.x', '1234.5', { device_class: 'energy', unit_of_measurement: 'kWh' }), type = 'electricityMeterCabinet';
  assert.equal(workText({ formatEntityState: (s) => `${s.state} as chosen` }, type, x), '1234.5 as chosen'); assert.match(workText({ language: 'sv' }, type, x), /^1\s234,5 kWh$/); assert.match(workText({ formatEntityState() { throw new Error('old'); }, locale: { language: 'sv' } }, type, x), /^1\s234,5 kWh$/);
});
test('the limits for carbon dioxide are those of the day view, and an air purifier on its fan says how the air is from the same device', async () => {
  const { LIMITS } = await import(new URL('system/day.js', base)); assert.deepEqual(AIR_LIMITS.carbon_dioxide, LIMITS.co2);
  const PM = { device_class: 'pm25', unit_of_measurement: 'µg/m³' }, CO2 = { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' }, fan = at('fan.p', 'on');
  const text = (states, x = fan, type = 'airPurifier') => workText({ language: 'en', entities: { 'fan.p': { entity_id: 'fan.p', device_id: 'p' }, 'sensor.pm': { entity_id: 'sensor.pm', device_id: 'p' }, 'sensor.co2': { entity_id: 'sensor.co2', device_id: 'p' }, 'sensor.other': { entity_id: 'sensor.other', device_id: 'q' }, 'sensor.none': { entity_id: 'sensor.none', device_id: null } }, states: Object.fromEntries(states.map((s) => [s.entity_id, s])) }, type, x);
  assert.equal(text([at('sensor.pm', '4', PM)]), 'On · The air is good'); assert.equal(text([at('sensor.pm', '4', PM), at('sensor.co2', '1200', CO2)]), 'On · The air could be better', 'the worst of them'); assert.equal(text([at('sensor.pm', '80', PM)], at('fan.p', 'off')), 'Turned off · The air is poor');
  for (const states of [[], [at('sensor.pm', 'unavailable', PM)], [at('sensor.pm', '4', { ...PM, unit_of_measurement: 'ppm' })], [at('sensor.other', '80', PM)], [at('sensor.none', '80', PM)]]) assert.equal(text(states), 'On');
  assert.equal(text([at('sensor.pm', '80', PM)], at('fan.p', 'unavailable')), 'Not responding'); assert.equal(text([at('sensor.pm', '80', PM)], fan, 'ceilingFan'), 'On');
  assert.equal(text([at('sensor.pm', '4', PM)], at('fan.p', 'on', { percentage: 60 })), 'On · 60 % · The air is good', 'the speed comes before the air'); assert.equal(text([at('sensor.pm', '4', PM)], at('fan.p', 'off', { percentage: 60 })), 'Turned off · The air is good');
});
test('a thermostat follows only what steers the heat, and a tap can never change it', () => {
  assert.deepEqual(WORK_LINKS.thermo, ['climate']); assert.deepEqual(WORK_LINKS.gauge, ['sensor']); for (const id of ['switch.x', 'input_boolean.x', 'fan.x', 'humidifier.x', 'light.x', 'water_heater.x', 'sensor.x', 'binary_sensor.x', 'number.x']) assert.equal(fits('dialThermostat', id) || fitsWork('dialThermostat', id), false, id);
  assert.deepEqual(said('dialThermostat', at('climate.x', 'heat', { hvac_action: 'heating' })), { known: true, sign: 'heat', text: 'Heating' }); assert.deepEqual(said('dialThermostat', at('climate.x', 'heat', { hvac_action: 'idle' })), { known: true, sign: '', text: 'Idle' });
});
test('a roller blind indoors comes down as far as its position, and looks as before without a connection', async () => {
  const pos = (p, s = 'open', more) => itemState('rolledBlind', e('cover.x', s, p === undefined ? {} : { current_position: p }), more).v; assert.deepEqual([0, 40, 100, 140, -5].map((p) => pos(p)), [0, 0.4, 1, 1, 0]); assert.equal(pos(undefined, 'closed'), 0);
  for (const s of ['unavailable', 'unknown', '']) { assert.equal(pos(30, s), 1, s); assert.equal(pos(30, s, { m: [138, 6, 6] }), 1); assert.equal(pos(30, s, { m: [138, 6, 150] }), 0, 'one that is drawn down stays down'); }
  assert.equal(itemState('rolledBlind').v, 1); for (const id of ['binary_sensor.x', 'switch.x', 'sensor.x']) assert.equal(fits('rolledBlind', id), false); assert.equal(rows.rolledBlind.linking, 'cover');
  const hash = createHash('sha256'); for (const s of [0.8, 1, 1.3]) { const all = drawn('rolledBlind', s); for (const { c, p, i } of all.filter((q) => !q.move)) hash.update(JSON.stringify([c, p.map((v) => Math.round(v * 1e5)), i])); assert.ok(all.filter((q) => q.move).every((q) => q.move === 'up' && q.c === 'q1'), 'the card draws q1 only when it is connected'); } assert.equal(hash.digest('hex').slice(0, 16), '9a16b8f2041eeb48');
  const y = (l) => { const v = l.flatMap((q) => q.p.filter((_, i) => i % 3 === 1)); return [Math.min(...v), Math.max(...v)].map((n) => Math.round(n * 1000) / 1000); }, cloth = (s) => drawings.rolledBlind(...s).filter((q) => q.move);
  assert.deepEqual(y(cloth([1.38, 0.06, 0.06])), [-1.1, 0.054]); { const [low, top] = y(drawings.rolledBlind(1.38, 0.06, 1.5)); assert.ok(low === 0 && top > 1.495 && top <= 1.5); } assert.ok(cloth([1.38, 0.06, 1.5]).every((q) => q.c === 'a'));
});
test('done comes only from a state that says so, and is news for as long as done.js says', () => {
  for (const type of of('cycle')) { for (const w of [0, 1, 9]) assert.notEqual(workState(type, at('sensor.x', String(w), W), NOW).sign, 'done'); assert.notEqual(workState(type, at('binary_sensor.x', 'off', { device_class: 'running' }), NOW).sign, 'done'); assert.deepEqual(said(type, at('sensor.x', 'finished'), NOW + 12 * 3600e3), { known: true, sign: '', text: 'Idle' }); }
  assert.equal(workState('washer', e('sensor.x', 'finished'), NOW).sign, '', 'without a time nobody knows how old it is'); assert.equal(workState('radiator', at('sensor.x', 'finished'), NOW).known, false);
  assert.equal(workText(null, 'washerDryerStack', at('sensor.tumble_dryer', 'finished'), NOW), 'The drying is done'); assert.equal(workText(null, 'dryer', { ...at('sensor.x', 'finished'), attributes: { friendly_name: 'Dishes' } }, NOW), 'The drying is done');
});
test('a gate follows a sensor that says open or shut, never a lock or a motor, and only one leaf of a double gate opens', () => {
  for (const type of ['gardenGate', 'doubleGate']) {
    assert.equal(rows[type].linking, 'binary_sensor'); for (const id of ['lock.x', 'switch.x', 'cover.x']) assert.ok(!fits(type, id, {}), id);
    for (const s of [0.8, 1, 1.3]) { const own = drawn(type, s).filter((p) => p.move), u = own.flatMap((p) => p.p.filter((_, i) => i % 3 === 0)), width = Math.max(...u) - Math.min(...u), whole = rows[type].m[0] * s / 100; assert.ok(type === 'gardenGate' ? width > whole * 0.75 : width < whole / 2, `${type} ${s}: ${width}`); }
  }
});
test('what the catalogue lets people connect is something the thing can show', () => {
  for (const [type, row] of Object.entries(rows)) if ((kindOf(type) || workOf(type)) && row.linking) for (const d of [].concat(row.linking)) assert.ok(LINKS[kindOf(type)]?.includes(d) || WORK_LINKS[workOf(type)]?.includes(d) || (type === 'wardrobe' && d === 'light'), `${type} ${d}`);
});
test('a printer never speaks of washing, is done and failed for as long as it is news, and an answer that says nothing shows nothing', () => {
  for (const type of of('print')) {
    for (const [name, id, attributes, answers] of PRINTERS) for (const state of Object.keys(answers)) assert.doesNotMatch(said(type, { ...at(id, state, attributes), attributes: { ...attributes, friendly_name: 'Washing machine' } }).text, /wash|dry|dish/i, `${name} ${state}`);
    for (const state of ['finish', 'finished', 'failed']) { assert.notEqual(said(type, at('sensor.x', state, ENUM), NOW + 10 * 3600e3).sign, ''); assert.deepEqual(said(type, at('sensor.x', state, ENUM), NOW + 12 * 3600e3), { known: true, sign: '', text: 'Idle' }); assert.equal(workState(type, e('sensor.x', state, ENUM), NOW).sign, ''); }
    assert.deepEqual(said(type, at('sensor.x', 'offline', ENUM)), { known: false, sign: '', text: 'Not responding' }, 'OctoPrint and Bambu Lab: the printer is switched off'); assert.deepEqual(said(type, at('sensor.x', 'other', ENUM)), { known: false, sign: '', text: 'Unknown' }, 'Brother');
    assert.equal(fitsWork(type, 'binary_sensor.x', { device_class: 'running' }), false, 'Bambu Lab: the printer is online'); assert.equal(fitsWork(type, 'binary_sensor.x', { device_class: 'connectivity' }), false); assert.equal(fitsWork(type, 'sensor.x', W), false); assert.equal(fitsWork(type, 'sensor.x', { unit_of_measurement: '%' }), false); assert.equal(fitsWork(type, 'switch.x'), false, 'one tap would cut the power');
  }
});
test('a speaker follows a speaker and a projector a projector: a television is neither, and nothing here is turned off by a tap', () => {
  for (const type of of('play')) { assert.equal(fitsWork(type, 'media_player.x', { device_class: 'tv' }), false); assert.equal(fitsWork(type, 'media_player.x', { device_class: 'projector' }), false); assert.equal(fitsWork(type, 'switch.x'), false); assert.equal(workState(type, at('media_player.x', 'playing', { device_class: 'tv' })).known, false); }
  assert.equal(fits('projector', 'media_player.x', { device_class: 'tv' }), true, 'a projector with Android TV says that it is one'); for (const device_class of ['speaker', 'receiver']) assert.equal(fits('projector', 'media_player.x', { device_class }), false); assert.equal(fits('projector', 'switch.x'), false); assert.equal(fits('projector', 'binary_sensor.x', { device_class: 'door' }), false);
  assert.equal(workOf('tv') + workOf('tvWall') + kindOf('tv') + kindOf('tvWall'), '', 'a television is as before');
});
test('no tap can change a lock, an alarm or what heats: they never follow a switch, and nothing else than what they are for', () => {
  const heats = [...of('tank'), 'patioHeater', 'infraredHeater', 'portableAirConditioner'];
  for (const type of [...heats, 'smartLock', 'alarmPanel', 'smokeAlarm', 'videoDoorbell', 'wifiRouter', 'meshNode', 'networkCabinet', 'nasBox']) for (const id of ['switch.x', 'light.x', 'input_boolean.x', 'fan.x', 'humidifier.x', 'button.x']) {
    assert.equal(fits(type, id) || fitsWork(type, id), false, `${type} ${id}`); assert.equal(itemState(type, e(id, 'on')).known, false); for (const list of [LINKS[kindOf(type)], [].concat(rows[type].linking || [])]) assert.ok(!list?.includes(id.split('.')[0]), `${type} ${id}`);
  }
  for (const [type, id, device_class] of [['smokeAlarm', 'binary_sensor.x', 'battery'], ['smokeAlarm', 'binary_sensor.x', 'tamper'], ['videoDoorbell', 'binary_sensor.x', 'connectivity'], ['wifiRouter', 'binary_sensor.x', 'update'], ['smartLock', 'binary_sensor.x', 'door'], ['coffeeMaker', 'binary_sensor.x', 'connectivity'], ['humidifier', 'humidifier.x', 'dehumidifier'], ['dehumidifier', 'humidifier.x', 'humidifier']]) assert.equal(fits(type, id, { device_class }) || fitsWork(type, id, { device_class }), false, `${type} ${device_class}`);
  assert.equal(fits('projector', 'switch.x') || fitsWork('projector', 'switch.x') || fitsWork('projector', 'lock.x') || fitsWork('alarmPanel', 'lock.x') || fitsWork('smartLock', 'alarm_control_panel.x'), false);
});
test('a thing with a small lamp has one, in a colour of its own', () => {
  for (const type of Object.keys(rows).filter((type) => ['smoke', 'ring', 'online', 'power', 'latch', 'alarm', 'siren', 'contact', 'motion'].includes(kindOf(type)))) {
    const all = drawn(type), own = all.filter((p) => p.move); assert.deepEqual([...new Set(own.map((p) => p.move))], ['led'], type); assert.deepEqual([...new Set(own.map((p) => p.c))], ['led'], type); assert.ok(!all.some((p) => !p.move && p.c === 'led'), type); assert.match(rows[type].pal.led, /^#/);
  }
});
/* A Brother printer (KAT-BROTHER): what it prints and how it is are two sensors of one device. */
test('a Brother printer shows both that it prints and that something is wrong, whichever of its sensors is connected', () => {
  const JOB = 'sensor.skrivare_status', FIT = 'sensor.skrivare_halsa', MESSAGE = 'sensor.skrivare_meddelande', E = (options) => ({ device_class: 'enum', options }), other = 'sensor.annan_halsa';
  const hem = (job, fit) => ({ language: 'en', entities: { [JOB]: { device_id: 'a', platform: 'brother', translation_key: 'printer_status' }, [FIT]: { device_id: 'a', platform: 'brother', translation_key: 'device_status' }, [MESSAGE]: { device_id: 'a', platform: 'brother', translation_key: 'status' }, [other]: { device_id: 'b', platform: 'brother', translation_key: 'device_status' } },
    states: { [JOB]: e(JOB, job, E(['idle', 'other', 'printing', 'warmup'])), [FIT]: e(FIT, fit, E(['down', 'running', 'testing', 'warning'])), [MESSAGE]: e(MESSAGE, 'Sleep mode'), [other]: e(other, 'down', E(['down', 'running', 'testing', 'warning'])) } });
  for (const type of of('print')) for (const id of [JOB, FIT, MESSAGE]) for (const [job, fit, sign, text] of [
    ['printing', 'running', 'print', 'Printing'], ['printing', 'warning', 'print', 'Printing · Needs attention'], ['printing', 'down', 'error', 'Printing · Needs attention'], ['idle', 'down', 'error', 'Needs attention'], ['idle', 'warning', '', 'Needs attention'], ['idle', 'running', '', 'Idle'], ['idle', 'testing', '', 'Idle'],
    ['warmup', 'down', 'error', 'Needs attention'], ['other', 'running', '', 'On'], ['printing', 'unknown', 'print', 'Printing'], ['unknown', 'down', 'error', 'Needs attention'], ['unavailable', 'unavailable', '', id === MESSAGE ? 'Unknown' : 'Not responding']]) {
    const h = hem(job, fit), what = `${type} ${id} ${job} ${fit}`; assert.equal(workState(type, h.states[id], undefined, h).sign, sign, what); assert.equal(workText(h, type, h.states[id]), text, what);
  }
  const h = hem('printing', 'down'), reads = []; const g = { ...h, entities: new Proxy(h.entities, { ownKeys: (o) => { reads.push(1); return Reflect.ownKeys(o); } }) }; for (let i = 0; i < 20; i++) workState('allInOnePrinter', h.states[JOB], undefined, g); assert.equal(reads.length, 1, 'the home is gone through once');
  assert.equal(workState('allInOnePrinter', h.states[JOB]).sign, 'print', 'without the home as before'); const alone = { ...h, entities: { [JOB]: h.entities[JOB] } }; assert.equal(workText(alone, 'allInOnePrinter', h.states[JOB]), 'Printing');
  const ipp = { ...h, entities: { ...h.entities, [JOB]: { ...h.entities[JOB], platform: 'ipp' } } }; assert.equal(workText(ipp, 'allInOnePrinter', h.states[JOB]), 'Printing', 'only Brother');
});

/* What is wrong with a Brother printer in words (KAT-BROTHER-TONER): the keys of its fault sensors in Home Assistant 2026.12, and the texts of its display. */
const FIT = (state) => e('sensor.fit', state, { device_class: 'enum', options: ['down', 'running', 'testing', 'warning'] }), JOB = (state) => e('sensor.job', state, { device_class: 'enum', options: ['idle', 'other', 'printing', 'warmup'] }), KEYS = { 'sensor.job': 'printer_status', 'sensor.fit': 'device_status', 'sensor.message': 'status' };
/* faults: key -> state. message: the text on the display, or nothing when that sensor is turned off, as it is from the start. */
const office = (job, fit, faults = {}, message, language = 'en', lang = null) => {
  const states = { 'sensor.job': JOB(job), 'sensor.fit': FIT(fit), ...(message === undefined ? {} : { 'sensor.message': e('sensor.message', message) }), ...Object.fromEntries(Object.entries(faults).map(([key, state]) => [`binary_sensor.${key}`, e(`binary_sensor.${key}`, state, { device_class: 'problem' })])) };
  return { language, ...(lang ? { lang } : {}), states, entities: Object.fromEntries(Object.keys(states).map((id) => [id, { device_id: 'a', platform: 'brother', translation_key: KEYS[id] || id.slice(14) }])) };
};
const tells = (h, id = 'sensor.job') => [workState('allInOnePrinter', h.states[id], undefined, h).sign, workText(h, 'allInOnePrinter', h.states[id])];
const WHY = { jammed: 'Paper jam', door_open: 'A cover is open', no_paper: 'Out of paper', input_tray_empty: 'Out of paper', no_toner: 'Replace the toner', no_ink: 'Replace the ink', input_tray_missing: 'A paper tray is missing', output_tray_missing: 'The output tray is missing', output_full: 'The output tray is full', service_requested: 'Needs service' };
const SOON = { low_toner: 'The toner is running low', low_ink: 'The ink is running low', low_paper: 'The paper is running low', output_near_full: 'The output tray is almost full', overdue_prevent_maint: 'Maintenance is overdue' };
test('a Brother printer says what is wrong instead of Needs attention, from every one of its fault sensors', () => {
  for (const [key, text] of Object.entries({ ...WHY, ...SOON })) {
    const stops = key in WHY, h = office('idle', stops ? 'down' : 'warning', { [key]: 'on' }); for (const id of Object.keys(h.states)) assert.deepEqual(tells(h, id), [stops ? 'error' : '', text], `${key} from ${id}`);
    assert.deepEqual(tells(office('printing', stops ? 'down' : 'warning', { [key]: 'on' })), [stops ? 'error' : 'print', `Printing · ${text}`], key);
    for (const fit of ['running', 'unknown']) assert.deepEqual(tells(office('idle', fit, { [key]: 'on' })), [stops ? 'error' : '', text], `${key}: also when the health is ${fit}`);
    for (const state of ['off', 'unavailable', 'unknown']) { assert.deepEqual(tells(office('idle', 'running', { [key]: state })), ['', 'Idle'], `${key} ${state}`); assert.deepEqual(tells(office('idle', 'down', { [key]: state })), ['error', 'Needs attention'], `${key} ${state}`); }
  }
  assert.deepEqual(tells(office('idle', 'down', { low_toner: 'on', no_toner: 'on', jammed: 'on' })), ['error', 'Paper jam'], 'the worst first'); assert.deepEqual(tells(office('idle', 'down', { no_toner: 'on' }, 'No Paper')), ['error', 'Replace the toner'], 'a sensor before the text');
});
test('the message on the display is read when no fault sensor tells, and one that nobody knows is Needs attention as before', () => {
  for (const [message, text] of [['replace toner', 'Replace the toner'], ['Toner Ended', 'Replace the toner'], ['byt toner', 'Replace the toner'], ['toner low', 'The toner is running low'], ['toner låg', 'The toner is running low'], ['toner snart slut: bk', 'The toner is running low'], ['mało toneru (y)', 'The toner is running low'], ['replace ink', 'Replace the ink'], ['ink low', 'The ink is running low'],
    ['no paper', 'Out of paper'], ['no paper fed', 'Out of paper'], ['cover is open', 'A cover is open'], ['jam inside', 'Paper jam'], ['jam 2-sided', 'Paper jam'], ['replace drum', 'Replace the drum'], ['byt ut trumma', 'Replace the drum'], ['energiesparen trommel ersetz.', 'Replace the drum'], ['drum end soon', 'The drum soon needs to be replaced']]) {
    assert.deepEqual(tells(office('idle', 'warning', {}, message)), ['', text], message); assert.deepEqual(tells(office('idle', 'down', { no_paper: 'off' }, message)), ['error', text], message); assert.deepEqual(tells(office('idle', 'running', {}, message)), ['', 'Idle'], `${message}: the printer says that it is fine`);
  }
  for (const message of ['sleep mode', 'ready', 'sleep', 'oczekiwanie', 'tryb uśpienia', 'спящий режим', '请等待', 'uyku', 'stap. kopieën:01', 'jamaica', 'no paperwork', 'print unable 5c', 'unknown', 'unavailable', '', undefined]) assert.deepEqual(tells(office('idle', 'warning', {}, message)), ['', 'Needs attention'], String(message));
});
test('a ventilation unit, a bathroom fan and both cooker hoods follow a fan: off, on and how fast', () => {
  for (const type of ['ventilationUnit', 'bathroomFan', 'cookerHood', 'chimneyHood']) {
    assert.equal(workOf(type), 'air', type); assert.deepEqual(rows[type].linking, ['fan', 'switch', 'binary_sensor', 'sensor'], type); assert.equal(fitsWork(type, 'fan.x'), true); assert.equal(fitsWork(type, 'light.x'), false);
    assert.deepEqual(said(type, at('fan.x', 'off', { percentage: 0 })), { known: true, sign: '', text: 'Turned off' }); assert.deepEqual(said(type, at('fan.x', 'on', { percentage: 100 })), { known: true, sign: 'air', text: 'On · 100 %' }); assert.deepEqual(said(type, at('fan.x', 'unavailable', { percentage: 50 })), { known: false, sign: '', text: 'Not responding' });
  }
});
test('a siren shines when it sounds and a door sensor when the door is open, and neither can be switched by a tap', () => {
  for (const [type, yes, no] of [['siren', 'sound', 'door'], ['doorSensor', 'door', 'motion']]) {
    assert.deepEqual([].concat(rows[type].linking), ['binary_sensor'], type); assert.equal(fits(type, 'binary_sensor.x', { device_class: yes }), true); assert.equal(fits(type, 'binary_sensor.x', { device_class: no }), false); for (const id of ['switch.x', 'siren.x', 'lock.x', 'light.x']) assert.equal(fits(type, id), false, `${type} ${id}`);
    assert.deepEqual([itemState(type, e('binary_sensor.x', 'on', { device_class: yes })), itemState(type, e('binary_sensor.x', 'off', { device_class: yes })), itemState(type, e('binary_sensor.x', 'unavailable'))], [{ known: true, v: 1 }, { known: true, v: 0 }, { known: false, v: 0 }], type);
  }
});
test('a motion sensor shines when something moves or somebody is there, says nothing when nobody knows, and takes no other sensor', () => {
  for (const type of ['motionSensor', 'cornerMotionSensor', 'ceilingMotionSensor']) {
    assert.deepEqual([].concat(rows[type].linking), ['binary_sensor'], type); assert.ok(fits(type, 'binary_sensor.x'), 'without a class it is what the person says');
    for (const device_class of ['motion', 'occupancy', 'presence', 'moving']) { assert.ok(fits(type, 'binary_sensor.x', { device_class }), device_class); for (const [state, want] of [['on', { known: true, v: 1 }], ['off', { known: true, v: 0 }], ['unknown', { known: false, v: 0 }], ['unavailable', { known: false, v: 0 }], ['', { known: false, v: 0 }]]) assert.deepEqual(itemState(type, e('binary_sensor.x', state, { device_class })), want, `${type} ${device_class} ${state}`); }
    for (const device_class of ['door', 'window', 'smoke', 'vibration', 'sound', 'battery', 'tamper', 'moisture', 'light']) { assert.equal(fits(type, 'binary_sensor.x', { device_class }), false, device_class); assert.equal(itemState(type, e('binary_sensor.x', 'on', { device_class })).known, false, device_class); }
    for (const id of ['sensor.x', 'switch.x', 'light.x', 'camera.x', 'device_tracker.x', 'person.x']) assert.equal(fits(type, id), false, id); assert.deepEqual(itemState(type), { known: false, v: 0 });
  }
  assert.equal(fits('roundWallSensor', 'binary_sensor.x', { device_class: 'motion' }), false, 'the round sensor measures, as before');
});
/* Twenty more things that can be connected (assignment 106). */
const NEW = { saunaHeater: 'climate sensor', barrelSauna: 'climate sensor', solarRoofPanels: 'sensor', solarGroundPanels: 'sensor', yardMailbox: 'binary_sensor sensor', mailboxBank: 'binary_sensor sensor', parcelBox: 'binary_sensor sensor', appliance: 'sensor binary_sensor', sitStandDesk: 'cover sensor', lawnSprinkler: 'valve binary_sensor',
  aquarium: 'sensor climate', litterBox: 'sensor', backupPower: 'sensor', gameConsole: 'media_player', streamingBox: 'media_player', boatOnTrailer: 'device_tracker', electricBicycle: 'device_tracker', bed: 'binary_sensor', catFlap: 'lock', weatherStation: 'sensor' };
test('each of the twenty newer types has a case for what it shows, follows nothing that a tap can turn on, and says nothing for another kind of entity', () => {
  assert.equal(Object.keys(NEW).length, 20);
  for (const [type, kinds] of Object.entries(NEW)) {
    const own = kinds.split(' '), can = (id, a) => fits(type, id, a) || fitsWork(type, id, a); assert.ok(kindOf(type) === 'car' ? CASES.some(([t]) => t === type) : own.every((d) => WORKING.some(([t, id]) => t === type && id.startsWith(d + '.'))), type);
    for (const id of ['switch.x', 'light.x', 'input_boolean.x', 'fan.x', 'humidifier.x', 'button.x', 'vacuum.x', 'lawn_mower.x', 'siren.x', 'water_heater.x', 'camera.x']) { assert.equal(can(id), false, `${type} ${id}`); assert.equal(itemState(type, e(id, 'on')).known || workState(type, at(id, 'on')).known, false, `${type} ${id}`); }
    for (const d of Object.keys(LINKS).flatMap((kind) => LINKS[kind])) if (!own.includes(d)) assert.equal(can(d + '.x'), false, `${type} ${d}`);
    for (const x of [undefined, ...own.flatMap((d) => ['unknown', 'unavailable', '', 'garbled'].map((state) => at(d + '.x', state)))]) if (kindOf(type) !== 'car' || x?.state !== 'garbled') { const q = workState(type, x); assert.equal(itemState(type, x).known || q.known, false, `${type} ${x?.entity_id} ${x?.state}`); assert.equal(q.sign, ''); if (workOf(type)) assert.match(workText(null, type, x), /^(Unknown|Not responding)$/); }
  }
});
test('a sensor for something else is not offered to the newer types', () => {
  const no = (type, id, a) => { assert.equal(fits(type, id, a) || fitsWork(type, id, a), false, `${type} ${id} ${JSON.stringify(a)}`); assert.equal(workState(type, at(id, id[0] === 's' ? '1' : 'on', a)).known, false); };
  for (const type of of('post')) { no(type, 'binary_sensor.x', { device_class: 'motion' }); no(type, 'binary_sensor.x', { device_class: 'battery' }); no(type, 'sensor.x', { device_class: 'battery', unit_of_measurement: '%' }); no(type, 'sensor.x', { unit_of_measurement: '%' }); no(type, 'sensor.x', { unit_of_measurement: 'W' }); for (const s of ['-1', '1.5', 'delivered']) assert.equal(workState(type, at('sensor.x', s, {})).known, false, s); }
  for (const type of of('sauna')) { no(type, 'sensor.x', { device_class: 'humidity', unit_of_measurement: '%' }); no(type, 'sensor.x', {}); no(type, 'sensor.x', W); no(type, 'binary_sensor.x', { device_class: 'door' }); }
  no('aquarium', 'sensor.x', { device_class: 'ph' }); no('lawnSprinkler', 'valve.x', { device_class: 'gas' }); no('lawnSprinkler', 'binary_sensor.x', { device_class: 'moisture' }); no('bed', 'binary_sensor.x', { device_class: 'motion' }); no('appliance', 'binary_sensor.x', { device_class: 'problem' }); no('appliance', 'sensor.x', W); no('sitStandDesk', 'cover.x', { device_class: 'blind' }); no('sitStandDesk', 'cover.x', { device_class: 'garage' });
  no('litterBox', 'sensor.x', { device_class: 'enum', options: ['enabled', 'disabled', 'empty'] }); no('litterBox', 'sensor.x', { unit_of_measurement: '%' }); no('backupPower', 'sensor.x', { device_class: 'duration', unit_of_measurement: 'min' }); for (const type of ['gameConsole', 'streamingBox']) no(type, 'media_player.x', { device_class: 'tv' });
  assert.deepEqual(said('litterBox', at('sensor.x', 'offline', { device_class: 'enum', options: ['ccp', 'offline'] })), { known: false, sign: '', text: 'Not responding' });
});
/* Ten everyday things that were missing (assignment 121). None of them can be turned on, opened or filled with water by a tap: no switch, light or fan is offered. */
const EVERYDAY = { garageDoorOpener: 'cover binary_sensor', irrigationController: 'valve binary_sensor', irrigationValve: 'valve binary_sensor', submersiblePump: 'sensor binary_sensor', poolHeater: 'climate water_heater binary_sensor sensor', powerStrip: 'sensor', baseboardHeater: 'climate binary_sensor sensor', airQualityMonitor: 'sensor', smartDisplay: 'media_player', petFeeder: 'sensor', wallFireplace: 'climate binary_sensor sensor', spaceHeater: 'climate binary_sensor sensor' };
test('a garage door opener, a power strip and the other everyday things say how they are, and nothing that a tap can turn on is offered', () => {
  for (const [type, kinds] of Object.entries(EVERYDAY)) {
    const own = kinds.split(' '); assert.deepEqual([].concat(rows[type].linking), own, type);
    for (const id of ['switch.x', 'light.x', 'input_boolean.x', 'fan.x', 'humidifier.x', 'button.x', 'siren.x', 'lock.x', 'number.x']) { assert.equal(fits(type, id) || fitsWork(type, id), false, `${type} ${id}`); assert.equal(itemState(type, e(id, 'on')).known || workState(type, at(id, 'on')).known, false, `${type} ${id}`); }
    for (const x of [undefined, ...own.flatMap((d) => ['unknown', 'unavailable', ''].map((state) => at(d + '.x', state)))]) { const q = workState(type, x); assert.equal(itemState(type, x).known || q.known, false, `${type} ${x?.entity_id} ${x?.state}`); assert.equal(q.sign, ''); assert.match(workText(null, type, x), /^(Unknown|Not responding)$/); }
  }
  for (const type of ['dogCrate', 'homeElevator']) assert.equal(rows[type].linking, undefined, type); assert.equal(rows.carMinivan.linking, 'device_tracker');
  const says = (type, id, state, a, sign, text) => assert.deepEqual(said(type, at(id, state, a)), { known: true, sign, text }, `${type} ${id} ${state}`), RUNS = { device_class: 'running' }, unit = (device_class, unit_of_measurement) => ({ device_class, unit_of_measurement });
  for (const [state, text] of [['open', 'Open'], ['opening', 'Open'], ['closing', 'Open'], ['closed', 'Closed']]) says('garageDoorOpener', 'cover.x', state, { device_class: 'garage' }, '', text); says('garageDoorOpener', 'binary_sensor.x', 'on', { device_class: 'garage_door' }, '', 'Open'); says('garageDoorOpener', 'binary_sensor.x', 'off', { device_class: 'opening' }, '', 'Closed');
  says('irrigationValve', 'valve.x', 'open', { device_class: 'water' }, 'run', 'Watering'); says('irrigationValve', 'valve.x', 'closed', {}, '', 'Idle'); says('submersiblePump', 'sensor.x', '300', W, 'run', 'Running'); says('submersiblePump', 'sensor.x', '0', W, '', 'Idle'); says('submersiblePump', 'binary_sensor.x', 'on', RUNS, 'run', 'Running');
  says('poolHeater', 'climate.x', 'heat', { hvac_action: 'heating' }, 'heat', 'Heating'); says('poolHeater', 'climate.x', 'heat', { hvac_action: 'idle' }, '', 'Idle'); says('poolHeater', 'climate.x', 'off', {}, '', 'Turned off'); says('poolHeater', 'sensor.x', '1500', W, 'run', 'Running');
  says('irrigationController', 'valve.x', 'open', { device_class: 'water' }, 'run', 'Watering'); says('irrigationController', 'valve.x', 'closed', {}, '', 'Idle'); says('irrigationController', 'binary_sensor.x', 'on', RUNS, 'run', 'Watering'); says('irrigationController', 'binary_sensor.x', 'off', RUNS, '', 'Idle');
  for (const type of ['baseboardHeater', 'spaceHeater', 'wallFireplace']) { says(type, 'climate.x', 'heat', { hvac_action: 'heating' }, 'heat', 'Heating'); says(type, 'climate.x', 'heat', { hvac_action: 'idle' }, '', 'Idle'); says(type, 'climate.x', 'off', {}, '', 'Turned off'); says(type, 'binary_sensor.x', 'on', {}, 'heat', 'Heating'); says(type, 'sensor.x', '1200', W, 'heat', 'Heating'); says(type, 'sensor.x', '4', W, '', 'Idle'); }
  says('powerStrip', 'sensor.x', '86', W, '', '86 W'); says('powerStrip', 'sensor.x', '12.5', unit('energy', 'kWh'), '', '12.5 kWh'); says('petFeeder', 'sensor.x', '64', { unit_of_measurement: '%' }, '', '64 %'); assert.equal(workState('petFeeder', at('sensor.x', '140', { unit_of_measurement: '%' })).known, false);
  says('airQualityMonitor', 'sensor.x', '640', unit('carbon_dioxide', 'ppm'), '', 'The air is good · 640 ppm'); says('airQualityMonitor', 'sensor.x', '21.5', unit('temperature', '°C'), '', '21.5 °C'); says('airQualityMonitor', 'sensor.x', '84', unit('radon', 'Bq/m³'), '', '84 Bq/m³'); says('airQualityMonitor', 'sensor.x', '120', unit('volatile_organic_compounds_parts', 'ppb'), '', '120 ppb');
  says('smartDisplay', 'media_player.x', 'playing', { device_class: 'speaker' }, 'play', 'Playing'); says('smartDisplay', 'media_player.x', 'off', {}, '', 'Turned off');
  for (const [type, id, a] of [['garageDoorOpener', 'cover.x', { device_class: 'blind' }], ['garageDoorOpener', 'cover.x', { device_class: 'window' }], ['garageDoorOpener', 'binary_sensor.x', { device_class: 'motion' }], ['irrigationController', 'valve.x', { device_class: 'gas' }], ['powerStrip', 'sensor.x', unit('temperature', '°C')], ['petFeeder', 'sensor.x', unit('battery', '%')], ['petFeeder', 'sensor.x', {}], ['airQualityMonitor', 'sensor.x', unit('battery', '%')], ['airQualityMonitor', 'sensor.x', unit('radon', 'ppm')], ['smartDisplay', 'media_player.x', { device_class: 'tv' }]]) assert.equal(fits(type, id, a) || fitsWork(type, id, a), false, `${type} ${id} ${JSON.stringify(a)}`);
});
/* A fire, a wind turbine and the robot of a pool (ENHET-KOPPLA). Nothing that a tap could light or start is offered, but the robot itself. */
const HEARTHS = ['fireplace', 'hoodedFireplace', 'cornerBrickFireplace', 'roundTiledStove', 'cornerTiledStove', 'woodCooker'];
test('a stove, a wind turbine and a pool robot say how they are', () => {
  const says = (type, id, state, a, sign, text) => assert.deepEqual(said(type, at(id, state, a)), { known: true, sign, text }, `${type} ${id} ${state} ${JSON.stringify(a)}`), none = (type, id, state, a, text = 'Unknown') => assert.deepEqual(said(type, at(id, state, a)), { known: false, sign: '', text }, `${type} ${id} ${state}`);
  const T = (unit_of_measurement) => ({ device_class: 'temperature', unit_of_measurement });
  for (const type of HEARTHS) {
    assert.deepEqual(rows[type].linking, ['sensor', 'binary_sensor', 'climate'], type);
    for (const id of ['switch.x', 'light.x', 'input_boolean.x', 'fan.x', 'button.x']) assert.equal(fits(type, id) || fitsWork(type, id), false, `${type} ${id}`);
    says(type, 'sensor.x', '21', T('°C'), '', '21 °C'); says(type, 'sensor.x', '39.9', T('°C'), '', '39.9 °C'); says(type, 'sensor.x', '40', T('°C'), 'heat', 'Warm · 40 °C'); says(type, 'sensor.x', '180', T('°C'), 'heat', 'Warm · 180 °C');
    says(type, 'sensor.x', '70', T('°F'), '', '70 °F'); says(type, 'sensor.x', '104', T('°F'), 'heat', 'Warm · 104 °F'); says(type, 'sensor.x', '294', T('K'), '', '294 K'); none(type, 'sensor.x', 'hot', T('°C')); none(type, 'sensor.x', 'unavailable', T('°C'), 'Not responding');
    for (const a of [{}, { device_class: 'running' }]) { says(type, 'binary_sensor.x', 'on', a, 'heat', 'The fire is lit'); says(type, 'binary_sensor.x', 'off', a, '', 'The fire is not lit'); }
    says(type, 'binary_sensor.x', 'on', { device_class: 'heat' }, 'heat', 'Warm'); says(type, 'binary_sensor.x', 'off', { device_class: 'heat' }, '', 'Cold'); none(type, 'binary_sensor.x', 'on', { device_class: 'smoke' });
    says(type, 'climate.x', 'heat', { hvac_action: 'heating' }, 'heat', 'Heating'); says(type, 'climate.x', 'heat', { hvac_action: 'idle' }, '', 'Idle'); says(type, 'climate.x', 'off', {}, '', 'Turned off'); says(type, 'sensor.x', '300', W, 'heat', 'The fire is lit'); says(type, 'sensor.x', '2', W, '', 'Idle');
  }
  assert.deepEqual([].concat(rows.homeWindTurbine.linking), ['sensor']); says('homeWindTurbine', 'sensor.x', '740', W, '', 'The wind gives 740 W'); says('homeWindTurbine', 'sensor.x', '0', W, '', '0 W'); says('homeWindTurbine', 'sensor.x', '8.5', { device_class: 'energy', unit_of_measurement: 'kWh' }, '', '8.5 kWh'); none('homeWindTurbine', 'sensor.x', '6', { device_class: 'wind_speed', unit_of_measurement: 'm/s' });
  assert.deepEqual(rows.poolRobot.linking, ['vacuum', 'binary_sensor', 'sensor']); assert.equal(fitsWork('poolRobot', 'switch.x'), false);
  for (const [state, sign, text] of [['cleaning', 'run', 'Cleaning'], ['returning', 'run', 'Returning home'], ['docked', '', 'Docked'], ['idle', '', 'Idle'], ['paused', '', 'Paused'], ['error', 'error', 'Needs attention']]) { says('poolRobot', 'vacuum.x', state, {}, sign, text); says('poolRobot', 'sensor.x', state, { device_class: 'enum' }, sign, text); }
  none('poolRobot', 'vacuum.x', 'dancing'); none('poolRobot', 'vacuum.x', 'unavailable', {}, 'Not responding'); says('poolRobot', 'binary_sensor.x', 'on', { device_class: 'running' }, 'run', 'Cleaning'); says('poolRobot', 'binary_sensor.x', 'off', { device_class: 'running' }, '', 'Idle'); says('poolRobot', 'sensor.x', '120', W, 'run', 'Cleaning'); says('poolRobot', 'sensor.x', '3', W, '', 'Idle');
});
/* Eight things that are common in other countries (assignment 114). */
const ABROAD = { breakerPanel: 'sensor', furnace: 'climate binary_sensor sensor', windowAirConditioner: 'climate binary_sensor sensor', waterSoftener: 'binary_sensor sensor', solarWaterHeater: 'sensor water_heater climate binary_sensor', waterTank: 'sensor', rollerShutter: 'cover', poolPump: 'sensor binary_sensor' };
test('a furnace, a pool pump and the others from other countries say how they are, and nothing that a tap can turn on is offered', () => {
  for (const [type, kinds] of Object.entries(ABROAD)) {
    const own = kinds.split(' '), can = (id, a) => fits(type, id, a) || fitsWork(type, id, a); assert.deepEqual([].concat(rows[type].linking), own, type);
    for (const id of ['switch.x', 'light.x', 'input_boolean.x', 'fan.x', 'humidifier.x', 'button.x', 'valve.x', 'siren.x']) { assert.equal(can(id), false, `${type} ${id}`); assert.equal(itemState(type, e(id, 'on')).known || workState(type, at(id, 'on')).known, false, `${type} ${id}`); }
    for (const x of [undefined, ...own.flatMap((d) => ['unknown', 'unavailable', ''].map((state) => at(d + '.x', state)))]) { const q = workState(type, x); assert.equal(itemState(type, x).known || q.known, false, `${type} ${x?.entity_id} ${x?.state}`); assert.equal(q.sign, ''); if (workOf(type)) assert.match(workText(null, type, x), /^(Unknown|Not responding)$/); }
  }
  const says = (type, id, state, a, sign, text) => assert.deepEqual(said(type, at(id, state, a)), { known: true, sign, text }, `${type} ${id} ${state}`), RUNS = { device_class: 'running' };
  says('furnace', 'climate.x', 'heat', { hvac_action: 'heating' }, 'heat', 'Heating'); says('furnace', 'climate.x', 'heat', { hvac_action: 'idle' }, '', 'Idle'); says('furnace', 'climate.x', 'off', {}, '', 'Turned off'); says('furnace', 'binary_sensor.x', 'on', RUNS, 'heat', 'Heating');
  says('windowAirConditioner', 'climate.x', 'cool', { hvac_action: 'cooling' }, 'cool', 'Cooling'); says('windowAirConditioner', 'climate.x', 'off', {}, '', 'Turned off'); says('solarWaterHeater', 'water_heater.x', 'off', {}, '', 'Turned off'); says('solarWaterHeater', 'sensor.x', '2000', W, 'heat', 'Heating');
  for (const [w, sign, text] of [['0', '', 'Idle'], ['8', '', 'Idle'], ['20', 'run', 'Running'], ['1100', 'run', 'Running']]) says('poolPump', 'sensor.x', w, W, sign, text); says('poolPump', 'binary_sensor.x', 'on', RUNS, 'run', 'Running'); says('poolPump', 'binary_sensor.x', 'off', RUNS, '', 'Idle');
  says('waterSoftener', 'binary_sensor.x', 'on', {}, 'error', 'The salt is running low'); says('waterSoftener', 'binary_sensor.x', 'off', { device_class: 'problem' }, '', 'There is enough salt'); says('waterSoftener', 'sensor.x', '64', { unit_of_measurement: '%' }, '', '64 %'); assert.equal(workState('waterSoftener', at('sensor.x', '140', { unit_of_measurement: '%' })).known, false);
  for (const [type, id, a] of [['waterSoftener', 'sensor.x', { device_class: 'battery', unit_of_measurement: '%' }], ['waterSoftener', 'binary_sensor.x', { device_class: 'moisture' }], ['poolPump', 'binary_sensor.x', { device_class: 'problem' }], ['poolPump', 'sensor.x', { device_class: 'temperature', unit_of_measurement: '°C' }], ['waterTank', 'sensor.x', { device_class: 'water', unit_of_measurement: 'L' }], ['breakerPanel', 'sensor.x', { device_class: 'temperature', unit_of_measurement: '°C' }], ['rollerShutter', 'cover.x', {}]]) assert.equal(fitsWork(type, id, a), false, `${type} ${id}`);
  assert.deepEqual([0, 40, 100].map((current_position) => itemState('rollerShutter', e('cover.x', 'open', { current_position })).v), [0, 0.4, 1]); assert.equal(fits('rollerShutter', 'cover.x', { device_class: 'shutter' }), true);
  for (const s of [0.4, 1, 1.6]) { const all = drawn('rollerShutter', s), own = all.filter((p) => p.move); assert.deepEqual([...new Set(own.map((p) => p.move))], ['up']); assert.ok(all.some((p) => !p.move)); }
});
test('a machine of LG says device_state_ before every word, and is read as any other', () => {
  const at = (state, ago = 0) => workState('washerDryerStack', { entity_id: 'sensor.washer_state', state, attributes: {}, last_changed: new Date(Date.now() - ago).toISOString() }, Date.now());
  const plain = (state) => { const { sign, word, known } = at(state); return [sign, word, known]; };
  for (const w of ['running', 'rinsing', 'spinning', 'drying', 'pause', 'power_off', 'end']) assert.deepEqual(plain('device_state_' + w), plain(w), w);
  assert.equal(at('device_state_running').sign, 'run');
});
