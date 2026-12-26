/* The colour of a floor, another floor in part of a room with a strip between, and the sides of a wall towards the rooms: kept in the file, built in the house, and changed in the drawing tool. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/';
const P = await import(F + 'planbuild.js'), { planForm, planToStorage } = await import(F + 'planbuild-format.js'), { textureName } = await import(F + 'material-names.js'), { floorTop } = await import(F + 'room-at.js');
const M = await import(F + 'drawer-materials.js'), S = await import(F + 'drawer-surfaces.js'), B = await import(F + 'surface-build.js'), { slide, lineOf } = await import(F + 'wall-slide.js'), { check } = await import(F + 'plan-check.js'), { wallSurfaces } = await import(F + 'wall-surfaces.js');
const { default: planner } = await import(F + 'drawer.js');

const sq = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], copy = (v) => JSON.parse(JSON.stringify(v));
// two rooms of 4 x 5 m beside each other, a window in the north wall and a door between the rooms
const file = (change = () => {}) => { const p = { v: 2, use: true, name: 'T', bodies: [{ id: 'k1', floors: 1, ceiling: 2.4, base: 0, roof: { shape: 'gable', pitch: 27, ridge: 'x', eaves: 0.3 } }],
  walls: [['n', [0, 0], [8, 0]], ['e', [8, 0], [8, 5]], ['s', [8, 5], [0, 5]], ['w', [0, 5], [0, 0]], ['mid', [4, 0], [4, 5]]].map(([id, a, b]) => ({ id, a, b, t: 0.2, floor: 0 })),
  rooms: [{ id: 'a', name: 'A', floor: 0, p: sq(0, 0, 4, 5) }, { id: 'b', name: 'B', floor: 0, p: sq(4, 0, 4, 5) }],
  openings: [{ id: 'o', wall: 'n', type: 'window', pos: 2, width: 1.2, sill: 0.9, height: 1.2 }, { id: 'd', wall: 'mid', type: 'door', pos: 2.5, width: 0.9, height: 2.05 }] }; change(p, Object.fromEntries([...p.walls, ...p.rooms].map((x) => [x.id, x]))); return p; };
const build = (p) => P.buildHouseEverything(planForm(copy(p))), obj = (d, n) => d.object.find((o) => o.n === n), kept = (p) => copy(planToStorage(planForm(copy(p))));
const tri = (d) => Array.from({ length: d.i.length / 3 }, (_, k) => d.i.slice(3 * k, 3 * k + 3).map((v) => d.p.slice(3 * v, 3 * v + 3)));
const cross = ([a, b, c]) => { const u = b.map((v, i) => v - a[i]), v = c.map((x, i) => x - a[i]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
/** Square metres of a part at the height y, or facing along an axis at a place. */
const area = (d, axis, at) => tri(d).filter((t) => t.every((q) => Math.abs(q[axis] - at) < 0.05)).reduce((s, t) => s + Math.hypot(...cross(t)) / 2, 0) / 1e4;
const range = (d, axis) => { const l = d.p.filter((_, i) => i % 3 === axis); return [Math.min(...l), Math.max(...l)]; };
const near = (a, b, e = 0.01, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} is not ${b}`);
const L = { p: [[0, 2], [2, 2], [2, 1], [4, 1], [4, 5], [0, 5]], material: 'slate', trim: { w: 0.04, color: '#cfb595' } };

test('a drawing without any of it is built and saved as before', async () => {
  for (const n of ['villa-1-storey', 'villa-2-storeys', 'apartment']) {
    let p; try { p = JSON.parse(readFileSync(new URL(W + `demo_homes/${n}.json`, import.meta.url), 'utf8')); } catch { continue; }
    const plan = planForm(p); assert.equal(JSON.stringify(plan).match(/floor_colour|"floors"|"inside"/), null, n); const d = await P.buildHouseEverything(p); assert.ok(!d.object.some((o) => /^yta_/.test(o.n) || o.d.some((q) => q.strip)), n);
  }
  const d = await build(file()); assert.deepEqual(obj(d, 'golv_a').d.length, 1); assert.equal(obj(d, 'golv_a').d[0].m, 'floor'); assert.equal(obj(d, 'golv_a').d[0].p.length, 24);
});

test('what is chosen is in the saved file and comes back the same', () => {
  const p = file((q, x) => { x.a.floor_color = '#7A3029'; x.b.floors = [{ ...copy(L), p: L.p.map(([a, b]) => [a + 4, b]) }, { p: sq(5, 3, 1, 1), color: '#cfb595' }]; x.mid.inside = [{ room: 'a', color: '#D3CABC' }, { room: 'b', panel: 0.1, from: 0.1, to: 1.2 }]; });
  const one = kept(p), two = kept(one), of = (l, id) => l.find((x) => x.id === id); assert.deepEqual(one, two);
  assert.equal(of(one.rooms, 'a').floor_color, '#7a3029'); assert.deepEqual(of(one.rooms, 'b').floors, [{ p: L.p.map(([a, b]) => [a + 4, b]), material: 'slate', trim: { w: 0.04, color: '#cfb595' } }, { p: sq(5, 3, 1, 1), color: '#cfb595' }]);
  assert.deepEqual(of(one.walls, 'mid').inside, [{ room: 'a', color: '#d3cabc' }, { room: 'b', panel: 0.1, from: 0.1, to: 1.2 }]);
  for (const [k, id] of [['rooms', 'a'], ['rooms', 'b'], ['walls', 'mid']]) assert.ok(!('floor_colour' in of(one[k], id)) && one.v === 2);
  assert.equal(kept({ ...file((q, x) => { x.a.floor_color = '#7a3029'; }), bodies: undefined }).v, 2, 'the old file has no place for it');
});

test('what is not a colour, a floor or a room is left out', () => {
  const p = file((q, x) => { x.a.floor_color = 'red'; x.b.floors = [null, 5, { p: [[4, 0], [5, 0]] }, { p: sq(4, 0, 0.05, 0.05) }, { p: sq(4, 0, 1, 1), material: 'gold', color: 'url(x)', trim: { w: 9 } }]; x.mid.inside = [{ room: 'gone', color: '#d3cabc' }, { room: 'a' }, { room: 'a', panel: 'x' }, { room: 'b', color: '#123456', from: 2, to: 1 }]; x.n.inside = 7; });
  const plan = planForm(p), r = plan.room; assert.ok(!('floor_colour' in r[0])); assert.deepEqual(r[1].floors, [{ p: sq(4, 0, 1, 1), trim: { b: 0.3, colour: '#cfb595' } }]); assert.ok(plan.wallList.every((w) => !('inside' in w)));
});

test('a floor with a colour of its own is the same floor in another colour', async () => {
  for (const [mat, texture] of [[undefined, 'floor'], ['tile', 'floor_tile'], ['slate', 'floor_slate'], ['concrete', 'concrete'], ['carpet', 'golv_matta']]) {
    const before = obj(await build(file((q, x) => { if (mat) x.a.floor_material = mat; })), 'golv_a'), d = await build(file((q, x) => { if (mat) x.a.floor_material = mat; x.a.floor_color = '#7a3029'; })), o = obj(d, 'golv_a');
    assert.deepEqual(o.d.map(({ p, i }) => ({ p, i })), before.d.map(({ p, i }) => ({ p, i }))); assert.equal(d.material[o.d[0].m].c, '#7a3029'); assert.equal(textureName(o.d[0].m), texture);
  }
});

test('another floor in part of a room: nothing overlaps, nothing is open, and the strip lies on the line between them', async () => {
  const o = obj(await build(file((q, x) => { x.a.floors = [copy(L)]; })), 'golv_a'), [rest, part, strip] = o.d, x0 = range(rest, 0)[0], z0 = range(rest, 2)[0], top = range(rest, 1)[1];
  assert.deepEqual([rest.m, part.m, strip.m, strip.strip], ['floor', 'floor_slate', 'fm_cfb595', true]);
  near(area(part, 1, top), 14, 0.001); near(area(rest, 1, top), 6, 0.001); assert.equal(range(part, 1)[1], top);
  // 2 m, 1 m and 2 m of strip, 4 cm wide, cut askew in the corners
  near(area(strip, 1, range(strip, 1)[1]), 5 * 0.04, 0.0005); near(range(strip, 1)[1], top + 0.5, 0.001);
  near(range(strip, 0)[0], x0); near(range(strip, 0)[1], x0 + 400); near(range(strip, 2)[0], z0 + 98); near(range(strip, 2)[1], z0 + 202);
  // each edge of the top is shared by two triangles, or lies along the outline of the room
  const edges = new Map(), key = (q) => q.map((v) => v.toFixed(2)).join(); for (const t of [...tri(rest), ...tri(part)].filter((t) => t.every((q) => q[1] === top))) t.forEach((q, i) => { const k = [key(q), key(t[(i + 1) % 3])].sort().join('|'); edges.set(k, [...(edges.get(k) || []), [q, t[(i + 1) % 3]]]); });
  for (const [k, l] of edges) if (l.length !== 2) { const [[a, b]] = l; assert.ok(l.length === 1 && [[0, x0], [0, x0 + 400], [2, z0], [2, z0 + 500]].some(([i, v]) => Math.abs(a[i] - v) < 0.02 && Math.abs(b[i] - v) < 0.02), k); }
});

test('things stand on the floor, not on the strip', async () => { const d = await build(file((q, x) => { x.a.floors = [copy(L)]; })); assert.equal(floorTop(d, d.room[0]), 0.04); });

test('a part that is turned, that reaches outside or that covers the whole room', async () => {
  for (const [p, size, strip] of [[[...L.p].reverse(), 14, 0.2], [sq(2, -3, 9, 20), 10, 0.2], [sq(-1, -1, 20, 20), 20, 0], [sq(20, 20, 2, 2), 0, 0], [[[2, 1], [3, 2.5], [2, 4], [1, 2.5]], 3, null], [[[1, 1], [1, 1], [3, 1], [3, 3], [1, 3]], 4, 0.32]]) {
    const o = obj(await build(file((q, x) => { x.a.floors = [{ ...copy(L), p }]; })), 'golv_a'), top = range(o.d[0], 1)[1], of = (f) => o.d.filter(f).reduce((s, d) => s + area(d, 1, d.strip ? top + 0.5 : top), 0);
    near(of((d) => d.m === 'floor_slate'), size, 0.002, JSON.stringify(p)); near(of((d) => !d.strip), 20, 0.002); if (strip != null) near(of((d) => d.strip), strip, 0.002); for (const d of o.d) assert.ok(d.p.every(Number.isFinite) && d.i.every((i) => i < d.p.length / 3));
  }
});

test('the last of two floors that lie on each other is on top, and both keep their strip', async () => {
  const d = await build(file((q, x) => { x.a.floors = [copy(L), { p: sq(1, 1, 2, 2), color: '#112233' }]; })), o = obj(d, 'golv_a'), top = range(o.d[0], 1)[1]; near(area(o.d.find((q) => q.m === 'fm_112233__floor'), 1, top), 4, 0.001); near(o.d.filter((q) => !q.strip).reduce((s, q) => s + area(q, 1, top), 0), 20, 0.002);
});

test('the side of a wall towards a room has its colour there and nowhere else', async () => {
  const before = await build(file()), d = await build(file((q, x) => { x.mid.inside = [{ room: 'b', color: '#d3cabc' }]; x.n.inside = [{ room: 'a', color: '#2d2f36' }]; }));
  const mid = obj(d, 'yta_mid'), n = obj(d, 'yta_n'), wall = obj(before, 'vagg_mid').d.flatMap((q) => q.p.filter((_, i) => i % 3 === 0)), x1 = Math.max(...wall), z = Math.max(...obj(before, 'vagg_n').d.flatMap((q) => q.p.filter((_, i) => i % 3 === 2)));
  assert.deepEqual(d.object.filter((o) => !/^yta_/.test(o.n)), before.object, 'the rest of the house is as it was'); assert.ok(d.groups.wall.includes('yta_mid')); assert.equal(textureName(mid.d[0].m), 'wall'); assert.equal(d.material[mid.d[0].m].c, '#d3cabc');
  near(range(mid.d[0], 0)[1], x1 + 0.3); assert.ok(range(mid.d[0], 0)[0] >= x1 - 0.01, 'only on its own side');
  near(area(mid.d[0], 0, x1 + 0.3), 5 * 2.4 - 0.9 * 2.05, 0.02, 'the door is open'); near(area(n.d[0], 2, z + 0.3), 4 * 2.4 - 1.2 * 1.2, 0.02, 'half the wall, without the window');
  assert.equal(wallSurfaces(d).length, wallSurfaces(before).length, 'furniture finds the same walls');
});

test('part of the height, and boards with a groove between them', async () => {
  const d = await build(file((q, x) => { x.mid.inside = [{ room: 'a', color: '#d3cabc' }, { room: 'a', color: '#2d2f36', from: 0.8, to: 1 }]; x.w.inside = [{ room: 'a', panel: 0.1, from: 0.1, to: 1.1 }]; })), mid = obj(d, 'yta_mid'), w = obj(d, 'yta_w');
  const band = mid.d.find((q) => q.m === 'fm_2d2f36__wall'), rest = mid.d.find((q) => q.m === 'fm_d3cabc__wall'); assert.deepEqual(range(band, 1), [80, 100]); const x = range(band, 0)[0]; near(area(band, 0, x) + area(rest, 0, x), 5 * 2.4 - 0.9 * 2.05, 0.02, 'they do not lie on each other');
  const [groove, board] = [w.d.find((q) => !q.m.includes('__')), w.d.find((q) => q.m.includes('__'))]; assert.equal(d.material[groove.m].c, '#aaa6a0'); assert.deepEqual(range(board, 1), [10, 110]);
  const at = [...new Set(tri(groove).flat().map((q) => Math.round(q[2] * 10) / 10))].sort((a, b) => a - b); assert.equal(at.length, 2 * 48); near(at[1] - at[0], 0.6, 0.11); near(at[2] - at[0], 10, 0.11);
  const [z0, z1] = [10, 490], first = at[0] + 0.3, z = range(obj(d, 'golv_a').d[0], 2)[0]; near(first - z - z0, z + z1 - (at.at(-1) - 0.3), 0.11, 'the outermost boards are equally wide');
  assert.deepEqual(B.boards(0, 5, 10), []); for (const l of [10, 14.9, 95, 100, 101]) { const g = B.boards(0, l, 10); assert.ok(g[0] >= 5 && l - g.at(-1) >= 5 && g[0] <= 10, String(l)); }
});

test('upstairs, in an apartment, on a balcony and in a house from a model', async () => {
  const d = await build(file((q, x) => { q.bodies[0].floors = 2; for (const l of [q.walls, q.rooms]) for (const o of copy(l)) l.push({ ...o, id: o.id + '2', floor: 1 }); q.walls.find((w) => w.id === 'mid2').inside = [{ room: 'a2', color: '#d3cabc' }, { room: 'a', color: '#ff0000' }]; q.rooms.find((r) => r.id === 'a2').floors = [copy(L)]; }));
  assert.ok(d.groups.roof.includes('yta_mid2')); assert.deepEqual(obj(d, 'yta_mid2').d.map((q) => q.m), ['fm_d3cabc__wall']); assert.deepEqual(range(obj(d, 'yta_mid2').d[0], 1), [270, 510]); assert.equal(range(obj(d, 'golv_a2').d[0], 1)[0], 244);
  const flat = await build(file((q, x) => { q.building = { type: 'apartment', floor: 2 }; x.a.floors = [copy(L)]; x.mid.inside = [{ room: 'a', color: '#d3cabc' }]; })); assert.ok(obj(flat, 'yta_mid') && obj(flat, 'golv_a').d.length === 3);
  const out = await build(file((q, x) => { x.a.type = 'balcony'; x.a.floor_color = '#7a3029'; x.a.floors = [copy(L)]; })); assert.deepEqual(obj(out, 'golv_a').d.map((q) => q.m), ['concrete']);
});

test('the corners of a part follow when the wall is pulled, when the corner is moved, and when the drawing changes its unit', () => {
  const plan = planForm(file((q, x) => { x.a.floors = [{ p: [[0, 2], [4, 2], [4, 5], [0, 5]] }]; })), line = lineOf(plan.wallList, 'mid'), r = slide(line, line.n[0] > 0 ? 0.5 : -0.5, plan.wallList, plan.room, plan.openings);
  assert.deepEqual(r.rooms[0].floors[0].p, [[0, 2], [4.5, 2], [4.5, 5], [0, 5]]); assert.deepEqual(plan.room[0].floors[0].p[1], [4, 2]);
  const c = check({ ...file((q, x) => { x.a.floors = [{ p: sq(1, 1, 2, 2), material: 'tiles' }]; x.mid.inside = [{ room: 'the room', color: '#d3cabc' }]; x.a.id = 'the room'; for (const w of q.walls) for (const k of ['a', 'b']) w[k] = w[k].map((v) => v * 100); for (const o of q.rooms) { o.p = o.p.map((p) => p.map((v) => v * 100)); for (const f of o.floors || []) f.p = f.p.map((p) => p.map((v) => v * 100)); } }) });
  assert.deepEqual(c.wrong, []); assert.deepEqual(c.plan.room[0].floors, [{ p: sq(1, 1, 2, 2), mat: 'tile' }]); assert.deepEqual(c.plan.wallList.find((w) => w.id === 'mid').inside, [{ room: c.plan.room[0].id, colour: '#d3cabc' }]);
});

/** The drawing tool with a drawing in its hand and a page that is only noted. */
function hand(plan) {
  const said = []; return Object.assign(Object.create(planner), { said, _mat: M, k: { _hass: { areas: {}, states: {} } }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, plan: planForm(plan), hist: [], forward: [], fieldBack: [], fieldAgain: [], cameWith: {}, departure: new Set(), folds: {}, chain: null, roomP: null, selected: null, facadePick: null, floorPart: null, storey: 0, krMode: 'house', tools: 'choose', view: { s: 40, cx: 0, cz: 0 },
    draw() {}, drawSide() {}, updTools() {}, updStorey() {}, updHouse() {}, ulCancel() {}, ul: () => true, krPoint: () => false, notify(t) { if (t) said.push(t); }, modeKey(t) { said.push(t); }, modeEl: {} });
}
const field = (what, value) => ({ dataset: { fasc: what }, value, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute() {} });

test('another floor is drawn in a room by tapping its corners, and undone in one step', () => {
  const m = hand(file()); m.selected = { type: 'room', id: 'a' }; assert.equal(m.finishKind(), ''); M.facadeClick(m, 'floor:new'); assert.deepEqual([m.tools, m.floorPart, m.finishKind()], ['room', 'a', 'Cancel']);
  for (const p of [[0, 2], [4, 2], [4, 5]]) m.point({ p }); assert.equal(m.finishKind(), 'Close the area'); assert.match(m.said.at(-1), /Tap the first corner to close/); m.point({ p: [0, 5] }); m.point({ p: [0, 2] });
  assert.equal(m.plan.room.length, 2, 'no new room'); assert.equal(m.plan.wallList.length, 5, 'no new walls'); assert.deepEqual(m.plan.room[0].floors, [{ p: [[0, 2], [4, 2], [4, 5], [0, 5]], mat: 'tile', trim: { b: 0.04, colour: '#cfb595' } }]);
  assert.deepEqual([m.tools, m.floorPart, m.selected], ['choose', null, { type: 'room', id: 'a' }]); m.undo(); assert.ok(!m.plan.room[0].floors);
  m.selected = { type: 'room', id: 'a' }; M.facadeClick(m, 'floor:new'); m.point({ p: [0, 2] }); m.finish(); assert.deepEqual([m.floorPart, m.roomP, m.tools], [null, null, 'choose'], 'Cancel'); M.facadeClick(m, 'floor:new'); m.chooseTools('room'); assert.equal(m.floorPart, null, 'another tool ends it');
});

test('every field changes the drawing, says so, and refuses what is not possible', () => {
  const m = hand(file((q, x) => { x.a.floors = [copy(L)]; })), r = m.plan.room[0], w = m.plan.wallList.find((x) => x.id === 'mid'), put = (what, v) => { const f = field(what, v), n = m.hist.length; M.facadeColour(m, v, f); return f.attrs['aria-invalid'] === 'true' ? 'no' : m.hist.length - n; };
  m.selected = { type: 'room', id: 'a' }; assert.equal(put('floor:colour', '#7A3029'), 1); assert.equal(r.floor_colour, '#7a3029'); assert.equal(put('part:0:mat', 'parquet'), 1); assert.ok(!r.floors[0].mat); assert.equal(put('part:0:colour', '#112233'), 1); assert.equal(put('part:0:stripcolour', '#445566'), 1);
  assert.equal(put('part:0:strip', '3,5'), 1); assert.deepEqual(r.floors[0].trim, { b: 0.035, colour: '#445566' }); for (const v of ['x', '', '-1', '31', '0.2']) assert.equal(put('part:0:strip', v), 'no', v); assert.equal(put('part:0:strip', '0'), 1); assert.ok(!r.floors[0].trim);
  assert.equal(put('part:0:corners', '0; 2\n4; 2\n4; 5,004\n0; 5'), 1); assert.deepEqual(r.floors[0].p, [[0, 2], [4, 2], [4, 5], [0, 5]]); for (const v of ['0; 2\n4; 2', 'x', '0;0\n0;0\n0;0']) assert.equal(put('part:0:corners', v), 'no', v);
  M.facadeClick(m, 'part:0:usual'); assert.deepEqual(r.floors, [{ p: [[0, 2], [4, 2], [4, 5], [0, 5]] }]); M.facadeClick(m, 'part:0:away'); assert.ok(!('floors' in r)); M.facadeClick(m, 'floor:usual'); assert.ok(!('floor_colour' in r));
  m.selected = { type: 'wall', id: 'mid' }; M.facadeClick(m, 'side:new:b'); assert.deepEqual(w.inside, [{ room: 'b', colour: '#f6f1e8' }]); assert.equal(put('side:0:kind', 'panel'), 1); assert.equal(put('side:0:board', '12'), 1); assert.equal(put('side:0:board', '2'), 'no'); assert.equal(put('side:0:from', '0,8'), 1); assert.equal(put('side:0:to', '0.5'), 'no'); assert.equal(put('side:0:to', '1.2'), 1);
  assert.deepEqual(w.inside, [{ room: 'b', colour: '#f6f1e8', panel: 0.12, from: 0.8, to: 1.2 }]); assert.equal(put('side:0:to', ''), 1); assert.equal(put('side:0:kind', 'paint'), 1); assert.deepEqual(w.inside, [{ room: 'b', colour: '#f6f1e8', from: 0.8 }]);
  assert.equal(w.facade, undefined, 'the facade is not touched'); M.facadeClick(m, 'side:0:away'); assert.ok(!('inside' in w)); assert.ok(m.said.every((s) => typeof s === 'string' && s && !/[{}]|undefined|NaN/.test(s)), m.said.join(' / '));
});

test('a corner that is moved takes the part with it, and a room that is removed takes its side of the wall', () => {
  const m = hand(file((q, x) => { x.a.floors = [{ p: [[0, 2], [4, 2], [4, 5], [0, 5]] }]; x.mid.inside = [{ room: 'b', color: '#d3cabc' }]; })); m.relocatePoint([4, 5], [4, 6]); assert.deepEqual(m.plan.room[0].floors[0].p, [[0, 2], [4, 2], [4, 6], [0, 5]]);
  m.plan.room = m.plan.room.filter((r) => r.id !== 'b'); m.addRoom(sq(4, 0, 4, 5)); assert.ok(!m.plan.wallList.some((w) => w.inside), 'the next room starts afresh');
});

test('all fields have a name and are 44 px, and the panel only offers what the wall and the room have', () => {
  const m = hand(file((q, x) => { x.a.floor_color = '#7a3029'; x.a.floors = [copy(L), { p: sq(0, 0, 1, 1), color: '#112233' }]; x.mid.inside = [{ room: 'a', color: '#d3cabc' }, { room: 'b', panel: 0.1 }, { room: 'b', color: '#2d2f36', from: 0.8, to: 1 }]; x.a.name = 'A "<b>'; })), [a, b] = m.plan.room, w = (id) => m.plan.wallList.find((x) => x.id === id);
  const pages = [M.matRoom(a, m.plan.room), M.matRoom(a, m.plan.room, true), M.facadePanel(m, w('mid')), M.facadePanel(m, w('n'))];
  for (const h of pages) {
    const ids = [...h.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]); assert.equal(new Set(ids).size, ids.length, 'one of each id'); assert.doesNotMatch(h, /<b>[^<]*<b>|undefined|NaN|\{[a-z]\}/);
    for (const [, tag, attrs] of h.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) { const id = / id="([^"]+)"/.exec(attrs)?.[1]; assert.match(h, new RegExp(`<label for="${id}">[^<]+<${tag}`), id); if (/type="color"/.test(attrs)) assert.match(attrs, /min-height:44px/, id); }
    for (const [, attrs, text] of h.matchAll(/<button\b([^>]*)>(.*?)<\/button>/g)) assert.ok(/aria-label="[^"]+"/.test(attrs) || text.replace(/<[^>]*>/g, '').trim(), attrs); for (const [, attrs] of h.matchAll(/<button\b([^>]*)>/g)) assert.match(attrs, /class="rtk/);
  }
  assert.match(readFileSync(new URL(F + 'drawer.js', import.meta.url), 'utf8'), /\.rtdlg button[^{]*,\s*\.rtdlg select[^{]*,\s*\.rtdlg input[^{]*\{[^}]*min-height:44px|\.rtdlg (?:button|select|input)[^{]*\{[^}]*min-height:44px/);
  assert.match(pages[2], /data-fas="side:new:a"/); assert.match(pages[3], /data-fas="side:new:b"/); assert.match(pages[0], /data-fas="floor:new"/); assert.match(pages[1], /data-fas="floor:stop"/); assert.deepEqual(S.roomsBeside(m.plan, w('w')).map((r) => r.id), ['a']);
  assert.equal(S.floorHtml({ ...b, type: 'balcony' }), ''); m.facadePick = new Set(); assert.doesNotMatch(M.facadePanel(m), /side:/);
});

test('the preview and the drawing from above show them', () => {
  const m = hand(file((q, x) => { x.a.floor_color = '#7a3029'; x.b.floors = [{ p: sq(5, 1, 2, 2), material: 'slate', trim: { w: 0.04 } }]; x.mid.inside = [{ room: 'a', color: '#d3cabc' }]; })), made = [];
  class G { constructor() { this.position = {}; this.i = []; } setAttribute(n, a) { this[n] = a; } setIndex(i) { this.i = i; } toNonIndexed() { return this; } dispose() {} computeVertexNormals() {} }
  const THREE = { BufferGeometry: G, Float32BufferAttribute: class { constructor(a) { this.array = a; } }, Mesh: class { constructor(g, t) { this.g = g; this.t = t; this.position = {}; } }, MeshLambertMaterial: class { constructor(o) { Object.assign(this, o); } }, DoubleSide: 2 };
  m.r3 = { mat: {} }; S.preview(m, THREE, { add: (x) => made.push(x) }, m.plan.room, m.plan.wallList, 2.7); assert.deepEqual(made.map((x) => x.t.color).sort(), ['#2e2b2a', '#7a3029', '#cfb595', '#d3cabc', '#dcbd90']); assert.ok(made.every((x) => x.g.position.array.every(Number.isFinite)));
  const ops = [], x = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ops.push(k)), set: (t, k, v) => { ops.push(k + v); t[k] = v; return true; } }); m.toSk = (q) => q; S.drawFloors(m, x, m.plan.room[1]); assert.ok(ops.includes('fillStyle#2e2b2a') && ops.at(-1) === 'restore');
});
