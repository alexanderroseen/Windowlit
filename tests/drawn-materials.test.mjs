import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const { buildHouseEverything } = await import('../custom_components/windowlit/www/windowlit/fn/planbuild.js');
const corners = [[0, 0], [10, 0], [10, 8], [0, 8]];
const opening = (id, wall, type, t) => ({ id, wall, type, t, width: 1.4, height: 1.2, sill: 0.8 });
const plan = { v: 1, use: true, roof: 'gableRoof', wallList: corners.map((a, i) => ({ id: 'w' + i, a, b: corners[(i + 1) % 4], t: 0.2 })), room: [{ id: 'r1', nameLabel: 'Room', p: corners }],
  openings: [opening('o1', 'w0', 'windowPane', 3), opening('o2', 'w1', 'door', 3), opening('o3', 'w2', 'slidingDoor', 4), opening('o4', 'w3', 'glazing', 4), opening('o5', 'w2', 'garageDoor', 8)] };
test('a drawn home defines every material it uses, and its windows can be seen through', async () => {
  const house = await buildHouseEverything(plan), used = new Set(house.object.flatMap((o) => o.d.map((p) => p.m)));
  assert.ok(used.has('glass'), 'the drawing has a window');
  assert.deepEqual([...used].filter((m) => !house.material[m]), []);
  assert.ok(house.material.glass.o < 1);
});
