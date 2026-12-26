/* Which lock is the one on the front door, and what is said when it is unlocked: every example home, two locks, no lock, a chosen lock, a flat, a home where nobody
   can tell which door is the front door, and the model the card was made for. The room sheet and the babysitter's panel say the same. No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', { drawn } = await import('./lamp-home.mjs');
const { frontDoor, frontLock, lockText } = await import(W + 'fn/outer-doors.js'), { translateData } = await import(W + 'fn/field-names.js'), { check } = await import(W + 'fn/plan-check.js');
const { StatusRow } = await import(W + 'fn/mode-bar.js'), { lockRows } = await import(W + 'fn/sitter.js');
const HOMES = new URL(W + 'demo_homes/', import.meta.url), read = (f) => JSON.parse(fs.readFileSync(new URL(f, HOMES), 'utf8')), FRONT = 'The front door is unlocked.';
const example = async (f) => { const x = translateData(read(f)); return drawn(Array.isArray(x.wallList) ? x : check(x).plan); };   // as the card opens a file

/** locks: { 'lock.x': [state, name, { area_id, device_id, … }] }. */
function card(d, locks = {}, more = {}) {
  const states = {}, entities = {}; for (const [e, [state, friendly_name, reg]] of Object.entries(locks)) { states[e] = { entity_id: e, state, attributes: { friendly_name } }; entities[e] = { entity_id: e, ...reg }; }
  const { devices = {}, others = {}, ...rest } = more; for (const [e, [state, attributes, reg]] of Object.entries(others)) { states[e] = { entity_id: e, state, attributes }; entities[e] = { entity_id: e, ...reg }; }
  return { _data: d, _config: {}, _hass: { states, entities, devices }, _name: (e) => states[e]?.attributes.friendly_name || e, _stat: (e) => states[e], _on: () => false, _entRegion: (e) => entities[e]?.area_id || null, getAttribute: () => '1',
    _control: { breaker: () => '', controllable: () => false, modeText: (e) => states[e].state }, _menu: { hasKey: () => false }, _sitterMode: () => false, ...rest };
}
const groupOf = (d, room) => d.roomGroups.find((g) => g.room.includes(room)), bar = (k) => Object.assign(Object.create(StatusRow.prototype), { k });
/** The rooms whose sheet says something about a lock, and what they say. */
const told = (k) => Object.fromEntries(k._data.roomGroups.map((g) => [g.id, (/<p class="varn">(.*?)<\/p>/.exec(bar(k).html(g)) || [])[1]]).filter(([, s]) => s));
const spoken = (k, g) => { const b = bar(k); let s = ''; b.teller = { forget() {}, tell: (key) => { s = key; } }; b.speak(g, { el: { appendChild() {} } }); return s; };

const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), SQ = [[0, 0], [8, 0], [8, 6], [0, 6]];
const door = (id, w, pos) => ({ id, wall: w, type: 'door', pos, width: 0.9, height: 2.1, sill: 0 }), room = (id, nameLabel, p, area_id) => ({ id, nameLabel, p, storey: 0, area_id });
/** Two rooms side by side: the west one is `west`, the east one the kitchen. Wall v0 is north, v1 east, v2 south, v3 west; i stands between the rooms. */
const house = (openings, west = 'Hall') => drawn({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: [...SQ.map((a, i) => wall('v' + i, a, SQ[(i + 1) % 4])), wall('i', [4, 0], [4, 6])], room: [room('west', west, [[0, 0], [4, 0], [4, 6], [0, 6]], 'area_west'), room('kitchen', 'Kitchen', [[4, 0], [8, 0], [8, 6], [4, 6]], 'area_kitchen')], openings });
const TWO = () => house([door('front', 'v3', 3), door('back', 'v1', 3), door('in', 'i', 3)]);
const WEST = { area_id: 'area_west' }, KITCHEN = { area_id: 'area_kitchen' };

// ---------- the example homes ----------
const DOORS = { 'flat-2-rooms.json': 'dorr_entre', 'flat-two-levels.json': 'dorr_entre', 'villa-1-storey.json': 'dorr_d1', 'studio-stairs.json': 'dorr_entry', 'show-home.json': 'dorr_front' };
test('every example home is in this test', () => assert.deepEqual(fs.readdirSync(HOMES).filter((f) => f.endsWith('.json')).sort(), Object.keys(DOORS).sort()));
for (const [f, n] of Object.entries(DOORS)) test(`${f}: the lock on the front door, in its room and in no other`, async () => {
  const d = await example(f); assert.equal(d.entityList.read, undefined, 'a drawn home names no lock');
  const LOCK = { 'lock.hers': ['unlocked', 'Yale'] }, k = card(d, LOCK, { _entConn: { 'lock.hers': n } }), l = frontLock(k), g = groupOf(d, l.room);
  assert.deepEqual([l.ent, l.door, l.sure, l.open], ['lock.hers', n, true, true]); assert.equal(l.room, frontDoor(k).room.id); assert.equal(lockText(k), FRONT); assert.deepEqual(told(k), { [g.id]: FRONT }); assert.match(spoken(k, g), /The front door is unlocked/);
  const shut = card(d, { 'lock.hers': ['locked', 'Yale'] }, { _entConn: { 'lock.hers': n } }); assert.equal(lockText(shut), ''); assert.deepEqual(told(shut), {}); assert.doesNotMatch(spoken(shut, g), /unlocked/);
  // the lock is in the area of the room, and nobody has connected it to the door
  const byArea = card({ ...d, regions: { ...d.regions, the_area: l.room } }, { 'lock.hers': ['unlocked', 'Yale', { area_id: 'the_area' }] }), a = frontLock(byArea); assert.equal(a.room, l.room); assert.equal(a.door, n); assert.equal(lockText(byArea), FRONT);
  // nothing says where it is: its own name, in the room of the front door
  const loose = card(d, LOCK); assert.equal(frontLock(loose).sure, false); assert.equal(lockText(loose), 'Yale is unlocked.'); assert.deepEqual(told(loose), { [g.id]: 'Yale is unlocked.' });
  assert.equal(frontLock(card(d)), null); assert.deepEqual(told(card(d)), {});
});
test('the lock that comes with the example homes is told of by its own name, for nothing ties it to the door', async () => {
  let n = 0; for (const f of Object.keys(DOORS)) {
    const r = [].concat(read(f).devices || []).find((x) => x[0] === 'lock.demo_front_door'); if (!r) continue; n++;
    const d = await example(f), k = card(d, { [r[0]]: ['unlocked', r[2], { area_id: r[4] }] }); assert.deepEqual(told(k), { [groupOf(d, frontDoor(k).room.id).id]: 'Front door lock is unlocked.' }, f);
  }
  assert.equal(n, 4);
});

// ---------- which lock ----------
test('two locks: the one on the front door is followed, whatever the other one does', async () => {
  const d = await TWO(), k = (front, back, more) => card(d, { 'lock.a_back': [back, 'Back door', KITCHEN], 'lock.b_front': [front, 'Front door', WEST] }, more);
  assert.equal(frontDoor(k('locked', 'locked')).n, 'dorr_front'); assert.equal(frontLock(k('locked', 'unlocked')).ent, 'lock.b_front');
  assert.equal(lockText(k('locked', 'unlocked')), ''); assert.equal(lockText(k('unlocked', 'locked')), FRONT); assert.deepEqual(told(k('unlocked', 'unlocked')), { [groupOf(d, 'west').id]: FRONT });
  const sheet = lockRows(k('locked', 'locked'), k('locked', 'locked')._hass).map((x) => x.id); assert.deepEqual(sheet, ['lock.b_front', 'lock.a_back'], 'first in the panel of the babysitter');
});
test('two locks that nobody has placed: nothing is said about the front door', async () => {
  const k = card(await TWO(), { 'lock.a': ['unlocked', 'A'], 'lock.b': ['locked', 'B'] }); assert.equal(frontLock(k), null); assert.equal(lockText(k), ''); assert.deepEqual(told(k), {});
});
test('two locks on the same door: it is unlocked when both are, otherwise the open one is named', async () => {
  const d = await TWO(), k = (a, b) => lockText(card(d, { 'lock.a': [a, 'Bolt', WEST], 'lock.b': [b, 'Latch', WEST] })); assert.equal(k('locked', 'locked'), ''); assert.equal(k('unlocked', 'unlocked'), FRONT); assert.equal(k('locked', 'unlocked'), 'Latch is unlocked.'); assert.equal(k('unlocked', 'locked'), 'Bolt is unlocked.');
});
test('a lock connected to the back door does not make that the front door when there is one more', async () => {
  const d = await TWO(), LOCKS = { 'lock.back': ['unlocked', 'Back door'], 'lock.front': ['locked', 'Front door', WEST] }, k = card(d, LOCKS, { _entConn: { 'lock.back': 'dorr_back' } });
  assert.notEqual(lockText(k), FRONT);
});
test('a lock in the same device as the sensor of the door sits on that door', async () => {
  const k = card(await TWO(), { 'lock.x': ['unlocked', 'X', { device_id: 'dev' }], 'lock.y': ['unlocked', 'Y'] }, { _entConn: { 'binary_sensor.x': 'dorr_front' }, others: { 'binary_sensor.x': ['off', { device_class: 'door' }, { device_id: 'dev' }] } });
  assert.deepEqual([frontLock(k).ent, frontLock(k).door, lockText(k)], ['lock.x', 'dorr_front', FRONT]);
});
test('the area of the device counts when the lock has none of its own', async () => {
  const k = card(await TWO(), { 'lock.x': ['unlocked', 'X', { device_id: 'dev' }], 'lock.y': ['unlocked', 'Y'] }, { devices: { dev: { area_id: 'area_west' } } }); assert.equal(lockText(k), FRONT);
});
test('nobody can tell which door is the front door: the lock is named, in the room of its own door', async () => {
  const d = await house([door('one', 'v3', 3), door('two', 'v1', 3)], 'Living room'), k = card(d, { 'lock.k': ['unlocked', 'Kitchen <door>', KITCHEN] }); assert.equal(frontDoor(k).sure, false); assert.equal(lockText(k), 'Kitchen <door> is unlocked.');
  assert.deepEqual(told(k), { [groupOf(d, 'kitchen').id]: 'Kitchen &lt;door&gt; is unlocked.' }, 'and the name is only text');
  assert.equal(lockText(card(d, { 'lock.k': ['unlocked', 'K'] })), 'K is unlocked.'); assert.deepEqual(told(card(d, { 'lock.k': ['unlocked', 'K'] })), {}, 'no room is known');
});
test('two outer doors in the hall: the lock in that area can sit on either', async () => {
  const d = await house([door('front', 'v3', 3), door('side', 'v0', 2)]), k = card(d, { 'lock.x': ['unlocked', 'X', WEST] }); assert.equal(lockText(k), 'X is unlocked.'); assert.deepEqual(Object.keys(told(k)), [groupOf(d, 'west').id]);
});
test('a lock on a door between two rooms is not the front door', async () => { const k = card(await TWO(), { 'lock.in': ['unlocked', 'Inner', WEST] }, { _entConn: { 'lock.in': 'dorr_in' } }); assert.equal(frontLock(k), null); });
test('the car, the freezer and a lock that is hidden do not count', async () => {
  const d = await TWO(), car = { others: { 'device_tracker.car': ['home', {}, { device_id: 'car' }] }, devices: { car: { name: 'XC60' }, box: { name: 'Freezer' } } };
  for (const [e, name, reg] of [['lock.xc60', 'XC60 lock', { device_id: 'car' }], ['lock.freezer', 'Freezer lock', WEST], ['lock.child_lock', 'Child lock', { device_id: 'box', ...WEST }], ['lock.gone', 'Front door', { hidden: true, ...WEST }], ['lock.setting', 'Child lock', { entity_category: 'config', ...WEST }]]) {
    assert.equal(frontLock(card(d, { [e]: ['unlocked', name, reg] }, car)), null, name);
    const k = card(d, { [e]: ['unlocked', name, reg], 'lock.z': ['locked', 'Front door', WEST] }, car); assert.equal(frontLock(k).ent, 'lock.z', name); assert.equal(lockText(k), '', name);
  }
});
test('no answer is not unlocked', async () => { const d = await TWO(); for (const s of ['unavailable', 'unknown', 'locked']) assert.equal(lockText(card(d, { 'lock.x': [s, 'X', WEST] })), '', s); for (const s of ['unlocked', 'open', 'unlocking', 'jammed']) assert.equal(lockText(card(d, { 'lock.x': [s, 'X', WEST] })), FRONT, s); });

// ---------- the one that is chosen ----------
test('the lock that is chosen in the settings goes before every other', async () => {
  const d = await TWO(), LOCKS = { 'lock.back': ['unlocked', 'Back door', KITCHEN], 'lock.front': ['unlocked', 'Front door', WEST], 'lock.shed': ['unlocked', 'Shed'] }, pick = (e, more) => card({ ...d, entityList: { ...d.entityList, lock: e } }, LOCKS, more);
  assert.equal(lockText(pick('lock.front')), FRONT); assert.deepEqual(told(pick('lock.back')), { [groupOf(d, 'kitchen').id]: 'Back door is unlocked.' }); assert.equal(lockText(pick('lock.shed')), 'Shed is unlocked.');
  assert.equal(frontLock(card(d, LOCKS, { _config: { lock: 'lock.back' } })).ent, 'lock.back', 'in the settings of the card'); assert.equal(frontLock(pick('lock.shed')).room, 'west', 'not placed: with the front door');
  const gone = pick('lock.gone'); assert.equal(frontLock(gone).ent, 'lock.gone', 'one that gives no answer is not replaced by another'); assert.equal(lockText(gone), '');
  assert.equal(frontLock(card({ ...d, entityList: { ...d.entityList, lock: 'lock.shed' } }, { 'lock.shed': ['unlocked', 'Shed', { hidden: true }] })).ent, 'lock.shed', 'chosen counts, hidden or not');
});

// ---------- the model the card was made for ----------
const OWN = new URL('../../../hus/ut/sg-hus/hus.json', import.meta.url);
test('the ready-made model says the same as before, in the same room', { skip: fs.existsSync(OWN) ? false : 'the model is not in this copy' }, () => {
  const d = translateData(JSON.parse(fs.readFileSync(OWN, 'utf8'))), e = d.entityList.read; assert.ok(e.startsWith('lock.'));
  const WAS = ['entrance', 'hallgang', 'hall2'], before = (state) => (!['locked', 'unavailable', 'unknown'].includes(state) ? Object.fromEntries(d.roomGroups.filter((g) => g.room.some((r) => WAS.includes(r))).map((g) => [g.id, FRONT])) : {});
  for (const state of ['locked', 'unlocked', 'locking', 'unlocking', 'open', 'jammed', 'unavailable', 'unknown']) for (const more of [{}, { 'lock.other': ['unlocked', 'Other', { area_id: 'garaget' }] }]) {
    const k = card(d, { [e]: [state, 'Entrédörren', { area_id: 'hallen' }], ...more }); assert.deepEqual(told(k), before(state), state); assert.equal(lockText(k), Object.values(before(state))[0] || '', state); assert.equal(frontLock(k).door, d.entityList.read_object);
  }
  assert.equal(Object.keys(before('unlocked')).length, 1); assert.equal(lockRows(card(d, { 'lock.a': ['locked', 'A'], [e]: ['locked', 'Entrédörren'] }), card(d, { 'lock.a': ['locked', 'A'], [e]: ['locked', 'Entrédörren'] })._hass)[0].id, e);
  assert.equal(lockText(card({ ...d, entityList: { ...d.entityList, lock: e } }, { [e]: ['unlocked', 'Entrédörren'] })), FRONT, 'the same lock chosen in the settings');
});
