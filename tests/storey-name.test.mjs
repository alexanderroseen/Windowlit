/* Which floor lies at the ground and what the floors are called (KALLARE): a home with a cellar, a house on a slope with doors out from two floors, and the five example homes as they were. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
await import('./lamp-home.mjs');
const W = '../custom_components/windowlit/www/windowlit/', at = (f) => import(W + 'fn/' + f);
const { groundStorey, nearestGround, storeyNames, storeyFigure } = await at('storey-name.js'), { areaRows, planOf } = await at('plan-from-areas.js'), P = await at('planbuild.js'), X = await at('extension.js');
const { frontDoor } = await at('outer-doors.js'), { groundAt } = await at('ground-height.js'), { dimensionsOf } = await at('dimensions.js'), { roomAt } = await at('room-at.js'), { check } = await at('plan-check.js');
const { planOutOfDrawing } = await at('quick-plan.js'), { shownStorey } = await at('wall-light.js'), { Storeys } = await at('floors.js');
const card = (d, h) => ({ _data: d, _room: d.room, _hass: h, _name: (x) => x });
const build = async (drawing) => { const plan = await P.readPlan(drawing); return { plan, d: await P.buildHouseEverything(plan, {}) }; };
const names = (d, h, n) => { const f = storeyNames(d, h); return Array.from({ length: n }, (_, i) => f(i)); };

// ---------- a home with a cellar, out of the floors in Home Assistant ----------
const ROOMS = { b: ['Boiler room', 'Hobby room'], g: ['Hall', 'Kitchen', 'Living room', 'Bathroom'], u: ['Bedroom', 'Office'] };
function hass(called = { b: 'Basement', g: 'Ground floor', u: 'Upstairs' }) {
  const floors = Object.fromEntries(Object.entries(called).map(([f, name], i) => [f, { floor_id: f, name, level: i - 1 }])), areas = {};
  for (const [f, l] of Object.entries(ROOMS)) l.forEach((name, i) => (areas[f + i] = { area_id: f + i, name, floor_id: f })); return { areas, floors, devices: {}, entities: {}, states: {} };
}
const cellar = async (h = hass()) => { const r = areaRows(h); return build(planOf(r.rows, r)); };

test('a cellar: the ground floor is the floor nearest the ground, in the drawing and in the house', async () => {
  const { plan, d } = await cellar(); assert.equal(groundStorey(plan), 1); assert.equal(groundStorey(d), 1);
  assert.deepEqual([0, 1, 2].map((i) => storeyFigure(d, i)), ['−1', '1', '2']); assert.equal(shownStorey(card(d)), 1);
});
test('the floors are called what they are called in Home Assistant, in the drawing and in the house', async () => {
  const h = hass({ b: 'Källarplan', g: 'Entréplan', u: 'Övervåning' }), { plan, d } = await cellar(h);
  for (const q of [plan, d]) assert.deepEqual(names(q, h, 3), ['Källarplan', 'Entréplan', 'Övervåning']);
  assert.equal(storeyNames(d, h)(1, true), 'Entréplan', 'a name keeps its capitals in a sentence');
});
test('without names in Home Assistant: Basement, Ground floor, Floor 2', async () => {
  const { plan, d } = await cellar(); for (const q of [plan, d]) assert.deepEqual(names(q, null, 3), ['Basement', 'Ground floor', 'Floor 2']);
  assert.equal(storeyNames(d, null)(1, true), 'ground floor');
  const h = hass(); delete h.floors.b; assert.deepEqual(names(d, h, 3), ['Basement', 'Ground floor', 'Upstairs'], 'one that has no name gets its own');
});
test('a cellar: a deck can be built at the front door, and no door lies in the earth', async () => {
  const { d } = await cellar(), k = card(d), D = X.outerDoors(k); assert.equal(D.length, 1); assert.equal(D[0].room.storey, 1);
  const q = X.deckByDoor(k, D[0]); assert.ok(Math.abs(q.height - 0.7) < 0.06, 'just under the floor, 0.75 m over the ground: ' + q.height); assert.equal(X.goesIn(k, q), false);
  assert.equal(frontDoor(k).room.storey, 1);
});
test('a cellar: the plot, the plan and a tap belong to the ground floor', async () => {
  const { plan, d } = await cellar(), r = d.room.find((q) => q.storey === 1), x = (r.box[0] + r.box[2]) / 2, z = (r.box[1] + r.box[3]) / 2;
  d.plotBoundary = [[-5, -5], [20, -5], [20, 20], [-5, 20]]; assert.equal(dimensionsOf(d).storey, 1); assert.ok(dimensionsOf(d, 1).plot); assert.equal(dimensionsOf(d, 0).plot, null);
  assert.equal(roomAt(d.room, x, z).storey, 1); assert.equal(roomAt(d.room, x, z, { y: -2 }).storey, 0);
  const s = planOutOfDrawing({ ...plan, use: true }, hass()); assert.deepEqual(s.groups.map((g) => g.nameLabel).sort(), [...ROOMS.g].sort());
});

// ---------- a house on a slope ----------
const wall = (id, a, b, floor) => ({ id, a, b, t: 0.3, floor }), RING = [[0, 0], [8, 0], [8, 6], [0, 6]];
const ring = (f) => RING.map((p, i) => wall(`w${f}${i}`, p, RING[(i + 1) % 4], f)), whole = (id, name, floor) => ({ id, name, floor, p: RING });
/** Two floors, a door to the south from the one and to the north from the other. base = the lower floor over the ground, area = the ground that lies at another height. */
const slope = (base, height) => build({ v: 2, use: true, bodies: [{ id: 'k1', floors: 2, ceiling: 2.4, ...(base ? { base } : {}), roof: { shape: 'gable' } }], walls: [...ring(0), ...ring(1)], rooms: [whole('low', 'Low', 0), whole('high', 'High', 1)],
  openings: [{ id: 'o1', wall: 'w02', type: 'door', pos: 4, width: 0.9 }, { id: 'o2', wall: 'w10', type: 'door', pos: 4, width: 0.9 }], ...(height ? { height } : {}) });
const SOUTH = { h: -2.4, p: [[-3, 6], [11, 6], [11, 16], [-3, 16]] }, NORTH = { h: 2.7, p: [[-3, -10], [11, -10], [11, 0], [-3, 0]] };

test('a house on a slope with the lower floor in the ground: doors out from both, and a deck at each', async () => {
  const { plan, d } = await slope(-2.4, [SOUTH]), k = card(d), D = X.outerDoors(k).sort((a, b) => a.room.storey - b.room.storey);
  assert.equal(groundStorey(plan), 1); assert.equal(groundStorey(d), 1); assert.deepEqual(names(d, null, 2), ['Basement', 'Ground floor']); assert.deepEqual(D.map((o) => o.room.storey), [0, 1]);
  for (const o of D) { const q = X.deckByDoor(k, o), top = groundAt(d, q.x, q.z) + q.height, f = o.room.y; assert.ok(Math.abs(top - f) < 0.09, `the deck lies at the floor: ${top} and ${f}`); assert.equal(X.goesIn(k, q), false); }
  assert.equal(frontDoor(k).room.storey, 1);
});
test('the same house on flat ground: the door of the cellar leads into the earth', async () => {
  const { d } = await slope(-2.4); assert.deepEqual(X.outerDoors(card(d)).map((o) => o.room.storey), [1]);
});
test('a house on a slope with the upper floor at the ground behind it: doors out from both', async () => {
  const { d } = await slope(0, [NORTH]), k = card(d), D = X.outerDoors(k).sort((a, b) => a.room.storey - b.room.storey);
  assert.equal(groundStorey(d), 0); assert.deepEqual(names(d, null, 2), ['Ground floor', 'Floor 2']); assert.deepEqual(D.map((o) => o.room.storey), [0, 1]);
  for (const o of D) { const q = X.deckByDoor(k, o); assert.ok(Math.abs(groundAt(d, q.x, q.z) + q.height - o.room.y) < 0.09); }
});
test('the rule: the nearest one, and the lower one when two are as near', () => {
  assert.equal(nearestGround([-2.4, 0.3, 3]), 1); assert.equal(nearestGround([0, 2.7]), 0); assert.equal(nearestGround([-1.35, 1.35]), 0, 'half in the ground: the lower one is the ground floor'); assert.equal(nearestGround([-1.8, 0.9]), 0);
});

// ---------- looking into the house ----------
const room3 = (d) => { const went = []; const k = { ...card(d), _scen: { add() {} }, _displayMode: 0, _roof: { children: [] }, _withoutMotion: () => true, _drawNow() {}, _message: (t) => went.push(t), _assignDisplayMode(m) { this._displayMode = m; } }; k.went = went; return k; };
const storeys = (k) => { const S = Object.create(Storeys.prototype); Object.assign(S, { k, clip: { update(...a) { S.cut = a; } }, selected: -1, apart: null, relocated: [], html_: '', el: { contains: () => false, querySelector: () => null } }); k.shadowRoot = {}; k._controls = null; return S; };
test('indoors in a house with a cellar shows the ground floor, and the whole house is seen from outside', async () => {
  const h = hass(), { d } = await cellar(h), k = room3(d); k._hass = h; const S = storeys(k), v = S.info(); assert.deepEqual([v.n, +v.h.toFixed(2), v.base, v.ground], [3, 2.7, -2.4, 1]);
  S.sv = k._assignDisplayMode; k._assignDisplayMode = (m) => { S.sv.call(k, m); S.displayMode(); };
  k._assignDisplayMode(1); assert.equal(k._storey, 1); assert.match(k.went.at(-1), /Ground floor/); assert.match(S.html_, /Basement/); assert.match(S.html_, /data-v="apart"/);
  S.choose(0); assert.equal(k._storey, 0); assert.equal(k._wallBase, -2.4); S.choose(-1); assert.equal(k._storey, null); assert.equal(k._displayMode, 0); assert.equal(k._wallBase, 0);
});
test('a drawing from an assistant: floor −1 is a basement, by number and by word', () => {
  const d = (low) => ({ v: 2, bodies: [{ id: 'k1', floors: 2, ceiling: 2.4 }], walls: [...ring(low), ...ring(0)].map((w, i) => ({ ...w, id: 'v' + i })), rooms: [whole('low', 'Low', low), whole('high', 'High', 0)], openings: [] });
  for (const low of [-1, 'basement']) { const r = check(d(low), {}); assert.equal(groundStorey(r.plan), 1, String(low)); assert.deepEqual(r.plan.room.map((q) => q.storey), [0, 1]); }
});

test('a cellar is dug free: the lawn and the wide ground over it are cut away, with soil round it, and all of it is put back', async () => {
  const THREE = await import(W + 'three.module.min.js'), { StoreyClip } = await at('floors.js');
  for (const [d, sides] of [[(await cellar()).d, 4], [(await slope(-2.4, [SOUTH])).d, 3]]) {
    const k = { ...card(d), _scen: new THREE.Scene(), _renderer: {}, _displayMode: 1 }, S = storeys(k), clip = new StoreyClip(k), info = S.info(); clip.update(info, 0);
    assert.ok(clip.top < d.mark.level - 0.16 - 0.02, `the ground of the neighbourhood lies 16 cm below the lawn, the cut is at ${clip.top}`); assert.ok(clip.top > info.base + 1.2, 'the low walls are whole');
    const soil = k._scen.getObjectByName('cellar_soil'), p = soil.geometry.attributes.position, n = soil.geometry.attributes.normal, seen = new Set(), v = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
    for (let i = 0; i < p.count; i += 3) {
      const face = v(i + 1).sub(v(i)).cross(v(i + 2).sub(v(i))); if (face.length() < 0.05) continue; face.normalize(); assert.ok(face.dot(new THREE.Vector3().fromBufferAttribute(n, i)) > 0.99, 'seen from inside');
      for (let j = 0; j < 3; j++) assert.ok(v(i + j).y >= info.base - 1e-6 && v(i + j).y <= d.mark.level + 0.01); if (Math.max(v(i).y, v(i + 1).y, v(i + 2).y) > d.mark.level - 0.1) seen.add([face.x, face.z].map(Math.round).join());
    }
    assert.equal(seen.size, sides, 'no soil where the ground lies as low as the floor'); clip.update(info, 1); assert.equal(k._scen.getObjectByName('cellar_soil'), undefined); clip.update(info, 0); clip.clear(); assert.equal(k._scen.children.length, 0);
  }
});

// ---------- the example homes ----------
const EXAMPLES = { 'flat-2-rooms': ['Floor 1'], 'flat-two-levels': ['Floor 1', 'Floor 2'], 'show-home': ['Ground floor', 'Floor 2'], 'studio-stairs': ['Ground floor', 'Floor 2'], 'villa-1-storey': ['Ground floor'] };
for (const [n, called] of Object.entries(EXAMPLES)) test(`${n}: the lowest floor is the ground floor, as before`, async () => {
  const { plan, d } = await build(JSON.parse(fs.readFileSync(new URL(`../demo_homes/${n}.json`, import.meta.url), 'utf8')));
  assert.equal(groundStorey(plan), 0); assert.equal(groundStorey(d), 0); assert.equal(dimensionsOf(d).storey, 0); assert.ok(X.outerDoors(card(d)).every((o) => !o.room.storey)); assert.deepEqual(names(d, null, called.length), called);
});

test('Roof is opt-in, keeps common meters whole and restores the camera', async () => {
  const { roofPower } = await at('floors.js'), { THREE } = await import(W + 'overview.js');
  const h = hass(), k = room3({ room: [], planItems: {} }), S = storeys(k);
  k._hass = h; S.update(h); assert.equal(S.el.hidden, true); assert.equal(S.html_, '');
  const sensor = (state) => ({ state, attributes: { unit_of_measurement: 'W' } });
  h.states['sensor.east'] = sensor('1535'); h.states['sensor.west'] = sensor('590');
  const face = (n, x, y) => ({ n, d: [{ m: 'tile', p: [x,3,0, x+2,y,0, x,3,2].map((v) => v * 100), i: [0,1,2] }] });
  k._data.object = [face('roof_a',0,4),face('roof_b',3,2)]; k._data.groups = { roof: ['roof_a','roof_b'] };
  const items = k._data.planItems;
  items.a = { x: .4, z: .4, type: 'solarRoofPanels', ent: 'sensor.east' };
  S.update(h); assert.match(S.html_, /data-v="roof" aria-pressed="false"/);
  assert.deepEqual(roofPower(k,h), [['Roof','1.5 kW']]);
  items.b = { ...items.a, x: 3.4, ent: 'sensor.west' };
  assert.deepEqual(roofPower(k,h).map((x) => x[1]), ['1.5 kW','590 W']);
  items.b.ent = items.a.ent; assert.deepEqual(roofPower(k,h), [['Solar panels','1.5 kW']]);
  h.states['sensor.east'] = sensor('unavailable'); assert.equal(roofPower(k,h)[0][1], 'No reading');
  h.states['sun.sun'] = { state: 'below_horizon' }; assert.deepEqual(roofPower(k,h), [['Solar panels','0 W'],['Night']]);
  k._controls = { target: new THREE.Vector3(), update() {} }; k._cam = { position: new THREE.Vector3(5,3,7) };
  k._fly = (_, pos) => k._cam.position.copy(pos); S.toggleRoof(); assert.ok(k._cam.position.y > 6);
  S.choose(-1); assert.deepEqual(k._cam.position.toArray(), [5,3,7]); assert.equal(S.roofView, null);
  k._fn = { limited: () => true }; S.update(h); assert.ok(S.el.hidden); assert.deepEqual(roofPower(k,h), []);
});

test('Roof reads saved ground panels, flat roofs, snow and hidden readings', async () => {
  const { roofPower } = await at('floors.js'), h = hass();
  const data = { groups: { roof: ['roof_flat'] }, object: [{ n:'roof_flat', d:[{m:'tile',p:[0,300,0,500,300,0,0,300,500],i:[0,1,2]}] }],
    planItems: { a:{type:'solarRoofPanels',x:1,z:1,entity:'sensor.roof'}, b:{type:'solarGroundPanels',ent:'sensor.ground'} } };
  h.states['sensor.roof'] = {state:'0.3',attributes:{unit_of_measurement:'kW'}};
  h.states['sensor.ground'] = {state:'17',attributes:{unit_of_measurement:'W'}};
  const k = room3(data); k._snowOn = true;
  assert.deepEqual(roofPower(k,h), [['Flat roof 1','300 W'],['Ground panels 2','17 W'],['Snow may cover the panels']]);
  k._hides = (id) => id === 'sensor.ground'; assert.doesNotMatch(JSON.stringify(roofPower(k,h)), /17 W/);
});
