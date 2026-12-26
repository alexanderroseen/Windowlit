/* Nobody hangs a picture over a window: the walls of every example home. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const DIR = new URL('../demo_homes/', import.meta.url), HUNG = /sketch|picture|poster|painting|mirror/i;
/** Things on a wall that reach into an opening of it, in a plan of the example homes (storeys 2.8 m apart). */
export function over(plan) {
  const bad = [], walls = new Map((plan.wallList || []).map((w) => [w.id, w]));
  for (const f of plan.furniture || []) if (HUNG.test(f.type) && f.y != null) for (const o of plan.openings || []) {
    const w = walls.get(o.wall); if (!w || o.type === 'garageDoor') continue;
    const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], l = Math.hypot(dx, dz), x = f.x - w.a[0], z = f.z - w.a[1], along = (x * dx + z * dz) / l, off = Math.abs(x * dz - z * dx) / l, low = (w.storey || 0) * 2.8 + (o.sill || 0);
    if (off < 0.35 && Math.abs(along - o.pos) < o.width / 2 + f.m[0] / 200 && f.y < low + (o.height || 2.1) && f.y + f.m[2] / 100 > low) bad.push(`${f.name} at ${f.x}, ${f.z} over ${o.id}`);
  }
  return bad;
}
test('no picture hangs over a window or a door in an example home', () => {
  const homes = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')); assert.ok(homes.length > 3);
  for (const f of homes) assert.deepEqual(over(JSON.parse(fs.readFileSync(new URL(f, DIR), 'utf8'))), [], f);
});
test('one that does is found', () => {
  const plan = { wallList: [{ id: 'w', a: [0, 8], b: [0, 0] }], openings: [{ id: 'o', wall: 'w', type: 'windowPane', pos: 2.2, width: 2, height: 1.7, sill: 0.5 }], furniture: [{ type: 'framedSketch', name: 'Picture', x: 0.17, z: 4.95, y: 1.4, m: [40, 3, 55] }] };
  assert.equal(over(plan).length, 1); plan.furniture[0].z = 4.4; assert.equal(over(plan).length, 0);
});
