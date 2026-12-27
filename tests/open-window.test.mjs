/* An open window: a sash that swings with the glass, whichever way it hangs and whatever it looks like, and a red pane that follows it. A closed one is as it was before the sash. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/';
globalThis.document.createElement = ((make) => (t) => Object.assign(make(t), { width: 1, height: 1 }))(globalThis.document.createElement);
const { buildHouseEverything } = await import(W + 'fn/planbuild.js'), { IsOpenSurfaces } = await import(W + 'fn/open-surface.js'), Card = customElements.get('windowlit-card').prototype;

const E = 'binary_sensor.window', C = [[0, 0], [6, 0], [6, 5], [0, 5]], TURNED = C.map(([x, z]) => [x * 0.8 - z * 0.6, x * 0.6 + z * 0.8]);   // the same house, 37 degrees round
const plan = (o, corners = C) => ({ ceilHeight: 2.5, wallList: corners.map((a, i) => ({ id: 'w' + i, a, b: corners[(i + 1) % 4], t: 0.3, side: 'outer', storey: 0 })), room: [{ id: 'r', nameLabel: 'Room', p: corners, storey: 0, type: 'room' }],
  openings: [{ id: 'x', wall: 'w0', type: 'windowPane', pos: 2.5, width: 1.2, height: 1.2, sill: 0.9, hingeSide: 'peak', out: 1, ent: E, ...o }] });
/** The openings of the card on that house, made by its own code. */
async function home(o, corners, change = () => {}) {
  const d = await buildHouseEverything(plan(o, corners)); change(d);
  const scene = new THREE.Scene(), house = new THREE.Group(); scene.add(house);
  const k = Object.assign(Object.create(Card), { _scen: scene, _data: d, _meshPerName: {}, _level: { shadows: true }, _drawNow() {}, getAttribute: () => '2' });
  for (const q of d.object) if (d.openings.some((r) => r.object.includes(q.n)) || q.n.startsWith('glas_karm')) for (const part of q.d) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex([...part.i]); g.computeBoundingBox();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial(/^glass/.test(part.m) ? { transparent: true, opacity: 0.4 } : {})); m.name = q.n; house.add(m); (k._meshPerName[q.n] ||= []).push(m);
  }
  d.entityList ||= {}; d.entityList.garageDoor ||= {}; k._buildOpenings(d);
  const S = new IsOpenSurfaces(k), set = (state, at) => { S.update({ states: { [E]: { state } } }); for (const q of k._opening) { q.k = at; k._setOpening(q); } scene.updateMatrixWorld(true); };
  const seen = () => { const l = []; scene.traverseVisible((m) => { if (m.isMesh) l.push(m); }); return l; };
  return { k, d, S, set, seen, o: k._opening[0], sash: () => seen().filter((m) => m.name === 'window_sash'), red: () => seen().filter((m) => m.material.color.getHex() === 0xff7d5c) };
}
const corners = (m, M = m.matrixWorld) => { const p = m.geometry.attributes.position, out = []; for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(M)); return out; };
const size = (pts) => new THREE.Box3().setFromPoints(pts), near = (a, b, d, text) => assert.ok(a.distanceTo(b) < d, `${text}: ${a.toArray().map((v) => v.toFixed(2))} and ${b.toArray().map((v) => v.toFixed(2))}`);
const middle = (pts) => size(pts).getCenter(new THREE.Vector3()), mid = (...l) => middle(l.flatMap((m) => corners(m)));

const FREE = { type: 'free', width: 1.6, height: 0.8, sill: 1.5, form: [[0, 1.5], [1.6, 1.5], [0.8, 2.3]] };
const KINDS = { plain: {}, muntins: { muntins: [2, 1] }, 'a frame with a colour': { frame_colour: '#2b2e31' }, 'a shape of its own': FREE };
for (const [look, more] of Object.entries(KINDS)) for (const hingeSide of ['peak', 'side']) for (const out of [1, -1]) for (const where of [C, TURNED])
  test(`${look}, hinge ${hingeSide}, out ${out}${where === C ? '' : ', in a house that stands askew'}`, async () => {
    const h = await home({ hingeSide, out, ...more }, where), before = h.seen().map((m) => m.uuid);
    h.set('off', 0); assert.deepEqual(h.seen().map((m) => m.uuid), before, 'closed: nothing more is drawn');
    h.set('on', 1); assert.equal(h.sash().length, 1, 'one sash'); assert.equal(h.red().length, 1, 'one red pane');
    const [s] = h.sash(), [r] = h.red(), glass = h.o.pivot.children.filter((m) => m.material.transparent);   // a shape of its own is several pieces
    assert.equal('#' + s.material.color.getHexString(), more.frame_colour || '#f4f4f0');
    near(mid(s), mid(...glass), 0.02, 'the sash is where the glass is'); assert.ok(mid(s).distanceTo(middle(glass.flatMap((m) => corners(m, new THREE.Matrix4().makeTranslation(h.o.home).multiply(m.matrix))))) > 0.15, 'and that is out of the wall');
    // seen from the window itself: round the glass, and the red pane inside it
    const back = h.o.pivot.matrixWorld.clone().invert(), own = (...l) => size(l.flatMap((m) => corners(m)).map((v) => v.applyMatrix4(back))), S = own(s), G = own(...glass), R = own(r);
    for (const a of ['min', 'max']) assert.ok(Math.abs(S[a].y - G[a].y) < 0.011, `as high as the glass, ${a}`);
    assert.ok(R.min.y > S.min.y + 0.04 && R.max.y < S.max.y - 0.04, 'the red pane is inside the sash');
    h.set('off', 0.5); assert.equal(h.red().length, 0); assert.equal(h.sash().length, 1, 'on its way back it is still a window');
    h.set('off', 0); assert.deepEqual(h.seen().map((m) => m.uuid), before, 'closed again: as before');
    h.set('on', 1); assert.equal(h.sash().length, 1); h.S.stop(); assert.deepEqual(h.seen().map((m) => m.uuid), before, 'nothing is left when the marks are turned off');
  });

test('a sash is a frame: nothing in the middle of it', async () => {
  const h = await home({}); h.set('on', 1); const back = h.o.pivot.matrixWorld.clone().invert(), P = corners(h.sash()[0]).map((v) => v.applyMatrix4(back)), b = size(P), c = b.getCenter(new THREE.Vector3());
  assert.ok(P.every((v) => Math.abs(v.x - c.x) > 0.5 || Math.abs(v.y - c.y) > 0.5));
});
test('a part of glass that already has its frame gets no second one, and the red pane follows it', async () => {
  const h = await home({ type: 'glazing', width: 2.4, height: 2.2, sill: 0, hingeSide: 'side', muntins: [2, 0] }); h.set('on', 1); assert.equal(h.sash().length, 0);
  near(mid(h.red()[0]), mid(h.o.pivot.children.find((m) => m.material.transparent)), 0.03, 'the red pane');
});
test('a door, also a sliding one, is as before: the red pane marks the doorway', async () => {
  for (const o of [{ type: 'door', width: 0.9, height: 2.1, sill: 0 }, { type: 'slidingDoor', width: 1.8, height: 2.1, sill: 0 }]) {
    const h = await home(o); h.set('on', 0); const shut = mid(h.red()[0]); h.set('on', 1); assert.equal(h.sash().length, 0); near(mid(h.red()[0]), shut, 1e-6, o.type);
  }
});
test('a house from an older file, where the opening has no measures of its own', async () => {
  const h = await home({}, C, (d) => { for (const o of d.openings) { delete o.led; delete o.sash; } }); h.set('on', 1); assert.equal(h.sash().length, 1); near(mid(h.sash()[0]), mid(h.o.pivot.children[0]), 0.02, 'the sash');
});
test('two windows with one sensor both get their sash', async () => {
  const p = plan({}); const d = await home({}, C, () => {}); assert.ok(d);
  const two = await buildHouseEverything({ ...p, openings: [p.openings[0], { ...p.openings[0], id: 'y', pos: 4.5 }] }); assert.equal(two.openings.length, 2);
  const h = await home({}, C, (q) => Object.assign(q, two)); h.set('on', 1); assert.equal(h.sash().length, 2); assert.equal(h.red().length, 2);
});
test('the glass of an open window does not glow like a shut one in a lit room', async () => {
  const { openGlass } = await import(new URL('../custom_components/windowlit/www/windowlit/fn/open-glass.js', import.meta.url));
  const h = await home({}, C, () => {}), glass = h.o.pivot.children.find((m) => m.material.transparent).material, o = { ...h.o, ent: 'binary_sensor.w' };
  assert.ok(openGlass([o], (e) => e === 'binary_sensor.w').has(glass)); assert.equal(openGlass([o], () => false).size, 0);
  assert.equal(openGlass([{ ...o, ent: null }], () => true).size, 0, 'an opening without a sensor'); assert.equal(openGlass(undefined, () => true).size, 0);
});
