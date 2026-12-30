/* Spotlights in rows: how many fit, where they hang, and that a row is the same as spotlights that are put there one by one. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, lampHome, sources, cost } from './lamp-home.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
const R = await import(F + 'spot-rows.js'), K = await import(F + 'kit.js'), { validRow } = await import(F + 'spot-row-rule.js'), { feet, readFeet } = await import(F + 'feet.js');

const near = (a, b, by = 0.02, why = '') => assert.ok(Math.abs(a - b) <= by, `${why} ${a} is not ${b}`), xs = (L) => L.at.map((p) => p[0]), zs = (L) => L.at.map((p) => p[1]);
const wall = (id, a, b, more) => ({ id, a, b, t: 0.2, storey: 0, ...more }), round = (P, n, storey = 0) => P.map((p, i) => wall(n + i, p, P[(i + 1) % P.length], { storey }));
/* A house drawn on the middle of walls that are 0.2 m thick: a room drawn 4.2 x 4.2 is 4 x 4 inside. The card moves the drawing, so everything is measured from the first corner of the first room. */
async function house(rooms, { items = [], more = [], parts, storeys = 1, form = 'flat' } = {}) {
  const d0 = await drawn({ v: 1, use: true, ceilHeight: 2.4, storeys, building: { type: 'villa' }, roof: form, bodyList: [{ id: 'k1', storeys, ceilHeight: 2.4, roof: { form, slope: 30, parts } }],
    wallList: [...rooms.flatMap((r, i) => round(r.p, 'abcdefgh'[i], r.storey)), ...more], openings: [], room: rooms.map((r, i) => ({ id: 'r' + i, nameLabel: 'R' + i, storey: 0, ...r })) });
  const o = d0.room[0].poly[0], dx = o[0] - rooms[0].p[0][0], dz = o[1] - rooms[0].p[0][1], saved = Object.fromEntries(items.map((f, i) => ['fm_item' + i, { nameLabel: 'Thing', y: d0.room[0].y, aimDir: 0, f: ['#eeece6', '#9aa0a6'], ...f, x: f.x + dx, z: f.z + dz }]));
  await K.templates(saved); const { d } = K.layerOn(d0, saved), S = d.room.map((r) => R.shapeOf(d, r));
  return { d, saved, S: S[0], all: S, room: d.room, dx, dz, lay: (plan, i = 0, o) => { const L = R.lay(S[i], plan, o); return { ...L, at: L.at.map(([x, z]) => [x - dx, z - dz]), raw: L.at }; } };
}
const box = (w, d, x = 0, z = 0) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const fine = (S, L, n, why = '') => { assert.equal(L.skipped, 0, why); assert.equal(L.at.length, n, why); for (const p of L.raw || L.at) assert.ok(R.allowed(S, p), `${why}: ${p} hangs in a wall or outside`); };
let number = 0; const newId = () => 'fm_new' + String(++number).padStart(4, '0');
const ITEM = { type: 'recessedSpot', nameLabel: 'Spot', m: [9, 9, 1], f: ['#f4f3ef', '#50525b'] };
const make = (h, plan, ent, i = 0) => R.firstRow(h.all[i], plan, { item: { ...ITEM, ...(ent ? { ent } : {}) }, newId, rowId: 'row_' + String(++number).padStart(6, '0'), names: (n) => `Spot ${n + 1}`, yAt: () => h.room[i].y });
const HALL = box(3.2, 2.7), CORRIDOR = box(12.2, 1.3), KITCHEN = box(4.2, 3.2);

test('four in the hall: two rows of two, half as far to the wall as to each other', async () => {
  const h = await house([{ p: HALL }]), L = h.lay({ kind: 'room', count: 4 }); fine(h.S, L, 4); assert.equal(L.rows, 2);
  assert.deepEqual(L.at.map((p) => p.map((v) => Math.round(v * 1000) / 1000)), [[0.85, 0.725], [2.35, 0.725], [0.85, 1.975], [2.35, 1.975]]); near(L.gap, 1.5); near(L.edge, 0.75); near(L.rowGap, 1.25);
});
test('ten in the corridor: one row in the middle', async () => {
  const h = await house([{ p: CORRIDOR }]), L = h.lay({ kind: 'room', count: 10 }); fine(h.S, L, 10); assert.equal(L.rows, 1); near(L.gap, 1.2); near(xs(L)[0], 0.7); near(xs(L)[9], 11.5); for (const z of zs(L)) near(z, 0.65);
  assert.deepEqual(R.suggest(h.S, { kind: 'room' }), { count: 9, rows: 1, guess: true });
});
test('five along the worktop: over its front edge, and round the corner of an L', async () => {
  const row = (x, z, w, aimDir = 0) => ({ type: 'kitchenRow', x, z, aimDir, m: [w, 61, 91] }), h = await house([{ p: KITCHEN }], { items: [row(1.8, 0.42, 300)] }), [b] = R.benchLines(h.d, h.saved, h.room[0]); near(b.long, 3, 0.05);
  const plan = { kind: 'bench', line: b.line }, L = h.lay({ ...plan, count: 5 }); fine(h.S, L, 5); near(L.gap, 0.6); for (const z of zs(L)) near(z, 0.735, 0.03); near(Math.min(...xs(L)), 0.6, 0.04); near(Math.max(...xs(L)), 3, 0.04); assert.equal(R.suggest(h.S, plan).count, 5);
  for (const z of zs(h.lay({ ...plan, count: 5, off: 0.2 }))) near(z, 0.935, 0.03, 'further into the room');
  const c = await house([{ p: KITCHEN }], { items: [row(1.6, 0.42, 300), row(0.42, 1.93, 240, 90)] }), [e] = R.benchLines(c.d, c.saved, c.room[0]), M = c.lay({ kind: 'bench', line: e.line, count: 8 }); assert.equal(e.line.length, 3); fine(c.S, M, 8); assert.ok(M.at.some((p) => p[1] > 1.2) && M.at.some((p) => p[0] > 1.5));
});
test('over an island the row goes through its middle', async () => {
  const h = await house([{ p: box(5.2, 5.2) }], { items: [{ type: 'kitchenIsland', x: 2.6, z: 2.6, m: [180, 80, 91] }] }), [b] = R.benchLines(h.d, h.saved, h.room[0]), L = h.lay({ kind: 'bench', line: b.line, count: 3 }); fine(h.S, L, 3); for (const z of zs(L)) near(z, 2.6, 0.05); near(xs(L)[1], 2.6, 0.03);
});
test('along a wall: a distance from it, and the same half way at the ends', async () => {
  const h = await house([{ p: HALL }]), W = R.wallLines(h.S); assert.equal(W.length, 4); near(W[0].long, 3);
  for (const w of W) { const L = h.lay({ kind: 'wall', line: w.line, count: 3, off: 0.5 }); fine(h.S, L, 3); near(L.gap, w.long / 3); near(L.edge, w.long / 6); const [[ax, az], [bx, bz]] = w.line; for (const [x, z] of L.raw) near(Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / w.long, 0.5, 0.01, 'from the wall'); }
});
test('the measures can be changed: between them, to the wall and between the rows', async () => {
  const h = await house([{ p: box(6.2, 4.2) }]), at = (more) => h.lay({ kind: 'room', count: 6, rows: 2, ...more });
  let L = at({ gap: 1 }); fine(h.S, L, 6); near(xs(L)[1] - xs(L)[0], 1); near(xs(L)[1], 3.1); assert.equal(L.tight, false);
  L = at({ edge: 0.4 }); near(xs(L)[0], 0.5); near(xs(L)[2], 5.7); near(zs(L)[0], 0.5); near(zs(L)[5], 3.7);
  L = at({ rowGap: 1 }); near(zs(L)[5] - zs(L)[0], 1); near(xs(L)[1] - xs(L)[0], 2);
  L = at({ gap: 9 }); assert.equal(L.tight, true, 'it says that the measure did not fit'); fine(h.S, L, 6); near(L.edge, 0.095);
});
test('an L-shaped room gets rows in both parts, and a corridor round a corner one row in each leg', async () => {
  const L = [[0, 0], [6.2, 0], [6.2, 2.2], [3.2, 2.2], [3.2, 5.2], [0, 5.2]], h = await house([{ p: L }]);
  for (let n = 1; n <= 24; n++) fine(h.S, h.lay({ kind: 'room', count: n }), n, `${n} in an L`);
  const eight = h.lay({ kind: 'room', count: 8 }); assert.ok(eight.at.filter((p) => p[0] > 3.2).length >= 2 && eight.at.filter((p) => p[1] > 2.2).length >= 2);
  const legs = [[0, 0], [6.2, 0], [6.2, 1.2], [1.2, 1.2], [1.2, 5.2], [0, 5.2]], c = await house([{ p: legs }]), T = c.lay({ kind: 'room', count: 10 }); fine(c.S, T, 10); assert.equal(T.rows, 1);
  for (const [x, z] of T.at) assert.ok(Math.abs(z - 0.6) < 0.02 || Math.abs(x - 0.6) < 0.02, `${x}, ${z} is in the middle of a leg`);
  assert.ok(T.at.filter((p) => p[1] > 1.2).length >= 3); const all = T.at.flatMap((p, i) => T.at.slice(i + 1).map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))); assert.ok(Math.min(...all) > 0.7, 'none are close together at the corner');
});
test('a slanted room, a turned room and a triangle: every one hangs inside, and the rows follow the room', async () => {
  const v = Math.PI / 6, turn = ([x, z]) => [4 + x * Math.cos(v) - z * Math.sin(v), x * Math.sin(v) + z * Math.cos(v)];
  for (const [name, p] of Object.entries({ slanted: [[0, 0], [6, 0], [4, 4], [0, 4]], turned: box(6.2, 3.2).map(turn), triangle: [[0, 0], [6, 0], [0, 5]], five: [[0, 0], [5, 0], [6, 3], [3, 5], [0, 4]] })) {
    const h = await house([{ p }]); for (let n = 1; n <= 16; n++) fine(h.S, h.lay({ kind: 'room', count: n }), n, `${n} in ${name}`); for (const w of R.wallLines(h.S)) fine(h.S, h.lay({ kind: 'wall', line: w.line, count: 3 }), 3, `along a wall of ${name}`);
    if (name === 'turned') { const [a, b] = h.lay({ kind: 'room', count: 3, rows: 1 }).at; near(Math.atan2(b[1] - a[1], b[0] - a[0]), v, 0.01); near(Math.hypot(b[0] - a[0], b[1] - a[1]), 2); }
  }
});
test('a narrow room, and one where they do not all fit', async () => {
  const h = await house([{ p: box(3.2, 0.6) }]), L = h.lay({ kind: 'room', count: 4 }); fine(h.S, L, 4); assert.equal(L.rows, 1); for (const z of zs(L)) near(z, 0.3);
  const s = await house([{ p: box(0.8, 0.6) }]), M = s.lay({ kind: 'room', count: 60 }); assert.ok(M.skipped > 0); assert.equal(M.at.length + M.skipped, 60); for (const p of M.raw) assert.ok(R.allowed(s.S, p)); assert.equal(R.suggest(s.S, { kind: 'room' }).count, 1);
  const t = await house([{ p: box(3.2, 0.35) }]); assert.equal(t.lay({ kind: 'room', count: 3 }).at.length, 0, 'nothing fits between two walls 15 cm apart');
});
test('a wall that stands in the room and a chimney in the corner are gone round', async () => {
  const h = await house([{ p: box(6.2, 4.2) }], { more: [wall('x', [3.1, 0], [3.1, 2.6])] }); assert.ok(h.S.slabs.length, 'the wall in the room is seen');
  for (const n of [1, 3, 5, 6, 9, 10]) { const L = h.lay({ kind: 'room', count: n, rows: n === 10 ? 2 : undefined }); fine(h.S, L, n); for (const [x, z] of L.at) assert.ok(z > 2.6 + 0.09 || Math.abs(x - 3.1) > 0.19, `${x}, ${z} is in the wall`); }
  const c = await house([{ p: [[0.7, 0], [6.2, 0], [6.2, 4.2], [0, 4.2], [0, 0.7], [0.7, 0.7]] }]), L = c.lay({ kind: 'room', count: 6 }); fine(c.S, L, 6); assert.equal(new Set(zs(L).map((z) => z.toFixed(2))).size, 2, 'still two straight rows');
});
test('none hangs in a roof window, but under one that is in the room above it can', async () => {
  const parts = [{ type: 'skylight', x: 3.1, z: 1.4, b: 1, d: 0.8 }], h = await house([{ p: box(6.2, 4.2) }], { parts, form: 'gableRoof' }); assert.equal(h.S.glass.length, 1);
  for (const n of [2, 4, 6, 8, 15]) { const L = h.lay({ kind: 'room', count: n, rows: n > 2 ? 2 : 1, off: 0 }); fine(h.S, L, n); for (const [x, z] of L.at) assert.ok(Math.abs(x - 3.1) > 0.55 || Math.abs(z - 1.4) > 0.45, `${x}, ${z}`); }
  const two = await house([{ p: box(6.2, 4.2) }, { p: box(6.2, 4.2), storey: 1 }], { parts, storeys: 2, form: 'gableRoof' }); const low = two.lay({ kind: 'room', count: 6, rows: 2 }), hit = (L) => L.at.some(([x, z]) => Math.abs(x - 3.1) < 0.05 && Math.abs(z - 1.1) < 0.05), up = two.lay({ kind: 'room', count: 6, rows: 2 }, 1); fine(two.all[0], low, 6); fine(two.all[1], up, 6); assert.ok(hit(low), 'the place under the window, on the floor below'); assert.ok(!hit(up) && !hit(h.lay({ kind: 'room', count: 6, rows: 2 })));
});

const now = (h, layer) => ({ ...R.placeOf(h.d, layer, R.rowOf(layer, Object.keys(layer).find((k) => layer[k].row))) });
const apply = (layer, { poster }) => { const L = structuredClone(layer); for (const [k, v] of Object.entries(poster)) if (v) L[k] = v; else delete L[k]; for (const [k, v] of Object.entries(L)) if (v.row) assert.ok(validRow(v.type, v.row), k); return L; };
const redo = (h, layer, change) => { const ids = R.rowOf(layer, Object.keys(layer)[0]), { S, from } = now(h, layer), r = R.again(S, layer, ids, { ...R.planOf(layer, ids), ...change }, { newId, names: (n) => `Spot ${n + 1}`, yAt: () => h.room[0].y, from }); return { ...r, layer: apply(layer, r) }; };
const moved = (layer, ids, by, turn) => { const L = structuredClone(layer), P = ids.map((k) => [L[k].x, L[k].z]), m = [0, 1].map((i) => P.reduce((s, p) => s + p[i], 0) / P.length), v = turn * Math.PI / 180; ids.forEach((k, i) => { const a = P[i][0] - m[0], b = P[i][1] - m[1]; Object.assign(L[k], { x: Math.round((m[0] + by[0] + a * Math.cos(v) + b * Math.sin(v)) * 100) / 100, z: Math.round((m[1] + by[1] - a * Math.sin(v) + b * Math.cos(v)) * 100) / 100, aimDir: turn }); }); return L; };

test('the row gets another number in one step, also when it has been moved and turned, and undo has everything', async () => {
  const h = await house([{ p: box(8.2, 6.2) }]), a = make(h, { kind: 'room', count: 4, gap: 1, rowGap: 1 }), one = apply({}, a), ids = R.rowOf(one, Object.keys(one)[0]); assert.equal(ids.length, 4);
  const six = redo(h, one, { count: 6 }); assert.equal(Object.keys(six.layer).length, 6); assert.ok(ids.every((k) => six.layer[k]), 'the four that were there are still there'); assert.equal(Object.values(six.before).filter((v) => v === null).length, 2); assert.deepEqual(apply(six.layer, { poster: six.before }), one);
  const back = redo(h, six.layer, { count: 3 }); assert.equal(Object.keys(back.layer).length, 3); assert.deepEqual(apply(back.layer, { poster: back.before }), six.layer);
  const m = moved(one, ids, [1, 0.5], 90), t = redo(h, m, { count: 6, rows: 2 }).layer, P = Object.values(t); assert.ok(P.every((f) => f.aimDir === 90)); near(P.reduce((s, f) => s + f.x, 0) / 6 - h.dx, 5.1); near(P.reduce((s, f) => s + f.z, 0) / 6 - h.dz, 3.6);
  assert.equal(new Set(P.map((f) => f.x.toFixed(1))).size, 2, 'two rows, now the other way'); assert.equal(new Set(P.map((f) => f.z.toFixed(1))).size, 3);
  const same = redo(h, m, {}).layer; for (const k of ids) { near(same[k].x, m[k].x); near(same[k].z, m[k].z); }
});
test('moved to another room it is laid in that room, and a row along a wall keeps its form there', async () => {
  const h = await house([{ p: box(4.2, 4.2) }, { p: box(6.2, 4.2, 4.2) }]), one = apply({}, make(h, { kind: 'room', count: 4 })), ids = Object.keys(one), m = moved(one, ids, [5, 0], 0), r = redo(h, m, { count: 6 }).layer, X = Object.values(r).map((f) => f.x - h.dx); assert.ok(Object.values(r).every((f) => f.row.room === 'r1')); near(Math.min(...X), 5.3); near(Math.max(...X), 9.3);
  const w = R.wallLines(h.S)[0], b = apply({}, make(h, { kind: 'wall', line: w.line, count: 3, off: 0.5 })), n = moved(b, Object.keys(b), [5, 0], 0), q = redo(h, n, { count: 4 }); assert.equal(q.laid.skipped, 0); assert.equal(Object.keys(q.layer).length, 4); for (const f of Object.values(q.layer)) assert.equal(h.d.room.find((x) => f.x > x.box[0] && f.x < x.box[2]).id, 'r1');
});
test('the lamp that is held stays when the number goes down, and a row that is moved into a wall goes out of it again', async () => {
  const h = await house([{ p: CORRIDOR }]), one = apply({}, make(h, { kind: 'room', count: 10 })), ids = R.rowOf(one, Object.keys(one)[0]);
  for (const keep of ids) { const r = R.again(h.S, one, ids, { ...R.planOf(one, ids), count: 1 }, { newId, names: String, yAt: () => 0, keep }); assert.ok(r.poster[keep], keep); assert.equal(Object.values(r.poster).filter(Boolean).length, 1); }
  const P = ids.map((k) => [one[k].x, one[k].z]); assert.deepEqual(R.settled(h.S, P), P); const T = R.settled(h.S, P.map(([x, z]) => [x, z + 0.6])); assert.ok(T.every((p) => R.allowed(h.S, p))); assert.equal(R.settled(h.S, P.map(([x, z]) => [x, z + 9])), null); assert.equal(R.settled(null, P), null);
});
test('one spotlight can be taken out of the row, by itself or by being removed', async () => {
  const h = await house([{ p: HALL }]), one = apply({}, make(h, { kind: 'room', count: 4 }, 'light.hall')), ids = R.rowOf(one, Object.keys(one)[0]), r = R.loosen(one, ids[1]), L = apply(one, r); assert.equal(L[ids[1]].row, undefined); assert.equal(L[ids[1]].ent, 'light.hall'); assert.deepEqual([L[ids[1]].x, L[ids[1]].z], [one[ids[1]].x, one[ids[1]].z]);
  assert.deepEqual(R.rowOf(L, ids[0]), [ids[0], ids[2], ids[3]]); assert.deepEqual(R.rowOf(L, ids[0]).map((k) => L[k].row.nr), [0, 1, 2]); assert.deepEqual(apply(L, { poster: r.before }), one); assert.deepEqual(R.rowOf(L, ids[1]), []);
  delete L[ids[0]]; assert.equal(R.motionOf(L, R.rowOf(L, ids[2])).moved, false, 'the others have not moved because one is gone');
});
test('a copy of a row is a row of its own', async () => {
  const h = await house([{ p: HALL }]), one = apply({}, make(h, { kind: 'room', count: 4 })), copy = Object.fromEntries(Object.values(structuredClone(one)).map((f) => [newId(), { ...f, x: f.x + 0.3 }])); R.asOwn(copy, () => 'row_copy01'); const L = { ...one, ...copy };
  assert.equal(R.rowOf(L, Object.keys(one)[0]).length, 4); assert.equal(R.rowOf(L, Object.keys(copy)[0]).length, 4); near(R.motionOf(L, Object.keys(copy)).by[0], 0.3);
});
test('one lamp for all or one for each: there and back again loses nothing', async () => {
  const h = await house([{ p: HALL }]), one = apply({}, make(h, { kind: 'room', count: 4 }, 'light.dimmer')), ids = R.rowOf(one, Object.keys(one)[0]), ents = (L) => ids.map((k) => L[k].ent), set = (L, how) => apply(L, R.link(L, ids, how)); assert.deepEqual(ents(one), Array(4).fill('light.dimmer'));
  let L = set(one, { link: 'each' }); assert.deepEqual(ents(L), Array(4).fill('light.dimmer'), 'until somebody has said which one, it is still the common lamp');
  L = set(L, { own: { [ids[0]]: 'light.a', [ids[1]]: 'light.b', [ids[3]]: '' } }); const each = ['light.a', 'light.b', 'light.dimmer', undefined]; assert.deepEqual(ents(L), each);
  const back = set(L, { link: 'one' }); assert.deepEqual(ents(back), Array(4).fill('light.dimmer')); assert.deepEqual(set(back, { link: 'each' }), L); assert.deepEqual(set(set(back, { link: 'each' }), { link: 'one' }), back);
  const f = apply(back, R.follow(back, ids, ids[2], 'switch.wall')); assert.deepEqual(ents(f), Array(4).fill('switch.wall')); assert.deepEqual(ents(apply(L, R.follow(L, ids, ids[2], 'light.c'))), ['light.a', 'light.b', 'light.c', undefined]);
  const more = redo(h, L, { count: 6 }).layer; for (const k of ids) assert.equal(more[k].ent, L[k].ent, 'with more of them each keeps its own lamp');
});
test('the light in the room is the same as from as many spotlights that are put there by hand, with one lamp and with one each', async () => {
  const h = await house([{ p: box(6.2, 4.2) }]), one = apply({}, make(h, { kind: 'room', count: 6 }, 'light.all')), ids = Object.keys(one), each = apply(one, R.link(one, ids, { link: 'each', own: Object.fromEntries(ids.map((k, i) => [k, 'light.s' + i])) }));
  for (const [why, layer, lamps] of [['one', one, 1], ['each', each, 6]]) {
    const hand = Object.fromEntries(Object.entries(layer).map(([k, { row, ...f }]) => [k, f])), light = async (items) => { const k = await lampHome(h.d, { items }); return { from: sources(k), cost: cost(k), real: [...k._point, ...k._spot].map((l) => [l.intensity, ...l.position.toArray()]) }; };
    const b = await light(hand); assert.ok(b.from.length); assert.equal(new Set(b.from.map((s) => s.ent)).size, lamps, why); assert.deepEqual(await light(Object.fromEntries(Object.entries(layer).map(([k, { row, ...f }]) => [k, K.validItems(k, { ...f, row }) === true ? { ...f, row } : f]))), b, why);
  }
});
test('in feet and inches: a row laid with measures from the field for feet hangs where it says', async () => {
  const gap = readFeet("4' 6\""), edge = readFeet('2 ft'), h = await house([{ p: box(readFeet("20'") + 0.2, readFeet("10'") + 0.2) }]), L = h.lay({ kind: 'room', count: 8, rows: 2, gap }); fine(h.S, L, 8); assert.equal(feet(L.gap), '4′ 6″'); assert.equal(feet(xs(L)[1] - xs(L)[0]), '4′ 6″'); assert.equal(feet(L.rowGap), '5′');
  const M = h.lay({ kind: 'room', count: 8, rows: 2, edge }); fine(h.S, M, 8); assert.equal(feet(M.edge), '2′'); assert.equal(feet(xs(M)[0] - 0.1), '2′'); assert.equal(feet(zs(M)[0] - 0.1), '2′');
});
test('a row that is saved wrong is no row', () => {
  const good = { id: 'row_abcdef', nr: 0, kind: 'room', room: 'r0', p: [1, 2], link: 'one' }; assert.ok(validRow('recessedSpot', good)); assert.ok(validRow('recessedSpot', { ...good, one: 'light.a', own: '', gap: 1.2 }));
  for (const more of [{ id: 'x' }, { nr: -1 }, { nr: 60 }, { p: [1] }, { p: [NaN, 1] }, { kind: 'floor' }, { room: '' }, { link: 'both' }, { one: 'sensor.a' }, { own: 'lamp' }, { gap: 0 }, { rows: 1.5 }, { more: 1 }, { line: [[0, 0], [1, 1]] }, { kind: 'wall' }]) assert.equal(validRow('recessedSpot', { ...good, ...more }), false, JSON.stringify(more)); assert.equal(validRow('sofa', good), false);
});
