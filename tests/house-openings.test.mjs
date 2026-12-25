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

test('beside the picture its own edge goes on, row by row, never a dark bar', () => {
  const n = 4, d = new Uint8ClampedArray(n * n * 4).fill(255); for (let y = 0; y < n; y++) d.set(y < 2 ? [10, 20, 30] : [90, 80, 70], y * n * 4);
  const s = sideColours(d, n); assert.deepEqual(s.left, [[10, 20, 30], [10, 20, 30], [90, 80, 70], [90, 80, 70]]); assert.deepEqual(s.right[0], [255, 255, 255]);
  const v = edgeBackground(s, { ox: 0.1, oy: 0, w: 0.8, h: 1 }); assert.match(v.image, /,linear-gradient\(180deg,rgb\(10,20,30\) 12\.5%,rgb\(10,20,30\) 37\.5%,rgb\(90,80,70\) 62\.5%,rgb\(90,80,70\) 87\.5%\),linear-gradient\(180deg,rgb\(255,255,255\) 12\.5%/); assert.deepEqual([v.size, v.at], [Array(4).fill('10.2% 100%').join(), '0 0,100% 0,0 0,100% 0']);
  const w = edgeBackground(s, { ox: 0, oy: 0.1, w: 1, h: 0.8 }, 'brightness(0.5)'); assert.match(w.image, /,linear-gradient\(90deg,rgb\(5,10,15\) 12\.5%/); assert.equal(w.size, Array(4).fill('100% 10.2%').join());
  assert.match(v.image, /^linear-gradient\(270deg,rgba\([\d,]+,0\) 0%,/, 'at the seam only the edge itself is seen, further out it melts together'); assert.equal(v.at, '0 0,100% 0,0 0,100% 0');
  const both = edgeBackground(s, { ox: 0.2, oy: 0, w: 0.8, h: 0.9 }); assert.equal(both.size, '20.2% 100%,100% 10.2%,100% 10.2%,20.2% 100%', 'beside and below at once: a strip each, and nothing over the picture'); assert.equal(both.at, '0 0,0 100%,0 100%,0 0');
  assert.equal(edgeBackground(s, { ox: 0, oy: 0, w: 1, h: 1 }), null); d[3] = 0; assert.equal(sideColours(d, n), null); assert.equal(edgeBackground(null, { ox: 0.1, oy: 0, w: 0.8, h: 1 }), null);
});

test('the status row counts the doors of the house only, unless something else is chosen', async () => {
  const { homeStatus: fastStatus } = await import(W + 'home-status.js');
  const row = (c) => fastStatus({ ...home(), entities: { ...home().entities } }, c || {}).find((x) => x.id === 'sakert');
  assert.equal(row().level, 'ok'); const own = row({ openings: ['binary_sensor.freezer'] }); assert.equal(own.level, 'warning'); assert.deepEqual(own.ents, ['binary_sensor.freezer']);
});

test('the sentence and the buttons in the 3D view are about the house: an unlocked car is not an unlocked home', async () => {
  const { statusMode } = await import(W + 'ui/statusrad.js'), { story } = await import(W + 'summary.js');
  const h = { language: 'en', connected: true, entities: { 'device_tracker.car': { device_id: 'c' }, 'lock.car': { device_id: 'c' } }, devices: {}, states: { 'device_tracker.car': { state: 'home', attributes: { friendly_name: 'Car', source_type: 'gps' } }, 'lock.car': { state: 'unlocked', attributes: { friendly_name: 'Car lock' } }, 'lock.front': { state: 'locked', attributes: { friendly_name: 'Front door' } } } };
  const read = (x) => statusMode({ _data: {} }, x, 0).find((c) => c.id === 'read'); assert.equal(read(h).text, 'Locked');
  const mine = { ...h, states: { ...h.states, 'lock.front': { state: 'unlocked', attributes: { friendly_name: 'Front door' } } } }; assert.match(read(mine).text, /1 unlocked/);
  const give = { tot: 2, responding: 2, read: 1, opened: 0, latest: 0 }, item = (o) => ({ keyName: 'l', type: 'read', nameLabel: 'Car', t: new Date().toISOString(), ...o });
  assert.match(story({ poster: [item({ other: true })], give, h }).sentence, /Everything is locked/); assert.equal(story({ poster: [item({})], give, h }).level, 'isOpen');
});

test('"Any door open" is not one more open door, but it is told when it is the only one that knows', async () => {
  const { homeStatus } = await import(W + 'home-status.js'), { statusMode } = await import(W + 'ui/statusrad.js'), { summed } = await import(W + 'house-openings.js');
  const door = (state, name, x = {}) => ({ state, last_changed: new Date(Date.now() - 6e5).toISOString(), attributes: { device_class: 'door', friendly_name: name, ...x } });
  const h = (front, any, x) => ({ language: 'en', connected: true, devices: {}, entities: { 'binary_sensor.any': { platform: 'template' }, 'binary_sensor.front': { platform: 'mqtt', device_id: 'd' } }, states: { 'binary_sensor.front': door(front, 'Front door'), 'binary_sensor.any': door(any, 'Any door open', x) } });
  const row = (x, c) => homeStatus(x, c || {}).find((s) => s.id === 'sakert'), chip = (x) => statusMode({ _data: {}, _doorType: {} }, x, 0).find((s) => s.id === 'isOpen').text;
  assert.deepEqual(row(h('on', 'on')).ents, ['binary_sensor.front']); assert.match(chip(h('on', 'on')), /^1 open/);
  assert.deepEqual(row(h('off', 'on')).ents, ['binary_sensor.any']); assert.match(chip(h('off', 'on')), /^1 open/); assert.equal(chip(h('off', 'off')), 'All closed');
  assert.equal(row(h('on', 'on'), { openings: ['binary_sensor.front', 'binary_sensor.any'] }).ents.length, 2, 'what somebody has chosen always counts');
  assert.deepEqual([...summed({ ...h('on', 'on'), entities: {} }, ['binary_sensor.front', 'binary_sensor.any'])], []); assert.deepEqual([...summed({ ...h('on', 'on', { entity_id: ['binary_sensor.front'] }), entities: {} }, ['binary_sensor.front', 'binary_sensor.any'])], ['binary_sensor.any']);
});

test('nobody is asked where the car, the freezer or a group of doors sits, nor about what the name says; an answer can still be changed', async () => {
  const { whereAsked, doorType } = await import(W + 'door-type.js'), { helpers } = await import(W + 'house-openings.js');
  const h = home(); Object.assign(h.states, { 'binary_sensor.bath': S('off', 'Magnetsensor badrumsfönster', 'door'), 'binary_sensor.terrace': S('off', 'Window door terrace', 'door'), 'binary_sensor.any': S('off', 'Any door', 'door') });
  h.states['binary_sensor.any'].attributes.entity_id = ['binary_sensor.front'];
  const k = { _hass: h, _data: {}, _doorType: { 'binary_sensor.freezer': 'indoor' } }, ids = Object.keys(h.states).filter((e) => e.startsWith('binary_sensor.'));
  assert.deepEqual(whereAsked(k, ids, new Set([...notHouse(h), ...helpers(h)])).sort(), ['binary_sensor.cold', 'binary_sensor.freezer', 'binary_sensor.front', 'binary_sensor.laundry', 'binary_sensor.terrace']);
  assert.equal(doorType(k, 'binary_sensor.bath', 'door'), 'outdoor'); assert.equal(doorType(k, 'binary_sensor.terrace', 'door'), 'unknown');
  k._doorType['binary_sensor.bath'] = 'indoor'; assert.equal(doorType(k, 'binary_sensor.bath', 'door'), 'indoor', 'what somebody has chosen comes first');
});
