/* Two steps along a deck that meet round a corner are mitred: the lines between their boards meet, and nothing of them lies in the same place. */
import test from "node:test";
import assert from "node:assert/strict";
const K = await import("../custom_components/windowlit/www/windowlit/fn/kit.js"); await K.templates?.();
const step = (x, z, aimDir, b, d = 30) => ({ type: "deckStep", x, z, y: 0, aimDir, m: [b, d, 18], f: ["#b88c60", "#b88c60"] });
const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.005, `${a} against ${b}`));

test("an outer and an inner corner are cut along the diagonal, from either end and at any rotation", () => {
  // the first goes along the front from x 0 to 4, the others along the sides
  for (const turn of [0, 90, 180, 270]) {
    const v = turn * Math.PI / 180, at = (x, z, a, b) => step(x * Math.cos(v) + z * Math.sin(v), -x * Math.sin(v) + z * Math.cos(v), a + turn, b);
    const c = K.stepCorners([["a", at(2, 0, 180, 400)], ["b", at(0.15, 1.15, 270, 200)], ["c", at(3.85, -1.15, 270, 200)]]);
    near(c.a[1], [3.998, 3.698]); near(c.a[0], [0.302, 0.002]);   // facing 180: its left end is at x 4
    assert.equal(c.b.filter(Boolean).length, 1); assert.equal(c.c.filter(Boolean).length, 1);
  }
});
test("no corner where they do not meet, lie at different heights, have different colours or go the same way", () => {
  const a = ["a", step(2, 0, 180, 400)], b = step(0.15, 1.15, 270, 200);
  for (const q of [{ ...b, z: 1.5 }, { ...b, y: 0.1 }, { ...b, f: ["#333333"] }, { ...b, aimDir: 180 }, { ...b, x: 2 }]) assert.deepEqual(K.stepCorners([a, ["b", q]]), {});
});
