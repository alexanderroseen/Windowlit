/* A low upper floor, a loft and an upper floor over a part of the house: where the roof begins, what lies over each room, the railing and the stairs beside a loft. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn } from './lamp-home.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
const P = await import(F + 'planbuild.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js'), { krMethods } = await import(F + 'drawer-body.js'), C = await import(F + 'plan-check.js'), { fitRoom } = await import(F + 'planbygge-stairs.js');
const { openAbove, lofts } = await import(F + 'over-rooms.js');

const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], ring = (R, s) => R.map((a, i) => ({ id: `w${s}${i}`, a, b: R[(i + 1) % R.length], t: 0.3, floor: s })), near = (a, b, m, by = 0.05) => assert.ok(Math.abs(a - b) <= by, `${m}: ${a} is not ${b}`);
const home = (upper, rooms, roof, more = {}) => ({ v: 2, use: true, bodies: [{ id: 'k1', floors: 2, ceiling: 2.4, roof }], walls: [...ring(box(0, 0, 10, 8), 0), ...ring(upper, 1)], rooms, openings: [], ...more });
const low = { id: 'low', name: 'Low', floor: 0, p: box(0, 0, 10, 8) }, high = (p) => ({ id: 'high', name: 'High', floor: 1, p }), whole = box(0, 0, 10, 8), GABLE = { shape: 'gable', pitch: 45, ridge: 'x' };
const build = (f) => P.buildHouseEverything(planForm(structuredClone(f))), obj = (d, n) => d.object.find((o) => o.n === n), ys = (o) => o.d.flatMap((q) => q.p.filter((v, i) => i % 3 === 1)).map((v) => v / 100), top = (o) => Math.max(...ys(o)), foot = (o) => Math.min(...ys(o));
const area = (R) => Math.abs(R.reduce((s, p, i) => { const q = R[(i + 1) % R.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2, sum = (l) => l.reduce((s, q) => s + q.rings.reduce((n, R) => n + area(R), 0), 0);

test('the walls under the roof can be lower than the ceiling, and the roof comes down with them', async () => {
  const at = async (roof) => { const d = await build(home(whole, [low, high(whole)], roof)); return { side: top(obj(d, 'vagg_w10')), ridge: Math.max(...d.object.filter((o) => /^tak_(sadel|valm|pulpet)/.test(o.n)).map(top)), d }; };
  for (const roof of [GABLE, { shape: 'hip', pitch: 30 }, { shape: 'gambrel' }, { shape: 'mansard' }, { shape: 'half_hip' }, { shape: 'shed', pitch: 15, slope_dir: 180 }]) {
    const a = await at(roof), b = await at({ ...roof, wall_height: 1 }); near(a.ridge - b.ridge, 1.4, `${roof.shape}, the ridge`);
    assert.ok(b.side < a.side - 0.6, `${roof.shape}: the wall at the eaves is ${b.side}, before ${a.side}`);
    assert.ok(b.d.object.every((o) => o.d.length && ys(o).every(Number.isFinite)), roof.shape + ': nothing is left empty'); assert.ok(b.d.groups.roof.every((n) => obj(b.d, n)), roof.shape + ': no group has what is gone');
  }
  const { d } = await at({ ...GABLE, wall_height: 1 }); near(top(obj(d, 'vagg_w10')), 2.7 + 1 + 0.3, 'the inside of the wall at the eaves', 0.06); near(top(obj(d, 'vagg_w11')), 5.1, 'the gable wall goes on to the ceiling'); near(foot(obj(d, 'tak_gavel_1')), 5.1, 'and the gable goes on from there');
});
test('a wall height that is as high as the ceiling, on a flat roof or impossible changes nothing', async () => {
  const plain = JSON.stringify((await build(home(whole, [low, high(whole)], GABLE))).object);
  for (const wall_height of [2.4, 4, null, '', 'low']) assert.equal(JSON.stringify((await build(home(whole, [low, high(whole)], { ...GABLE, wall_height }))).object), plain, String(wall_height));
  assert.ok(!('knee' in planForm(home(whole, [low, high(whole)], { shape: 'flat', wall_height: 1 })).bodyList[0].roof));
  const f = planToStorage(planForm(home(whole, [low, high(whole)], { ...GABLE, wall_height: 1 }))); assert.equal(f.bodies[0].roof.wall_height, 1, 'it is saved');
  const r = C.check(JSON.stringify(home(whole, [low, high(whole)], { ...GABLE, wall_height: 100 }))); assert.match(JSON.stringify(r), /"wall_height":1[,}]|"knee":1[,}]/, 'centimetres from an assistant are put right');
});
test('the field in the drawing tool: lower, as high as the ceiling, and wrong', () => {
  const plan = planForm(home(whole, [low, high(whole)], GABLE)), said = [], t = Object.assign(Object.create(krMethods), { plan, storey: 0, kr: 'k1', krMode: 'roof', dlg: { querySelector: () => null }, before() {}, after() {}, notify(x) { said.push(x); }, drawSide() {}, draw() {}, updStorey() {} });
  const write = (value) => { const e = { value, dataset: { krf: 'knee' }, setAttribute() {}, removeAttribute() {} }; t.krOthers(e); return e.value; };
  write('100'); assert.equal(plan.bodyList[0].roof.knee, 1); assert.equal(write('10'), '100'); assert.match(said.pop(), /between 20 and 240 cm/); write('240'); assert.ok(!('knee' in plan.bodyList[0].roof));
});
test('over a loft it is open to the roof, and over the rest of a room there is a flat roof', async () => {
  const at = (upper, p, roof = GABLE) => { const plan = P.normPlan(planForm(home(upper, [low, high(p)], roof))); return openAbove(plan, plan.room[0]); };
  assert.deepEqual(at(whole, whole), [], 'all of it is covered'); assert.deepEqual(at(whole, box(0.15, 0.15, 9.85, 7.85)), [], 'the thickness of the wall is no opening');
  const loft = at(whole, box(0, 0, 4, 8)); assert.deepEqual(loft.map((q) => q.storey), [1]); near(sum(loft), 48, 'the open part');
  const part = at(box(0, 0, 4, 8), box(0, 0, 4, 8)); assert.deepEqual(part.map((q) => q.storey), [0]); near(sum(part), 48, 'the part without a floor above');
  near(sum(at(box(2, 2, 6, 6), box(2, 2, 6, 6))), 64, 'a floor in the middle');
  const d = await build(home(box(0, 0, 10, 5), [low, high(box(0, 0, 10, 5))], { shape: 'flat' })); near(top(obj(d, 'tak_low')), 2.6, 'the strip has a roof'); const z = obj(d, 'tak_low').d.flatMap((q) => q.p.filter((v, i) => i % 3 === 2)); near((Math.max(...z) - Math.min(...z)) / 100, 3, 'and only the strip');
  const flat = await build(home(whole, [low, high(box(0, 0, 4, 8))], { shape: 'flat' })); near(top(obj(flat, 'tak_low_up1')), 5.3, 'a flat roof goes on over the open part');
});
test('a wall beside a loft: the high room below does not cover the wall upstairs, and there is no gap between them', async () => {
  for (const ceiling of [undefined, 5]) {
    const d = await build(home(whole, [{ ...low, ...(ceiling ? { ceiling } : {}) }, high(box(0, 0, 4, 8))], GABLE));
    for (const i of [0, 1, 2, 3]) { const a = top(obj(d, 'vagg_w0' + i)), b = foot(obj(d, 'vagg_w1' + i)); assert.ok(b <= a + 0.005 && a <= 2.705, `wall ${i} with the ceiling ${ceiling}: ${a} and ${b}`); }
  }
});
test('a railing stands along the open edge only, and stairs open it', async () => {
  const f = home(whole, [low, high(box(0, 0, 4, 8))], GABLE), d = await build(f), R = obj(d, 'racke_high'), { dx, dz } = P.planMode(P.normPlan(planForm(structuredClone(f)))); assert.ok(R && d.groups.roof.includes('racke_high'));
  const x = (o) => o.d.flatMap((q) => q.p.filter((v, i) => i % 3 === 0)).map((v) => v / 100 - dx); assert.ok(x(R).every((v) => v > 3.85 && v <= 4.001), 'at the edge, on the floor'); near(foot(R), 2.72, 'its foot'); near(top(R), 3.8, 'its top');
  assert.ok(R.d.every((q) => d.material[q.m]), 'every part has a colour');
  assert.equal(lofts(P.normPlan(planForm(home(whole, [low, high(whole)], GABLE)))).length, 0); assert.ok(!obj(await build(home(box(0, 0, 4, 8), [low, high(box(0, 0, 4, 8))], GABLE)), 'racke_high'), 'a wall is no edge');
  const stairs = { type: 'stairs', m: [90, 300, 240], x: 5.55 + dx, y: 0, z: 4 + dz, aimDir: 90 }, fit = fitRoom(d.room, stairs); assert.equal(fit.item.m[2], 270, 'they go up to the loft');
  const objects = d.object.slice(); fit.cut(objects); const cut = objects.find((o) => o.n === 'racke_high'), hit = (o, z0) => o.d.some((q) => { for (let i = 0; i < q.i.length; i += 3) { const v = q.i.slice(i, i + 3).map((j) => q.p[j * 3 + 2] / 100 - dz); if (Math.min(...v) < z0 - 0.01 && Math.max(...v) > z0 + 0.01) return true; } return false; });
  assert.ok(hit(R, 4) && !hit(cut, 4) && hit(cut, 2) && hit(cut, 6), 'open where one steps off, and nowhere else');
});
test('who walks in the house has the slope of the roof over the head, and sees up to it beside a loft', async () => {
  const at = async (f) => { const d = await build(f), { dx, dz } = P.planMode(P.normPlan(planForm(structuredClone(f)))); assert.ok(!('slopes' in d), 'nothing is left behind'); return (id, x, z) => { const v = d.room.find((r) => r.id === id).vault; if (!v) return null; const p = [x + dx, z + dz], hit = v.filter((q) => P.inside(p, q.ring)); assert.equal(hit.length, 1, `one ceiling over ${x}, ${z}`);
    const { ring: R, y } = hit[0], [a, b, c] = R, D = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]), s = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / D, t = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / D; return y[0] * s + y[1] * t + y[2] * (1 - s - t); }; };
  const plain = await at(home(whole, [low, high(whole)], GABLE)); assert.equal(plain('low', 5, 4.1), null); assert.equal(plain('high', 5, 4.1), null);
  const attic = await at(home(whole, [low, high(whole)], { ...GABLE, wall_height: 1 })); assert.equal(attic('low', 5, 4.1), null); near(attic('high', 5.1, 0.35), 2.7 + 1 + 0.5 - 0.19, 'by the low wall'); near(attic('high', 5.1, 4.1), 5.095, 'level in the middle');
  const loft = await at(home(whole, [low, high(box(0, 0, 4, 8))], GABLE)); near(loft('low', 2.1, 4.1), 2.395, 'under the loft'); near(loft('low', 7.1, 3.1), 5.1 + 3.25 - 0.19, 'beside it, up to the roof'); near(loft('high', 2.1, 3.1), 5.1 + 3.25 - 0.19, 'in the loft');
  const flat = await at(home(whole, [low, high(box(0, 0, 4, 8))], { shape: 'flat' })); near(flat('low', 7.1, 3.1), 5.095, 'up to a flat roof'); near(flat('low', 2.1, 3.1), 2.395, 'under the loft with a flat roof');
});
test('one walks up the stairs beside a loft and on to it, and not over its edge', async () => {
  const V = await import(F + 'walk.js');
  for (const [type, x, aimDir, m] of [['stairs', 5.5, 90, [90, 300, 240]], ['stairPost', 5.05, 180, [200, 200, 240]]]) {
    const f = home(whole, [low, high(box(0, 0, 4, 8))], GABLE), { dx, dz } = P.planMode(P.normPlan(planForm(structuredClone(f))));
    const d = await drawn({ ...planForm(f), items: { fm_stair1: { type, nameLabel: 'Stairs', x: x + dx, z: 4 + dz, y: 0, aimDir, m, f: ['#e2dbce', '#665443'] } } }), { N } = V.networkFor(d, V.limits(d));
    const cell = (u, v, s) => V.nearestFree(N, u + dx, v + dz, [u + dx - 0.4, v + dz - 0.4, u + dx + 0.4, v + dz + 0.4], s), a = cell(8.5, 7, 0), b = cell(1.5, 7, 1), l = V.road(N, a, b);
    assert.ok(l && V.reachable(N, b)[a], type + ': up and down'); for (let i = 1; i < l.length; i++) assert.ok(Math.abs(N.floor[l[i]] - N.floor[l[i - 1]]) <= 0.5, type + ': no jump');
  }
});
test('the boards of the facade are on the outside of a gable beside a loft, and not in the room', async () => {
  const at = async (p) => { const f = home(whole, [low, high(p)], GABLE); for (const w of f.walls) Object.assign(w, { facade: 'panel', color: '#884422' }); return obj(await build(f), 'tak_gavel_1').d.map((q) => q.m); };
  assert.equal((await at(whole)).length, 1); const l = await at(box(0, 0, 4, 8)); assert.equal(l.length, 2); assert.notEqual(l[0], 'wall'); assert.equal(l[1], 'wall');
  const f = home(whole, [low, high(box(0, 0, 4, 8))], GABLE); for (const w of f.walls) Object.assign(w, { facade: 'panel', color: '#884422' }); const d = await build(f), { dx } = P.planMode(P.normPlan(planForm(structuredClone(f))));
  const xs = obj(d, 'vagg_w11').d.filter((q) => q.m === 'wall').flatMap((q) => q.p.filter((v, i) => i % 3 === 0)).map((v) => v / 100 - dx); near(Math.min(...xs), 9.85, 'the wall upstairs beside the loft is plain towards the room');
});
test('the roof of a low part ends in the wall of a higher part beside it, and has its eaves everywhere else', async () => {
  const at = async (roof, upper = true) => { const f = { v: 2, use: true, bodies: [{ id: 'k1', floors: upper ? 2 : 1, ceiling: 2.4, roof: GABLE }, { id: 'k2', type: 'extension', floors: 1, ceiling: 2.4, roof: { pitch: 12, eaves: 0.5, ...roof } }],
    walls: [...ring(box(0, 0, 6, 8), 0), ...(upper ? ring(box(0, 0, 6, 8), 1) : []), ...ring(box(6, 0, 12, 8), 0).map((w) => ({ ...w, id: 'x' + w.id, body: 'k2' })).filter((w) => w.id !== 'xw03')], openings: [],
    rooms: [{ ...low, p: box(0, 0, 6, 8) }, ...(upper ? [high(box(0, 0, 6, 8))] : []), { id: 'side', name: 'Side', floor: 0, body: 'k2', p: box(6, 0, 12, 8) }] };
    const d = await build(f), { dx, dz } = P.planMode(P.normPlan(planForm(structuredClone(f)))), l = d.object.filter((o) => /^tak_(sadel|pulpet)_k2_/.test(o.n)).flatMap((o) => o.d).flatMap((q) => q.p), v = (i, o) => l.filter((_, n) => n % 3 === i).map((q) => q / 100 - o), X = v(0, dx), Z = v(2, dz); return [Math.min(...X), Math.max(...X), Math.min(...Z), Math.max(...Z)]; };
  for (const roof of [{ shape: 'shed', slope_dir: 270 }, { shape: 'gable', ridge: 'x' }]) {
    const a = await at(roof), b = await at(roof, false); near(a[0], 5.87, roof.shape + ' in the wall'); near(b[0], 5.35, roof.shape + ' with nothing above'); for (const q of [a, b]) { near(q[1], 12.65, 'the far side'); near(q[2], -0.65, 'one end'); near(q[3], 8.65, 'the other end'); }
  }
});
