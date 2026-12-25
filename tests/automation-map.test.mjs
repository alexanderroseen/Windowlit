/* The map of the automations. EVERYTHING BELOW IS MADE UP FOR THE TESTS: no home looks like this. */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildGraph, filterGraph, findProblems, readHome, readTemplate } from "../custom_components/windowlit/www/windowlit/fn/automation-map.js";

const RAN = "2026-01-02T03:04:05+00:00", UUID = "0123456789abcdef0123456789abcdef";
const st = (state = "off", attributes = {}) => ({ state, attributes });
const auto = (state = "on", more = {}) => st(state, { last_triggered: RAN, ...more });
const ent = (entity_id, more = {}) => ({ entity_id, id: null, area_id: null, device_id: null, labels: [], disabled_by: null, hidden_by: null, entity_category: null, platform: "test", ...more });
/** A made-up home: a kitchen and an attic. */
function home(configs = {}, more = {}) {
  const states = {
    "light.test_ceiling": st("off", { friendly_name: "Test ceiling" }), "light.test_table": st(), "light.test_attic": st(), "switch.test_fan": st(), "binary_sensor.test_door": st("off", { device_class: "door" }), "binary_sensor.test_motion": st("off", { device_class: "motion" }),
    "sensor.test_lux": st("5"), "cover.test_blind": st("open"), "input_boolean.test_guest": st(), "input_number.test_limit": st("5"), "sun.sun": st("above_horizon"), "scene.test_calm": st("x", { id: "77", entity_id: ["light.test_ceiling", "light.test_attic"] }), "script.test_night": st("off", { last_triggered: null }),
    ...Object.fromEntries(Object.keys(configs).filter((id) => id.startsWith("automation.")).map((id) => [id, auto()])), ...more.states };
  return {
    states, now: Date.parse("2026-02-01"), configs,
    entities: [ent("light.test_ceiling", { area_id: "kitchen", id: UUID }), ent("light.test_table", { device_id: "dev_table" }), ent("light.test_attic", { area_id: "attic", labels: ["evening"] }), ent("switch.test_fan", { area_id: "kitchen" }), ent("sensor.test_table_power", { device_id: "dev_table", entity_category: "diagnostic" }),
      ent("binary_sensor.test_motion", { area_id: "kitchen" }), ent("sensor.test_off", { disabled_by: "user" }), ent("light.test_hidden", { area_id: "kitchen", hidden_by: "user" }), ...(more.entities || [])],
    devices: [{ id: "dev_table", name: "Test table lamp", area_id: "kitchen", labels: [] }, { id: "dev_button", name: "Test button", area_id: "attic", labels: [] }],
    areas: [{ area_id: "kitchen", name: "Test kitchen", floor_id: "ground", labels: [] }, { area_id: "attic", name: "Tëst attic", floor_id: null, labels: [] }, { area_id: "bare", name: "Bare", labels: [] }], labels: [{ label_id: "evening" }], floors: [{ floor_id: "ground" }],
    services: { light: { turn_on: {}, turn_off: {}, toggle: {} }, switch: { turn_on: {}, turn_off: {} }, homeassistant: { turn_on: {}, turn_off: {} }, scene: { turn_on: {}, create: {}, apply: {} }, cover: { open_cover: {}, close_cover: {} }, script: { turn_on: {}, test_night: {} }, input_boolean: { turn_on: {} }, automation: { turn_off: {} } },
    dashboards: [], scenes: {}, ...Object.fromEntries(Object.entries(more).filter(([k]) => !["states", "entities"].includes(k))),
  };
}
const arrows = (g, kind) => g.edges.filter((e) => !kind || e.kind === kind).map((e) => `${e.from}>${e.to}`).sort();
const only = (l, type) => l.filter((f) => f.type === type);
const A = "automation.test_a", B = "automation.test_b";
const on = (to, extra = {}) => ({ trigger: "state", entity_id: "binary_sensor.test_door", to, ...extra });
const lamp = (verb, id = "light.test_ceiling") => ({ action: `light.${verb}`, target: { entity_id: id } });

test("old and new words give the same map", () => {
  const fresh = { triggers: [{ trigger: "state", entity_id: "binary_sensor.test_door", to: "on" }], conditions: [{ condition: "numeric_state", entity_id: "sensor.test_lux", below: "input_number.test_limit" }], actions: [{ action: "light.turn_on", target: { entity_id: ["light.test_ceiling", "light.test_table"] } }] };
  const old = { trigger: { platform: "state", entity_id: "binary_sensor.test_door", to: "on" }, condition: { condition: "numeric_state", entity_id: "sensor.test_lux", below: "input_number.test_limit" }, action: { service: "light.turn_on", data: { entity_id: "light.test_ceiling, light.test_table" } } };
  const older = { ...old, action: { service_template: "light.turn_on", entity_id: "light.test_ceiling, light.test_table" } };
  const want = arrows(buildGraph(home({ [A]: fresh })));
  assert.deepEqual(want, [`${A}>light.test_ceiling`, `${A}>light.test_table`, `binary_sensor.test_door>${A}`, `input_number.test_limit>${A}`, "scene.test_calm>light.test_attic", "scene.test_calm>light.test_ceiling", `sensor.test_lux>${A}`]);
  assert.deepEqual(arrows(buildGraph(home({ [A]: old }))), want);
  assert.deepEqual(arrows(buildGraph(home({ [A]: older }))), want);
  const g = buildGraph(home({ [A]: fresh })); assert.deepEqual(arrows(g, "starts"), [`binary_sensor.test_door>${A}`]); assert.deepEqual(arrows(g, "reads"), [`input_number.test_limit>${A}`, `sensor.test_lux>${A}`]);
  assert.deepEqual(only(findProblems(g), "missing"), []);
});

test("every way to nest actions is followed", () => {
  const a = (id) => ({ action: "light.turn_on", target: { entity_id: id } });
  const g = buildGraph(home({ [A]: { triggers: [{ triggers: [on("on")] }], actions: [
    { choose: [{ conditions: "{{ is_state('sensor.n1', 'on') }}", sequence: a("light.n1") }], default: [a("light.n2")] }, { if: [{ or: [{ condition: "state", entity_id: "sensor.n2", state: "x" }] }], then: a("light.n3"), else: [a("light.n4")] },
    { repeat: { while: [{ condition: "state", entity_id: "sensor.n3", state: "x" }], sequence: [a("light.n5")] } }, { parallel: [a("light.n6"), { sequence: [a("light.n7")] }] }, { sequence: [a("light.n8")] }, { wait_for_trigger: [{ platform: "state", entity_id: "sensor.n4" }] }, { wait_template: "{{ states.sensor.n5.state == 'x' }}" },
    { scene: "scene.test_calm" }, { repeat: { for_each: ["light.test_table", "light.test_attic"], sequence: { action: "light.turn_on", target: { entity_id: "{{ repeat.item }}" } } } }, { type: "turn_on", device_id: "dev_table", entity_id: UUID, domain: "light" }] } }));
  const from = arrows(g, "controls").filter((s) => s.startsWith(A)).map((s) => s.split(">")[1]);
  assert.deepEqual(from, ["light.n1", "light.n2", "light.n3", "light.n4", "light.n5", "light.n6", "light.n7", "light.n8", "light.test_attic", "light.test_ceiling", "light.test_table", "scene.test_calm"]);
  assert.deepEqual(arrows(g, "reads").map((s) => s.split(">")[0]), ["sensor.n1", "sensor.n2", "sensor.n3", "sensor.n4", "sensor.n5"]);
  assert.equal(g.coverage.unknown, 0); assert.deepEqual(g.coverage.failed, []);
});

test("an entity written in a template is found, and one that is worked out is marked unknown", () => {
  const g = buildGraph(home({ [A]: { triggers: [{ trigger: "template", value_template: "{{ states('sensor.test_lux') | float < 3 }}" }], actions: [
    { action: "light.turn_on", target: { entity_id: "{{ 'light.test_table' if is_state('input_boolean.test_guest', 'on') else 'light.test_attic' }}" } }, { action: "{{ 'light.turn_on' if true else 'light.turn_off' }}", target: { entity_id: "light.{{ states('input_number.test_limit') }}" } }] } }));
  assert.deepEqual(arrows(g, "starts"), [`sensor.test_lux>${A}`]);
  assert.deepEqual(arrows(g, "controls").filter((s) => s.startsWith(A)), [`${A}>light.test_attic`, `${A}>light.test_table`, `${A}>unknown:${A}`]);
  const e = g.edges.find((x) => !x.known); assert.equal(e.kind, "controls"); assert.match(e.text, /^light\.\{\{/); assert.equal(g.byId.get(e.to).kind, "unknown");
  assert.ok(!g.byId.has("light.turn_on"), "an action is not an entity");
});

test("templates: what is read, what is worked out, and what is only a note", () => {
  const known = (id) => ["light.a", "sensor.b"].includes(id), r = (s, v) => readTemplate(s, known, v);
  assert.deepEqual(r("{# states('sensor.note') #}{{ states('sensor.b') }}").read, ["sensor.b"]);
  assert.deepEqual(r("{{ states.sensor.b.state }}").read, ["sensor.b"]);
  assert.deepEqual(r("{{ states('sensor.gone') }}").read, ["sensor.gone"]);
  for (const s of ["{{ states('sensor.' ~ x) }}", "{{ states(x) }}", "{{ states.light | list }}", "{{ states[x] }}", "{{ area_entities(x) }}"]) assert.equal(r(s).dynamic, true, s);
  for (const s of ["{{ states(trigger.entity_id) }}", "{% set x = 'sensor.b' %}{{ states(x) }}", "{{ now().hour > 3 }}", "{{ 'photo.png' }}"]) assert.equal(r(s).dynamic, false, s);
  assert.deepEqual(r("{{ states(x) }}", { x: ["sensor.b"] }).read, ["sensor.b"]);
  const loop = r("{% for e, n in doors.items() if is_state(e, 'on') %}{{ n }}{% endfor %}", { doors: ["sensor.b"] }); assert.deepEqual([loop.read, loop.dynamic], [["sensor.b"], false]);
  assert.equal(r("{% set m = {'light.a': 1} %}{% for p in m %}{{ states(p) }}{% endfor %}").dynamic, false);
  const g = buildGraph(home({ [A]: { variables: { doors: { "binary_sensor.test_door": "Door" } }, triggers: [], actions: [{ variables: { late: { "sensor.test_lux": "Light" }, seen: "{% for e in late %}{{ states(e) }}{% endfor %}" } }, { condition: "{% for e, n in doors.items() %}{{ is_state(e, 'on') }}{% endfor %}" }] } })); assert.ok(arrows(g, "reads").includes(`binary_sensor.test_door>${A}`)); assert.equal(g.coverage.unknown, 0); assert.ok(arrows(g, "uses").includes(`binary_sensor.test_door>${A}`), "also when no template reads it");
  assert.deepEqual(r("{{ area_entities('kitchen') }}").targets, [{ area_id: "kitchen" }]);
});

test("rooms, floors, labels and devices are looked up in the registry", () => {
  const to = (target, action = "light.turn_on") => { const g = buildGraph(home({ [A]: { triggers: [], actions: [{ action, target }] } })); return arrows(g, "controls").filter((s) => s.startsWith(A)).map((s) => s.split(">")[1]); };
  assert.deepEqual(to({ area_id: "kitchen" }), ["light.test_ceiling", "light.test_table"], "only lamps, not the hidden one, and the lamp whose device is in the room");
  assert.deepEqual(to({ area_id: "kitchen" }, "homeassistant.turn_off"), ["light.test_ceiling", "light.test_table", "switch.test_fan"]);
  assert.deepEqual(to({ floor_id: "ground" }), ["light.test_ceiling", "light.test_table"]);
  assert.deepEqual(to({ label_id: "evening" }), ["light.test_attic"]);
  assert.deepEqual(to({ device_id: ["dev_table"] }), ["light.test_table"]);
  assert.deepEqual(to({ area_id: "kitchen", exclude: { device_id: "dev_table" } }), ["light.test_ceiling"]);
  const g = buildGraph(home({ [A]: { triggers: [{ trigger: "motion.detected", target: { area_id: "kitchen" } }], actions: [{ action: "light.turn_on", target: { area_id: "kitchen" } }] } }));
  assert.deepEqual(arrows(g, "starts"), [`binary_sensor.test_motion>${A}`]);
  const e = g.edges.find((x) => x.to === "light.test_table" && x.from === A); assert.deepEqual([e.direct, e.via, e.how], [false, [{ kind: "area", id: "kitchen" }], ["light.turn_on"]]);
});

test("a push button without an entity becomes a device on the map", () => {
  const g = buildGraph(home({ [A]: { triggers: [{ trigger: "device", device_id: "dev_button", domain: "mqtt", type: "action", subtype: "single" }], actions: [lamp("toggle")] } }));
  assert.deepEqual(arrows(g, "starts"), [`device:dev_button>${A}`]); assert.deepEqual([g.byId.get("device:dev_button").name, g.byId.get("device:dev_button").area], ["Test button", "attic"]);
});

test("a blueprint: filled in by Home Assistant it is an ordinary automation, otherwise the inputs are known but not their use", () => {
  const filled = buildGraph(home({ [A]: { alias: "Test", triggers: [on("on")], actions: [lamp("turn_on")] } }, { blueprints: { [A]: "test/motion.yaml" } }));
  assert.equal(filled.byId.get(A).blueprint, "test/motion.yaml"); assert.deepEqual(arrows(filled, "starts"), [`binary_sensor.test_door>${A}`]);
  const raw = { use_blueprint: { path: "test/gone.yaml", input: { door: "binary_sensor.test_door", lamps: { entity_id: ["light.test_table"] }, press: [{ service: "script.test_night" }, { service: "light.turn_off", data: { file: "a.png", text: "{{ states('sensor.test_lux') }}" } }] } } };
  const g = buildGraph(home({ [A]: raw }, { states: { [A]: st("unavailable") } }));
  assert.equal(g.byId.get(A).blueprint, "test/gone.yaml"); assert.deepEqual(arrows(g, "uses"), [`binary_sensor.test_door>${A}`, `light.test_table>${A}`, `script.test_night>${A}`, `sensor.test_lux>${A}`]); assert.ok(g.edges.filter((e) => e.kind === "uses").every((e) => !e.known));
  assert.deepEqual(only(findProblems(g), "invalid").map((f) => [f.node, f.why, f.sure]), [[A, "blueprint", "certain"]]); assert.deepEqual(only(findProblems(g), "missing"), [], "an action in an input is not an entity");
});

test("broken settings never stop the map", () => {
  const odd = { [A]: { triggers: [on("on")], actions: [lamp("turn_on")] }, "automation.odd1": null, "automation.odd2": "text", "automation.odd3": { triggers: "x", conditions: 5, actions: [null, 7, "{{", [], { choose: 3 }, { repeat: null }, { if: null }, { action: null }, { action: 5, target: 7, data: [] }, { parallel: null }, { condition: null }] }, "automation.odd4": {}, "automation.odd5": { trigger: [null, { platform: null }, { trigger: "time" }, { trigger: "state" }, { trigger: "device" }], action: { service: "light" } } };
  const g = buildGraph(home(odd)); findProblems(g); filterGraph(g, { area: "kitchen" });
  assert.deepEqual(g.coverage.failed, []); assert.deepEqual(g.coverage.unread.filter((id) => id.startsWith("automation")), ["automation.odd1", "automation.odd2"]);
  assert.ok(arrows(g).includes(`${A}>light.test_ceiling`));
  const trap = { triggers: [on("on")], get actions() { throw new Error("odd"); } }, t = buildGraph(home({ [A]: trap, [B]: odd[A] })); assert.deepEqual(t.coverage.failed, [A]); assert.deepEqual(arrows(t, "starts").length, 2, "what was read before the fault, and the next automation");
  for (const x of [{}, { states: {} }, { states: null, entities: null, configs: null }]) assert.deepEqual(findProblems(buildGraph(x)), []);
  const both = buildGraph(home({ [A]: { trigger: [on("on")], triggers: [on("on")], actions: [] }, [B]: { triggers: [], actions: [] } }, { states: { [B]: st("unavailable") } }));
  assert.deepEqual(only(findProblems(both), "invalid").map((f) => [f.node, f.why]), [[A, "both-words"], [B, "refused"]]);
});

test("what does not exist is found, with how sure it is and who uses it", () => {
  const g = buildGraph(home({ [A]: { triggers: [on("on", { entity_id: "binary_sensor.gone" }), on("on", { entity_id: "sensor.test_off" })], conditions: "{{ is_state('sensor.gone_too', 'on') }}", actions: [{ action: "light.turn_on", target: { area_id: "gone_room", device_id: "gone_device" } }, { action: "notify.gone_phone" }, { action: "script.gone" }, { ...lamp("turn_on", "light.resting"), enabled: false }, { action: "scene.create", data: { scene_id: "made_here", snapshot_entities: ["light.test_table"] } }, { action: "scene.turn_on", target: { entity_id: "scene.made_here" } }, { action: "light.turn_on", target: { area_id: "bare" } }] }, [B]: { triggers: [on("on", { entity_id: "binary_sensor.gone" })], actions: [] } }));
  const l = findProblems(g), m = Object.fromEntries(only(l, "missing").map((f) => [f.id, `${f.what} ${f.why} ${f.sure} ${f.level}`]));
  assert.deepEqual(m, { "binary_sensor.gone": "entity gone certain broken", gone_room: "area gone certain broken", gone_device: "device gone certain broken", "notify.gone_phone": "action gone certain broken", "script.gone": "entity gone certain broken", "sensor.test_off": "entity disabled certain broken", "sensor.gone_too": "entity gone likely broken", "light.resting": "entity gone certain info" });
  assert.deepEqual(only(l, "missing").find((f) => f.id === "binary_sensor.gone").nodes, [A, B]);
  assert.deepEqual(only(l, "empty").map((f) => [f.node, f.what, f.id]), [[A, "area", "bare"]]);
  const blind = home({ [A]: { triggers: [on("on", { entity_id: "binary_sensor.gone" })], actions: [] } }); blind.partial = ["entity"];
  assert.equal(only(findProblems(buildGraph(blind)), "missing")[0].sure, "possible", "without the registry it may be switched off instead of gone");
});

test("switched off, never run and unused", () => {
  const c = { triggers: [on("on")], actions: [lamp("turn_on")] };
  const h = home({ [A]: c, [B]: c, "automation.test_c": c, "automation.test_d": { triggers: [on("off")], actions: [{ action: "automation.turn_off", target: { entity_id: B } }, { action: "input_boolean.turn_on", target: { entity_id: "input_boolean.test_guest" } }] } },
    { states: { [A]: auto("off"), [B]: auto("off"), "automation.test_c": auto("on", { last_triggered: null }), "input_number.test_shown": st("1"), "input_select.test_note": st("x"), "script.test_night": st("off") }, dashboards: [{ cards: [{ entity: "input_number.test_shown" }] }] });
  h.configs["script.test_night"] = { sequence: [{ action: "light.turn_on", data: { odd: "Look at input_select.test_note" } }] };
  const l = findProblems(buildGraph(h));
  assert.deepEqual(only(l, "off").map((f) => [f.node, f.why, f.by, f.sure]), [[A, "off", [], "certain"], [B, "switched", ["automation.test_d"], "certain"]]);
  assert.deepEqual(only(l, "never").map((f) => [f.node, f.sure]), [["automation.test_c", "likely"]]);
  assert.deepEqual(only(l, "unused").map((f) => [f.node, f.sure]), [["input_number.test_limit", "likely"]]);
  h.dashboards = null; assert.deepEqual(only(findProblems(buildGraph(h)), "unused").map((f) => f.sure), ["possible", "possible"], "without the dashboards nobody can be sure");
  h.entities.push(ent("automation.test_c", { created_at: h.now / 1000 - 86400 })); assert.deepEqual(only(findProblems(buildGraph(h)), "never").map((f) => [f.sure, f.days]), [["possible", 1]]);
});

const clash = (a, b, more) => only(findProblems(buildGraph(home({ [A]: a, [B]: b }, more))), "conflict");
test("two automations that pull the same thing in two directions at the same event", () => {
  const f = clash({ triggers: [on("on")], actions: [lamp("turn_on")] }, { trigger: [{ platform: "state", entity_id: ["binary_sensor.test_door"], to: ["on"] }], action: [{ service: "light.turn_off", target: { area_id: "kitchen" } }] });
  assert.equal(f.length, 1); assert.equal(f[0].sure, "certain"); assert.deepEqual(f[0].nodes, [A, B]); assert.deepEqual(f[0].things[0].sides.map((s) => [s.by, s.value]).sort(), [[A, "on"], [B, "off"]]); assert.deepEqual(f[0].things[0].event, { type: "state", id: "binary_sensor.test_door" });
  assert.equal(clash({ triggers: [on("on")], actions: [{ action: "cover.open_cover", target: { entity_id: "cover.test_blind" } }] }, { triggers: [on("on")], actions: [{ action: "cover.close_cover", target: { entity_id: "cover.test_blind" } }] }).length, 1);
  const at = (time) => ({ trigger: "time", at: time }); assert.equal(clash({ triggers: [at("07:00")], actions: [lamp("turn_on")] }, { triggers: [at("07:00:00")], actions: [lamp("turn_off")] }).length, 1);
});

test("no false alarm when the two never meet", () => {
  const a = (t, c, ...x) => ({ triggers: [].concat(t), conditions: c || [], actions: x }), state = (s) => ({ condition: "state", entity_id: "input_boolean.test_guest", state: s });
  const none = (x, y, why) => assert.deepEqual(clash(x, y), [], why);
  none(a(on("on"), 0, lamp("turn_on")), a(on("off"), 0, lamp("turn_off")), "opens and closes");
  none(a(on("on"), 0, lamp("turn_on")), a(on("on", { for: "00:05:00" }), 0, lamp("turn_off")), "five minutes later");
  none(a(on("on"), 0, lamp("turn_on")), a(on("on"), 0, { delay: 60 }, lamp("turn_off")), "after a wait");
  none(a(on("on"), 0, lamp("turn_on")), a(on("on"), 0, lamp("turn_on")), "the same way");
  none(a(on("on"), state("on"), lamp("turn_on")), a(on("on"), state("off"), lamp("turn_off")), "guest or not");
  none(a(on("on"), { condition: "time", after: "22:00", before: "06:00" }, lamp("turn_on")), a(on("on"), { condition: "time", after: "06:00:00", before: "22:00:00" }, lamp("turn_off")), "night and day");
  none(a(on("on"), "{{ x > 1 }}", lamp("turn_on")), a(on("on"), { condition: "not", conditions: ["{{ x > 1 }}"] }, lamp("turn_off")), "a condition and its opposite");
  none(a(on("on"), 0, { ...lamp("turn_on"), enabled: false }), a(on("on"), 0, lamp("turn_off")), "a step that is switched off");
  const two = [on("on", { id: "open" }), on("off", { id: "shut" })], pick = { choose: [{ conditions: { condition: "trigger", id: "open" }, sequence: [lamp("turn_on")] }], default: [lamp("turn_off")] };
  none(a(two, 0, pick), a(on("on"), 0, lamp("turn_on")), "the branch belongs to the other trigger");
  none(a(on("on"), 0, lamp("turn_on")), { ...a(two, 0, pick), actions: [pick, lamp("turn_on", "light.test_attic"), lamp("turn_on", "light.test_table")] }, "the same, when the other one does more");
  assert.equal(clash(a(two, 0, pick), a(on("off"), 0, lamp("turn_on"))).length, 1, "and this one does meet");
  assert.deepEqual(clash(a(on("on"), 0, lamp("turn_on")), a(on("on"), 0, lamp("turn_off")), { states: { [B]: auto("off") } }), [], "an automation that is off");
  assert.equal(clash(a(on("on"), state("on"), lamp("turn_on")), a(on("on"), 0, lamp("turn_off")))[0].sure, "likely");
  const by = (id, then) => ({ if: { condition: "trigger", id }, then }), maybe = [{ if: state("on"), then: lamp("turn_on") }];
  for (const [p, q] of [[maybe, lamp("turn_on")], [lamp("turn_on"), maybe]]) assert.deepEqual(clash(a(two, 0, by("open", p), by("shut", q)), a([on("on"), on("off")], 0, lamp("turn_off"))).map((f) => f.things.map((t) => t.sure)), [["certain"]], "the surest of the two events counts");
  assert.equal(clash(a(on("on"), state("on"), lamp("turn_on")), a(on("on"), { condition: "sun", after: "sunset" }, lamp("turn_off")))[0].sure, "possible");
});

test("a conflict through a script, a scene and a group is found too, and a circle of scripts ends", () => {
  const h = home({ [A]: { triggers: [on("on")], actions: [{ action: "script.test_night" }] }, [B]: { triggers: [on("on")], actions: [{ action: "scene.turn_on", target: { entity_id: "scene.test_calm" } }] }, "automation.test_c": { triggers: [on("on")], actions: [lamp("toggle", "light.test_group")] },
    "script.test_night": { sequence: [lamp("turn_off", "light.test_attic"), { action: "script.test_night" }] } }, { scenes: { "scene.test_calm": { entities: { "light.test_attic": { state: "on", brightness: 9 }, "light.test_ceiling": "off" } } }, states: { "light.test_group": st("off", { entity_id: ["light.test_attic", "light.test_gone"] }) } });
  const g = buildGraph(h), l = only(findProblems(g), "conflict");
  assert.deepEqual(l.map((f) => f.nodes.map((n) => n.slice(-1)).join("")).sort(), ["ab", "ac", "bc"]);
  assert.deepEqual(l.find((f) => f.nodes[1] === B).things[0].sides.map((s) => s.through[0]).sort(), ["scene.test_calm", "script.test_night"]);
  assert.ok(arrows(g, "controls").includes("light.test_group>light.test_attic"));
});

test("one room, a search, one thing and the nodes that are tied to everything", () => {
  const c = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`automation.test_n${i}`, { triggers: [{ trigger: "sun", event: "sunset" }], actions: [lamp("turn_on", i ? `light.many_${i}` : "scene.test_calm")] }]));
  c["automation.test_n0"].actions = [{ action: "scene.turn_on", target: { entity_id: "scene.test_calm" } }];
  const g = buildGraph(home(c)), all = filterGraph(g);
  assert.deepEqual(all.hubs, [{ id: "sun.sun", links: 30 }]); assert.ok(!all.byId.has("sun.sun")); assert.deepEqual(all.byId.get("automation.test_n3").hubs, ["sun.sun"]); assert.ok(filterGraph(g, { hub: 0 }).byId.has("sun.sun"));
  const attic = filterGraph(g, { area: "attic" });
  assert.deepEqual([...attic.byId.keys()].sort(), ["automation.test_n0", "light.test_attic", "light.test_ceiling", "scene.test_calm"], "the lamp, its scene, and the automation behind the scene"); assert.equal(attic.byId.get("light.test_attic").asked, true); assert.equal(attic.byId.get("light.test_ceiling").asked, false);
  assert.deepEqual([...filterGraph(g, { focus: "light.many_4" }).byId.keys()].sort(), ["automation.test_n4", "light.many_4"]);
  assert.ok(filterGraph(g, { search: "test attic" }).byId.has("light.test_attic"), "the name of the room, without its accents"); assert.equal(filterGraph(g, { search: "nothing like this" }).found, 0);
  assert.ok(filterGraph(g, { search: "sun.sun" }).byId.has("sun.sun"), "what was asked for by name is never hidden"); assert.ok(filterGraph(g, { kinds: ["automation"] }).nodes.every((n) => n.kind === "automation"));
});

test("300 automations in less than a second of work", () => {
  const configs = {}, states = {}, entities = [];
  for (let i = 0; i < 3000; i++) { const id = `${i % 3 ? "sensor" : "light"}.big_${i}`; states[id] = st("off"); entities.push(ent(id, { area_id: `room_${i % 20}` })); }
  for (let i = 0; i < 300; i++) configs[`automation.big_${i}`] = { triggers: [{ trigger: "sun", event: i % 2 ? "sunset" : "sunrise" }, { trigger: "state", entity_id: `sensor.big_${i * 3 + 1}`, to: "on" }], conditions: ["{{ states('sensor.big_4') | float > 2 }}"], actions: [{ choose: [{ conditions: [{ condition: "state", entity_id: `sensor.big_${i * 3 + 2}`, state: "on" }], sequence: [{ action: `light.turn_${i % 4 < 2 ? "on" : "off"}`, target: { area_id: `room_${i % 20}` } }] }] }, { action: "light.turn_on", target: { entity_id: `light.big_${i * 3}` } }] };
  const h = home(configs, { states, entities }); h.areas = Array.from({ length: 20 }, (_, i) => ({ area_id: `room_${i}`, name: `Room ${i}` }));
  // The time the processor worked for us, not the time on the clock: beside a program that takes every core the same work took 3 to 9 s by the clock and 0.5 to 1.8 s of work.
  // The best of three, and more rounds while none is under the limit, for 20 s at most. Code that needs longer than the limit never gets under it, however many rounds it has.
  let ms = Infinity, g, l, v; const end = performance.now() + 20000; for (let i = 0; i < 3 || (ms >= 1000 && performance.now() < end); i++) { const t = process.cpuUsage(); g = buildGraph(h); l = findProblems(g); v = filterGraph(g, { area: "room_3" }); const c = process.cpuUsage(t); ms = Math.min(ms, (c.user + c.system) / 1000); }
  assert.equal(g.coverage.automations, 300); assert.ok(g.edges.length > 15000, String(g.edges.length)); assert.ok(only(l, "conflict").length > 0); assert.ok(v.nodes.length > 0);
  console.log(`# ${g.nodes.length} nodes, ${g.edges.length} edges, ${l.length} findings: ${Math.round(ms)} ms`); assert.ok(ms < 1000, `${ms} ms`);
});

test("fetching only asks questions, and says when it may not", async () => {
  const sent = [], h = home(), hass = { states: { [A]: auto(), "automation.test_locked": auto(), "scene.test_calm": h.states["scene.test_calm"] }, services: {}, user: { is_admin: true }, callService: () => { throw new Error("never"); }, callApi: async (how, path) => { sent.push(`${how} ${path}`); return { entities: { "light.test_attic": "on" } }; },
    callWS: async (m) => { sent.push(m.type); if (m.entity_id === "automation.test_locked" || m.type === "config/label_registry/list") throw new Error("no"); if (m.type === "automation/config") return { config: { triggers: [on("on")], actions: [] } }; if (m.type === "blueprint/list") return m.domain === "automation" ? { "test/a.yaml": {} } : {}; if (m.type === "search/related") return { automation: [A] }; if (m.type === "lovelace/config") return { views: [] }; return []; } };
  const got = await readHome(hass), g = buildGraph(got);
  assert.equal(got.blueprints[A], "test/a.yaml"); assert.deepEqual(got.partial, ["label"]); assert.deepEqual(got.scenes["scene.test_calm"].entities, { "light.test_attic": "on" }); assert.deepEqual(g.coverage.unread, ["automation.test_locked"]); assert.equal(got.dashboards.length, 1);
  assert.ok(sent.every((s) => /\/(list|config|related)$|^GET config\/scene\/config\/77$/.test(s)), sent.join(" "));
  assert.deepEqual(await readHome({ ...hass, user: { is_admin: false } }), { why: "admin" }); assert.deepEqual(await readHome(null), { why: "closed" }); assert.deepEqual(await readHome(hass, { alive: () => false }), { why: "stopped" });
  const code = fs.readFileSync(new URL("../custom_components/windowlit/www/windowlit/fn/automation-map.js", import.meta.url), "utf8");
  assert.ok(!/callService|"(POST|PUT|DELETE)"|config\/save|\/update"|\/delete"|execute_script|fire_event/.test(code), "nothing in the module can change the home");
});

test("a name Home Assistant only remembers is told as broken, not as something missing on the map; while it starts nothing is written off", () => {
  const gone = { state: "unavailable", attributes: { restored: true } }, h = home(), states = { ...h.states, "automation.test_left": gone, "script.test_left": gone, "automation.test_refused": { state: "unavailable", attributes: {} } };
  const base = buildGraph(h).coverage, g = buildGraph({ ...h, states });
  assert.deepEqual(g.coverage.left.sort(), ["automation.test_left", "script.test_left"]); assert.deepEqual(g.coverage.unread, [...base.unread, "automation.test_refused"]); assert.equal(g.coverage.automations, base.automations + 1);
  for (const id of ["automation.test_left", "script.test_left"]) assert.ok(findProblems(g).some((f) => f.node === id && f.why === "not-loaded"), id);
  const early = buildGraph({ ...h, states, starting: true }).coverage; assert.deepEqual(early.left, []); assert.equal(early.unread.length, base.unread.length + 3);
});
