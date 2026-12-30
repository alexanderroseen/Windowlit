/* Which measures of doors, windows and ceilings are guesses: noted, taken back, read and counted. */
import test from "node:test";
import assert from "node:assert/strict";
const { ceilingGuessed, ceilingKnown, guessed, isGuessed, left, measuresOf, noted, sourceFields } = await import("../custom_components/windowlit/www/windowlit/fn/opening-source.js");
const door = { id: "d", type: "door", width: 0.9, height: 2.1, sill: 0, pos: 2, size_from: "guess" }, pane = { ...door, id: "f", type: "windowPane", sill: 0.9 };

test("every measure of a guessed door or window is a guess until somebody has written it", () => {
  assert.deepEqual(measuresOf(door), ["width", "height", "pos"]); assert.deepEqual(guessed(door), ["width", "height", "pos"]); assert.deepEqual(guessed(pane), ["width", "height", "sill", "pos"]); const was = JSON.stringify(door), a = noted({ ...door, width: 0.8 }, ["width"]); assert.equal(JSON.stringify(door), was);
  assert.deepEqual(a.written, [{ what: "width", m: 0.8 }]); assert.deepEqual(guessed(a), ["height", "pos"]); assert.deepEqual(guessed({ ...a, width: 1 }), ["width", "height", "pos"], "pulled to another width: a guess again"); assert.deepEqual(guessed(noted(a, ["width"])), ["height", "pos"]); assert.equal(noted(a, ["width"]).written.length, 1);
  assert.deepEqual(guessed(noted(a)), []); assert.equal(isGuessed(noted(a)), true); assert.deepEqual(guessed(noted(noted(a), ["sill"])), [], "a door has no sill to note");
});
test("one that somebody has drawn is left as it is", () => {
  const { size_from, ...drawn } = door; assert.equal(noted(drawn, ["width"]), drawn); assert.deepEqual(guessed(drawn), []); assert.deepEqual(sourceFields(drawn), {}); assert.equal(left({ openings: [drawn], bodyList: [{ id: "k1" }] }), null); assert.equal(left({}), null);
});
test("what is read from a file is checked, and what a later version says is kept", () => {
  assert.deepEqual(sourceFields({ size_from: "guess", written: [{ what: "width", m: 0.9, more: 1 }, { what: "colour", m: 1 }, { what: "height", m: "2" }, null] }), { size_from: "guess", written: [{ what: "width", m: 0.9 }] });
  for (const bad of [1, "", "<b>", {}, "x".repeat(40)]) assert.deepEqual(sourceFields({ size_from: bad }), {}); assert.deepEqual(sourceFields({ size_from: "camera" }), { size_from: "camera" }); assert.deepEqual(guessed({ ...door, size_from: "camera" }), []);
});
test("what is left to measure in a drawing", () => {
  const plan = { openings: [door, pane, noted(pane)], bodyList: [{ id: "k1", ceiling_from: "guess" }, { id: "k2" }] }; assert.deepEqual(left(plan), { doors: 1, windows: 1, ceilings: 1, all: 3 }); assert.ok(ceilingGuessed(plan.bodyList[0]) && !ceilingGuessed(plan.bodyList[1])); assert.deepEqual(ceilingKnown(plan.bodyList[0]), { id: "k1" });
  assert.equal(left({ openings: [noted(door)], bodyList: [{ id: "k1" }] }).all, 0);
});
