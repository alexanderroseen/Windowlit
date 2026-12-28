/* A ceiling height for each floor: where the floors, the walls, the stairs, the roof and the lamps lie then, what goes with them, the fields in the drawing tool, and homes without one. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { drawn, THREE, TYPES } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/';
const P = await import(F + 'planbuild.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js'), H = await import(F + 'storey-heights.js'), G = await import(F + 'ground-follow.js'), { krMethods } = await import(F + 'drawer-body.js'), { default: planner } = await import(F + 'drawer.js');
const { fitRoom } = await import(F + 'planbygge-stairs.js'), { Storeys, StoreyClip, levelY, storeyNr } = await import(F + 'floors.js'), { places } = await import(F + 'lamps-in-file.js'), D3 = await import(F + 'draw3d.js');
const copy = (x) => JSON.parse(JSON.stringify(x)), near = (a, b, m, by = 0.011) => assert.ok(Math.abs(a - b) <= by, `${m}: ${a} is not ${b}`);
const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], ring = (R, s, body = 'k1', id = 'w') => R.map((a, i) => ({ id: `${id}${s}${i}`, a, b: R[(i + 1) % R.length], t: 0.3, floor: s, body }));
const whole = box(0, 0, 10, 8), GABLE = { shape: 'gable', pitch: 45, ridge: 'x' }, room = (s, p = whole, more = {}) => ({ id: 'r' + s, name: 'Room ' + s, floor: s, p, ...more });
const home = (ceilings, { floors = 2, roof = GABLE, base, upper = whole, more = {}, apartment } = {}) => ({ v: 2, use: true, ...(apartment ? { building: { type: 'apartment' } } : {}), bodies: [{ id: 'k1', floors, ceiling: 2.4, ...(base == null ? {} : { base }), roof, ...(ceilings ? { ceilings } : {}) }],
  walls: Array.from({ length: floors }, (_, s) => ring(whole, s)).flat(), rooms: Array.from({ length: floors }, (_, s) => room(s, s ? upper : whole)), openings: [], ...more });
const build = (f) => P.buildHouseEverything(planForm(copy(f))), obj = (d, n) => d.object.find((o) => o.n === n), ys = (o) => o.d.flatMap((q) => q.p.filter((v, i) => i % 3 === 1)).map((v) => v / 100), top = (o) => Math.max(...ys(o)), foot = (o) => Math.min(...ys(o)), R = (d, id) => d.room.find((r) => r.id === id);
const HOMES = readdirSync(new URL(W + 'demo_homes/', import.meta.url)).filter((n) => n.endsWith('.json')), demo = (n) => { const { furniture, devices, ...x } = JSON.parse(readFileSync(new URL(W + 'demo_homes/' + n, import.meta.url), 'utf8')); return { plan: x, furniture }; };

test('one function says where a floor lies: as before without a height of its own, and by the floors under it with one', () => {
  const k = { floor: -0.2, ceilHeight: 2.4, storeys: 4 }; for (const s of [0, 1, 2, 3]) assert.equal(H.floorOf(k, s), -0.2 + s * (2.4 + 0.3));
  const q = { ...k, ceilings: [2.1, null, 3] }; near(H.floorOf(q, 1), 2.2, 'over a low floor'); near(H.floorOf(q, 2), 4.9, 'the usual one'); near(H.floorOf(q, 3), 8.2, 'over a high one'); near(H.riseOf(q, 3, 2), 3.3, 'between two'); assert.deepEqual([0, 1, 2, 3].map((s) => H.ceilingOf(q, s)), [2.1, 2.4, 3, 2.4]);
  assert.deepEqual([-3, 0, 2, 2.3, 4.6, 9].map((y) => H.storeyAt(q, y)), [0, 0, 0, 1, 1, 3]);
  assert.deepEqual(H.normCeilings(['2.6', 9, null, 2.5], 3), [2.6, 5]); for (const x of [null, 'high', [], [null, ''], [true]]) assert.equal(H.normCeilings(x, 4), null, JSON.stringify(x));
});
test('a home without the field, or with an empty one, is built and saved as before', async () => {
  for (const n of HOMES) { const { plan } = demo(n), usual = planForm(copy(plan)), d = copy(await P.buildHouseEverything(copy(usual))); assert.ok(!('ceilings' in usual.bodyList[0]) && !('storeyLevels' in d), n);
    for (const ceilings of [[], [null, null], null]) { const p = planForm(copy(plan)), q = P.normPlan({ ...p, bodyList: p.bodyList.map((k) => ({ ...k, ceilings })) }); assert.deepEqual(copy(planToStorage(q)), copy(planToStorage(usual)), n); assert.deepEqual(copy(await P.buildHouseEverything(q)), d, n); } }
});
test('one and a half floors: the floor above, its walls, the stairs, the ceilings and the roof lie over a high ground floor', async () => {
  const roof = { ...GABLE, wall_height: 1 }, a = await build(home(null, { roof })), b = await build(home([3], { roof })), stairs = { type: 'stairs', m: [90, 300, 240], x: R(b, 'r0').box[0] + 5, y: 0, z: R(b, 'r0').box[1] + 4, aimDir: 90 };
  near(R(b, 'r1').y, 3.3, 'the floor upstairs'); assert.equal(R(b, 'r0').ceilHeight, 3); assert.equal(R(b, 'r1').ceilHeight, 2.4); assert.deepEqual(copy(b.storeyLevels), [0, 3.3, 6]); assert.equal(fitRoom(b.room, stairs).item.m[2], 330);
  for (const i of [0, 1, 2, 3]) { near(top(obj(b, 'vagg_w0' + i)), 3, 'the wall downstairs'); near(foot(obj(b, 'vagg_w1' + i)), 3, 'and no gap over it'); near(top(obj(b, 'vagg_w1' + i)) - top(obj(a, 'vagg_w1' + i)), 0.6, 'the wall upstairs'); }
  for (const o of a.object) if (/^(tak_|golv_r1)/.test(o.n)) { near(foot(obj(b, o.n)) - foot(o), 0.6, o.n); near(top(obj(b, o.n)) - top(o), 0.6, o.n); }
  R(a, 'r1').vault.forEach((v, i) => v.y.forEach((y, j) => near(R(b, 'r1').vault[i].y[j] - y, 0.6, 'the slope over the head')));
  const low = await build(home([null, 2.1], { roof: { shape: 'flat' } })); near(foot(obj(low, 'tak_r1')), 4.8, 'a flat roof over a low top floor'); near(R(low, 'r1').y, 2.7, 'which lies where it did');
});
test('a wall that ends under a flat roof, joints, a balcony and an opening go by their own floor', async () => {
  const more = { openings: [{ id: 'o1', wall: 'w00', type: 'window', pos: 4, width: 1, height: 2, sill: 0.8 }, { id: 'o2', wall: 'w10', type: 'window', pos: 4, width: 1, height: 2, sill: 0.8 }] }, f = home([3], { roof: { shape: 'flat', height: 0.5, edge: { h: 0.2, out: 0.05 } }, more });
  f.walls[4].joints = { step: 0.6 }; f.rooms.push({ id: 'b', name: 'Balcony', type: 'balcony', floor: 1, p: box(0, 8.2, 4, 10) }); const p = planForm(copy(f)), d = await P.buildHouseEverything(copy(p));
  assert.equal(p.openings[0].height, 2, 'it fits downstairs'); near(p.openings[1].height + p.openings[1].sill, 2.35, 'and is made to fit upstairs'); near(foot(obj(d, 'racke_b')), 3.32, 'the railing'); near(foot(obj(d, 'yta_fog_w10')), 3.9, 'the first joint', 0.02); near(foot(obj(d, 'tak_fasad_w10')), 5.7, 'the wall up to the roof', 0.02);
});
test('a basement of its own height, two buildings with different ones, and a loft', async () => {
  const c = await build(home([2.1], { base: -2.4, floors: 3 })); assert.deepEqual(['r0', 'r1', 'r2'].map((r) => R(c, r).y), [-2.4, 0, 2.7]);
  const f = home([3], {}); f.bodies.push({ id: 'k2', type: 'extension', floors: 2, ceiling: 2.2, ceilings: [null, 3], roof: { shape: 'hip' } }); f.walls.push(...ring(box(20, 0, 26, 6), 0, 'k2', 'x'), ...ring(box(20, 0, 26, 6), 1, 'k2', 'x')); f.rooms.push({ ...room(0, box(20, 0, 26, 6)), id: 'x0', body: 'k2' }, { ...room(1, box(20, 0, 26, 6)), id: 'x1', body: 'k2' });
  const d = await build(f); assert.deepEqual(['r1', 'x1'].map((r) => R(d, r).y), [3.3, 2.5]); assert.deepEqual(['r1', 'x1'].map((r) => R(d, r).ceilHeight), [2.4, 3]); near(top(obj(d, 'vagg_x00')), 2.2, 'the low floor of the extension'); near(foot(obj(d, 'tak_valm_k2_1')), 5.5 - 0.18 - 0.3 * Math.tan(27 * Math.PI / 180), 'its roof', 0.15);
  const l = await build(home([3], { upper: box(0, 0, 4, 8) })), flat = await build(home([3], { upper: box(0, 0, 4, 8), roof: { shape: 'flat' } })); near(foot(obj(l, 'racke_r1')), 3.32, 'the railing of the loft'); near(foot(obj(flat, 'tak_r0_up1')), 5.7, 'the roof over the open part');
  const v = R(flat, 'r0').vault.flatMap((q) => q.y); near(Math.max(...v), 5.695, 'as high as it is there'); near(Math.min(...v), 2.995, 'and under the loft its own ceiling');
});
test('lamps that come with a drawing are placed at the heights of their floor', () => {
  const plan = P.normPlan(planForm(home([3]))), at = places(plan, { walls: new Set(plan.wallList.map((w) => JSON.stringify([w.a, w.b]))), list: [{ ent: 'light.a', x: 5, z: 4, y: 3.2, storey: 1 }, { ent: 'light.b', x: 5, z: 4, y: 2.9 }, { ent: 'light.c', x: 5, z: 4, y: 3.4 }] }), e = (id) => (Array.isArray(at[id]) ? at[id][2] : at[id]);
  assert.equal(e('light.a').h, 3.3); assert.equal(e('light.b').modeKey, 'roof'); assert.equal(e('light.c').modeKey, 'floor');
});
test('what is furnished goes with its floor, what hangs goes with the ceiling, and back again it all stands where it stood', async () => {
  const f = home(null, { base: 0 }), before = planForm(copy(f)), after = planForm(copy({ ...f, bodies: [{ ...f.bodies[0], ceilings: [3] }] })), go = G.shifter(before, after), { m } = P.planMode(before), [x, z] = m([5, 4]);
  assert.equal(G.shifter(before, copy(before)), null, 'nothing is changed'); assert.equal(go(x, z, 0), 0); assert.equal(go(x, z, 1.5, true), 0, 'on a wall downstairs'); near(go(x, z, 2.7), 0.6, 'on the floor upstairs'); near(go(x, z, 4.2, true), 0.6, 'on a wall there'); near(go(x, z, 2.3), 0.6, 'at the ceiling downstairs'); near(go(x, z, 1.8, true, true), 0.6, 'a lamp on a long cord'); near(go(x, z, 5, true, true), 0.6, 'the ceiling upstairs');
  const [ox, oz] = m([5, -0.3]); assert.equal(go(ox, oz, 1.5, true), 0, 'outside, on the wall downstairs'); near(go(ox, oz, 4, true), 0.6, 'and upstairs'); const [gx, gz] = m([5, -6]); assert.equal(go(gx, gz, -0.45), 0, 'the garden');
  const low = planForm(copy({ ...f, bodies: [{ ...f.bodies[0], ceilings: [null, 3] }] })), up = G.shifter(before, low); assert.equal(up(x, z, 2.7), 0); near(up(x, z, 5.05), 0.6, 'the ceiling of the top floor'); near(up(x, z, 6.5, true), 0.6, 'and what lies on the roof');
  const { plan, furniture } = demo('flat-two-levels.json'), p0 = planForm(copy(plan)), p1 = P.normPlan({ ...p0, bodyList: [{ ...p0.bodyList[0], ceilings: [p0.ceilHeight + 0.5] }] }), d0 = await drawn(p0), d1 = await drawn(p1), items = Object.fromEntries((Array.isArray(furniture) ? furniture : Object.values(furniture)).map((q, i) => { const [x, z] = P.planMode(p0).m([q.x, q.z]); return ['fm_' + i, { ...q, x, z, y: q.y ?? 0 }]; }));
  const there = G.shiftItems(items, G.shifter(p0, p1), TYPES), back = G.shiftItems({ ...items, ...there }, G.shifter(p1, p0), TYPES), Y = R(d0, 'bedroom').y; near(R(d1, 'bedroom').y - Y, 0.5, 'the flat on two floors'); let upstairs = 0;
  for (const [id, q] of Object.entries(items)) { if (q.y > Y - 0.1) { upstairs++; near(there[id].y - q.y, 0.5, q.type); } near(({ ...items, ...there, ...back })[id].y, q.y, q.type + ' back'); }
  assert.ok(upstairs > 3, 'there are things upstairs');
});
test('what is saved for lamps, symbols and cameras goes with its floor too', () => {
  const f = home(null), before = planForm(copy(f)), after = planForm(copy({ ...f, bodies: [{ ...f.bodies[0], ceilings: [3] }] })), go = G.shifter(before, after), [x, z] = P.planMode(before).m([5, 4]);
  const v = { a: [x, z, { modeKey: 'roof', h: 1.9 }], b: [x, z, { modeKey: 'own', h: 1.9 }], c: [x, z, { modeKey: 'own', h: 3.5 }], d: [x, z] }; assert.equal(G.FOLLOWS.sg_lampor_pos(v, go), 2); assert.deepEqual([v.a[2].h, v.b[2].h, v.c[2].h], [2.5, 1.9, 4.1]);
  const n = { a: [x, 3, z], b: [x, 1, z] }; assert.equal(G.FOLLOWS.sg_nat_pos(n, go), 1); assert.equal(n.a[1], 3.6);
});
const tool = (plan, more = {}) => { const said = [], t = Object.assign(Object.create(planner), krMethods, { plan: planForm(copy(plan)), said, storey: 0, kr: 'k1', krMode: null, hist: [], forward: [], k: { _hass: { states: {} }, shadowRoot: {} }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, notify(x) { said.push(x); }, after(x) { if (x) said.push(x); }, drawSide() {}, draw() {}, updStorey() {}, updTools() {}, modeKey() {}, ...more }); return t; };
const write = (t, storey, value, body = 'k1') => { const e = { value, dataset: { krf: 'storeyceil', storey: String(storey), body }, bad: false, setAttribute(n) { if (n === 'aria-invalid') this.bad = true; } }; assert.equal(t.krOthers(e), true); return e; };
test('the fields in the drawing tool: another height, empty again, a wrong one, and Undo', () => {
  const t = tool(home(null)); write(t, 0, '2,9'); assert.deepEqual(t.plan.bodyList[0].ceilings, [2.9]); assert.equal(t.hist.length, 1); assert.match(t.said.pop(), /goes with them/); write(t, 0, '2,9'); assert.equal(t.hist.length, 1, 'the same height is no step');
  const e = write(t, 1, '7'); assert.ok(e.bad); assert.equal(e.value, ''); assert.match(t.said.pop(), /between 2 and 5/); assert.equal(t.hist.length, 1); write(t, 1, '2.2'); assert.deepEqual(t.plan.bodyList[0].ceilings, [2.9, 2.2]);
  write(t, 0, ''); assert.deepEqual(t.plan.bodyList[0].ceilings, [null, 2.2]); write(t, 1, ' '); assert.ok(!('ceilings' in t.plan.bodyList[0])); Object.assign(t, { updHouse() {}, tallySuggestion() {} });
  t.undo(); assert.deepEqual(copy(t.plan.bodyList[0].ceilings), [null, 2.2]); t.undo(); t.undo(); t.undo(); assert.ok(!t.plan.bodyList[0].ceilings); t.doAbout(); assert.deepEqual(copy(t.plan.bodyList[0].ceilings), [2.9], 'and Redo');
});
test('the ground floor stays at the ground when the basement gets another height, and no basement gets too deep', () => {
  const t = tool(home(null, { base: -2.7, floors: 3 })); write(t, 0, '2.1'); assert.equal(t.plan.bodyList[0].floor, -2.4); near(H.floorOf(H.bodyIn(t.plan), 1), 0, 'the ground floor'); write(t, 1, '3'); assert.equal(t.plan.bodyList[0].floor, -2.4, 'a floor above the ground moves nothing under it');
  const e = write(t, 0, '3'); assert.ok(e.bad); assert.match(e.value, /^2[.,]10$/); assert.equal(t.plan.bodyList[0].floor, -2.4); write(t, 0, ''); assert.equal(t.plan.bodyList[0].floor, -2.7);
});
test('the fields have a name each, and a building with one floor has none', () => {
  const f = home([3]), t = tool(f), h = t.krCeilings(t.plan.bodyList[0]); assert.equal((h.match(/<label for="(rtvh-k1-\d)">[^<]+<input id="\1"/g) || []).length, 2); assert.match(h, /<legend>/); assert.match(h, /aria-describedby="rtvh-k1"/); assert.match(h, /value="3[.,]00" placeholder="2[.,]40"/);
  assert.equal(tool(home(null, { floors: 1 })).krCeilings(tool(home(null, { floors: 1 })).plan.bodyList[0]), '');
});
test('the field is in the file, and comes back', () => {
  const p = planForm(copy(home([null, 2.1]))), s = planToStorage(p); assert.deepEqual(copy(s.bodies[0].ceilings), [null, 2.1]); assert.deepEqual(copy(planForm(copy(s))), copy(p)); assert.deepEqual(planForm(copy({ ...home([9, 1, 3]) })).bodyList[0].ceilings, [5, 2], 'as many as there are floors, within the limits');
});
test('the floors in the card: the camera, the cut and the lowered walls go by the height of each', async () => {
  const d = await build(home([2.1, 3], { base: -2.4, floors: 3 })), S = Object.assign(Object.create(Storeys.prototype), { selected: -1, relocated: [], wallBase() {}, clip: {} }), k = S.k = { _data: d, _roof: new THREE.Group(), _scen: new THREE.Scene() }, v = S.info();
  assert.deepEqual([v.base, v.ground, v.n], [-2.4, 1, 3]); [-2.4, 0, 3.3, 6].forEach((y, i) => near(levelY(v, i), y, 'floor ' + i)); assert.deepEqual([-2.4, -0.1, 0, 3.2, 3.3, 9].map((y) => storeyNr(v, y)), [0, 0, 1, 1, 2, 2]);
  const mesh = (n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(obj(d, n).d.flatMap((q) => q.p.map((c) => c / 100)), 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()); m.name = n; return m; }; for (const s of [0, 1, 2]) assert.equal(S.storeyOf(mesh('vagg_w' + s + '0')), s, 'the wall on ' + s);
  const w = mesh('vagg_w20'); k._roof.add(w); near(S.take(2), 3.3, 'from the ground floor up'); near(k._storeyBelow, 3.2, 'what is under it'); near(3.3 * w.scale.y + w.position.y, 3.3, 'the lowered wall stands on its floor'); near(S.take(0), -5.7, 'down to the basement');
  const usual = { _data: await build(home(null)) }, u = Object.assign(Object.create(Storeys.prototype), { k: usual }).info(); assert.ok(!('at' in u)); assert.equal(levelY(u, 2), 5.4); assert.equal(storeyNr(u, 2.8), 1);
  const clip = new StoreyClip({ _displayMode: 1, _scen: new THREE.Scene(), _renderer: {}, _room: d.room, _data: d }); clip.update(v, 1); near(clip.top, 3.28, 'the cut lies under the floor above');
});
test('the preview in the drawing tool has every floor and every building at its height', async () => {
  const f = home([3], { base: 0 }); f.bodies.push({ id: 'k2', type: 'garage', floors: 1, ceiling: 2.1, base: -0.3, roof: { shape: 'flat' } }); f.walls.push(...ring(box(20, 0, 26, 6), 0, 'k2', 'x')); f.rooms.push({ ...room(0, box(20, 0, 26, 6)), id: 'x0', body: 'k2' }); f.walls[4].inside = [{ room: 'r1', color: '#aa0000' }]; f.rooms[1].floor_color = '#00aa00';
  const group = new THREE.Group(), mat = new Proxy({}, { get: (o, n) => (o[n] ||= new THREE.MeshBasicMaterial()) }), t = tool(f, { storey: 1, r3on: true }), M = { doors: await import(F + 'drawer-doors.js'), surf: await import(F + 'drawer-surfaces.js'), edges: { preview() {} } }, r3 = D3.r3Methods || Object.values(D3).find((x) => x && x.r3Build);
  Object.assign(t, r3, { _mat: M, r3Button() {}, r3Option: () => ({ roof: false, plot: false }), r3: { group, mat, middle: new THREE.Vector3(), frame: 1, cv: { closest: () => ({ querySelector: () => null }), parentElement: { querySelector: () => null }, setAttribute() {} } } }); t.r3Build();
  const level = (test) => { const b = new THREE.Box3(); for (const c of group.children) if (test(c)) b.expandByObject(c); return [b.min.y, b.max.y]; }, at = (x0, x1, a, b) => level((c) => { const q = new THREE.Box3().setFromObject(c); return q.min.x > x0 && q.max.x < x1 && q.min.y > a && q.max.y < b; });
  near(at(15, 30, -9, 9)[0], -0.3, 'the garage', 0.02); near(at(15, 30, -9, 9)[1], 1.8, 'its walls', 0.02); near(at(-1, 15, -1, 3.1)[1], 3, 'the walls downstairs', 0.02); near(at(-1, 15, 3.1, 9)[0], 3.3, 'the floor upstairs', 0.03); near(at(-1, 15, 3.1, 9)[1], 5.7, 'the walls there', 0.02);
});
