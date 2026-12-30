import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const WWW = '../custom_components/windowlit/www/windowlit/';
const { outdoorMethods } = await import(WWW + 'fn/drawer-outdoor.js');
const drawer = (await import(WWW + 'fn/drawer.js')).default;
const { normPlan, planMode, buildHouse } = await import(WWW + 'fn/planbuild.js');
const { planToStorage, planForm } = await import(WWW + 'fn/planbuild-format.js');
const { buildNeighbour } = await import(WWW + 'fn/planbuild-neighbors.js');
const { buildGround } = await import(WWW + 'fn/planbuild-ground.js');
const { roadGap } = await import(WWW + 'fn/road-place.js');
const { homePoint } = await import(WWW + 'fn/house-place.js');

const HOME = { latitude: 59, longitude: 18 }, M = 111320, ML = M * Math.cos(59 * Math.PI / 180);
const wall = (id, a, b) => ({ id, a, b, t: 0.2 });
const house = (extra = {}) => normPlan({ v: 1, use: true, north: 0, wallList: [wall('w1', [0, 0], [10, 0]), wall('w2', [10, 0], [10, 8]), wall('w3', [10, 8], [0, 8]), wall('w4', [0, 8], [0, 0])], room: [], openings: [], plot: { p: [[-8, -8], [18, -8], [18, 16], [-8, 16]] }, ...extra });
/** The neighbourhood as the integration stores it; roads given in the drawing's metres. */
function osm(plan, roads, fetched = '2026-12-23') {
  const m = planMode(plan), [hx, hz] = homePoint(plan), dx = m.dx - hx, dz = m.dz - hz;
  return { v: 1, fetched, buildings: [], woods: [], roads: roads.map(([name, p, type = 'residential']) => ({ name, type, p: p.map(([x, z]) => [HOME.latitude - (z + dz) / M, HOME.longitude + (x + dx) / ML]) })) };
}
const MAIN = ['Main Street', [[-90, 18], [90, 18]]], BACK = ['Back Lane', [[-90, -14], [90, -14]]];

async function open(plan, store) {
  const d = Object.create(drawer);
  Object.assign(d, outdoorMethods, { plan, hist: [], forward: [], said: [], tools: 'tgrans', krMode: 'plot', view: { s: 10, cx: 5, cz: 4 }, dlg: { querySelector: () => null }, k: { _hass: { config: HOME }, _readOut: async () => store.now },
    notify(t, error) { this.said.push([t, !!error]); }, drawSide() {}, draw() {}, modeKey() {}, after() {}, ul: () => ({}), size: () => ({ w: 390, h: 400, d: 1 }) });
  await d.outdoorNeighbourRead(); return d;
}
const panel = (d) => { const el = { innerHTML: '', querySelector: () => null }; d.outdoorPanel(el); return el.innerHTML; };
const type = (d, value, id = 'dist') => d.outdoorOthers({ dataset: { ute: 'road:' + id }, value });
const main = (d) => d.outdoorRoads().near.find((x) => x.nameLabel === 'Main Street');

test('the panel: nothing without a neighbourhood, then what is missing, then the roads', async () => {
  const plan = house(), none = await open(plan, { now: null });
  assert.doesNotMatch(panel(none), /Roads by the plot/);
  const bare = house(); delete bare.plot;
  assert.match(panel(await open(bare, { now: osm(plan, [MAIN]) })), /Draw the plot boundary first/);
  assert.match(panel(await open(plan, { now: osm(plan, [['Far', [[-90, 120], [90, 120]]]]) })), /No road on the map runs within 40 m/);
  const html = panel(await open(plan, { now: osm(plan, [MAIN, BACK, ['<b>x', [[30, -90], [30, 90]]]]) }));
  assert.match(html, /<option[^>]* selected>Main Street</); assert.match(html, /Back Lane/); assert.match(html, /1\.00 m in on the plot, so it is moved out/);
  assert.doesNotMatch(html, /<b>x/); assert.doesNotMatch(html, /roadmap/);
  for (const id of ['rtu-road', 'rtu-roadd']) assert.match(html, new RegExp(`<label for="${id}">`));
  assert.match(html, /aria-describedby="rtu-roadn rtu-roadm"/); assert.match(html, /id="rtu-roadn"/); assert.match(html, /id="rtu-roadm"/);
});

test('a distance is saved in the drawing, survives saving and a new fetch, and can be undone and taken back', async () => {
  const plan = house(), store = { now: osm(plan, [MAIN, BACK]) }, d = await open(plan, store);
  assert.ok(Math.abs(main(d).gap - 0.03) < 0.03);
  type(d, '0,3');
  assert.deepEqual(d.said.at(-1), ['Main Street now runs 0.30 m from the plot boundary. You can undo it.', false]);
  assert.equal(d.plan.plot.roads.length, 1); assert.ok(Math.abs(main(d).gap - 0.3) < 0.05);
  assert.match(panel(d), /Main Street \(set by you\)/); assert.match(panel(d), /value="0\.30"/); assert.match(panel(d), /data-kr="outdoor:roadmap"/);
  type(d, '0,5'); assert.equal(d.plan.plot.roads.length, 1, 'the same road once');
  d.undo(); assert.equal(d.plan.plot.roads[0].d, 0.3); d.undo(); assert.equal(d.plan.plot.roads, undefined); d.doAbout(); assert.equal(d.plan.plot.roads[0].d, 0.3);
  const saved = JSON.parse(JSON.stringify(planToStorage(d.plan)));
  store.now = osm(plan, [['New Road', [[60, -90], [60, 90]]], BACK, ['Main Street', [[-90, 18.4], [90, 18.4]]]], '2027-01-10');
  const e = await open(planForm(saved), store);
  assert.ok(Math.abs(main(e).gap - 0.3) < 0.05); assert.equal(main(e).d, 0.3);
  // the same place in the 3D model, when it gets the distances
  const m = buildHouse(e.plan, { lat: 59, lon: 18 }); buildGround(m, e.plan);
  buildNeighbour(m, store.now, { lat: 59, lon: 18, north: m.surroundings.geo.north, places: e.plan.plot.roads });
  const v = m.surroundings.roads.find((x) => x.nameLabel === 'Main Street');
  assert.ok(Math.abs(roadGap(v.p, v.width, m.plotBoundary) - 0.3) < 0.05); assert.deepEqual(Object.keys(v), ['nameLabel', 'width', 'p']);
  e.outdoorClick('roadmap'); assert.equal(e.plan.plot.roads, undefined); assert.match(e.said.at(-1)[0], /back where the map has it/);
  assert.ok(main(e).gap >= 0 && main(e).gap < 0.06);
});

test('without distances the 3D model still keeps the road off the plot', () => {
  const plan = house(), m = buildHouse(plan, { lat: 59, lon: 18 }); buildGround(m, plan);
  buildNeighbour(m, osm(plan, [MAIN]), { lat: 59, lon: 18, north: m.surroundings.geo.north });
  assert.ok(roadGap(m.surroundings.roads[0].p, 6, m.plotBoundary) >= 0);
  delete plan.plot; const n = buildHouse(plan, { lat: 59, lon: 18 });
  buildNeighbour(n, osm(plan, [MAIN]), { lat: 59, lon: 18, north: n.surroundings.geo.north });
  assert.equal(n.surroundings.roads[0].p.length, 2, 'no plot: as on the map');
});

test('two streets: the picked one moves, the other keeps its place', async () => {
  const plan = house(), d = await open(plan, { now: osm(plan, [MAIN, BACK]) });
  type(d, /value="(Back Lane[^"]*)"/.exec(panel(d))[1], 'pick');
  type(d, '2'); assert.equal(d.outdoorRoad().nameLabel, 'Back Lane'); assert.ok(Math.abs(d.outdoorRoad().gap - 2) < 0.05); assert.equal(main(d).d, null);
  type(d, /value="(Main Street[^"]*)"/.exec(panel(d))[1], 'pick'); type(d, '1');
  assert.deepEqual(d.plan.plot.roads.map((x) => [x.name, x.d]), [['Back Lane', 2], ['Main Street', 1]]);
});

test('a wrong distance is refused and changes nothing', async () => {
  const plan = house(), d = await open(plan, { now: osm(plan, [MAIN]) });
  for (const v of ['', 'near', '-1', '21']) { type(d, v); assert.deepEqual(d.said.at(-1), ['Enter a distance between 0 and 20 metres.', true]); }
  assert.equal(d.hist.length, 0); assert.equal(d.plan.plot.roads, undefined);
});

test('a new boundary keeps the distances, and the drawing shows the road, the map line and the measure', async () => {
  const plan = house(), d = await open(plan, { now: osm(plan, [MAIN, BACK]) });
  type(d, '0.3'); d.roomP = [[-8, -8], [18, -8], [18, 15], [-8, 15]]; d.outdoorClose();
  assert.equal(d.plan.plot.roads[0].d, 0.3); assert.ok(Math.abs(main(d).gap - 0.3) < 0.05);
  const texts = [], dashes = []; const x = new Proxy({}, { get: (_, k) => (k === 'fillText' ? (t) => texts.push(t) : k === 'setLineDash' ? (v) => dashes.push(v.length) : () => {}), set: () => true });
  d.outdoorDraw(x);
  assert.ok(texts.includes('Main Street · 0.30 m'), texts.join()); assert.ok(texts.includes('Back Lane')); assert.ok(dashes.length >= 4);
});
