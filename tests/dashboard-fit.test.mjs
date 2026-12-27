import test from "node:test";
import assert from "node:assert/strict";
import * as home from "../custom_components/windowlit/www/windowlit/fn/dashboard-home.js";

// The right column of Home, with a height that follows its classes as the style sheet does: closer rows save 28 px, the camera 68 and the people 119.
const column = (need, room, urgent = []) => {
  const names = new Set(), saved = { snug: 28, tight: 68, tighter: 119 };
  const right = { clientHeight: room, clientWidth: 320, get scrollHeight() { return Math.max(room, need - [...names].reduce((a, n) => a + saved[n], 0)); } };
  const view = { $: () => right, html: {}, state: { urgent }, el: { classList: { add: (...n) => n.forEach((x) => names.add(x)), remove: (...n) => n.forEach((x) => names.delete(x)) } } };
  const View = Object.values(home).find((x) => typeof x === "function" && x.prototype && x.prototype.fit); View.prototype.fit.call(view); return [...names];
};
test("a column with room is left alone", () => assert.deepEqual(column(600, 600), []));
test("a calm home with many rows sits closer instead of being scrolled", () => assert.deepEqual(column(607, 600), ["snug"]));
test("a calm home keeps its camera and its people, also when closer rows are not enough", () => assert.deepEqual(column(700, 600), ["snug"]));
test("when something is urgent the rows go first, then the camera, then the people", () => {
  assert.deepEqual(column(620, 600, [{}]), ["snug"]);
  assert.deepEqual(column(690, 600, [{}]), ["snug", "tight"]);
  assert.deepEqual(column(760, 600, [{}]), ["snug", "tight", "tighter"]);
});
