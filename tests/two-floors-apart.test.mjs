/* All floors apart: only the picture changes. The home is the same before, during and after, and what one sees is what one can tap. */
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE, drawn, lampHome } from './lamp-home.mjs';

const W = '../custom_components/windowlit/www/windowlit/', { Storeys, StoreyClip } = await import(W + 'fn/floors.js'), { floorsOf, gapFor } = await import(W + 'fn/floors-apart.js'), { Mode } = await import(W + 'fn/mode.js');
const PROJECT = THREE.Vector3.prototype.project, V = THREE.Vector3;
const load = (n) => { const { furniture, devices, ...plan } = JSON.parse(readFileSync(new URL(W + `demo_homes/${n}.json`, import.meta.url), 'utf8')); return { ...plan, room: plan.room.map((r) => ({ ...r, area_id: r.id })) }; };
const flat = await drawn(load('flat-two-levels')), UP = flat.room.find((r) => r.id === 'bedroom').y;
const { areaRows, planOf } = await import(W + 'fn/plan-from-areas.js'), { planForm } = await import(W + 'fn/planbuild-format.js');
/* A house with a cellar, a ground floor and an upper floor, as the drawing tool makes it out of Home Assistant. */
const cellar = async () => {
  const floors = Object.fromEntries([-1, 0, 1].map((level) => ['f' + level, { floor_id: 'f' + level, name: 'F' + level, level }])), areas = Object.fromEntries([['boiler', -1], ['hobby', -1], ['kitchen', 0], ['hall', 0], ['bedroom', 1], ['office', 1]].map(([id, f]) => [id, { area_id: id, name: id, floor_id: 'f' + f }]));
  const r = areaRows({ areas, floors, devices: {}, entities: {}, states: {} }); return drawn(planForm(planOf(r.rows, r)));
};
const element = () => ({ style: {}, children: [], attributes: {}, setAttribute(n, v) { this.attributes[n] = v; }, remove() { this.gone = true; }, contains: () => false, querySelector: () => null, addEventListener() {}, innerHTML: '' });
document.createElement = ((make) => (n) => (n === 'canvas' ? make(n) : element()))(document.createElement);
const near = (a, b, why, off = 1e-6) => assert.ok(Math.abs(a - b) <= off, `${why}: ${a}, expected ${b}`);

const open = []; afterEach(() => { for (const s of open.splice(0)) s.stop(); });
async function home({ data = flat, still = true } = {}) {
  const lamp = (id) => ({ [`light.${id}`]: { entity_id: `light.${id}`, area_id: id, name: `${id} ceiling` } });
  const k = await lampHome(data, { entities: data === flat ? { ...lamp('bedroom'), ...lamp('living_room_kitchen') } : {} }), said = [], saved = [];
  k._roof = new THREE.Group(); k._scen.add(k._roof); k._roof.position.y = 9; k._roofMat = [];
  const wall = (name, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 0.2).translate(0, y + 1.2, 0), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })), b = data.room[0].box; m.name = name; m.position.set(b[0] + 1.5, 0, z ?? b[1]); return m; };
  if (data === flat) for (const m of [...k._pickGoal.filter((m) => /^golv_/.test(m.name) && m.geometry.boundingBox.min.y > 1), wall('vagg_up', UP), wall('dorr_up', UP)]) { k._roof.add(m); m.material.userData.baseOp = 1; m.material.opacity = 0; m.material.transparent = true; k._roofMat.push(m.material); if (!k._pickGoal.includes(m)) k._pickGoal.push(m); }
  else for (const m of k._pickGoal.filter((m) => data.room.some((r) => r.storey && r.floor === m.name))) { k._roof.add(m); m.material.userData.baseOp = 1; k._roofMat.push(m.material); }   // as the card has them: what is above the lowest floor goes with the roof
  const grass = new THREE.Mesh(new THREE.BoxGeometry(80, 0.1, 80), new THREE.MeshLambertMaterial()); grass.name = 'ground'; grass.position.y = -0.2; k._scen.add(grass);
  const cam = new THREE.PerspectiveCamera(30, 1.5, 0.5, 400); cam.position.set(12, 18, 24); const calls = [];
  const r = { localClippingEnabled: false, clippingPlanes: [], autoClear: true, shadowMap: { autoUpdate: true }, render(scene, c) {
    const seen = new Set(); scene.traverseVisible((o) => { if ((o.isMesh || o.isSprite) && o.layers.test(c.layers)) seen.add(o); });
    calls.push({ y: c.position.y, seen, clear: this.autoClear, shadow: this.shadowMap.autoUpdate, planes: this.clippingPlanes.map((p) => p.constant), top: k._storeyClip.planes?.[0].constant }); } };
  const goal = new V(10.4, 1, -1); cam.lookAt(goal); cam.updateMatrixWorld();
  Object.assign(k, { _renderer: r, _cam: cam, _controls: { target: goal, maxDistance: 120, update() {} }, _canvas: { clientWidth: 1024, clientHeight: 768, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1024, height: 768 }), after() {} },
    shadowRoot: { activeElement: null, appendChild() {}, querySelector: () => null }, _withoutMotion: () => still, _message: (t) => said.push(t), _assignDisplayMode(m) { this._displayMode = m; }, _writeTo: (...a) => saved.push(a), _label() {}, _lampInit() {},
    _applyE() { for (const m of this._roofMat) m.opacity = 0; }, _roomGroup: Object.fromEntries(data.roomGroups.flatMap((g) => g.room.map((id) => [id, g]))), _touch: false });
  k._mode = new Mode(k); k._fn = { activeOnes: new Map() };
  const s = Object.assign(Object.create(Storeys.prototype), { k, clip: new StoreyClip(k), selected: -1, apart: null, relocated: [], html_: '', el: element(), st: element() });
  const sv = k._assignDisplayMode; k._assignDisplayMode = (m) => { sv.call(k, m); s.displayMode(); };
  k._scen.updateMatrixWorld(true); s.update(k._hass); open.push(s);
  return { k, s, r, calls, said, saved, cam, draw: () => { calls.length = 0; r.render(k._scen, cam); return calls; } };
}
/** Everything the home is made of: where each part is, how it looks, what is asked and what is saved. */
function state({ k, r, saved }, { walls = true } = {}) {
  const parts = {}, ask = {}; let n = 0; k._scen.updateMatrixWorld(true);
  k._scen.traverse((o) => { n++; if (!o.name || o === k._roof || (!walls && o.material && o.material.userData.baseOp)) return;
    const m = [].concat(o.material || []).map((x) => [x.opacity, x.transparent, x.depthWrite, x.color && x.color.getHex(), x.clipIntersection, x.clippingPlanes && x.clippingPlanes.map((p) => p.constant)]);
    (parts[o.name] ||= []).push([o.matrixWorld.elements.map((v) => Math.round(v * 1e6)), o.visible, o.layers.mask, m, o.parent === k._roof]); });
  for (const y of [0.5, UP + 0.5]) for (let x = 6; x < 15; x++) for (let z = -5; z < 4; z++) ask[[x, y, z]] = (k._roomAt(x, z, y) || {}).id;
  for (const id of ['bedroom', 'living_room_kitchen']) if (k._newerL?.[`light.${id}`]) ask[id] = [k._lampPlace(`light.${id}`), k._newerL[`light.${id}`].meshes[0].position.toArray()];
  return JSON.stringify([parts, ask, saved, k._lampPos, k._storey ?? null, walls && n, walls && r.autoClear]);
}
const same = (a, b, why) => { if (a === b) return; const [x, y] = [a, b].map((q) => JSON.parse(q)); x.forEach((q, i) => { for (const n of q && typeof q === 'object' ? Object.keys({ ...q, ...y[i] }) : ['']) assert.deepEqual(n === '' ? q : q[n], n === '' ? y[i] : y[i][n], `${why || ''} ${i} ${n}`); }); };
const at = (k, p) => { const q = p.clone().project(k._cam); return { clientX: ((q.x + 1) / 2) * 1024, clientY: ((1 - q.y) / 2) * 768 }; };

test('the home is the same before, during and after, and everything borrowed is given back', async () => {
  const H = await home(), { k, s, r, cam } = H; await k._source(); await k._lampTracking((m) => m.read(k));   // what the card fetches by itself in the background is here first, so that it is not taken for something of the floors
  const render = r.render, all = state(H), still = state(H, { walls: false }), view = [cam.position.toArray(), k._controls.target.toArray()], own = Object.keys(k).sort().join();
  await s.toggleApart(); assert.ok(s.apart); assert.notEqual(r.render, render); H.draw();
  same(state(H, { walls: false }), still, 'during'); assert.equal(k._storeyAbove, null);
  await s.toggleApart(); assert.equal(s.apart, null); same(state(H), all, 'after'); assert.equal(r.render, render); assert.equal(V.prototype.project, PROJECT);
  assert.deepEqual([cam.position.toArray(), k._controls.target.toArray()], view); assert.deepEqual(Object.keys(k).filter((n) => !own.split(',').includes(n) && k[n] != null && !['_ray', '_storeyBelow'].includes(n)), []); assert.deepEqual(H.saved, []);
});
test('each floor is drawn once with its own camera, and every lamp and floor on its own', async () => {
  const H = await home(), { k, s, cam } = H; await s.toggleApart(); const gap = s.apart.gap, c = H.draw().filter((q) => q.shadow), name = (q, re) => [...q.seen].some((o) => re.test(o.name));
  assert.equal(c.length, 2); near(cam.position.y - c[1].y, gap, 'the camera is lowered by the gap'); near(c[0].y, cam.position.y, 'floor 1 as it is'); assert.ok(gap > 1.5);
  assert.deepEqual([c[0].clear, c[1].clear], [true, false]); assert.ok(name(c[0], /^ground$/) && !name(c[1], /^ground$/), 'the ground once'); assert.ok(name(c[1], /^vagg_up$/) && !name(c[0], /^vagg_up$/));
  for (const [id, i] of [['living_room_kitchen', 0], ['bedroom', 1]]) { const m = k._newerL[`light.${id}`].meshes[0]; assert.deepEqual(c.map((q) => q.seen.has(m)), [i === 0, i === 1], id); }
  near(c[1].planes[0], -(UP - 0.02), 'cut below'); near(c[1].planes[1], 2 * UP - 0.02, 'cut above'); assert.ok(c[1].top > 1e5 && c[0].top < UP, 'the house cut is only for the first floor');
});
test('a tap on what one sees gives the right room and lamp, with the true point', async () => {
  const H = await home(), { k, s } = H; for (const [id, i] of [['bedroom', 1], ['living_room_kitchen', 0]]) {
    if (!s.apart) await s.toggleApart(); H.draw();
    const b = k._data.room.find((r) => r.id === id).box, e = at(k, new V(b[0] + 2.2, i * UP + 0.04, b[1] + 4.6)), hit = k._pickUp(e); assert.ok(hit, id); assert.equal(k._roomAt(hit.point.x, hit.point.z, hit.point.y).id, id);
    assert.ok(k._data.roomGroups.find((g) => g.id === k._group(hit)).room.includes(id), 'its group'); const L = k._newerL[`light.${id}`], p = L.c0.clone().add(L.meshes[0].position); assert.equal(k._pickUpEntity(at(k, p)), `light.${id}`);
  }
  const p = new V(9, UP + 1, -1), up = p.clone().project(k._cam).y; await s.toggleApart(); assert.ok(up > p.clone().project(k._cam).y); assert.equal(p.y, UP + 1, 'asking does not move the point');
});
test('a flight to a room upstairs goes to where it is seen, and asks nothing new when the house is whole', async () => {
  const { k, s } = await home(), p = () => new V(9, 0.4, -1); assert.equal(k._inPicture, undefined);
  await s.toggleApart(); near(k._inPicture(p(), UP + 0.4).y, UP + 0.4 + s.apart.gap, 'upstairs'); near(k._inPicture(p(), 0.4).y, 0.4, 'downstairs');
});
test('moving, furnishing, walking and the plan from above put the house together first', async () => {
  const H = await home(), { k, s, cam } = H, view = cam.position.toArray(); await s.toggleApart(); assert.notDeepEqual(cam.position.toArray(), view);
  let on = false, seen; k._mode.register({ id: 'furnish', nameLabel: 'Furnish', active: () => on, close() {} }); k._mode.opens('furnish'); seen = s.apart; on = true; assert.equal(seen, null); assert.deepEqual(cam.position.toArray(), view); assert.ok(!Object.hasOwn(k._mode, 'opens'));
  await s.toggleApart(); assert.equal(s.apart, null, 'and it does not come apart while that goes on'); assert.match(H.said.at(-1), /Finish what you are doing/); on = false;
  await s.toggleApart(); k._viewBefore = { p: cam.position.clone(), t: k._controls.target.clone() }; k._gaOn = true; k._assignDisplayMode(0); assert.equal(s.apart, null); assert.deepEqual(k._viewBefore.p.toArray(), view, 'the walk goes back to the view from before'); k._gaOn = false; k._assignDisplayMode(1); cam.position.copy(k._viewBefore.p); k._controls.target.copy(k._viewBefore.t);
  await s.toggleApart(); k._v2dBefore = { p: cam.position.clone(), t: k._controls.target.clone() }; k._view2d = true; H.draw(); assert.equal(s.apart, null); assert.deepEqual(k._v2dBefore.p.toArray(), view);
});
test('choosing a floor and leaving the inside view end it, and stopping leaves nothing', async () => {
  const H = await home(), { k, s } = H, all = state(H);
  await s.toggleApart(); s.choose(1); assert.equal(s.apart, null); assert.equal(k._storey, 1); s.choose(1); same(state(H), all);
  await s.toggleApart(); k._assignDisplayMode(0); assert.equal(s.apart, null); k._assignDisplayMode(1); same(state(H), all);
  await s.toggleApart(); s.stop(); assert.equal(V.prototype.project, PROJECT); assert.equal(s.apart, null);
});
test('a floor that is lit while it is shown is lit: its material is the one the card knows', async () => {
  const { k, s } = await home(), m = k._pickGoal.find((o) => /^golv_/.test(o.name) && o.parent === k._roof), was = m.material; for (const open of [() => s.toggleApart(), () => s.choose(1)]) { await open(); assert.equal(m.material, was); assert.equal(was.opacity, 1); await open(); assert.equal(was.opacity, 0); }
});
test('short motion there and back, and none when motion is reduced', async () => {
  const now = performance.now; let t = 1000; performance.now = () => t; try {
    const { k, s, draw } = await home({ still: false }); k._fly = () => {}; await s.toggleApart(); const a = s.apart; draw(); near(a.liftOf(1), 0, 'starts whole'); t += 325; draw(); assert.ok(a.liftOf(1) > 0 && a.liftOf(1) < a.gap); t += 400; draw(); near(a.liftOf(1), a.gap, 'open within 0.7 s');
    await s.toggleApart(); t += 325; draw(); assert.ok(s.apart, 'still on its way'); t += 400; draw(); assert.equal(s.apart, null);
  } finally { performance.now = now; }
  const { s } = await home(); await s.toggleApart(); assert.equal(s.apart.e, 1);
});
test('the button is there with two floors, says whether it is on, and one floor has nothing to take apart', async () => {
  const two = await home(), html = () => two.s.el.innerHTML; assert.match(html(), /data-v="apart" aria-pressed="false"/); assert.match(html(), /aria-label="All floors apart"/, 'a narrow card hides the words, the name stays'); assert.doesNotMatch(html(), /class="alla"/); await two.s.toggleApart(); assert.match(html(), /data-v="apart" aria-pressed="true"/); assert.match(html(), /class="alla"/); await two.s.toggleApart();
  const one = await home({ data: await drawn(load('flat-2-rooms')) }), render = one.r.render, all = state(one); assert.equal(one.s.el.hidden, one.k._displayMode !== 1); assert.doesNotMatch(one.s.el.innerHTML, /data-v="apart"/); await one.s.toggleApart(); assert.equal(one.s.apart, null); assert.equal(one.r.render, render); assert.equal(one.draw().length, 1); same(state(one), all);
});
test('the floors stand on each other as a small house, with the cellar under the ground, and a flat has neither roof nor ground', async () => {
  const parts = (H) => { H.s.update(H.k._hass); return [...H.s.el.innerHTML.matchAll(/class="(tk|vn|mark|isar)"(?: data-v="(-?\d+)")?/g)].map((m) => m[2] || m[1]); };
  assert.deepEqual(parts(await home({ data: await cellar() })).slice(0, 6), ['tk', '2', '1', 'mark', '0', 'isar']);
  const two = await home(); two.k._isLgh = () => true; assert.deepEqual(parts(two).slice(0, 3), ['1', '0', 'isar']);
});
test('a house with a cellar: the stack stands on the lawn with the cellar first, and the garden keeps its place', async () => {
  const H = await home({ data: await cellar() }), { k, s, cam } = H, v = s.info(); k._displayMode = 1; assert.equal(v.ground, 1); assert.ok(v.base < -2); assert.match(s.el.innerHTML, /data-v="apart"/, 'the button is there');
  s.update(k._hass); assert.equal(s.selected, 1, 'one looks into the ground floor'); await s.toggleApart(); const a = s.apart; assert.ok(a, 'they come apart from there'); assert.equal(s.selected, -1); near(k._wallBase, v.base, 'the walls of the cellar are lowered towards its floor');
  const c = H.draw().filter((q) => q.shadow); assert.equal(c.length, 4, 'the garden and three floors'); near(c[0].y, cam.position.y, 'the garden as it is'); [0, 1, 2].forEach((i) => near(cam.position.y - c[i + 1].y, i * a.gap - v.base, `floor ${i}`));
  const has = (q, name) => [...q.seen].some((o) => o.name === name); assert.deepEqual(c.map((q) => has(q, 'ground')), [true, false, false, false]); for (const r of k._data.room) assert.deepEqual(c.map((q) => has(q, r.floor)), [false, ...[0, 1, 2].map((i) => i === r.storey)], r.id);
  for (const r of k._data.room) { const p = new V((r.box[0] + r.box[2]) / 2, r.y, (r.box[1] + r.box[3]) / 2); near(k._inPicture(p.clone(), r.y).y, r.storey * (v.h + a.gap), `${r.id} is seen on its floor`, 0.02); assert.equal(a.floorAt(p.x, r.y + 0.5, p.z), r.storey); }
  assert.equal(a.lift(60, 0, 60), 0, 'a tree in the garden');
  await s.toggleApart(); assert.equal(s.apart, null); assert.equal(s.selected, 1, 'back in the ground floor'); assert.equal(k._wallBase || 0, 0); assert.equal(V.prototype.project, PROJECT);
  await s.toggleApart(); s.choose(0); assert.equal(s.apart, null); assert.equal(k._storey, 0); near(k._wallBase, v.base, 'the cellar alone');
});
test('a wall of a cellar house is not left on the lawn, and what is beside the house is', () => {
  const info = { n: 3, h: 3, base: -3, ground: 1 }, reach = [0, 0, 8, 6], box = (x, y, z, w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); o.position.set(x, y, z); o.updateMatrixWorld(true); return floorsOf(o, info, reach).bits; };
  assert.equal(box(4, -2, 3, 1, 1, 1), 1); assert.equal(box(4, 1, 3, 1, 1, 1), 2); assert.equal(box(4, 4, 3, 1, 1, 1), 4); assert.equal(box(4, 1, 3, 9, 1, 1), 2, 'a facade that sticks out a little'); assert.equal(box(12, 1, 3, 1, 1, 1), 8, 'a bush'); assert.equal(box(4, -0.4, 3, 40, 0.1, 40), 8, 'the lawn');
});
test('what stands on which floor', () => {
  const info = { n: 3, h: 3 }, reach = [0, 0, 8, 6], box = (x, y, z, w, h, d, m = new THREE.MeshBasicMaterial()) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.updateMatrixWorld(true); return floorsOf(o, info, reach); };
  assert.equal(box(4, 1, 3, 1, 1, 1).bits, 1); assert.equal(box(4, 4, 3, 1, 1, 1).bits, 2); assert.equal(box(4, 7, 3, 1, 1, 1).bits, 4); assert.equal(box(4, 3, 3, 1, 5, 1).bits, 3, 'a stair stands on both'); assert.equal(box(20, 5, 3, 1, 9, 1).bits, 1, 'a tree outside'); assert.equal(box(4, 5, 3, 60, 9, 60).bits, 1, 'rain');
  assert.deepEqual(box(4, 5.9, 3, 1, 1, 1, new THREE.ShaderMaterial()), { bits: 2, whole: true }, 'a glow is not cut'); const s = new THREE.Sprite(); s.position.set(4, 5.8, 3); s.updateMatrixWorld(); assert.deepEqual(floorsOf(s, info, reach), { bits: 2, whole: true });
  assert.ok(gapFor(info, reach, 0) < gapFor(info, reach, Math.PI / 2), 'deeper houses are lifted further apart');
});
