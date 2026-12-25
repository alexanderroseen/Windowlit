import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis;
const base = '../custom_components/windowlit/www/windowlit/';
const { buildHouseEverything, normPlan, planMode } = await import(base + 'fn/planbuild.js');
const { Scen } = await import(base + 'fn/scene.js');
const { plot, mark, lines, tree, height, ...villa } = JSON.parse(readFileSync(new URL(base + 'demo_homes/villa-1-storey.json', import.meta.url), 'utf8'));   // the house without its garden

const plan = normPlan(villa), { bx } = planMode(plan);
const outline = [[bx[0] - 5, bx[1] - 5], [bx[2] + 9, bx[1] - 5], [bx[2] + 5, bx[3] + 4], [bx[0] - 5, bx[3] + 6]];
const areaXZ = (p) => Math.abs(p.reduce((s, [x, z], i) => { const [a, b] = p[(i + 1) % p.length]; return s + x * b - a * z; }, 0) / 2);

test('the ground of a drawn plot ends at the boundary, so the street outside stays visible, and it faces up', async () => {
  for (const ring of [outline, [...outline].reverse()]) {
    const d = await buildHouseEverything({ ...villa, plot: { p: ring } });
    const g = d.object.find((o) => o.n === 'ground_plot').d[0], at = (i) => [g.p[i * 3] / 100, g.p[i * 3 + 1] / 100, g.p[i * 3 + 2] / 100];
    let top = 0;
    for (let i = 0; i < g.i.length; i += 3) {
      const [a, b, c] = [at(g.i[i]), at(g.i[i + 1]), at(g.i[i + 2])];
      if (Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]) > 0.005) continue;   // the thin side
      const up = (c[0] - a[0]) * (b[2] - a[2]) - (b[0] - a[0]) * (c[2] - a[2]);
      assert.ok(up > 0, 'faces up'); top += up / 2;
    }
    assert.ok(Math.abs(top - areaXZ(outline)) < 0.5, `area ${top}`);
    assert.deepEqual(Scen.outline(d), d.plotBoundary);
  }
});
