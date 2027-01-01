import test from 'node:test';
import assert from 'node:assert/strict';
import { house } from './plan-ifc-house.mjs';
/* A wall that bends once on the way, as a gable does, in a file from another program: two walls that meet at the ridge, each with its windows and doors where they were. */
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
const F = '../custom_components/windowlit/www/windowlit/fn/', load = (n) => import(F + n + '.js');
const { read } = await load('plan-import-ifc'), { readHome } = await load('plan-import'), { leanOf } = await load('wall-top');
const GABLE = [[0, 0], [5, 0], [5, 2.4], [2.5, 4], [0, 2.4]], LEVEL = 'Walls with a top that bends were drawn with a level top ({n}): {a}.', ASIDE = 'Walls where the ridge was moved to the side of a window or a door ({n}): {a}.';
/** A file with walls of its own beside the usual two floors. draw(tools) uses front(name, ring, holes) for a wall drawn from the front: holes [kind, from, over the floor, width, height]. */
const file = (draw, unit = 'm') => new File([house('IFC4', unit, (o) => {
  const w = []; let y = 20; const wall = (name, at, body) => { const id = o.product('WALL', name, at, o.shape(o.rep(body))); w.push(id); return id; };
  const pierce = (id, at, holes) => { for (const [kind, x, z, a, h] of holes) { const p = o.place(at, x, 0, z), gap = o.product('OPENINGELEMENT', '', p, o.shape(o.rep(o.box(a, 0.3, h)))); o.rel('VOIDSELEMENT', id, gap); o.rel('FILLSELEMENT', gap, o.product(kind, kind, o.place(p, 0, 0, 0), null, null, o.n(h), o.n(a))); } };
  const front = (name, ring, holes = [], at = o.place(o.level, 0, y += 3, 0)) => { const line = o.add('POLYLINE', '(' + [...ring, ring[0]].map((q) => o.point(...q)) + ')'), side = o.add('AXIS2PLACEMENT3D', o.point(0, 0.1, 0), o.dir(0, -1, 0), o.dir(1, 0, 0));
    pierce(wall(name, at, o.add('EXTRUDEDAREASOLID', o.add('ARBITRARYCLOSEDPROFILEDEF', '.AREA.', null, line), side, o.dir(0, 0, 1), o.n(0.2))), at, holes); };
  draw({ ...o, wall, front, next: () => o.place(o.level, 0, y += 3, 0) }); if (w.length) o.rel('CONTAINEDINSPATIALSTRUCTURE', '(' + w + ')', o.storey);
})], 'a.ifc');
const near = (a, b, what = '', by = 0.002) => { [a, b] = [a, b].map((x) => [x].flat(3)); assert.equal(a.length, b.length, `${what} ${a} | ${b}`); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= by, `${what} ${a} | ${b}`)); };
const size = (w) => Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), leaning = (d) => d.walls.filter((w) => w.tops), said = (r, t) => r.left.find((x) => x[0] === t)?.[1];
/** Where an opening is in the world. */
const spot = (d, o) => { const w = d.walls.find((x) => x.id === o.wall), k = o.pos / size(w); return [w.a[0] + (w.b[0] - w.a[0]) * k, w.a[1] + (w.b[1] - w.a[1]) * k]; };
/** Along the gable, from its left end as it is drawn. */
const along = (d, o, side = [-0, 1]) => { const [x, z] = spot(d, o), A = leaning(d).flatMap((w) => [w.a, w.b]), first = A.sort((p, q) => p[0] * side[0] + p[1] * side[1] - q[0] * side[0] - q[1] * side[1])[0]; return (x - first[0]) * side[0] + (z - first[1]) * side[1]; };

for (const unit of ['m', 'mm', 'ft']) test(`a gable is two walls that meet at the ridge (${unit})`, async () => {
  const r = await read(file(({ front }) => front('Gable', GABLE), unit)), t = leaning(r.drawing); assert.equal(t.length, 2);
  near(t[0].b, t[1].a, 'they meet'); near(t.map(size), [2.5, 2.5], 'length'); near(t.map((w) => w.tops), [[2.4, 4], [4, 2.4]], 'heights', 0.01); near(t.map((w) => w.t), [0.2, 0.2], 'thickness');
  assert.equal(new Set(r.drawing.walls.map((w) => w.id)).size, r.drawing.walls.length); assert.equal(said(r, LEVEL), undefined); assert.equal(said(r, ASIDE), undefined);
});
test('a ridge that is not in the middle, ends that are not as high, and a wall that is lowest where it bends', async () => {
  const one = async (ring) => leaning((await read(file(({ front }) => front('Gable', ring)))).drawing);
  let t = await one([[0, 0], [6, 0], [6, 2.2], [1.5, 4.1], [0, 3]]); const flip = t[0].tops[0] < 2.5 ? t.map((w) => [size(w), [...w.tops].reverse()]).reverse() : t.map((w) => [size(w), w.tops]); near(flip, [1.5, 3, 4.1, 4.5, 4.1, 2.2], 'skew');
  t = await one([[0, 0], [4, 0], [4, 3], [2, 2.3], [0, 3]]); near(t.map((w) => w.tops), [[3, 2.3], [2.3, 3]], 'a valley');
});
test('a level wall that two leaning planes cut is a gable too', async () => {
  const r = await read(file(({ add, point, dir, box, wall, next }) => { const cut = (x) => (b) => add('BOOLEANCLIPPINGRESULT', '.DIFFERENCE.', b, add('HALFSPACESOLID', add('PLANE', add('AXIS2PLACEMENT3D', point(x < 0 ? 0 : 5, 0, 2.4), dir(x, 0, 1), dir(1, 0, -x))), '.F.')); wall('Cut', next(), cut(0.6)(cut(-0.6)(box(5, 0.2, 6)))); }));
  const t = leaning(r.drawing); near(t.map((w) => w.tops), [[2.4, 3.9], [3.9, 2.4]]); near(t.map(size), [2.5, 2.5]);
});
test('windows and doors stay where they are, each in its own part', async () => {
  const holes = [['DOOR', 0.3, 0, 0.9, 2.1], ['WINDOW', 1.4, 1, 0.8, 1.2], ['WINDOW', 3.2, 0.9, 1.2, 1.3], ['WINDOW', 2.8, 2.6, 0.5, 0.5]], r = await read(file(({ front }) => front('Gable', GABLE, holes))), d = r.drawing;
  const O = d.openings.filter((o) => d.walls.find((w) => w.id === o.wall).tops); assert.equal(O.length, 4); assert.equal(said(r, ASIDE), undefined); near(leaning(d).map((w) => w.tops), [[2.4, 4], [4, 2.4]]);
  const at = O.map((o) => along(d, o)), mid = holes.map((h) => h[1] + h[3] / 2), turned = Math.abs(at[0] - mid[0]) > 0.01; near(at, mid.map((v) => (turned ? 5 - v : v)), 'along the wall'); near(O.map((o) => [o.width, o.height, o.sill || 0]), holes.map((h) => [h[3], h[4], h[2]]), 'size');
  assert.equal(new Set(O.map((o) => o.wall)).size, 2); for (const o of O) { const w = d.walls.find((x) => x.id === o.wall); assert.ok(o.pos >= o.width / 2 && o.pos <= size(w) - o.width / 2, 'inside its part'); }
  const p = (await readHome(file(({ front }) => front('Gable', GABLE, holes)))).plan; for (const o of O) { const q = p.openings.find((x) => x.id === o.id); near([q.pos, q.width, q.height], [o.pos, o.width, o.height], 'and in the drawing', 0.005); }
});
test('a window under the ridge stays whole and in place: the walls meet beside it, as high as before, and the box says how far', async () => {
  const r = await read(file(({ front }) => front('Gable', GABLE, [['WINDOW', 1.9, 1, 1, 1.2]]))), d = r.drawing, t = leaning(d), O = d.openings.filter((o) => t.some((w) => w.id === o.wall)); assert.equal(O.length, 1);
  const mid = along(d, O[0]); near(Math.min(mid, 5 - mid), 2.4, 'in place'); near(O[0].width, 1); near([t[0].tops, t[1].tops], [2.4, 4, 4, 2.4]); near(t.map(size).sort(), [2.05, 2.95], 'beside it'); near(size(t[0]) + size(t[1]), 5);
  assert.deepEqual(said(r, ASIDE), { n: 1, a: 'Gable (45 cm)' }); assert.equal(said(r, LEVEL), undefined);
  const plan = (await readHome(file(({ front }) => front('Gable', GABLE, [['WINDOW', 1.9, 1, 1, 1.2]])))).plan, q = plan.openings.find((o) => o.id === O[0].id); near([q.pos, q.width, q.height, q.sill], [O[0].pos, 1, 1.2, 1], 'nothing is cut off it');
});
test('what cannot be two walls is as before: level, and said', async () => {
  const r = await read(file(({ front }) => { front('Two bends', [[0, 0], [5, 0], [5, 2.4], [3, 3.2], [2, 3.2], [0, 2.4]]); front('From the floor', [[0, 0], [5, 0], [2.5, 2]]); front('All glass', GABLE, [['WINDOW', 0.1, 0.4, 4.8, 1.9]]); front('Tall glass', GABLE, [['WINDOW', 1.5, 0.4, 2, 2.9]]); }));
  assert.equal(leaning(r.drawing).length, 0); const { n, a } = said(r, LEVEL); assert.equal(n, 4); for (const s of ['Two bends', 'From the floor', 'All glass', 'Tall glass']) assert.ok(a.includes(s)); assert.equal(r.drawing.walls.length, 14); assert.equal(said(r, ASIDE), undefined);
});
test('under a roof that slopes the wall stays one, and nothing is said', async () => {
  const r = await read(file((o) => { o.front('Gable', GABLE, [['WINDOW', 1.9, 1, 1, 1.2]]); const roof = o.product('ROOF', 'Roof', o.place(o.level, 0, 0, 6), null, null, '.GABLE_ROOF.'); o.rel('CONTAINEDINSPATIALSTRUCTURE', '(' + roof + ')', o.storey); }));
  assert.equal(r.drawing.bodies[0].roof?.shape, 'gable'); assert.equal(leaning(r.drawing).length, 0); assert.equal(r.drawing.walls.length, 11); assert.equal(said(r, LEVEL), undefined); assert.equal(said(r, ASIDE), undefined);
});
test('a house with two gables: the eaves are as low as its sides and the ridge as high as in the file', async () => {
  const f = file((o) => {   // a floor of its own on top, where nothing but the walls says how high it is
    const level = o.place(null, 0, 0, 6), top = o.product('BUILDINGSTOREY', 'Top', level, null, null, '.ELEMENT.', o.n(6)), W = [], ends = (x, name) => { const line = o.add('POLYLINE', '(' + [...GABLE, GABLE[0]].map((q) => o.point(...q)) + ')'), side = o.add('AXIS2PLACEMENT3D', o.point(0, 0.1, 0), o.dir(0, -1, 0), o.dir(1, 0, 0));
      W.push(o.product('WALL', name, o.place(level, x, 0, 0, o.dir(0, 1, 0)), o.shape(o.rep(o.add('EXTRUDEDAREASOLID', o.add('ARBITRARYCLOSEDPROFILEDEF', '.AREA.', null, line), side, o.dir(0, 0, 1), o.n(0.2)))))); };
    ends(0, 'West'); ends(7, 'East'); for (const y of [0, 5]) W.push(o.product('WALL', 'Side', o.place(level, 0, y, 0), o.shape(o.rep(o.box(7, 0.2, 2.4))))); W.push(o.product('SPACE', 'Loft', level, o.shape(o.rep(o.box(7, 5, 2.4, 3.5, 2.5))), "'Loft'", '.ELEMENT.'));
    o.rel('CONTAINEDINSPATIALSTRUCTURE', '(' + W + ')', top);
  }), r = await readHome(f), p = r.plan, L = leanOf(p), up = p.wallList.filter((w) => w.storey === 2); assert.equal(up.length, 6);
  for (const w of up) { const top = [0, 0.25, 0.5, 0.75, 1].map((s) => L.top(w, size(w) * s) ?? 2.4); near(top, w.tops ? [0, 0.25, 0.5, 0.75, 1].map((s) => w.tops[0] + (w.tops[1] - w.tops[0]) * s) : [2.4, 2.4, 2.4, 2.4, 2.4], w.id, 0.02); }
  const room = p.room.find((x) => x.nameLabel === 'Loft' || x.storey === 2), high = L.rooms.get(room.id); near([high.low, high.high], [2.4, 4], 'the ceiling of the room', 0.02);
});
