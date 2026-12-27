// The layer "What turned on the light" (fn/lamp-trail.js): a trail from what started an automation to the lamp it turned on, only when Home Assistant itself says so, and the same in words. Every name is made up.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
class El {
  constructor() { this.html = ""; this.kids = []; this.dataset = {}; this.hidden = false; this.isConnected = true; this.textContent = ""; this.style = {}; }
  set innerHTML(v) { this.html = v; } get innerHTML() { return this.html; }
  setAttribute() {} append(...x) { this.kids.push(...x); } appendChild(x) { return x; } addEventListener() {} contains() { return false; } querySelector() { return null; }
}
globalThis.document = { createElement: () => new El(), hidden: false };
const web = "../custom_components/windowlit/www/windowlit/", { THREE } = await import(web + "overview.js");
const M = await import(web + "fn/lamp-trail.js"), { default: LampTrail, MOST, RUN_MS, STILL_MS, lampPlace, sourcePlace } = M, { LampWhy } = await import(web + "fn/lamp-why.js"), A = await import(web + "fn/automation-map.js");
const wait = async (done, n = 200) => { while (!done() && n--) await new Promise((r) => setTimeout(r, 5)); assert.ok(done(), "it never came"); };

let nr = 0; const mark = () => "mark" + ++nr, iso = (ago = 0) => new Date(Date.now() - ago).toISOString();
const st = (state, name, more = {}, context = { id: mark(), parent_id: null, user_id: null }, ago = 60e3) => ({ state, attributes: { friendly_name: name, ...more }, last_changed: iso(ago), last_updated: iso(ago), context });
const does = (trigger, ids, how = "turn_on", more = {}) => ({ triggers: [].concat(trigger), actions: [{ action: "light." + how, target: { entity_id: [].concat(ids) } }], ...more });
const when = (id, to = "on") => ({ trigger: "state", entity_id: id, to });
const CONFIGS = { "automation.hall": does(when("binary_sensor.hall_motion"), "light.hall"), "automation.door": does(when("binary_sensor.front_door"), "light.porch"), "automation.button": does({ trigger: "state", entity_id: "event.wall_button" }, "light.desk"),
  "automation.dusk": does({ trigger: "time", at: "18:42:00" }, "light.hall"), "automation.off": does(when("binary_sensor.hall_motion", "off"), "light.hall", "turn_off"), "automation.all": does(when("binary_sensor.hall_motion"), "light.downstairs"), "automation.any": does(when("binary_sensor.any_motion"), "light.desk") };
const LAMPS = { "light.hall": [1, 2, 1], "light.porch": [6, 2, 1], "light.desk": [3, 1, 5] }, SIGNS = { "binary_sensor.hall_motion": [0, 2, 0], "binary_sensor.front_door": [6, 1, 0], "event.wall_button": [3, 1, 3] };
/** A made-up home with the layer in it. step(...): what Home Assistant sends in one message. */
function card({ admin = true, limited = false, only = false, configs = CONFIGS, quality = "medium", calm = false, states = {}, ws = null, lamps = LAMPS, signs = SIGNS } = {}) {
  const asked = [], v = (p) => new THREE.Vector3(...p), scene = new THREE.Scene();
  const S = { "binary_sensor.hall_motion": st("off", "Hall sensor", { device_class: "motion" }), "binary_sensor.front_door": st("off", "Front door", { device_class: "door" }), "event.wall_button": st("2026-01-01T10:00:00+00:00", "Wall button", { device_class: "button", event_types: ["single"] }),
    "binary_sensor.any_motion": st("off", "Any motion", { device_class: "motion", entity_id: ["binary_sensor.hall_motion", "binary_sensor.attic_motion"] }), "binary_sensor.attic_motion": st("off", "Attic sensor", { device_class: "motion" }),
    "light.hall": st("off", "Hall lamp"), "light.porch": st("off", "Porch lamp"), "light.desk": st("off", "Desk lamp"), "light.downstairs": st("off", "Downstairs", { entity_id: ["light.hall", "light.porch"] }),
    ...Object.fromEntries(Object.keys(configs).map((id) => [id, st("on", id.slice(11), { last_triggered: null })])), ...states };
  const k = { asked, drawn: 0, scene, _scen: scene, _q: quality, _storey: null, _data: { room: [] }, _control: { travel: false, timeTravel() { return this.travel; } }, _fn: { only: () => only, limited: () => limited }, isAdmin() { return this._hassLive.user.is_admin; }, _withoutMotion: () => calm, _drawNow() { this.drawn++; }, _isHidden: () => false,
    _lampM: new Map(Object.entries(lamps).map(([id, p]) => [id, { c0: v(p), meshes: [{ position: v([0, 0, 0]) }] }])), _entMesh: new Map(Object.entries(signs).map(([id, p]) => [id, { position: v(p), userData: { place: "saved" } }])), _entPoint(id) { const m = this._entMesh.get(id); return m ? m.position.clone() : this._entRoom(id) ? this._roomMiddle() : null; }, _entRoom: (id) => (id === "binary_sensor.attic_motion" ? "attic" : null), _roomMiddle: () => v([9, 1.3, 9]),
    _hassLive: { language: "en", connection: {}, connected: true, config: { state: "RUNNING" }, user: { id: "me", is_admin: admin }, areas: { hall: { area_id: "hall", name: "the hall" } }, devices: {}, entities: { "binary_sensor.hall_motion": { entity_id: "binary_sensor.hall_motion", area_id: "hall" } }, states: S,
      async callWS(m) { asked.push(m.type); if (ws) return ws(m); if (m.type === "automation/config") return { config: configs[m.entity_id] || null }; return m.type === "blueprint/list" ? {} : []; } } };
  const layer = new LampTrail();
  Object.assign(k, { layer, say: (id) => layer.words(id), trails: () => layer.trails.list,
    set(h) { k._hassLive = { ...k._hassLive, ...h }; layer.update(k._hassLive); },
    step(more) { k.set({ states: { ...k._hassLive.states, ...more } }); },
    put(id, state, context = { id: mark(), parent_id: null, user_id: null }, ago = 0) { const s = k._hassLive.states[id]; return { [id]: { ...s, state, last_changed: s.state === state ? s.last_changed : iso(ago), last_updated: iso(ago), context } }; },
    /** What Home Assistant does: the sensor gets a mark, the run one of its own with that as the parent, and the lamps the mark of the run. */
    run(by, from, ids, { state = "on", lamp = "on" } = {}) { const c = mark(), r = { id: mark(), parent_id: from ? c : null, user_id: null }; if (from) k.step(k.put(from, state, { id: c, parent_id: null, user_id: null })); k.step(k.put(by, "on", r)); k.step(Object.assign({}, ...[].concat(ids).map((id) => k.put(id, lamp, r)))); return r; },
    async on() { layer.start({ card: k }); await wait(() => !layer.reading); return k; }, off() { layer.stop(); } });
  return k;
}
const ready = async (o, f) => { const k = await card(o).on(); try { assert.ok(k.layer.graph && k.layer.was, "it follows the home"); await f(k); } finally { k.off(); } };
const ends = (k) => k.trails().map((x) => [x.id, x.a.toArray(), x.b.toArray()]);

test("motion: a trail from the sensor to the lamp, and the same in words", () => ready({}, (k) => {
  k.run("automation.hall", "binary_sensor.hall_motion", "light.hall");
  assert.deepEqual(ends(k), [["light.hall", [0, 2, 0], [1, 2, 1]]]); assert.match(k.say("light.hall"), /^Motion in the hall \d\d?[.:]\d\d( [AP]M)?$/i); assert.equal(k.say("light.desk"), "");
}));
test("the sensor says something new before the lamp is lit: it is still known", () => ready({}, (k) => {
  const c = mark(), r = { id: mark(), parent_id: c, user_id: null };
  k.step(k.put("binary_sensor.hall_motion", "on", { id: c })); k.step({ ...k.put("binary_sensor.hall_motion", "off"), ...k.put("automation.hall", "on", r) }); k.step(k.put("light.hall", "on", r));
  assert.equal(k.trails().length, 1); assert.match(k.say("light.hall"), /^Motion in the hall/);
}));
test("a door and a button", () => ready({}, (k) => {
  k.run("automation.door", "binary_sensor.front_door", "light.porch"); k.run("automation.button", "event.wall_button", "light.desk", { state: "2026-01-02T10:00:00+00:00" });
  assert.deepEqual(ends(k).map((x) => x[0]), ["light.porch", "light.desk"]); assert.match(k.say("light.porch"), /^Front door was opened \d/); assert.match(k.say("light.desk"), /^Wall button was pressed \d/);
}));
test("a clock starts it: no trail and no word, also when somebody moves at the same moment", () => ready({}, (k) => {
  k.step(k.put("binary_sensor.hall_motion", "on")); k.run("automation.dusk", null, "light.hall");
  assert.equal(k.trails().length, 0); assert.equal(k.say("light.hall"), "");
}));
test("two automations at the same time: each lamp from what started its own", () => ready({}, (k) => {
  const a = mark(), b = mark(), ra = { id: mark(), parent_id: a }, rb = { id: mark(), parent_id: b };
  k.step({ ...k.put("binary_sensor.hall_motion", "on", { id: a }), ...k.put("binary_sensor.front_door", "on", { id: b }), ...k.put("automation.hall", "on", ra), ...k.put("automation.door", "on", rb), ...k.put("light.hall", "on", ra), ...k.put("light.porch", "on", rb) });
  assert.deepEqual(ends(k), [["light.hall", [0, 2, 0], [1, 2, 1]], ["light.porch", [6, 1, 0], [6, 2, 1]]]);
}));
test("a hand on the switch, or somebody in the app: nothing, also right after an automation that did something else", () => ready({}, (k) => {
  k.step(k.put("binary_sensor.hall_motion", "on")); k.step(k.put("light.hall", "on")); assert.equal(k.trails().length, 0, "the switch");
  k.step(k.put("light.desk", "on", { id: mark(), user_id: "me" })); assert.equal(k.trails().length, 0, "the app");
  // Home Assistant keeps the mark of a run on the lamp for five seconds. The automation turned it off, and a hand turned it on again.
  const r = k.run("automation.off", "binary_sensor.hall_motion", "light.hall", { state: "off", lamp: "off" }); k.step(k.put("light.hall", "on", r));
  assert.equal(k.trails().length, 0, "what only turns it off did not turn it on"); assert.equal(k.say("light.hall"), "");
  k.step(k.put("light.hall", "off")); const q = k.run("automation.off", "binary_sensor.hall_motion", [], { state: "off" }); k.step(k.put("light.hall", "on", q)); assert.equal(k.trails().length, 0, "it was off already, so nobody saw it turned off");
}));
test("an automation that can do both turned it off, and a hand turned it on again at once", () => ready({ configs: { "automation.both": { triggers: [when("binary_sensor.hall_motion")], actions: [does([], "light.hall").actions[0], does([], "light.hall", "turn_off").actions[0]] } } }, (k) => {
  k.step(k.put("light.hall", "on")); const r = k.run("automation.both", "binary_sensor.hall_motion", "light.hall", { lamp: "off" }); k.step(k.put("light.hall", "on", r)); assert.deepEqual([k.trails().length, k.say("light.hall")], [0, ""]);
}));
test("turned off and then on by hand: the words of before are gone", () => ready({}, (k) => {
  k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); k.step(k.put("light.hall", "off")); assert.equal(k.say("light.hall"), ""); k.step(k.put("light.hall", "on", { id: mark() }, -1000)); assert.equal(k.say("light.hall"), "");
}));
test("somebody presses Run, or another automation runs it: what started it is no sensor", () => ready({}, (k) => {
  const r = { id: mark(), parent_id: mark() }; k.step(k.put("automation.hall", "on", r)); k.step(k.put("light.hall", "on", r)); assert.equal(k.trails().length, 0); assert.equal(k.say("light.hall"), "");
}));
test("Home Assistant restarts: nothing is drawn for what comes back, and afterwards it works again", () => ready({}, (k) => {
  const c = mark(), r = { id: mark(), parent_id: c };
  k.set({ connected: false }); k.set({ connected: true, config: { state: "STARTING" }, states: { ...k._hassLive.states, ...k.put("light.hall", "unavailable") } });
  k.step({ ...k.put("binary_sensor.hall_motion", "on", { id: c }), ...k.put("automation.hall", "on", r), ...k.put("light.hall", "on", r) });
  k.set({ config: { state: "RUNNING" }, states: { ...k._hassLive.states } }); assert.equal(k.trails().length, 0);
  const all = () => { const c = mark(), r = { id: mark(), parent_id: c }; return { ...k._hassLive.states, ...k.put("binary_sensor.front_door", "on", { id: c }), ...k.put("automation.door", "on", r), ...k.put("light.porch", "on", r) }; }, dark = () => k.step(k.put("light.porch", "off"));
  k.set({ config: { state: "STARTING" }, states: all() }); k.set({ config: { state: "RUNNING" }, states: { ...k._hassLive.states } }); assert.equal(k.trails().length, 0, "while it starts"); dark();
  k.set({ connected: false, states: { ...k._hassLive.states } }); k.set({ connected: true, states: all() }); assert.equal(k.trails().length, 0, "while the contact was broken"); dark();
  k.step(k.put("light.porch", "unavailable")); k.run("automation.door", "binary_sensor.front_door", "light.porch"); assert.equal(k.trails().length, 0, "it came back, nobody turned it on");
  k.step(k.put("light.hall", "off")); k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); assert.equal(k.trails().length, 1);
}));
test("a group of lamps: a trail to each lamp in it, and a group of sensors is the sensor that noticed it", () => ready({}, (k) => {
  k.run("automation.all", "binary_sensor.hall_motion", ["light.downstairs", "light.hall", "light.porch"]); assert.deepEqual(ends(k).map((x) => x[0]).sort(), ["light.hall", "light.porch"]);
  const c = mark(), r = { id: mark(), parent_id: c }; k.step({ ...k.put("binary_sensor.hall_motion", "on", { id: c }), ...k.put("binary_sensor.any_motion", "on", { id: c }) }); k.step({ ...k.put("automation.any", "on", r), ...k.put("light.desk", "on", r) });
  assert.deepEqual(ends(k).find((x) => x[0] === "light.desk")[1], [0, 2, 0]); assert.match(k.say("light.desk"), /^Motion in the hall/);
}));
test("two sensors with the same mark that both can start it: not known which, so nothing", () => ready({ configs: { ...CONFIGS, "automation.two": does([when("binary_sensor.hall_motion"), when("binary_sensor.front_door")], "light.desk") } }, (k) => {
  const c = mark(), r = { id: mark(), parent_id: c }; k.step({ ...k.put("binary_sensor.hall_motion", "on", { id: c }), ...k.put("binary_sensor.front_door", "on", { id: c }) }); k.step({ ...k.put("automation.two", "on", r), ...k.put("light.desk", "on", r) });
  assert.equal(k.trails().length, 0); assert.equal(k.say("light.desk"), "");
}));

test("who sees it: an administrator. Not a guest, a child, a babysitter or a screen that only shows", async () => {
  for (const o of [{ admin: false }, { limited: true }, { only: true }]) {
    const k = card(o); k.layer.start({ card: k }); await new Promise((r) => setTimeout(r, 20)); k.run("automation.hall", "binary_sensor.hall_motion", "light.hall");
    assert.deepEqual([k.asked, k.trails().length, k.say("light.hall"), k.scene.children.length], [[], 0, "", 0], JSON.stringify(o)); k.off();
  }
  await ready({}, (k) => { k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); k.set({ user: { id: "me", is_admin: false } }); assert.deepEqual([k.trails().length, k.say("light.hall"), k.scene.children.length], [0, "", 0], "the right was taken away"); });
});
test("the automations cannot be read: no trail and no error", async () => {
  const errors = [], was = console.error; console.error = (...x) => errors.push(x);
  try {
    for (const ws of [() => { throw new Error("unauthorized"); }, (m) => { if (m.type === "automation/config") throw new Error("not found"); return m.type === "blueprint/list" ? {} : []; }]) {
      const k = await card({ ws }).on(); k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); assert.deepEqual([k.trails().length, k.say("light.hall")], [0, ""]); k.off();
    }
  } finally { console.error = was; }
  assert.deepEqual(errors, []);
});
test("off: nothing is fetched, nothing listens and nothing is left", async () => {
  const k = card(); assert.deepEqual([k.asked, k._lampTrail], [[], undefined], "not before it is chosen");
  await k.on(); const n = k.asked.length; assert.ok(n > 0); k.run("automation.hall", "binary_sensor.hall_motion", "light.porch"); k.off();
  assert.deepEqual([k._lampTrail, k.scene.children.length, k.layer.trails.timer], [null, 0, 0]); k.run("automation.door", "binary_sensor.front_door", "light.desk"); assert.deepEqual([k.asked.length, k.scene.children.length], [n, 0]);
  const file = (f) => readFileSync(new URL(web + f, import.meta.url), "utf8");
  assert.doesNotMatch(file("fn/lamp-trail.js"), /callService|callApi|subscribe|setInterval|addEventListener/); assert.doesNotMatch(file("fn/lamp-trail.js"), /ShaderMaterial|gl_Position/, "the drawing is that of the network");
  for (const f of ["windowlit-card.js", "functions.js", "fn/quick-menu.js", "fn/lamp-why.js", "fn/automation-map.js", "fn/automation-view.js", "fn/network.js"]) assert.doesNotMatch(file(f), /["'/]lamp-trail\.js/, f);
});
test("the time travel shows no trail, and neither does a change that comes long after", () => ready({}, (k) => {
  k._control.travel = true; k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); assert.deepEqual([k.trails().length, k.say("light.hall")], [0, ""]); k._control.travel = false;
  k.set({}); k.step(k.put("binary_sensor.attic_motion", "on")); const c = mark(), r = { id: mark(), parent_id: c }; k.step({ ...k.put("binary_sensor.front_door", "on", { id: c }, 60e3), ...k.put("automation.door", "on", r, 60e3), ...k.put("light.porch", "on", r, 60e3) });
  assert.equal(k.trails().length, 0); assert.match(k.say("light.porch"), /^Front door was opened/, "but it can be read");
}));

test("low quality: only the words", () => ready({ quality: "low" }, (k) => { k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); assert.deepEqual([k.trails().length, k.scene.children.length], [0, 0]); assert.match(k.say("light.hall"), /^Motion in the hall/); }));
test("only between two things that have a place", async () => {
  const at = (id, m) => ({ ...SIGNS, ...m, [id]: undefined }), no = Object.fromEntries(Object.entries(at("binary_sensor.hall_motion")).filter(([, p]) => p));
  await ready({ signs: no }, (k) => { k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); assert.equal(k.trails().length, 0); assert.match(k.say("light.hall"), /^Motion/); });
  await ready({}, (k) => {
    k._lampM.get("light.hall").waits = true; k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); assert.equal(k.trails().length, 0, "the lamp waits for a place");
    k._entMesh.get("binary_sensor.front_door").userData.place = "rad"; k.run("automation.door", "binary_sensor.front_door", "light.porch"); assert.equal(k.trails().length, 0, "the row beside the house");
    assert.equal(sourcePlace(k, k._hassLive, "binary_sensor.attic_motion"), null, "the middle of its room is no place");
    k._isHidden = (kind, id) => id === "light.desk"; assert.equal(lampPlace(k, "light.desk"), null, "hidden");
    k._isHidden = () => false; k._data.room = [{ id: "up", box: [2, 2, 4, 4], y: 0.5, storey: 1 }]; k._storey = 0; assert.equal(sourcePlace(k, k._hassLive, "event.wall_button"), null, "on a floor that is not shown"); k._storey = 1; assert.ok(sourcePlace(k, k._hassLive, "event.wall_button"));
  });
});
test("one symbol for several values of a device is its place, but not when the device has two sensors of a kind", () => ready({ states: { "binary_sensor.x_touch": st("off", "X", { device_class: "occupancy" }), "binary_sensor.x_motion": st("off", "X", { device_class: "motion" }) }, signs: { ...SIGNS, "binary_sensor.x_motion": [8, 2, 8] } }, (k) => {
  const h = k._hassLive, R = (h.entities = { "binary_sensor.x_touch": { device_id: "x" }, "binary_sensor.x_motion": { device_id: "x" } }); assert.deepEqual(sourcePlace(k, h, "binary_sensor.x_touch").toArray(), [8, 2, 8]);
  R["binary_sensor.front_door"] = { device_id: "x" }; h.states["binary_sensor.x_two"] = st("off", "X", { device_class: "motion" }); R["binary_sensor.x_two"] = { device_id: "x" }; assert.equal(sourcePlace(k, h, "binary_sensor.x_touch"), null);
}));

const MANY = Object.fromEntries(Array.from({ length: 9 }, (_, i) => ["light.m" + i, [9 - i, 2, 0]]));
test("at most six at a time, the nearest first, in two draw calls, for a second", () => ready({ lamps: MANY, states: Object.fromEntries(Object.keys(MANY).map((id) => [id, st("off", id)])), configs: { "automation.many": does(when("binary_sensor.hall_motion"), Object.keys(MANY)) } }, (k) => {
  k.run("automation.many", "binary_sensor.hall_motion", Object.keys(MANY)); assert.equal(MOST, 6); assert.deepEqual(ends(k).map((x) => x[0]), ["light.m8", "light.m7", "light.m6", "light.m5", "light.m4", "light.m3"]); assert.match(k.say("light.m0"), /^Motion/);
  const T = k.layer.trails, t0 = T.list[0].t0, g = k.scene.children[0]; let meshes = 0; g.traverse((o) => { if (o.isMesh || o.isPoints) meshes++; }); assert.deepEqual([k.scene.children.length, meshes], [1, 2]);
  const lit = () => T.mesh.geometry.drawRange.count, head = () => T.dots.geometry.getAttribute("position").getX(5);
  T.frame(t0); assert.deepEqual([lit(), head()], [0, 0]); T.frame(t0 + 350); const half = lit(); assert.ok(half > 0 && head() > 0 && head() < 6); T.frame(t0 + 700); assert.equal(head(), 6); assert.ok(lit() > half); T.frame(t0 + 999); assert.ok(lit() < half, "the tail follows");
  assert.ok(RUN_MS >= 800 && RUN_MS <= 1200); T.step(t0 + RUN_MS); assert.deepEqual([k.trails().length, k.scene.children.length, T.timer], [0, 0, 0], "once, and then nothing is left");
}));
test("the same lamp is not drawn again when it is dimmed", () => ready({}, (k) => { const r = k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); k.step(k.put("light.hall", "on", r)); k.step(k.put("light.hall", "on")); assert.equal(k.trails().length, 1); assert.match(k.say("light.hall"), /^Motion/); }));
test("reduced motion: a still line with an arrow, and nothing is drawn meanwhile", () => ready({ calm: true }, (k) => {
  k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); const T = k.layer.trails, x = k.trails()[0], n = k.drawn; assert.ok(x.still); assert.equal(T.dots, null); assert.equal(T.part.length, 2 * 5, "the line and four strokes at the lamp, each with its edge"); assert.equal(T.mesh.geometry.drawRange.count, Infinity);
  T.frame(x.t0 + 500); assert.equal(k.drawn, n); T.step(x.t0 + STILL_MS); assert.equal(k.scene.children.length, 0);
}));

test("chosen when the lamp is already lit: the words are there, and no trail", async () => {
  const c = { id: mark() }, r = { id: mark(), parent_id: c.id }, k = card({ states: { "binary_sensor.hall_motion": st("on", "Hall sensor", { device_class: "motion" }, c), "automation.hall": st("on", "Hall", {}, r), "light.hall": st("on", "Hall lamp", {}, r) } }); await k.on();
  assert.equal(k.trails().length, 0); assert.match(k.say("light.hall"), /^Motion in the hall/); k.off();
});
test("an automation that is changed is read again, one that is only switched off is not", () => ready({}, async (k) => {
  const n = k.asked.length; k.layer.nextAt = 0; k.step(k.put("automation.hall", "off")); assert.equal(k.asked.length, n); k.step(k.put("automation.hall", "on"));
  assert.equal(k.asked.length, n); k.step({ "automation.hall": { ...k._hassLive.states["automation.hall"], last_changed: iso(-5) } }); await wait(() => !k.layer.reading); assert.ok(k.asked.length > n); assert.ok(k.layer.was, "it goes on following meanwhile");
  const c = mark(), r = { id: mark(), parent_id: c }; k.step({ ...k.put("binary_sensor.hall_motion", "on", { id: c }), ...k.put("automation.hall", "on", r) }); k.layer.use(k.layer.graph); k.step(k.put("light.hall", "on", r)); assert.equal(k.trails().length, 1, "read again in the middle of a run");
}));

test("Why? names what started the automation, with the layer off too when Home Assistant still says it", async () => {
  const why = async (k, id) => { const w = new LampWhy(k, id); w.press("why"); await wait(() => w.phase !== "reading" && w.phase !== "idle"); return w; };
  const c = { id: mark() }, r = { id: mark(), parent_id: c.id }, set = (sensor) => ({ "binary_sensor.hall_motion": st("on", "Hall sensor", { device_class: "motion" }, sensor), "automation.hall": st("on", "Hall light", {}, r), "light.hall": st("on", "Hall lamp", {}, r) });
  assert.match((await why(card({ states: set(c) }), "light.hall")).say.textContent, /^Turned on at .* by the automation Hall light\. Motion in the hall \d.*\.$/);
  assert.match((await why(card({ states: set({ id: mark() }) }), "light.hall")).say.textContent, /by the automation Hall light\.$/, "the sensor has said something else since: nothing is guessed");
  await ready({}, async (k) => {   // the layer saw it, and the lamp has been dimmed by somebody since
    k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); k.step(k.put("binary_sensor.hall_motion", "off")); k.step(k.put("light.hall", "on", { id: mark(), user_id: "me" }));
    const w = await why(k, "light.hall"); assert.match(w.say.textContent, /by the automation hall\. Motion in the hall \d.*\.$/); w.press("why"); assert.match(w.say.textContent, /^Motion in the hall/, "closed: the words of the layer stay");
  });
});
test("startedBy and mayHave: a trigger that is switched off, and an order through a group", () => {
  const states = { "binary_sensor.m": st("on", "M", {}, { id: "s" }), "automation.a": st("on", "A", {}, { id: "r", parent_id: "s" }), "light.g": st("on", "G", { entity_id: ["light.x"] }), "light.x": st("on", "X", {}, { id: "r", parent_id: "s" }) };
  const g = (cfg) => A.buildGraph({ states, entities: [], devices: [], areas: [], configs: { "automation.a": cfg }, scenes: {}, blueprints: {}, partial: [], now: Date.now() }), by = "automation.a", c = states["light.x"].context;
  assert.equal(A.startedBy({ states }, g(does(when("binary_sensor.m"), "light.g")), by, c).id, "binary_sensor.m"); assert.equal(A.startedBy({ states }, g(does({ ...when("binary_sensor.m"), enabled: false }, "light.g")), by, c), null);
  assert.equal(A.startedBy({ states }, g(does(when("binary_sensor.m"), "light.g")), by, { id: "r", parent_id: null }), null); assert.equal(A.mayHave(g(does(when("binary_sensor.m"), "light.g")), by, "light.x", "on"), true); assert.equal(A.mayHave(g(does(when("binary_sensor.m"), "light.g", "turn_off")), by, "light.x", "on"), false);
});

test("a lamp out of the catalogue is a thing in the plan and no lamp of the card: it gets its trail and its words too, on the floor that is shown", async () => {
  const thing = (p, storey = 0, visible = true) => ({ fm: true, c0: new THREE.Vector3(...p), meshes: [{ position: new THREE.Vector3(), visible }], room: { storey } });
  await ready({ lamps: {} }, (k) => {
    k._lampFm = [["light.hall", thing([4, 2, 4])]]; k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); assert.equal(k.trails().length, 1); assert.match(k.say("light.hall"), /^Motion in the hall/);
    assert.deepEqual(lampPlace(k, "light.hall").toArray(), [4, 2, 4]); assert.equal(lampPlace(k, "light.porch"), null);
    k._storey = 1; assert.equal(lampPlace(k, "light.hall"), null, "it is on the floor below"); k._storey = null; k._storeyAbove = 1.5; assert.equal(lampPlace(k, "light.hall"), null, "its floor is cut away"); k._storeyAbove = null;
    k._lampFm = [["light.hall", thing([1, 1, 1], 0, false)], ["light.hall", thing([5, 2, 5])]]; assert.deepEqual(lampPlace(k, "light.hall").toArray(), [5, 2, 5], "the one that is shown");
  });
});

test("in a drawing the edge of the trail is ink, for everything else that is dark becomes paper there", async () => {
  const tints = (k) => { const t = k.scene.getObjectByName("lamp_trail_lines").geometry.getAttribute("tint").array; return [t[0], t[t.length - 4]]; };
  await ready({}, (k) => { k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); const [edge, lit] = tints(k); assert.ok(edge > 0 && edge < 0.05); assert.ok(lit > 0.9); });
  await ready({}, (k) => { k._lookIs = { ink: -4 }; k.run("automation.hall", "binary_sensor.hall_motion", "light.hall"); const [edge, lit] = tints(k); assert.equal(edge, -4); assert.ok(lit > 0.9); });
});
