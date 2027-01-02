// The bus from close by: what it is made of, that it costs no more to draw than the one of plain boxes did, and that its doors open at the stop and are closed when it drives.
import test from 'node:test';
import assert from 'node:assert/strict';
import './dashboard-page.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
globalThis.document ??= {}; document.createElement = () => ({ getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) });
const { busModel, doorsAt, openDoors, panes, restsFor, rollTo } = await import(F + 'bus-model.js'), { default: BUS } = await import(F + 'bus.js');
const build = (o = {}) => busModel({ colour: 0x2a62b8, text: 'City', ...o }), meshes = (g) => { const l = []; g.traverse((o) => o.isMesh && l.push(o)); return l; };

test('no more draw calls than the bus of plain boxes had, and nothing of it sticks out', () => {
  const g = build(), l = meshes(g); assert.ok(l.length <= 20, `${l.length} draw calls`); g.updateMatrixWorld(true);
  let n = 0; for (const o of l) { const p = o.geometry.attributes.position; n += (o.geometry.index?.count ?? p.count) / 3; for (let i = 0; i < p.count; i++) { const v = o.position.clone().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); assert.ok([v.x, v.y, v.z].every(Number.isFinite)); assert.ok(Math.abs(v.x) < 6.15 && v.y > -0.01 && v.y < 3.5 && Math.abs(v.z) < 1.7, `${o.name} ${v.x} ${v.y} ${v.z}`); } }
  assert.ok(n < 9000, `${n} triangles`);
});
test('the windows are to see through, and a door takes its part of them', () => {
  const glass = meshes(build()).filter((o) => o.material.transparent); assert.ok(glass.length); assert.ok(glass.every((o) => o.material.opacity < 0.5 && !o.material.depthWrite));
  const whole = panes(false), side = panes(true); assert.ok(side.length >= 4); for (const [a, b] of [...whole, ...side]) assert.ok(b > a);
  for (const [x, w] of [[4.95, 1.24], [-0.2, 1.3]]) assert.ok(side.every(([a, b]) => b <= x - w / 2 || a >= x + w / 2), `a window in the door at ${x}`);
});
test('the doors open when it has come, and are closed before it leaves', () => {
  assert.equal(doorsAt(0, 45), 0); assert.equal(doorsAt(10, 45), 1); assert.equal(doorsAt(44, 45), 0); assert.equal(doorsAt(45, 45), 0); assert.ok(doorsAt(0.8, 45) > 0 && doorsAt(0.8, 45) < 1);
  assert.equal(restsFor(0.5, 45), 0, 'they move'); assert.ok(Math.abs(restsFor(10, 45) - 32.4) < 1e-9); assert.equal(restsFor(43, 45), 0);
  for (const way of [1, -1]) { const g = build({ way }), at = () => g.userData.leaves.map((o) => o.position.x); assert.deepEqual(at().map(Math.abs), [0, 0]); openDoors(g, 1); assert.ok(at()[0] > 0.5 && at()[1] < -0.5); assert.ok(g.userData.leaves.every((o) => o.position.z * way > 1.25)); openDoors(g, 0); assert.deepEqual(at().map(Math.abs), [0, 0]); }
});
test('the wheels roll forward as far as the bus drives', () => { const g = build(); rollTo(g, 0.5); assert.ok(g.userData.axles.every((a) => Math.abs(a.rotation.z + 1) < 1e-9)); });
test('at the stop: drawn while the doors move, then once when they are to close, and never while they stand open', () => {
  const T = 1e12, bus = build(), calls = [], was = globalThis.setTimeout; let cells = 0; globalThis.setTimeout = (f, ms) => { calls.push(ms); return 1; };
  const k = { _data: {}, _config: {}, _scen: {}, _now: () => T + at * 1000, _withoutMotion: () => still, _drawNow() {}, _cells: 0 }; let at = 10, still = false;
  const p = [{ x: 0, y: 0 }, { x: 100, y: 0 }], track = { p, s: [0, 100], sHold: 50, bus }, me = { ...BUS, k, way: 1, bus, forward: track, against: null, itemList: [{ time: new Date(T), realtime: true }] };
  try { me.instant(); me.instant(); assert.equal(calls.length, 1, 'one timer'); assert.ok(Math.abs(calls[0] - 32400) < 1); assert.equal(bus.userData.open, 1); at = 47; me.instant(); assert.equal(bus.userData.open, 0, 'it drives'); calls.length = 0; still = true; at = 10; me.instant(); assert.equal(bus.userData.open, 1); assert.equal(calls.length, 0, 'without motion nothing is waited for'); }
  finally { globalThis.setTimeout = was; }
});
test('the name of the traffic is on both sides, and is lit as the paint is', () => {
  const named = (g) => meshes(g).filter((o) => o.material.alphaTest), g = build(), [o] = named(g); assert.equal(named(g).length, 1); assert.ok(g.userData.nm.includes(o.material));
  const p = o.geometry.attributes.position, z = Array.from({ length: p.count }, (_, i) => Math.sign(p.getZ(i))); assert.ok(z.includes(1) && z.includes(-1)); assert.equal(named(build({ text: '' })).length, 0);
});
