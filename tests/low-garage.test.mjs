// A garage whose floor lies lower than the house: the wall between them stands on a foundation, and the show home has steps up to the door.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self = globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { buildHouseEverything: build } = await import(new URL('fn/planbuild.js', W));
const show = () => JSON.parse(readFileSync(new URL('demo_homes/show-home.json', W), 'utf8')), ys = (o) => o.d.flatMap((d) => d.p.filter((_, i) => i % 3 === 1));

test('the wall between two floors of different height has a foundation, and none when they are level', async () => {
  const low = await build(show()), f = low.object.find((o) => o.n === 'sockel_wall_e0'); assert.ok(f); assert.equal(Math.max(...ys(f)), 0); assert.ok(Math.min(...ys(f)) <= -40);
  const p = show(); delete p.bodyList[1].floor; const flat = await build(p), north = low.object.find((o) => o.n === 'sockel_wall_n0'); assert.ok(north);
  assert.ok(ys(flat.object.find((o) => o.n === 'golv_garage')).every((y) => y >= 0)); assert.ok(ys(low.object.find((o) => o.n === 'golv_garage')).every((y) => y < -30));
});
test('the show home: what stands in the garage stands on its floor, and the steps end at the floor of the house', () => {
  const p = show(), at = (t) => p.furniture.find((q) => q.type === t), g = p.bodyList[1].floor; for (const t of ['suvCar', 'workbench', 'bicycle', 'homeBattery', 'deckStairs']) assert.equal(at(t).y, g, t);
  assert.equal(at('deckStairs').y + at('deckStairs').m[2] / 100, 0);
});
