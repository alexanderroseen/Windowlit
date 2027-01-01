// The layer "Watering zones": only with irrigation valves, on the plot, and a guessed shape looks guessed.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 }; globalThis.screen ??= { width: 1280, height: 800 };
const pen = new Proxy({}, { get: (o, p) => (p === "measureText" ? () => ({ width: 40 }) : () => {}), set: () => true }); globalThis.document ??= { createElement: () => ({ getContext: () => pen, style: {} }), addEventListener() {}, documentElement: { style: {} } };
const W = "../custom_components/windowlit/www/windowlit/", { zonesOn, zoneWords, default: layer, signPlace } = await import(W + "fn/watering.js"), { THREE } = await import(W + "overview.js"), L = await import(W + "functions.js"), { needText } = await import(W + "fn/feature-needs.js"), { moduleFile } = await import(W + "fn/module-file.js");
const { buildHouseEverything, readPlan, planMode } = await import(W + "fn/planbuild.js"), villa = JSON.parse(readFileSync(new URL(W + "demo_homes/villa-1-storey.json", import.meta.url), "utf8")), now = Date.parse("2026-07-01T10:10:00Z");
const valve = (name, state, more = {}) => ({ state, last_changed: "2026-07-01T10:00:00Z", attributes: { friendly_name: name, device_class: "irrigation", ...more } }), inside = (p, [x, z]) => { let hit = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) hit = !hit; return hit; };
async function card(states) {
  const plan = await readPlan(structuredClone(villa)), d = await buildHouseEverything(plan, {}), rows = new Map(), k = { _data: d, _plan: plan, _hass: { states }, _scen: new THREE.Scene(), _config: {}, isAdmin: () => true, drawn: 0, _drawNow() { this.drawn++; }, _ovRow: (id) => { if (!rows.has(id)) rows.set(id, {}); return rows.get(id); }, _ovTakeAway: (id) => rows.delete(id), rows }; return k;
}
const start = (k) => { const m = Object.create(layer); m.start({ card: k, hass: k._hass }); return m; }, parts = (k, n) => { const out = []; k._scen.traverse((o) => { if (o.name.startsWith(n)) out.push(o); }); return out; };
test("a home without an irrigation valve has neither the layer nor a drawing", async () => {
  for (const states of [{}, { "valve.main_water": { state: "open", attributes: { friendly_name: "Main water" } }, "switch.sprinkler": { state: "on", attributes: {} } }]) {
    const k = await card(states), F = new L.Features(k); assert.equal(F.fits(L.FEATURES.find((f) => f.id === "watering")), false); start(k); assert.equal(k._scen.children.length, 0); assert.equal(k.rows.size, 0); assert.match(needText(k._hass, "watering"), /irrigation valve.*does not have it yet/);
  }
  const k = await card({ "valve.a": valve("Lawn", "closed") }), f = L.FEATURES.find((x) => x.id === "watering"); assert.equal(new L.Features(k).fits(f), true); assert.deepEqual([f.kind, f.layerGroup, moduleFile(f.id), !!L.LAYER_TEXT.watering], ["layer", "tomten", "watering", true]);
  k._data = { ...k._data, type: "apartment" }; assert.equal(new L.Features(k).fits(f), false, "a flat has no plot");
});
test("a shape that is told lies where the drawing tool has it, and the rest is shared out over the plot as guesses", async () => {
  const k = await card({ "valve.a": valve("Bed", "open", { zone_polygon: [[1, 1], [4, 1], [4, 3], [1, 3]], duration_seconds: 900 }), "valve.b": valve("North", "closed"), "valve.c": valve("South", "closed", { rain_pause: true }) }), Z = zonesOn(k, k._hass, now), { dx, dz } = planMode(k._plan);
  assert.deepEqual(Z.map((z) => [z.name, z.approximate]), [["Bed", false], ["North", true], ["South", true]]); assert.deepEqual(Z[0].polygon, [[1 + dx, 1 + dz], [4 + dx, 1 + dz], [4 + dx, 3 + dz], [1 + dx, 3 + dz]]);
  const P = k._data.plotBoundary, xs = P.map((q) => q[0]), mid = (Math.min(...xs) + Math.max(...xs)) / 2; assert.ok(Z[1].polygon.every(([x]) => x <= mid + 1e-6) && Z[2].polygon.every(([x]) => x >= mid - 1e-6), "the two that are guessed share the whole plot"); for (const z of Z.slice(1)) { const c = z.polygon.reduce((s, q) => [s[0] + q[0] / z.polygon.length, s[1] + q[1] / z.polygon.length], [0, 0]); assert.ok(inside(P, c)); }
  assert.deepEqual(zoneWords(Z[0]), ["Running", "Estimated time left: 5 min"]); assert.deepEqual(zoneWords(Z[2]), ["Closed", "Rain pause"]);
});
test("a guess is dashed, pale and says so, in 3D and in words; a known zone is none of it", async () => {
  const k = await card({ "valve.a": valve("Bed", "closed", { zone_polygon: [[1, 1], [4, 1], [4, 3], [1, 3]] }), "valve.b": valve("North <b>", "closed") }), m = start(k), edges = parts(k, "watering_edge"), fields = parts(k, "watering_valve");
  assert.deepEqual(edges.map((e) => !!e.material.isLineDashedMaterial), [false, true]); assert.ok(edges[1].geometry.attributes.lineDistance, "without the distances the line is not dashed"); assert.ok(fields[1].material.opacity < fields[0].material.opacity / 3); assert.equal(parts(k, "watering_sign").length, 2);
  const html = k.rows.get("watering").innerHTML; assert.match(html, /Bed · Closed<\/li>/); assert.match(html, /North &lt;b&gt; · Closed · Guessed place/); assert.match(html, /is not known/); for (const f of fields) assert.equal(f.raycast.length, 0);
  const was = m.grp, n = k.drawn; m.update(k._hass); assert.equal(m.grp, was, "nothing is built again while nothing changes"); assert.equal(k.drawn, n);
  k._hass = { states: { ...k._hass.states, "valve.b": valve("North", "open") } }; m.update(k._hass); assert.notEqual(m.grp, was); assert.equal(k._scen.children.length, 1); assert.match(k.rows.get("watering").innerHTML, /North · Running/);
  m.update({ states: {} }); assert.equal(k._scen.children.length, 0); assert.equal(k.rows.size, 0); m.update(k._hass); m.stop(); assert.equal(k._scen.children.length, 0); assert.equal(k.rows.size, 0);
});
test("the sign of a zone stands on the ground beside the house, and in the middle when nothing stands there", () => {
  const plot = [[0, 0], [20, 0], [20, 30], [0, 30]], house = [[4, 6, 16, 18]]; assert.deepEqual(signPlace(plot), [10, 15]);
  const [x, z] = signPlace(plot, house); assert.ok(z > 21 && z < 27 && x > 2 && x < 18, `${x}, ${z}`); assert.deepEqual(signPlace(plot, [[0, 0, 20, 30]]), [10, 15], "no ground at all: the middle");
  const L = [[0, 0], [10, 0], [10, 2], [2, 2], [2, 10], [0, 10]], [a, b] = signPlace(L); assert.ok(inside(L, [a, b]), "the middle of a bent zone can lie outside it");
});
test("without a drawn plot nothing is guessed, and a broken shape is no shape", async () => {
  const k = await card({ "valve.a": valve("A", "open"), "valve.b": valve("B", "open", { zone_polygon: [[0, 0], [2, 0], [2, 2]] }), "valve.c": valve("C", "open", { zone_polygon: "x" }) }); delete k._data.plotBoundary; assert.deepEqual(zonesOn(k, k._hass, now).map((z) => z.name), ["B"]);
});
test("it only shows: nothing in the layer calls Home Assistant", () => assert.doesNotMatch(readFileSync(new URL(W + "fn/watering.js", import.meta.url), "utf8"), /callService|callWS|_call\(|send\(/));
