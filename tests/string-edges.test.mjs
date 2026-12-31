// What a string of lights can be attached to: the eaves of every kind of roof, a railing, a screen and the edge of a deck, and the way round a whole roof or deck in one step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const F = '../custom_components/windowlit/www/windowlit/fn/';
await (await import(F + 'string-lights.js')).prepareEdges();   // Direct calls bypass the editor button.
const P = await import(F + 'planbuild.js'), E = await import(F + 'string-edges.js'), S = await import(F + 'string-shape.js'), { planForm } = await import(F + 'planbuild-format.js');
const { Methods } = await import(F + 'string-lights.js'), THREE = await import(F + '../three.module.min.js');

const home = async (n) => { const f = JSON.parse(readFileSync(new URL(`../demo_homes/${n}.json`, import.meta.url), 'utf8')); return P.buildHouseEverything(await P.readPlan(f.plan || f)); };
const wallsOf = (id, x0, z0, x1, z1) => [[[x0, z0], [x1, z0]], [[x1, z0], [x1, z1]], [[x1, z1], [x0, z1]], [[x0, z1], [x0, z0]]].map(([a, b], i) => ({ id: id + i, a, b, t: 0.2, floor: 0 }));
const body = (id, roof) => ({ id, floors: 1, ceiling: 2.4, base: 0, roof });
// a house of 8 x 6 m with its middle in 0, 0, where the drawing puts it: built has the same places as the file but for one shift, taken away here
async function build(over = {}) {
  const f = { v: 2, use: true, name: 'T', bodies: [body('k1', { shape: 'gable', pitch: 27, ridge: 'x', eaves: 0.3 })], walls: wallsOf('w', 0, 0, 8, 6), rooms: [{ id: 'a', name: 'A', floor: 0, p: [[0, 0], [8, 0], [8, 6], [0, 6]] }], openings: [], ...over };
  const plan = planForm(structuredClone(f)), { dx, dz } = P.planMode(plan); return { d: await P.buildHouseEverything(plan), to: (x, z) => [x + dx, z + dz], back: ([x, y, z]) => [x - dx, y, z - dz] };
}
const near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b}`), shut = (l) => S.spacing(l[0], l[l.length - 1]) < 0.01, long = (l) => l.slice(1).reduce((s, p, i) => s + S.spacing(l[i], p), 0);
const inside = (R, x, z) => { let c = false; for (let i = 0, j = R.length - 1; i < R.length; j = i++) { const [a, , b] = R[i], [e, , f] = R[j]; if ((b > z) !== (f > z) && x < ((e - a) * (z - b)) / (f - b) + a) c = !c; } return c; };

/** The string goes the whole way round: every corner of the roofs that are gone round lies inside it, and it is nowhere more than a hand from a roof. */
function goesRound(d, L, n) {
  assert.ok(L && L.length, n + ': no string'); const l = L[0]; assert.ok(shut(l), n + ' is open'); assert.ok(l.length <= S.MAX_POINTS);
  const T = E.roofSurfaces(d), mine = T.filter((k) => k.H.every(([x, z]) => inside(l, x, z))); assert.ok(mine.length, n + ' goes round no roof');
  for (let i = 1; i < l.length; i++) for (const t of [0.1, 0.5, 0.9]) { const [x, y, z] = l[i].map((v, j) => l[i - 1][j] + (v - l[i - 1][j]) * t), from = Math.min(...mine.map((k) => Math.min(...k.H.map((a, j) => { const b = k.H[(j + 1) % k.H.length], vx = b[0] - a[0], vz = b[1] - a[1], q = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz))); return Math.hypot(a[0] + vx * q - x, a[1] + vz * q - z); })))); assert.ok(from < 0.12, `${n}: ${from.toFixed(2)} m from the roof at ${[x, y, z]}`); }
  return mine;
}

test('the string goes round the roof of every example home that has one', async () => {
  for (const [n, at] of [['villa-1-storey', [5, 2, 0]], ['show-home', [5, 2, 0]], ['studio-stairs', [10, 2, 0]]]) { const d = await home(n); assert.ok(E.canGoRound(d, 'edge'), n); goesRound(d, E.around(d, 'edge', at), n); }
  for (const n of ['flat-2-rooms', 'flat-two-levels']) { const d = await home(n); assert.equal(E.canGoRound(d, 'edge'), false, n); assert.equal(E.around(d, 'edge', [5, 2, 0]), null, n); }
});
test('every example home: the shed is gone round by itself, and the lower garage as far as the house', async () => {
  const villa = await home('villa-1-storey'), shed = goesRound(villa, E.around(villa, 'edge', [21.4, 2, -3.6]), 'shed'); assert.ok(shed.every((k) => /_k3_/.test(k.n)));
  const L = E.around(await home('show-home'), 'edge', [17, 2, 0]); assert.equal(L.length, 1); assert.equal(shut(L[0]), false); assert.ok(L[0].every((p) => p[1] < 3.4));   // one storey down from the roof of the house
});
test('every shape of roof is gone round, with a board round it too', async () => {
  for (const shape of ['flat', 'gable', 'hip', 'shed']) for (const edge of [null, { h: 0.2, out: 0.02, color: '#ffffff' }]) {
    const { d } = await build({ bodies: [body('k1', { shape, pitch: 27, ridge: 'x', eaves: 0.3, ...(edge ? { edge } : {}) })] }), L = E.around(d, 'edge', [0, 2, 0]), n = shape + (edge ? ' with a board' : ''); goesRound(d, L, n);
    if (edge && shape === 'flat') { const low = Math.min(...d.object.find((o) => /^tak_fasad_kant_/.test(o.n)).d.flatMap((q) => q.p.filter((_, i) => i % 3 === 1))) / 100; for (const p of L[0]) assert.ok(p[1] < low && p[1] > low - 0.05, 'the string hangs under the board'); }
  }
});
const panel = (corners) => ({ corners, offset: [0, -0.14, 0], wall: false });
const PANELS = { shape: 'gable', pitch: 27, eaves: 0.3, panels: [panel([[-0.4, 2.3, -0.4], [8.4, 2.3, -0.4], [8.4, 3.8, 3], [-0.4, 3.8, 3]]), panel([[-0.4, 3.8, 3], [8.4, 3.8, 3], [8.4, 2.3, 6.4], [-0.4, 2.3, 6.4]]), { corners: [[0, 2.4, 0], [0, 2.4, 6], [0, 3.7, 3]], offset: [0.1, 0, 0], wall: true }] };
test('a roof made of its own panels has eaves, whatever its part is called', async () => {
  for (const id of ['k1', 'u', 'tak', 'gavel', 'kant', 'annexe_2']) {
    const more = [body('z', { shape: 'none' })], { d, to } = await build({ bodies: [body(id, PANELS), ...more], rooms: [{ id: 'a', name: 'A', floor: 0, body: id, p: [[0, 0], [8, 0], [8, 6], [0, 6]] }] });
    assert.equal(E.roofSurfaces(d).length, 2, id); assert.equal(goesRound(d, E.around(d, 'edge', [0, 2, 0]), id).length, 2);
    const [x, z] = to(4, -0.7), q = S.spacing && E.fixed(d, 'edge', [x, 1, z]); near(q[2], to(0, -0.47)[1], 0.01, id); near(q[1], 2.14, 0.02, id); assert.ok(E.fixed(d, 'roof', [x, 1, to(0, 1)[1]])[1] > 2.3);
  }
});
test('two roofs that meet are gone round as one, and the string steps between their heights', async () => {
  const two = { bodies: [body('k1', { shape: 'gable', pitch: 27, ridge: 'x', eaves: 0.3 }), body('k2', { shape: 'flat' })], walls: [...wallsOf('w', 0, 0, 8, 6).map((w) => ({ ...w, body: 'k1' })), ...wallsOf('v', 8, 1, 12, 5).map((w) => ({ ...w, body: 'k2' }))], rooms: [{ id: 'a', name: 'A', floor: 0, body: 'k1', p: [[0, 0], [8, 0], [8, 6], [0, 6]] }, { id: 'b', name: 'B', floor: 0, body: 'k2', p: [[8, 1], [12, 1], [12, 5], [8, 5]] }] };
  const { d } = await build(two), mine = goesRound(d, E.around(d, 'edge', [0, 2, 0]), 'two roofs'); assert.equal(mine.length, 3);
});
test('a corner that goes in is followed, not cut across', async () => {
  const p = [[0, 0], [8, 0], [8, 3], [5, 3], [5, 6], [0, 6]], { d, back } = await build({ bodies: [body('k1', { shape: 'flat' })], walls: p.map((a, i) => ({ id: 'w' + i, a, b: p[(i + 1) % 6], t: 0.2, floor: 0 })), rooms: [{ id: 'a', name: 'A', floor: 0, p }] });
  const l = E.around(d, 'edge', [0, 2, 0])[0].map(back); assert.equal(l.length, 7); assert.ok(l.some(([x, , z]) => Math.hypot(x - 5, z - 3) < 0.15), JSON.stringify(l));
});
test('a string follows the top of a railing, a fence, a wall and a privacy screen, and the edge of a deck', async () => {
  const { d, to, back } = await build({ lines: [{ id: 's', kind: 'screen', p: [[-4, -4], [0, -4]], h: 1.8 }, { id: 'f', kind: 'fence', p: [[10, -4], [16, -4], [16, 0]], h: 1.1 }, { id: 'm', kind: 'wall', p: [[-6, 0], [-6, 5]], h: 0.6 }], decks: [{ id: 'd', p: [[1, 6.1], [7, 6.1], [7, 10], [1, 10]], h: 0.8, railing: 'auto' }] });
  const at = (kind, x, z, y = 1) => { const [a, b] = to(x, z), q = E.fixed(d, kind, [a, y, b], 0.6); return q && back(q); }, ground = d.mark.level;
  for (const [kind, x, z, top, on] of [['rail', -2, -4.2, 1.8, [1, -4]], ['rail', 13, -4.2, 1.1, [1, -4]], ['rail', 16.2, -2, 1.1, [0, 16]], ['rail', -6.1, 2, 0.6, [0, -6]], ['rail', 4, 10.2, 1.75, [1, 10]], ['deck', 4, 10.2, 0.76, [1, 10.02]]]) { const q = at(kind, x, z); assert.ok(q, `${kind} at ${x}, ${z}`); near(q[on[0] ? 2 : 0], on[1], 0.06, kind); near(q[1] - ground, top + (kind === 'rail' ? 0.04 : 0), 0.09, `${kind} at ${x}, ${z}`); }
  assert.equal(at('rail', 4, -2), null); assert.equal(at('deck', 4, 6.3), null, 'the house is on that side');
  const L = E.around(d, 'deck', [...to(4, 8), 0].map((v, i, a) => [a[0], 0, a[1]][i])); assert.equal(L.length, 1); assert.equal(shut(L[0]), false); near(long(L[0]), 6 + 2 * 3.9, 0.2);
  const long1 = E.railLines(d).filter((r) => back(r.a)[2] < -3.9 && back(r.b)[2] < -3.9 && back(r.a)[0] > 9); assert.equal(long1.length, 1, 'the pieces of a fence are one line'); near(Math.abs(long1[0].a[0] - long1[0].b[0]), 6, 0.15);
});
test('two decks at the same height are one deck, and a step below them is another', async () => {
  const { d, to } = await build({ decks: [{ id: 'a', p: [[0, 6.1], [4, 6.1], [4, 9], [0, 9]], h: 0.5, railing: 'none' }, { id: 'b', p: [[4, 6.1], [8, 6.1], [8, 12], [4, 12]], h: 0.5, railing: 'none' }, { id: 'c', p: [[0, 9], [4, 9], [4, 9.4], [0, 9.4]], h: 0.25, railing: 'none' }] });
  const [x, z] = to(2, 8), L = E.around(d, 'deck', [x, 0, z]); assert.equal(L.length, 1); near(long(L[0]), 2.9 + 4 + 3 + 4 + 5.9, 0.3); assert.equal(new Set(L[0].map((p) => p[1])).size, 1);
});
test('a deck from the catalogue that was put there in the picture is a deck like a drawn one', async () => {
  const { d, to } = await build(), [x, z] = to(4, 12), item = { type: 'plankDeck', nameLabel: 'Patio', x, z, y: -0.45, aimDir: 0, m: [400, 300, 35], f: ['#b88c60', '#7d5d3c'] };
  const { buildObject } = await import(F + 'kit.js'); assert.equal(E.canGoRound(d, 'deck'), false);
  const g = { ...d, object: [...d.object, buildObject('fm_deck1', item, 2.4).o] };
  assert.ok(E.canGoRound(g, 'deck')); near(long(E.around(g, 'deck', [x, 0, z])[0]), 14, 0.4);
  const q = E.fixed(g, 'deck', [x, 1, z + 1.7]); near(q[2], z + 1.52, 0.02); near(q[1], -0.45 + 0.35 - 0.04, 0.03);
  const way = (...p) => E.deckOut(g, ...p).map((v) => Math.round(v) + 0); assert.deepEqual(way(x, z + 1.52), [0, 1]); assert.deepEqual(way(x - 2.02, z), [-1, 0]); assert.equal(E.deckOut(g, x, z), null, 'in the middle of it'); assert.equal(E.deckOut(d, x, z), null);
});
test('a patio roof and a screen from the catalogue are followed as well', async () => {
  const { d, to } = await build(), [x, z] = to(4, 12), thing = (type, m, X, Z) => ({ type, nameLabel: type, x: X, z: Z, y: -0.45, aimDir: 0, m, f: ['#ffffff', '#ffffff'] });
  const plan = planForm({ v: 2, use: true, name: 'T', bodies: [body('k1', { shape: 'none' })], walls: wallsOf('w', 0, 0, 8, 6), rooms: [{ id: 'a', name: 'A', floor: 0, p: [[0, 0], [8, 0], [8, 6], [0, 6]] }], openings: [], items: { fm_roof1: thing('sheetPatioRoof', [400, 300, 260], x, z), fm_screen1: thing('lyingSlatScreen', [324, 7, 190], x + 8, z) } }), g = await P.buildHouseEverything(plan);
  const T = E.roofSurfaces(g); assert.equal(T.length, 1); assert.ok(T[0].item); assert.ok(shut(E.around(g, 'edge', [x, 2, z])[0])); near(long(E.around(g, 'edge', [x, 2, z])[0]), 14, 0.9);
  const y = E.fixed(g, 'roof', [x, 1, z])[1]; assert.ok(y > 1.7 && y < 2.15, String(y)); const q = E.fixed(g, 'rail', [x + 8, 1, z + 0.3]); near(q[2], z, 0.05); near(q[1], 1.49, 0.05);
  assert.equal(E.roofSurfaces(d).some((k) => k.item), false);
});

/** The panel of a string, without a page. */
function card(d, form) {
  class Card {} for (const n of Object.getOwnPropertyNames(Methods.prototype)) if (n !== 'constructor') Card.prototype[n] = Methods.prototype[n];
  const k = new Card(), said = [], assigned = []; Object.assign(k, { _data: d, _slingE: { ent: 'light.s', d: 0, i: 0, draw: true, fresh: 'about', start: [0, 0, 0] }, _canvas: { style: {} }, _slingNow: () => S.copyOf(form), _slingAssign: (id, f) => assigned.push(f), _undoPos: () => ({}), _undoNote: (...a) => (k.undo = a), _slingPanel: (t) => said.push(t), _finSaid: (t) => said.push(t), _drawNow() {}, _saverLater() {}, _slingIsVisible: () => (k.shown = true) });
  return { k, said, assigned };
}
test('one press lays the string round the roof, from wherever it is, and it can be undone', async () => {
  const d = await home('show-home'), { k, said, assigned } = card(d, { d: [[[5, 1, 9], [8, 1, 9]]], cc: 0.5, s: 0.1, f: 'own' }); k._slingClick('round', 'edge');
  assert.equal(assigned.length, 1); const f = assigned[0]; assert.equal(f.f, 'edge'); assert.equal(f.cc, 0.5); assert.equal(f.s, 0); assert.ok(shut(f.d[0])); assert.equal(k._slingE.draw, false); assert.ok(k.shown && k.undo); assert.match(said[0], /^Round the whole roof: 49.1 m\.$/);
  assert.deepEqual(S.readForm(S.writeForm(f, 0, 0)).d.length, 1); assert.equal(S.validLightString(S.writeForm(f, 0, 0)), true);
});
test('a string with close lights gets as few as it can have, and says so', async () => {
  const { k, said, assigned } = card(await home('villa-1-storey'), { d: [[[5, 1, 9], [8, 1, 9]]], cc: 0.05, s: 0, f: 'own' }); k._slingClick('round', 'edge');
  const f = assigned[0]; assert.equal(S.slingError(f), null); assert.ok(f.cc > 0.1); assert.match(S.slingError({ ...f, cc: f.cc - 0.01 }), /more than/, `one centimetre less than ${f.cc} is too many`); assert.ok(said[0].includes(` ${Math.round(f.cc * 100)} cm apart, or there would be too many`), said[0]);
});
test('a door is gone round on three sides and a window on four, on the outside of the wall, on every floor', async () => {
  const d = await home('show-home'), at = (p) => E.around(d, 'opening', p)[0], low = (l) => Math.min(...l.map((p) => p[1]));
  const down = at([12, 1, 4]), up = at([12, 5, 4]), gate = at([16, 1, 3]); assert.equal(down.length, 5); assert.ok(shut(down)); near(low(up) - low(down), 2.8, 0.01); assert.deepEqual(gate.length, 4); near(low(gate), -0.4, 0.01, 'the garage floor'); assert.equal(shut(gate), false);
  for (const l of [down, up, gate]) assert.ok(l.every((p) => Math.abs(p[2] - l[0][2]) < 0.01)); near(down[0][2], 3.58, 0.02);
  const { k, assigned } = card(d, { d: [[[16, 1, 3], [16, 1, 4]]], cc: 0.1, s: 0, f: 'own' }); k._slingClick('round', 'opening'); assert.equal(assigned[0].f, 'wall'); assert.equal(S.slingError(assigned[0]), null);
});
test('nothing to go round is said, and nothing is changed', async () => {
  const { k, said, assigned } = card(await home('flat-2-rooms'), { d: [[[5, 1, 9], [8, 1, 9]]], cc: 0.5, s: 0, f: 'own' }); k._slingClick('round', 'edge'); assert.equal(assigned.length, 0); assert.deepEqual(said, ['The roof has no free edge.']);
});
test('a shape on a railing or a deck is read again, and an unknown one is as drawn', () => {
  const v = (f) => S.readForm([0, 0, { form: { d: [[[0, 0, 0], [1, 0, 0]]], cc: 0.5, s: 0, f } }]).f; assert.deepEqual(['rail', 'deck', 'edge', 'moon'].map(v), ['rail', 'deck', 'edge', 'own']); assert.ok(THREE);
});
