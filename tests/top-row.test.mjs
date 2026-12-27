// The row with Outside and 2D beside the round buttons on a phone: when Undo is one more of them the word must not lie on top of 2D.
import test from "node:test";
import assert from "node:assert/strict";
import { fitTop } from "../custom_components/windowlit/www/windowlit/fn/mode-bar.js";

const row = (need, have, small = true) => {
  const names = new Set(["io"]), io = { offsetWidth: 90, clientWidth: Math.min(need, have), get scrollWidth() { return names.has("tight") ? 0 : need; }, classList: { add: (n) => names.add(n), remove: (n) => names.delete(n) }, parentElement: { scrollWidth: 0, clientWidth: 0 } };
  return { names, card: { matches: (s) => s === ".smal" && small }, top: { querySelector: () => io } };
};
test("the word goes when it has no room, and comes back when it has", () => {
  const a = row(94, 55); fitTop(a.card, a.top); assert.ok(a.names.has("tight")); fitTop(a.card, a.top); assert.ok(a.names.has("tight"), "the answer is the same the second time");
  const b = row(94, 120); b.names.add("tight"); fitTop(b.card, b.top); assert.ok(!b.names.has("tight"));
});
test("a wide card and a card without the button are left alone", () => { const a = row(94, 55, false); fitTop(a.card, a.top); assert.ok(!a.names.has("tight")); fitTop(a.card, null); });
