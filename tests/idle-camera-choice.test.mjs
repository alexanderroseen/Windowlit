import test from "node:test";
import assert from "node:assert/strict";
import { judge, note } from "../custom_components/windowlit/www/windowlit/fn/idle-camera-choice.js";

const now = Date.parse("2026-12-22T12:00:00Z"), min = 60e3, at = (m) => new Date(now + m * min).toISOString();
const home = (state = "home", m = -600) => ({ "person.a": { state, last_changed: at(m), attributes: {} } });
const door = (m, state = "off") => ({ "binary_sensor.front": { state, last_changed: at(m), attributes: { device_class: "door" } } });
const run = (list, S, { night = false, log = {} } = {}) => {
  const memory = new Map();
  for (const [ent, times] of Object.entries(log)) for (const m of times) note(memory, ent, now + m * min);
  return judge(list, { S, memory, now, night, outdoor: (id) => id === "binary_sensor.front" });
};
const person = { ent: "p", type: "person", entrance: false, t: now - 10e3 }, animal = { ent: "a", type: "animal", entrance: false, t: now - 10e3 };
const bell = (m) => ({ ent: "v", type: "visitor", entrance: true, t: now + m * min });
const often = { p: [-20, -15, -10, -5], a: [-20, -15, -10, -5] };

test("a repeated animal is noise, a single one is shown", () => {
  assert.equal(run([animal], home(), { log: often }).length, 0);
  assert.equal(run([animal], home(), { log: { a: [-5] } }).length, 1);
  assert.equal(run([animal], home(), { log: { a: [-90, -80, -70, -5] } }).length, 1);
});
test("an animal seen now and then all night is a branch, a person never becomes one", () => {
  const all = [-225, -190, -150, -115, -80, -45, -0.2];
  assert.equal(run([animal], home(), { log: { a: all } }).length, 0);
  assert.equal(run([animal], home(), { log: { a: all.slice(1) } }).length, 1);
  assert.equal(run([animal], home(), { log: { a: [-500, -400, -300, ...all.slice(1)] } }).length, 1);
  assert.equal(run([person], home(), { log: { p: all } }).length, 1);
});
test("a person is muted only by day, away from the entrance, with someone home", () => {
  assert.equal(run([person], home(), { log: often }).length, 0);
  assert.equal(run([person], home(), { log: often, night: true }).length, 1);
  assert.equal(run([person], home("not_home"), { log: often }).length, 1);
  assert.equal(run([person], {}, { log: often }).length, 1);
  assert.equal(run([{ ...person, entrance: true }], home(), { log: often }).length, 1);
});
test("probably one of you: shown quietly by day, never at night or when nobody is home", () => {
  assert.equal(run([person], { ...home(), ...door(-2) })[0].calm, true);
  assert.equal(run([person], home("home", -1))[0].calm, true);
  assert.equal(run([person], { ...home(), ...door(-20) })[0].calm, undefined);
  assert.equal(run([person], { ...home(), ...door(-2) }, { night: true })[0].calm, undefined);
  assert.equal(run([person], { ...home("not_home"), ...door(-2) })[0].calm, undefined);
});
test("a missed visit stays for half an hour or until the door opens", () => {
  assert.equal(run([bell(-0.2)], home())[0].missed, undefined);
  assert.equal(run([bell(-10)], { ...home(), ...door(-60) })[0].missed, true);
  assert.equal(run([bell(-10)], { ...home(), ...door(-9) }).length, 0);
  assert.equal(run([bell(-31)], home()).length, 0);
});
test("a new warning goes before a missed visit and a quiet row", () => {
  const r = run([bell(-10), { ...person, entrance: true }], home());
  assert.deepEqual(r.map((x) => x.type), ["person", "visitor"]);
});
test("a Home Assistant restart does not look like someone moving", () => {
  const S = { "person.a": { state: "home", last_changed: at(-1), attributes: {} }, ...door(-1) };
  for (const id of ["lock.a", "binary_sensor.b", "binary_sensor.c"]) S[id] = { state: "off", last_changed: at(-1), attributes: {} };
  assert.equal(run([person], S)[0].calm, undefined);
});
test("traffic and passers-by at the entrance: only what stays is shown", () => {
  const at = (type, lasted) => ({ ent: type, type, entrance: true, lasted, t: now - 30e3 });
  assert.equal(run([at("vehicle", 9e3)], home()).length, 0);
  assert.equal(run([at("vehicle", 20e3)], home()).length, 1);
  assert.equal(run([at("person", 5e3)], home()).length, 0);
  assert.equal(run([at("person", 12e3)], home()).length, 1);
  assert.equal(run([at("person", 5e3)], home(), { night: true }).length, 1);
  assert.equal(run([at("person", 5e3)], home("not_home")).length, 1);
  assert.equal(run([{ ...at("vehicle", 5e3), entrance: false }], home()).length, 1);
});
