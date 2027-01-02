import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL("http://localhost/");
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get() {}, define() {} };
const F = "../custom_components/windowlit/www/windowlit/fn/";
const { fetchGround, proposal, terrainAnswer, terrainHtml } = await import(F + "terrain-file.js");
const { terrain } = await import(F + "terrain.js");
const run = async (file, options) => ({ height: await terrain(file, options), survey: options.survey });
const points = [];
for (let x = -16; x < 16; x++) for (let y = -16; y < 16; y++) points.push([x+.5, y+.5, 50+(x+.5)*.1]);
function tool(old) {
  const calls = [], hist = [];
  const h = { config: { country: "SE" }, callWS: async m => {
    calls.push(m);
    return { points, convergence: 2, source: "Markhöjdmodell Nedladdning ©Lantmäteriet (modified, CC BY 4.0)" };
  } };
  return { k: { _hass: h, isAdmin: () => true }, calls, hist, plan: { north: 88, wallList: [], room: [],
    plot: { p: [[-8,-8],[8,-8],[8,8],[-8,8]] }, height: old ? [{ x: 1, z: 2, h: 3 }] : [] },
    dlg: { querySelector: () => null }, fold: () => "", drawSide() {}, draw() {}, notify() {},
    before() { hist.push(this.plan.height); }, outdoorNewItem() {} };
}
for (const old of [true, false]) test("Swedish terrain: consent, slope and undo history, existing heights " + old, async () => {
  const rt = tool(old), was = rt.plan.height;
  assert.match(terrainHtml(rt), /terrain:fetch/);
  await fetchGround(rt, async () => false, run);
  assert.equal(rt.calls.length, 0);
  await fetchGround(rt, async () => true, run);
  assert.deepEqual(rt.calls, [{ type: "windowlit/fetch_ground_heights" }]);
  assert.equal(rt.plan.height, was);
  const t = proposal(rt);
  assert.equal(t.survey.slope, 10);
  assert.ok(Math.abs(t.survey.level - 50) < .2);
  assert.ok(t.height.find(q => q.z > 6).h > .5);
  assert.match(terrainHtml(rt), /RH 2000/);
  terrainAnswer(rt, "use");
  assert.deepEqual(rt.hist, [was]);
  assert.equal(rt.plan.height, t.height);
});
test("no admin, unavailable service and an abandoned preview preserve the drawing", async () => {
  const rt = tool(true), was = rt.plan.height;
  rt.k.isAdmin = () => false;
  assert.doesNotMatch(terrainHtml(rt), /terrain:fetch/);
  await fetchGround(rt, async () => true, run);
  assert.equal(rt.calls.length, 0);
  rt.k.isAdmin = () => true;
  await fetchGround(rt, async () => true, run);
  terrainAnswer(rt, "no");
  rt.k._hass.callWS = async () => { throw { code: "fetch_failed" }; };
  await fetchGround(rt, async () => true, run);
  assert.equal(proposal(rt), null);
  assert.equal(rt.plan.height, was);
  assert.equal(rt.hist.length, 0);
});
