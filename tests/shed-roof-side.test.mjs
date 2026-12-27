// A shed roof on a building beside another one falls away from it (VISN-GARAGETAK). The roof is built and measured, on all four sides; a drawn house keeps its roof.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const W = '../custom_components/windowlit/www/windowlit/', { krMethods, fallAway } = await import(W + 'fn/drawer-body.js'), { normPlan, buildHouseEverything } = await import(W + 'fn/planbuild.js'), { roofSurfaces } = await import(W + 'fn/string-edges.js');
const home = (n) => JSON.parse(readFileSync(new URL(`${W}demo_homes/${n}.json`, import.meta.url), 'utf8'));

/* A house of 10 × 8 m with a room, and the drawing tool as far as it is needed to put a building down. */
const corners = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], ring = (p, body, id) => p.map((a, i) => ({ id: id + i, a, b: p[(i + 1) % 4], t: 0.3, storey: 0, ...(body && { body }) }));
const house = () => normPlan({ v: 1, use: true, roof: 'gableRoof', roofPitch: 30, ridge: 'auto', ceilHeight: 2.5, storeys: 1, bodyList: [{ id: 'k1', type: 'house' }], wallList: ring(corners([0, 0, 10, 8]), null, 'w'), room: [{ id: 'r1', nameLabel: 'Room', storey: 0, p: corners([0, 0, 10, 8]) }], openings: [] });
function tool(plan, type, B, D) {
  let n = 0; const fields = { '#rtkb': { value: String(B) }, '#rtkd': { value: String(D) } }, said = [];
  return Object.assign(Object.create(krMethods), { plan, storey: 0, kr: 'k1', krNew: { type }, said, dlg: { querySelector: (s) => fields[s] }, before() {}, after(t) { said.push(t); }, notify(t) { said.push(t); }, adapt() {}, drawSide() {}, draw() {}, updStorey() {},
    newItemId: (p) => p + 'n' + ++n, addWall(a, b) { plan.wallList.push({ id: 'vn' + ++n, a, b, t: 0.2, storey: 0, body: this.kr }); }, addRoom(p, nameLabel) { const r = { id: 'rn' + ++n, nameLabel, storey: 0, p, body: this.kr }; plan.room.push(r); return r; } });
}
/* How high the roof is at the house and at the other end, from what is built. */
async function ends(plan, id, [nx, nz]) {
  const k = roofSurfaces(await buildHouseEverything(plan, {})).find((r) => r.n.includes(id)), at = (s) => k.h(k.c[0] + nx * s, k.c[1] + nz * s); return { by: at(-1), out: at(1) };
}
// where the building stands, its upper left corner for 4 × 3 m, and the way out from the house
const SIDES = { right: [[10, 2], [1, 0], 270], left: [[-4, 2], [-1, 0], 90], above: [[3, -3], [0, -1], 180], below: [[3, 8], [0, 1], 0] };

for (const [name, [at, out, dir]] of Object.entries(SIDES)) for (const type of ['shed', 'carport', 'patioRoof']) test(`a new ${type} ${name} of the house has a roof that falls away from it`, async () => {
  const plan = house(), t = tool(plan, type, 4, 3); t.krPutAt(at); const k = plan.bodyList[1]; assert.equal(k.roof.form, 'monoPitch'); assert.equal(k.roof.slopeDir, dir);
  const h = await ends(plan, k.id, out); assert.ok(h.by > h.out + 0.1, `${h.by} by the house, ${h.out} out`);
});
for (const [name, [at, out, dir]] of Object.entries(SIDES)) test(`a garage ${name} of the house begins with a gable, and falls away from the house when it is given a shed roof`, async () => {
  const plan = house(), t = tool(plan, 'garage', 4, 3); t.krPutAt(at); const k = plan.bodyList[1]; assert.equal(k.roof.form, 'gableRoof'); assert.equal(k.roof.slopeDir, 0);
  t.krClick({ dataset: { kr: 'form:monoPitch' } }); assert.equal(k.roof.slopeDir, dir); const h = await ends(plan, k.id, out); assert.ok(h.by > h.out + 0.1);
  t.krClick({ dataset: { kr: 'slopeDir:0' } }); t.krClick({ dataset: { kr: 'form:monoPitch' } }); assert.equal(k.roof.slopeDir, 0, 'what somebody has chosen stays when the same kind is pressed again');
  t.krClick({ dataset: { kr: 'slopeDir:180' } }); t.krClick({ dataset: { kr: 'form:gableRoof' } }); t.krClick({ dataset: { kr: 'form:monoPitch' } }); assert.equal(k.roof.slopeDir, 180, 'and when the roof has been another kind in between');
});
test('by itself, in a corner, between two houses, a little way off and beside a wall at an angle', () => {
  const box = [0, 0, 4, 3], wall = (a, b) => ({ a, b }), left = wall([0, -5], [0, 9]), right = wall([4, -5], [4, 9]), above = wall([-5, 0], [9, 0]), below = wall([-5, 3], [9, 3]);
  assert.equal(fallAway(box, []), 0); assert.equal(fallAway(box, [left]), 270); assert.equal(fallAway(box, [right]), 90); assert.equal(fallAway(box, [above]), 0); assert.equal(fallAway(box, [below]), 180);
  assert.equal(fallAway(box, [left, right]), 0, 'between two walls it falls along them'); assert.equal(fallAway(box, [left, right, below]), 180); assert.equal(fallAway(box, [left, wall([0, 0], [1, 0])]), 270, 'in a corner away from the longest');
  assert.ok([0, 270].includes(fallAway(box, [left, above])));
  assert.equal(fallAway(box, [wall([-0.6, -5], [-0.6, 9])]), 270, '60 cm from the house'); assert.equal(fallAway(box, [wall([-3, -5], [-3, 9])]), 0, '3 m from it');
  assert.equal(fallAway(box, [wall([-0.5, -1], [-0.1, 4])]), 270); assert.equal(fallAway(box, [wall([-6, 1], [0, 1])]), 0, 'a wall that only ends there is not beside it');
});
test('a drawn building keeps the way its roof falls, also towards the house', async () => {
  for (const dir of [0, 90, 180, 270]) { const raw = home('show-home'); raw.bodyList[1].roof.slopeDir = dir; assert.equal(normPlan(normPlan(raw)).bodyList[1].roof.slopeDir, dir); }
  const plan = house(); plan.bodyList.push(normPlan({ ...home('show-home') }).bodyList[1]); plan.bodyList[1].roof.slopeDir = 90; const t = tool(plan, 'shed', 3, 2); t.krPutAt([10, 2]); assert.equal(plan.bodyList[1].roof.slopeDir, 90); assert.equal(plan.bodyList[2].roof.slopeDir, 270);
});
test('the garage of the show home falls away from the house, and its measures are the same', async () => {
  const plan = normPlan(home('show-home')), h = await ends(plan, 'k2', [1, 0]); assert.ok(h.by > h.out + 0.2, `${h.by} by the house, ${h.out} out`);
  assert.equal(readFileSync(new URL('../demo_homes/show-home.json', import.meta.url), 'utf8').replaceAll('\r', ''), readFileSync(new URL(W + 'demo_homes/show-home.json', import.meta.url), 'utf8').replaceAll('\r', ''));
});
