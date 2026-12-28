import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const { membersOf, viewHass } = await import('../custom_components/windowlit/www/windowlit/fn/quick-render.js');
const { northOf } = await import('../custom_components/windowlit/www/windowlit/fn/sk-vy.js');
const { inTurns, LightDistribution } = await import('../custom_components/windowlit/www/windowlit/fn/light-budget.js');

test('compass: the room file of the picture that is shown decides, also over an older common file', () => {
  const pj = { groups: [1], images: { portrait: { compassDegrees: 43 }, landscape: { compassDegrees: 43 } } };
  const [p, o] = northOf({ north: 132.8 }, { north: 90 }, true, pj); assert.equal(o, 'portrait'); assert.equal(p.images.portrait.compassDegrees, 90); assert.deepEqual(p.groups, [1]);
  assert.equal(northOf({ north: 132.8 }, null, false, pj)[0].images.landscape.compassDegrees, 132.8);
  assert.equal(northOf({}, null, false, pj)[0].images.landscape.compassDegrees, 43, 'a room file that says nothing');
  assert.equal(pj.images.landscape.compassDegrees, 43); assert.deepEqual(northOf(null, null, false, null), [{}, 'landscape']);
});
test('a light group without contact keeps the lamps the room had', () => {
  const S = { 'light.g': { state: 'unavailable', attributes: {} }, 'light.h': { state: 'on', attributes: { entity_id: ['light.c'] } }, 'light.x': { state: 'off', attributes: {} } };
  const was = [{ id: 'study', lamps: ['light.a', 'light.b', 'light.c'].map((entity) => ({ entity })) }];
  assert.deepEqual(membersOf([{ id: 'study', light: ['light.g', 'light.h'] }], S, was), { 'light.g': ['light.a', 'light.b'] });
  assert.deepEqual(membersOf([{ id: 'study', light: ['light.h', 'light.x'] }], S, was), {}); assert.deepEqual(membersOf([{ id: 'other', light: ['light.g'] }], S, undefined), {});
});
test('a picture has the ordinary white of every lamp, and one without contact is lit like the others', () => {
  const h = { states: { 'light.a': { state: 'on', attributes: { rgb_color: [255, 0, 0], color_mode: 'rgb', friendly_name: 'A' } }, 'light.b': { state: 'unavailable', attributes: {} } } };
  const v = viewHass(h, new Set(['light.a', 'light.b']), ['light.a', 'light.b', 'light.c'], 0, null, { 'light.g': ['light.a'] });
  assert.equal(v.states['light.a'].attributes.rgb_color, null); assert.equal(v.states['light.a'].attributes.color_mode, null); assert.equal(v.states['light.a'].attributes.friendly_name, 'A');
  assert.equal(v.states['light.b'].state, 'on'); assert.equal(v.states['light.b'].attributes.brightness, 220); assert.equal(v.states['light.c'].state, 'off');
  assert.deepEqual(v.states['light.g'].attributes.entity_id, ['light.a']); assert.deepEqual(h.states['light.a'].attributes.rgb_color, [255, 0, 0]);
});
test('a home with more lamps than lights: the rooms that went without are drawn whole, in as few turns as they fit in', () => {
  const room = (id, n) => Array.from({ length: n }, (_, i) => `light.${id}${i}`), rooms = [room('a', 8), room('b', 5), room('c', 5), room('d', 5), ['light.out']], all = new Set(rooms.flat());
  const t = inTurns(rooms, all, new Set(['light.b4', 'light.c0', 'light.d1', 'light.out']), 11);
  assert.deepEqual(t, [[...rooms[1], ...rooms[2], 'light.out'], rooms[3]]); assert.deepEqual(inTurns(rooms, all, new Set()), []); assert.deepEqual(inTurns(rooms), []);
  assert.equal(inTurns([room('x', 30)], new Set(room('x', 30)), new Set(['light.x29'])).length, 1, 'a room larger than the lights is still drawn');
});
test('the distribution says which lamps wanted a light and which got none', () => {
  const L = () => ({ position: { copy() {} }, color: { copy() {} }, isPointLight: true }), at = (ent, x, o = {}) => ({ ent, pos: { x, z: 0 }, colour: {}, ...o });
  const f = new LightDistribution({ _point: [L(), L()], _spot: [], _withoutMotion: () => true });
  f.distribute([at('light.a', 1), at(undefined, 2, { lit: ['light.b', 'light.c'] }), at('light.d', 3)], (k) => 9 - k.pos.x, () => ({ I: 1, dist: 5 }));
  assert.deepEqual([...f.asked], ['light.a', 'light.b', 'light.c', 'light.d']); assert.deepEqual([...f.missed], ['light.d']);
});
