import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { fades, fillColours, RoomFill } = await import(W + 'room-fill.js'), { darkShape } = await import(W + 'wall-light.js');

const cell = (y, room, z = 0) => [1, y, z, 0, 1, room, 0.25, 0.25], rooms = [{ id: 'a', floor: 0, storey: 0 }, { id: 'b', floor: 0, storey: 0 }, { id: 'up', floor: 2.6, storey: 1 }];

test('the light is strongest at the floor and gone higher up', () => {
  assert.equal(fades(0), 1); assert.equal(fades(1.5), 0); assert.equal(fades(3), 0);
  for (let h = 0; h < 1.5; h += 0.1) assert.ok(fades(h) > fades(h + 0.1));
});
test('only the low cells of a lit room on the shown storey get light, in the colour of its lamps', () => {
  const list = Float32Array.from([...cell(0.125, 0), ...cell(2.1, 0), ...cell(0.125, 1), ...cell(2.725, 2)]), lit = new Map([['a', [0.3, 0.2, 0.1]], ['up', [0.3, 0.3, 0.3]]]);
  const { show, colour } = fillColours({ rooms, list }, lit, 0); assert.deepEqual([...show], [1, 0, 0, 0]);
  assert.equal(colour.length, 16); assert.ok(Math.abs(colour[0] - 0.3) < 1e-6 && Math.abs(colour[1] - 0.2) < 1e-6);
  const F = darkShape(list, show); assert.ok(F.pos[1] < F.pos[7], 'the first two corners are the low ones'); assert.ok(colour[0] > colour[8], 'and have the most light');
  assert.deepEqual([...fillColours({ rooms, list }, lit, 1).show], [0, 0, 0, 1], 'a room upstairs is counted from its own floor');
});
test('a room is as strong as its lamps, only in the dark, and steps back for the chosen one', () => {
  const k = { _night: 1, _room: [{ id: 'a', strength: 1, floorColor: 0xffcc88 }, { id: 'b', strength: 0.3, floorColor: 0xffcc88 }, { id: 'c', strength: 0 }, { id: 'yard', strength: 1, outdoor: true, floorColor: 0xffffff }], _selected: 'g', _groupData: () => ({ room: ['a'] }) }, f = new RoomFill(k);
  const l = f.lit(0); assert.deepEqual([...l.keys()], ['a', 'b']); assert.ok(l.get('a')[0] > l.get('b')[0]);
  assert.equal(f.lit(1).get('a')[0], l.get('a')[0]); assert.ok(f.lit(1).get('b')[0] < 0.4 * l.get('b')[0]);
  k._night = 0; assert.equal(f.lit(0).size, 0);
});
test('nothing is drawn on Low, from outside, on a walk, or with a map of its own on the floors', () => {
  const k = { _scen: {}, _displayMode: 1, _q: 'medium', _night: 1, _room: [{ id: 'a', strength: 1, floorColor: 0xffcc88 }] };
  for (const more of [{ _q: 'low' }, { _displayMode: 0 }, { _gaOn: true }, { _lightLevel: { turnedOn: true } }, { _floorExtra: { a: { over: true } } }, { _lightShadow: false }]) {
    const f = new RoomFill({ ...k, ...more }); f.draw = () => assert.fail(JSON.stringify(more)); f.mesh = { visible: true, parent: k._scen }; f.update(0); assert.equal(f.mesh.visible, false);
  }
  let n = 0; const f = new RoomFill(k); f.draw = (lit, key) => { n++; f.key = key; f.data = k._data; }; f.update(0); f.update(0); assert.equal(n, 1, 'worked out again only when a lamp changes'); k._room[0].strength = 0.5; f.update(0); assert.equal(n, 2);
});
