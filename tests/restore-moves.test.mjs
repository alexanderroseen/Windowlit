import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
globalThis.CustomEvent ??= class extends Event { constructor(t, o) { super(t, o); this.detail = o && o.detail; } };
const { moveText, restoredMoves, show } = await import('../custom_components/windowlit/www/windowlit/fn/restore.js');

const card = { _zbToM: ([x, z]) => [x / 10, z / 10], _alwaysReg: { plants: [{ id: 'V1', nameLabel: 'Apple tree', guess: [1, 1] }] }, _lampM: new Map([['light.old', { c0: { x: 4, y: 1, z: 4 } }]]) };
const brief = (l) => l.map((m) => [m.id, m.what, m.distance]);

test('what moves and how far, in every way a place is saved', () => {
  const of = (key, now, before) => brief(restoredMoves(card, key, now, before));
  assert.deepEqual(of('sg_lampor_pos', { 'light.a': [3, 4, { h: 1 }], 'light.b': [1, 1] }, { 'light.a': [0, 0, { h: 1 }], 'light.b': [1, 1] }), [['light.a', 'moved', 5]]);
  assert.deepEqual(of('sg_zigbee_pos', { a: [10, 10] }, { a: [30, 10] }), [['a', 'moved', 2]]);
  assert.deepEqual(of('sg_nat_pos', { a: [1, 9, 1], _manual: [] }, { a: [1, 8, 1], _manual: [{}] }), [['a', 'moved', 1]]);
  assert.deepEqual(of('sg_kameror', { cameras: { a: { modeKey: [0, 0] } } }, { cameras: { a: { modeKey: [0, 1.5] } } }), [['a', 'moved', 1.5]]);
  assert.deepEqual(of('sg_foremal', { fm_abcd: { x: 0, z: 0, y: 0, aimDir: 0 } }, { fm_abcd: { x: 0, z: 0, y: 0, aimDir: 90 } }), [['fm_abcd', 'turned', 0]]);
  assert.deepEqual(of('sg_namn', { a: 'x' }, { a: 'y' }), []);
});
test('something added goes away, something removed comes back, and a moved thing without an earlier place goes home', () => {
  const f = { x: 1, z: 1, y: 0, aimDir: 0 };
  assert.deepEqual(brief(restoredMoves(card, 'sg_foremal', { fm_new1: f }, { fm_old1: f })), [['fm_new1', 'away', null], ['fm_old1', 'back', null]]);
  assert.deepEqual(brief(restoredMoves(card, 'sg_vaxt_pos', { V1: [1, 3], V9: [1, 3] }, {})), [['V1', 'moved', 2], ['V9', 'home', null]]);
  assert.deepEqual(brief(restoredMoves(card, 'sg_lampor_pos', { 'light.old': [4, 5] }, null)), [['light.old', 'moved', 1]]);
  assert.deepEqual(brief(restoredMoves(card, 'sg_foremal', { sofa_1: { ...f, hidden: true } }, {})), [['sofa_1', 'back', null]]);
});
test('the longest move is first, and each says where it is and where it goes', () => {
  const l = restoredMoves(card, 'sg_enheter_pos', { a: [0, 0], b: [0, 0] }, { a: [0, 1], b: [0, 2] });
  assert.deepEqual(l.map((m) => m.id), ['b', 'a']); assert.deepEqual([l[0].from, l[0].to, l[0].key], [[0, null, 0], [0, null, 2], 'sg_enheter_pos']);
  assert.equal(moveText(null, { what: 'moved', distance: 0.35 }), 'moves 35 cm'); assert.equal(moveText(null, { what: 'moved', distance: 2.44 }), 'moves 2.4 m');
});

/** Opens the panel, chooses the first point and answers the question. */
async function run(answer, now, before, readFails) {
  const point = { id: 'p', t: Date.now(), display: 'Tablet', keyName: 'sg_lampor_pos', before, desc: { edited: 2, poster: ['light.a', 'light.b'] } }, store = { sg_aterstallning: { points: [point], basket: [] }, sg_lampor_pos: now };
  const pages = [], events = [], choices = ['p:p', answer, 'close'], c = new EventTarget();
  const source = { readOut: async (k) => { if (readFails && k === 'sg_lampor_pos') throw new Error('gone'); return structuredClone(store[k]); }, writeTo: async (k, v) => { store[k] = v; } };
  Object.assign(c, { isAdmin: () => true, _twinHelp: () => ({ esc: (s) => String(s).replaceAll('<', '&lt;') }), _source: async () => source, displayName: () => 'Test', _hass: { states: { 'light.a': { attributes: { friendly_name: 'Lamp <A>' } } } }, _twinRebuild: async () => {}, _message() {} });
  c.addEventListener('sg-restore-preview', (e) => events.push(e.detail.moves));
  await show(c, null, { PART_NAME: { sg_lampor_pos: 'Lights' }, openUpDialog: () => ({ content: (html, buttons) => { if (!buttons.length) return; pages.push(html); return Promise.resolve(choices.shift()); } }) });
  return { pages, events, store };
}
test('the question lists what moves before anything is changed, and tells the picture what to light up', async () => {
  const r = await run('cancel', { 'light.a': [0, 0] }, { 'light.a': [0, 2] });
  assert.match(r.pages[1], /<li>.*Lamp &lt;A>.*moves 2\.0 m/s); assert.match(r.pages[1], /Also changes: light\.b\./);
  assert.equal(r.events.length, 2); assert.equal(r.events[0][0].id, 'light.a'); assert.equal(r.events[0][0].name, 'Lamp <A>'); assert.deepEqual(r.events[1], []);
  assert.deepEqual(r.store.sg_lampor_pos, { 'light.a': [0, 0] });
  const done = await run('read', { 'light.a': [0, 0] }, { 'light.a': [0, 2] }); assert.deepEqual(done.store.sg_lampor_pos, { 'light.a': [0, 2] }); assert.deepEqual(done.events.at(-1), []);
});
test('places that cannot be read are said to be unknown, and the names are still there', async () => {
  const r = await run('cancel', {}, { 'light.a': [0, 2] }, true); assert.match(r.pages[1], /could not be compared/); assert.match(r.pages[1], /It applies to: Lamp &lt;A>, light.b/);
});
