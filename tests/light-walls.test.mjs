// The light on the floor stops at a wall and lies on the top of a table (LJUS-GARAGE, LJUS-BORD).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
globalThis.self ??= globalThis;
const root = new URL("../custom_components/windowlit/www/windowlit/", import.meta.url), read = (f) => readFileSync(new URL(f, root), "utf8");
const P = await import(new URL("fn/planbuild.js", root)), K = await import(new URL("fn/kit.js", root)), M = await import(new URL("fn/light-map.js", root));
await K.types(async (path) => JSON.parse(read("fn/" + path)));

const lamp = (x, y, z) => ({ p: [[x, y, z]], rad: 6, c: [1, 0.8, 0.5], f: 1, outdoor: false });
const red = (job) => { const { image } = M.tally(job)[0]; return (i) => image[i * 4]; };
/** Does the line from a lamp to a point on the floor cross the wall? Counted on its own, not with the code under test. */
function across([a, b, c, d], x, z, px, pz) {
  const u = c - a, v = d - b, det = (x - px) * v - (z - pz) * u; if (Math.abs(det) < 1e-8) return false;
  const t = ((a - px) * v - (b - pz) * u) / det, l = ((a - px) * (z - pz) - (b - pz) * (x - px)) / det;
  return t > 0 && t < 1 && l >= 0 && l <= 1;
}
async function home(name) {
  const source = JSON.parse(read("demo_homes/" + name)), plan = await P.readPlan(source), { dx, dz } = P.planMode(plan);
  if (source.furniture) plan.items = Object.fromEntries(source.furniture.map(({ name: n, x, z, ...item }, i) => ["fm_test" + i, { y: 0, aimDir: 0, ...item, nameLabel: n, x: x + dx, z: z + dz }]));
  return { data: await P.buildHouseEverything(plan), plan, dx, dz };
}

for (const name of readdirSync(new URL("demo_homes/", root)).filter((x) => x.endsWith(".json"))) test(`no light behind a wall: ${name}`, async () => {
  const { data, plan, dx, dz } = await home(name); let tables = 0, faces = 0;
  for (const y of new Set(data.room.filter((r) => r.box).map((r) => r.y || 0))) {
    const rooms = data.room.filter((r) => (r.y || 0) === y && r.box), mask = rooms.map((r) => r.box), step = 0.1, low = (i) => Math.min(...mask.map((r) => r[i])), high = (i) => Math.max(...mask.map((r) => r[i]));
    const x0 = low(0), z0 = low(1), k = { id: "indoor", x0, z0, y, mask, step, nx: Math.ceil((high(2) - x0) / step), nz: Math.ceil((high(3) - z0) / step) };
    k.occ = M.obstacleMap(data, k, y); const got = M.receivers(data, k, y); k.walls = got.walls; k.desk = got.desk; faces += got.faces.length;
    const walls = [];
    for (const w of plan.wallList.filter((q) => q.storey === rooms[0].storey && !q.glass)) {
      const [x, z] = w.a, l = Math.hypot(w.b[0] - x, w.b[1] - z), u = (w.b[0] - x) / l, v = (w.b[1] - z) / l; let start = 0;
      const add = (end) => { if (end > start) walls.push([dx + x + u * start, dz + z + v * start, dx + x + u * end, dz + z + v * end]); };
      for (const h of plan.openings.filter((o) => o.wall === w.id).sort((a, b) => a.pos - b.pos)) { add(h.pos - h.width / 2); start = h.pos + h.width / 2; }
      add(l);
    }
    for (const [a, b, c, d] of mask) {
      const L = lamp((a + c) / 2, y + 2.2, (b + d) / 2), { image, upper } = M.tally({ maps: [k], light: [L] })[0]; let behind = 0;
      for (let i = 0; i < k.nx * k.nz; i++) {
        if (image[i * 4] && walls.some((w) => across(w, x0 + (i % k.nx + 0.5) * step, z0 + (Math.floor(i / k.nx) + 0.5) * step, L.p[0][0], L.p[0][2]))) behind++;
        if (upper && upper[i * 4]) { tables++; assert.ok(upper[i * 4] > image[i * 4], "the top of a table is brighter than the floor under it"); }
      }
      assert.equal(behind, 0, `lit points behind a wall, floor ${y}`);
    }
  }
  if (faces) assert.ok(tables > 0, "a table under a lamp is lit");
});

test("a wall, a doorway and the edge beside the wall", () => {
  const k = { x0: 0, z0: 0, y: 0, nx: 60, nz: 60, step: 0.1, mask: [[0, 0, 6, 6]] }, beam = (walls) => red({ maps: [{ ...k, walls }], light: [lamp(2.5, 2, 3)] });
  const open = beam([]), wall = beam([[3, 0, 3, 6]]), door = beam([[3, 0, 3, 2], [3, 4, 3, 6]]), row = 30 * 60;
  for (let j = 0; j < 60; j++) for (let i = 30; i < 60; i++) assert.equal(wall(j * 60 + i), 0);
  for (let i = 17; i < 24; i++) assert.equal(wall(row + i), open(row + i));
  for (let i = 24; i < 30; i++) { assert.ok(Math.abs(wall(row + i) - open(row + i)) <= 2, "no dark band along the wall"); assert.ok(Math.abs(wall(row + i) - wall(row + i - 1)) <= 3); }
  assert.equal(door(row + 38), open(row + 38)); assert.ok(door(row + 38) > 0);
});

test("the shadow of a wardrobe fades out from a lamp, and a strip under the units shines for all its metres", async () => {
  const step = 0.1, nx = 60, nz = 60, occ = new Float32Array(nx * nz); for (let j = 20; j < 24; j++) for (let i = 20; i < 40; i++) occ[j * nx + i] = 1.2;   // 2 m wide, 2 m from the lamp
  const at = red({ light: [lamp(3, 1.6, 0.5)], maps: [{ id: "indoor", x0: 0, z0: 0, step, nx, nz, y: 0, mask: [[0, 0, 6, 6]], occ, walls: [] }] });
  const row = Array.from({ length: nx }, (_, i) => at(35 * nx + i)), jumps = row.slice(1).map((v, i) => Math.abs(v - row[i])), least = Math.min(...row.slice(15, 45)), most = Math.max(...row);
  assert.ok(most - least > 8, `there is a shadow: ${row}`); assert.ok(Math.max(...jumps) < 0.45 * (most - least), `no edge is cut: ${row}`);
  globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/");
  const { lineLength } = await import(new URL("fn/lamps3d.js", root)), strip = (n, x = 0) => Array.from({ length: n }, (_, i) => [x + i * 0.25, 0.1, 0]);
  assert.equal(lineLength(strip(25)), 6); assert.equal(lineLength([...strip(9), ...strip(9, 8)]), 4, "the gap between two strips gives no light"); assert.equal(lineLength(strip(2)), 1); assert.equal(lineLength(strip(400)), 30);
});
