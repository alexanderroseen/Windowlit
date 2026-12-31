/* A lamp upstairs shines down through a hole in the floor and past the edge of a loft (light-through.js): on the floor under the opening, in that room and in no other. Asked of the card itself, and counted by the light map. */
import test from "node:test";
import assert from "node:assert/strict";
import { drawn, lampHome } from "./lamp-home.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", { planForm } = await import(F + "planbuild-format.js"), { planMode } = await import(F + "planbuild.js"), { openings } = await import(F + "light-through.js"), M = await import(F + "light-map.js"), Card = customElements.get("windowlit-card").prototype;
const BOX = [[0, 0], [8, 0], [8, 6], [0, 6]], sq = (x, z, a, b) => [[x, z], [x + a, z], [x + a, z + b], [x, z + b]];
/** Two floors, a wall across the lower one at x = 4, and a room upstairs with holes in it, or over a part of the house only. */
const house = (up, holes = [], walls = []) => planForm({ v: 1, roof: "flat", storeys: 2, bodyList: [{ id: "k1", storeys: 2, roof: { form: "flat" } }],
  wallList: [...[0, 1].flatMap((s) => BOX.map((a, i) => ({ id: `w${s}${i}`, storey: s, a, b: BOX[(i + 1) % 4], t: 0.2 }))), { id: "mid", storey: 0, a: [4, 0], b: [4, 6], t: 0.1 }, ...walls],
  room: [{ id: "west", nameLabel: "West", storey: 0, p: sq(0, 0, 4, 6) }, { id: "east", nameLabel: "East", storey: 0, p: sq(4, 0, 4, 6) }, { id: "up", nameLabel: "Up", storey: 1, p: up, holes }] });
/** The card on that house with one lamp at x, z and h over the ground, and what it asks the light map for. */
async function lit(plan, [x, z, h], { storey = null, view2d = false, area = "up" } = {}) {
  const { dx, dz } = planMode(plan), data = await drawn(plan); data.room.find((r) => r.id === area).light = ["light.a"]; const k = await lampHome(data, { entities: { "light.a": { entity_id: "light.a", area_id: area } }, positions: { "light.a": { x: x + dx, z: z + dz, h, modeKey: "own" } } });
  let asked = null; Object.assign(k, { _plan: plan, _storey: storey, _view2d: view2d, setAttribute() {}, _lightMap: Card._lightMap, _ljk: { update: (light, room, floor, night, down) => { asked = { light, room, floor, down }; }, hide() {} } }); delete k._lampLight; k._apply();
  const jobs = [], map = new M.LightMap(k); map.w = { postMessage: (j) => jobs.push(j) }; map.k.getAttribute = () => null; map._send(asked.light, asked.room, asked.floor, asked.down); const job = jobs[0], out = M.tally(job);
  const at = (id) => (px, pz) => { const m = job.maps.find((q) => q.id === id); if (!m) return 0; const i = Math.floor((px + dx - m.x0) / m.step), j = Math.floor((pz + dz - m.z0) / m.step); return i < 0 || j < 0 || i >= m.nx || j >= m.nz ? 0 : out.find((o) => o.id === id).image[(j * m.nx + i) * 4]; };
  return { k, asked, job, out, below: at("below0"), indoor: at("indoor"), lamp: k._lightKnown?.find((q) => q.ent === "light.a") };
}
const grid = (f) => { const out = []; for (let x = 0.25; x < 8; x += 0.2) for (let z = 0.25; z < 6; z += 0.2) out.push([x, z, f(x, z)]); return out; };
/** Where the straight line from the lamp to the floor goes through the height y. */
const through = ([lx, lz, h], x, z, y) => [lx + (x - lx) * (h - y) / h, lz + (z - lz) * (h - y) / h], within = ([x, z], [a, b, w, d], e) => x > a - e && x < a + w + e && z > b - e && z < b + d + e;

for (const [name, lamp] of [["beside the hole", [3.6, 2.7, 4.4]], ["over the hole, as in a stairwell", [2, 2.7, 4.4]]]) test(`a lamp ${name}: light where the lamp is seen through it, and nowhere else`, async () => {
  const hole = [1, 2, 2, 1.5], r = await lit(house(BOX, [sq(...hole)]), lamp); let on = 0; assert.equal(r.asked.down.length, 1); assert.equal(r.asked.down[0].y, 0);
  for (const [x, z, v] of grid(r.below)) { const seen = [2.4, 2.7].map((y) => through(lamp, x, z, y)); if (x > 4.1) assert.equal(v, 0, `the other room has light at ${x}, ${z}`); else if (seen.every((q) => within(q, hole, -0.12)) && x < 3.8) { on++; assert.ok(v > 0, `dark at ${x}, ${z}`); } else if (seen.some((q) => !within(q, hole, 0.12))) assert.equal(v, 0, `lit at ${x}, ${z}`); }
  assert.ok(on > 5, String(on)); assert.equal(r.lamp.pos.y > 4, true, "it hangs where it was put"); assert.ok(grid(r.indoor).every(([, , v]) => r.asked.floor > 1 || v === 0), "nothing goes through the floor itself");
});
test("beside a loft the light falls past its edge, over the wall below it and into both rooms that are open", async () => {
  const r = await lit(house(sq(0, 0, 3, 6)), [2.5, 3, 4.4]); assert.deepEqual(openings(r.k).map((o) => o.room.id), ["west", "east"]);
  for (const [x, z, v] of grid(r.below)) { if (x < 2.8) assert.equal(v, 0, `under the loft at ${x}, ${z}`); if (x > 4.1 && x < 4.8) assert.equal(v, 0, `behind the wall at ${x}, ${z}`); } assert.ok(r.below(3.7, 3) > 0); assert.ok(r.below(7, 3) > 0);
});
test("a wall upstairs between the lamp and the hole keeps the light in", async () => {
  const wall = { id: "across", storey: 1, a: [3.5, 0], b: [3.5, 6], t: 0.1 }, hole = [sq(1, 2, 2, 1.5)], open = await lit(house(BOX, hole), [3.9, 2.7, 4.4]), shut = await lit(house(BOX, hole, [wall]), [3.9, 2.7, 4.4]);
  assert.ok(grid(open.below).some(([, , v]) => v > 0)); assert.ok(grid(shut.below).every(([, , v]) => v === 0));
});
test("the ground floor alone has the light too, the plan in 2D and a lamp downstairs have none of it", async () => {
  const p = house(BOX, [sq(1, 2, 2, 1.5)]), at = [3.6, 2.7, 4.4]; assert.equal((await lit(p, at, { storey: 0 })).asked.down.length, 1); assert.equal((await lit(p, at, { view2d: true })).asked.down, null);
  assert.equal((await lit(p, [2, 2.7, 2.1], { area: "west" })).asked.down, null);
});
test("without an opening nothing is asked for and nothing is counted", async () => {
  const r = await lit(house(BOX), [2, 2.7, 4.4]); assert.equal(openings(r.k), null); assert.equal(r.asked.down, null); assert.ok(!r.job.maps.some((m) => /^below/.test(m.id))); assert.equal(openings({ _data: { drawn: false }, _plan: {} }), null);
});
test("the worker has all that the count needs", () => {
  const job = { maps: [{ id: "below0", x0: 0, z0: 0, y: 0, nx: 20, nz: 20, step: 0.2, mask: [[0, 0, 4, 4]], regions: [{ box: [0, 0, 4, 4], low: -1, high: 2, edges: [], fade: 0.1 }], walls: [], through: [{ p: [[2, 5, 2]], rad: 6, f: 2, c: [1, 1, 1], outdoor: false, region: { box: [0, 0, 4, 4], low: -1, high: 2, edges: [], fade: 0.1 }, cells: [sq(1, 1, 2, 2)], under: 2.4, over: 2.7, above: [] }] }], light: [] };
  let got; new Function("postMessage", "performance", `let onmessage; ${M.WORKER_CODE}; return onmessage;`)((m) => { got = m; }, performance)({ data: { nr: 1, ...job } }); assert.deepEqual([...got.out[0].image], [...M.tally(job)[0].image]); assert.ok(got.out[0].max > 0);
});
/** Two whole floors, 14 lamps downstairs in one corner and so many upstairs in the other. What the light map shows in the far corner of the ground floor, 0 to 255. */
async function closed(up, { hole = [], storey = null, step = null } = {}) {
  const R = sq(0, 0, 16, 12), plan = planForm({ v: 1, roof: "flat", storeys: 2, bodyList: [{ id: "k1", storeys: 2, roof: { form: "flat" } }], wallList: [0, 1].flatMap((s) => R.map((a, i) => ({ id: `w${s}${i}`, storey: s, a, b: R[(i + 1) % 4], t: 0.2 }))), room: [{ id: "low", storey: 0, p: R }, { id: "up", storey: 1, p: R, holes: hole }] }), { dx, dz } = planMode(plan), data = await drawn(plan);
  const low = Array.from({ length: 14 }, (_, i) => "light.l" + i), high = Array.from({ length: up }, (_, i) => "light.u" + i), pos = {}, put = (e, x, z, h) => { pos[e] = { x: dx + x, z: dz + z, h, modeKey: "own" }; }; data.room[0].light = low; data.room[1].light = high; if (step != null) data.room[0].y = step;
  low.forEach((e, i) => put(e, 1, 1 + i * 0.3, 2.1)); high.forEach((e, i) => put(e, 14 - (i % 3) * 2, 10 - Math.floor(i / 3) * 2, 4.6));
  const k = await lampHome(data, { entities: Object.fromEntries([...low.map((e) => [e, { entity_id: e, area_id: "low" }]), ...high.map((e) => [e, { entity_id: e, area_id: "up" }])]), positions: pos }); let a; Object.assign(k, { _plan: plan, _storey: storey, setAttribute() {}, _lightMap: Card._lightMap, _ljk: { update: (...q) => { a = q; }, hide() {} } }); delete k._lampLight; k._apply();
  const jobs = [], lm = new M.LightMap(k); lm.w = { postMessage: (j) => jobs.push(j) }; lm._send(...a.slice(0, 3), a[4]); const out = M.tally(jobs[0]), shown = (id, x, z) => { const m = jobs[0].maps.find((q) => q.id === id), o = out.find((q) => q.id === id); return m ? o.image[(Math.floor((z + dz - m.z0) / m.step) * m.nx + Math.floor((x + dx - m.x0) / m.step)) * 4] : 0; };
  return { floor: a[2], lamps: a[0].length, far: shown("indoor", 12, 8), near: shown("indoor", 2, 2), through: grid((x, z) => shown("below0", x + 8, z + 5)).some(([, , v]) => v > 0) };
}
test("a closed floor lets no light through, however many lamps are lit upstairs, also when every floor is shown as in Walk around", async () => {
  for (const storey of [null, 0]) { const none = await closed(0, { storey }); for (const n of [6, 12]) { const r = await closed(n, { storey }); assert.equal(r.floor, none.floor); assert.equal(r.far, 0, `${n} lamps upstairs`); assert.equal(r.near, none.near, "the light downstairs is the same"); assert.ok(r.near > 0); assert.equal(r.through, false); } }
});
test("with a hole drawn in the same floor the light comes through it", async () => { const r = await closed(6, { hole: [sq(11, 7, 2, 2)] }); assert.equal(r.through, true); });
test("a lamp is counted on the floor it hangs on, also on a step down, in a home on one floor and without a room under it", async () => {
  const { onFloor } = await import(F + "light-through.js"), box = [0, 0, 4, 4], room = [{ id: "a", box, y: 0, storey: 0 }, { id: "sunk", box: [4, 0, 8, 4], y: -1.2, storey: 0 }, { id: "b", box, y: 2.7, storey: 1 }], lamp = (r, more) => ({ L: { room: r }, room: r, pos: { x: 1, y: 1, z: 1 }, ...more });
  const list = [lamp(room[0]), lamp(room[1], { pos: { x: 5, y: 0.5, z: 1 } }), lamp(room[2], { pos: { x: 1, y: 4, z: 1 } }), { outdoor: true, pos: { x: 20, y: 1, z: 1 } }, { L: { storey: 1 }, pos: { x: 20, y: 4, z: 1 } }, { L: { storey: 0 }, pos: { x: 20, y: 1, z: 1 } }], card = { _room: room, _data: { room }, _roomAt: () => null };
  assert.deepEqual(onFloor(card, list, 0).map((q) => list.indexOf(q)), [0, 1, 3, 5]); assert.deepEqual(onFloor(card, list, 2.7).map((q) => list.indexOf(q)), [2, 3, 4]); assert.equal(onFloor({ ...card, _room: room.slice(0, 2) }, list, 0), list, "one floor: nothing is sorted out");
});
