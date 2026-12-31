/* A window drawn high up stays there when its wall goes that high, measured in the finished house to a centimetre under seven roofs: in a gable, on the high side of a mono-pitched roof and in a house like an L. One that has no wall there is moved down, and why is said. */
import test from "node:test";
import assert from "node:assert/strict";
import { along, finite, triangles } from "./house-measure.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n + ".js"), { planForm, planToStorage } = await load("planbuild-format"), { buildHouseEverything: build, planMode } = await load("planbuild"), { tallLimit, whyLower } = await load("tall-windows"), { roofOver } = await load("roof-reach");
const { asNew } = await load("old-words"), again = async (p) => planForm(await asNew(JSON.parse(JSON.stringify(planToStorage(p)))));   // saved, and read as the card reads it
const BOX = [[0, 0], [8, 0], [8, 6], [0, 6]], ELL = [[0, 0], [10, 0], [10, 4], [6, 4], [6, 9], [0, 9]], FORMS = ["flat", "gableRoof", "hipRoof", "monoPitch", "gambrel", "mansard", "halfHip"];
const house = (roof, R, slope, o, dir = 0) => planForm({ v: 1, roof, roofPitch: slope, bodyList: [{ id: "k1", roof: { form: roof, slope, slopeDir: dir } }], wallList: R.map((a, i) => ({ id: "w" + i, a, b: R[(i + 1) % R.length], t: 0.2 })), room: [{ id: "r", nameLabel: "Room", p: R }], openings: [{ id: "o", type: "windowPane", width: 1, ...o }] });
/** Looks through the wall one centimetre inside and one centimetre outside each side of the window. */
async function measured(p, tag) {
  const o = p.openings[0], w = p.wallList.find((x) => x.id === o.wall), d = await build(p), { dx, dz } = planMode(p), L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], N = [-u[1], u[0]], W = triangles(d, /^(vagg_w|tak_gavel_)/), G = triangles(d, /^fonster_o$/), y0 = o.sill, y1 = o.sill + o.height, my = (y0 + y1) / 2;
  const there = (T, s, y) => along(T, [w.a[0] + dx + u[0] * s - N[0], y, w.a[1] + dz + u[1] * s - N[1]], [N[0], 0, N[1]]).some((t) => t > 0.8 && t < 1.2); assert.ok(finite(d), tag);
  for (const [s, y, solid] of [[o.pos, y0 + 0.01, false], [o.pos, y1 - 0.012, false], [o.pos - 0.49, my, false], [o.pos + 0.49, my, false], [o.pos - 0.51, my, true], [o.pos + 0.51, my, true], [o.pos, y0 - 0.01, true], [o.pos + 0.013, y1 + 0.01, true]]) assert.equal(there(W, s, y), solid, `${tag}: ${solid ? "a wall" : "a hole"} at ${s.toFixed(2)}, ${y.toFixed(2)}`);
  assert.ok(there(G, o.pos + 0.013, y0 + 0.05) && there(G, o.pos + 0.013, y1 - 0.05), `${tag}: glass`);
}
for (const roof of FORMS) test(`a window high up under a roof of the form ${roof} is where it says to a centimetre, and moved only where the wall ends`, async () => {
  let kept = 0;
  for (const R of [BOX, ELL]) for (const slope of [20, 40]) for (let wall = 0; wall < R.length; wall++) for (const sill of [2.5, 1.9]) {
    const L = Math.hypot(R[(wall + 1) % R.length][0] - R[wall][0], R[(wall + 1) % R.length][1] - R[wall][1]), want = { wall: "w" + wall, pos: L / 2, height: 0.5, sill, width: 1, type: "windowPane" }, p = house(roof, R, slope, want), o = p.openings[0], w = p.wallList[wall], tag = `${roof} ${R.length} ${slope}° wall ${wall} sill ${sill}`;
    const { top } = tallLimit(p, { ...o, ...want }, w), stays = o.sill === sill && o.height === 0.5; assert.equal(stays, sill + 0.5 <= top - 0.05 + 1e-6, `${tag}: it reaches ${top}, and it is at ${o.sill}`); if (stays && sill > 2.4) kept++; else if (!stays) assert.ok(o.sill + o.height > top - 0.05 - 0.011, `${tag}: no lower than it has to be`); await measured(p, tag);
    const R2 = roofOver(p, p.bodyList[0]); if (R2 && !R2.goesUp(w)) assert.ok(top <= 2.4 + 1e-9, tag);
  }
  if (roof === "flat") assert.equal(kept, 0); else if (roof !== "hipRoof" && roof !== "mansard") assert.ok(kept > 0, "some are over the ceiling");
});
test("the house of the report: a mono-pitched roof of 20 degrees, a window from 2.5 to 3 metres in the wall that is 4.46 m high", async () => {
  const all = [0, 1, 2, 3].map((n) => house("monoPitch", BOX, 20, { wall: "w" + n, pos: 3, height: 0.5, sill: 2.5 })), at = all.map((p) => p.openings[0].sill); assert.ok(at.filter((s) => s === 2.5).length >= 2, at.join()); assert.ok(at.some((s) => s < 2.4), "the low side is no higher than before"); for (const p of all) await measured(p, "report");
});
test("the one who is moved is told why, a door ends under the ceiling as before, and a saved drawing reads the same again", async () => {
  const p = house("gableRoof", BOX, 20, { wall: "w1", pos: 0.8, height: 0.5, sill: 2.5 }), w = p.wallList[1]; assert.ok(p.openings[0].sill < 2.5); assert.equal(whyLower(p, { ...p.openings[0], sill: 2.5, height: 0.5 }, p.openings[0], w), "The roof is lower there, so it was moved down or made lower.");
  assert.equal(house("gableRoof", BOX, 40, { wall: "w1", type: "door", pos: 3, height: 3 }).openings[0].height, 2.35); for (const q of [p, house("gableRoof", BOX, 40, { wall: "w1", pos: 3, height: 0.5, sill: 2.5 })]) assert.deepEqual((await again(q)).openings, q.openings);
  const old = house("gableRoof", BOX, 40, { wall: "w1", pos: 3, height: 0.5, sill: 1.85 }); assert.equal(old.openings[0].sill, 1.85, "a window that was moved down before stays where it was saved");
});
