import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Hours of sun where the plant stands: in the season of the place, and in every drawn home without a file of heights.
let PlantMap;
globalThis.self = globalThis; globalThis.window = globalThis; globalThis.location = new URL('http://localhost/');
globalThis.HTMLElement = class {}; globalThis.customElements = { get() {}, define(n, t) { if (n === 'windowlit-plant-map') PlantMap = t; } }; globalThis.localStorage = { getItem: () => null, setItem() {} };
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), load = (f) => import(new URL(f, www)), json = async (f) => JSON.parse(await readFile(new URL(f, www), 'utf8'));
await load('plants/windowlit-plant-map.js');
const S = await load('plants/plant-sun.js'), K = await load('fn/plant-climate.js'), H = await load('fn/plant-heights.js'), D = await load('plants/plantdata.js'), { buildHouseEverything } = await load('fn/planbuild.js');
const care = await json('plants/care.json'), LAWN = { x0: 0, y0: 0, steg: 1, w: 1, h: 1, a: new Uint8Array(1) }, STOCKHOLM = { lat0: 59.33, lon0: 18.07, rot: 0 };
const hass = (latitude, longitude, more = {}) => ({ states: {}, user: { is_admin: true }, config: { latitude, longitude, elevation: 10, ...more } });
const season = (...at) => K.sunSeason(K.climate(hass(...at))), lawn = (lat, lon) => S.soltimmar(LAWN, { lat0: lat, lon0: lon, rot: 0 }, 0, 0, 2026, season(lat, lon));
const villa = async (more = {}) => ({ ...(await buildHouseEverything(await json('demo_homes/villa-1-storey.json'), { lat: 59.33, lon: 18.07 })), ...more });
const sunAt = (map, x, z, id) => S.soltimmar(map, STOCKHOLM, x, z, 2026, undefined, id).summer;
const plank = (x0, z0, x1, z1, y0, y1) => ({ n: 'thing', d: [{ m: 'wall', p: [x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1, x0, y0, z0, x1, y0, z0, x1, y0, z1, x0, y0, z1].map((v) => v * 100), i: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7] }] });

test('in northern Sweden the hours are the same as before', () => {
  assert.deepEqual(lawn(63.83, 20.26), { summer: 19.8, season: 17.1, perMonth: { 5: 17.7, 6: 19.8, 7: 18.8, 8: 15.8, 9: 13.2 } });
  const far = lawn(65.59, 22.21); assert.deepEqual([far.summer, far.season], [21.2, 17.7]);
  assert.deepEqual(K.sunSeason(K.climate(null)), { summer: 6, months: [5, 6, 7, 8, 9] }, 'without a place');
});
test('the summer month and the growing season are those of the place', () => {
  assert.deepEqual(season(55.6, 13), { summer: 6, months: [4, 5, 6, 7, 8, 9, 10] }); assert.deepEqual(season(37.98, 23.73), { summer: 6, months: [3, 4, 5, 6, 7, 8, 9, 10, 11] });
  assert.deepEqual(season(-37.81, 144.96), { summer: 12, months: [9, 10, 11, 12, 1, 2, 3, 4, 5] }); assert.equal(season(1.35, 103.82).summer, 0); assert.equal(season(1.35, 103.82).months.length, 12);
  assert.equal(lawn(-37.81, 144.96).summer, 14.5, 'Melbourne in December'); assert.equal(lawn(37.98, 23.73).summer, 14.5); assert.ok(Math.abs(lawn(1.35, 103.82).summer - 12) < 0.2);
  for (const at of [[70, 25, { elevation: 2500 }], [64, 20, { elevation: 3000 }], [24, 10]]) { const s = season(...at); assert.ok(s.months.includes(6) && s.months.every((m) => m >= 1 && m <= 12), at.join()); }
});
test('behind the house there is less sun than on the open lawn', async () => {
  const d = await villa({ tree: [] }), map = await S.shadeMap(d), [x0, z0, x1, z1] = d.bodyList[0].box, x = (x0 + x1) / 2;
  const north = sunAt(map, x, z0 - 1), south = sunAt(map, x, z1 + 1), open = sunAt(map, 20, 13); assert.ok(north < south && south < open, [north, south, open].join()); assert.ok(open > 16); assert.ok(north < open - 5, `${north} of ${open}`);
  assert.equal(sunAt(map, -200, -200), S.longestDay(STOCKHOLM, undefined, 2026), 'far outside');
  const turned = S.soltimmar(map, { ...STOCKHOLM, rot: Math.PI }, x, z0 - 1, 2026).summer; assert.ok(turned > north && Math.abs(turned - south) < 1.5, `north is where the drawing says: ${turned}, ${south}`);
});
test('a tree shades what stands north of it but not itself, and the sun comes in under a crown and a carport', async () => {
  const empty = { mark: { level: 0 }, plotBoundary: [[-20, -20], [20, -20], [20, 20], [-20, 20]] }, tree = [{ id: 'V001', type: 'Apple', heightCm: '600', widthCm: '600' }], list = H.plantHeights(empty, { plants: tree, positions: { V001: [0, 0] }, month: 6 });
  const map = await S.shadeMap(empty, list), open = S.longestDay(STOCKHOLM, undefined, 2026); assert.equal(sunAt(map, 0, 0, 'V001'), open); assert.ok(sunAt(map, 0, -4) < open - 2); const under = sunAt(map, 0, 0); assert.ok(under > 0 && under < open - 4, String(under));
  const bush = [{ id: 'V002', type: 'Currant', heightCm: '140', widthCm: '150' }], low = await S.shadeMap(empty, H.plantHeights(empty, { plants: bush, positions: { V002: [0, 0] }, month: 6 })); assert.equal(sunAt(low, 0, 0, 'V002'), open, 'a bush does not shade itself');
  const roof = await S.shadeMap({ ...empty, object: [plank(-3, -3, 3, 3, 2.3, 2.5)] }), box = await S.shadeMap({ ...empty, object: [plank(-3, -3, 3, 3, 0, 2.5), plank(-3, -3, 3, 3, 0, 2.5)] });
  assert.ok(sunAt(roof, 0, 0) > sunAt(box, 0, 0) && sunAt(roof, 0, 0) < open, 'under a roof on posts'); assert.equal(sunAt(box, 0, 0), 0);
});
test('hedges, sheds and the houses of the neighbours give shade', async () => {
  const base = { mark: { level: 0 }, plotBoundary: [[-10, -10], [10, -10], [10, 10], [-10, 10]] }, open = sunAt(await S.shadeMap(base), 0, 0);
  const house = { ...base, surroundings: { neighbours: [{ id: '1', dwelling: true, parts: [[0, 7, 12, 8, 0]] }] } }; const next = await S.shadeMap(house); assert.ok(sunAt(next, 0, 2.5) < open - 4); assert.equal(sunAt(next, 0, -6), open, "the midsummer sun goes over a low house");
  const hedge = H.plantHeights({ ...base, surroundings: { neighbours: [{ id: 1, hedge: [[1.5, -9], [1.5, 9]] }] } }, { month: 6 }), by = sunAt(await S.shadeMap(base, hedge), 0, 0); assert.ok(by < open - 4 && by > open / 2, `morning sun behind the hedge: ${by}`);
  const shed = H.plantHeights(base, { items: { fm_a: { type: 'woodshed', m: [300, 200, 250], x: 0, y: 0, z: 1.7, aimDir: 0 } }, month: 6 }); assert.ok(sunAt(await S.shadeMap(base, shed), 0, 0) < open - 2);
});
test('a flat goes on above and below: only the balcony has sun', async () => {
  const d = await buildHouseEverything(await json('demo_homes/flat-2-rooms.json'), { lat: 59.33, lon: 18.07 }), map = await S.shadeMap(d), b = d.room.find((r) => /balcony/.test(r.id)).box, h = sunAt(map, (b[0] + b[2]) / 2, (b[1] + b[3]) / 2); assert.ok(h > 3 && h < 12, String(h));
});
test('the map is made in short pieces', async () => {
  let asked = 0; await S.shadeMap(await villa(), [], { pause: async () => { asked++; } }); assert.ok(asked > 40);
  const pause = S.breather(0); assert.ok(pause() instanceof Promise); assert.equal(S.breather(1e6)(), null);
});

const card = (h, more = {}) => { const box = {}; return Object.assign(new PlantMap(), { shadowRoot: { querySelector: () => box }, _box: box, isConnected: true, _S: S, _K: K, _D: D, _sk: care, _solCache: {}, _hk: LAWN, _G: { lat0: h.config.latitude, lon0: h.config.longitude, rot: 0 }, _hass: h, _pos: { V001: [0, 0] }, _data: [{ id: 'V001', type: 'Apple' }] }, more); };
test('the card names the month, the longest day of the place and the season', context => {
  context.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-10T11:00:00Z') });
  const says = (...at) => { const v = card(hass(...at)); v._vader(); return v._infoAnalys(v._data[0]) + v._box.innerHTML; };
  assert.match(says(63.83, 20.26), /On a June day<\/dt><dd>19\.8 h direct sun \(of 20 possible\).*Average May–September<\/dt><dd>17\.1 h/s); assert.match(says(65.59, 22.21), /21\.2 h direct sun/);
  const m = says(-37.81, 144.96); assert.match(m, /On a December day<\/dt><dd>14\.5 h direct sun \(of 14\.5 possible\)/); assert.match(m, /Average September–May/); assert.match(m, /sun on a December day/); assert.doesNotMatch(m, /June day|21 possible/);
  const t = says(1.35, 103.82); assert.match(t, /Average over the year<\/dt><dd>1[12](\.\d)? h direct sun \(of 12 possible\)/); assert.match(t, /per day over the year/); assert.doesNotMatch(t, /June day|December day/);
});
test('the Swedish zones are shown in Sweden, and abroad the lowest temperature is enough', () => {
  const says = (h, type) => card(h)._infoAnalys({ id: 'V001', type });
  assert.match(says(hass(63.83, 20.26, { country: 'SE' }), 'Lilac'), /Hardiness<\/dt><dd>Approx\. I–VI/); assert.match(says(hass(63.83, 20.26), 'Lilac'), /Hardiness/);
  for (const h of [hass(-37.81, 144.96), hass(63.83, 20.26, { country: 'FI' }), hass(51.5, 0, { country: 'GB' })]) { const s = says(h, 'Lilac'); assert.doesNotMatch(s, /Hardiness/); assert.match(s, /Survives down to<\/dt><dd>−40/); assert.match(says(h, 'Tomato'), /Hardiness<\/dt><dd>Not hardy/); }
  const zones = Object.entries(care).filter(([k, r]) => k !== '_om' && K.hardinessHere(hass(51.5, 0, { country: 'GB' }), r, null) === null); assert.ok(zones.length >= 27); assert.deepEqual(zones.filter(([, r]) => r.lowest === null).map(([k]) => k), ['Blackberry', 'Bird cherry']);
  for (const [k, r] of Object.entries(care)) if (k !== '_om' && !zones.some(([z]) => z === k)) assert.doesNotMatch(r.zon, /\b[IVX]{2,}\b/, k);
});
test('a drawn home gets its hours when the map is open, again when something has moved, and never after it is closed', async () => {
  const d = await villa({ tree: [] }), h = hass(59.33, 18.07); h.callWS = async () => ({ exists: false, value: null });
  const v = card(h, { _home: d, _hk: null, _drawn: true, _pos: { V001: [3, -6], V002: [20, 13] }, _data: [{ id: 'V001', type: 'Currant' }, { id: 'V002', type: 'Currant' }] });
  assert.equal(v._sol(v._data[0]), null); await v._shade(); const [behind, open] = v._data.map((p) => v._sol(p).summer); assert.ok(behind < open - 5, [behind, open].join());
  const map = v._hk; await v._shade(); assert.equal(v._hk, map, 'nothing has moved'); v._pos = { ...v._pos, V001: [20, 11] }; await v._shade(); assert.notEqual(v._hk, map); assert.ok(v._sol(v._data[0]).summer > behind + 5);
  const now = v._hk; v._pos = { ...v._pos, V001: [3, -6] }; const run = v._shade(); v.disconnectedCallback.call(Object.assign(v, { shadowRoot: { querySelector: () => null, getElementById: () => null }, _gpsStopp() {} })); await run; assert.equal(v._hk, now);
  v._drawn = false; v._shadeT = null; v._shadeSoon(); assert.equal(v._shadeT, null, 'a home with a file of its own keeps it');
});
