import test from 'node:test';
import assert from 'node:assert/strict';
const W = '../custom_components/windowlit/www/windowlit/fn/';
globalThis.self ??= globalThis;
const { notHouse, openingName } = await import(W + 'house-openings.js');
const { lastEvent } = await import(W + 'quick-badges.js');
const { stripHtml, everything, warnEnts } = await import(W + 'quick-warnings.js');
const { sideColours, edgeBackground } = await import(W + 'quick-edge.js');

const NOW = Date.now(), at = (min) => new Date(NOW - min * 6e4).toISOString();
const S = (state, name, dc, min = 90) => ({ state, last_changed: at(min), attributes: { friendly_name: name, ...(dc ? { device_class: dc } : {}) } });
const home = () => ({
  states: {
    'binary_sensor.front': S('off', 'Magnetsensor ytterdörr', 'door'), 'binary_sensor.freezer': S('on', 'Magnetsensor frysen', 'door', 2), 'binary_sensor.box': S('on', 'Magnetsensor postlåda Dörr', 'door', 3),
    'binary_sensor.dish': S('on', 'Dishwasher Door', 'door'), 'binary_sensor.car_fl': S('on', 'XC Left front', 'door', 1), 'lock.car': S('unlocked', 'XC Lock', null, 1), 'sensor.car_km': S('91000', 'XC Odometer', 'distance'),
    'binary_sensor.cold': S('off', 'Magnetsensor kallförråd Dörr', 'door', 5), 'binary_sensor.laundry': S('off', 'Magnetsensor tvättstugedörren', 'door'), 'lock.front': S('locked', 'Front door'), 'cover.garage': S('closed', 'Garage', 'garage'),
  },
  entities: { 'binary_sensor.car_fl': { device_id: 'car' }, 'lock.car': { device_id: 'car' }, 'sensor.car_km': { device_id: 'car' }, 'lock.front': { device_id: 'l' } }, devices: { car: { name: 'XC' }, l: { name: 'Lock' } },
});

test('the car, the freezer, the dishwasher and the letter box are not doors of the house; the store room and the laundry are', () => {
  assert.deepEqual([...notHouse(home())].sort(), ['binary_sensor.box', 'binary_sensor.car_fl', 'binary_sensor.dish', 'binary_sensor.freezer', 'lock.car']);
});
test('a home without a registry, and one whose states come later', () => {
  assert.equal(notHouse(null).size, 0); const h = home(); assert.equal(notHouse({ states: {}, entities: h.entities, devices: h.devices }).size, 0); assert.ok(notHouse(h).has('lock.car'));
  delete h.entities; assert.ok(!notHouse(h).has('lock.car'));
});
test('a door is called by its name, not by its sensor', () => {
  const h = home(), n = (e) => openingName(h, e);
  assert.equal(n('binary_sensor.freezer'), 'Frysen'); assert.equal(n('binary_sensor.cold'), 'Kallförråd'); assert.equal(n('binary_sensor.front'), 'Ytterdörr'); assert.equal(n('cover.garage'), 'Garage'); assert.equal(n('lock.front'), 'Front door'); assert.equal(n('binary_sensor.dish'), 'Dishwasher Door');
});
test('the latest event is about the house: neither the car a minute ago nor the freezer', () => assert.match(lastEvent(home(), NOW).text, /^Kallförråd was closed/));
test('a helper that sums up the doors is not an event of its own', () => {
  const h = home(); h.states['binary_sensor.any'] = S('on', 'Any door', 'opening', 1); assert.match(lastEvent(h, NOW).text, /^Any door/);
  h.entities['binary_sensor.any'] = { platform: 'template' }; assert.match(lastEvent(h, NOW).text, /^Kallförråd/);
});

const open = { id: 'sakert', level: 'warning', ents: ['lock.front', 'binary_sensor.front', 'cover.garage'], text: 'x' }, flat = { id: 'need', level: 'warning', minor: true, ents: ['sensor.car_km'], text: '1 battery' }, smoke = { id: 'need', level: 'alarm', ents: ['binary_sensor.dish'], text: 'Alarm: smoke' };
const shown = (s) => s.replace(/<svg[^]*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
test('one line: what matters most first, the rest counted', () => {
  const h = home(); h.states['lock.front'].state = 'unlocked'; h.states['cover.garage'].state = 'open'; h.states['binary_sensor.front'].state = 'on';
  assert.equal(shown(stripHtml(h, [flat, open])), '|Front door unlocked|+ 3 more|'); assert.equal(shown(stripHtml(h, [open, smoke])), '|Alarm: smoke|+ 3 more|');
  assert.equal(shown(stripHtml(h, [{ ...open, ents: ['cover.garage'] }])), '|Garage open|'); assert.equal(stripHtml(h, []), '');
  assert.deepEqual(warnEnts(h, everything(h, [flat, open])), ['lock.front', 'binary_sensor.front', 'cover.garage', 'sensor.car_km']); assert.equal(everything(h, [open, smoke]).level, 'alarm');
});

test('beside the picture lies its own edge colour, never a dark bar', () => {
  const n = 4, d = new Uint8ClampedArray(n * n * 4).fill(255); for (let y = 0; y < n; y++) d.set([10, 20, 30], y * n * 4);
  const s = sideColours(d, n); assert.deepEqual(s.left, [10, 20, 30]); assert.deepEqual(s.right, [255, 255, 255]);
  assert.equal(edgeBackground(s, { ox: 0.1, oy: 0, w: 0.8, h: 1 }), 'linear-gradient(90deg,rgb(10,20,30) 50%,rgb(255,255,255) 50%)'); assert.match(edgeBackground(s, { ox: 0, oy: 0.1, w: 1, h: 0.8 }, 'brightness(0.5)'), /^linear-gradient\(rgb\(/);
  assert.equal(edgeBackground(s, { ox: 0, oy: 0, w: 1, h: 1 }), ''); d[3] = 0; assert.equal(sideColours(d, n), null); assert.equal(edgeBackground(null, { ox: 0.1, oy: 0, w: 0.8, h: 1 }), '');
});

test('the status row counts the doors of the house only, unless something else is chosen', async () => {
  const { homeStatus: fastStatus } = await import(W + 'home-status.js');
  const row = (c) => fastStatus({ ...home(), entities: { ...home().entities } }, c || {}).find((x) => x.id === 'sakert');
  assert.equal(row().level, 'ok'); const own = row({ openings: ['binary_sensor.freezer'] }); assert.equal(own.level, 'warning'); assert.deepEqual(own.ents, ['binary_sensor.freezer']);
});
