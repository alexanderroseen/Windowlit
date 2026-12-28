// A lamp that is drawn in a room and is in its area in Home Assistant, but that nobody has put in a list, as the light behind a television. The quick card counts it to the room, so the pictures give it a place:
// without one, that lamp alone lit the whole room.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const F = '../custom_components/windowlit/www/windowlit/fn/', { withLoose } = await import(F + 'lamp-spots.js'), { areasOf, maskCss, roomLights } = await import(F + 'quick-lamp-sheet.js');
const S = (state) => ({ state, attributes: state === 'on' ? { brightness: 120 } : {} }), area = { ceiling: 'living', shelf: 'living', tv: 'living', beer: 'beer', wardrobe: 'wardrobe', far: 'living' };
const h = (on = []) => ({ language: 'en', states: Object.fromEntries(Object.keys(area).map((e) => ['light.' + e, S(on.includes(e) ? 'on' : 'off')])), entities: Object.fromEntries(Object.entries(area).map(([e, a]) => ['light.' + e, { area_id: a }])), devices: {} });
const every = [{ id: 'living', room: ['a', 'b'], light: ['light.ceiling', 'light.shelf'] }, { id: 'dressing', room: ['c'], light: ['light.wardrobe'] }], rooms = [{ id: 'a', box: [0, 0, 4, 4] }, { id: 'b', box: [4, 0, 8, 4] }, { id: 'c', box: [8, 0, 10, 4] }];
const centres = { 'light.ceiling': [2, 2, 2], 'light.shelf': [5, 1, 1], 'light.tv': [0.1, 1, 1.5], 'light.beer': [9, 2, 1], 'light.wardrobe': [9, 2, 3], 'light.far': [9, 1, 2] }, loose = { all: ['light.tv', 'light.beer', 'light.far', 'light.nowhere'], outside: [] };

test('the lamp behind the television gets a place in its room, one with an area of its own does not, and neither does one that stands in another room', () => {
  const l = withLoose(h(), every, loose, centres, rooms, h().states); assert.deepEqual(l.map((g) => g.light), [['light.ceiling', 'light.shelf', 'light.tv'], ['light.wardrobe']]); assert.deepEqual(every[0].light, ['light.ceiling', 'light.shelf'], 'the lists of the home are as they were');
});
test('a television that is off takes its lamp out of reach: it has its place all the same', () => { const H = h(); H.states['light.tv'] = S('unavailable'); assert.ok(withLoose(H, every, loose, centres, rooms, H.states)[0].light.includes('light.tv')); });
test('nothing loose, no areas, or two rooms in one area: the same groups as before', () => {
  assert.equal(withLoose(h(), every, { all: [], outside: [] }, centres, rooms, {}), every); assert.equal(withLoose(null, every, loose, centres, rooms, {}), every);
  const two = h(); two.entities['light.wardrobe'] = { area_id: 'living' }; assert.deepEqual(areasOf(two, every.map((g) => g.light)), [null, null]); assert.deepEqual(withLoose(two, every, loose, centres, rooms, two.states).map((g) => g.light), every.map((g) => g.light));
});
test('that lamp alone lights the wall it hangs on and not the whole room', () => {
  const H = h(['tv']), [lights] = roomLights(H, every.map((g) => g.light)); assert.ok(lights.includes('light.tv'));
  const room = (names) => ({ lights, box: [0, 0, 0.8, 0.4], lamps: names.map((n) => ({ entity: 'light.' + n, xy: [centres['light.' + n][0] / 10, centres['light.' + n][2] / 10] })) });
  assert.doesNotMatch(maskCss(H, room(['ceiling', 'shelf']), 1.3, 'm.png'), /gradient/); assert.match(maskCss(H, room(['ceiling', 'shelf', 'tv']), 1.3, 'm.png'), /at 1\.0% 15\.0%/);
});
