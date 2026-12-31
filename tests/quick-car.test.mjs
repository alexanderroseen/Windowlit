import test from 'node:test';
import assert from 'node:assert/strict';
const { placesOf, bodyOf, shareOf, within, cutPixels, carAt, carReads, carLayers } = await import('../custom_components/windowlit/www/windowlit/fn/quick-car.js');
const garage = { at: 'garage', room: 'garage', place: 'device_tracker.car', choice: 'input_select.car', value: 'Garage' }, out = { ...garage, at: 'out', room: '' }, cars = [garage, out];
const h = (place, choice) => ({ states: { ...(place ? { 'device_tracker.car': { state: place } } : {}), ...(choice ? { 'input_select.car': { state: choice } } : {}) } }), at = (...a) => (carAt(h(...a), cars) || {}).at;

test('the car is shown where it stands, and never when it is away or nobody knows', () => {
  assert.equal(at('home', 'Garage'), 'garage'); assert.equal(at('home', 'Drive'), 'out'); assert.equal(at('home'), 'out');
  for (const s of ['not_home', 'unavailable', 'unknown', undefined]) assert.equal(at(s, 'Garage'), undefined, String(s));
  assert.equal(carAt(h('home', 'Garage'), undefined), null, 'pictures from before the car had one'); assert.equal(carAt(h('home', 'Garage'), [out]), null, 'not seen where it stands: not drawn somewhere else');
  assert.deepEqual(carReads([garage]), ['device_tracker.car', 'input_select.car']);
});

test('a home that does not say whether the car is at home has no picture of it, and one without a choice only has it outside', () => {
  const g = { children: [1] }, box = () => ({ min: { x: 1, y: 0, z: 1 }, max: { x: 3, y: 1.5, z: 5 } }), k = (entityList) => ({ _carG: g, _carU: g, _data: { entityList, room: [{ id: 'garage', box: [0, 0, 6, 6] }] } });
  assert.deepEqual(placesOf(k({}), box), []); assert.deepEqual(placesOf(k({ car_place: 'device_tracker.car' }), box).map((c) => c.at), ['out']);
  assert.deepEqual(placesOf(k({ car_place: 'a', car_choice: 'b', car_garage_value: 'c' }), box).map((c) => [c.at, c.room]), [['garage', 'garage'], ['out', 'garage']]);
  assert.deepEqual(placesOf({ ...k({ car_place: 'a' }), _carU: { children: [] } }, box), []);
});

test('the car is cut out with its shadow, also where it has the colour of the floor', () => {
  const px = (...l) => Uint8ClampedArray.from(l.flatMap((v) => [].concat(v).length === 3 ? [...v, 255] : [v, v, v, 255])), floor = px(100, 100, 100, 100), painted = px([200, 0, 200], [200, 0, 200], 100, 100), having = px(30, 100, 80, 101);
  const body = bodyOf(painted, floor); assert.equal(shareOf(body), 0.5); cutPixels(having, floor, body, 4);
  assert.deepEqual([3, 7, 11, 15].map((i) => having[i]), [255, 255, 255, 0]); assert.deepEqual([...having.slice(4, 7)], [100, 100, 100]); assert.deepEqual([...having.slice(12, 15)], [0, 0, 0]);
});

test('what differs far from the car is not part of its picture', () => {
  const row = (f) => Uint8ClampedArray.from(Array.from({ length: 40 }, (_, i) => [f(i), f(i), f(i), 255]).flat()), floor = row(() => 100), body = bodyOf(row((i) => (i >= 10 && i < 20 ? 200 : 100)), floor);
  const h = cutPixels(row((i) => (i >= 10 && i < 22 ? 40 : i === 35 ? 250 : 100)), floor, body, 40), alpha = (i) => h[i * 4 + 3]; assert.equal(alpha(12), 255); assert.ok(alpha(20) > 0, 'the shadow beside it'); assert.equal(alpha(35), 0, 'a lamp at the other end');
});

test('lights that twinkle elsewhere between two pictures are not taken for the car', () => {
  const body = within(Float32Array.from({ length: 40 }, (_, i) => (i === 3 || i === 25 || i === 38 ? 1 : 0)), 10, [0.4, 0.4, 0.7, 0.8]);
  assert.deepEqual([...body].map((v, i) => (v ? i : -1)).filter((i) => i >= 0), [25]); assert.equal(shareOf(body), 1 / 40);
});

test('by day, in the dark and in a lit garage it has the light of the picture', () => {
  const L = (mode, evening, turnedOn, level) => ({ mode, evening, room: [{ id: 'garage', turnedOn, level }] }), keys = (l, c = garage, has) => carLayers(c, 'p', l, has).map((x) => x[1]);
  assert.deepEqual(keys(L('day', false)), ['p-car-garage-dag']); assert.match(carLayers(garage, 'p', L('dusk', false))[0][3], /brightness/);
  assert.deepEqual(keys(L('evening', true, false)), ['p-car-garage-kvall-av']); assert.deepEqual(keys(L('evening', true, true, 50)), ['p-car-garage-kvall-av', 'p-car-garage-kvall-pa']);
  assert.equal(carLayers(garage, 'p', L('evening', true, true, 100))[1][2], '1.00'); assert.deepEqual(keys(L('evening', true, true), out), ['p-car-out-kvall-av']);
  assert.deepEqual(carLayers(null, 'p', L('day')), []); assert.deepEqual(keys(L('day', false), garage, () => false), []);
});

test('a car in a lit room has the light of the lamps that are lit, not of every lamp in the room', async () => {
  const { maskCss } = await import('../custom_components/windowlit/www/windowlit/fn/quick-lamp-sheet.js');
  const ring = [[[0.2, 0.2], [0.8, 0.2]], [[0.8, 0.2], [0.8, 0.8]], [[0.8, 0.8], [0.2, 0.8]], [[0.2, 0.8], [0.2, 0.2]]], room = { id: 'garage', turnedOn: true, level: 100, box: [0.18, 0.18, 0.82, 0.82], poly: '0.18,0.18 0.82,0.18 0.82,0.82 0.18,0.82', lights: ['light.strip', 'light.ceiling'], lamps: [{ entity: 'light.strip', xy: [0.5, 0.5], line: ring }, { entity: 'light.ceiling', xy: [0.55, 0.45] }] };
  const at = (strip, ceiling) => ({ states: { 'light.strip': { state: strip, attributes: { brightness: 255 } }, 'light.ceiling': { state: ceiling, attributes: { brightness: 255 } } } }), css = (h) => carLayers({ at: 'garage', room: 'garage' }, 'p', { mode: 'evening', evening: true, room: [room] }, () => true, (r) => maskCss(h, r, 1, null))[1][3];
  const strip = css(at('on', 'off')); assert.match(strip, /^-webkit-mask-image:url\('data:image\/svg/); assert.doesNotMatch(strip, /radial-gradient|clip-path|null/); assert.match(strip, /rgba\(0,0,0,0\.35\)/, 'a strip round the ceiling lights all of the room a little');
  assert.equal([...decodeURIComponent(strip.split(';mask-image')[0]).matchAll(/<path /g)].length, 1, 'every side reaches as far');
  assert.match(css(at('off', 'on')), /radial-gradient/); assert.equal(css(at('on', 'on')), '', 'with every lamp on it is the picture as it is');
});
