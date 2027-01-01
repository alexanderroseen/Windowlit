/* On a walk both floors have light on them, for the stairs show them at once. Each floor has a light map of its own (_otherFloors in lamps3d.js), and one that is not touched is not counted again. */
import test from "node:test";
import assert from "node:assert/strict";
import { THREE, drawn, lampHome } from "./lamp-home.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", { planForm } = await import(F + "planbuild-format.js"), { planMode } = await import(F + "planbuild.js"), { LightMap, tally } = await import(F + "light-map.js"), Card = customElements.get("windowlit-card").prototype;
const R = [[0, 0], [8, 0], [8, 6], [0, 6]], jobs = [];
class Map1 extends LightMap { constructor(k) { super(k); this.w = { postMessage: (j) => { jobs.push(j); this._done({ nr: j.nr, out: tally(j), calc: 0 }); }, terminate: () => { this.gone = true; } }; } }
/** A home with so many floors, with lamps lit on each as asked: [2, 1] is two on the ground floor and one upstairs. */
async function home(lit, { floors = lit.length, holes = [], walk = true, base = 0 } = {}) {
  const S = [...Array(floors).keys()], plan = planForm({ v: 1, roof: "flat", storeys: floors, bodyList: [{ id: "k1", storeys: floors, floor: base, roof: { form: "flat" } }], wallList: S.flatMap((s) => R.map((a, i) => ({ id: `w${s}${i}`, storey: s, a, b: R[(i + 1) % 4], t: 0.2 }))), room: S.map((s) => ({ id: "r" + s, storey: s, p: R, holes: s ? holes : [] })) }), { dx, dz } = planMode(plan), data = await drawn(plan), entities = {}, positions = {};
  lit.forEach((n, s) => { const r = data.room[s]; r.light = []; for (let i = 0; i < n; i++) { const e = `light.s${s}_${i}`; r.light.push(e); entities[e] = { entity_id: e, area_id: r.id }; positions[e] = { x: dx + 2 + i * 1.5, z: dz + 3, h: (r.y || 0) + 2.1, modeKey: "own" }; } });
  const k = await lampHome(data, { entities, positions }), wait = () => new Promise((r) => setTimeout(r, 130)); jobs.length = 0;   // no point lights: the nearest lamps have one, and only the others are in the map
  Object.assign(k, { _plan: plan, _storey: null, _point: [], _gaOn: walk, setAttribute() {}, _lightMap: Card._lightMap, _ljk: new Map1(k), _wallSheenUpd() {} }); k.getAttribute = (n) => (n === "data-design" ? "2" : null); delete k._lampLight;
  const show = async () => { k._apply(); await wait(); };
  /** The floors that have light on them in the picture, from below. */
  const seen = () => { const out = []; k._scen.traverseVisible((o) => { if (o.name === "ljuskarta_indoor" && o.material.map.image.data.some((v, i) => i % 4 === 0 && v > 20)) out.push(+(o.position.y - 0.065).toFixed(2)); }); return out.sort((a, b) => a - b); };
  const set = async (e, state) => { k._hass.states[e] = { ...k._hass.states[e], state }; await show(); }; await show(); return { k, seen, set, show, floor: data.room.map((r) => +(r.y || 0).toFixed(2)) };
}
test("on a walk every floor with a lit lamp has light on it, whichever has the most", async () => {
  for (const lit of [[2, 2], [1, 4], [4, 1], [1, 2, 1]]) { const h = await home(lit); assert.deepEqual(h.seen(), h.floor, String(lit)); }
  const c = await home([1, 2], { base: -2.6 }); assert.deepEqual(c.seen(), c.floor, "a cellar");
});
test("a floor where nothing is lit has none, and none comes through the closed floor", async () => {
  const h = await home([2, 0]); assert.deepEqual(h.seen(), [h.floor[0]]); const u = await home([0, 2]); assert.deepEqual(u.seen(), [u.floor[1]]);
});
test("a lamp that goes on or off counts its own floor and no other, and the maps keep their floors", async () => {
  const h = await home([2, 3]); assert.equal(jobs.length, 2); const main = h.k._ljk._maps.indoor.y; for (const e of ["light.s1_0", "light.s1_1"]) { jobs.length = 0; await h.set(e, "off"); assert.equal(jobs.length, 1, e); assert.ok(Math.abs(jobs[0].maps[0].y - h.floor[1]) < 0.01); assert.equal(h.k._ljk._maps.indoor.y, main); assert.deepEqual(h.seen(), h.floor); }
  await h.set("light.s1_2", "off"); assert.deepEqual(h.seen(), [h.floor[0]], "the last one upstairs"); await h.set("light.s1_2", "on"); assert.deepEqual(h.seen(), h.floor);
  jobs.length = 0; await h.show(); assert.equal(jobs.length, 0, "nothing has changed");
});
test("after the walk the light of the other floors is taken away, and a home on one floor has one map all the time", async () => {
  const h = await home([2, 2]), others = [...h.k._ljkOther.values()]; assert.equal(others.length, 1); h.k._gaOn = false; await h.show(); assert.equal(h.k._ljkOther.size, 0); assert.ok(others[0].gone); let n = 0; h.k._scen.traverse((o) => { if (o.name === "ljuskarta_indoor") n++; }); assert.equal(n, 1);
  const one = await home([3]); assert.equal(jobs.length, 1); assert.equal(one.k._ljkOther.size, 0); const out = await home([2, 2], { walk: false }); assert.equal(jobs.length, 1); assert.equal(out.k._ljkOther.size, 0);
});
