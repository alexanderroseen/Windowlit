import test from 'node:test';
import assert from 'node:assert/strict';
process.env.TZ = 'Europe/Stockholm';                   // the clocks change on 29 March and 25 October 2026
globalThis.self ??= globalThis;
const FN = '../custom_components/windowlit/www/windowlit/fn/';
const { roomDay, roomSources, dayOf } = await import(FN + 'room-day.js');
const { litNote, lampPower } = await import(FN + 'summary.js');
const { default: time, packRows } = await import(FN + 'time.js');

const MIN = 60e3, H = 60 * MIN;
const clock = (day, h = 0, m = 0, month = 11) => new Date(2026, month, day, h, m).getTime();
const { from: D0, to: D1 } = dayOf(clock(20, 12)), at = (h, m = 0) => clock(20, h, m), LATER = clock(22, 12);
const log = (...l) => l.map(([t, s], i) => ({ t, s, ...(i === 0 && t <= D0 ? { start: true } : {}) }));
const src = (x = {}) => ({ lights: [], motion: [], openings: [], temperature: null, power: null, ...x });
const thing = (entity, on = null, changed = null, more = {}) => ({ entity, name: entity, on, changed, ...more });
const A = 'light.a', B = 'light.b', M = 'binary_sensor.motion', W = 'binary_sensor.window', T = 'sensor.temp';

// ---------- rows ----------
test('rows: as few as possible, and never two on top of each other', () => {
  assert.deepEqual(packRows([]), { row: [], rows: 0 });
  assert.deepEqual(packRows([[0, 5], [5, 9], [9, 12]]), { row: [0, 0, 0], rows: 1 });
  assert.deepEqual(packRows([[6, 9], [0, 10], [2, 5]]), { row: [1, 0, 1], rows: 2 });
  let seed = 7; const rnd = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let k = 0; k < 200; k++) {
    const p = Array.from({ length: 30 }, () => { const a = rnd(200); return [a, a + 1 + rnd(40)]; }), { row, rows } = packRows(p);
    for (let i = 0; i < 30; i++) for (let j = 0; j < i; j++) if (row[i] === row[j]) assert.ok(p[i][1] <= p[j][0] || p[j][1] <= p[i][0]);
    assert.equal(rows, Math.max(...p.map(([a]) => p.filter((q) => q[0] <= a && q[1] > a).length)));
  }
});
function drawn(events) {
  const t = Object.assign(Object.create(time), { events, from: D0, to: D1, modeKey: 'day', t: null, el: { saver: { innerHTML: '', querySelectorAll: () => [] } } });
  t.drawSaver();
  return [...t.el.saver.innerHTML.matchAll(/<svg viewBox="0 0 1000 (\d+)"([^>]*)>(.*?)<\/svg>/g)].map((s) => ({ high: Number(s[1]), style: s[2],
    rects: [...s[3].matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)].map((r) => r.slice(1).map(Number)) }));
}
test('the tracks: events at the same time are drawn under each other, the rest as before', t => {
  t.mock.timers.enable({ apis: ['Date'], now: LATER });
  const door = (a, b) => ({ saver: 'opening', t: a, end: b, text: '' });
  const [one] = drawn([door(at(1), at(2)), door(at(3), at(4))]);
  assert.equal(one.high, 12); assert.doesNotMatch(one.style, /height/); assert.deepEqual(one.rects.map((r) => [r[1], r[3]]), [[1, 10], [1, 10]]);
  const [two] = drawn([door(at(1), at(5)), door(at(3), null), door(at(6), at(7)), { saver: 'opening', t: at(4), text: '' }]);
  assert.equal(two.high, 22); assert.match(two.style, /height:22px/);
  for (const a of two.rects) { assert.ok(a[1] + a[3] <= two.high); for (const b of two.rects) if (a !== b && a[1] === b[1]) assert.ok(a[0] + a[2] <= b[0] + 0.11 || b[0] + b[2] <= a[0] + 0.11); }
});
test('the tracks: points a minute apart do not cover each other, and one at the very end is seen', t => {
  t.mock.timers.enable({ apis: ['Date'], now: LATER });
  const [s] = drawn([{ saver: 'motion', t: at(5), text: '' }, { saver: 'motion', t: at(5, 1), text: '' }, { saver: 'motion', t: D1, text: '' }]);
  assert.equal(new Set(s.rects.slice(0, 2).map((r) => r[1])).size, 2);
  for (const r of s.rects) assert.ok(r[0] + r[2] <= 1000);
});
test('the weather keeps its own heights', () => {
  const [s] = drawn([{ saver: 'weather', t: at(1), end: at(5), y: 4, h: 7 }, { saver: 'weather', t: at(2), end: at(3), y: 8, h: 3 }]);
  assert.equal(s.high, 12); assert.deepEqual(s.rects.map((r) => [r[1], r[3]]), [[4, 7], [8, 3]]);
});

// ---------- the day ----------
test('a whole day: visits, light, temperature and windows', () => {
  const hist = new Map([[A, log([D0, 'off'], [at(7), 'on'], [at(9), 'off'])], [B, log([D0, 'off'], [at(8), 'on'], [at(10), 'off'])],
    [M, log([D0, 'off'], [at(7), 'on'], [at(7, 1), 'off'], [at(7, 6), 'on'], [at(7, 7), 'off'], [at(18), 'on'], [at(18, 2), 'off'])],
    [W, log([D0, 'off'], [at(12), 'on'], [at(12, 30), 'off'])], [T, log([D0, '20.5'], [at(6), '19.1'], [at(15), '22.4'], [at(20), '21'])]]);
  const d = roomDay(hist, src({ lights: [thing(A), thing(B)], motion: [thing(M)], openings: [thing(W, null, null, { kind: 'window' })], temperature: { entity: T, unit: '°C' } }), D0, D1, LATER);
  assert.equal(d.lights.ms, 3 * H); assert.equal(d.lights.atLeast, false); assert.deepEqual(d.lights.lamps.map((x) => x.ms), [2 * H, 2 * H]);
  assert.deepEqual(d.used.periods.map((p) => [p.from, p.to]), [[at(7), at(7, 7)], [at(18), at(18, 2)]]); assert.equal(d.used.first, at(7)); assert.equal(d.used.last, at(18, 2));
  assert.deepEqual([d.temperature.low, d.temperature.high], [{ value: 19.1, at: at(6) }, { value: 22.4, at: at(15) }]);
  assert.equal(d.openings[0].ms, 30 * MIN); assert.equal(d.openings[0].kind, 'window');
  assert.deepEqual(d.missing, { ms: 0, allMs: 0, sources: [] }); assert.equal(d.live, false); assert.equal(d.lights.watts, null);
});
test('midnight: what went on before and after is cut, and said to have gone on', () => {
  const hist = { [A]: log([D0 - 2 * H, 'on'], [at(1), 'off'], [at(23), 'on'], [D1 + H, 'off']) };
  const { lights: l } = roomDay(hist, src({ lights: [thing(A)] }), D0, D1, LATER);
  assert.equal(l.ms, 2 * H); assert.deepEqual(l.periods.map((p) => [p.before, p.after]), [[true, false], [false, true]]);
});
test('the days when the clocks change are 23 and 25 hours', () => {
  for (const [day, month, hours] of [[29, 2, 23], [25, 9, 25]]) {
    const { from, to } = dayOf(clock(day, 12, 0, month)); assert.equal(to - from, hours * H);
    const hist = { [A]: [{ t: from, s: 'on', start: true }], [T]: [{ t: from, s: '20', start: true }] };
    const d = roomDay(hist, src({ lights: [thing(A)], temperature: { entity: T, unit: '°C' } }), from, to, to + H);
    assert.equal(d.lights.ms, hours * H); assert.equal(d.missing.ms, 0);
    const night = roomDay({ [A]: [{ t: from, s: 'off', start: true }, { t: clock(day, 1, 0, month), s: 'on' }, { t: clock(day, 4, 0, month), s: 'off' }] }, src({ lights: [thing(A)] }), from, to, to + H);
    assert.equal(night.lights.ms, (hours - 21) * H);
  }
});
test('going on right now: counted until now, not until midnight', () => {
  const now = at(15), hist = { [A]: log([D0, 'off'], [at(13), 'on']), [W]: log([D0, 'off'], [at(14, 30), 'on']) };
  const d = roomDay(hist, src({ lights: [thing(A, true, at(13))], openings: [thing(W, true, at(14, 30), { kind: 'door' })], power: { watts: 12 } }), D0, D1, now);
  assert.equal(d.to, now); assert.equal(d.live, true); assert.equal(d.lights.ms, 2 * H); assert.equal(d.lights.watts, 12);
  assert.deepEqual([d.lights.since, d.lights.sinceKnown, d.lights.on], [at(13), true, 1]); assert.equal(d.openings[0].ms, 30 * MIN); assert.equal(d.openings[0].since, at(14, 30));
  assert.equal(d.lights.periods[0].after, true);
});
test('since when: a restart does not start it over, and what began before the history is not given a false time', () => {
  const now = at(15), since = (list, changed) => { const { lights: l } = roomDay({ [A]: list }, src({ lights: [thing(A, true, changed)] }), D0, D1, now); return [l.since, l.sinceKnown]; };
  assert.deepEqual(since(log([D0, 'off'], [at(13), 'on'], [at(14), 'unavailable'], [at(14, 1), 'on']), at(14, 1)), [at(13), true]);
  assert.deepEqual(since(log([D0, 'on']), D0 - 5 * H), [D0 - 5 * H, true]);
  assert.deepEqual(since(log([D0, 'on'], [at(14), 'unavailable'], [at(14, 1), 'on']), at(14, 1)), [D0, false]);
  assert.deepEqual(since(log([D0, 'off'], [at(9), 'unavailable'], [at(12), 'on']), at(12)), [at(12), false]);
  assert.deepEqual(since(log([D0, 'off'], [at(13), 'on']), at(14)), [at(14), true]);   // changed after the history was fetched
});
test('holes: never zero when nobody knows, and at least when something was seen', () => {
  const one = (...l) => roomDay({ [A]: log(...l) }, src({ lights: [thing(A)] }), D0, D1, LATER);
  const quiet = one([D0, 'off'], [at(10), 'unavailable'], [at(12), 'off']);
  assert.equal(quiet.lights.ms, null); assert.equal(quiet.lights.missingMs, 2 * H); assert.equal(quiet.missing.ms, 2 * H); assert.equal(quiet.missing.allMs, 2 * H);
  const seen = one([D0, 'off'], [at(5), 'on'], [at(6), 'off'], [at(10), 'unknown'], [at(12), 'off']);
  assert.deepEqual([seen.lights.ms, seen.lights.atLeast], [H, true]);
  assert.equal(one([D0, 'off']).lights.ms, 0);
  assert.equal(one([D0, 'off'], [at(10), 'unavailable'], [at(10, 2), 'off']).lights.ms, 0);   // a restart
  assert.equal(one([at(6), 'off']).lights.missingMs, 6 * H);   // the history begins in the middle of the day
});
test('holes: one lamp that is silent does not hide the others, and an empty history knows nothing', () => {
  const room = src({ lights: [thing(A), thing(B)], motion: [thing(M)], openings: [thing(W, null, null, { kind: 'door' })], temperature: { entity: T, unit: '°C' } });
  const d = roomDay({ [A]: log([D0, 'off'], [at(5), 'on'], [at(6), 'off']) }, room, D0, D1, LATER);
  assert.deepEqual([d.lights.ms, d.lights.atLeast, d.lights.lamps[1].ms], [H, true, null]);
  assert.equal(d.missing.ms, 24 * H); assert.equal(d.missing.allMs, 0); assert.equal(d.missing.sources.length, 4);
  for (const nothing of [null, undefined, {}, new Map()]) {
    const e = roomDay(nothing, room, D0, D1, LATER);
    assert.deepEqual([e.used.ms, e.used.first, e.lights.ms, e.openings[0].ms, e.temperature.low, e.temperature.high, e.missing.allMs], [null, null, null, null, null, null, 24 * H]);
  }
});
test('holes in the temperature: only values that were measured count', () => {
  const d = roomDay({ [T]: log([D0, 'unavailable'], [at(3), '18'], [at(5), ''], [at(9), '20'], [at(12), 'unknown'], [at(12, 1), '20.2']) }, src({ temperature: { entity: T, unit: '°C' } }), D0, D1, LATER);
  assert.deepEqual([d.temperature.low.value, d.temperature.high.value, d.temperature.missingMs], [18, 20.2, 7 * H]);
});
test('a room without sensors, no room, and a day that has not come', () => {
  for (const room of [src(), null, undefined]) {
    const d = roomDay({}, room, D0, D1, LATER);
    assert.deepEqual([d.used, d.lights, d.temperature, d.openings, d.missing], [null, null, null, [], { ms: null, allMs: null, sources: [] }]);
  }
  const d = roomDay({ [A]: log([D0, 'on']) }, src({ lights: [thing(A, true, D0)] }), D0, D1, D0 - H);
  assert.equal(d.lights.ms, null); assert.equal(d.missing.ms, null); assert.equal(d.live, false);
});

// ---------- from Home Assistant ----------
function home(things) {
  const states = {}, entities = {};
  for (const [id, state, attributes = {}, reg = {}] of things) { states[id] = { entity_id: id, state, attributes, last_changed: new Date(at(13)).toISOString() }; entities[id] = { entity_id: id, area_id: 'a1', ...reg }; }
  return { language: 'en', states, entities, devices: {}, areas: { a1: { area_id: 'a1', name: 'Study' } }, config: { unit_system: { temperature: '°C' } } };
}
const W1 = { device_class: 'power', unit_of_measurement: 'W' };
test('the sensors of a room: found through its area, and never people or their phones', () => {
  const h = home([[A, 'on'], [M, 'off', { device_class: 'motion' }], [W, 'on', { device_class: 'window' }], [T, '21', { device_class: 'temperature', unit_of_measurement: '°C' }],
    ['person.robin', 'home'], ['device_tracker.phone', 'home', {}, { device_id: 'p' }], ['binary_sensor.phone', 'on', { device_class: 'presence' }, { device_id: 'p' }], ['light.elsewhere', 'on', {}, { area_id: 'a2' }]]);
  const r = roomSources(h, 'a1');
  assert.deepEqual([r.lights, r.motion, r.openings].map((l) => l.map((x) => x.entity)), [[A], [M], [W]]); assert.equal(r.temperature.entity, T); assert.equal(r.openings[0].kind, 'window');
  assert.doesNotMatch(JSON.stringify(roomDay({ 'person.robin': log([D0, 'home']) }, r, D0, D1, at(15))), /robin|phone/);
  assert.deepEqual(roomSources(h, 'nowhere'), src({ power: { watts: null, measured: 0, of: 0, sensors: [] } }));
});
test('watts: the own sensors of the lit lamps, all or nothing, each one once', () => {
  const d = (device_id, more = {}) => ({ device_id, ...more }), of = (l, ids) => lampPower(home(l), ids).watts;
  assert.equal(of([[A, 'on', {}, d('1')], ['sensor.a_power', '7', W1, d('1')], [B, 'on', {}, d('2')], ['sensor.b_power', '0.01', { ...W1, unit_of_measurement: 'kW' }, d('2')]], [A, B]), 17);
  assert.equal(of([[A, 'on', {}, d('1')], [B, 'on', {}, d('1')], ['sensor.x', '9', W1, d('1')]], [A, B]), 9);        // two lamps on one sensor
  assert.equal(of([[A, 'on', {}, d('1')], ['sensor.a_power', '7', W1, d('1')], [B, 'on']], [A, B]), null);           // one is not measured
  assert.equal(of([[A, 'on', {}, d('1')], ['sensor.a_power', '7', W1, d('1')], [B, 'off']], [A, B]), 7);             // off needs no sensor
  assert.equal(of([[A, 'on', {}, d('1')], ['sensor.a_power', 'unavailable', W1, d('1')]], [A]), null);
  assert.equal(of([[A, 'on', {}, d('1')], ['switch.plug', 'on', {}, d('1')], ['sensor.plug', '900', W1, d('1')]], [A]), null);   // the indicator on a plug
  assert.equal(of([[A, 'on', {}, d('1')], ['switch.plug', 'on', {}, d('1', { hidden: true })], ['sensor.plug', '9', W1, d('1')]], [A]), 9);   // a plug made into a lamp
  assert.equal(of([[A, 'on', {}, d('1')], [B, 'on', {}, d('1')], ['sensor.a_power', '3', W1, d('1')], ['sensor.b_power', '4', W1, d('1')], ['sensor.total', '7', W1, d('1')]], [A, B]), 7);
  assert.equal(of([['light.group', 'on', { entity_id: [A, B] }], [A, 'on', {}, d('1')], ['sensor.a_power', '7', W1, d('1')], [B, 'off']], ['light.group', A]), 7);
  assert.equal(of([], []), null);
});
test('the note at a lit room: the lamps, not everything that is plugged in there', () => {
  const h = home([[A, 'on', {}, { device_id: '1' }], ['sensor.a_power', '7', W1, { device_id: '1' }], [B, 'on']]);
  assert.match(litNote(h, [h.states[A]], 1207, at(15)), /^since 13:00 · 7 W$/);
  assert.equal(litNote(h, [h.states[A], h.states[B], undefined], 1207, at(15)), 'since 13:00');
  assert.equal(litNote({ ...h, timeTravel: at(14) }, [h.states[A]], 1207, at(15)), 'since 13:00');
});
