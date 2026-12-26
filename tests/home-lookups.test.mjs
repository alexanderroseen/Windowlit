import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Parts of the 3D card that are asked at every change in the home: what belongs to a robot is looked up on its device, and the registry is gone through once, not at every change.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {}, getContext: () => null }), head: { append() {} }, addEventListener() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/', robots = (await import(W + 'robots.js')).default, { mowerDegrees } = await import(W + 'mower.js');
const NOW = '2026-12-26T05:00:00Z', S = (state, attributes = {}) => ({ state, attributes, last_changed: NOW, last_updated: NOW });
function home(looks) {
  const entities = { 'vacuum.robby': { entity_id: 'vacuum.robby', device_id: 'v' }, 'camera.robby_live_map': { entity_id: 'camera.robby_live_map', device_id: 'v' }, 'camera.garden': { entity_id: 'camera.garden', device_id: 'g' }, 'lawn_mower.stig': { entity_id: 'lawn_mower.stig', device_id: 'm' }, 'device_tracker.stig': { entity_id: 'device_tracker.stig', device_id: 'm' }, 'device_tracker.phone': { entity_id: 'device_tracker.phone', device_id: 'p' } };
  return { entities: new Proxy(entities, { ownKeys(t) { looks.n++; return Reflect.ownKeys(t); } }), devices: {}, states: { 'vacuum.robby': S('cleaning'), 'camera.robby_live_map': S('idle', { vacuum_position: { x: 1200, y: 800, a: 90 } }), 'camera.garden': S('idle', { vacuum_position: { x: 1, y: 1 } }), 'lawn_mower.stig': S('mowing'), 'device_tracker.stig': S('home', { latitude: 59.3, longitude: 18.1, gps_accuracy: 2 }), 'device_tracker.phone': S('home', { latitude: 10, longitude: 10 }) } };
}
test('a robot gets the map of its own device, and a mower the place of its own tracker', () => {
  const h = home({ n: 0 }), found = robots.find.call({ k: {} }, h), at = mowerDegrees(h, 'lawn_mower.stig');
  assert.deepEqual(found.map((r) => r.id), ['vacuum.robby', 'lawn_mower.stig']); assert.deepEqual(found[0].mapData.attributes.vacuum_position, { x: 1200, y: 800, a: 90 });
  assert.deepEqual([at.lat, at.lon, at.entity], [59.3, 18.1, 'device_tracker.stig']);
  const { 'camera.robby_live_map': gone, ...states } = h.states; assert.ok(!robots.find.call({ k: {} }, { ...h, states })[0].mapData?.attributes?.vacuum_position, 'never the map of another device');
});
test('a hundred changes go through the registry once', () => {
  const looks = { n: 0 }; let h = home(looks);
  for (let i = 0; i < 100; i++) { h = { ...h, states: { ...h.states, 'sensor.power': S(String(i)) } }; robots.find.call({ k: {} }, h); mowerDegrees(h, 'lawn_mower.stig'); }
  assert.ok(looks.n <= 1, `${looks.n} times`);
  h = { ...h, entities: { ...h.entities, 'device_tracker.stig': { entity_id: 'device_tracker.stig', device_id: 'p' } } }; assert.equal(mowerDegrees(h, 'lawn_mower.stig'), null, 'a new registry is read again');
});
test('who moves in the rooms and what is open on each floor is read without a list of the whole home', () => {
  for (const f of ['home.js', 'floors.js']) assert.doesNotMatch(readFileSync(new URL(W + f, import.meta.url), 'utf8'), /Object\.entries\(\(?h(?: && h\.states\) \|\| \{\}|\.states\))/, f);
});
test('time travel follows what changes: only that is read, nothing is missed, and a history fetched again is compared from the start', async () => {
  const time = (await import(W + 'time.js')).default, at = (s) => new Date(Date.parse(NOW) + s * 1000).toISOString(); let reads = 0;
  const E = (state, s) => { const o = { state, attributes: {}, last_updated: at(s) }; Object.defineProperty(o, 'last_changed', { get() { reads++; return at(s); } }); return o; }, t0 = Date.parse(NOW), list = () => new Map(Array.from({ length: 200 }, (_, i) => ['light.l' + i, [{ t: t0, u: t0, s: 'off' }]]));
  let states = Object.fromEntries([...list().keys()].map((id) => [id, E('off', 0)])); const T = { k: { _config: {}, _data: {} }, follows: true, ver: 0, hist: list(), attr: new Map([['light.l3', [{ t: t0, u: t0, s: 'off', a: {} }]]]), bus: [], busId: () => null }, follow = () => time.follow.call(T, { states });
  follow(); assert.equal(reads, 200); reads = 0; assert.ok(!T.modified);
  states = { ...states, 'light.l3': E('on', 5) }; follow(); assert.ok(reads <= 2, `${reads} read for one change`); assert.deepEqual(T.hist.get('light.l3').at(-1), { t: t0 + 5000, u: t0 + 5000, s: 'on' }); assert.equal(T.attr.get('light.l3').at(-1).s, 'on'); assert.ok(T.modified);
  T.hist = list(); states = { ...states, 'light.l9': E('on', 9) }; follow(); assert.equal(T.hist.get('light.l3').at(-1).s, 'on', 'the change before the new fetch is not lost'); assert.equal(T.hist.get('light.l9').at(-1).s, 'on');
});
