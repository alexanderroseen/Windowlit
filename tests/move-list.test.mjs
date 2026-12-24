/* Move, Choose: lights, plants and devices are in one list, room by room, so that they can be chosen without a pointer (UD-DV2). */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.customElements ??= { get: () => undefined, define() {} };
const { movable, byRoom } = await import('../custom_components/windowlit/www/windowlit/fn/move-list.js');
const at = { 'light.b10': [1, 1], 'light.b2': [1, 1], 'light.hidden': [1, 1], 'light.path': [50, 50], fern: [1, 1], bridge: [9, 9] };
const card = (own) => ({ _lampM: new Map(['light.b10', 'light.b2', 'light.hidden', 'light.path', 'light.nowhere'].map((e) => [e, {}])), _plantData: { fern: { type: 'Fern', nameLabel: 'Bertil' } }, _zbData: { bridge: { nameLabel: 'Bridge' } },
  _entMesh: new Map([['binary_sensor.door', { visible: false, userData: { nameLabel: 'Door' } }]]),
  _name: (e) => ({ 'light.b10': 'Lamp 10', 'light.b2': 'Lamp 2', 'light.path': 'Path' })[e], _isHidden: (t, id) => id === 'light.hidden',
  _finPlace: (t, id) => (at[id] ? { x: at[id][0], z: at[id][1] } : null), _roomAt: (x) => (x === 1 ? { nameLabel: 'Kitchen' } : x === 9 ? { nameLabel: 'Attic' } : null), ...own });
test('only the kinds that are being moved, never hidden things or things without a place', () => {
  assert.deepEqual(movable(card({})), []);
  assert.deepEqual(movable(card({ _lampMove: true })).map((x) => x.id), ['light.b10', 'light.b2', 'light.path']);
  assert.deepEqual(movable(card({ _plantMove: true })).map((x) => x.name), ['Fern Bertil']);
  assert.deepEqual(movable(card({ _entMove: true })), []);
});
test('rooms in order of name, the garden last, and Lamp 2 before Lamp 10', () => {
  const g = byRoom(movable(card({ _lampMove: true, _zbMove: true })), 'The garden');
  assert.deepEqual(g.map((x) => [x.name, x.list.map((y) => y.name)]), [['Attic', ['Bridge']], ['Kitchen', ['Lamp 2', 'Lamp 10']], ['The garden', ['Path']]]);
});
