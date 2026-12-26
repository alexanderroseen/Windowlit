// What a thermostat is set to: one goal, two or none. The quick card, the sheet of a room, the room in 3D, the heating and the indoor climate read it in one place, and null is never 0.
import test from 'node:test';
import assert from 'node:assert/strict';

const els = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/'); globalThis.localStorage = {};
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => els[n], define: (n, c) => { els[n] = c; } };
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => ({}) }), querySelector: () => null };
globalThis.sgD = '.';
const from = (f) => import('../custom_components/windowlit/www/windowlit/fn/' + f);
const U = await from('home-units.js'), Q = await from('quick-room-list.js'), S = await from('quick-room-sheet.js'), B = await from('mode-bar.js'), H = await from('system/heat-view.js'), { default: climate } = await from('climate.js');

const E = 'climate.x', F = (c) => Math.round(c * 1.8 + 32), LIMITS = { min_temp: 7, max_temp: 35 };
/** A home with one thermostat in the living room. The numbers are given in °C, and told in the unit of the home. */
function home(unit, state, a) {
  const u = unit === '°F' ? F : (v) => v, attributes = { friendly_name: 'Thermostat' };
  for (const [k, v] of Object.entries({ ...(state === 'unavailable' ? {} : LIMITS), ...a })) attributes[k] = typeof v === 'number' ? u(v) : v;
  return { config: { unit_system: { temperature: unit } }, language: 'en', locale: { language: 'en', time_format: '24' }, user: { is_admin: true }, areas: { liv: { area_id: 'liv', name: 'Living room' } }, devices: {},
    entities: { [E]: { entity_id: E, area_id: 'liv' }, 'light.l': { entity_id: 'light.l', area_id: 'liv' } }, states: { [E]: { entity_id: E, state, attributes, last_changed: '2026-12-26T12:00:00Z' }, 'light.l': { entity_id: 'light.l', state: 'on', attributes: { friendly_name: 'Lamp' } } } };
}
const plain = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const card = (h, design) => ({ _hass: h, _stat: (e) => h.states[e], _name: () => 'Thermostat', _on: () => false, getAttribute: (n) => (n === 'data-design' ? design : null), _control: { modeText: () => '', breaker: () => '' }, _menu: { hasKey: () => false }, _data: {}, _fn: null });
/** The row of the thermostat in the room in 3D: what it says, what its buttons send and what the screen reader hears. */
function row3d(h, design = null) {
  const bar = Object.create(B.StatusRow.prototype); bar.k = card(h, design); bar.iTheRoom = () => ({ scener: [], climate: [E], more: [], locks: [], air: [] });
  if (design === '2') bar.show = () => {};
  const html = bar.html({ light: [], room: [], id: 'liv' }), i = html.search(design === '2' && /sg-ratt-namn/.test(html) ? /<p class="sg-ratt-namn">/ : /<div class="sg-rad/), part = html.slice(i);
  return { text: plain(part.split('<div class="sgkurva')[0].split('</div></div>')[0]), html: part, sends: [...part.matchAll(/data-act="klim"[^>]*data-t="([^"]*)"/g)].map((x) => Number(x[1])), more: /data-act="info"/.test(part) };
}
const inSheet = (h) => plain(S.sheet(h, { id: 'liv', nameLabel: 'Living room', lights: ['light.l'], raw: [] }, {}, null, [390, 800]).html.match(/data-e="climate\.x"[^>]*>([\s\S]*?)<\/button>/)[1]).replace(/^Thermostat /, '');
const heating = (h) => H.heatingRows(h, H.readHeating(h, { parts: { thermostats: [{ id: E, e: E }] }, sources: [] }), { number: (v) => String(Math.round(v * 10) / 10), power: String }).find((x) => x.key === 'thermostat').text.replace(/^Thermostat: /, '');

// name: [state, attributes, { quick card, sheet, heating, 3D }] in °C and °F
const CASES = {
  'heats': ['heat', { temperature: 21, current_temperature: 20, hvac_action: 'heating' }, ['20° · heating to 21°', 'target 21°', '20°, target 21°, heating', '21 °C (now 20 °C)'], ['68° · heating to 70°', 'target 70°', '68°, target 70°, heating', '70 °F (now 68 °F)']],
  'rests': ['heat', { temperature: 21, current_temperature: 22, hvac_action: 'idle' }, ['22° · target 21°', 'target 21°', '22°, target 21°, resting', '21 °C (now 22 °C)'], ['72° · target 70°', 'target 70°', '72°, target 70°, resting', '70 °F (now 72 °F)']],
  'cools': ['cool', { temperature: 22, current_temperature: 26, hvac_action: 'cooling' }, ['26° · cooling to 22°', 'cooling to 22°', '26°, target 22°, cooling', '22 °C (now 26 °C) cooling'], ['79° · cooling to 72°', 'cooling to 72°', '79°, target 72°, cooling', '72 °F (now 79 °F) cooling']],
  'set to cool, and rests or does not say': ['cool', { temperature: 22, current_temperature: 21 }, ['21° · cooling target 22°', 'cooling target 22°', '21°, cooling target 22°', '22 °C (now 21 °C) Cool'], ['70° · cooling target 72°', 'cooling target 72°', '70°, cooling target 72°', '72 °F (now 70 °F) Cool']],
  'two goals': ['heat_cool', { temperature: null, target_temp_low: 20, target_temp_high: 24, current_temperature: 22, hvac_action: 'idle' }, ['22° · target 20–24°', 'target 20–24°', '22°, target 20–24°, resting', '20–24 °C (now 22 °C)'], ['72° · target 68–75°', 'target 68–75°', '72°, target 68–75°, resting', '68–75 °F (now 72 °F)']],
  'two goals, cools': ['heat_cool', { temperature: null, target_temp_low: 20, target_temp_high: 24, current_temperature: 26, hvac_action: 'cooling' }, ['26° · cooling, target 20–24°', 'cooling, target 20–24°', '26°, target 20–24°, cooling', '20–24 °C (now 26 °C) cooling'], ['79° · cooling, target 68–75°', 'cooling, target 68–75°', '79°, target 68–75°, cooling', '68–75 °F (now 79 °F) cooling']],
  'auto with one': ['auto', { temperature: 21, target_temp_low: null, target_temp_high: null, current_temperature: 20, hvac_action: 'heating' }, ['20° · heating to 21°', 'target 21°', '20°, target 21°, heating', '21 °C (now 20 °C)'], ['68° · heating to 70°', 'target 70°', '68°, target 70°, heating', '70 °F (now 68 °F)']],
  'auto with two': ['auto', { temperature: null, target_temp_low: 20, target_temp_high: 24, current_temperature: 19, hvac_action: 'heating' }, ['19° · heating, target 20–24°', 'target 20–24°', '19°, target 20–24°, heating', '20–24 °C (now 19 °C) heating'], ['66° · heating, target 68–75°', 'target 68–75°', '66°, target 68–75°, heating', '68–75 °F (now 66 °F) heating']],
  'dries': ['dry', { temperature: null, current_temperature: 23, hvac_action: 'drying' }, ['23°', 'dry', '23°, drying', 'dry (now 23 °C)'], ['73°', 'dry', '73°, drying', 'dry (now 73 °F)']],
  'only the fan': ['fan_only', { temperature: null, current_temperature: 23, hvac_action: 'fan' }, ['23°', 'fan_only', '23°, fan only', 'fan_only (now 23 °C)'], ['73°', 'fan_only', '73°, fan only', 'fan_only (now 73 °F)']],
  'off': ['off', { temperature: null, current_temperature: 19, hvac_action: 'off' }, ['19° · off', 'Off', '19°, off', 'Off (now 19 °C)'], ['66° · off', 'Off', '66°, off', 'Off (now 66 °F)']],
  'off, and remembers its goal': ['off', { temperature: 21, target_temp_low: 20, target_temp_high: 24, current_temperature: 19 }, ['19° · off', 'Off', '19°, off', 'Off (now 19 °C)'], ['66° · off', 'Off', '66°, off', 'Off (now 66 °F)']],
  'silent': ['unavailable', {}, ['', null, 'not responding', 'Not responding'], ['', null, 'not responding', 'Not responding']],
};

test('every view says the same goal, in °C and in °F: one, two or none, and never 0', () => {
  for (const [name, [state, a, ...said]] of Object.entries(CASES)) for (const [i, unit] of ['°C', '°F'].entries()) {
    const h = home(unit, state, a), [quick, sheet, heat, room] = said[i], at = `${name}, ${unit}`, r = row3d(h);
    assert.equal(Q.climateText(h, null, ''), quick, at); if (sheet !== null) assert.equal(inSheet(h), sheet, at); assert.equal(heating(h), heat, at);
    assert.equal(r.text.replace(/ [−+⋯]/g, '').replace(/^Thermostat:? /, ''), room, at);
    for (const x of [quick, sheet ?? '', heat, r.text, row3d(h, '2').text]) assert.doesNotMatch(String(x), /(^|[^\d.])0 ?°|NaN|null|undefined/, at);
  }
});

test('only a thermostat with one goal has buttons, and they stay within what it can be set to', () => {
  for (const [name, [state, a]] of Object.entries(CASES)) for (const unit of ['°C', '°F']) for (const design of [null, '2']) {
    const h = home(unit, state, a), { sends, more } = row3d(h, design), one = state !== 'off' && typeof a.temperature === 'number', at = `${name}, ${unit}, ${design}`;
    assert.equal(sends.length, one ? 2 : 0, at); assert.equal(more, !one, `${at}: the others open the dialog of Home Assistant`);
    if (one) { const x = h.states[E].attributes, step = unit === '°F' ? 1 : 0.5; assert.deepEqual(sends, [x.temperature - step, x.temperature + step], at); }
  }
  for (const design of [null, '2']) { assert.deepEqual(row3d(home('°C', 'heat', { temperature: 35, current_temperature: 20 }), design).sends, [34.5, 35]); assert.deepEqual(row3d(home('°C', 'heat', { temperature: 7, current_temperature: 20 }), design).sends, [7, 7.5]); }
});

test('the dial says that it cools, to the eye and to the ear, and without a thermometer it says no temperature', () => {
  const cools = row3d(home('°C', ...CASES.cools), '2'); assert.match(cools.html, /aria-label="Thermostat: setpoint 22 °C, now 26 °C, cooling"/); assert.match(cools.html, /<span class="under">cooling<\/span>/);
  const heats = row3d(home('°C', ...CASES.heats), '2'); assert.match(heats.html, /aria-label="Thermostat: setpoint 21 °C, now 20 °C"/); assert.equal(heats.html.match(/class="under"/g).length, 1);
  assert.equal(row3d(home('°C', 'heat', { temperature: 21, current_temperature: null })).text, 'Thermostat: 21 °C − +');
});

test('the goal itself: null, an empty text and a word are no numbers, and 0 is one', () => {
  const g = (state, attributes) => U.goalOf({ state, attributes });
  for (const v of [null, undefined, '', ' ', 'x', NaN, true]) { assert.equal(U.told(v), null); assert.equal(g('heat', { temperature: v }), null); }
  assert.deepEqual(g('heat', { temperature: 0 }), { t: 0 }); assert.deepEqual(g('heat', { temperature: '21.5' }), { t: 21.5 });
  assert.deepEqual(g('heat_cool', { temperature: 21, target_temp_low: 20, target_temp_high: 24 }), { low: 20, high: 24 }, 'the one it had before does not hide the two');
  assert.deepEqual(g('heat', { temperature: 21, target_temp_low: 20, target_temp_high: 24 }), { t: 21 }); assert.deepEqual(g('heat_cool', { temperature: 21 }), { t: 21 });
  assert.deepEqual(g('heat_cool', { target_temp_low: 20 }), { low: 20, high: null }); assert.equal(U.goalNumbers({ low: 20, high: null }, String), '20');
  for (const s of ['off', 'unavailable', 'unknown', '']) assert.equal(g(s, { temperature: 21 }), null); assert.equal(U.goalOf(undefined), null);
});

test('hot water: its goal is read in the same place, and it has none when it is off', () => {
  const says = (state, a) => { const h = home('°C', 'heat', {}); h.states['water_heater.w'] = { state, attributes: { friendly_name: 'Tank', current_temperature: 51, ...a } };
    return H.heatingRows(h, H.readHeating(h, { parts: { hotWater: [{ id: 'water_heater.w', e: 'water_heater.w' }] }, sources: [] }), { number: String, power: String }).find((x) => x.key === 'hotWater').text; };
  assert.equal(says('eco', { temperature: 53 }), 'Tank: 51°, target 53°, eco'); assert.equal(says('off', { temperature: 53 }), 'Tank: 51°, off'); assert.equal(says('eco', { temperature: null }), 'Tank: 51°, eco');
  assert.equal(says('eco', { temperature: null, target_temp_low: 45, target_temp_high: 55 }), 'Tank: 51°, target 45–55°, eco');
});

test('the sheet of a room is drawn again when one of the two goals is changed, or when it starts to cool', () => {
  const room = { lights: ['light.l'] }, base = CASES['two goals'], sig = (a) => S.signature(home('°C', base[0], { ...base[1], ...a }), room), was = sig({});
  assert.equal(sig({}), was); for (const a of [{ target_temp_low: 19 }, { target_temp_high: 25 }, { hvac_action: 'cooling' }]) assert.notEqual(sig(a), was);
});

/** What Indoor climate says about the living room: the row of the room, and the sentence about the home. */
function indoors(unit, temp, ...thermostats) {
  const h = home(unit, 'off', {}), u = unit === '°F' ? F : (v) => v; delete h.states[E];
  thermostats.forEach(([state, a], i) => { h.states[`climate.t${i}`] = { state, attributes: Object.fromEntries(Object.entries(a).map(([k, v]) => [k, typeof v === 'number' ? u(v) : v])) }; });
  h.states['sensor.t'] = { state: String(u(temp)), attributes: { device_class: 'temperature', unit_of_measurement: unit } };
  const gr = { id: 'liv', nameLabel: 'Living room', temp: 'sensor.t', room: ['liv'], light: [] };
  const k = { _hass: h, _data: { roomGroups: [gr] }, _entRoom: () => 'liv', _roomGroup: { liv: gr }, _fn: null, _timeT: null, isAdmin: () => false, getAttribute: () => '2', shadowRoot: { activeElement: null } };
  const c = Object.assign(Object.create(climate), { k, indoor: { innerHTML: '', contains: () => false, querySelectorAll: () => [] }, mapData: false, balans: false, heating: null }); c.room = c.read(h); c.draw();
  const text = plain(c.indoor.innerHTML); return { home: text.split(' · ')[0], room: text.split('Rooms (1) Living room ')[1].split(' Tap a room')[0] };
}
const heat = (temperature) => ['heat', { temperature }], cool = (temperature) => ['cool', { temperature }], both = ['heat_cool', { temperature: null, target_temp_low: 20, target_temp_high: 24 }];

test('a goal to cool to is no goal to heat to: the room is not cold because it is cooler than that', () => {
  const says = (...x) => { const { home: a, room: b } = indoors('°C', ...x); return [a, b]; }, FINE = 'All rooms are comfortable';
  assert.deepEqual(says(21, heat(21)), [FINE, '21° · target 21°']); assert.deepEqual(says(19, heat(21)), ['Living room is cold', '19° · 2° under the goal 21°']); assert.deepEqual(says(23, heat(21)), ['Living room is warm', '23° · 2° over the goal 21°']);
  assert.deepEqual(says(22, cool(25)), [FINE, '22° · cooling target 25°']); assert.deepEqual(says(25.5, cool(25)), [FINE, '25.5° · cooling target 25°']); assert.deepEqual(says(27, cool(25)), ['Living room is warm', '27° · 2° over the goal 25°']);
  assert.deepEqual(says(16, cool(25)), ['Living room is cold', '16° · 2° under comfortable']); assert.deepEqual(says(17, cool(16)), [FINE, '17° · 1° over the goal 16°']);
  for (const t of [20, 22, 24]) assert.deepEqual(says(t, both), [FINE, `${t}° · target 20–24°`]);
  assert.deepEqual(says(18, both), ['Living room is cold', '18° · 2° under the goal 20°']); assert.deepEqual(says(26, both), ['Living room is warm', '26° · 2° over the goal 24°']);
  assert.deepEqual(says(22, heat(21), cool(25)), [FINE, '22° · target 21–25°'], 'a radiator and an air conditioner'); assert.deepEqual(says(22, cool(25), heat(21)), [FINE, '22° · target 21–25°'], 'in any order');
  for (const s of ['off', 'dry', 'fan_only', 'unavailable']) assert.deepEqual(says(22, [s, { temperature: 16 }]), [FINE, '22° · good'], s);
  assert.deepEqual(says(22, ['heat', { temperature: null }]), [FINE, '22° · good'], 'null is not 0');
});

test('the same in a home with °F', () => {
  assert.equal(indoors('°F', 22, both).room, '72° · target 68–75°'); assert.equal(indoors('°F', 27, cool(25)).home, 'Living room is warm'); assert.equal(indoors('°F', 22, cool(25)).home, 'All rooms are comfortable'); assert.equal(indoors('°F', 19, heat(21)).room, '66° · 4° under the goal 70°');
});
