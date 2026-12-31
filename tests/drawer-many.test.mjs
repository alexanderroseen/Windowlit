/* Several walls in the drawing tool, by finger, by mouse and by keyboard, and walls with a locked length. The events are the real ones; only the page is made up. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const F = "../custom_components/windowlit/www/windowlit/fn/";
const M = await import(F + "drawer-many.js"), { default: designer } = await import(F + "drawer.js"), { normPlan } = await import(F + "planbuild.js"), { planForm, planToStorage } = await import(F + "planbuild-format.js"), { keptNames } = await import(F + "plan-kept.js");
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.15, storey: 0, ...x });
const house = () => ({ storeys: 1, wallList: [wall("n1", [0, 0], [4, 0]), wall("n2", [4, 0], [10, 0]), wall("e", [10, 0], [10, 4]), wall("s", [10, 4], [0, 4]), wall("w", [0, 4], [0, 0]), wall("m", [4, 0], [4, 4])], room: [{ id: "a", nameLabel: "Kitchen", p: box(0, 0, 4, 4), storey: 0 }, { id: "b", nameLabel: "Hall", p: box(4, 0, 10, 4), storey: 0 }], openings: [{ id: "d", wall: "m", type: "door", pos: 1, width: 0.9, height: 2, sill: 0, out: 1 }] });
/** The drawing tool with 50 pixels to a metre and [0, 0] at 100, 100. */
function tool(plan = house()) {
  const on = {}, said = [], mode = [], fields = {}, cv = { style: {}, addEventListener: (t, f) => { on[t] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }), focus() {}, setPointerCapture() {} };
  const rt = Object.assign(Object.create(designer), { plan: normPlan(plan), storey: 0, folds: {}, hist: [], forward: [], fieldBack: [], selected: null, tools: "choose", many: null, _many: M, cv, view: { s: 50, cx: 6, cz: 4 }, mark: [0, 0], said, mode, fields, on,
    dlg: { querySelector: (s) => fields[s] || null, contains: () => true }, k: { shadowRoot: { activeElement: null } }, size: () => ({ w: 800, h: 600, d: 1 }), after(t) { if (t) said.push(t); }, drawSide() {}, draw() {}, updTools() {}, toSelected() {}, tallySuggestion() { return []; }, notify(t) { if (t) said.push(t); }, modeKey(t) { mode.push(t); } });
  rt.listenCanvas(); const px = (p) => ({ clientX: 100 + p[0] * 50, clientY: 100 + p[1] * 50 });
  rt.ev = (type, p, x = {}) => on[type]({ type, button: 0, pointerId: 1, pointerType: "mouse", preventDefault() {}, stopPropagation() {}, ...px(p), ...x });
  rt.press = (p, x) => { rt.ev("pointerdown", p, x); rt.ev("pointerup", p, x); }; rt.pull = (a, b, x) => { rt.ev("pointerdown", a, x); for (const k of [0.3, 0.7, 1]) rt.ev("pointermove", [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], x); rt.ev("pointerup", b, x); };
  rt.key = (key, x = {}) => { let stopped = false; on.keydown({ key, preventDefault() { stopped = true; }, stopPropagation() {}, ...x }); return stopped; };
  rt.write = (f, value, more = {}) => { const t = { id: "x", dataset: { mnf: f }, value, bad: false, setAttribute() { this.bad = true; }, removeAttribute() { this.bad = false; }, ...more }; M.others(rt, t); return t; }; rt.w = (id) => rt.plan.wallList.find((q) => q.id === id); return rt;
}
const finger = { pointerType: "touch" }, field = (value) => ({ value, setAttribute() {}, removeAttribute() {}, focus() {} });

test("by finger: select several, tap each, drag them together, and one step back", () => {
  const rt = tool(); M.click(rt, "pick"); rt.press([4, 3], finger); rt.press([10, 2], finger); assert.deepEqual([...rt.many], ["m", "e"]); rt.press([10, 2], finger); rt.press([10, 2], finger); assert.deepEqual([...rt.many], ["m", "e"], "off and on");
  const was = JSON.stringify(rt.plan.wallList); rt.pull([4, 3], [5, 3.02], finger); assert.deepEqual([rt.w("m").a, rt.w("e").a, rt.w("n1").b, rt.w("n2").b], [[5, 0], [11, 0], [5, 0], [11, 0]]); assert.deepEqual(rt.plan.room[1].p, box(5, 0, 11, 4)); assert.equal(rt.hist.length, 1); assert.equal(rt.mode.at(-1), "Moved: 2 walls.");
  rt.undo(); assert.equal(JSON.stringify(rt.plan.wallList), was); assert.deepEqual([...rt.many].sort(), ["e", "m"], "still selected");
});
test("a finger beside the walls moves the picture, and two fingers do not move walls", () => {
  const rt = tool(), was = JSON.stringify(rt.plan); M.click(rt, "pick"); rt.press([4, 3], finger); rt.pull([7, 2], [8, 2], finger); assert.equal(rt.view.cx, 5); assert.equal(JSON.stringify(rt.plan), was); assert.equal(rt.hist.length, 0);
  rt.pull([8, 0], [8, 1], finger); assert.equal(JSON.stringify(rt.plan), was, "a wall that is not selected stays");
});
test("a drag that cannot go on stays at the last place, says why, and one that is broken off goes back", () => {
  const rt = tool(); M.click(rt, "pick"); rt.press([4, 3]); rt.ev("pointerdown", [4, 3]); rt.ev("pointermove", [2, 3]); rt.ev("pointermove", [0.1, 3]); assert.match(rt.mode.at(-1), /^Nothing is changed\. Too short or turned round: wall 1/); assert.deepEqual(rt.w("m").a, [2, 0]); rt.ev("pointerup", [0.1, 3]); assert.equal(rt.hist.length, 1);
  const now = JSON.stringify(rt.plan.wallList); rt.ev("pointerdown", [2, 3]); rt.ev("pointermove", [3, 3]); rt.ev("pointercancel", [3, 3]); assert.equal(JSON.stringify(rt.plan.wallList), now); assert.equal(rt.hist.length, 1);
});
test("by mouse: Ctrl and a click adds to the wall that is selected", () => {
  const rt = tool(); rt.press([4, 3]); assert.deepEqual(rt.selected, { type: "wall", id: "m" }); assert.equal(rt.many, null); rt.press([10, 2], { ctrlKey: true }); assert.deepEqual([...rt.many], ["m", "e"]); rt.press([4, 1], { metaKey: true }); assert.deepEqual([...rt.many], ["e"], "the door counts as its wall");
  const one = tool(); one.press([7, 2], { ctrlKey: true }); assert.equal(one.many, null, "a room is selected as before"); assert.equal(one.selected.id, "b");
});
test("by keyboard: Enter, Ctrl+A, Alt and an arrow, Escape", () => {
  const rt = tool(); M.click(rt, "pick"); rt.mark = [4, 3]; rt.key("Enter"); assert.deepEqual([...rt.many], ["m"]); assert.equal(rt.key("ArrowRight", { altKey: true }), true); assert.deepEqual(rt.w("m").a, [4.1, 0]); rt.key("ArrowLeft", { altKey: true, shiftKey: true }); assert.deepEqual(rt.w("m").a, [3.1, 0]); assert.equal(rt.hist.length, 2);
  assert.equal(rt.key("a", { ctrlKey: true }), true); assert.equal(rt.many.size, 6); rt.key("ArrowDown", { altKey: true }); assert.deepEqual(rt.w("n1").a, [0, 0.1]); rt.key("Escape"); assert.equal(rt.many, null);
  const none = tool(); none.key("a", { ctrlKey: true }); assert.equal(none.many.size, 6); const t = tool(); t.key("ArrowRight"); assert.deepEqual(t.mark, [0.1, 0], "the arrows alone move the cursor");
});
test("the panel: thickness, copy, mirror and what is said", () => {
  const rt = tool(); rt.key("a", { ctrlKey: true }); rt.write("t", "30"); assert.ok(rt.plan.wallList.every((w) => w.t === 0.3)); assert.equal(rt.said.at(-1), "6 walls: 30 cm thick."); assert.equal(rt.hist.length, 1); assert.equal(rt.write("t", "3").bad, true); assert.equal(rt.hist.length, 1);
  rt.fields["#rtmn-x"] = field("10"); rt.fields["#rtmn-z"] = field("0"); M.click(rt, "copy"); assert.equal(rt.plan.wallList.length, 11, "the wall between them is shared"); assert.equal(rt.many.size, 5); assert.deepEqual(rt.plan.room.slice(2).map((r) => [r.nameLabel, r.area_id]), [["Room 1", null], ["Room 2", null]]); assert.match(rt.said.at(-1), /^6 walls copied\. The copy is selected\. New rooms: 2\./);
  rt.fields["#rtmn-x"].value = ""; M.click(rt, "move"); assert.equal(rt.said.at(-1), "Write how far in metres.");
  const L = tool(); L.key("a", { ctrlKey: true }); M.click(L, "mirror:x"); assert.deepEqual(L.w("m").a, [6, 0]); assert.equal(L.plan.openings[0].out, -1); assert.equal(L.said.at(-1), "6 walls mirrored."); L.write("twin", "", { checked: true }); M.click(L, "mirror:x"); assert.equal(L.plan.room.length, 4);
});
test("a locked length holds against a drag, a corner, a written measure and several walls", () => {
  const rt = tool(); rt.selected = { type: "wall", id: "n1" }; rt.write("one", "", { checked: true }); assert.equal(rt.w("n1").locked, true); assert.equal(rt.hist.length, 1); const was = JSON.stringify(rt.plan.wallList), room = JSON.stringify(rt.plan.room);
  rt.pull([4, 3], [5, 3]); assert.equal(JSON.stringify(rt.plan.wallList), was); assert.equal(JSON.stringify(rt.plan.room), room); assert.match(rt.mode.at(-1), /locked length/); assert.equal(rt.hist.length, 1);
  rt.pull([4, 0], [5, 0]); assert.equal(JSON.stringify(rt.plan.wallList), was, "the corner"); assert.equal(rt.hist.length, 1); assert.equal(rt.lengthTo(rt.w("n1"), 5), true); assert.equal(JSON.stringify(rt.plan.wallList), was); assert.match(rt.said.at(-1), /locked length/);
  M.click(rt, "pick"); rt.many = new Set(["m"]); M.step(rt, [1, 0]); assert.equal(rt.said.at(-1), "Nothing is changed. The length is locked: wall 1. Unlock it first."); rt.key("a", { ctrlKey: true }); M.step(rt, [1, 0]); assert.deepEqual(rt.w("n1").a, [1, 0], "the whole house may move"); M.click(rt, "free"); assert.equal("locked" in rt.w("n1"), false);
  const free = tool(); free.pull([4, 3], [5, 3]); assert.deepEqual(free.w("m").a, [5, 0], "without a lock as before"); free.pull([0, 0], [0, 0.5]); assert.deepEqual(free.w("w").b, [0, 0.5]);
});
test("the lock is saved in the file and read again, and a drawing without one is saved as before", () => {
  const p = house(); p.wallList[0].locked = true; const saved = planToStorage(normPlan(p)); assert.equal(saved.walls[0].locked, true); assert.equal("locked" in saved.walls[1], false); const back = planForm(saved); assert.equal(back.wallList[0].locked, true); assert.deepEqual(keptNames(back), []); assert.equal(normPlan({ ...p, wallList: [wall("x", [0, 0], [4, 0], { locked: "yes" })] }).wallList[0].locked, undefined);
  assert.equal(JSON.stringify(planToStorage(normPlan(house()))).includes("locked"), false);
});
test("every field has a name, every id is used once, and what is pointed at exists", () => {
  const rt = tool(); const check = (h) => { const ids = [...h.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]); assert.equal(new Set(ids).size, ids.length); for (const [, id] of h.matchAll(/<input [^>]*id="([^"]+)"/g)) assert.ok(h.includes(`for="${id}"`), id); for (const [, id] of h.matchAll(/aria-describedby="([^"]+)"/g)) assert.ok(ids.includes(id), id);
    assert.equal((h.match(/<(div|p|label|button|legend)\b/g) || []).length, (h.match(/<\/(div|p|label|button|legend)>/g) || []).length); };
  check(M.wallHtml(rt.w("m"))); M.click(rt, "pick"); check(M.panel(rt)); assert.doesNotMatch(M.panel(rt), /rtmn-copy/); rt.key("a", { ctrlKey: true }); check(M.panel(rt)); assert.match(M.panel(rt), /value="10\.00"/, "a copy goes beside the walls"); rt.w("m").t = 0.1; assert.match(M.panel(rt), /different thickness/);
});
test("a drawing in the open format is not told that 'locked' is unknown", async () => {
  const { check } = await import("../custom_components/windowlit/www/windowlit/fn/plan-check.js"), S = [[0, 0], [4, 0], [4, 3], [0, 3]], box = { walls: S.map((a, i) => ({ id: "v" + i, a, b: S[(i + 1) % 4], t: 0.15 })), rooms: [{ id: "r", name: "Hall", p: S }], openings: [] };
  const r = check({ ...box, walls: box.walls.map((w) => ({ ...w, locked: true })) }); assert.equal(r.error, undefined); assert.deepEqual(r.fixed.filter((n) => JSON.stringify(n).includes("locked")), []);
});
test("a door that is in the way is called what the rest of the tool calls it", async () => {
  const { openingMethods: O } = await import(F + "drawer-openings.js"), named = (p) => Object.assign(tool(p), { openingName: O.openingName, openingRoom: O.openingRoom, roomBeside: O.roomBeside }), pane = (id, pos, x = {}) => ({ id, wall: "n1", type: "windowPane", pos, width: 0.5, height: 1, sill: 1, out: 1, ...x });
  const rt = named(), door = rt.openingName(rt.plan.openings[0]); assert.equal(door, "Door between Kitchen and Hall"); rt.many = new Set(["n1"]); assert.equal(M.step(rt, [0, 0.7]), false); assert.equal(rt.said.at(-1), "Nothing is changed. No room in the wall for: Door between Kitchen and Hall.");
  const near = house(); near.openings[0].pos = 0.7; const T = named(near); T.many = new Set(["n1"]); T.write("t", "60"); assert.equal(T.said.at(-1), "1 wall: 60 cm thick. A thicker wall reaches in over: Door between Kitchen and Hall. Move what it covers a little.");
  const copied = (L) => { const p = house(); p.openings.push(...L); const c = named(p); c.many = new Set(["n1", "w"]); c.fields["#rtmn-x"] = field("0"); c.fields["#rtmn-z"] = field("4"); M.click(c, "copy"); return c.said.at(-1); };
  assert.match(copied([pane("p1", 2)]), / Not copied, since a wall stood there: Window in Kitchen\.$/); assert.match(copied([0.5, 1.4, 2.3, 3.2].map((v, i) => pane("p" + i, v))), /: Window 1 in Kitchen, Window 2 in Kitchen, Window 3 in Kitchen and 1 more\.$/);
});
