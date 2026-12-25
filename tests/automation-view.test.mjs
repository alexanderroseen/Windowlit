// "Why did it turn on?": the answer in words and in order, who did it last, and what the view may never do. Every name is made up.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.self = globalThis; globalThis.document ??= { createElement: () => ({ setAttribute() {}, append() {}, addEventListener() {}, dataset: {} }) };
const web = "../custom_components/windowlit/www/windowlit/fn/";
const { buildGraph, findProblems, findThings, explain, around, lastChange } = await import(web + "automation-map.js");
const { Words, lasting, pageOf } = await import(web + "automation-view.js");
const { ExploreSheet } = await import(web + "mode-sheet.js");

const NOW = Date.parse("2026-01-02T18:10:00Z"), iso = (s) => new Date(NOW - s * 1000).toISOString();
const st = (state, name, ago = 60, more = {}, context = {}) => ({ state, attributes: { friendly_name: name, ...more }, last_changed: iso(ago), last_updated: iso(ago), context });
const H = { language: "en", locale: { language: "en" }, states: {} };
function home(more = {}) {
  const states = {
    "light.hall": st("on", "Hall lamp", 60, {}, { id: "run1" }), "light.kitchen": st("off", "Kitchen lamp"), "light.lonely": st("on", "Lonely lamp", 60, {}, { id: "p", user_id: "u1" }),
    "binary_sensor.motion": st("on", "Motion hall"), "input_boolean.guest": st("off", "Guest mode"), "person.ada": st("home", "Ada", 60, { user_id: "u1" }),
    "script.welcome": st("off", "Welcome", 60), "scene.evening": st("x", "Evening", 60, { id: "s1", entity_id: ["light.hall"] }),
    "automation.motion": st("on", "Light at motion", 60, { id: "a1", last_triggered: iso(61) }, { id: "run1" }), "automation.night": st("on", "Night", 60, { last_triggered: iso(9000) }), "automation.broken": st("on", "Cannot be read", 60, { id: "a3", last_triggered: iso(9000) }),
    ...more.states };
  return { states, now: NOW, services: null, entities: [], devices: [], areas: [{ area_id: "hall", name: "Hall" }], labels: [], floors: [], partial: [], scenes: {}, blueprints: {}, dashboards: [],
    configs: { "automation.motion": { triggers: [{ trigger: "state", entity_id: "binary_sensor.motion", to: "on", for: "00:00:30" }, { trigger: "sun", event: "sunset", offset: "-00:30:00", enabled: false }], conditions: [{ condition: "state", entity_id: "input_boolean.guest", state: "off" }], actions: [{ action: "script.welcome" }, { action: "light.turn_off", target: { entity_id: "light.kitchen" } }] },
      "automation.night": { triggers: [{ trigger: "time", at: "23:00:00" }], actions: [{ action: "light.turn_off", target: { entity_id: ["light.hall", "light.kitchen"] } }] },
      "script.welcome": { sequence: [{ action: "scene.turn_on", target: { entity_id: "scene.evening" } }] }, ...more.configs } };
}
const setup = (more) => { const h = home(more), g = buildGraph(h); return { h, g, w: new Words(H, h, g) }; };

test("one automation is told in the order it happens", () => {
  const { g, w } = setup(), x = explain(g, "automation.motion");
  assert.deepEqual(x.starts.map((s) => w.start(s)), ["Motion hall becomes on, for 30 s", "the sun sets (30 min before) (this step is turned off)"]);
  assert.deepEqual(x.reads.map((r) => w.name(r.id)), ["Guest mode"]);
  assert.deepEqual(x.does.map((d) => w.does(d)), ["Runs Welcome", "Turns off Kitchen lamp"]);
  assert.deepEqual(explain(g, "automation.night").starts.map((s) => w.start(s)), ["the clock is 23:00"]);
});

test("steps keep their order past number ten", () => {
  const l = Array.from({ length: 12 }, (_, i) => ({ action: `light.${i % 2 ? "turn_on" : "turn_off"}`, target: { entity_id: `light.n${i}` } }));
  const { g } = setup({ states: Object.fromEntries(l.map((_, i) => [`light.n${i}`, st("on", `N${i}`)])), configs: { "automation.night": { triggers: [], actions: l } } });
  assert.deepEqual(explain(g, "automation.night").does.map((d) => d.ids), [[0, 2, 4, 6, 8, 10], [1, 3, 5, 7, 9, 11]].map((k) => k.map((i) => `light.n${i}`)));
});

test("a lamp leads through scene and script to the automation, the latest run first", () => {
  const { g } = setup(), r = around(g, { focus: "light.hall" });
  assert.deepEqual(r.controls, [{ id: "automation.motion", via: ["script.welcome", "scene.evening"] }, { id: "automation.night", via: [] }]);
  assert.deepEqual(around(g, { focus: "binary_sensor.motion" }).starts.map((x) => x.id), ["automation.motion"]);
  assert.deepEqual(around(g, { focus: "input_boolean.guest" }).reads.map((x) => x.id), ["automation.motion"]);
  assert.deepEqual(around(g, { focus: "script.welcome" }).controls.map((x) => x.id), ["automation.motion"], "a script is run by its automation, not by itself");
  const none = around(g, { focus: "light.lonely" }); assert.deepEqual([none.controls, none.starts, none.reads, none.hubs], [[], [], [], []]);
});

test("what is tied to almost everything is named, not hidden", () => {
  const ids = Array.from({ length: 25 }, (_, i) => `light.m${i}`), { g } = setup({ states: Object.fromEntries(ids.map((id) => [id, st("on", id)])), configs: { "automation.night": { triggers: [{ trigger: "time", at: "23:00:00" }], actions: [{ action: "light.turn_off", target: { entity_id: [...ids, "light.hall"] } }] } } });
  const r = around(g, { focus: "light.hall" }); assert.deepEqual(r.hubs.map((x) => x.id), ["automation.night"]); assert.ok(!r.controls.some((x) => x.id === "automation.night"));
});

test("who did it: certain only when Home Assistant has marked the change", () => {
  const { h, g, w } = setup();
  assert.deepEqual([lastChange(h, g, "light.hall").by, lastChange(h, g, "light.hall").sure], ["automation.motion", "certain"]);
  assert.match(w.last("light.hall"), /Light at motion did it\..*certain/); assert.match(w.last("light.lonely"), /Ada did it in Home Assistant/);
  h.states["light.hall"].context = { id: "other" }; assert.equal(lastChange(h, g, "light.hall").sure, "possible");
  h.states["light.hall"] = { ...h.states["light.hall"], last_updated: iso(1), context: { id: "x", user_id: "u1" } };
  assert.equal(lastChange(h, g, "light.hall").user, null, "somebody who dimmed it later did not turn it on");
  h.states["automation.motion"].attributes.last_triggered = iso(600);
  assert.equal(lastChange(h, buildGraph(h), "light.hall").by, null); assert.match(new Words(H, h, buildGraph(h)).last("light.hall"), /No automation can be tied to it/);
  assert.equal(lastChange(h, g, "light.gone"), null);
});

test("a search finds things that no automation touches, and the best name first", () => {
  const { h, g } = setup();
  assert.deepEqual(findThings(h, g, "lonely").list.map((x) => x.id), ["light.lonely"]);
  assert.equal(findThings(h, g, "hall lamp").list[0].id, "light.hall"); assert.equal(findThings(h, g, "").all, 0);
  const many = findThings(h, g, "a", 2); assert.equal(many.list.length, 2); assert.ok(many.all > 2);
});

test("unknown is called unknown, and what could not be read is listed", () => {
  const { g, w } = setup({ configs: { "automation.night": { triggers: [], actions: [{ action: "light.turn_on", target: { entity_id: "{{ states('sensor.which') }}" } }] } } });
  assert.deepEqual(g.coverage.unread, ["automation.broken"]); assert.ok(g.coverage.unknown > 0);
  assert.ok(explain(g, "automation.night").does.some((d) => /something unknown/.test(w.does(d))));
});

test("every kind of start and every finding has words without holes", () => {
  const { g, w } = setup({ states: { "automation.off": st("off", "Resting", 60, { id: "x" }), "automation.never": st("on", "Fresh", 60, { id: "y" }), "automation.bad": st("unavailable", "Bad", 60, { id: "z" }) },
    configs: { "automation.off": { triggers: [], actions: [] }, "automation.bad": { triggers: [], actions: [] }, "automation.never": { triggers: [{ trigger: "state", entity_id: "binary_sensor.gone", to: "on" }], actions: [] } } });
  const facts = findProblems(g).map((f) => w.fact(f)); assert.ok(facts.length > 3); for (const f of facts) assert.doesNotMatch(f, /undefined|null|\{\w+\}/);
  const on = ["binary_sensor.motion"], S = (type, o = {}) => w.start({ type, enabled: true, on: [], ...o });
  for (const [s, re] of [[S("state", { on }), /^Motion hall changes$/], [S("state", { on, from: "off" }), /no longer off/], [S("numeric_state", { on, above: 20 }), /above 20/], [S("numeric_state", { on, above: 1, below: 3 }), /between 1 and 3/], [S("time_pattern"), /regular/], [S("homeassistant", { event: "start" }), /starts/], [S("mqtt", { topic: "a/b" }), /a\/b/], [S("event", { eventType: "x" }), /event x/], [S("template"), /calculation/], [S("zone", { on: ["person.ada", "zone.home"], event: "leave" }), /^Ada leaves/], [S("motion.detected", { on }), /Motion hall: motion detected/], [S("webhook"), /another kind of start: webhook/]]) { assert.match(s, re); assert.doesNotMatch(s, /undefined|null|\{\w+\}/); }
  assert.deepEqual([lasting("01:05:00"), lasting(90), lasting({ minutes: 5 }), lasting("{{ x }}"), lasting({ minutes: "{{ x }}" })], ["1 h 5 min", "1 min 30 s", "5 min", null, null]);
});

test("the way to Home Assistant, also for one that is written in a file", () => {
  assert.equal(pageOf({ kind: "automation", id: "automation.a", editId: "1 2" }), "/config/automation/edit/1%202");
  assert.equal(pageOf({ kind: "automation", id: "automation.a", editId: null }), "/config/automation/show/automation.a");
  assert.equal(pageOf({ kind: "entity", id: "light.a" }), null);
});

test("the row is for an administrator in a home with automations, and the view only asks", () => {
  const sheet = (admin, states) => { const s = new ExploreSheet({ isAdmin: () => admin, _hass: { states }, shadowRoot: { querySelector: () => null, querySelectorAll: () => [] } }); s.rad = () => true; return s.tabs().map((t) => t.id); };
  assert.ok(sheet(true, { "automation.a": {} }).includes("why")); assert.ok(!sheet(true, { "light.a": {} }).includes("why")); assert.ok(!sheet(false, { "automation.a": {} }).includes("why"));
  const src = fs.readFileSync(new URL(web + "automation-view.js", import.meta.url), "utf8"); assert.doesNotMatch(src, /callService|callApi|callWS|sendMessage/);
  const menu = fs.readFileSync(new URL(web + "mode-sheet.js", import.meta.url), "utf8"); assert.doesNotMatch(menu, /^import .*automation/m, "loaded first when the row is opened");
});
