import test from 'node:test';
import assert from 'node:assert/strict';

/* The streets are drawn with the neighbourhood, also in a home without a bus route, and never twice. */
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
globalThis.document ??= { hidden: false, addEventListener() {}, removeEventListener() {}, createElement: () => ({ style: {}, getContext: () => ctx }), querySelector: () => null };
const W = '../custom_components/windowlit/www/windowlit/';
const { THREE } = await import(W + 'overview.js'), { default: around } = await import(W + 'fn/surroundings.js'), { default: bus } = await import(W + 'fn/bus.js');
const ROADS = [{ nameLabel: 'Main street', width: 6, p: [[-80, 20], [0, 20], [80, 22]] }, { nameLabel: 'Back street', width: 4, p: [[40, -60], [40, 20]] }, { nameLabel: 'A dot', width: 4, p: [[1, 1]] }];
const HOUSE = { id: 'n1', dwelling: true, parts: [[30, 40, 10, 8, 0]] };
const card = (surroundings) => ({ _scen: new THREE.Scene(), _level: { shadows: true }, _night: 0, _config: {}, _data: { surroundings }, _drawNow() {}, _neighbourVision() {}, _now: () => Date.now(), isAdmin: () => false, dataset: {},
  _ovRow: () => ({ addEventListener() {}, classList: { toggle() {} } }), _ovTakeAway() {} });
const found = (k, name) => { const l = []; k._scen.traverse((o) => { if (o.isMesh && o.name.startsWith(name)) l.push(o); }); return l; };
const begin = (feature, k) => { const f = Object.create(feature); f.start({ card: k }); return f; };
const ROUTE = { route: ROADS[0].p, busStop: ROADS[0].p[1] };

test('a home without a bus route has its streets, in two meshes', () => {
  const k = card({ neighbours: [HOUSE], roads: ROADS }), f = begin(around, k), [street] = found(k, 'omgivning_vag');
  assert.equal(found(k, 'omgivning_vag').length, 1); assert.equal(found(k, 'omgivning_mark').length, 1);
  assert.equal(street.geometry.attributes.position.count, 2 * 5); assert.equal(street.geometry.index.count, 6 * 3, 'the streets do not run into each other');
  const y = street.geometry.attributes.normal; for (let i = 0; i < y.count; i++) assert.ok(y.getY(i) > 0.99, 'lit from above');
  f.stop(); assert.equal(found(k, 'omgivning').length, 0);
});
test('neighbours without streets on the map get neither street nor ground', () => { const k = card({ neighbours: [HOUSE], roads: [] }); begin(around, k); assert.equal(found(k, 'omgivning').length, 0); });
test('with a bus the streets are drawn once, and stay until both are gone', () => {
  for (const order of [[around, bus], [bus, around]]) {
    const k = card({ neighbours: [HOUSE], roads: ROADS, bus: ROUTE }), made = order.map((f) => begin(f, k));
    assert.equal(found(k, 'omgivning_vag').length, 1); assert.equal(found(k, 'omgivning_mark').length, 1);
    made[0].stop(); assert.equal(found(k, 'omgivning_vag').length, 1); made[1].stop(); assert.equal(found(k, 'omgivning').length, 0);
  }
});
test('a bus route without a map draws its own street, and follows when the route is changed', () => {
  const k = card({ bus: ROUTE }), b = begin(bus, k), n = () => found(k, 'omgivning_vag')[0].geometry.attributes.position.count; assert.equal(n(), 6);
  b.assign(null); b.assign({ route: [[0, 0], [10, 0]], hold: 1 }); assert.equal(found(k, 'omgivning_vag').length, 1); assert.equal(n(), 4); b.stop();
});
test('snow colours the streets without a bus', () => {
  const k = card({ neighbours: [HOUSE], roads: ROADS }), f = begin(around, k), c = () => found(k, 'omgivning_vag')[0].material.color.getHex(), dry = c();
  k._snow_on = true; f.instant(); assert.notEqual(c(), dry); k._snow_on = false; f.instant(); assert.equal(c(), dry); f.stop();
});
test('snow colours the street and the ground of a bus without neighbours, at once and with a new picture', () => {
  let drawn = 0; const k = card({ bus: ROUTE }), b = begin(bus, k), c = () => ['omgivning_vag', 'omgivning_mark'].map((n) => found(k, n)[0].material.color.getHex()), dry = c(); k._drawNow = () => { drawn++; };
  k._snow_on = true; b.instant(); const white = c(); assert.ok(white.every((x, i) => x !== dry[i])); assert.equal(drawn, 1); b.instant(); assert.equal(drawn, 1);
  k._snow_on = false; b.instant(); assert.deepEqual(c(), dry); b.stop();
});
test('the neighbourhood is never cut to an island, and its ground ends inside the haze', async () => {
  const { readFile } = await import('node:fs/promises'), W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), scene = await readFile(new URL('fn/scene.js', W), 'utf8'), streets = await readFile(new URL('fn/streets.js', W), 'utf8'), card = await readFile(new URL('windowlit-card.js', W), 'utf8');
  assert.doesNotMatch(scene, /scen_kvarter|new THREE\.Plane\(/, 'no planes that cut the houses nearby');
  const { fogRange } = await import(new URL('fn/scene.js', W)), half = +/const FIELD = (\d+)/.exec(streets)[1], far = +/PerspectiveCamera\(30, 1\.6, 2\.5, (\d+)\)/.exec(card)[1];
  for (const dist of [20, 80, 150, 250]) { const [, end] = fogRange(dist); assert.ok(end < half + dist / 2 && end < far, `${dist} m away the haze is full at ${end} m`); }
});
