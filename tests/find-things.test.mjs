// A thing is found by its name, whatever word is in it, and the pieces of it are not things of their own (SOK-ORD).
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/', { candidates, search } = await import(W + 'find.js');
const nice = (n) => { const t = n.replace(/^mobel_/, '').split('_').filter((w) => !/^\d+$/.test(w)).join(' '); return t[0].toUpperCase() + t.slice(1); };
function card(names, furnishings, called = {}) {
  const box = new Map(names.map((n) => [n, 1])), k = { _data: { object: names.map((n) => ({ n, d: [] })), ...(furnishings ? { furnishings } : {}) }, _hass: { states: {} }, _meshPerName: {}, _objBox: () => box, profileAllows: () => true, isAdmin: () => true, _error(a, e) { throw e; }, _entAnchor: () => ({}) };
  k._isItems = (n) => box.has(n); k._plotItem = () => null; k._itemsName = (n) => called[n] || nice(n); return k;
}
const found = (k, q) => search(k, q).map((x) => x.nm);
test('a word that is also a word for a piece hides nothing', () => {
  const k = card(['solar_panel', 'power_bank', 'ram_shelf', 'bicycle_lock', 'shopping_list', 'garage_bicycle_lock', 'bookcase']);
  for (const [q, nm] of [['solar', 'Solar panel'], ['panel', 'Solar panel'], ['power', 'Power bank'], ['ram', 'Ram shelf'], ['bicycle', 'Bicycle lock'], ['shopping', 'Shopping list'], ['garage', 'Garage bicycle lock']]) assert.ok(found(k, q).includes(nm), nm);
});
test('a thing that is only pieces is one row, and is found by the word for a piece', () => {
  const parts = ['mobel_stove_back', 'mobel_stove_chimney', 'mobel_stove_door_0', 'mobel_stove_door_1'], k = card([...parts, 'mobel_desk', 'mobel_desk_leg_0', 'mobel_webcam'], { mobel_stove: parts, mobel_desk: ['mobel_desk', 'mobel_desk_leg_0', 'mobel_webcam'] });
  assert.deepEqual(candidates(k).map((x) => x.nm).sort(), ['Desk', 'Stove', 'Webcam']); assert.deepEqual(found(k, 'chimney'), ['Stove']); assert.deepEqual(found(k, 'leg'), ['Desk']); assert.equal(search(k, 'stove')[0].id, parts[0], 'a mesh that is there');
});
test('a name somebody gave counts before a word for a piece', () => {
  const k = card(['a_pot', 'mobel_plant_pot', 'mobel_plant'], { mobel_plant: ['mobel_plant', 'mobel_plant_pot'] }); assert.deepEqual(found(k, 'pot'), ['A pot', 'Plant']);
});
