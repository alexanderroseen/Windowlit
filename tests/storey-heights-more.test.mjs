/* A ceiling height for each floor, in the files that code.patch changes: which floor lies at the ground, what is told about a file, a building split in two, the floors apart, and what goes along when the drawing is saved. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, THREE } from './lamp-home.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
const P = await import(F + 'planbuild.js'), { planForm } = await import(F + 'planbuild-format.js'), H = await import(F + 'storey-heights.js'), N = await import(F + 'storey-name.js'), KEPT = await import(F + 'plan-kept.js'), { check } = await import(F + 'plan-check.js'), { krMethods } = await import(F + 'drawer-body.js'), { default: planner } = await import(F + 'drawer.js'), { groundMarks } = await import(F + 'ground-levels.js');
const copy = (x) => JSON.parse(JSON.stringify(x)), near = (a, b, m, by = 0.011) => assert.ok(Math.abs(a - b) <= by, `${m}: ${a} is not ${b}`);
const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], ring = (R, s) => R.map((a, i) => ({ id: `w${s}${i}`, a, b: R[(i + 1) % R.length], t: 0.3, floor: s })), whole = box(0, 0, 10, 8);
const home = (ceilings, floors = 2, base = 0, more = {}) => ({ v: 2, use: true, bodies: [{ id: 'k1', floors, ceiling: 2.4, base, roof: { shape: 'gable' }, ...(ceilings ? { ceilings } : {}) }], walls: Array.from({ length: floors }, (_, s) => ring(whole, s)).flat(), rooms: Array.from({ length: floors }, (_, s) => ({ id: 'r' + s, name: 'Room ' + s, floor: s, p: whole })), openings: [], ...more });

test('which floor lies at the ground goes by the height of each, in the drawing as in the house that is built', async () => {
  for (const [ceilings, floors, base, want] of [[null, 3, -2.7, 1], [[2.1], 3, -2.4, 1], [[5], 2, -3, 0], [[3, 2.1], 4, -3, 1]]) { const p = planForm(copy(home(ceilings, floors, base))); assert.equal(N.groundStorey(p), want, JSON.stringify([ceilings, base])); assert.equal(N.groundStorey(await drawn(p)), want, 'built'); }
  assert.equal(N.SLAB, 0.3); const p = planForm(copy(home([3], 2, -3))), marks = groundMarks([{ h: -3, p: box(0, 8, 10, 12) }], p, (q) => q, [0, 0, 10, 8]); assert.ok(marks.length);
});
test('the field is known: nothing is said about it, and an assistant may write it in centimetres', () => {
  assert.deepEqual(KEPT.keptNames(planForm(copy(home([3])))), []); const r = check(JSON.stringify(home([300, null]))), text = JSON.stringify(r); assert.match(text, /"ceilings":\[3(,null)?\]/); assert.ok(!/is not known here/.test(text), text.slice(0, 400));
  const f = (height, ceilings) => JSON.stringify(check(JSON.stringify(home(ceilings, 2, 0, { openings: [{ id: 'o', wall: 'w00', type: 'window', pos: 4, width: 1, height, sill: 0.5 }] })))); assert.match(f(2.2), /higher than the ceiling/); assert.ok(!/higher than the ceiling/.test(f(2.2, [3]))); assert.match(f(2.2, [null, 3]), /higher than the ceiling/);
});
test('a building that is split in two gives both parts its heights, and the wall under the roof goes by the top floor', () => {
  const L = [[0, 0], [10, 0], [10, 4], [4, 4], [4, 8], [0, 8]], f = { ...home([3, 2.2]), walls: [0, 1].flatMap((s) => ring(L, s)), rooms: [0, 1].map((s) => ({ id: 'r' + s, name: 'R', floor: s, p: L })) }, said = [];
  const t = Object.assign(Object.create(planner), krMethods, { plan: planForm(copy(f)), said, storey: 0, kr: 'k1', hist: [], forward: [], k: { _hass: { states: {} } }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, after() {}, notify() {}, drawSide() {}, draw() {}, updStorey() {} });
  assert.equal(t.krTop(t.plan.bodyList[0]), 2.2); t.krShare(t.plan.bodyList[0]); assert.equal(t.plan.bodyList.length, 2); assert.deepEqual(copy(t.plan.bodyList[1].ceilings), [3, 2.2]);
});
test('the floors apart: every floor is cut at its own height', async () => {
  const { floorsOf, gapFor } = await import(F + 'floors-apart.js'), reach = [0, 0, 8, 6], info = { n: 3, h: 3.3, base: 0, ground: 0, at: [0, 3.3, 5.7, 8.4] }, bits = (y, h) => { const o = new THREE.Mesh(new THREE.BoxGeometry(1, h, 1), new THREE.MeshBasicMaterial()); o.position.set(4, y, 3); o.updateMatrixWorld(true); return floorsOf(o, info, reach).bits; };
  assert.deepEqual([bits(1.5, 1), bits(3, 0.3), bits(4, 1), bits(5.6, 0.1), bits(6, 0.4), bits(4.5, 4)], [1, 1, 2, 2, 4, 7]); const same = { n: 3, h: 2.4 }; near(gapFor(info, reach, 0), gapFor(same, reach, 0), 'the lowest floor decides how far apart');
});
test('when the drawing is saved the furniture and the lamps upstairs go with their floor, and stay when nothing is changed', async () => {
  const x = home(null), [X, Z] = P.planMode(planForm(copy(x))).m([5, 4]), chair = (y) => ({ type: 'armchair', nameLabel: 'Chair', x: X, z: Z, y, aimDir: 0, m: [80, 80, 90], f: ['#888888', '#777777'] }), errors = [];
  const store = { sg_planritning: x, sg_foremal: { fm_down00001: chair(0), fm_up0000001: chair(2.7) }, sg_lampor_pos: { 'light.up': [X, Z, { modeKey: 'roof', h: 4.9 }], 'light.down': [X, Z, { modeKey: 'roof', h: 2.2 }] } };
  const open = async () => { const k = { _data: await P.buildHouseEverything(planForm(copy(store.sg_planritning))), _plan: planForm(copy(store.sg_planritning)), _hass: { states: {} }, _fmStorage: {}, shadowRoot: { querySelector: () => null }, _message() {}, _error: (...a) => errors.push(a), async _buildAbout() {},
    async _others(key, change, form) { let v = copy(store[key] || {}); if (form) v = form(v); const r = change(v); if (r && r.write === null) return v; v = (r && r.write) || v; store[key] = copy(form?.persist ? form.persist(v) : v); return store[key]; } };
    const t = Object.assign(Object.create(planner), krMethods, { plan: planForm(copy(store.sg_planritning)), k, modeEl: {}, modeKey() {}, storey: 0, kr: 'k1', hist: [], forward: [], fieldBack: [], fieldAgain: [], groundWas: null, dlg: { open: true, dispatchEvent() {}, close() {}, querySelector: () => null, querySelectorAll: () => [] },
      draw() {}, drawSide() {}, updTools() {}, updStorey() {}, updHouse() {}, updFinish() {}, r3Upd() {}, tallySuggestion() {}, ulCancel() {}, ulAfterSave() {}, collisionAway() {}, example: () => false, ul: () => true, notify() {}, want: true }); t.saved = JSON.stringify(t.drawingPart(t.plan)); t.base = t.cannon(t.plan); return t; };
  const BUTTON = { setAttribute() {}, removeAttribute() {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {} }, type = (t, s, value) => t.krOthers({ value, dataset: { krf: 'storeyceil', storey: String(s), body: 'k1' }, setAttribute() {} }), at = () => [store.sg_foremal.fm_down00001.y, store.sg_foremal.fm_up0000001.y, store.sg_lampor_pos['light.down'][2].h, store.sg_lampor_pos['light.up'][2].h];
  const a = await open(); type(a, 0, '3'); await a.save(BUTTON); assert.deepEqual(errors, []); assert.deepEqual(copy(store.sg_planritning.bodies[0].ceilings), [3]); assert.deepEqual(at(), [0, 3.3, 2.8, 5.5]);
  const b = await open(); b.plan.nameLabel = 'Another name'; await b.save(BUTTON); assert.deepEqual(at(), [0, 3.3, 2.8, 5.5]); const c = await open(); type(c, 0, ''); await c.save(BUTTON); assert.deepEqual(at(), [0, 2.7, 2.2, 4.9], 'and back'); assert.ok(!('ceilings' in (planForm(store.sg_planritning).bodyList[0]))); assert.deepEqual(errors, []);
});
