/* What the drawing tool does not know is kept, what it cannot use is told, and the ground is drawn in several levels. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), F = new URL('fn/', base);
const { default: planner } = await import(new URL('drawer.js', F)), { outdoorMethods } = await import(new URL('drawer-outdoor.js', F)), { krMethods } = await import(new URL('drawer-body.js', F)), { normPlan, buildHouseEverything, planMode, OUTDOOR } = await import(new URL('planbuild.js', F));
const { planForm, planToStorage } = await import(new URL('planbuild-format.js', F)), K = await import(new URL('plan-kept.js', F)), { groundRise } = await import(new URL('ground-height.js', F)), { check } = await import(new URL('plan-check.js', F)), { kindOf } = await import(new URL('ground-levels.js', F));
const say = (s, v = {}) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m), copy = (x) => JSON.parse(JSON.stringify(x)), sq = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const HOME = () => ({ v: 2, name: 'Home', bodies: [{ id: 'k1', floors: 1, ceiling: 2.4, roof: { shape: 'gable', pitch: 27 } }], walls: sq(0, 0, 8, 6).map((a, i, p) => ({ id: 'w' + i, a, b: p[(i + 1) % 4], t: 0.3, floor: 0 })),
  rooms: [{ id: 'r1', name: 'Room', floor: 0, p: sq(0, 0, 8, 6) }], openings: [{ id: 'o1', wall: 'w0', type: 'window', pos: 6, width: 1.2 }], plot: { p: sq(-12, -12, 34, 30) } });
const round = (x) => copy(planToStorage(planForm(x)));
function hand(plan) {
  const said = []; return Object.assign(Object.create(planner), krMethods, outdoorMethods, { plan, said, k: { _hass: { states: {} } }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, hist: [], forward: [], fieldBack: [], fieldAgain: [], krMode: 'plot',
    draw() {}, drawSide() {}, updTools() {}, updStorey() {}, updHouse() {}, updFinish() {}, tallySuggestion() {}, ulCancel() {}, ul: () => true, notify(t) { if (t) said.push(t); }, modeKey(t) { said.push(t); }, modeEl: {} });
}

test('a field that nobody here knows is still in the file: on the house, a building, a wall, a room and a window', () => {
  const x = HOME(); x.solar = { panels: [1, 2] }; x.outdoorLamps = [{ ent: ['light.a'], p: [[0, 1, 2]] }]; x.bodies[0].year = 1968; x.walls[1].insulation = 0.2; x.rooms[0].heating = 'floor'; x.openings[0].glazing = 3;
  const y = round(x); assert.deepEqual([y.solar, y.outdoorLamps, y.bodies[0].year, y.walls[1].insulation, y.rooms[0].heating, y.openings[0].glazing], [x.solar, x.outdoorLamps, 1968, 0.2, 'floor', 3]);
  assert.deepEqual(round(y), y); assert.deepEqual(K.keptNames(planForm(x)).sort(), ['glazing', 'heating', 'insulation', 'outdoorLamps', 'solar', 'year']);
  assert.match(K.keptText(planForm(x), say), /^Not drawn, but kept in the drawing: solar, outdoorLamps/); assert.equal(K.keptText(planForm(HOME()), say), '');
});
test('a small house that is saved in the older form is saved in the newer one when it has something to keep', () => {
  const small = { wallList: [{ id: 'a', a: [0, 0], b: [4, 0], t: 0.15, storey: 0 }] }; assert.equal(planToStorage(normPlan(small)).v, 1); const y = planToStorage(normPlan({ ...small, pool_pump: 'x' })); assert.deepEqual([y.v, y.pool_pump], [2, 'x']); assert.equal(planForm(y).kept.pool_pump, 'x');
});
test('names that could do harm, empty fields and the wrapping of a file are not carried', () => {
  const x = JSON.parse('{"wallList":[],"__proto__":{"bad":1},"constructor":1,"type":"sg-husritning","version":1,"created":"now","a b":1,"nothing":[],"none":null}'); const p = normPlan(x); assert.equal(p.kept, undefined); assert.equal({}.bad, undefined);
});
test('a drawing from another place replaces the whole, and undo gives back what was kept', () => {
  const m = hand(planForm({ ...HOME(), solar: 1 })); m.before(); Object.assign(m.plan, m.drawingPart(planForm(HOME()))); assert.equal(m.plan.kept, null); assert.ok(!('solar' in planToStorage(m.plan))); m.undo(); assert.equal(m.plan.kept.solar, 1);
});
test('what cannot be used is told with how many, and nothing is said when all is used', () => {
  const x = HOME(); x.walls.push({ id: 'dot', a: [1, 1], b: [1, 1.01], t: 0.1, floor: 0 }); x.openings.push({ id: 'o2', wall: 'gone', type: 'door', pos: 1 }); x.ground = Array.from({ length: OUTDOOR.mark + 3 }, () => ({ kind: 'grass', p: sq(0, 0, 1, 1) }));
  assert.equal(K.goneText(x, planForm(x), say), 'Cannot be used and disappears when you save: walls: 1, doors and windows: 1, ground surfaces: 3. Keep a copy of the file if you need it.'); assert.equal(K.goneText(HOME(), planForm(HOME()), say), '');
  assert.equal(K.goneText({ ...HOME(), building: { type: 'apartment' } }, planForm({ ...HOME(), building: { type: 'apartment' }, trees: [{ x: 1, z: 1 }] }), say), '', 'the plot is not shown for a flat');
  const r = check({ ...HOME(), ground: x.ground }); assert.deepEqual(r.wrong, [['{a} could not be used.', { a: ['ground surfaces: {n}', { n: 3 }] }]]);
});
test('a file that is read keeps the trim and the passages, and says what it does not know', () => {
  const x = HOME(); x.trim = { casing: 0.09 }; x.openings[0] = { id: 'o1', wall: 'w0', type: 'door', pos: 3, passage: 'wall', trim: { color: '#ffffff' } }; x.terrain = { heights: [] }; const r = check(x);
  assert.deepEqual(r.fixed, [['{a} is not known here. It is kept in the drawing, but not drawn.', { a: 'terrain' }]]); assert.equal(r.plan.trim.casing, 0.09); assert.equal(r.plan.openings[0].passage, 'wall'); assert.ok(r.plan.openings[0].trim); assert.ok(r.plan.kept.terrain);
});
test('a window that no longer fits when its wall is shortened is told, and undo brings it back; one whose wall is removed says nothing more', () => {
  const m = hand(planForm(HOME())); m.before(); m.plan.wallList[0].b = [0.3, 0]; m.after('Shorter.'); assert.equal(m.plan.openings.length, 0); assert.match(m.said.at(-1), /^Shorter\. A door or window no longer fits/); m.undo(); assert.equal(m.plan.openings.length, 1);
  m.plan.wallList.shift(); m.after('Gone.'); assert.equal(m.said.at(-1), 'Gone.'); assert.equal(m.plan.openings.length, 0);
});

const tapAll = (m, p) => p.forEach((q) => m.outdoorPoint(q));
test('a terrace, a hollow in it and a bank are drawn with the finger, listed, changed and undone', () => {
  const m = hand(planForm(HOME())); m.tools = 'thojd'; m.heightChoose('area'); m._groundH = 0.6; const terrace = sq(10, -4, 6, 6); tapAll(m, [...terrace, terrace[0]]); assert.deepEqual(m.plan.height, [{ h: 0.6, p: terrace }]); assert.equal(m.roomP, null);
  m._groundH = 0.2; tapAll(m, sq(12, -2, 2, 2)); assert.equal(m.finishKind(), 'Close the area'); m.finish(); assert.equal(m.plan.height.length, 2);
  m.heightChoose('line'); m._groundH = -0.5; tapAll(m, [[-8, -8], [-8, 0]]); assert.equal(m.finishKind(), 'Finish the line'); tapAll(m, [[-8, 8], [-8, 8]]); assert.deepEqual(m.plan.height[2], { h: -0.5, p: [[-8, -8], [-8, 0], [-8, 8]], line: true });
  m.heightChoose('point'); m._groundH = 1; m.outdoorPoint([-4, 12]); assert.deepEqual(m.plan.height.map(kindOf), ['area', 'area', 'line', 'point']);
  const html = m.heightList(); for (const s of ['Level area 1 (36 m²)', 'Level area 2 (4 m²)', 'Height line 1 (16', 'Height point 4 (']) assert.ok(html.includes(s), s);
  assert.equal(m.outdoorOthers({ dataset: { ute: 'ghh:0' }, value: '0,8' }), true); assert.equal(m.plan.height[0].h, 0.8); m.outdoorOthers({ dataset: { ute: 'ghp:0' }, value: '10; -4\n16; -4\n16; 3' }); assert.equal(m.plan.height[0].p.length, 3);
  m.outdoorOthers({ dataset: { ute: 'ghp:0' }, value: '10; -4' }); assert.match(m.said.at(-1), /at least three corners/); assert.equal(m.plan.height[0].p.length, 3);
  m.outdoorClick('gbort', 'height.1'); assert.equal(m.plan.height.length, 3); m.undo(); assert.equal(m.plan.height.length, 4); assert.deepEqual(planForm(round(planToStorage(m.plan))).height, m.plan.height, 'saved and read again');
  m.heightChoose('area'); m.heightAdd(sq(0, 0, 0.1, 0.1)); assert.match(m.said.at(-1), /too small/); assert.match(m.heightPanel(), /aria-pressed="true">A level area/);
});
test('two levels beside each other, the house stays level, and a surface and a thing follow the ground', async () => {
  const P = planForm({ ...HOME(), heights: [{ h: 0.6, p: sq(9, -4, 6, 6) }, { h: -0.4, p: sq(9, 2, 6, 6) }, { h: 0.1, p: sq(11, -2, 2, 2) }], ground: [{ id: 'g', kind: 'gravel', p: sq(10, -3, 1, 1) }] }), d = await buildHouseEverything(P), { dx, dz } = planMode(P), at = (x, z) => Math.round(groundRise(d, x + dx, z + dz) * 1000) / 1000;
  assert.deepEqual([at(10, 0), at(10, 5), at(12, -1)], [0.6, -0.4, 0.1], 'each area is level, and the smaller one counts');
  for (const [x, z] of [[4, 3], [0, 0], [8.4, 3], [-0.4, 3], [4, 6.4]]) assert.equal(at(x, z), 0, `the ground at the house, ${x}, ${z}`);
  assert.ok(at(8.7, -1) > 0 && at(8.7, -1) < 0.6, 'between the wall and the terrace it slopes'); const y = d.object.find((o) => o.n === 'mark_gravel_g').d[0].p.filter((_, i) => i % 3 === 1); assert.ok(Math.abs(Math.max(...y) / 100 - (d.mark.level + 0.6 + 0.03)) < 0.002);
  const g = d.object.find((o) => o.n === 'ground_plot').d[0].p.filter((_, i) => i % 3 === 1); assert.ok(Math.max(...g) / 100 > d.mark.level + 0.59 && Math.min(...g) / 100 < d.mark.level - 0.39);
});
test('a home with only points has the same ground as before', async () => {
  const { drawnHeights } = await import(new URL('ground-height.js', F)), P = planForm({ ...HOME(), heights: [{ x: 12, z: 3, h: 1 }] }), d = await buildHouseEverything(P), { bx, m, dx, dz } = planMode(P); assert.deepEqual(d.mark.heights, drawnHeights([{ x: 12 + dx, z: 3 + dz, h: 1 }], [...m([bx[0], bx[1]]), ...m([bx[2], bx[3]])]));
});
test('broken heights are left out of the ground', async () => {
  const d = await buildHouseEverything(planForm({ ...HOME(), heights: [{ h: 1, p: [[1, 1]] }, { h: 1, p: 'x' }, { h: 1, p: [[1, 1], [2, 2]] }, null, { x: 'a', z: 1, h: 2 }] })); assert.equal(d.mark.heights, undefined);
});
test('a roof with a shape of its own says so, has no fields that do nothing, and is replaced when a shape is chosen', async () => {
  const flat = [[0, 3, 0], [8, 3, 0], [8, 4.5, 3], [0, 4.5, 3]], x = HOME(); x.bodies[0].roof = { shape: 'gable', pitch: 27, color: '#788195', panels: [{ corners: flat, offset: [0, -0.2, 0] }, { corners: flat.map(([a, b, c]) => [a, b, 6 - c]), offset: [0, -0.2, 0] }] };
  const m = hand(planForm(x)); Object.assign(m, { krMode: 'roof', kr: 'k1', krPart: null }); const panel = () => { const el = { innerHTML: '' }; m.krRoofPanel(el); return el.innerHTML; }, roof = () => m.plan.bodyList[0].roof, press = (v) => m.krClick({ dataset: { kr: v } });
  assert.match(panel(), /a shape of its own from the file, 2 surfaces/); assert.doesNotMatch(panel(), /data-krf="(slope|ridge|eaves|up)"|aria-pressed="true"|part:/); assert.match(panel(), /data-krf="cover"/);
  press('form:gableRoof'); assert.ok(!roof().panels); assert.equal(roof().colour, '#788195', 'the colour stays'); assert.match(m.said.at(-1), /Undo brings it back/); assert.match(panel(), /data-krf="slope"/); assert.doesNotMatch(panel(), /of its own from the file/);
  const drawn = (await buildHouseEverything(m.plan)).object.map((o) => o.n).filter((n) => /^(roof|tak)/.test(n)); assert.ok(drawn.length, 'a new roof is drawn'); m.undo(); assert.equal(roof().panels.length, 2); press('form:gableRoof'); const n = m.said.length; press('form:hipRoof'); assert.ok(!/from the file/.test(m.said.slice(n).join()));
});
