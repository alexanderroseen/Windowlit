import test from 'node:test';
import assert from 'node:assert/strict';
// The Babysitter profile shows no control that only answers that it is blocked, but still tells whether the locks are locked.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
const elements = {}; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.screen ??= { width: 1280, height: 800 };
globalThis.document ??= { hidden: false, addEventListener() {}, createElement: () => ({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };
const W = '../custom_components/windowlit/www/windowlit/';
const { StatusRow } = await import(W + 'fn/mode-bar.js');
const { HouseCheck } = await import(W + 'fn/house-check.js');
const sitter = await import(W + 'fn/sitter.js');
await import(W + 'windowlit-card.js');
const Card = elements['windowlit-card'].prototype;

const ids = ['light.mine', 'light.hall', 'fan.room', 'media_player.tv', 'climate.room', 'lock.door', 'lock.shed', 'cover.blind', 'switch.pump', 'scene.cosy', 'sensor.co2'];
const NAMES = { 'lock.door': 'Front door', 'lock.shed': 'Shed' };
const states = {}; for (const e of ids) states[e] = { entity_id: e, state: e.startsWith('lock.') ? 'locked' : 'on', attributes: e === 'sensor.co2' ? { device_class: 'carbon_dioxide' } : {} };
const room = { id: 'g', nameLabel: 'Hall', room: ['r'], light: ['light.mine'] };
function card(profile) {
  const allows = (e) => profile !== 'barnvakt' || /^(light|media_player|fan)\./.test(e);
  return Object.assign(Object.create(Card), { _fn: { profile: () => profile, isAllowed: allows, only: () => false }, _hass: { states }, _data: { regions: { a: 'r' }, roomGroups: [room], entityList: { read: 'lock.shed' } },
    _entRegion: () => 'a', _name: (e) => NAMES[e] || e, _on: () => true, _stat: (e) => states[e], _groupData: () => room, getAttribute: () => '1',
    _control: { breaker: (e) => `<button data-act="toggle" data-e="${e}"></button>`, controllable: (e) => !e.startsWith('lock.'), modeText: (e) => (states[e].state === 'locked' ? 'Locked' : states[e].state) }, _menu: { hasKey: () => true } });
}
const bar = (profile) => Object.assign(Object.create(StatusRow.prototype), { k: card(profile) });

test('the room sheet of a babysitter has only what may be used, and the lock as text', () => {
  const r = bar('barnvakt').iTheRoom(room);
  assert.deepEqual(r.scener, []); assert.deepEqual(r.climate, []);
  assert.ok(r.more.includes('fan.room') && r.more.includes('media_player.tv')); assert.ok(!r.more.some((e) => /^(lock|cover|switch)\./.test(e))); assert.deepEqual(r.air, ['sensor.co2']);
  const html = bar('barnvakt').html(room);
  assert.match(html, /Front door<\/span><span class="sg-varde">Locked/); assert.doesNotMatch(html, /<button[^>]*data-e="(lock|cover|switch|climate|scene)\./);
});
test('without a profile the room sheet is as before', () => {
  const r = bar('alla').iTheRoom(room);
  assert.deepEqual(r.scener, ['scene.cosy']); assert.deepEqual(r.climate, ['climate.room']); assert.ok(r.more.includes('lock.door') && r.more.includes('cover.blind')); assert.equal(r.locks, undefined);
});
test('a child sees neither the control nor the lock', () => {
  const b = bar('barn'); b.k._fn.isAllowed = (e) => e === 'light.mine'; const r = b.iTheRoom(room); assert.deepEqual(r.more, []); assert.equal(r.locks, undefined);
});
test('the babysitter panel tells the state of every lock, the front door first, and follows it', () => {
  const k = card('barnvakt'), rows = () => sitter.lockRows(k, { states, entities: {} }).map((l) => [l.nameLabel, l.modeKey, l.open]);
  assert.deepEqual(rows(), [['Shed', 'Locked', false], ['Front door', 'Locked', false]]);
  states['lock.door'].state = 'unlocked'; assert.deepEqual(rows()[1], ['Front door', 'Unlocked', true]);
  states['lock.door'].state = 'unavailable'; assert.deepEqual(rows()[1], ['Front door', 'Not responding', false]); states['lock.door'].state = 'locked';
  assert.equal(sitter.lockRows(k, { states, entities: { 'lock.shed': { hidden: true } } }).length, 1);

  const list = { innerHTML: '', parentNode: { hidden: true } }, self = Object.assign(Object.create(sitter.default), { k: Object.assign(k, { _data: { ...k._data, tv: [] } }), sig: '', indoor: { querySelector: (q) => (q === '.bvlas' ? list : null), querySelectorAll: () => [] } });
  self.update({ states, entities: {} }); assert.equal(list.parentNode.hidden, false); assert.match(list.innerHTML, /<span>Front door<\/span><b>Locked/); assert.doesNotMatch(list.innerHTML, /<button/);
  states['lock.door'].state = 'unlocked'; self.update({ states, entities: {} }); assert.match(list.innerHTML, /Front door<\/span><b class="oppet">Unlocked/); states['lock.door'].state = 'locked';
  self.update({ states: {}, entities: {} }); assert.equal(list.parentNode.hidden, true);
});
test('the house check does not offer more about something the babysitter may not open', () => {
  const step = (profile, ent) => Object.assign(new HouseCheck(card(profile)), { i: 0, completed: new Set(), step: [{ keyName: 'x', text: 'Unlocked: door', ent }] }).html();
  assert.doesNotMatch(step('barnvakt', 'lock.door'), /hk-visa/); assert.match(step('barnvakt', 'lock.door'), /hk-nasta/); assert.match(step('alla', 'lock.door'), /hk-visa/);
});
