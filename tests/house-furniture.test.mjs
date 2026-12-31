// The things a home was drawn with can be moved, turned, copied, hidden and replaced like the furniture of the model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FM_ID, canBeHidden, canBeMoved, deviceNames, family, furnitureMeasure, furnitureOf, layerOn, templates } from '../custom_components/windowlit/www/windowlit/fn/kit.js';

const box = (n, x, z, y = 0) => ({ n, d: [{ m: 'a', p: [x * 100, y * 100, z * 100, x * 100 + 80, y * 100 + 96, z * 100 + 48, x * 100 + 80, y * 100, z * 100], i: [0, 1, 2] }] });
const item = (type, nameLabel, x, z, y = 0) => ({ type, nameLabel, x: x + 0.4, z: z + 0.24, y, aimDir: 0, m: [80, 48, 96], f: ['#ffffff'] });
const house = () => ({
  object: [box('fm_chest', 1, 1), box('fm_carpet', 3, 1), box('fm_pendant', 3, 3, 2), box('fm_floorlamp', 5, 1), box('fm_deck1', 9, 9), box('fm_tele1', 6, 1), box('mobel_bank', 7, 1)],
  planItems: { fm_chest: item('flushChest', 'The chest', 1, 1), fm_carpet: item('shaggyRug', 'The rug', 3, 1), fm_pendant: item('ceilingLamp', 'The lamp', 3, 3, 2), fm_floorlamp: item('architectFloorLamp', 'The reading lamp', 5, 1), fm_deck1: item('plankDeck', 'The deck', 9, 9), fm_tele1: item('tvWall', 'The TV', 6, 1) },
  furnishings: { mobel_bank: ['mobel_bank'] }, tv: [{ obj: ['fm_tele1'] }], room: [], openings: [], material: {}, groups: {},
  hooks: { lampObject: { fm_pendant: 'light.a', fm_floorlamp: 'light.b' } }, lamps: [{ object: 'fm_floorlamp', x: 5.4, y: 0.9, z: 1.24 }],
});
await templates({ a: { type: "upDownWallLamp" } });

test('the drawn things can be moved, and what has a tool of its own or belongs to the ground stays', () => {
  const { d, nameLabel } = layerOn(house(), {}), can = Object.keys(d.furnishings).filter((g) => canBeMoved(d, g));
  assert.deepEqual(can.sort(), ['item_chest', 'item_floorlamp', 'item_matta_carpet', 'item_pendant', 'item_tele1', 'mobel_bank']);
  assert.equal(furnitureOf(d, 'fm_chest'), 'item_chest'); assert.ok(canBeMoved(d, 'fm_chest'), 'a tap hits the shape'); assert.ok(!can.some((g) => FM_ID.test(g)));
  assert.equal(nameLabel.item_chest, 'The chest'); assert.equal(nameLabel.fm_chest, 'The chest');
  assert.ok(canBeHidden(d, 'item_chest')); assert.ok(!canBeHidden(d, 'item_tele1'), 'the TV is tied to a player'); assert.ok(!canBeMoved(d, 'fm_unknown'));
});
test('a move is saved like any other, and the place is known to those who ask for the item', () => {
  const h = house(), { d, relocated } = layerOn(h, { item_chest: { x: 2.4, z: 1.24, y: 0, aimDir: 90 }, item_floorlamp: { x: 6.4, z: 1.24, y: 0, aimDir: 0 } }), o = d.object.find((x) => x.n === 'fm_chest').d[0].p;
  assert.ok(relocated.item_chest); assert.equal((Math.min(...o.filter((_, i) => i % 3 === 0)) + Math.max(...o.filter((_, i) => i % 3 === 0))) / 2, 240);
  assert.deepEqual([d.planItems.fm_chest.x, d.planItems.fm_chest.z, d.planItems.fm_chest.aimDir], [2.4, 1.24, 90]); assert.equal(d.lamps[0].x, 6.4, 'the light comes along');
  assert.equal(h.planItems.fm_chest.x, 1.4, 'the house itself is untouched'); assert.equal(h.furnishings.item_chest, undefined);
  assert.equal(furnitureMeasure(d, 'item_chest').x, 1.4, 'where it was, to put it back');
});
test('hidden, copied and replaced', () => {
  const a = layerOn(house(), { item_chest: { hidden: true } }).d; assert.ok(!a.object.some((o) => o.n === 'fm_chest')); assert.equal(a.planItems.fm_chest, undefined);
  const b = layerOn(house(), { fm_copy1: { copyOf: 'item_chest', nameLabel: 'Another', x: 4, z: 4, y: 0, aimDir: 0 } }).d; assert.ok(b.object.some((o) => o.n === 'fm_copy1')); assert.ok(b.object.some((o) => o.n === 'fm_chest'));
  assert.ok(!canBeMoved(b, 'fm_copy1'), 'what somebody added has its own panel');
  const c = layerOn(house(), { fm_newone1: { ...item('dresser', 'New', 1, 1), replaces: 'item_chest' } }).d; assert.ok(!c.object.some((o) => o.n === 'fm_chest')); assert.ok(c.object.some((o) => o.n === 'fm_newone1'));
});
test('a home that already names its groups keeps the names, so a saved move still counts', () => {
  const h = house(); h.furnishings.mobel_relax_byra = ['fm_chest']; const { d } = layerOn(h, { mobel_relax_byra: { x: 2.4, z: 1.24, y: 0, aimDir: 0 } });
  assert.equal(d.furnishings.item_chest, undefined); assert.equal(d.planItems.fm_chest.x, 2.4); assert.deepEqual(family(d, 'mobel_relax_byra'), ['fm_chest']);
  assert.equal(layerOn(h, {}).nameLabel.mobel_relax_byra, 'The chest', 'the list says what the thing is, not the name of the group');
  h.furnishings.mobel_relax_byra = ['fm_chest', 'fm_carpet']; assert.equal(layerOn(h, {}).nameLabel.mobel_relax_byra, 'The chest +1');
  h.furnitureName = { mobel_relax_byra: 'Grandma\'s chest' }; assert.equal(layerOn(h, {}).nameLabel.mobel_relax_byra, undefined, 'a name of its own comes first');
});
test('a lamp with a code for a name is called what Home Assistant calls it, and a name somebody wrote is kept', () => {
  const h = house(); Object.assign(h.planItems.fm_floorlamp, { nameLabel: 'lamp_by_the_sofa', ent: 'light.b' }); Object.assign(h.planItems.fm_pendant, { ent: 'light.a' });
  const { d } = layerOn(h, {}), states = { 'light.a': { attributes: { friendly_name: 'Pendant' } }, 'light.b': { attributes: { friendly_name: 'Reading lamp' } } };
  assert.deepEqual(deviceNames(d, { states }), { fm_floorlamp: 'Reading lamp', item_floorlamp: 'Reading lamp' }); assert.deepEqual(deviceNames(d, null), {});
});
test('two things with the same name are said once when something collides with them', async () => {
  globalThis.self ??= globalThis; const { Methods } = await import('../custom_components/windowlit/www/windowlit/fn/lock.js');
  const text = (l) => { const k = Object.create(Methods.prototype); return Object.assign(k, { _fmActive: { draft: { id: 'x' } }, _collisions: () => l, _itemsName: (n) => n.replace(/\d+$/, '') })._collisionText(); };
  assert.equal(text(['Wardrobe1', 'Wardrobe2']), ' Collides with wardrobe. You can save anyway.');
  assert.equal(text(['Wardrobe1', 'Wardrobe2', 'Chair1', 'Bed1']), ' Collides with wardrobe and chair and 1 more. You can save anyway.'); assert.equal(text([]), '');
  const k = Object.assign(Object.create(Methods.prototype), { _fmActive: { layer: () => ({}) }, _data: { planItems: { fm_a1: { type: 'diningTable' } } } }); assert.match(k._collisionSort('fm_a1'), /table/, 'a drawn thing is known by its type');
});
test('a wall lamp of the house is moved and replaced like the rest, and leaves no light behind', () => {
  const h = house(); h.object.push(box('fm_sconce', 5, 5, 1)); h.planItems.fm_sconce = { ...item('upDownWallLamp', 'By the door', 5, 5, 1), ent: 'light.c' };
  h.hooks.lampObject.fm_sconce = 'light.c'; h.lamps.push({ object: 'fm_sconce', x: 5.4, y: 1.5, z: 5.24 });
  const { d } = layerOn(h, {}); assert.ok(canBeMoved(d, 'fm_sconce')); assert.ok(canBeHidden(d, 'item_sconce')); assert.ok(canBeMoved(d, 'fm_pendant'), 'and so is a lamp in the ceiling');
  const c = layerOn(h, { fm_newone1: { ...item('upDownWallLamp', 'By the door', 8, 8, 1), ent: 'light.c', replaces: 'item_sconce' } }).d;
  assert.ok(!c.object.some((o) => o.n === 'fm_sconce')); assert.ok(!c.lamps.some((l) => l.object === 'fm_sconce')); assert.equal(c.hooks.lampObject.fm_newone1, 'light.c'); assert.equal(c.lamps.length, 1);
});
