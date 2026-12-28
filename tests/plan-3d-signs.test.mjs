// The live plan of the 3D card has the dots and the signs of the quick card, the house lies beside the buttons, and the view is called Plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/', F = W + 'fn/', read = (f) => readFileSync(new URL(W + f, import.meta.url), 'utf8'), { THREE } = await import(W + 'overview.js');
const P = await import(F + 'plan-signs.js'), S = { ...await import(F + 'lamp-spots.js'), ...await import(F + 'quick-outside.js') }, { besideButtons } = await import(F + 'drawing2d.js'), { planView, half, PLAN_FOV } = await import(F + 'plan-camera.js');
const { needsLive } = await import(F + 'plan-floor.js'), { render, sizeOf } = await import(F + 'sk-plan.js'), { layer } = await import(F + 'sk-vy.js');
const lamp = (state) => ({ state, attributes: {} }), states = { 'light.a': lamp('on'), 'light.b': lamp('off'), 'light.out': lamp('on') };
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) < e, `${a} against ${b}`);
/** Seen straight from above: 20 metres wide and high, north up. */
const proj = (x, y, z) => [x / 20, z / 20];
const home = () => {
  const m = {}, scene = new THREE.Scene(), put = (e, x, y, z) => { m[e] = new THREE.MeshBasicMaterial(); const o = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), m[e]); o.position.set(x, y, z); scene.add(o); };
  put('light.a', 4, 2.4, 4); put('light.b', 9, 2.4, 3); put('light.out', 15, 1, 15);
  return { _scen: scene, _lamps: Object.keys(m).map((ent) => ({ ent, m: m[ent] })), _data: { room: [{ id: 'k', box: [2, 2, 6, 6] }, { id: 'h', box: [6, 2, 10, 6] }, { id: 'up', box: [2, 2, 6, 6], y: 2.7, storey: 1 }], roomGroups: [{ id: 'k', nameLabel: 'Kitchen', room: ['k'], light: ['light.a'] }, { id: 'h', nameLabel: 'Hall', room: ['h'], light: ['light.b'] }, { id: 'up', nameLabel: 'Attic', room: ['up'], light: [] }] } };
};
test('the live plan gives the rooms and lamps of the floor that is shown, in the form of a saved picture', () => {
  const k = home(), c = S.lampCentres(k), f = P.fileOf(k, S, c, proj, 1, states); assert.deepEqual(f.room.map((r) => r.id), ['k', 'h']);
  assert.deepEqual(f.room[0].box, [0.1, 0.1, 0.3, 0.3]); near(f.room[0].lamps[0].xy[0], 0.2); near(f.room[1].lamps[0].xy[1], 0.15);
  assert.deepEqual(f.outside.map((l) => l.light), [['light.out']]); near(f.outside[0].at[0], 0.75);
  assert.deepEqual(P.fileOf(k, S, c, proj, 3.7, states).room.map((r) => r.id).sort(), ['h', 'up'], 'upstairs: the room below it is covered');
});
test('a lamp beside the frame keeps its place there, it is not drawn on the edge', () => { assert.deepEqual(S.lampSpots({ 'light.a': [30, 1, 4] }, ['light.a'], proj, 1, states)[0].xy, [1.5, 0.2]); });
const rect = (l, t, w, h) => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h });
const frame = (els) => ({ clientWidth: 600, clientHeight: 700, getBoundingClientRect: () => rect(10, 20, 600, 700), querySelectorAll: (q) => els.filter((e) => q.includes('.pk') || !e.pin).map((e) => ({ getBoundingClientRect: () => e.r })) });
test('what lies on the picture is told in the picture, without what is hidden, and pins only when they are asked for', () => {
  const k = { _frame_el: frame([{ r: rect(20, 30, 50, 44) }, { r: rect(0, 0, 0, 0) }, { r: rect(110, 220, 24, 24), pin: true }]) };
  assert.deepEqual(P.takenOn(k).slice(4), [[10, 10, 60, 54], [100, 200, 124, 224]]); assert.deepEqual(P.takenOn(k, false).slice(4), [[10, 10, 60, 54]]); assert.deepEqual(P.takenOn({}), []);
});
test('the house is as large as it can be beside the buttons, and no room lies under one', () => {
  const boxes = [[0, 0, 12, 4], [0, 4, 5, 9]], W0 = 614, H0 = 704, taken = [[8, 314, 94, 390], [10, 10, 158, 56], [404, 10, 604, 54], [8, 596, 110, 644]];
  for (const az of [0, 90, 180, 270]) {
    const v0 = planView(boxes, az, null, W0 / H0, 0.13), v = besideButtons(v0, boxes, W0, H0, taken), [ux, uz] = v.up, px = H0 / (2 * v.pos[1] * half(PLAN_FOV)); assert.ok(v.pos[1] < v0.pos[1] * 1.35, 'not much smaller');
    for (const [x0, z0, x1, z1] of boxes) {
      const q = [[x0, z0], [x1, z1]].map(([x, z]) => { const dx = x - v.goal[0], dz = z - v.goal[2]; return [W0 / 2 + (dx * -uz + dz * ux) * px, H0 / 2 - (dx * ux + dz * uz) * px]; }), b = [Math.min(q[0][0], q[1][0]), Math.min(q[0][1], q[1][1]), Math.max(q[0][0], q[1][0]), Math.max(q[0][1], q[1][1])];
      assert.ok(b[0] >= 0 && b[1] >= 0 && b[2] <= W0 && b[3] <= H0, 'in the frame'); for (const t of taken) assert.ok(!(b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]), `az ${az}: ${b} under ${t}`);
    }
  }
});
test('another floor than the one in the picture, and floors apart, need the live plan', () => {
  const k = { _displayMode: 1, _data: { room: [{ id: 'a', box: [0, 0, 1, 1], y: 0, storey: 0 }, { id: 'b', box: [0, 0, 1, 1], y: 2.7, storey: 1 }] } };
  assert.ok(!needsLive({ ...k, _storeys: { selected: -1 } })); assert.ok(!needsLive({ ...k, _storeys: { selected: 0 } })); assert.ok(needsLive({ ...k, _storeys: { selected: 1 } })); assert.ok(needsLive({ ...k, _storeys: { selected: -1, apart: {} } }));
});
test('a plan that has been turned is told from one that has not', () => {
  const c = new THREE.PerspectiveCamera(20, 1, 1, 100); c.position.set(0, 50, 0.05); c.lookAt(0, 0, 0); c.updateMatrixWorld(); const up = P.upOf(c); near(up[1], -1); assert.ok(P.sameWay(up, [0, -1])); assert.ok(!P.sameWay(up, [0.05, -0.9987]));
});
test('under the 3D card there is no second compass, and no sign where the card has its buttons', () => {
  const h = { states, language: 'en' }, r = { id: 'k', nameLabel: 'Kitchen', temp: '', yta: 1, box: [0, 0, 1, 1], poly: [[0, 0], [1, 0], [1, 1], [0, 1]], lights: [], lamps: [] };
  assert.match(render(h, [r], { W: 400, H: 400 }), /kompass/); const html = render(h, [r], { W: 400, H: 400, compass: false, taken: [[150, 150, 250, 250]] }); assert.doesNotMatch(html, /kompass/); assert.doesNotMatch(html, /<text x="200" y="20/);
  assert.match(layer.toString(), /compass/); assert.deepEqual(sizeOf(Math.min(844, 280 * 1.5), false), [4, 2.5], 'a phone lying down has the small dots');
});
test('the view is called Plan, and the Design tab is still Planera in Swedish', async () => {
  const file = ['../custom_components/windowlit/lang/sv.json', '../../lang/sv.json'].map((f) => new URL(f, import.meta.url)).find((f) => existsSync(f)), sv = JSON.parse(readFileSync(file, 'utf8')), { t } = await import(F + 'lang.js'), { ROWS } = await import(F + 'phone-view.js');
  assert.equal(sv['Plan (view)'], 'Plan'); assert.equal(sv.Design, 'Planera');
  assert.match(read('fn/mode-bar.js'), /planera: "Design"/);
  assert.match(read('fn/planning-sheet.js'), /super\(k, "planera", "Design"\)/);
  assert.match(read('functions.js'), /id: "planera", nameLabel: "Design"/); assert.equal(t({ language: 'en' }, 'Plan (view)'), 'Plan');
  assert.match(read('windowlit-card.js'), /class="io v2d"[^>]*data-word="Plan \(view\)">Plan</); assert.equal(ROWS.find((r) => r[0] === '.v2d')[1], 'Plan (view)');
  for (const f of ['windowlit-card.js', 'fn/drawing2d.js', 'fn/phone-view.js']) assert.doesNotMatch(read(f), /[">]2D\b|2D plan"/);
});
test('the 3D card has the same two choices as the quick card, shown until they are turned off', async () => {
  const { house3dForm } = await import(F + 'editor.js'), form = house3dForm(), quick = read('fn/quick-editor.js');
  for (const n of ['lamp_dots', 'room_signs']) { const s = form.schema.find((x) => x.name === n); assert.deepEqual(s.selector, { boolean: {} }); assert.equal(s.default, true); assert.ok(quick.includes(`${n}: "${form.computeLabel(s)}"`)); }
});

test('both inert plan layers give the canvas full names even without a visible sign', () => {
  const room = [{ nameLabel: 'A very long room name' }, { nameLabel: 'WC' }];
  const layer = Object.assign(Object.create(P.PlanSigns.prototype), { el: { hidden: false }, file: { room },
    k: { _plan2d: { floor: { card: { _L: { room } } } } } });
  assert.deepEqual(layer.names, ['A very long room name', 'WC']);
  layer.el.hidden = true;
  assert.deepEqual(layer.names, ['A very long room name', 'WC']);
});
