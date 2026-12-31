/* Two outer walls of different thickness with their outsides in one line get the same outside, also when it is at half a centimetre (planbuild.js). */
import test from "node:test";
import assert from "node:assert/strict";
const { buildHouse } = await import("../custom_components/windowlit/www/windowlit/fn/planbuild.js");

test("the outsides of two walls in one line are at the same centimetre", () => {
  const plan = { use: true, wallList: [{ id: "a", a: [19.95, 0], b: [19.95, 5], t: 0.23 }, { id: "b", a: [19.92, 5], b: [19.92, 9], t: 0.29 }], room: [], openings: [] };
  const d = buildHouse(plan), out = (id) => Math.max(...d.object.filter((o) => o.n.endsWith("_" + id) && o.n.startsWith("vagg")).flatMap((o) => o.d.flatMap((q) => q.p.filter((_, i) => i % 3 === 0))));
  assert.ok(Number.isFinite(out("a"))); assert.equal(out("a"), out("b"));
});
