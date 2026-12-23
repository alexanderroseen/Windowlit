import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.self = globalThis;
const W = '../custom_components/windowlit/www/windowlit/';
const { buildHouseEverything } = await import(W + 'fn/planbuild.js');
const { FLOOR_MAT } = await import(W + 'fn/planbuild-materials.js');

const villa = JSON.parse(readFileSync(new URL(W + 'demo_homes/villa-1-storey.json', import.meta.url), 'utf8'));

test('a room can have slate in rectangular or square tiles', async () => {
  const plan = structuredClone(villa);
  assert.ok(FLOOR_MAT.slate && FLOOR_MAT.slate_square);
  const rooms = plan.rooms || plan.room, field = plan.rooms ? 'floor_material' : 'floor_mat';
  rooms[0][field] = 'slate'; rooms[1][field] = 'slate_square';
  const d = await buildHouseEverything(plan, {});
  const floor = (id) => d.object.find((o) => o.n === d.room.find((r) => r.id === id).floor);
  assert.equal(floor(rooms[0].id).d[0].m, 'floor_slate');
  assert.equal(floor(rooms[1].id).d[0].m, 'floor_slate_square');
  for (const name of ['floor_slate', 'floor_slate_square']) assert.ok(d.material[name].c);
});
