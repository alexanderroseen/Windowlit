import test from "node:test";
import assert from "node:assert/strict";
import { layerOn, onFloor, templates } from "../custom_components/windowlit/www/windowlit/fn/kit.js";

const slab = (n, y) => ({ n, d: [{ m: "floor", p: [0, y, 0, 400, y, 0, 400, y + 4, 400, 0, y + 4, 400], i: [0, 1, 2, 0, 2, 3] }] });
const home = () => ({ room: [{ id: "a", floor: "floor_a", box: [0, 0, 4, 4] }, { id: "b", floor: "floor_b", box: [0, 0, 4, 4], storey: 1, y: 2.7 }], object: [slab("floor_a", 0), slab("floor_b", 270)], material: { floor: { c: "#ffffff" } }, lamps: [] });
const rug = (o = {}) => ({ type: "rug", nameLabel: "Rug", f: ["#b9ab95", "#8a7d68"], m: [200, 140, 1], x: 2, z: 2, y: 0, aimDir: 0, ...o });
const heights = (o) => { const y = o.d.flatMap((p) => p.p.filter((_, i) => i % 3 === 1)); return [Math.min(...y), Math.max(...y)]; };
const drawn = async (items) => { await templates(items); const { d } = layerOn(home(), items); return Object.fromEntries(d.object.filter((o) => o.fm).map((o) => [o.n, heights(o)])); };

test("a rug saved at the height of the room lies on the floor, not in it", async () => {
  const saved = { fm_rug1: rug(), fm_rug2: rug({ y: 2.7 }) }, copy = structuredClone(saved), now = await drawn(saved);
  assert.ok(now.fm_rug1[1] > 4.5, `top at ${now.fm_rug1[1]} cm, the floor at 4`); assert.ok(now.fm_rug2[1] > 274.5 && now.fm_rug2[0] >= 270);
  assert.deepEqual(saved, copy);   // the saved place is untouched
});

test("a smaller rug still lies on top of the larger one", async () => {
  const now = await drawn({ fm_rug1: rug(), fm_rug2: rug({ m: [80, 60, 1] }) }); assert.ok(now.fm_rug2[1] > now.fm_rug1[1]);
});

test("only what is low and stands in the floor is raised", () => {
  const d = home(), same = (f) => assert.equal(onFloor(d, f), f);
  same(rug({ y: 0.05 })); same(rug({ y: 0.75 })); same(rug({ x: 9 })); same(rug({ y: -0.3 })); same({ ...rug(), type: "table", m: [100, 60, 45] }); same({ x: 1, z: 1, y: 0 });
  assert.equal(onFloor(d, rug()).y, 0.04); assert.equal(onFloor(d, rug({ y: 2.7 })).y, 2.74);
});
