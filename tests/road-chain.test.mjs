import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ||= globalThis;
const WWW = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url).href;
const { buildHouseEverything, planMode, normPlan } = await import(WWW + 'fn/planbuild.js'), { planToStorage, planForm } = await import(WWW + 'fn/planbuild-format.js'), { roadGap } = await import(WWW + 'fn/road-place.js');

test('the distance set for a street in the house planner is the distance in the 3D view', async () => {
  const villa = JSON.parse(readFileSync(new URL(WWW + 'demo_homes/villa-1-storey.json'), 'utf8')), { bx: b, dx, dz } = planMode(normPlan(villa)), z = b[3] + 10, M = 111320;
  const plot = { p: [[b[0] - 8, b[1] - 8], [b[2] + 8, b[1] - 8], [b[2] + 8, b[3] + 8], [b[0] - 8, b[3] + 8]] };
  const neighbourhood = { v: 1, fetched: 'x', buildings: [], woods: [], roads: [{ name: 'Main Street', type: 'residential', p: [-80, 90].map((x) => [59 - (z + dz) / M, 18 + (x + dx) / (M * Math.cos(59 * Math.PI / 180))]) }] };
  for (const [d, want] of [[null, 0.03], [0.3, 0.3], [3, 3]]) {
    const plan = planForm(JSON.parse(JSON.stringify(planToStorage(normPlan({ ...villa, north: 0, plot: d == null ? plot : { ...plot, roads: [{ name: 'Main Street', at: [0, 0], d }] } })))));
    const house = await buildHouseEverything(plan, { lat: 59, lon: 18, neighbourhood }), road = house.surroundings.roads[0], gap = roadGap(road.p, road.width, house.plotBoundary);
    assert.ok(Math.abs(gap - want) < 0.05, `${d}: ${gap}`);
  }
});
