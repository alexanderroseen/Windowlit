// Trees between the camera and the house step aside: the forest always, the garden's own trees only when one looks into the house.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const W = '../custom_components/windowlit/www/windowlit/';
const { default: trees, stands } = await import(W + 'fn/trees.js'), THREE = await import(W + 'three.module.min.js');

const POINTS = [[0, 2.5, 0], [-5, 2.5, -5], [5, 2.5, 5]], CAM = new THREE.Vector3(0, 6, 20);
const garden = (z, y = 0) => { const tg = new THREE.Group(); tg.position.set(0, y, z); return { tg, h: 7, r: 2 }; };
const run = (over = {}, trs = [garden(10), garden(-15)]) => {
  let drawn = 0;
  const me = Object.assign(Object.create(trees), { forest: [], housePkt: POINTS, garden: trs, grp: { position: { y: 0 } }, k: { _cam: { position: CAM.clone() }, _displayMode: 1, _drawNow: () => drawn++, ...over } });
  me.obscures(); return { me, seen: () => trs.map((t) => t.tg.visible), drawn: () => drawn, trs };
};

test('a tree in front of the house is in the way, one behind it is not', () => {
  assert.equal(stands(CAM, POINTS, 0, 0, 10, 7, 2), true);
  assert.equal(stands(CAM, POINTS, 0, 0, -15, 7, 2), false);
  assert.equal(stands(CAM, POINTS, 0, 0, 10, 1, 0.3), false);
});
test('looking into the house hides the garden tree in front, and only that one', () => { const r = run(); assert.deepEqual(r.seen(), [false, true]); assert.equal(r.drawn(), 1); });
test('from outside every garden tree is there', () => assert.deepEqual(run({ _displayMode: 0 }).seen(), [true, true]));
test('while plants are moved every garden tree is there', () => assert.deepEqual(run({ _plantMove: true }).seen(), [true, true]));
test('a tree with string lights stays', () => { const t = garden(10); assert.deepEqual(run({ _plantStrings: { batch: { ranges: [{ target: { model: t.tg } }] } } }, [t]).seen(), [true]); });
test('the tree comes back without the camera moving when one goes out again', () => { const r = run(); r.me.k._displayMode = 0; r.me.obscures(); assert.deepEqual(r.seen(), [true, true]); });
test('the walls of a house are found under both their names, so the house has points to look at', async () => {
  const src = await (await import('node:fs/promises')).readFile(new URL(W + 'fn/trees.js', import.meta.url), 'utf8');
  const re = new RegExp(/if \(\/(.+?)\/\.test\(o\.n\)\) for/.exec(src)[1]);
  for (const n of ['vagg_12', 'wall_3']) assert.ok(re.test(n), n);
  for (const n of ['inner_wall', 'tak_1', 'golv']) assert.ok(!re.test(n), n);
});
test('a tree the screensaver has hidden stays hidden from every angle, and comes back when the screensaver ends', async () => {
  const src = await (await import('node:fs/promises')).readFile(new URL(W + 'fn/idle-board.js', import.meta.url), 'utf8').then((s) => s.replaceAll('\r', ''));
  const body = (re) => re.exec(src)[1], hide = new Function('o', body(/\n  hide\(o\) \{(.+)\}\n/)), restore = new Function(body(/\n( +for \(const o of this\.stowed\).+)\n/));
  for (const z of [10, -15]) {
    const r = run({}, [garden(z)]), tg = r.trs[0].tg, idle = { stowed: new Set() };
    hide.call(idle, tg);
    for (const camera of [20, -20, 20]) { r.me.k._cam.position.set(0, 6, camera); r.me.obscures(); assert.equal(tg.visible, false, `tree ${z}, camera ${camera}`); }
    r.me.k._displayMode = 0; r.me.obscures(); assert.equal(tg.visible, false);
    restore.call(idle); assert.equal(tg.visible, true); r.me.obscures(); assert.equal(tg.visible, true);
  }
});
