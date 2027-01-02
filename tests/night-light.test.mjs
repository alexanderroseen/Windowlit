// A lamp that is meant to be on weakly is not told as one that was left on, and a sign over a thing can be tapped.
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {};
const memory = new Map(); globalThis.localStorage ??= { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, String(v)), removeItem: (k) => memory.delete(k) };
const FN = "../custom_components/windowlit/www/windowlit/fn/", { nightLight } = await import(FN + "home-state.js"), { Away } = await import(FN + "away.js"), { touchLit } = await import(FN + "motion-control.js");
const { THREE, tagSign } = await import(FN + "../overview.js"), { pickSign } = await import(FN + "thing-signs.js");
const H = 3600e3, NOW = Date.now(), iso = (t) => new Date(t).toISOString(), on = (brightness, more) => ({ state: "on", last_changed: iso(NOW - 13 * H), attributes: { friendly_name: "x", ...(brightness == null ? {} : { brightness }), ...more } });

test("10 % and less is a night light; a lamp that does not say how bright it is, is not", () => {
  assert.deepEqual([on(3), on(26), on(27), on(255), on(null), { state: "off", attributes: { brightness: 3 } }, undefined].map(nightLight), [true, true, false, false, false, false, false]);
});

const seen = async (lamps) => {
  memory.clear(); const states = Object.fromEntries(Object.entries(lamps).map(([id, s]) => [id, { entity_id: id, ...s }]));
  const h = { user: { id: "u", is_admin: true }, language: "en", states: { ...states, "lock.a": { entity_id: "lock.a", state: "locked", last_changed: iso(NOW - 99 * H), attributes: {} } }, callWS: async (m) => Object.fromEntries(m.entity_ids.map((e) => [e, [{ s: e === "lock.a" ? "locked" : "on", lu: (NOW - 13 * H) / 1000 }]])) };
  const a = new Away({ hass: () => h, admin: () => true, conf: () => ({}), persons: () => [], watch: () => ({ doors: [{ id: "lock.a", kind: "lock" }], alarms: [], robots: [], bells: [], parcels: [], lamps: [{ room: "Bedroom", ids: Object.keys(lamps) }] }), name: (id) => id, changed() {}, seen: () => NOW - 10 * H });
  await a.run(); const w = a.words(); a.clear(); return w;
};
test("the night light is left out, and a lamp that was left on says its name and what it is", async () => {
  const none = await seen({ "light.night": on(3) }); assert.ok(!none.rows.some((x) => x.row.key === "lit")); assert.ok(none.lines.some((x) => x.endsWith("Locks, doors, windows and alarms checked: 1")), none.lines.join());
  const one = (await seen({ "light.night": on(3), "light.desk": on(200) })).rows.find((x) => x.row.key === "lit"); assert.deepEqual(one.row.lit, ["light.desk"]); assert.match(one.sub, /^light\.desk · since/);
  const group = (await seen({ "light.all": on(200, { entity_id: ["light.desk"] }), "light.desk": on(200) })).rows.find((x) => x.row.key === "lit"); assert.deepEqual(group.row.lit, ["light.desk"]);
});

test("Check is as quiet about a night light that motion controls", () => {
  const k = { _touchControl: { "light.a": ["binary_sensor.m"] } }, S = (b) => ({ "light.a": on(b), "binary_sensor.m": { state: "off", last_changed: iso(NOW - 2 * H), attributes: {} } });
  assert.equal(touchLit(k, S(3), 30, NOW).length, 0); assert.equal(touchLit(k, S(200), 30, NOW).length, 1);
});

test("a sign is tapped where it is seen: not beside it, not when it is hidden and not behind a wall", () => {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100), thing = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ depthTest: true })); cam.position.set(0, 0, 10); cam.updateMatrixWorld();
  m.name = "thing_sign"; m.scale.setScalar(0.3); m.userData.ent = "media_player.a"; tagSign(m, "work", "x"); thing.add(m); scene.add(thing); scene.updateMatrixWorld(true);
  let wall = null; const k = { _scen: scene, _cam: cam, _canvas: { getBoundingClientRect: () => ({ left: 10, top: 20, width: 400, height: 400 }) }, _pickUp: () => wall }, at = (x, y) => pickSign(k, { clientX: 10 + x, clientY: 20 + y });
  m.visible = true; assert.equal(at(200, 200), "media_player.a"); assert.equal(at(218, 200), "media_player.a"); assert.equal(at(240, 200), null);
  wall = { distance: 5 }; assert.equal(at(200, 200), null); wall = { distance: 9.8 }; assert.equal(at(200, 200), "media_player.a"); wall = null;
  thing.visible = false; assert.equal(at(200, 200), null); thing.visible = true; scene.remove(thing); assert.equal(at(200, 200), null);
});

test("the first tap does not eagerly load the sign renderer",async()=>{
  const {readFileSync}=await import("node:fs");
  const card=readFileSync(new URL("../custom_components/windowlit/www/windowlit/windowlit-card.js",import.meta.url),"utf8");
  assert.doesNotMatch(card,/^import .*from ".*thing-signs\.js"/m);
});
