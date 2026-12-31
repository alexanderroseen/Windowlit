/* The rooms of a floor apart: each room keeps its side of the others, nobody stands on another, and only the picture changes. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const W = '../custom_components/windowlit/www/windowlit/', { piecesOf, edgesOf, placesOf, roomsOf } = await import(W + 'fn/rooms-apart.js');
const rect = (id, a, b, c, d) => ({ id, box: [a, b, c, d], poly: [[a, b], [c, b], [c, d], [a, d]] });
const boxes = (l, [x, z] = [0, 0]) => l.map((q) => [Math.min(q.l0, q.l1) + x, q.z0 + z, Math.max(q.r0, q.r1) + x, q.z1 + z]);
const over = (a, b, m = 0) => a.some((p) => b.some((q) => p[0] < q[2] + m && q[0] < p[2] + m && p[1] < q[3] + m && q[1] < p[3] + m));
const area = (l) => l.reduce((s, q) => s + (q.z1 - q.z0) * ((q.r0 - q.l0) + (q.r1 - q.l1)) / 2, 0);

test('a room is cut into pieces that are the whole room, whatever its shape', () => {
  assert.equal(piecesOf(rect('a', 0, 0, 4, 3)).length, 1);
  const l = piecesOf({ poly: [[0, 0], [6, 0], [6, 2], [2, 2], [2, 5], [0, 5]] }); assert.equal(l.length, 2); assert.ok(Math.abs(area(l) - 18) < 1e-6);
  const slanted = piecesOf({ poly: [[0, 0], [4, 0], [6, 4], [0, 4]] }); assert.equal(slanted.length, 1); assert.ok(Math.abs(area(slanted) - 20) < 1e-6);
  const u = piecesOf({ poly: [[0, 0], [6, 0], [6, 4], [4, 4], [4, 1], [2, 1], [2, 4], [0, 4]] }); assert.ok(Math.abs(area(u) - 18) < 1e-6);
  assert.deepEqual(piecesOf({ box: [0, 0, 2, 2] }).length, 1);
});
test('half a wall goes with each of two rooms, and all of an outer wall', () => {
  const e = edgesOf([rect('a', 0, 0, 4, 3), rect('b', 4.2, 0, 8, 3)].flatMap(piecesOf)); assert.ok(e[0][1] > 0.05 && e[0][1] < 0.13, String(e[0][1])); assert.equal(e[0][0], 0.4);
  assert.equal(edgesOf([rect('a', 0, 0, 4, 3), rect('b', 4, 0, 8, 3)].flatMap(piecesOf))[0][1], 0);
});
test('neighbours get the gap between them and keep their sides, round the middle of the house', () => {
  const [a, b, c] = placesOf([rect('a', 0, 0, 4, 3), rect('b', 4, 0, 8, 3), rect('c', 0, 3, 8, 6)].map(piecesOf), 2);
  assert.equal(b[0] - a[0], 2); assert.equal(c[1] - a[1], 2); assert.equal(a[0] + b[0], 0); assert.equal(c[0], 0, 'the long room stands in the middle');
});
test('a hall in the shape of an L and the room in its corner part both ways', () => {
  const p = placesOf([{ poly: [[0, 0], [6, 0], [6, 2], [2, 2], [2, 6], [0, 6]] }, rect('b', 2, 2, 6, 6)].map(piecesOf), 1.5); assert.equal(p[1][0] - p[0][0], 1.5); assert.equal(p[1][1] - p[0][1], 1.5);
});
test('a room in the middle of another one still gets a place', () => {
  const ring = { poly: [[0, 0], [9, 0], [9, 9], [0, 9], [0, 0.001], [3, 3], [3, 6], [6, 6], [6, 3], [3, 3]] }, p = placesOf([ring, rect('b', 3, 3, 6, 6)].map(piecesOf), 1.5); assert.ok(p.flat().every(Number.isFinite));
});
test('in every example home the rooms come apart without standing on each other', () => {
  const dir = new URL(W + 'demo_homes/', import.meta.url);
  for (const f of readdirSync(dir)) {
    const d = JSON.parse(readFileSync(new URL(f, dir), 'utf8')), all = (d.room || []).map((r) => ({ ...r, poly: r.p }));
    for (const s of new Set(all.map((r) => r.storey || 0))) {
      const own = roomsOf({ room: all.map((r) => ({ ...r, box: [0, 0, 1, 1] })), roomGroups: [] }, s).map((l) => l.flatMap(piecesOf)), to = placesOf(own, 1.5);
      for (let i = 0; i < own.length; i++) for (let j = 0; j < i; j++) assert.ok(!over(boxes(own[i], to[i]), boxes(own[j], to[j]), -0.01), `${f} floor ${s}: ${i} and ${j}`);
    }
  }
});
test('the parts of one room go together', () => {
  const room = ['hall', 'corridor', 'kitchen'].map((id, i) => ({ ...rect(id, i, 0, i + 1, 1), storey: 0 })), l = roomsOf({ room: [...room, { ...rect('up', 0, 0, 1, 1), storey: 1 }], roomGroups: [{ id: 'g', room: ['hall', 'corridor'] }] }, 0);
  assert.deepEqual(l.map((q) => q.map((r) => r.id)), [['hall', 'corridor'], ['kitchen']]);
});
test('an outer wall that meets another room for a part of the way is whole where nobody is beyond it: its window and its lantern go with the room', async () => {
  const { edgesOf, piecesOf, splitOf } = await import('../custom_components/windowlit/www/windowlit/fn/rooms-apart.js'), room = (id, x0, z0, x1, z1) => ({ id, box: [x0, z0, x1, z1], poly: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] });
  const cut = (...l) => splitOf(l.map((r) => piecesOf(r).map((q) => ({ ...q, id: r.id })))), at = (l) => l.flat().map((q) => [q.id, q.l0, q.r0, q.z0, q.z1]);
  const l = cut(room('bed', 0, 0, 4, 4), room('hall', 3, -4, 6, 0)); assert.deepEqual(at(l), [['bed', 0, 3, 0, 4], ['bed', 3, 4, 0, 4], ['hall', 3, 4, -4, 0], ['hall', 4, 6, -4, 0]]);
  const e = edgesOf(l.flat()); assert.equal(e[0][2], 0.4, 'the outer part goes with all of its wall'); assert.equal(e[1][2], 0, 'the part against the hall is halved'); assert.equal(e[0][1], 0, 'the two parts of the room meet without a gap');
  assert.equal(cut(room('a', 0, 0, 4, 4), room('b', 4, 0, 8, 4)).flat().length, 2, 'rooms that share a whole wall stay in one piece'); assert.equal(cut(room('a', 0, 0, 4, 4), room('b', 3.8, -4, 8, 0)).flat().length, 2, 'a corner is not worth a piece');
});
