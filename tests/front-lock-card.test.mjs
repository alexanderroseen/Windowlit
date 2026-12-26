/* The 3D card and the lock on the front door: it is told in the text of the picture, a change of any lock is seen, and the wall tablet follows the babysitter mode in every language. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/', { Features } = await import(W + 'functions.js'), { frontLock } = await import(W + 'fn/outer-doors.js');
const Card = globalThis.customElements.get('windowlit-card').prototype, S = (state, friendly_name) => ({ state, attributes: { friendly_name } });
const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), SQ = [[0, 0], [8, 0], [8, 6], [0, 6]];
const home = await drawn({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: SQ.map((a, i) => wall('v' + i, a, SQ[(i + 1) % 4])),
  room: [{ id: 'hall', nameLabel: 'Hall', p: SQ, storey: 0, area_id: 'hall' }], openings: [{ id: 'd', wall: 'v3', type: 'door', pos: 3, width: 0.9, height: 2.1, sill: 0 }] });
function card(states, entities = {}, more = {}) {
  const k = Object.create(Card), a = {}; Object.assign(k, { _data: home, _config: {}, _hass: { states, entities, devices: {} }, _canvas: { setAttribute: (n, v) => { a[n] = v; } }, _lamps: [], _room: home.room, _roomGroup: {}, _isLgh: () => false, _displayMode: 1, ...more });
  k.label = () => { k._lock = frontLock(k); k._label(); return a['aria-label']; }; return k;
}
test('the text of the picture says that the front door is unlocked, or names the lock', () => {
  const on = { 'lock.x': { area_id: 'hall' } }; assert.match(card({ 'lock.x': S('unlocked', 'Yale') }, on).label(), /The front door is unlocked\./); assert.match(card({ 'lock.x': S('unlocked', 'Yale') }).label(), / Yale is unlocked\./); assert.doesNotMatch(card({ 'lock.x': S('locked', 'Yale') }, on).label(), /unlocked/); assert.doesNotMatch(card({}).label(), /unlocked/);
});
test('a lock that nobody has named in the model draws the card again when it changes', () => {
  const a = card({ 'lock.x': S('locked') })._signatur(), b = card({ 'lock.x': S('unlocked') })._signatur(); assert.notEqual(a, b); assert.equal(card({ 'lock.x': S('locked') })._signatur(), a); assert.notEqual(card({})._signatur(), a);
});
test('a tablet becomes the screen of the babysitter in every language, and only by the chosen switch when there is one', () => {
  const p = (states, config = {}, type = 'tile') => Features.prototype.profileGround.call({ card: { _config: config }, data: {}, display: { id: 'a', type }, hass: { states } });
  for (const e of ['barnvaktslage', 'babysitter_mode', 'oppasmodus', 'mode_nounou']) { assert.equal(p({ ['input_boolean.' + e]: S('on') }), 'barnvakt', e); assert.equal(p({ ['input_boolean.' + e]: S('off') }), 'alla', e); assert.equal(p({ ['input_boolean.' + e]: S('on') }, {}, 'telefon'), 'alla', e); }
  assert.equal(p({ 'input_boolean.babysitter_mode': S('on') }, { childGuard_entity: 'input_boolean.mine' }), 'alla'); assert.equal(p({ 'binary_sensor.mine': S('on') }, { childGuard_entity: 'binary_sensor.mine' }), 'barnvakt'); assert.equal(p({ 'light.babysitter': S('on') }), 'alla');
});
