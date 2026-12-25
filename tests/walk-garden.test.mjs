import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Walk around: out through every outer door to the lawn, the deck and the driveway, and no further than the garden goes.
globalThis.self = globalThis;
const base = '../custom_components/windowlit/www/windowlit/';
const V = await import(base + 'fn/walk.js');
const { buildHouseEverything } = await import(base + 'fn/planbuild.js');
const home = (n) => JSON.parse(readFileSync(new URL(base + `demo_homes/${n}.json`, import.meta.url), 'utf8'));
const poly = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const deck = { id: 'deck', p: poly(9.5, 9.15, 13.5, 12), h: 0.45, stairs: { edge: 2, pos: 1, width: 1.4 } };
const garden = (more) => ({ ...home('villa-1-storey'), plot: { p: poly(-8, -8, 30, 20) }, deck: [deck],
  mark: [{ id: 'lawn', sort: 'grass', p: poly(-7, 10, 13, 19) }, { id: 'drive', sort: 'asphalt', p: poly(14, 9.2, 20, 20) }, { id: 'pool', sort: 'pool', p: poly(-6, 13, -2, 17) }, { id: 'pond', sort: 'water', p: poly(3, 14, 6, 17) }],
  lines: [{ id: 'h', sort: 'hedge', p: [[-7.7, 18], [13, 18]], h: 1.4 }], ...more });
const DOORS = { hall: [7, 8.3], 'glass wall': [11, 8.3], garage: [17, 8.3], shed: [23.5, 2.4] };
async function world(plan) {
  const d = await buildHouseEverything(plan), N = V.buildNetwork(d, V.limits(d)), r = plan.room[0], b = d.room.find((x) => x.id === r.id).box;
  const dx = b[0] - Math.min(...r.p.map((q) => q[0])), dz = b[1] - Math.min(...r.p.map((q) => q[1]));
  const cell = ([x, z], s = 0.4) => V.nearestFree(N, x + dx, z + dz, [x + dx - s, z + dz - s, x + dx + s, z + dz + s]);
  return { d, N, cell, floor: ([x, z]) => N.floor[N.iz(z + dz) * N.W + N.ix(x + dx)], goes: (a, q) => { const s = cell(a), g = cell(q); return s >= 0 && g >= 0 && !!V.reachable(N, s)[g]; }, road: (a, q) => V.road(N, cell(a), cell(q)) };
}

test('every outer door leads to the lawn, the deck and the driveway', async () => {
  const w = await world(garden());
  for (const [n, from] of Object.entries(DOORS)) for (const [m, to] of Object.entries({ lawn: [0, 11], deck: [11.5, 11], driveway: [17, 14] })) assert.ok(w.goes(from, to), `${n} to the ${m}`);
  assert.ok(w.road([7, 8.3], [7, 9.9]).length < 25, 'straight out through the front door');
});

test('water, a hedge, a fence and the boundary stop', async () => {
  const w = await world(garden({ lines: [{ id: 'h', sort: 'hedge', p: [[-8, 18], [30, 18]], h: 1.4 }, { id: 'f', sort: 'fence', p: [[-8, -4], [30, -4]], h: 1.1 }] })), hall = DOORS.hall;
  for (const [n, to] of Object.entries({ pool: [-4, 15], pond: [4.5, 15.5], 'behind the hedge': [0, 19.2], 'behind the fence': [5, -6.5], 'the street': [17, 22], 'the neighbour': [-10, 5] })) assert.equal(w.goes(hall, to), false, n);
  assert.ok(w.goes(hall, [0, 17]), 'in front of the hedge');
});

test('a bridge over the water carries', async () => {
  const w = await world(garden({ deck: [{ id: 'bridge', p: poly(-7, 14.4, -1, 15.6), h: 0.3, railing: 'none' }] }));
  assert.ok(w.goes(DOORS.hall, [-4, 15])); assert.equal(w.goes(DOORS.hall, [-4, 13.6]), false);
});

test('a high deck is reached by its stairs, and only by them', async () => {
  const high = { ...deck, p: poly(9.5, 13, 13.5, 16), h: 0.9 };
  assert.ok((await world(garden({ lines: [], deck: [high] }))).goes(DOORS.hall, [11.5, 14.5]));
  assert.equal((await world(garden({ lines: [], deck: [{ ...high, stairs: null }] }))).goes(DOORS.hall, [11.5, 14.5]), false);
});

test('on a slope the feet follow the ground', async () => {
  const w = await world(garden({ height: [{ x: 0, z: -8, h: 1.5 }, { x: 10, z: 19, h: -1 }, { x: 28, z: 19, h: -1 }] }));
  assert.ok(w.floor([17, 18]) < -1, String(w.floor([17, 18]))); assert.ok(w.floor([0, -7]) > 0.3); assert.ok(Math.abs(w.floor([3, 7]) - 0.04) < 0.02, 'the kitchen keeps its floor');
  assert.ok(w.goes(DOORS.hall, [17, 14]));
});

test('without a drawn plot the garden ends where the ground does; a boundary beside the house is not used', async () => {
  const { plot, mark, lines, tree, height, ...bare } = home('villa-1-storey'), w = await world(bare), [x0, , , z1] = w.d.mark.plot;
  assert.ok(w.goes(DOORS.hall, [7, 11])); assert.deepEqual(V.plotRing(w.d)[0], [x0, w.d.mark.plot[1]]);
  const R = V.reachable(w.N, w.cell(DOORS.hall)); for (let i = 0; i < w.N.W; i++) assert.equal(R[w.N.iz(z1 + 0.5) * w.N.W + i], 0);
  assert.deepEqual(V.plotRing({ ...w.d, plotBoundary: [[500, 500], [510, 500], [510, 510]] }), V.plotRing(w.d));
});

test('nobody walks out of a flat', async () => {
  for (const n of ['flat-2-rooms', 'flat-two-levels']) {
    const d = await buildHouseEverything(home(n)), N = V.buildNetwork(d, V.limits(d)), R = V.largestThePart(N, d.room), ground = Math.fround(N.ground);
    assert.ok(R.some(Boolean), n); for (let k = 0; k < R.length; k++) if (R[k]) assert.notEqual(N.floor[k], ground, n);
    assert.deepEqual(V.outdoorPlaces(d), []);
  }
});

test('a drawn garden can be chosen under Go to; named places of the home win', async () => {
  const { d } = await world(garden());
  assert.deepEqual(V.outdoorPlaces(d).map((p) => p.nameLabel).sort(), ['Deck', 'Driveway', 'Lawn']);
  assert.deepEqual(V.outdoorPlaces(d).map((p) => p.var).sort(), ['on the deck', 'on the driveway', 'on the lawn'], '"You are on the lawn", not "at Lawn"');
  const own = [{ id: 'a', nameLabel: 'Terrace', box: [0, 0, 1, 1] }]; assert.deepEqual(V.outdoorPlaces({ ...d, patios: own }), own);
});
