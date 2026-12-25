/* What a phone held upright shows first: the plan when there is a picture of it, otherwise the house in section, and always what somebody has chosen. */
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
const kept = new Map(); globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
const { pick, remember, sectionInstead } = await import("../custom_components/windowlit/www/windowlit/fn/sk-vy.js");
beforeEach(() => kept.clear());

test("the plan is first on a phone and the section on a wide screen", () => {
  assert.equal(pick("auto", "without", true), "plan"); assert.equal(pick("auto", "without", false), "section");
});
test("a home without a picture of its plan begins with its section", () => {
  assert.equal(sectionInstead("plan", "auto", { stamp: "a" }), true);
  assert.equal(sectionInstead("plan", "auto", null), false, "nothing better to show");
  assert.equal(sectionInstead("section", "auto", { stamp: "a" }), false);
});
test("whoever has chosen the plan keeps it", () => {
  assert.equal(sectionInstead("plan", "plan", { stamp: "a" }), false, "in the settings of the card");
  remember("plan"); assert.equal(sectionInstead(pick("auto", "without", true), "auto", { stamp: "a" }), false, "with the button");
});
