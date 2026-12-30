import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The example villa has a garden, a street and neighbours, so that places, plants, lawn and neighbourhood can be tried. All of it is made up.
globalThis.self ??= globalThis; globalThis.location ??= new URL('http://localhost/');
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), load = (f) => import(new URL(f, W)), json = (f) => JSON.parse(readFileSync(new URL(f, W), 'utf8'));
const { buildHouseEverything, normPlan, planMode, OUTDOOR } = await load('fn/planbuild.js'), { planToStorage, planForm } = await load('fn/planbuild-format.js'), { check } = await load('fn/plan-check.js');
const { supportsDrawing } = await load('functions.js'), { hasMowerMap, mowerMap } = await load('fn/device-maps.js'), { plantSize } = await load('fn/plant-heights.js'), G = await load('fn/ground-height.js'), V = await load('fn/walk.js'), { roadGap } = await load('fn/road-place.js');
const VILLA = 'villa-1-storey', FLATS = ['flat-2-rooms', 'flat-two-levels'], home = (n) => json(`demo_homes/${n}.json`), villa = home(VILLA), garden = json('plants/plants.json');

const build = (plan) => { const n = plan.neighbourhood; return buildHouseEverything(plan, n ? { lat: n.at[0], lon: n.at[1], neighbourhood: n } : {}); };
const states = (plan) => ({ states: Object.fromEntries((plan.devices || []).map(([id, , , , , state, attributes]) => [id, { state, attributes }])) });
const inside = (q, P) => { let ok = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > q[1]) !== (P[j][1] > q[1]) && q[0] < (P[j][0] - P[i][0]) * (q[1] - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) ok = !ok; return ok; };
const toLine = (q, a, b) => { const x = b[0] - a[0], z = b[1] - a[1], t = Math.max(0, Math.min(1, ((q[0] - a[0]) * x + (q[1] - a[1]) * z) / (x * x + z * z || 1))); return Math.hypot(q[0] - a[0] - t * x, q[1] - a[1] - t * z); };
const line = (q, L) => Math.min(...L.slice(1).map((b, i) => toLine(q, L[i], b))), away = (q, P) => (inside(q, P) ? -1 : 1) * line(q, [...P, P[0]]);
const cross = (a, b, c, d) => { const s = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0; };
const overlap = (P, Q) => P.some((q) => away(q, Q) < -0.01) || Q.some((q) => away(q, P) < -0.01) || P.some((a, i) => Q.some((c, k) => cross(a, P[(i + 1) % P.length], c, Q[(k + 1) % Q.length])));
const rect = (x, z, w, d) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];

/** Everything on and round the plot in the metres of the 3D model: areas nothing may stand in, and round things with a radius. */
async function world(plan = villa, plants = garden) {
  const d = await build(plan), { m } = planMode(normPlan(plan)), areas = {}, round = {};
  for (const r of plan.room) areas['room ' + r.id] = r.p.map(m);
  for (const g of plan.mark || []) if (!['grass', 'flowerbed'].includes(g.sort)) areas[`${g.sort} ${g.id}`] = g.p.map(m);
  for (const f of plan.furniture) if (f.type === 'tiles') areas[f.name] = rect(...m([f.x, f.z]), f.m[0] / 100, f.m[1] / 100);
  for (const n of d.surroundings.neighbours) for (const [x, z, w, l, a] of n.parts) areas[n.id] = rect(0, 0, w, l).map(([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a)]);
  for (const t of d.tree) round[`tree ${t.n} ${t.nameLabel}`] = { q: [t.x, t.z], r: t.r || 0.24 * t.height };
  for (const f of plan.furniture) if (['appleTree', 'shrub', 'mowerDock'].includes(f.type)) round[`${f.name} ${f.x}`] = { q: m([f.x, f.z]), r: f.m[0] / 200 };
  for (const p of plants.plants) round[`${p.id} ${p.type}`] = { q: p.guess, r: plantSize(p, 2026).w / 2 };
  return { d, m, plot: d.plotBoundary, areas, round, roads: d.surroundings.roads, hedges: (plan.lines || []).filter((l) => l.sort === 'hedge').map((l) => l.p.map(m)), zones: mowerMap(states(plan))?.zones || [] };
}
/** What collides, in words. */
function faults(w) {
  const out = [], list = Object.entries(w.round), street = (q) => Math.min(...w.roads.map((r) => line(q, r.p) - r.width / 2));
  for (const [i, [n, { q, r }]] of list.entries()) {
    if (away(q, w.plot) > -r) out.push(`${n} stands outside the plot`);
    if (street(q) < r) out.push(`${n} stands in the street`);
    for (const [a, P] of Object.entries(w.areas)) if (away(q, P) < r) out.push(`${n} stands in ${a}`);
    for (const h of w.hedges) if (line(q, h) < r + 0.3) out.push(`${n} stands in the hedge`);
    for (const [o, x] of list.slice(i + 1)) if (Math.hypot(q[0] - x.q[0], q[1] - x.q[1]) < r + x.r) out.push(`${n} stands in ${o}`);
    for (const z of w.zones) if (away(q, z) < (/dock/i.test(n) ? 0 : 0.1)) out.push(`the mower drives into ${n}`);
  }
  for (const z of w.zones) {
    for (const [a, P] of Object.entries(w.areas)) if (overlap(z, P)) out.push(`the lawn lies in ${a}`);
    if (z.some((q) => away(q, w.plot) > -0.3)) out.push('the lawn reaches the boundary');
    for (const h of w.hedges) if (z.some((q) => line(q, h) < 0.4)) out.push('the lawn lies in the hedge');
  }
  for (const n of w.d.surroundings.neighbours) { const P = w.areas[n.id]; if (overlap(P, w.plot)) out.push(`${n.id} stands on the plot`); if (P.some((q) => street(q) < 1)) out.push(`${n.id} stands in the street`); }
  for (const r of w.roads) if (roadGap(r.p, r.width, w.plot) < 0) out.push('the street runs over the plot');
  return out;
}

test('places, plants, lawn and neighbourhood have something to show in the villa, and none of the outdoor ones in a flat', async () => {
  const w = await world(), files = { 'plants.json': 1 };
  assert.ok(supportsDrawing('places', w.d)); assert.ok(V.outdoorPlaces(w.d).some((p) => p.nameLabel === 'Driveway'));
  assert.ok(supportsDrawing('surroundings', w.d)); assert.ok(w.d.surroundings.neighbours.length >= 2 && w.d.surroundings.roads.length >= 1);
  assert.ok(supportsDrawing('tree', w.d)); assert.ok(w.d.tree.length >= 2);
  assert.ok(hasMowerMap(states(villa))); assert.ok(mowerMap(states(villa)).surface_m2 > 80);
  assert.ok(supportsDrawing('plants', w.d, files)); assert.deepEqual(garden.plotBoundary, w.plot, 'the plants lie on the plot of the villa');
  for (const n of FLATS) {
    const plan = home(n), d = await build(plan);
    for (const k of [...Object.keys(OUTDOOR), 'neighbourhood']) assert.equal(plan[k], undefined, `${n} ${k}`);
    assert.equal(hasMowerMap(states(plan)), false, n); assert.equal(supportsDrawing('surroundings', d), false, n); assert.equal(d.plotBoundary, undefined, n);
  }
});

test('nothing stands in a house, in the street, on the driveway or in something else', async () => {
  const w = await world(); assert.deepEqual(faults(w), []); assert.equal(w.zones.length, 2); assert.equal(garden.plants.length, 16);
});

test('the check finds a plant in the kitchen, on the driveway, in the street and in the hedge, and a lawn in the garage', async () => {
  const at = async (q) => faults(await world(villa, { plants: [{ ...garden.plants[7], guess: q }] })).join('\n'), { m } = planMode(normPlan(villa));
  assert.match(await at(m([3, 7])), /in room kitchen/); assert.match(await at(m([17, 14])), /in asphalt/); assert.match(await at(m([0, 23])), /outside the plot[\s\S]*in the street/); assert.match(await at(m([-4.4, 3])), /in the hedge/);
  const plan = structuredClone(villa); plan.devices.find((x) => x[0] === 'lawn_mower.demo_mower')[6].mowing_zones = [[[15, 5], [19, 5], [19, 12], [15, 12]].map(m)];
  assert.match(faults(await world(plan)).join('\n'), /the lawn lies in room garage/);
});

test('the driveway goes from the garage door to the street, and one can walk from the hall to all of the garden', async () => {
  const w = await world(), P = w.areas['asphalt m3'], port = villa.openings.find((o) => o.type === 'garageDoor'), wall = villa.wallList.find((x) => x.id === port.wall), door = w.m([wall.a[0] - port.pos, wall.a[1] + wall.t / 2 + 0.1]);
  assert.ok(inside(door, P), 'starts at the garage door'); const end = Math.max(...P.map((q) => q[1]));
  const gap = Math.min(...P.filter((q) => q[1] === end).map((q) => Math.min(...w.roads.map((r) => line(q, r.p) - r.width / 2)))); assert.ok(Math.abs(gap) < 0.3, `${gap} m from the street`);
  const N = V.buildNetwork(w.d, V.limits(w.d)), cell = (q) => { const [x, z] = w.m(q); return V.nearestFree(N, x, z, [x - 0.4, z - 0.4, x + 0.4, z + 0.4]); }, R = V.reachable(N, cell([7, 8]));
  for (const [n, q] of Object.entries({ driveway: [17, 14], lawn: [2, 16], 'east lawn': [23, 14], orchard: [26.5, 12], 'behind the house': [8, -2.5], shed: [23.5, 2.2], garage: [17, 8.2] })) { const k = cell(q); assert.ok(k >= 0 && R[k], n); }
});

test('the ground slopes a little, and is level at the house and under the patio', async () => {
  const { d, m } = await world(), rise = (x, z) => G.groundRise(d, ...m([x, z])); assert.ok(G.slopes(d));
  const [low, high] = G.span(d); assert.ok(high >= 0.3 && high <= 0.6 && low >= -0.6, `${low} to ${high}`); assert.ok(rise(-4, -4) > 0.25);
  for (const [x, z] of [[7.5, 9.5], [17, 9.5], [23.5, 3.5], [3, 11.3], [1, 9.6], [5, 13]]) assert.ok(Math.abs(rise(x, z)) < 0.03, `${x}, ${z}: ${rise(x, z)}`);
  const lamp = (f) => /WallLamp$/.test(f.type), wallAt = (f) => Math.min(...villa.wallList.map((w) => line([f.x, f.z], [w.a, w.b]) - w.t / 2 - f.m[1] / 200));
  for (const f of villa.furniture.filter(lamp)) assert.ok(Math.abs(wallAt(f)) < 0.02 && f.y > 1.4 && f.y < 2.2, `${f.name} sits on a wall: ${wallAt(f)}, ${f.y}`);
  for (const f of villa.furniture.filter((q) => !lamp(q) && !villa.room.some((r) => inside([q.x, q.z], r.p)))) assert.ok(f.y >= d.mark.level && f.y <= d.mark.level + 0.05, `${f.name} stands on the ground, not in the air: ${f.y}`);
});

test('the house drawer takes the file as it is, and saves the same plot again', () => {
  const r = check(structuredClone(villa)); assert.deepEqual([r.error, r.fixed, r.wrong], [undefined, [], []]);
  const p = normPlan(villa), u = ['plot', 'mark', 'lines', 'tree', 'height']; for (const k of u) assert.deepEqual(p[k], villa[k], k);
  const back = planForm(JSON.parse(JSON.stringify(planToStorage(p)))); for (const k of u) assert.deepEqual(back[k], p[k], `${k} saved and read`);
  assert.equal(back.wallList.length, villa.wallList.length);
});

test('the neighbourhood has the form of a fetched one, but says it is made up: no date of a fetch, no address, a place at sea', () => {
  const n = villa.neighbourhood; assert.equal(n.v, 1); assert.equal(n.fetched, undefined); assert.match(n.source, /made up/i); assert.deepEqual(n.at, [58.60000539, 20.50017932]);
  for (const b of n.buildings) { assert.deepEqual(Object.keys(b).sort(), ['id', 'p', 'type']); assert.deepEqual(b.p[0], b.p.at(-1)); assert.ok(b.p.length >= 5); }
  assert.deepEqual(n.roads.map((r) => r.name), ['Example Street']);
});
