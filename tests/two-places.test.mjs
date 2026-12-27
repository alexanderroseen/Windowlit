/* A thing with two places, and what tells which: both places, no answer, guests, two cars, the cars of the house file, and the panel where it is set. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.matchMedia ??= () => ({ matches: true, addEventListener() {} }); globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), K = await import(W + 'fn/kit.js'), { TYPES, layerOn, normLayer, validItems, understood, canStandInTwo } = K;
await K.types(json); await K.templates({ fm_a: { type: 'suvCar' }, fm_b: { type: 'fridge' }, fm_c: { type: 'boatOnTrailer' } });
const P = await import(W + 'fn/two-places.js'), F = await import(W + 'fn/two-places-form.js'), { default: movable } = await import(W + 'fn/movable.js'), thing = await import(W + 'fn/movable-thing.js');
const { default: furnish } = await import(W + 'fn/furnish-module.js'), { buildItems } = await import(W + 'fn/planbygge-items.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];

const ROOM = { id: 'garage', nameLabel: 'Garage', floor: 'golv_garage', box: [10, 0, 16, 6], windowPane: [], light: [] };
const floor = { n: 'golv_garage', d: [{ m: 'white', p: [1000, 0, 0, 1600, 0, 0, 1600, 0, 600, 1000, 0, 600], i: [0, 1, 2, 0, 2, 3] }] };
const car = (more = {}) => ({ type: 'car', nameLabel: 'The car', x: 2, z: 3, y: 0, aimDir: 0, m: TYPES.car.m.slice(), f: TYPES.car.f.slice(), second: { x: 13, z: 3, y: 0, aimDir: 90, ent: 'binary_sensor.garage', when: 'closed' }, ...more });
const say = (entity_id, state, attributes = {}) => ({ [entity_id]: { entity_id, state, attributes } });
/* The scene of the card itself, up to where the ground and the lamps are added. */
function home(layer, own = null) {
  const data = own || { ceilHeight: 2.5, room: [ROOM], roomGroups: [], hooks: { lampObject: {} }, snow: {}, openings: [], entityList: { garageDoor: {} }, material: { white: { c: '#ffffff' } }, groups: { roof: [], wall: [] }, object: [floor], outdoorLamps: [] };
  const { d } = layerOn(data, layer), k = Object.create(Card.prototype), stop = new Error('built'); let drawn = 0;
  Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [], _fmStorage: layer, _data: d, _hass: { states: {} }, _config: {} });
  Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _poleVision: { value() {} }, _drawNow: { value: () => { drawn++; } } });
  assert.throws(() => k._buildScen(d), (e) => e === stop);
  const m = Object.assign(Object.create(movable), { k }), first = Object.keys(layer)[0];
  const box = (id = first) => { const b = new THREE.Box3(); for (const q of k._meshPerName[id] || []) if (q.visible) { q.updateMatrix(); const g = q.geometry.clone().applyMatrix4(q.matrix); g.computeBoundingBox(); b.union(g.boundingBox); } return b; };
  const at = (id) => { const b = box(id); return b.isEmpty() ? null : [Math.round((b.min.x + b.max.x) * 5) / 10, Math.round((b.min.z + b.max.z) * 5) / 10]; };
  return { k, d, box, at, drawn: () => drawn, now: async (states, more = {}) => { k._hass = { states, ...more }; m.update(); for (let i = 0; i < 4; i++) await new Promise((ok) => setTimeout(ok)); }, meshes: (id = first) => k._meshPerName[id] };
}
const near = (a, b, text) => assert.ok(a && Math.hypot(a[0] - b[0], a[1] - b[1]) <= 0.16, `${text || ''} ${a} is not ${b}`);   // the front and the back of a car are not alike

test('the car stands in the one place or in the other, never in both, and is the same meshes', async () => {
  const h = home({ fm_car00001: car() }), meshes = h.meshes().slice(), size = h.box().getSize(new THREE.Vector3()); near(h.at(), [2, 3], 'as built');
  await h.now(say('binary_sensor.garage', 'on')); near(h.at(), [2, 3], 'the first place'); const still = h.drawn();
  await h.now(say('binary_sensor.garage', 'off')); near(h.at(), [13, 3], 'the second place'); assert.ok(h.drawn() > still);
  assert.deepEqual(h.meshes(), meshes, 'no more meshes than before'); assert.equal(h.k._data.object.filter((o) => o.n === 'fm_car00001').length, 1);
  const turned = h.box().getSize(new THREE.Vector3()); assert.ok(Math.abs(turned.x - size.z) < 0.01 && Math.abs(turned.z - size.x) < 0.01 && Math.abs(turned.y - size.y) < 0.01, 'turned a quarter, and as large as before');
  const n = h.drawn(); await h.now(say('binary_sensor.garage', 'off')); assert.equal(h.drawn(), n, 'nothing is drawn when nothing changed');
  await h.now(say('binary_sensor.garage', 'on')); near(h.at(), [2, 3], 'back again'); assert.ok(Math.abs(h.box().getSize(new THREE.Vector3()).x - size.x) < 1e-6);
});
test('no answer: the first place', async () => {
  for (const s of [{}, say('binary_sensor.garage', 'unknown'), say('binary_sensor.garage', 'unavailable'), say('binary_sensor.garage', '')]) {
    const h = home({ fm_car00001: car() }); await h.now(say('binary_sensor.garage', 'off')); near(h.at(), [13, 3]); await h.now(s); near(h.at(), [2, 3], JSON.stringify(s));
  }
  const without = home({ fm_car00001: car({ second: { x: 13, z: 3, y: 0, aimDir: 0 } }) }); await without.now(say('binary_sensor.garage', 'off')); near(without.at(), [2, 3], 'nothing is asked yet');
});
test('guests and a babysitter see the first place, and somebody who lives there the right one', async () => {
  const away = say('binary_sensor.garage', 'off'), guest = say('input_boolean.guest_mode', 'on', { friendly_name: 'Guest mode' }), sitter = say('input_boolean.babysitter', 'on', { friendly_name: 'Babysitter' }), person = say('person.anna', 'home', { user_id: 'u1' });
  const h = home({ fm_car00001: car() }); await h.now({ ...away }); near(h.at(), [13, 3]);
  await h.now({ ...away, ...guest }); near(h.at(), [2, 3], 'guests'); await h.now({ ...away, ...sitter }); near(h.at(), [2, 3], 'a babysitter');
  await h.now({ ...away, ...guest, ...person }, { user: { id: 'u1' } }); near(h.at(), [13, 3], 'who lives there'); await h.now({ ...away, ...guest, ...person }, { user: { id: 'tablet' } }); near(h.at(), [2, 3], 'the tablet on the wall');
  await h.now({ ...away, ...say('input_boolean.guest_mode', 'off', { friendly_name: 'Guest mode' }) }); near(h.at(), [13, 3], 'the guests have left');
});
test('two cars, each with its own places and its own sensor', async () => {
  const h = home({ fm_car00001: car(), fm_car00002: car({ type: 'suvCar', m: TYPES.suvCar.m.slice(), f: TYPES.suvCar.f.slice(), x: 2, z: 8, second: { x: 13, z: 8, y: 0, aimDir: 0, ent: 'device_tracker.two', when: 'home' } }) });
  for (const [one, two] of [['on', 'home'], ['off', 'home'], ['off', 'not_home'], ['on', 'not_home']]) {
    await h.now({ ...say('binary_sensor.garage', one), ...say('device_tracker.two', two) }); near(h.at('fm_car00001'), one === 'off' ? [13, 3] : [2, 3], one); near(h.at('fm_car00002'), two === 'home' ? [13, 8] : [2, 8], two);
  }
});
test('what the answers mean', () => {
  const zone = { 'zone.work': { state: '0', attributes: { friendly_name: 'Work' } }, 'zone.home': { state: '1', attributes: { friendly_name: 'My home' } } };
  const asks = (ent, when, state) => P.saysSecond({ ...zone, ...say(ent, state) }, { ent, when });
  for (const [ent, when, yes, no] of [['device_tracker.car', 'home', ['home'], ['not_home', 'Work']], ['device_tracker.car', 'away', ['not_home', 'Work'], ['home']], ['person.a', 'zone.work', ['Work'], ['home', 'not_home']], ['person.a', 'zone.home', ['home'], ['not_home', 'Work']],
    ['cover.gate', 'open', ['open', 'opening', 'closing'], ['closed']], ['cover.gate', 'closed', ['closed'], ['open', 'closing']], ['binary_sensor.d', 'open', ['on'], ['off']], ['binary_sensor.d', 'home', ['on'], ['off']], ['input_boolean.d', 'away', ['off'], ['on']], ['input_select.place', 'is:The garage', ['The garage'], ['The driveway', 'Away']]]) {
    for (const s of yes) assert.equal(asks(ent, when, s), true, `${ent} ${when} ${s}`); for (const s of no) assert.equal(asks(ent, when, s), false, `${ent} ${when} ${s}`); for (const s of ['unknown', 'unavailable', '']) assert.equal(asks(ent, when, s), null, `${ent} ${when} ${s}`);
  }
  assert.equal(P.saysSecond(say('person.a', 'Work'), { ent: 'person.a', when: 'zone.work' }), null, 'a zone that is gone'); assert.equal(P.saysSecond({}, { ent: 'person.a', when: 'home' }), null); assert.equal(asks('binary_sensor.d', 'open', 'jammed'), null);
});
test('the car that is away is gone, unless its second place is where it stands then', async () => {
  const tracker = 'device_tracker.car', h = home({ fm_car00001: car({ ent: tracker }) }); await h.now({ ...say(tracker, 'home'), ...say('binary_sensor.garage', 'off') }); near(h.at(), [13, 3]); await h.now({ ...say(tracker, 'not_home'), ...say('binary_sensor.garage', 'off') }); assert.equal(h.at(), null, 'away');
  await h.now({ ...say(tracker, 'home'), ...say('binary_sensor.garage', 'on') }); near(h.at(), [2, 3], 'home again');
  const lent = home({ fm_car00001: car({ ent: tracker, second: { x: 13, z: 3, y: 0, aimDir: 0, ent: tracker, when: 'zone.stable' } }) }), zone = { 'zone.stable': { state: '1', attributes: { friendly_name: 'Stable' } } };
  await lent.now({ ...zone, ...say(tracker, 'home') }); near(lent.at(), [2, 3]); await lent.now({ ...zone, ...say(tracker, 'Stable') }); near(lent.at(), [13, 3], 'in the zone'); await lent.now({ ...zone, ...say(tracker, 'not_home') }); assert.equal(lent.at(), null);
});
test('what opens is opened where it stands, and everything that reads the home finds it there', async () => {
  const f = { type: 'fridge', nameLabel: 'Fridge', x: 2, z: 3, y: 0, aimDir: 0, m: TYPES.fridge.m.slice(), f: TYPES.fridge.f.slice(), ent: 'binary_sensor.door', second: { x: 13, z: 3, y: 0, aimDir: 180, ent: 'input_boolean.party', when: 'home' } }, h = home({ fm_fridge01: f });
  await h.now({ ...say('binary_sensor.door', 'on'), ...say('input_boolean.party', 'off') }); const open = h.box().getSize(new THREE.Vector3()).z; await h.now({ ...say('binary_sensor.door', 'on'), ...say('input_boolean.party', 'on') });
  assert.ok(h.box().min.x > 12 && Math.abs(h.box().getSize(new THREE.Vector3()).z - open) < 0.01, 'the door stands open there too');
  await h.now({ ...say('binary_sensor.door', 'off'), ...say('input_boolean.party', 'on') }); assert.ok(h.box().getSize(new THREE.Vector3()).z < open - 0.2 && h.box().min.x > 12, 'and is shut there');
  assert.ok(h.k._objBox().get('fm_fridge01').min.x > 12); await h.now(say('input_boolean.party', 'off')); assert.ok(h.k._objBox().get('fm_fridge01').max.x < 3 && h.k._placesTurn >= 2);
});
test('a house that is built again starts from the first place', async () => {
  const h = home({ fm_car00001: car() }); await h.now(say('binary_sensor.garage', 'off')); const { d } = layerOn(h.k._data, {}), o = d.object.find((q) => q.n === 'fm_car00001'); assert.ok(!o.at); assert.ok(Math.max(...o.d.flatMap((p) => p.p.filter((_, i) => i % 3 === 0))) < 500);
});
test('what is saved is checked, and a thing without a second place is what it was', () => {
  assert.equal(validItems('fm_car00001', car()), true); assert.deepEqual(normLayer({ fm_car00001: car() }).fm_car00001, car()); assert.deepEqual(understood(car()).second, car().second);
  for (const second of [null, [], {}, { x: 1, z: 1, y: 0 }, { x: 'a', z: 1, y: 0, aimDir: 0 }, { x: 1, z: 1, y: 0, aimDir: 0, ent: 'light.a', when: 'home' }, { x: 1, z: 1, y: 0, aimDir: 0, ent: 'person.a' }, { x: 1, z: 1, y: 0, aimDir: 0, when: 'home' }, { x: 1, z: 1, y: 0, aimDir: 0, ent: 'person.a', when: 'on fire' }, { x: 1, z: 1, y: 0, aimDir: 0, more: 1 }])
    assert.equal(validItems('fm_car00001', car({ second })), 'invalid second place', JSON.stringify(second));
  for (const type of ['car', 'suvCar', 'boatOnTrailer', 'grill', 'wasteBin', 'sofa', 'fridge']) assert.ok(canStandInTwo(type), type); for (const type of ['pendant', 'floorLamp', 'conifer', 'plankDeck', 'deckStairs', 'pool', 'tvWall', 'fence', 'robotMower', 'no such thing']) assert.ok(!canStandInTwo(type), type);
  const { second, ...plain } = car(), h = home({ fm_car00001: plain }); assert.equal(P.placed(h.k, plain), plain); assert.ok(!('at' in h.k._data.object.find((o) => o.n === 'fm_car00001')));
});
test('the house file has the same car twice: it is one car with two places', async () => {
  const file = (id, x, place, more = {}) => ({ [id]: { type: 'car', nameLabel: place === 'garage' ? 'The car in the garage' : 'The car on the driveway', x, z: 3, y: 0, aimDir: 0, m: [463, 190, 171], f: ['#f3f5f9', '#2a2b30'], place, ...more } });
  const one = { ...file('fm_caroutside', 2, 'driveway'), ...file('fm_caringarage', 13, 'garage') }, kept = JSON.stringify(one), r = P.pairPlaces(one);
  assert.deepEqual(Object.keys(r), ['fm_caroutside']); assert.deepEqual(r.fm_caroutside.second, { x: 13, z: 3, y: 0, aimDir: 0 }); assert.equal(r.fm_caroutside.nameLabel, 'The car'); assert.equal(JSON.stringify(one), kept, 'the file is as it was');
  const two = P.pairPlaces({ ...one, ...file('fm_caroutside2', 2, 'driveway', { z: 8 }), ...file('fm_caringarage2', 13, 'garage', { z: 8 }) }); assert.deepEqual(Object.entries(two).map(([id, f]) => [id, f.z, f.second.z]), [['fm_caroutside', 3, 3], ['fm_caroutside2', 8, 8]], 'two cars alike');
  const other = P.pairPlaces({ ...file('fm_caroutside', 2, 'driveway'), ...file('fm_caringarage', 13, 'garage', { f: ['#aa0000', '#2a2b30'] }) }); assert.deepEqual(Object.values(other).map((f) => !!f.second), [false, false], 'two cars that are not alike are two cars');
  const by = (r) => Object.entries(r).map(([id, f]) => [id, f.ent, !!f.second]), T1 = { ent: 'device_tracker.a' }, T2 = { ent: 'device_tracker.b' };
  assert.deepEqual(by(P.pairPlaces({ ...file('fm_caroutside', 2, 'driveway', T1), ...file('fm_caringarage', 13, 'garage', T2) })), [['fm_caroutside', T1.ent, false], ['fm_caringarage', T2.ent, false]], 'a tracker each: two cars');
  assert.deepEqual(by(P.pairPlaces({ ...file('fm_caroutside', 2, 'driveway'), ...file('fm_caringarage', 13, 'garage', T2) })), [['fm_caroutside', T2.ent, true]], 'the tracker is kept, whichever has it');
  const four = P.pairPlaces({ ...file('fm_a', 1, 'driveway', T1), ...file('fm_b', 2, 'driveway', T2), ...file('fm_c', 11, 'garage', T2), ...file('fm_d', 12, 'garage', T1) }); assert.deepEqual(Object.values(four).map((f) => [f.x, f.second.x, f.ent]), [[1, 12, T1.ent], [2, 11, T2.ent]], 'each with its own');
  for (const type of ['armchair', 'floorLamp']) { const l = { ...file('fm_a', 1, 'hall', { type }), ...file('fm_b', 2, 'kitchen', { type }) }; assert.equal(P.pairPlaces(l), l, `${type}: two things alike in a home are two things`); }
  for (const l of [undefined, {}, file('fm_caroutside', 2, 'driveway'), { fm_a: { type: 'car' } }, { ...file('fm_a', 1, 'driveway'), ...file('fm_b', 2, 'driveway') }, { ...file('fm_a', 1, 'a'), ...file('fm_b', 2, 'b'), ...file('fm_c', 3, 'c') }]) assert.equal(P.pairPlaces(l), l);
  const d = { ceilHeight: 2.5, room: [ROOM], roomGroups: [], hooks: { lampObject: {} }, snow: {}, openings: [], entityList: { garageDoor: {} }, material: { white: { c: '#ffffff' } }, groups: { roof: [], wall: [] }, object: [floor], outdoorLamps: [], lamps: [] };
  await buildItems(d, { items: one }); assert.deepEqual(Object.keys(d.planItems), ['fm_caroutside']);
  // the house's own car can be taken over, with both its places, and then what tells the place can be chosen
  const { d: shown } = layerOn(d, {}), g = 'item_caroutside'; assert.ok(K.canBeHidden(shown, g) && K.canBeMoved(shown, g)); const entry = { ...d.planItems.fm_caroutside, replaces: g, second: { ...d.planItems.fm_caroutside.second, ent: 'input_select.car', when: 'is:Garage' } };
  assert.equal(validItems('fm_mycar001', entry), true); const h = home({ fm_mycar001: entry }, d); assert.ok(!h.k._data.object.some((o) => o.n === 'fm_caroutside')); await h.now(say('input_select.car', 'Garage')); near(h.at(), [13, 3]); await h.now(say('input_select.car', 'Driveway')); near(h.at(), [2, 3]);
});

/* ---- the panel ---- */
const STATES = { ...say('binary_sensor.garage', 'off', { device_class: 'garage_door', friendly_name: 'Garage door' }), ...say('device_tracker.car', 'home', { friendly_name: 'Car <b>' }), ...say('sensor.power', '3'), ...say('binary_sensor.leak', 'off', { device_class: 'moisture' }), ...say('input_select.place', 'Garage', { options: ['Garage', 'Driveway'] }), ...say('zone.work', '0', { friendly_name: 'Work' }) };
const K0 = () => ({ _hass: { states: STATES }, _config: {}, _name: (e) => (STATES[e].attributes.friendly_name || e) });
test('a second place is added, set, chosen and taken away again', () => {
  const k = K0(), u = { type: 'car', x: 2, z: 3, y: 0, aimDir: 0, m: TYPES.car.m.slice(), f: TYPES.car.f.slice() }; assert.match(F.placesHtml(k, u), /data-fm="place-add"/); assert.equal(F.placesHtml(k, { ...u, type: 'pendant' }), ''); assert.deepEqual(F.bothPlaces(u), { x: 2, z: 3, y: 0, aimDir: 0 });
  assert.ok(F.placesClick(k, u, 'place-add')); assert.ok(u.atSecond && u.x > 3.5); u.x = 13; u.aimDir = 90; assert.deepEqual(F.bothPlaces(u), { x: 2, z: 3, y: 0, aimDir: 0, second: { x: 13, z: 3, y: 0, aimDir: 90 } }); assert.match(F.placesHtml(k, u), /Until you choose/);
  assert.ok(F.placesField(k, u, 'placeEnt', { value: 'binary_sensor.garage' })); assert.equal(u.second.when, 'open'); F.placesField(k, u, 'placeWhen', { value: 'closed' }); const html = F.placesHtml(k, u);
  assert.match(html, /It stands in the second place now/); assert.match(html, /Garage door/); assert.match(html, /Car &lt;b&gt;/); assert.ok(!/sensor\.power|binary_sensor\.leak/.test(html), 'only what can tell where something is');
  F.placesClick(k, u, 'place-1'); assert.ok(!u.atSecond && u.x === 2 && u.second.x === 13); assert.equal(u.second.when, 'closed'); const saved = F.bothPlaces(u); assert.deepEqual(saved.second, { x: 13, z: 3, y: 0, aimDir: 90, ent: 'binary_sensor.garage', when: 'closed' });
  assert.deepEqual(F.takeUp(k, { ...u, second: { ...u.second } }).x, 13, 'taken up where it stands'); F.placesClick(k, u, 'place-2'); F.placesClick(k, u, 'place-away'); assert.deepEqual(F.bothPlaces(u), { x: 2, z: 3, y: 0, aimDir: 0 }); assert.equal(F.placesClick(k, u, 'save'), false); assert.equal(F.placesField(k, u, 'link', {}), false);
  assert.deepEqual(F.answers(STATES, 'input_select.place').map(([v]) => v), ['is:Garage', 'is:Driveway']); assert.deepEqual(F.answers(STATES, 'device_tracker.car').map(([v]) => v), ['home', 'away', 'zone.work']); assert.deepEqual(F.answers(STATES, ''), []);
});
test('the furnishing panel knows what has changed, in both places', () => {
  const saved = car(), m = Object.assign(Object.create(furnish), { k: { _data: { room: [] }, _hass: { states: {} } } }); Object.defineProperty(m, 'layer', { value: () => ({ fm_car00001: saved }) }); Object.defineProperty(m, 'lampField', { value: () => ({}) });
  const take = () => ({ id: 'fm_car00001', startY: 0, link: '', ...JSON.parse(JSON.stringify(saved)) });
  m.draft = take(); assert.equal(m.modified(), false); F.flip(m.draft); assert.equal(m.modified(), false, 'only looked at'); m.draft.x += 1; assert.equal(m.modified(), true, 'the second place moved'); m.draft = take(); m.draft.x += 1; assert.equal(m.modified(), true); F.flip(m.draft); assert.equal(m.modified(), true, 'the first place moved, seen from the second');
  m.draft = take(); m.draft.second.when = 'open'; assert.equal(m.modified(), true); m.draft = take(); delete m.draft.second; assert.equal(m.modified(), true);
});
test('another shape that has one place stands where it was seen, and a height set in the other place counts as a change', () => {
  const u = F.flip(car()); u.type = 'grill'; F.oneIfItMust(u); assert.ok(u.second && u.atSecond, 'a grill can have two'); u.type = 'pendant'; u.x = 14; F.oneIfItMust(u); assert.deepEqual(F.bothPlaces(u), { x: 14, z: 3, y: 0, aimDir: 90 }); assert.ok(!('second' in u) && !('atSecond' in u));
  const saved = car(), m = Object.assign(Object.create(furnish), { k: { _data: { room: [] }, _hass: { states: {} } } }); Object.defineProperty(m, 'layer', { value: () => ({ fm_car00001: saved }) }); Object.defineProperty(m, 'lampField', { value: () => ({}) });
  m.draft = { id: 'fm_car00001', startY: 0, link: '', ...car() }; m.draft.y = 0.4; F.flip(m.draft); assert.equal(m.modified(), true);
});
test('moved together and copied: a thing with two places is moved by itself, its buttons wait for the others, and a copy of a group has one place', async () => {
  const L = { fm_car00001: car(), fm_chair001: { type: 'armchair', nameLabel: 'Chair', x: 3, z: 3, y: 0, aimDir: 0, m: [80, 80, 90], f: ['#888888'] } }, said = [], m = Object.create(furnish);
  Object.assign(m, { k: { _data: { room: [], furnishings: {}, planItems: { fm_filecar1: car() } }, _isLast: () => false, _itemsName: (n) => n }, rad: { contains: () => true }, draft: { id: 'fm_sofa0001', type: 'sofa', x: 0, z: 0, y: 0, aimDir: 0 }, including: [] });
  for (const [n, f] of Object.entries({ layer: () => L, notify: (t) => said.push(t), draw() {}, showRatio() {}, assignUnderlay() {}, placeText: () => '', busy: () => false })) Object.defineProperty(m, n, { value: f });
  assert.equal(m.withCan('fm_chair001'), ''); assert.match(m.withCan('fm_car00001'), /has two places\. Move it by itself/); assert.match(m.withCan('fm_filecar1'), /has two places/, 'and so has the car of the house');
  m.draft = { id: 'fm_car00001', ...car() }; m.including = [{ id: 'fm_chair001', copyOf: true, p0: { x: 3, z: 3, y: 0, aimDir: 0 }, base: { x: 2, z: 3, y: 0, aimDir: 0 } }]; const held = JSON.stringify(m.draft); for (const a of ['place-1', 'place-2', 'place-add', 'place-away']) { await m.click({ detail: 0, stopPropagation() {} }, { dataset: { fm: a } }); assert.match(said.at(-1), /Release the others first/, a); assert.equal(JSON.stringify(m.draft), held); }
  const { Block } = await import(W + 'fn/furniture-group.js'), parts = Block.prototype.parts.call({ m, k: m.k }); assert.deepEqual(parts.map((p) => [p.entry.type, 'second' in p.entry]), [['car', false], ['armchair', false]]); assert.ok(L.fm_car00001.second, 'the car itself keeps both');
});
test('a car in the hand is seen, also when it is not at home', () => {
  const mesh = () => ({ userData: {}, visible: true }), meshes = [mesh(), mesh()]; thing.pose({ _data: {}, _stat: (e) => ({ entity_id: e, state: 'not_home', attributes: {} }), _hass: { states: {} } }, { id: 'fm_car00001', ...car({ ent: 'device_tracker.car' }) }, meshes); assert.ok(meshes.every((q) => q.visible));
});
