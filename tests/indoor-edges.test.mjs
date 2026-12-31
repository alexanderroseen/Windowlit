/* A strip of light follows the edges in a room: the ceiling, the cupboards, the worktop, the plinth, behind a bench and a headboard, and a stair. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { THREE, drawn, lampHome } from './lamp-home.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
await (await import(F + 'string-lights.js')).prepareEdges();   // Direct calls bypass the editor button.
const I = await import(F + 'indoor-edges.js'), S = await import(F + 'string-shape.js'), K = await import(F + 'kit.js'), P = await import(F + 'planbuild.js'), { CORNER } = await import(F + 'lamp-corner.js'), { cornerWorld, cornerLength } = await import(F + 'lamp-bend.js'), { drawerY } = P, { skin } = await import(F + 'planbuild-materials.js');

/* Two rooms beside each other, 5 x 4 m and 4 x 4 m, with a door between them. Walls are 0.2 m, so the kitchen is 0.1–4.9 inside. */
const wall = (id, a, b, more) => ({ id, a, b, t: 0.2, storey: 0, ...more }), thing = (type, x, z, m, aimDir = 0, y = 0, nameLabel = 'Thing') => ({ type, nameLabel, x, z, y, aimDir, m, f: ['#eeece6', '#9aa0a6'] });
async function home(items = {}, { openings = [], roof = { form: 'flat' }, rooms, ceilHeight = 2.4, walls = {}, storeys = 1, more = [] } = {}) {
  const plan = { v: 1, use: true, ceilHeight, storeys, building: { type: 'villa' }, roof: roof.form, roofPitch: roof.slope, ridge: roof.ridge, bodyList: [{ id: 'k1', storeys, ceilHeight, roof }],
    wallList: [wall('n', [0, 0], [9, 0], walls), wall('e', [9, 0], [9, 4], walls), wall('s', [9, 4], [0, 4], walls), wall('w', [0, 4], [0, 0], walls), wall('m', [5, 0], [5, 4]), ...more], openings: [{ id: 'd', wall: 'm', type: 'door', pos: 2, width: 0.9 }, ...openings],
    room: rooms || [{ id: 'kitchen', nameLabel: 'A', p: [[0, 0], [5, 0], [5, 4], [0, 4]], storey: 0 }, { id: 'bedroom', nameLabel: 'B', p: [[5, 0], [9, 0], [9, 4], [5, 4]], storey: 0 }] };
  const d0 = await drawn(plan), r = d0.room[0], dx = r.poly[0][0], dz = r.poly[0][1], saved = Object.fromEntries(Object.entries(items).map(([n, f]) => ['fm_item' + n, { ...f, x: f.x + dx, z: f.z + dz }]));
  await K.templates(saved); for (const [n, f] of Object.entries(saved)) assert.equal(K.validItems(n, f), true, n);
  const { d } = K.layerOn(d0, saved), room = (id) => d.room.find((q) => q.id === id);
  // the lines as they are in the drawing, from the corner of the first room
  return { d, saved, d0, room, dx, dz, edges: (id = 'kitchen', kind) => I.indoorPaths(d, saved, room(id)).filter((p) => !kind || p.kind === kind).map((p) => ({ ...p, l: p.l.map(([x, y, z]) => [x - dx, y, z - dz]) })) };
}
const long = (l) => S.lengthM({ d: [l] }), near = (a, b, by = 0.03) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`), box = (l) => [0, 1, 2].map((i) => [Math.min(...l.map((p) => p[i])), Math.max(...l.map((p) => p[i]))]);
const every = (l, by = 0.05) => l.slice(1).flatMap((q, i) => { const n = Math.max(1, Math.ceil(S.spacing(l[i], q) / by)); return Array.from({ length: n + 1 }, (_, k) => l[i].map((v, j) => v + ((q[j] - v) * k) / n)); });
/** Inside the walls of the first or the second room, all the way. */
const stays = (p, [x0, x1] = [0.1, 4.9]) => { for (const [x, y, z] of every(p.l)) assert.ok(x > x0 - 0.02 && x < x1 + 0.02 && z > 0.08 && z < 3.92 && y > 0, `${p.kind} leaves the room at ${x}, ${y}, ${z}`); };

const KITCHEN = { bench: thing('kitchenRow', 1.8, 0.42, [240, 61, 91]), upper: thing('wallCabinet', 1.2, 0.31, [120, 39, 80]), upper2: thing('wallCabinet', 2.4, 0.31, [120, 39, 80]) };
test('kitchen: under the cupboards that hang beside each other, the front of the worktop and the plinth, each as one line', async () => {
  const h = await home(KITCHEN), one = (kind) => { const l = h.edges('kitchen', kind); assert.equal(l.length, 1, kind); stays(l[0]); return l[0]; };
  const under = one('under'), front = one('front'), foot = one('plinth');
  assert.equal(under.l.length, 2); near(long(under.l), 2.4); near(under.l[0][1], 1.45); assert.ok(under.l[0][2] > 0.35 && under.l[0][2] < 0.5, 'near their front');
  assert.equal(front.l.length, 2); near(long(front.l), 2.4); near(front.l[0][1], 0.89); near(front.l[0][2], 0.735); near(long(foot.l), 2.38); assert.ok(foot.l[0][1] < 0.1 && foot.l[0][2] < front.l[0][2] - 0.04, 'the plinth lies further in');
  assert.deepEqual(h.edges('bedroom').map((p) => p.kind), ['ceiling'], 'nothing of the kitchen in the next room');
});
test('L-kitchen: the lines go round the inner corner, and the ends by the wall are no edges', async () => {
  const h = await home({ a: thing('kitchenRow', 1.6, 0.42, [300, 61, 91]), b: thing('kitchenRow', 0.42, 1.93, [240, 61, 91], 90), u: thing('wallCabinet', 1.7, 0.31, [240, 39, 80]), v: thing('wallCabinet', 0.31, 1.3, [160, 39, 80], 90) });
  for (const kind of ['front', 'plinth', 'under']) { const l = h.edges('kitchen', kind); assert.equal(l.length, 1, kind); assert.equal(l[0].l.length, 3, kind + ' has one corner'); stays(l[0]); }
  const [f] = h.edges('kitchen', 'front'), c = f.l[1]; near(c[0], 0.735); near(c[2], 0.735); near(long(f.l), 2.4 + 2.4, 0.08);
});
test('a kitchen island is gone round, a taller cupboard ends the line, and what somebody calls a thing says nothing', async () => {
  const items = { island: thing('kitchenIsland', 2.5, 2.4, [180, 80, 91]), row: thing('kitchenRow', 1.6, 0.42, [180, 61, 91]), tall: thing('tallPantryCabinet', 2.8, 0.42, [60, 63, 232]), next: thing('baseCabinet', 3.4, 0.42, [60, 60, 90]), sink: thing('sinkUnit', 4, 0.42, [60, 60, 90]) };
  const h = await home(items), L = h.edges('kitchen', 'front'), round = L.filter((p) => p.shut); assert.equal(round.length, 1); near(long(round[0].l), 5.2, 0.1); const rest = L.filter((p) => !p.shut); assert.equal(rest.length, 2); for (const p of rest) { assert.equal(p.l.length, 2); const [[a, b]] = box(p.l); assert.ok(b <= 2.52 || a >= 3.08, 'not past the tall one'); }
  const named = await home(Object.fromEntries(Object.entries(items).map(([n, f], i) => [n, { ...f, nameLabel: ['Bed', 'Ceiling', 'Кухня', 'x', 'Stairs'][i] }]))); assert.deepEqual(named.edges(), h.edges());
});
test('a dresser, a lone washer and a table are no worktop, and a shelf in the middle of the room hangs on nothing', async () => {
  const h = await home({ a: thing('dresser', 1, 0.4, [82, 51, 78]), b: thing('washer', 2.5, 0.42, [60, 60, 85]), c: thing('diningTable', 2.5, 2.5, [180, 90, 74]), d: thing('chair', 1, 2.5, [45, 50, 85]) }); assert.deepEqual(h.edges().map((p) => p.kind), ['ceiling']);
});

test('bedroom: behind the headboard, and with room for it down both sides; a low bench by the wall has a line, one in the room has not', async () => {
  const close = (await home({ bed: thing('bed', 7, 1.155, [160, 210, 100]) })).edges('bedroom', 'behind'); assert.equal(close.length, 1); assert.equal(close[0].l.length, 2, 'close to the wall it lies on the edge'); near(long(close[0].l), 1.54); assert.ok(close[0].l[0][1] > 1); stays(close[0], [5.1, 8.9]);
  const out = (await home({ bed: thing('bed', 7, 1.25, [160, 210, 100]) })).edges('bedroom', 'behind'); assert.equal(out[0].l.length, 4); stays(out[0], [5.1, 8.9]); assert.ok(out[0].l[0][1] < 0.5 && out[0].l[1][1] > 0.9 && out[0].l[1][2] < 0.2);
  const turned = (await home({ bed: thing('bed', 7.83, 2, [160, 210, 100], 270) })).edges('bedroom', 'behind'); assert.equal(turned.length, 1); assert.ok(box(turned[0].l)[0][0] > 8.8, 'the head is where the bed is turned');
  const tv = (await home({ tv: thing('tvBench', 2.5, 0.32, [180, 40, 45]), far: thing('tvBench', 2.5, 2.4, [180, 40, 45]), sofa: thing('sofa', 1.2, 3.4, [200, 90, 80], 180) })).edges('kitchen', 'behind'); assert.equal(tv.length, 1); near(long(tv[0].l), 1.74); near(tv[0].l[0][2], 0.12, 0.05);
});

const STAIR = { stairs: thing('stairs', 1, 2, [90, 260, 270]) };
test('stair: a line under the nose of every step, and one along the side by the wall', async () => {
  const h = await home({ stairs: thing('stairs', 0.6, 2, [90, 260, 230]) }), L = h.edges('kitchen', 'step'), [side, more] = h.edges('kitchen', 'stairs'); assert.ok(L.length >= 12 && L.length <= 14, String(L.length)); assert.equal(more, undefined);
  L.forEach((p, i) => { stays(p); near(long(p.l), 0.84); near(p.l[0][1], p.l[1][1], 0.001); if (i) { assert.ok(p.l[0][1] - L[i - 1].l[0][1] > 0.12, 'higher'); assert.ok(p.l[0][2] < L[i - 1].l[0][2] - 0.1, 'further in'); } });
  assert.equal(side.l.length, 2, 'the noses lie in one line'); assert.ok(box(side.l)[0][1] < 0.25, 'by the wall'); assert.ok(box(side.l)[1][1] > 2);
  for (const type of ['stairPost', 'returnStairs']) { const t = await home({ stairs: thing(type, 1.6, 2, [200, 220, 230]) }), n = t.edges('kitchen', 'step'); assert.ok(n.length >= 10, `${type} ${n.length}`); for (const p of n) stays(p); }
});
test('shelves, a sofa and a chest of drawers are no stair', async () => {
  const h = await home({ a: thing('bookcase', 1, 0.3, [80, 30, 200]), b: thing('sofa', 3, 3, [200, 90, 80]), c: thing('tallChest', 2.2, 0.4, [70, 50, 120]) }); assert.deepEqual(h.edges('kitchen', 'step'), []);
});

test('ceiling: once round the room on its walls, over the door and the window, also in a room with an inner corner', async () => {
  const h = await home({}, { openings: [{ id: 'f', wall: 'n', type: 'windowPane', pos: 2.5, width: 1.6, height: 1.2, sill: 0.9 }] }), [p, more] = h.edges(); assert.equal(more, undefined); assert.ok(p.shut); assert.equal(p.l.length, 5); stays(p); near(long(p.l), 2 * (4.74 + 3.74)); for (const q of p.l) near(q[1], 2.37, 0.001);
  const l = await home({}, { rooms: [{ id: 'kitchen', nameLabel: 'A', p: [[0, 0], [5, 0], [5, 4], [0, 4]], storey: 0 }, { id: 'bedroom', nameLabel: 'B', p: [[5, 0], [9, 0], [9, 4], [7, 4], [7, 2], [5, 2]], storey: 0 }], more: [wall('q', [5, 2], [7, 2]), wall('r', [7, 2], [7, 4])] }), [q] = l.edges('bedroom'); assert.ok(q.shut); assert.equal(q.l.length, 7); near(q.l.length && long(q.l), 2 * (3.74 + 3.74), 0.05);
});
test('a wall that is a few centimetres thicker in a corner, or not quite straight, does not cut the line round the ceiling', async () => {
  for (const [what, o] of [['thicker at the end', { more: [wall('j', [0, 3.75], [0, 4], { t: 0.32 })] }], ['thicker half the way', { more: [wall('j', [0, 2], [0, 4], { t: 0.32 })] }], ['slanted', { more: [{ ...wall('j', [0.02, 0], [0.08, 4]) }] }]]) {
    const l = (await home({}, o)).edges('kitchen', 'ceiling'); assert.equal(l.length, 1, what); assert.equal(l[0].shut, true, what); near(long(l[0].l), 16.96, 0.3); stays(l[0]);
  }
});
test('over a high window the line goes on as long as there is wall, a window higher than the ceiling is not passed, and where two rooms have no wall between them the line ends', async () => {
  const openings = [{ id: 'f', wall: 'n', type: 'glazing', pos: 2.5, width: 2, height: 2.35, sill: 0 }], rooms = (ceilHeight) => [{ id: 'kitchen', nameLabel: 'A', ceilHeight, p: [[0, 0], [5, 0], [5, 4], [0, 4]], storey: 0 }];
  assert.ok((await home({}, { openings, rooms: rooms(2.4) })).edges()[0].shut); const [low, more] = (await home({}, { openings, rooms: rooms(2.2) })).edges(); assert.equal(more, undefined); assert.ok(!low.shut); near(long(low.l), 16.96 - 2, 0.3); for (const [x, , z] of every(low.l)) assert.ok(!(z < 0.3 && x > 1.52 && x < 3.48), 'in front of the glass');
  const open = await home({}, { rooms: [{ id: 'kitchen', nameLabel: 'A', p: [[0, 0], [3, 0], [3, 4], [0, 4]], storey: 0 }, { id: 'bedroom', nameLabel: 'B', p: [[3, 0], [5, 0], [5, 4], [3, 4]], storey: 0 }] }), [p] = open.edges(); assert.ok(!p.shut); assert.ok(box(p.l)[0][1] <= 3.02); near(long(p.l), 2.87 * 2 + 3.74, 0.06);
});
test('sloping roof: the line goes down with it at the eaves, up and over the ridge at the gable, and never through it', async () => {
  const rooms = [{ id: 'kitchen', nameLabel: 'A', ceilHeight: 3.4, p: [[0, 0], [5, 0], [5, 4], [0, 4]], storey: 0 }, { id: 'bedroom', nameLabel: 'B', p: [[5, 0], [9, 0], [9, 4], [5, 4]], storey: 0 }], h = await home({}, { roof: { form: 'gableRoof', slope: 35, ridge: 'x' }, rooms }), L = h.edges(), pts = L.flatMap((p) => p.l);
  assert.ok(L.length); for (const p of L) stays(p); const [, [low, high], [z0, z1]] = box(pts); assert.ok(high <= 3.38 && high > 3.2, `up to the ridge or the ceiling: ${high}`); assert.ok(low < 2.5 && low > 2.1, `down at the eaves: ${low}`); near(z0, 0.13); near(z1, 3.87);
  for (const [x, y, z] of L.flatMap((p) => every(p.l))) { const roof = 2.4 + (Math.min(z, 4 - z) + 0.1) * Math.tan((35 * Math.PI) / 180) - 0.18; assert.ok(y < Math.min(roof, 3.4) + 0.005, `${y} is over the roof ${roof} at ${x}, ${z}`); }
  const mono = await home({}, { roof: { form: 'monoPitch', slope: 15, slopeDir: 0 }, rooms }), m = mono.edges().flatMap((p) => p.l); assert.ok(box(m)[1][1] - box(m)[1][0] > 0.5);
});
test('upstairs has its own lines on its own height, with a facade on the walls too', async () => {
  const up = (w) => ({ ...w, id: w.id + '1', storey: 1 }), sq = [wall('n', [0, 0], [9, 0]), wall('e', [9, 0], [9, 4]), wall('s', [9, 4], [0, 4]), wall('w', [0, 4], [0, 0])];
  const h = await home({ row: thing('kitchenRow', 1.8, 0.42, [240, 61, 91], 0, 2.7) }, { storeys: 2, walls: { facade: 'lap' }, more: sq.map(up), rooms: [{ id: 'kitchen', nameLabel: 'A', p: [[0, 0], [5, 0], [5, 4], [0, 4]], storey: 0 }, { id: 'loft', nameLabel: 'C', p: [[0, 0], [9, 0], [9, 4], [0, 4]], storey: 1 }] });
  assert.deepEqual(h.edges().map((p) => p.kind), ['ceiling'], 'the bench is upstairs'); const L = h.edges('loft'); assert.deepEqual(L.map((p) => p.kind), ['ceiling', 'front', 'plinth']); near(L[0].l[0][1], 2.7 + 2.37); assert.ok(L[0].shut); near(L[1].l[0][1], 2.7 + 0.89);
});
test('a wall with a facade is drawn with straight sides', () => {
  const box8 = drawerY([[0, 10], [0, -10], [200, -10], [200, 10]], 0, 90); for (const side of [1, -1]) for (const { p, i } of skin({ t: 0.2 }, [box8], 'x', side, [0, 0], [1, 0], 5)) for (let k = 0; k < i.length; k += 3) { const [a, b, c] = [0, 1, 2].map((j) => p.slice(i[k + j] * 3, i[k + j] * 3 + 3)); assert.ok([0, 1, 2].some((j) => a[j] === b[j] && b[j] === c[j]), `a side leans: ${a} ${b} ${c}`); }
});

test('the example homes: every line is in its room and between its floor and its ceiling, and each home has a ceiling, a worktop and cupboards or benches to follow', async () => {
  const D = new URL('../custom_components/windowlit/www/windowlit/demo_homes/', import.meta.url); let n = 0;
  for (const f of readdirSync(D).filter((x) => x.endsWith('.json'))) {
    const raw = JSON.parse(readFileSync(new URL(f, D), 'utf8')), plan = raw.plan || raw, d0 = await P.buildHouseEverything(await P.readPlan(plan), {}), first = (plan.room || plan.rooms)[0], pts = first.p || first.points, r = d0.room[0], shift = (i) => Math.min(...r.poly.map((q) => q[i])) - Math.min(...pts.map((q) => q[i]));
    const saved = Object.fromEntries((plan.furniture || []).map((q, i) => ['fm_demo' + String(i).padStart(3, '0'), { type: q.type, nameLabel: 'x', x: q.x + shift(0), z: q.z + shift(1), y: q.y || 0, aimDir: q.aimDir || 0, m: q.m, f: q.f || ['#eeece6'] }])); await K.templates(saved); const { d } = K.layerOn(d0, saved), kinds = new Set();
    for (const room of d.room) for (const p of I.indoorPaths(d, saved, room)) {
      n++; kinds.add(p.kind); const [x0, z0, x1, z1] = room.box, stair = /^st/.test(p.kind);
      for (const [x, y, z] of p.l) assert.ok(x > x0 - 0.01 && x < x1 + 0.01 && z > z0 - 0.01 && z < z1 + 0.01 && y > (room.y || 0) && y < (room.y || 0) + room.ceilHeight + (stair ? 0.6 : 0), `${f} ${room.id} ${p.kind} ${x} ${y} ${z}`);
    }
    for (const k of ['ceiling', 'front']) assert.ok(kinds.has(k), `${f} has no ${k}`);
  }
  assert.ok(n > 60, String(n)); assert.deepEqual(I.indoorPaths(null, {}, null), []);
});

/* The tool, for a strip from Home Assistant. */
const ID = 'light.strip', entities = { [ID]: { entity_id: ID, area_id: null, name: 'LED strip' } };
async function tool(h, at = [2, 1.2, 1.5]) {
  const [x, y, z] = [at[0] + h.dx, at[1], at[2] + h.dz], k = await lampHome(h.d, { entities, outdoor: { [ID]: [x, z, { form: { d: [[[x, y, z], [x + 1, y, z]]], cc: 0.1, s: 0, f: 'own' } }] } }), said = [], on = {};
  const el = { hidden: false, setAttribute() {}, contains: () => false, querySelector: () => null, querySelectorAll: () => [], innerHTML: '' };
  Object.assign(k, { _fmStorage: h.saved, _slingE: { ent: ID, d: 0, i: 0, draw: false, fresh: null, start: null }, _panel: el, _chooseSnapHtml: () => '', _finSaid: (t) => said.push(t), _undoNote: () => { k.undone = (k.undone || 0) + 1; }, _undoPos: () => ({ lightString: { form: k._slingNow(ID) } }), _saverLater() {}, _saverWait: () => () => {}, _lampSave: () => { k.kept = (k.kept || 0) + 1; }, _slingIsVisible() {}, _snapNow: () => true, _chooseWasTouched: () => true,
    _canvas: { style: {}, setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }), addEventListener: (t, f) => { on[t] = f; } }, _cam: { updateMatrixWorld() {}, position: new THREE.Vector3(0, 9, 9) }, _handDisplay: (p) => [(p.x - h.dx) * 100, (p.z - h.dz) * 100 - p.y * 10] });
  Object.defineProperty(k, 'shadowRoot', { value: { activeElement: null, querySelector: () => ({}) } }); const sum = []; k._slingField = () => {}; const panel = k._slingPanel; k._slingPanel = function (t) { sum.push(t); return panel.call(this, t); };
  const ev = ([X, Y, Z]) => ({ pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: X * 100, clientY: Z * 100 - Y * 10, preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {} });
  return { k, said, sum, el, form: () => k._slingNow(ID), down: (p) => k._slingPress(ev(p)), move: (p) => on.pointermove(ev(p)), up: (p) => on.pointerup(ev(p)) };
}
test('indoors the button shows the lines of the room, and the strip follows the one that is pressed', async () => {
  const h = await home(KITCHEN), { k, el, sum, form, down, move, up } = await tool(h); k._slingPanel();
  for (const t of ['Round the whole ceiling', 'Under the cupboards', 'Along the whole worktop', 'Along the whole plinth', 'Draw along an edge']) assert.ok(el.innerHTML.includes(t), t); for (const t of ['Round the whole roof', 'On every step', 'Behind the furniture']) assert.ok(!el.innerHTML.includes(t), t);
  k._slingDraw('along'); assert.equal(k._slingLines().lines.length, 4); assert.equal(down([2.5, 0, 2.6]), false, 'beside the lines the picture is turned');
  const y = 2.37; assert.equal(down([1, y, 0.13]), true); for (const p of [[2, y, 0.13], [3.5, y, 0.13], [4.87, y, 0.2], [4.87, y, 1], [4.87, y, 2]]) move(p); up([4.87, y, 2]);
  const f = form(); assert.equal(f.d.length, 1); assert.equal(f.d[0].length, 3); near(long(f.d[0]), 3.87 + 1.87, 0.1); assert.equal(f.f, 'own'); assert.equal(k.kept, 1); assert.match(sum.at(-1), /Round the ceiling: 5[.,]7 m/);
});
test('without dragging: one button for the whole ceiling and the whole worktop, and once more for the next one', async () => {
  const h = await home({ ...KITCHEN, island: thing('kitchenIsland', 2.5, 2.4, [180, 80, 91]) }), { k, sum, form } = await tool(h, [2, 0.9, 0.9]);
  k._slingClick('round', 'ceiling'); near(S.lengthM(form()), 16.96, 0.1); assert.equal(k.undone, 1); assert.match(sum.at(-1), /Round the ceiling: 17[.,]0 m/);
  k._slingClick('round', 'front'); const a = S.lengthM(form()); assert.match(sum.at(-1), /Line \d of 2\. Press again for the next one\./); k._slingClick('round', 'front'); const b = S.lengthM(form()); assert.deepEqual([a, b].map(Math.round).sort(), [2, 5]); k._slingClick('round', 'front'); near(S.lengthM(form()), a);
  assert.equal(S.slingError(form()), null); assert.equal(S.validLightString(S.writeForm(form(), 1, 1)), true, 'it can be saved as before');
});
test('every step of a stair gets a part of its own', async () => {
  const h = await home(STAIR), { k, form } = await tool(h, [2.5, 0.5, 2]); k._slingClick('round', 'step'); const f = form(); assert.ok(f.d.length >= 12); assert.ok(f.d.every((l) => l.length === 2)); assert.equal(S.slingError(f), null);
});

/* The same tool for a strip out of the catalogue: one strip, so never loose parts. */
function furnished(h, u, scene = []) {
  const k = { _data: h.d, _fmStorage: h.saved, _roomAt: (x, z) => h.d.room.find((r) => x > r.box[0] && x < r.box[2] && z > r.box[1] && z < r.box[3]) || null, _readStop: () => false, _collisionText: () => '', _drawNow() {}, _canvas: { style: {}, addEventListener() {} }, _scen: { add: (g) => scene.push(g), remove: (g) => scene.splice(scene.indexOf(g), 1) }, _lampFormGroup: (f) => ({ f, userData: { hose() {} } }), _slingSync() {}, _slingPanel() {} };
  return tool2(k, u, h);
}
async function tool2(k, u, h) {
  const { Methods } = await import(F + 'string-lights.js'); Object.setPrototypeOf(k, Methods.prototype); const said = [], panel = { addEventListener() {}, removeAttribute() {}, querySelector: () => null, querySelectorAll: () => [] };
  const m = { __proto__: CORNER, k, draft: u, panel, furnish: { iBarsFocus: () => false, indoors() {}, iImage() {} }, lampLong: () => true, busy: () => false, withStop: () => false, last: () => false, showRatio() {}, draw() {}, notify() {}, land() {}, floorUnder: () => 0, turnedOn: true, lampText: () => '', placeText: () => '' };
  k._fmUp = true; k._finSaid = (t) => said.push(t); m.cornerOpenUp(); const ed = m.cornerEd, own = ed._slingPanel; ed._slingPanel = () => {}; ed._slingField = () => {}; ed._slingIsVisible = () => {}; return { ed, own, said, m, world: () => cornerWorld(u).map(([x, y, z]) => [x - h.dx, y, z - h.dz]) };
}
test('a strip out of the catalogue is not offered the deck, a railing or the roof in a room, but a railing on a balcony', async () => {
  const h = await home(KITCHEN), u = { id: 'fm_strip', type: 'lm_list', x: h.dx + 3, z: h.dz + 1.5, y: 1, height: 100, aimDir: 0, m: [200, 1.6, 0.5], nameLabel: 'Strip' }, { ed, own, m } = await furnished(h, u);
  const taken = () => { const l = []; m.panel.querySelectorAll = (q) => { l.push(...[...q.matchAll(/data-v=(\w+)/g)].map((x) => x[1])); return []; }; m.panel.querySelector = () => ({ closest: () => null, parentElement: { querySelector: () => ({}) }, remove() {} }); return l; };
  m.panel.querySelector = () => null; let l = taken(); const pick = m.panel.querySelector; m.panel.querySelector = (q) => (/slf/.test(q) ? null : pick(q));
  own.call(ed, ''); assert.deepEqual(l.sort(), ['deck', 'edge', 'rail', 'roof']);
  h.room('kitchen').outdoor = true; l = taken(); m.panel.querySelector = (q) => (/slf/.test(q) ? null : pick(q)); own.call(ed, ''); assert.deepEqual(l.sort(), ['edge', 'roof']);
});
test('a strip out of the catalogue follows the same lines, the stair along its side, and its lines are taken away again', async () => {
  const h = await home({ ...STAIR, ...KITCHEN }), u = { id: 'fm_strip', type: 'lm_list', x: h.dx + 3, z: h.dz + 1.5, y: 1, height: 100, aimDir: 0, m: [200, 1.6, 0.5], nameLabel: 'Strip' }, scene = [], { ed, m, world } = await furnished(h, u, scene);
  ed._slingClick('round', 'ceiling'); assert.equal(u.corner.length, 5); near(cornerLength(u.corner), 16.96, 0.1); near(world()[0][1], 2.37); assert.equal(u.m[0], Math.round(cornerLength(u.corner) * 1000) / 10);
  ed._slingClick('round', 'front'); near(cornerLength(world()), 2.4); near(world()[0][1], 0.89); ed._slingClick('round', 'stairs'); assert.equal(world().length, 2); assert.ok(world().some((p) => p[1] > 2));
  ed._slingDraw('along'); ed._slingSync(); assert.equal(scene.length, 1); assert.ok(scene[0].f.lines.length > 5); ed._slingDraw(null); ed._slingSync(); assert.equal(scene.length, 0); ed._slingDraw('along'); ed._slingSync(); m.cornerClose(); assert.equal(scene.length, 0);
});
