/* How long a machine has left, in the words of the six integrations that were read (Home Assistant core 405d451 and HomeWhiz 4e8c1b1, 24 December 2026). Every home here is made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm'; globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const fn = '../custom_components/windowlit/www/windowlit/fn/';
const { endOf, leftText, steady, timeLeft, timeLeftList, timeLeftText, timeSources } = await import(fn + 'time-left.js'), { timeText, workText, hasTime } = await import(fn + 'item-state.js'), { doneText } = await import(fn + 'done.js');

const NOW = Date.parse('2026-12-24T18:15:20+01:00'), MIN = 60e3, iso = (ms) => new Date(ms).toISOString().replace('.000Z', '+00:00').replace('Z', '+00:00');
const TIME = { device_class: 'timestamp' }, LEFT = { device_class: 'duration', unit_of_measurement: 'min' }, ENUM = { device_class: 'enum' };
let count = 0;
/* rows: [entity, key, state, attributes, minutes since it was said] */
function home(platform, device, rows, now = NOW) {
  const id = `d${++count}`, h = { language: 'en', locale: { language: 'en', time_format: '24' }, devices: { [id]: { name: device } }, entities: {}, states: {} };
  for (const [e, key, state, attributes = {}, ago = 0] of rows) { h.entities[e] = { entity_id: e, device_id: id, platform, translation_key: key }; h.states[e] = { entity_id: e, state: String(state), attributes, last_changed: iso(now - ago * MIN), last_updated: iso(now - ago * MIN) }; }
  return h;
}
const join = (...l) => ({ ...l[0], devices: Object.assign({}, ...l.map((h) => h.devices)), entities: Object.assign({}, ...l.map((h) => h.entities)), states: Object.assign({}, ...l.map((h) => h.states)) });
const say = (h, now = NOW) => timeLeftText(h, null, now, new Map());
const END = iso(Date.parse('2026-12-24T18:40:00+01:00'));

/* The entity ids are those of a Swedish or German home on purpose: only the keys are the same everywhere. */
const HOMES = {
  home_connect: (state = 'run', end = END) => home('home_connect', 'Diskmaskin', [['sensor.kok_programmets_sluttid', 'program_finish_time', end, TIME], ['sensor.kok_drifttillstand', 'operation_state', state, ENUM], ['binary_sensor.kok_lucka', 'door', 'off', { device_class: 'door' }]]),
  miele: (state = 'in_use', end = END, left = 25) => home('miele', 'Waschmaschine', [['sensor.wm', 'status', state, ENUM], ['sensor.wm_restzeit', 'remaining_time', left, LEFT], ['sensor.wm_ende', 'finish', end, TIME], ['sensor.wm_start', 'start', iso(NOW - 60 * MIN), TIME], ['sensor.wm_verstrichen', 'elapsed_time', 60, LEFT], ['sensor.wm_start_in', 'start_time', 'unknown', LEFT]]),
  lg_thinq: (state = 'spinning', end = END) => home('lg_thinq', 'Dryer', [['sensor.a_current_status', 'current_state', state, ENUM], ['sensor.a_remaining_time', 'remain', end, TIME], ['sensor.a_total_time', 'total', 180, LEFT], ['sensor.a_end_time', 'relative_to_stop_wm', iso(NOW + 10 * MIN), TIME]]),
  smartthings: (state = 'run', end = END, job = 'rinse') => home('smartthings', 'Laundry', [['sensor.b_completion_time', 'completion_time', end, TIME], ['sensor.b_machine_state', 'washer_machine_state', state, ENUM], ['sensor.b_job_state', 'washer_job_state', job, ENUM]]),
  electrolux: (state = 'running', hours = 25 / 60) => home('electrolux', 'Ugnen', [['sensor.c_tid_kvar', 'time_left', hours, { device_class: 'duration', unit_of_measurement: 'h' }], ['sensor.c_status', 'appliance_state', state, ENUM], ['sensor.c_gangtid', 'running_time', 0.5, { device_class: 'duration', unit_of_measurement: 'h' }]]),
  homewhiz: (state = 'device_state_running', left = 25, step = 'dryer_message_drying') => home('homewhiz', 'Beko', [['sensor.d_state', 'state', state, ENUM], ['sensor.d_sub_state', 'sub_state', step, ENUM], ['sensor.d_dryer_program', 'dryer_program', 'x', ENUM], ['sensor.d_remaining', 'variable_remaining', left, LEFT], ['sensor.d_dryer_duration', 'dryer_duration', 90, LEFT], ['sensor.d_delay', 'variable_delay', iso(NOW + 400 * MIN), TIME]]),
};
const KIND = { home_connect: 'Dishes', miele: 'Washing', lg_thinq: 'Drying', smartthings: 'Washing', electrolux: 'Oven', homewhiz: 'Drying' };

test('the six integrations: a clock time, minutes, hours and the right entity among many', () => {
  for (const [name, make] of Object.entries(HOMES)) {
    const h = make(), x = timeLeft(h, Object.keys(h.states)[0], NOW); assert.equal(x.minutes, 25, name); assert.equal(say(h), `${KIND[name]}: 25 min left, done 18:40`, name);
    for (const id of Object.keys(h.states)) assert.equal(timeLeft(h, id, NOW)?.entity, x.entity, `${name}: asked from ${id}`);
  }
  assert.equal(say(join(HOMES.home_connect(), HOMES.electrolux('running', 5 / 60))), 'Oven: 5 min left, done 18:20 · Dishes: 25 min left, done 18:40', 'the soonest first');
});
test('a machine that does not run says nothing, and nor does a word nobody knows', () => {
  const REST = { home_connect: ['inactive', 'ready', 'delayedstart', 'pause', 'actionrequired', 'finished', 'error', 'aborting'], miele: ['off', 'on', 'idle', 'pause', 'program_ended', 'program_interrupted', 'programmed', 'waiting_to_start', 'rinse_hold', 'not_connected', 'failure'],
    lg_thinq: ['power_off', 'initial', 'pause', 'reserved', 'end', 'complete', 'sleep', 'error', 'running_end', 'cook_complete'], smartthings: ['stop', 'pause'], electrolux: ['off', 'idle', 'ready_to_start', 'delayed_start', 'paused', 'end_of_cycle', 'alarm'],
    homewhiz: ['device_state_on', 'device_state_off', 'device_state_paused', 'device_state_time_delay_active', 'device_state_cancelling', 'device_state_door_open'] };
  for (const [name, make] of Object.entries(HOMES)) for (const s of [...REST[name], 'unknown', 'unavailable', '', 'garbled']) { const h = make(s); assert.equal(say(h), '', `${name} ${s}`); assert.equal(timeLeft(h, Object.keys(h.states)[0], NOW), null, `${name} ${s}`); }
});
test('some say that they are done, or wait, in another entity while the machine still runs', () => {
  for (const job of ['finish', 'wrinkle_prevent', 'delay_wash']) assert.equal(say(HOMES.smartthings('run', END, job)), '', job);
  for (const job of ['none', 'unknown', 'weight_sensing']) assert.notEqual(say(HOMES.smartthings('run', END, job)), '', job);
  for (const step of ['dryer_message_program_finished', 'dryer_message_anti_creasing', 'dryer_message_paused', 'dryer_message_time_delay_active']) assert.equal(say(HOMES.homewhiz('device_state_running', 25, step)), '', step);
});
test('a time that has passed, zero and no answer are nothing, and never "done"', () => {
  for (const name of ['home_connect', 'miele', 'lg_thinq', 'smartthings']) for (const end of [iso(NOW), iso(NOW - 1000), iso(NOW - 3 * 864e5), '1970-01-01T00:00:00+00:00', iso(NOW + 25 * 60 * MIN), 'unknown', 'unavailable', '', 'soon']) {
    const h = name === 'miele' ? HOMES.miele('in_use', end, 'unknown') : HOMES[name](undefined, end); assert.equal(say(h), '', `${name} ${end}`); assert.equal(doneText(h, h.states, null, NOW), '');
  }
  for (const left of [0, -5, 'unknown', 'unavailable', '', 'NaN']) { assert.equal(say(HOMES.electrolux('running', left)), '', `electrolux ${left}`); assert.equal(say(HOMES.homewhiz('device_state_running', left)), '', `homewhiz ${left}`); }
  assert.equal(timeLeft(HOMES.miele('in_use', END, 40), 'sensor.wm', NOW).entity, 'sensor.wm_ende', 'a time goes before a number of minutes');
  assert.equal(say(HOMES.miele('in_use', 'unknown', 25)), 'Washing: 25 min left, done 18:40', 'without the time the minutes are used');
});
test('minutes count from when they were said, not from now', () => {
  const said = (ago) => say(home('homewhiz', 'Dishwasher', [['sensor.x_state', 'state', 'device_state_running', ENUM, 200], ['sensor.x_left', 'dishwasher_remaining', 25, LEFT, ago]]));
  assert.equal(said(10), 'Dishes: 15 min left, done 18:30'); assert.equal(said(24), 'Dishes: 1 min left, done 18:16'); assert.equal(said(25), ''); assert.equal(said(300), '', 'the last programme left it there');
});
test('midnight, and the nights when the clock is changed', () => {
  const at = (now, end) => { const n = Date.parse(now), h = HOMES.home_connect('run', iso(Date.parse(end))); return say(h, n); };
  assert.equal(at('2026-12-24T23:50:00+01:00', '2026-12-25T00:20:00+01:00'), 'Dishes: 30 min left, done 00:20'); assert.equal(at('2026-12-31T23:59:30+01:00', '2027-01-01T00:00:00+01:00'), 'Dishes: 1 min left, done 00:00');
  assert.equal(at('2026-12-24T18:15:20+01:00', '2026-12-24T18:15:50+01:00'), 'Dishes: 1 min left, done 18:15', 'never 0 min');
  assert.equal(at('2027-03-28T01:50:00+01:00', '2027-03-28T03:20:00+02:00'), 'Dishes: 30 min left, done 03:20', 'in March an hour is missing'); assert.equal(at('2026-10-25T02:50:00+02:00', '2026-10-25T02:20:00+01:00'), 'Dishes: 30 min left, done 02:20', 'in October 02:20 comes twice');
  const n = Date.parse('2027-03-28T01:50:00+01:00'), h = home('homewhiz', 'Dishwasher', [['sensor.x_state', 'state', 'device_state_running', ENUM], ['sensor.x_left', 'dishwasher_remaining', 90, LEFT]], n); assert.equal(say(h, n), 'Dishes: 1 h 30 min left, done 04:20');
});
test('hours and minutes in words, and the clock of the home', () => {
  const x = (minutes) => ({ minutes, end: NOW + minutes * MIN }), h = { language: 'en', locale: { language: 'en', time_format: '24' } };
  assert.equal(leftText(h, x(1)), '1 min left, done 18:16'); assert.equal(leftText(h, x(59)), '59 min left, done 19:14'); assert.equal(leftText(h, x(60)), '1 h left, done 19:15'); assert.equal(leftText(h, x(125)), '2 h 5 min left, done 20:20'); assert.equal(leftText(h, null), '');
  assert.match(leftText({ ...h, locale: { language: 'en', time_format: '12' } }, x(25)), /done 0?6:40 pm$/i);
});
test('texts: a length is read when the entity is about what is left, a clock time without a date never', () => {
  const e = (state, attributes = {}) => ({ state, attributes, last_updated: iso(NOW) }), left = (s) => { const v = endOf(e(s), 'left'); return v === null ? null : (v - NOW) / MIN; };
  assert.deepEqual(['1:25', '01:25:00', '0:05:30', '1 h 25 min', '1h25m', '25 min', '2 h', '85 minutes', '1 tim 5 min'].map(left), [85, 85, 5.5, 85, 85, 25, 120, 85, 65]);
  for (const s of ['0:00', '00:00:00', '0 min', '-1:25', '1:75', '25', 'about 5 min', '-', '1:25:00:00']) assert.equal(left(s), null, s); assert.equal(endOf(e('18:40'), 'end'), null); assert.equal(endOf(e('2026-12-24T18:40:00'), 'end'), null, 'whose clock?');
  for (const [u, v] of [['s', 1500], ['min', 25], ['h', 25 / 60]]) assert.ok(Math.abs(endOf(e(String(v), { device_class: 'duration', unit_of_measurement: u })) - NOW - 25 * MIN) < 1, u);
  for (const [s, a] of [['25', { unit_of_measurement: '%' }], ['25', { unit_of_measurement: '°C' }], ['5', {}]]) assert.equal(endOf(e(s, a)), null); assert.equal(endOf({ state: '25', attributes: LEFT }), null, 'nobody knows when it was said'); assert.equal(endOf(undefined), null);
});
test('other integrations are read by the name of the entity, and need a word that says that it runs', () => {
  const rows = (state, extra = []) => [['sensor.dishwasher_time_remaining', undefined, '0:25', {}], ...(state ? [['sensor.dishwasher_operation_state', undefined, state, {}]] : []), ...extra];
  assert.equal(say(home('mqtt', 'Dishwasher', rows('Running'))), 'Dishes: 25 min left, done 18:40'); assert.equal(say(home('mqtt', 'Dishwasher', rows('Standby'))), ''); assert.equal(say(home('mqtt', 'Dishwasher', rows())), '', 'nothing says that it runs');
  assert.equal(say(home('mqtt', 'Dishwasher', rows('', [['binary_sensor.x', undefined, 'on', { device_class: 'running' }]]))), 'Dishes: 25 min left, done 18:40'); assert.equal(say(home('mqtt', 'Dishwasher', rows('', [['binary_sensor.x', undefined, 'on', { device_class: 'door' }]]))), '');
  for (const e of ['sensor.x_delay_time_remaining', 'sensor.x_filter_remaining', 'sensor.x_start_end_time', 'sensor.x_total_time']) assert.equal(say(home('mqtt', 'Dishwasher', [[e, undefined, '0:25', {}], ['sensor.x_operation_state', undefined, 'running', {}]])), '', e);
});
test('two ovens in one: each is read with its own state, and the one that is done first is told', () => {
  const two = (a, b) => home('electrolux', 'Cooker', [['sensor.u_left', 'upperoven_time_left', 1500, { device_class: 'duration', unit_of_measurement: 's' }], ['sensor.u_state', 'upperoven_appliance_state', a, ENUM], ['sensor.l_left', 'bottomoven_time_left', 600, { device_class: 'duration', unit_of_measurement: 's' }], ['sensor.l_state', 'bottomoven_appliance_state', b, ENUM]]);
  assert.match(say(two('running', 'running')), /^Oven: 10 min/); assert.match(say(two('running', 'off')), /^Oven: 25 min/); assert.equal(say(two('off', 'off')), '');
  const st = (a, b) => home('smartthings', 'Oven', [['sensor.o_completion_time', 'completion_time', END, TIME], ['sensor.o_state', 'oven_machine_state', a, ENUM], ['sensor.o_nedre_klar', 'oven_completion_time_cavity_01', iso(NOW + 10 * MIN), TIME], ['sensor.x_lage', 'oven_machine_state_cavity_01', b, ENUM]]);
  assert.match(say(st('running', 'ready')), /^Oven: 25 min/); assert.match(say(st('ready', 'running')), /^Oven: 10 min/);
  assert.equal(timeLeft(st('ready', 'running'), 'sensor.x_lage', NOW).entity, 'sensor.o_nedre_klar');
  const lg = (a, b) => home('lg_thinq', 'Oven', [['sensor.o_upper_remaining_time', 'remain_for_location', END, TIME], ['sensor.o_lower_remaining_time', 'remain_for_location', iso(NOW + 10 * MIN), TIME], ['sensor.o_upper_current_status', 'current_state_for_location', a, ENUM], ['sensor.o_lower_current_status', 'current_state_for_location', b, ENUM]]);
  assert.match(say(lg('cooking_in_progress', 'initial')), /^Oven: 25 min/); assert.match(say(lg('initial', 'preheating')), /^Oven: 10 min/);
});
test('only the four kinds are told by themselves, and what is chosen is told whatever it is', () => {
  const other = (name) => home('miele', name, [['sensor.v', 'status', 'in_use', ENUM], ['sensor.v_left', 'remaining_time', 25, LEFT]]);
  for (const name of ['Robot vacuum', 'Coffee machine', 'Microwave oven', 'Cooker hood', 'Dish warmer', 'Mikrovågsugn', 'Lugn']) { const h = other(name); assert.equal(say(h), '', name); assert.equal(timeLeftText(h, ['sensor.v'], NOW, new Map()), `${name}: 25 min left, done 18:40`); }
  for (const [name, k] of [['Tvättmaskin', 'Washing'], ['Torktumlare i tvättstugan', 'Drying'], ['Washer dryer', 'Washing'], ['Inbyggnadsugn', 'Oven'], ['Spülmaschine', 'Dishes'], ['Lave-linge', 'Washing'], ['Trockner', 'Drying']]) assert.match(say(other(name)), new RegExp(`^${k}:`), name);
  const h = join(HOMES.miele(), HOMES.home_connect()); assert.equal(timeLeftText(h, 'sensor.kok_drifttillstand', NOW, new Map()), 'Dishes: 25 min left, done 18:40'); assert.equal(timeLeftText(h, ['input_boolean.none'], NOW, new Map()), '');
  assert.equal(timeLeftList(h, ['sensor.wm', 'sensor.wm_ende'], NOW, new Map()).length, 1, 'one line for each machine');
});
test('a time on its own is believed when it is asked for, a number of minutes is not', () => {
  const h = { states: { 'sensor.own': { state: END, attributes: { ...TIME, friendly_name: 'Tvättmaskin' } }, 'sensor.min': { state: '25', attributes: LEFT, last_updated: iso(NOW) } } };
  assert.deepEqual([timeLeft(h, 'sensor.own', NOW).minutes, timeLeft(h, 'sensor.own', NOW).kind], [25, 'washer']); assert.equal(timeLeft(h, 'sensor.min', NOW), null); assert.equal(say(h), '');
  for (const x of [null, undefined, {}, { states: {} }, { states: null, entities: {} }]) { assert.equal(timeLeft(x, 'sensor.own', NOW), null); assert.deepEqual(timeLeftList(x, null, NOW), []); }
});
test('the text changes at most once a minute, however often and unsteadily the machine reports', () => {
  const memory = new Map(), start = Date.parse('2026-12-24T18:15:00+01:00'), texts = []; let h = HOMES.home_connect();
  for (let s = 0; s < 600; s += 5) { const now = start + s * 1e3, states = { ...h.states, 'sensor.kok_programmets_sluttid': { ...h.states['sensor.kok_programmets_sluttid'], state: iso(Date.parse('2026-12-24T18:40:00+01:00') + ((s * 7) % 80 - 40) * 1e3) } }; h = { ...h, states }; texts.push([Math.floor(now / MIN), timeLeftText(h, null, now, memory)]); }
  const changes = texts.filter((x, i) => i && x[1] !== texts[i - 1][1]), minutes = changes.map((x) => x[0]); assert.equal(changes.length, 9); assert.equal(new Set(minutes).size, 9); assert.equal(new Set(texts.map((x) => x[1].split('done ')[1])).size, 1, 'the clock time does not tremble');
  const m = new Map(), x = { entity: 'a', kind: '', end: NOW + 25 * MIN, minutes: 25 }; assert.equal(steady(x, 'k', NOW, m).minutes, 25); assert.equal(steady({ ...x, end: x.end + 10 * MIN }, 'k', NOW + 5e3, m).minutes, 25, 'a new guess waits for the next minute'); assert.equal(steady({ ...x, end: x.end + 10 * MIN }, 'k', NOW + MIN, m).minutes, 34);
  assert.equal(steady(null, 'k', NOW + MIN, m), null, 'a pause is told at once'); assert.equal(m.size, 0);
});
test('the home is only gone through once for each registry', () => {
  const h = HOMES.miele(); let reads = 0; const entities = new Proxy(h.entities, { ownKeys: (o) => { reads++; return Reflect.ownKeys(o); } }); const g = { ...h, entities };
  for (let i = 0; i < 50; i++) say(g); assert.equal(reads, 1); assert.deepEqual(timeSources(g).sort(), ['sensor.wm', 'sensor.wm_ende', 'sensor.wm_restzeit']);
});
test('the thing in 3D: the time after the word, from the door sensor too, and nothing new without a time', () => {
  const h = HOMES.miele(), s = (g, id) => g.states[id], said = (g, type, id) => workText(g, type, s(g, id), NOW);
  assert.equal(said(h, 'washer', 'sensor.wm'), 'Running · 25 min left, done 18:40'); assert.equal(said(HOMES.miele('pause'), 'washer', 'sensor.wm'), 'Paused'); assert.equal(said(HOMES.miele('in_use', iso(NOW - MIN), 0), 'washer', 'sensor.wm'), 'Running', 'passed is not done');
  const dish = HOMES.home_connect(); assert.equal(said(dish, 'dishwasher', 'binary_sensor.kok_lucka'), '25 min left, done 18:40'); assert.equal(said(HOMES.home_connect('ready'), 'dishwasher', 'binary_sensor.kok_lucka'), 'Unknown', 'as before');
  const oven = HOMES.electrolux(); for (const type of ['ugn', 'stove', 'glassOven', 'doubleWallOven', 'ovenBaseCabinet']) assert.equal(timeText(oven, type, s(oven, 'sensor.c_status'), NOW), '25 min left, done 18:40', type);
  for (const type of ['fridge', 'radiator', 'builtInMicrowave', 'sofa']) { assert.equal(hasTime(type), false); assert.equal(timeText(oven, type, s(oven, 'sensor.c_status'), NOW), ''); } assert.equal(timeText(oven, 'ugn', undefined, NOW), ''); assert.equal(workText(oven, 'ugn', s(oven, 'sensor.c_status'), NOW), '25 min left, done 18:40'); assert.equal(workText(oven, 'ugn', s(oven, 'sensor.c_status'), NOW + 30 * MIN), 'No time given', 'a panel that is open when the time is up'); assert.equal(workText(null, 'washer', { entity_id: 'sensor.x', state: 'run', attributes: {} }, NOW), 'Running');
});

/* A 3D print (KAT-3DTID), in the words of Home Assistant core (OctoPrint, PrusaLink), ha-bambulab and moonraker-home-assistant, read 24 December 2026. OctoPrint has no key for the time. */
const PRINTS = {
  octoprint: (state = 'printing', end = END) => home('octoprint', 'OctoPrint', [['sensor.octoprint_current_state', 'status', state, ENUM], ['sensor.octoprint_estimated_finish_time', undefined, end, TIME], ['sensor.octoprint_start_time', undefined, iso(NOW - 60 * MIN), TIME], ['sensor.octoprint_job_percentage', undefined, 40, { unit_of_measurement: '%' }], ['binary_sensor.octoprint_printing', undefined, state === 'printing' ? 'on' : 'off', { friendly_name: 'OctoPrint Printing' }]]),
  prusalink: (state = 'printing', end = END) => home('prusalink', 'MK4', [['sensor.mk4', 'printer_state', state, ENUM], ['sensor.mk4_utskrift_klar', 'print_finish', end, TIME], ['sensor.mk4_utskriftsstart', 'print_start', iso(NOW - 60 * MIN), TIME]]),
  bambu_lab: (state = 'running', end = END, hours = 0.417) => home('bambu_lab', 'P1S', [['sensor.p1s_druckstatus', 'print_status', state, ENUM], ['sensor.p1s_restzeit', 'remaining_time', hours, { device_class: 'duration', unit_of_measurement: 'h' }], ['sensor.p1s_endzeit', 'end_time', end, TIME], ['sensor.p1s_startzeit', 'start_time', iso(NOW - 60 * MIN), TIME], ['sensor.p1s_elapsed', 'print_elapsed_time', 1, { device_class: 'duration', unit_of_measurement: 'h' }], ['binary_sensor.p1s_online', 'online', 'on', { device_class: 'running' }]]),
  moonraker: (state = 'printing', end = END) => home('moonraker', 'Voron', [['sensor.voron_a', 'print_state', state, ENUM], ['sensor.voron_b', 'print_time_left', 0.417, { device_class: 'duration', unit_of_measurement: 'h' }], ['sensor.voron_c', 'print_eta', end, TIME]]),
};
test('a 3D print has the same words as the washing: how long is left and when it is done', () => {
  for (const [name, make] of Object.entries(PRINTS)) {
    const h = make(), [own] = Object.keys(h.states); assert.equal(say(h), '3D print: 25 min left, done 18:40', name); for (const id of Object.keys(h.states)) assert.equal(timeLeft(h, id, NOW)?.minutes, 25, `${name}: asked from ${id}`);
    assert.equal(workText(h, 'enclosedPrinter', h.states[own], NOW), 'Printing · 25 min left, done 18:40', name);
  }
  const o = PRINTS.octoprint(); assert.equal(workText(o, 'enclosedPrinter', o.states['binary_sensor.octoprint_printing'], NOW), 'Printing · 25 min left, done 18:40');
  assert.equal(say(join(PRINTS.octoprint(), HOMES.electrolux('running', 5 / 60))), 'Oven: 5 min left, done 18:20 · 3D print: 25 min left, done 18:40'); assert.equal(say(PRINTS.bambu_lab('running', 'unknown')), '3D print: 25 min left, done 18:40', 'only the hours');
  assert.equal(timeSources(PRINTS.bambu_lab()).length, 4);
});
test('a print that does not run has no time left, and one that takes days has', () => {
  const REST = { octoprint: ['operational', 'paused', 'pausing', 'cancelling', 'error', 'offline', 'offline_after_error', 'connecting', 'printing_streaming', 'transferring_file'], prusalink: ['idle', 'busy', 'paused', 'finished', 'stopped', 'error', 'attention', 'ready'], bambu_lab: ['failed', 'finish', 'idle', 'init', 'offline', 'pause'], moonraker: ['standby', 'paused', 'complete', 'cancelled', 'error'] };
  for (const [name, make] of Object.entries(PRINTS)) {
    for (const s of [...REST[name], 'unknown', 'unavailable', '', 'garbled']) { const h = make(s); assert.equal(say(h), '', `${name} ${s}`); assert.doesNotMatch(workText(h, 'enclosedPrinter', Object.values(h.states)[0], NOW), /left/, `${name} ${s}`); }
    assert.equal(say(make(undefined, iso(NOW + 30 * 60 * MIN - 20e3))), '3D print: 30 h left, done 00:15', name); assert.equal(workText(make(undefined, iso(NOW - MIN)), 'enclosedPrinter', Object.values(make().states)[0], NOW).startsWith('Printing'), true);
  }
  const wash = HOMES.miele('in_use', iso(NOW + 30 * 60 * MIN), 0); assert.equal(say(wash), '', 'a washing machine never takes days');
  const paper = home('ipp', 'Office', [['sensor.office', 'printer', 'printing', ENUM], ['sensor.office_uptime', 'uptime', END, TIME]]); assert.equal(say(paper), ''); assert.equal(workText(paper, 'allInOnePrinter', paper.states['sensor.office'], NOW), 'Printing');
});
