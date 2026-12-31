// A string of lights is drawn along an edge with the pointer: which edge is under it, how the way is followed round the corners, and the tool in the picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const F = '../custom_components/windowlit/www/windowlit/fn/';
await (await import(F + 'string-lights.js')).prepareEdges();   // Direct calls bypass the editor button.
const A = await import(F + 'string-along.js'), E = await import(F + 'string-edges.js'), S = await import(F + 'string-shape.js'), P = await import(F + 'planbuild.js'), { Methods } = await import(F + 'string-lights.js');
const above = ([x, , z]) => [x * 50, z * 50], long = (l) => S.lengthM({ d: [l] });
const ring = { kind: 'edge', shut: true, l: [[0, 2, 0], [8, 2, 0], [8, 2, 6], [0, 2, 6], [0, 2, 0]] }, rail = { kind: 'rail', shut: false, l: [[0, 1, 9], [4, 1, 9], [4, 1, 12]] };
/** The pointer goes through these places, a little at a time, as a hand does. */
function hand(path, places) {
  const Q = A.samples(path, above); let u0 = null, u = null;
  places.forEach(([x, z], i) => { const from = places[i - 1] || [x, z]; for (let k = 1; k <= 20; k++) { const h = A.nearestAlong(Q, (from[0] + (x - from[0]) * k / 20) * 50, (from[1] + (z - from[1]) * k / 20) * 50, path, u); if (u0 == null) u0 = u = h.s; u = A.follow(path, u0, u, h.s); } });
  return A.stretch(path, u0, u);
}

test('the line under the pointer is chosen, the nearer one where two lie at the same place, and none far from them all', () => {
  const eye = [4, 10, 20], at = (x, z, L = [ring, rail]) => A.pick(L, above, x * 50, z * 50, eye);
  assert.equal(at(3, 0.2).path, ring); assert.equal(at(3, 9.1).path, rail); assert.equal(at(4, 3), null); const back = { ...rail, l: rail.l.map(([x, y, z]) => [x, y - 9, z]) }; assert.equal(at(3, 9, [back, rail]).path, rail);
  assert.equal(A.pick([ring], () => null, 0, 0, eye), null, 'behind the camera');
});
test('the string follows the pointer round the corners, forward and back, and a corner close by is taken whole', () => {
  assert.deepEqual(hand(ring, [[2, 0], [8, 0], [8, 3]]), [[2, 2, 0], [8, 2, 0], [8, 2, 3]]);
  assert.deepEqual(hand(ring, [[2, 0], [0, 0], [0, 3]]), [[2, 2, 0], [0, 2, 0], [0, 2, 3]], 'the other way, past where the line begins');
  assert.deepEqual(hand(ring, [[2, 0], [8, 0], [8, 3], [8, 0], [5, 0]]), [[2, 2, 0], [5, 2, 0]], 'dragged back it is shorter again');
  assert.deepEqual(hand(rail, [[1, 9], [4, 9], [4, 11.9]]), [[1, 1, 9], [4, 1, 9], [4, 1, 12]]); assert.deepEqual(A.stretch(rail, 1, 3.9, false).at(-1), [3.9, 1, 9], 'freely with Alt');
});
test('a closed line can be gone round once and no more, and is then closed', () => {
  const round = [[2, 0], [8, 0], [8, 6], [0, 6], [0, 0], [1.9, 0]], l = hand(ring, round); assert.ok(Math.abs(long(l) - 28) < 1e-6); assert.deepEqual(l[0], l.at(-1)); assert.equal(l.length, 6);
  assert.ok(Math.abs(long(hand(ring, [...round, [6, 0]])) - 28) < 1e-6);
});
test('the pointer does not jump to the other side of the house when it is a little nearer in the picture', () => {
  const flat = (p) => [p[0] * 50, p[2] * 5], Q = A.samples(ring, flat); assert.ok(A.nearestAlong(Q, 200, 20, ring, 4).s < 8, 'still on the near side'); assert.ok(A.nearestAlong(Q, 200, 20, ring).s > 14, 'without a place before it, what is nearest');
});
test('where the height jumps the string goes straight up: both corners are kept', () => { assert.deepEqual(A.stretch({ shut: false, l: [[0, 2, 0], [3, 2, 0], [3, 3, 0], [6, 3, 0]] }, 1, 6), [[1, 2, 0], [3, 2, 0], [3, 3, 0], [5, 3, 0]]); });

const home = async (n) => { const f = JSON.parse(readFileSync(new URL(`../demo_homes/${n}.json`, import.meta.url), 'utf8')); return P.buildHouseEverything(await P.readPlan(f.plan || f)); };
test('the example homes have lines to draw along: the same way round the roof as the button, and railings that meet are one', async () => {
  const d = await home('show-home'), L = E.edgePaths(d); assert.equal(E.edgePaths(d), L, 'worked out once'); assert.ok(L.every((p) => p.l.length > 1 && ['edge', 'deck', 'rail'].includes(p.kind)));
  const round = E.around(d, 'edge', [5, 2, 0])[0]; assert.ok(L.some((p) => p.kind === 'edge' && p.shut && JSON.stringify(p.l) === JSON.stringify(round))); assert.deepEqual(E.edgePaths(null), []);
  const slat = (n, x0, z0, x1, z1) => ({ n: 'racke_' + n, d: [{ p: [x0, 0, z0, x1 + 2, 0, z0, x1 + 2, 90, z1 + 2, x0, 90, z1 + 2, x0, 90, z0, x1 + 2, 90, z0, x1 + 2, 0, z1 + 2, x0, 0, z1 + 2], i: [] }] });
  const R = E.edgePaths({ object: [slat('a', 0, 0, 300, 0), slat('b', 300, 0, 300, 200)], room: [] }); assert.equal(R.length, 1); assert.equal(R[0].kind, 'rail'); assert.equal(R[0].l.length, 3);
});

/** The tool with a pointer, without a page: what is pressed, moved and let go. */
function tool() {
  const said = [], on = {}, form = { d: [[[0, 1, 20], [1, 1, 20]]], cc: 0.5, s: 0.1, f: 'own' }, k = Object.create(Methods.prototype);
  const data = {}; Object.defineProperty(data, '_slingPaths', { value: [ring, rail] });
  Object.assign(k, { _data: data, form, said, saved: 0, undo: 0, _slingE: { ent: 'a', d: 0, i: 0, draw: false, fresh: null, start: null }, _canvas: { style: {}, setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }), addEventListener: (t, f) => { on[t] = f; } }, _cam: { updateMatrixWorld() {}, position: { toArray: () => [4, 10, 20] } },
    _handDisplay: (p) => above(p.toArray()), _slingNow() { return S.copyOf(this.form); }, _slingAssign(_, f) { this.form = S.copyOf(f); }, _slingBack(D) { this.form = S.copyOf(D.f0); }, _slingField() {}, _drawNow() {}, _finSaid: (t) => said.push(t), _slingPanel: (t) => said.push(t), _undoPos: () => ({}), _undoNote() { this.undo++; }, _saverWait: () => () => {}, _lampSave() { this.saved++; }, _lampM: new Map([['a', {}]]), _snapNow: () => true,
    _chooseWasTouched: (d, e) => (d.running ||= Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 4) });
  const ev = (x, z) => ({ pointerId: 1, pointerType: 'mouse', button: 0, clientX: x * 50, clientY: z * 50, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} });
  return { k, said, down: (x, z) => k._slingPress(ev(x, z)), move: (x, z) => on.pointermove(ev(x, z)), up: (x, z) => on.pointerup(ev(x, z)), stop: () => on.pointercancel(ev(0, 0)) };
}
test('drag: the lines are shown, the string becomes what is dragged, saved once and one undo; a press beside them turns the picture', () => {
  const { k, said, down, move, up } = tool(); k._slingDraw('along'); assert.deepEqual(k._slingLines().lines, [ring.l, rail.l]); assert.equal(down(4, 3), false); assert.equal(down(1, 9), true);
  for (const x of [2, 3, 4]) move(x, 9); move(4, 10); assert.equal(k._slingLines().lines.length, 1, 'only the string while it is dragged'); move(4, 11); up(4, 11);
  assert.deepEqual(k.form, { d: [[[1, 1, 9], [4, 1, 9], [4, 1, 11]]], cc: 0.5, s: 0, f: 'rail' }); assert.equal(k.saved, 1); assert.equal(k.undo, 1); assert.equal(k._slingE.draw, false); assert.match(said.at(-1), /Along the railing: 5[.,]0 m/);
});
test('tap where it starts and then where it ends does the same; cancelled, everything is as it was', () => {
  const { k, down, up, move, stop } = tool(), was = S.copyOf(k.form); k._slingDraw('along'); down(1, 0); up(1, 0); assert.equal(k.saved, 0); assert.deepEqual(k._slingLines(), { lines: [ring.l], points: [[1, 2, 0]] }); down(8, 4); up(8, 4);
  assert.deepEqual(k.form.d, [[[1, 2, 0], [8, 2, 0], [8, 2, 4]]]); assert.equal(k.form.f, 'edge'); assert.equal(k.saved, 1);
  const t = tool(); t.k._slingDraw('along'); t.down(1, 0); t.move(5, 0); assert.notDeepEqual(t.k.form, was); t.stop(); assert.deepEqual(t.k.form, was); assert.equal(t.k.saved, 0); t.k._slingDraw(null); assert.equal(t.k._slingE.along, null);
});
test('lamps too close together for a long way are moved apart, and it is said', () => {
  const { k, said, down, move, up } = tool(); k.form.cc = 0.05; k._slingDraw('along'); down(2, 0); for (const [x, z] of [[4, 0], [6, 0], [8, 0], [8, 2], [8, 4], [8, 6], [6, 6], [4, 6], [2, 6], [0, 6], [0, 4], [0, 2], [0, 0], [1, 0], [1.9, 0]]) move(x, z); up(1.9, 0);
  assert.ok(S.toPoints(k.form).length <= S.MAX_LAMPS); assert.ok(Math.abs(long(k.form.d[0]) - 28) < 1e-6); if (k.form.cc > 0.05) assert.match(said.at(-1), /cm apart/);
});
