/* The wall view: which wall it is, also a slanted one, what hangs there, and how a thing is moved along it, up and down. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.requestAnimationFrame ??= () => 0; globalThis.cancelAnimationFrame ??= () => {};
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), kit = await import(W + 'fn/kit.js'); await kit.types(json);
const { TYPES, buildObject } = kit, { default: furnish } = await import(W + 'fn/furnish-module.js'), { WallView, gaps } = await import(W + 'fn/wall-view.js');
const { onWall, reach, roomWalls, wallHit, wallOf, wallSurfaces } = await import(W + 'fn/wall-surfaces.js'), { hangsAt } = await import(W + 'fn/wall-items.js'), { roomAt } = await import(W + 'fn/room-at.js');
const near = (a, b, why, e = 0.02) => assert.ok(Math.abs(a - b) <= e, `${why || ''} ${a} should be ${b}`);

/* A wall from a to b, 10 cm thick, as the house has it: a box with its corners in centimetres. */
const slab = (n, a, b, y1 = 0, y2 = 2.5) => {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), o = [((b[1] - a[1]) / L) * 0.05, (-(b[0] - a[0]) / L) * 0.05], P = [[a[0] + o[0], a[1] + o[1]], [b[0] + o[0], b[1] + o[1]], [b[0] - o[0], b[1] - o[1]], [a[0] - o[0], a[1] - o[1]]];
  const p = [y1, y2].flatMap((y) => P.flatMap(([x, z]) => [x * 100, y * 100, z * 100])), i = [0, 1, 2, 3].flatMap((k) => { const l = (k + 1) % 4; return [k, l, l + 4, k, l + 4, k + 4]; }); return { n, d: [{ m: 'white', p, i }] };
};
/* A room with five walls, one of them slanted, and a second room behind the wall x = 5. */
const P1 = [[0, 0], [5, 0], [5, 4], [2, 4], [0, 2]], P2 = [[5, 0], [9, 0], [9, 4], [5, 4]];
const ROOMS = [{ id: 'hall', nameLabel: 'Hall', box: [0, 0, 5, 4], poly: P1 }, { id: 'study', nameLabel: 'Study', box: [5, 0, 9, 4], poly: P2 }];
const LINES = [[[0, 0], [5, 0]], [[5, 0], [9, 0]], [[5, 0], [5, 4]], [[5, 4], [2, 4]], [[2, 4], [0, 2]], [[0, 2], [0, 0]], [[9, 0], [9, 4]], [[9, 4], [5, 4]]];
const house = (things = {}) => ({ ceilHeight: 2.5, room: ROOMS, furnishings: {}, groups: { roof: [], wall: LINES.map((_, i) => 'vagg_' + i) }, material: {}, object: [...LINES.map(([a, b], i) => slab('vagg_' + i, a, b)), ...Object.entries(things).map(([id, f]) => buildObject(id, f).o)] });
const item = (type, x, z, y, aimDir = 0, more = {}) => ({ type, nameLabel: type, x, z, y, aimDir, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ...more });
const slanted = (V) => Math.abs(V.n[0]) > 0.5 && Math.abs(V.n[1]) > 0.5;

/* The furnishing tool with a made-up card, and the wall view without its drawing. */
function edit(layer = {}, locked = []) {
  const d = house(layer), floor = new THREE.Mesh(new THREE.BoxGeometry(30, 0.02, 30), new THREE.MeshBasicMaterial()); floor.name = 'golv_hall'; floor.position.set(4, -0.01, 2); floor.updateMatrixWorld(true); const said = [], written = [];
  const objB = new Map(d.object.map((o) => [o.n, new THREE.Box3().setFromArray(o.d.flatMap((q) => Array.from(q.p, (v) => v / 100)))]));
  const k = { _pickGoal: [floor], _meshPerName: {}, _floorY: 0, _data: d, _roomAt: (x, z, y) => roomAt(ROOMS, x, z, { y }), _isLast: (t, id) => locked.includes(id), _collisionText: () => '', _collisionStart() {}, _objBox: () => objB, _plotItem: () => null, _isItems: (n) => objB.has(n) && !/^vagg/.test(n), _itemsName: (n) => layer[n]?.nameLabel || n, _drawNow() {}, _finShow() {}, _storey: null, _e: 0,
    shadowRoot: { activeElement: null }, _controls: { target: new THREE.Vector3(2.5, 0, 2) }, _cam: { position: new THREE.Vector3(2.5, 6, 8) } };
  const m = Object.assign(Object.create(furnish), { k, turnedOn: true, draft: null, saving: false, catalog: {}, layer: () => layer, notify(t) { said.push(t); }, draw() {}, rebuild: async () => {}, undoBars() {}, held: new WeakMap(), furnish: { begin() {}, iBarsFocus: () => false },
    showRatio() { const u = this.draft; this.ratio = this.buildRatio(u, null); }, clearRatio() {} });
  m.write = async (change) => { written.push(1); change(layer); };
  const v = Object.assign(Object.create(WallView.prototype), { m, k, turnedOn: true, free: false, pts: new WeakMap(), lifts: new WeakMap(), el: { querySelector: () => null, contains: () => false, hidden: true }, outline() {}, reveal() {}, put() {}, fit() {} });
  v.draw = function () {
    const u = m.draft; if (!u || !m.ratio) return; const B = this.drawer(), V = this.wall = this.chooseWall(B.getCenter(new THREE.Vector3()), B.min.y), H = this.held(m.ratio, V), G = this.neighbours(V); this.now = { V, H, things: G, floor: this.floorAt(V), lift: !m.last() && this.canLift(u, H, G, this.floorAt(V)) }; this.edges = gaps(V, H, G);
  };
  v.measures = function (H) { this.now.H = H; };
  return { m, v, k, layer, said, written, open(id) { m.openUp(id); v.draw(); return m.draft; } };
}
/* Drags the thing in the hand: 100 pixels are a metre. */
function dragger(v) {
  const t = Object.assign(new EventTarget(), { focus() {}, setPointerCapture() {} }), ev = (type, x, y, more = {}) => Object.assign(new Event(type), { pointerId: 1, clientX: x, clientY: y, ...more }); v.S = { sk: 100, W: 560 }; v.el.querySelector = (s) => (s === 'svg.bild' ? { getBoundingClientRect: () => ({ width: 560 }) } : null);
  return { down: () => v.pull({ pointerId: 1, pointerType: 'touch', clientX: 0, clientY: 0, currentTarget: t, preventDefault() {} }), move: (x, y, more) => t.dispatchEvent(ev('pointermove', x, y, more)), up: (x, y) => t.dispatchEvent(ev('pointerup', x, y)), stop: () => t.dispatchEvent(ev('pointercancel', 0, 0)) };
}

test('a room has each of its walls once, the slanted one too, and never the back of them', () => {
  const d = house(), of = (x, z, y) => roomAt(ROOMS, x, z, { y }), hall = roomWalls(wallSurfaces(d), ROOMS[0], of), study = roomWalls(wallSurfaces(d), ROOMS[1], of);
  assert.equal(hall.length, 5); assert.equal(study.length, 4); assert.equal(hall.filter(slanted).length, 1);
  for (const V of [...hall, ...study]) { const [x, z] = onWall(V, (V.s1 + V.s2) / 2, 0.3); assert.equal(of(x, z, 0), V.room); }
  near(hall.find(slanted).s2 - hall.find(slanted).s1, Math.hypot(2, 2), 'the length of the slanted wall', 0.12);
  const long = hall.find((V) => V.n[1] > 0.9); near(long.s2 - long.s1, 5, 'a wall ends where the room ends', 0.12);
});
test('a ray meets the wall it sees from the front, and passes over a lowered one', () => {
  const S = wallSurfaces(house()), down = [0, -0.1, -1], h = wallHit(S, [2.5, 1.5, 3], down); near(h.v.n[1], 1); near(h.distance, 2.95);
  assert.ok(wallHit(S, [2.5, 2.2, 3], [0, 0, -1])); assert.equal(wallHit(S, [2.5, 2.2, 3], [0, 0, -1], 0.5), null);
  const s = wallHit(S, [2, 1, 2], [-1, 0, 1]); assert.ok(Math.abs(s.v.n[0]) > 0.5 && Math.abs(s.v.n[1]) > 0.5);
});
test('a picture on a slanted wall is as wide as it is and lies against the wall', () => {
  const S = wallSurfaces(house()), V = roomWalls(S, ROOMS[0], (x, z, y) => roomAt(ROOMS, x, z, { y })).find(slanted), [x, z] = onWall(V, (V.s1 + V.s2) / 2, 0.02), aim = (Math.atan2(V.n[0], V.n[1]) * 180) / Math.PI;
  const { v } = edit({ fm_slant001: item('wallart', x, z, 1.2, aim) }), G = v.neighbours(V); assert.equal(G.length, 1); near(G[0].s2 - G[0].s1, 0.6); near(G[0].d, 0.005); near(G[0].y1, 1.2); assert.equal(v.isHung(G[0], G, 0), true);
  assert.ok(reach(V, [x, 1, z]).s1 > V.s1);
});
test('on a slanted wall it follows the wall and keeps its distance to it', () => {
  const V = roomWalls(wallSurfaces(house()), ROOMS[0], (x, z, y) => roomAt(ROOMS, x, z, { y })).find(slanted), [x, z] = onWall(V, V.s1 + 1, 0.02), aim = (Math.atan2(V.n[0], V.n[1]) * 180) / Math.PI;
  const e = edit({ fm_slant001: item('wallart', x, z, 1.2, aim) }), u = e.open('fm_slant001'), d = e.v.now.H.d, s = e.v.now.H.s1; e.v.relocate(0.3, 0.1);
  near(e.v.now.H.s1 - s, 0.3); near(e.v.now.H.d, d, 'distance', 0.002); near(e.v.now.H.y1, 1.3); near(Math.hypot(u.x - x, u.z - z), 0.3);
});
test('what stands on the floor or on another thing does not hang', () => {
  const at = (s1, s2, y1, y2, d = 0.02) => ({ s1, s2, y1, y2, d }), bench = at(0, 2, 0, 0.5), tv = at(0.5, 1.5, 0.5, 1.1), pic = at(0.5, 1.5, 1.3, 1.9);
  assert.equal(hangsAt(bench, [bench], 0), false); assert.equal(hangsAt(tv, [bench, tv], 0), false); assert.equal(hangsAt(tv, [tv], 0), true); assert.equal(hangsAt(pic, [bench, tv, pic], 0), true);
  assert.equal(hangsAt(at(0, 1, 1.3, 1.9, 0.8), [], 0), false, 'in the middle of the room'); assert.equal(hangsAt(at(0, 1, 0.2, 1.9), [], 0, 'mobel_hall_hyllor'), true); assert.equal(hangsAt(at(0, 1, 0, 1.9), [], 0, 'mobel_hall_hyllor'), false, 'a shelf that stands on the floor');
});
test('a picture is dragged up, and nothing is saved before or after it is let go', async () => {
  const e = edit({ fm_picture1: item('wallart', 2, 0.07, 1.2) }), before = structuredClone(e.layer), u = e.open('fm_picture1'), D = dragger(e.v); assert.equal(e.v.now.lift, true);
  D.down(); D.move(0, -2); assert.equal(u.y, 1.2, 'a trembling finger moves nothing'); D.move(50, -30); near(u.y, 1.5); near(u.x, 2.5); near(e.v.now.H.y1, 1.5, 'the measure to the floor follows'); assert.equal(e.written.length, 0);
  D.up(50, -30); assert.equal(e.v.drags, null); assert.deepEqual(e.layer, before); assert.equal(e.m.modified(), true); assert.match(e.said.at(-1), /1\.50 m over the floor/);
  await e.m.save(); assert.equal(e.written.length, 1); near(e.layer.fm_picture1.y, 1.5); assert.deepEqual(Object.keys(e.layer.fm_picture1).sort(), Object.keys(before.fm_picture1).sort(), 'no new field');
});
test('a drag that is broken off puts it back', () => {
  const e = edit({ fm_picture1: item('wallart', 2, 0.07, 1.2) }), u = e.open('fm_picture1'), D = dragger(e.v), was = [u.x, u.y, u.z, u.height]; D.down(); D.move(80, -60); assert.notEqual(u.y, was[1]); D.stop(); assert.deepEqual([u.x, u.y, u.z, u.height], was); assert.equal(e.m.modified(), false);
});
test('never through the floor or the ceiling, but what is outside already may stay', () => {
  const e = edit({ fm_picture1: item('wallart', 2, 0.07, 1.2) }), u = e.open('fm_picture1'); for (let i = 0; i < 40; i++) e.v.relocate(0, 0.05); near(e.v.now.H.y2, 2.5, 'the ceiling'); for (let i = 0; i < 60; i++) e.v.relocate(0, -0.05); near(e.v.now.H.y1, 0, 'the floor'); assert.equal(u.height, 0);
  const o = edit({ fm_picture1: item('wallart', 2, 0.07, 2.2) }), w = o.open('fm_picture1'); o.v.relocate(0.05, 0); assert.equal(w.y, 2.2); o.v.relocate(0, 0.05); assert.equal(w.y, 2.2); o.v.relocate(0, -0.05); near(w.y, 2.15);
});
test('a sofa stays on the floor', () => {
  const e = edit({ fm_sofa0001: item('sofa', 2, 0.55, 0) }), u = e.open('fm_sofa0001'), D = dragger(e.v); assert.equal(e.v.now.lift, false); e.v.relocate(0, 0.5); near(u.y, 0); D.down(); D.move(30, -90); D.up(30, -90); near(u.y, 0); near(u.x, 2.3);
});
test('a locked thing is not moved by keys, buttons or a finger', () => {
  const e = edit({ fm_picture1: item('wallart', 2, 0.07, 1.2) }, ['fm_picture1']), u = e.open('fm_picture1'), was = { ...u }, D = dragger(e.v); assert.equal(e.v.now.lift, false);
  e.v.relocate(0.05, 0.05); for (const b of ['up', 'down', 'v', 'h', 'vkant', 'hkant', 'middle']) e.v.button(b); D.down(); D.move(90, -90); D.up(90, -90); e.v.key({ key: 'ArrowUp', target: { classList: { contains: () => true } }, preventDefault() {}, stopPropagation() {} });
  assert.deepEqual({ ...u }, was); assert.equal(e.v.drags ?? null, null); assert.equal(e.written.length, 0);
});
test('keys: a centimetre, with Shift ten, and up and down only for what hangs', () => {
  const press = (v, key, shiftKey = false) => { let used = false; v.key({ key, shiftKey, target: { classList: { contains: () => true } }, preventDefault() { used = true; }, stopPropagation() {} }); return used; };
  const e = edit({ fm_picture1: item('wallart', 2, 0.07, 1.2) }), u = e.open('fm_picture1'); press(e.v, 'ArrowUp'); near(u.y, 1.21, '', 0.001); press(e.v, 'ArrowDown', true); near(u.y, 1.11, '', 0.001); press(e.v, 'ArrowRight', true); near(u.x, 2.1, '', 0.001);
  const s = edit({ fm_sofa0001: item('sofa', 2, 0.55, 0) }); s.open('fm_sofa0001'); assert.equal(press(s.v, 'ArrowUp'), false, 'the page may scroll'); assert.equal(press(s.v, 'ArrowLeft'), true);
});
test('it stops against what is beside it at the height it has now', () => {
  const e = edit({ fm_picture1: item('wallart', 1, 0.07, 1.6), fm_cabinet1: item('sofa', 3, 0.55, 0) }); e.open('fm_picture1'); assert.equal(e.v.edges.hg, undefined); const wall = e.v.edges.hk;
  for (let i = 0; i < 6; i++) e.v.relocate(0, -0.2); assert.equal(e.v.edges.hg.id, 'fm_cabinet1'); assert.ok(e.v.edges.hk < wall); e.v.button('hkant'); near(e.v.now.H.s2, e.v.edges.hk);
});
test('without a thing in the hand: the wall the camera looks at, the next one, and the same wall after the house is built again', () => {
  const e = edit({ fm_picture1: item('wallart', 2, 0.07, 1.2), fm_sofa0001: item('sofa', 2, 0.55, 0), fm_study001: item('wallart', 7, 0.07, 1.2) }), { v } = e; v.free = true; v.chooseRoom();
  assert.equal(v.room.id, 'hall'); const V = v.walls[v.nr]; near(V.n[1], 1); const G = v.neighbours(V); assert.deepEqual(G.map((g) => g.id).sort(), ['fm_picture1', 'fm_sofa0001'], 'not the one in the next room');
  assert.deepEqual(G.filter((g) => v.isHung(g, G, 0)).map((g) => g.id), ['fm_picture1']);
  const slant = v.walls.findIndex(slanted), [x, z] = onWall(v.walls[slant], (v.walls[slant].s1 + v.walls[slant].s2) / 2); v.mark = { x, z, n: v.walls[slant].n, y: 0.1 }; const kept = v.keep(); v.nr = 0; v.turnedOn = v.free = false; v.resume(kept); assert.equal(v.nr, slant); assert.equal(v.free, true);
  v.free = false; assert.equal(v.keep(), null, 'opened from a thing: it closes with it, as before');
});
test('a tap on a wall in the house chooses it, a tap on a thing does not', () => {
  const e = edit({ fm_picture1: item('wallart', 2, 0.07, 1.2) }), { v, k } = e; v.free = true; v.show = () => {}; const ray = (o, d) => { k._ray = { ray: { origin: new THREE.Vector3(...o), direction: new THREE.Vector3(...d).normalize() } }; };
  ray([2, 1, 2], [-1, 0, 1]); assert.equal(v.press({ distance: 1.4, object: { name: 'vagg_4' } }), true); assert.ok(slanted(v.walls[v.nr])); assert.equal(v.press({ distance: 1.4, object: { name: 'fm_picture1' } }), false); assert.equal(v.press({ distance: 0.5, object: { name: 'golv_hall' } }), false);
  v.free = false; assert.equal(v.press({ distance: 1.4, object: { name: 'vagg_4' } }), false);
});
test('the model\'s own picture goes up too, and only a change of height is a change', () => {
  const e = edit(), m0 = { x: 2, z: 0.07, y: 1.2, b: 0.6, d: 0.03, h: 0.8 }; e.m.draft = { id: 'mobel_hall_tavla', type: 'modelRef', modelRef: 'mobel_hall_tavla', nameLabel: 'Tavla', x: 2, z: 0.07, y: 1.2, aimDir: 0, m: [60, 3, 80], m0, height: 1.2 }; e.m.startMode = { x: 2, z: 0.07, y: 1.2, aimDir: 0, nameLabel: 'Tavla' };
  assert.equal(e.m.modified(), false); assert.equal(e.m.hangTo(e.m.draft, 135, 0.8), 135); e.m.land(true); near(e.m.draft.y, 1.35); assert.equal(e.m.modified(), true); e.m.hangTo(e.m.draft, 400, 0.8); near(e.m.draft.height, 1.7);
});
