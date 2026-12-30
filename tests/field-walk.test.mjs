/* Tab and a tap go to the next field also when the panel is drawn again by the change. */
import test from "node:test";
import assert from "node:assert/strict";
const { beside, walk } = await import("../custom_components/windowlit/www/windowlit/fn/field-walk.js");
/** A panel with the fields a, b and c that is drawn again when a field is changed. */
function panel(extra = {}) {
  const on = {}, field = (id) => ({ id, tagName: "INPUT", type: "text", tabIndex: 0, isConnected: true, getClientRects: () => [1], closest(s) { return s.startsWith("details") ? null : this; }, focus() { root.now = id; }, select() { root.marked = id; }, ...extra[id] });
  const root = { now: null, marked: null, list: ["a", "b", "c"].map(field), querySelectorAll() { return this.list; }, addEventListener: (n, f) => (on[n] ||= []).push(f) };
  const tell = (n, e) => (on[n] || []).forEach((f) => f(e)), at = (id) => root.list.find((f) => f.id === id);
  root.change = (id, again = true) => { const old = at(id); if (again) { old.isConnected = false; root.list = ["a", "b", "c"].map(field); root.now = id; } tell("change", { target: old }); };
  root.key = (id, key, shiftKey = false) => tell("keydown", { key, shiftKey, target: at(id) }); root.down = (id) => tell("pointerdown", { target: at(id) }); walk(root); return root;
}
test("Tab goes on, Shift and Tab goes back, and Enter stays", () => {
  const p = panel(); p.key("a", "Tab"); p.change("a"); assert.equal(p.now, "b"); assert.equal(p.marked, "b");
  p.key("b", "Tab", true); p.change("b"); assert.equal(p.now, "a"); p.key("a", "Enter"); p.change("a"); assert.equal(p.now, "a");
});
test("a tap on another field goes there", () => { const p = panel(); p.down("c"); p.change("a"); assert.equal(p.now, "c"); assert.equal(p.marked, null); });
test("the browser goes by itself when the panel is not drawn again", () => { const p = panel(); p.key("a", "Tab"); p.change("a", false); assert.equal(p.now, null); });
test("an old Tab does not move a list that is changed later", async () => { const p = panel(); p.key("a", "Tab"); await new Promise((r) => setTimeout(r, 5)); p.change("b"); assert.equal(p.now, "b"); });
test("hidden, folded and disabled fields are passed", () => {
  const p = panel({ b: { getClientRects: () => [] } }); assert.equal(beside(panel({ b: { closest: () => ({}) } }), "a", 1).id, "c"); assert.equal(beside(p, "a", 1).id, "c"); assert.equal(beside(panel({ b: { disabled: true } }), "a", 1).id, "c"); assert.equal(beside(p, "c", 1), null); assert.equal(beside(p, "x", 1), null);
});
