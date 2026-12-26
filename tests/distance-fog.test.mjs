// The distance fog lies behind the home for every camera: on a phone the camera hangs far away, and the house was grey.
import test from "node:test";
import assert from "node:assert/strict";
import { fogRange } from "../custom_components/windowlit/www/windowlit/fn/scene.js";

test("a camera close to the home has the fog in one place, and the ground is sky at 140 m", () => { for (const d of [0, 12, 30, undefined]) assert.deepEqual(fogRange(d), [60, 140]); });
test("a camera far away has the whole home in front of the fog", () => {
  for (const d of [45, 80, 140]) { const [near, far] = fogRange(d); assert.ok(near >= d + 25); assert.equal(far - near, 80); }
});
test("the edge of the ground, 200 m out, is still inside the fog behind the home", () => { for (const d of [45, 80, 140]) assert.ok(fogRange(d)[1] < d + 200); });
