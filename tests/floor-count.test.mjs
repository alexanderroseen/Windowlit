/* The button of a floor tells how many things on it need somebody: the list of Check, with its rule and its words. */
import test from 'node:test';
import assert from 'node:assert/strict';
import './lamp-home.mjs';

const { Storeys } = await import('../custom_components/windowlit/www/windowlit/fn/floors.js');
const ROOM = [{ id: 'cellar_store', storey: 0 }, { id: 'kitchen', storey: 1 }, { id: 'hall', storey: 1 }, { id: 'bedroom', storey: 2 }].map((r) => ({ ...r, y: r.storey * 2.7, poly: [[0, 0], [4, 0], [4, 3]] }));
const AT = { 'binary_sensor.leak': 'cellar_store', 'lock.door': 'hall', 'light.kitchen': 'kitchen', 'light.bed': 'bedroom', 'sensor.battery': 'bedroom', 'switch.garden': null };
const row = (ent, o) => ({ keyName: ent, ent, important: false, ...o });
function floors(poster, rooms = ROOM) {
  const k = { _data: { room: rooms }, _hass: { states: {} }, _entRoom: (e) => AT[e], _fn: { activeOnes: new Map(poster ? [['everythingOk', { poster }]] : []) } };
  const el = { innerHTML: '', hidden: true, contains: () => false };
  const s = Object.assign(Object.create(Storeys.prototype), { k, el, selected: -1, apart: null, html_: '', clip: { update() {} }, relight() {}, above() {}, toGround: () => false, severalRooms: () => false, events: () => ({}) });
  k.shadowRoot = { activeElement: null }; k._storeys = s; return { k, s, el };
}
const button = (el, i) => el.innerHTML.split('<button').find((b) => b.includes(`data-v="${i}"`));

test('what needs somebody is counted on its floor, and what can wait is not', () => {
  const { s } = floors([row('lock.door', { important: true, order: 1 }), row('binary_sensor.leak', { order: 0 }), row('sensor.battery', { order: 5 })]);
  assert.deepEqual(s.needs(), { 0: 1, 1: 1 });
});
test('a thing in rooms on two floors is told on both, once on each, and one without a room on none', () => {
  const { s } = floors([row('light.kitchen', { turnOff: ['light.kitchen', 'light.bed', 'lock.door'] }), row('switch.garden', { important: true }), row(undefined, { important: true })]);
  assert.deepEqual(s.needs(), { 1: 1, 2: 1 });
});
test('the button shows the number and says it in words', () => {
  const { k, s, el } = floors([row('lock.door', { important: true }), row('light.kitchen', { turnOff: ['light.kitchen'] }), row('light.bed', { turnOff: ['light.bed'] })]); s.update(k._hass);
  assert.match(button(el, 1), /aria-label="[^"]*, 2 things need you\./); assert.match(button(el, 1), /class="pr nd" aria-hidden="true">2</);
  assert.match(button(el, 2), /aria-label="[^"]*, 1 thing needs you\./); assert.doesNotMatch(button(el, 0), /class="pr|needs? you/);
});
test('an open door keeps its dot where nothing needs somebody, and a number takes its place', () => {
  const { k, s, el } = floors([row('lock.door', { important: true })]); s.events = () => ({ 1: new Set(['Open']), 2: new Set(['Open']) }); s.update(k._hass);
  assert.match(button(el, 2), /class="pr" aria-hidden/); assert.equal(button(el, 1).split('class="pr').length, 2, 'one mark'); assert.match(button(el, 1), /1 thing needs you, open\./);
});
test('the buttons follow when Check has gone through the home, and are left alone when nothing is new', () => {
  const { k, s, el } = floors([]); s.update(k._hass); assert.doesNotMatch(el.innerHTML, /class="pr/);
  let n = 0; const update = s.update; s.update = function (h) { n++; return update.call(this, h); };
  s.counted(); assert.equal(n, 0); k._fn.activeOnes.get('everythingOk').poster = [row('lock.door', { important: true })]; s.counted(); s.counted();
  assert.equal(n, 1); assert.match(button(el, 1), />1<\/span>/); el.hidden = true; k._fn.activeOnes.clear(); s.counted(); assert.equal(n, 1);
});
test('a home where Check is off has no numbers', () => { const { s, k } = floors(null); assert.deepEqual(s.needs(), {}); k._fn = null; assert.deepEqual(s.needs(), {}); });
