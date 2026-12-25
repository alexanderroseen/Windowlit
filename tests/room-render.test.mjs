import test from "node:test";
import assert from "node:assert/strict";
import { dice, lampKind, levels } from "../custom_components/windowlit/www/windowlit/fn/room-render.js";
import { innerBox, roomView } from "../custom_components/windowlit/www/windowlit/fn/room-view.js";

test("the kind of lamp gives where its light comes from and how much", () => {
  const c = lampKind([1, 2.2, 1], [1.4, 2.4, 1.4], []); assert.equal(c.kind, "ceiling"); assert.ok(c.pts[0][1] < 2.2, "under the shade, or it would hide its own bulb");
  assert.equal(lampKind([1, 1.6, 1], [1.4, 2, 1.4], []).kind, "pendant"); assert.equal(lampKind([1, 0.6, 1], [1.2, 0.9, 1.2], []).kind, "small");
  assert.equal(lampKind([1, 4.8, 1], [1.4, 5, 1.4], [], 2.6).kind, "ceiling", "one floor up");
  const s = lampKind([0, 0.1, 0], [2, 0.12, 0.02], [0, 0.1, 0, 2, 0.1, 0, 2, 0.12, 0.02]); assert.equal(s.kind, "strip"); assert.ok(s.pts.length > 8 && s.watt > 4 && s.watt < 10, `${s.pts.length} ${s.watt}`);
});
test("the strength of a picture leaves out the few brightest points, and black is not divided by nothing", () => {
  const a = new Float32Array(30000).fill(0.5); a[7] = 900; const l = levels(a); assert.ok(l.scale > 0.4 && l.scale < 1.2, String(l.scale)); assert.ok(Math.abs(l.mean - 0.53) < 0.01);
  assert.deepEqual(levels(new Float32Array(30)), { scale: 0.001, mean: 0 });
});
test("the same room gives the same picture", () => { const a = dice(3), b = dice(3), c = dice(4); const x = [a(), a(), a()]; assert.deepEqual(x, [b(), b(), b()]); assert.notEqual(x[0], c()); assert.ok(x.every((v) => v >= 0 && v < 1)); });
test("a home drawn round its walls is cut along the inner face", () => {
  const f = (axis, sign, at, m2 = 6) => ({ axis, sign, at, from: 0, to: 4, m2 }), box = [[0, 0, 4, 4]];
  assert.deepEqual(innerBox(box, [f(0, 1, 0.3), f(1, 1, 0.3), f(0, -1, 3.9), f(1, -1, 3.7), f(1, -1, 2, 20), f(0, 1, 0.1, 0.2)]), [0.3, 0.3, 3.9, 3.7]);
  assert.deepEqual(innerBox(box, []), [0, 0, 4, 4]);
  const v = roomView(box, [], { inner: [0.3, 0.3, 3.7, 3.7] }); assert.ok(v.cut[3] < 3.7 && Math.abs(v.cut[0]) < 1e-9, String(v.cut));
});
test("a dim room is shown brighter than a light one, within limits", async () => {
  const { exposure } = await import("../custom_components/windowlit/www/windowlit/fn/room-render.js"), flat = (v) => new Float32Array(100).fill(v);
  assert.equal(exposure(flat(0.2)), 3.4); assert.equal(exposure(flat(0.0001)), 40); assert.equal(exposure(flat(9)), 0.8); assert.equal(exposure(flat(0)), 2.3);
});
