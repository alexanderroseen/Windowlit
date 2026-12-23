import test from 'node:test';
import assert from 'node:assert/strict';
import { placed, showWaiting, waiting, waitingPlace } from '../custom_components/windowlit/www/windowlit/fn/lamps-waiting.js';

const rooms = [{ box: [4, 10, 8, 14] }, { box: [8, 9, 12, 14] }];
test('lamps without a room wait beside the house, never in it', () => {
  for (let i = 0; i < 60; i++) { const [x, z] = waitingPlace(rooms, i); assert.ok(x <= 2.5, `${i}: ${x}`); assert.ok(z >= 9 && z < 21.1); }
  assert.equal(new Set(Array.from({ length: 60 }, (_, i) => waitingPlace(rooms, i).map((v) => v.toFixed(2)).join())).size, 60);
  assert.deepEqual(waitingPlace([], 0), [-1.5, 0]);
});
test('they are drawn only while lamps are placed, and stay once they have been given a place', () => {
  const lamp = (waits) => ({ waits, meshes: [{ visible: true }] }), a = lamp(true), b = lamp(false), card = { _newerL: { a, b }, _entOnCat: () => false };
  const seen = () => [a, b].map((L) => L.meshes[0].visible);
  assert.equal(waiting(card).length, 1); showWaiting(card); assert.deepEqual(seen(), [false, true]);
  card._lampMove = true; showWaiting(card); assert.deepEqual(seen(), [true, true]);
  placed(a); card._lampMove = false; showWaiting(card); assert.deepEqual(seen(), [true, true]); assert.equal(waiting(card).length, 0);
});
test('a card that has not read its lamps yet has none waiting', () => assert.deepEqual(waiting({}), []));
