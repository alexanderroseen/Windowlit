/* Check a room with a tape in the drawing tool: what is written in a field, what is said, and that it is kept with the drawing. */
import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const F = "../custom_components/windowlit/www/windowlit/fn/";
const T = await import(F + "drawer-measure.js"), { default: designer } = await import(F + "drawer.js"), { normPlan } = await import(F + "planbuild.js"), { planForm, planToStorage } = await import(F + "planbuild-format.js"), { keptNames } = await import(F + "plan-kept.js");
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], L = [[0, 0], [5, 0], [5, 2], [2, 2], [2, 4], [0, 4]];
/** The drawing tool with one room, without a page. */
function tool(p) {
  const wallList = p.map((a, i) => ({ id: "w" + i, a, b: p[(i + 1) % p.length], t: 0.15, storey: 0 })), said = [], fields = {};
  const rt = Object.assign(Object.create(designer), { plan: normPlan({ wallList, room: [{ id: "r1", nameLabel: "Kitchen", p, storey: 0 }], openings: [] }), storey: 0, folds: {}, hist: [], forward: [], said, fields, selected: { type: "room", id: "r1" }, tools: "choose",
    dlg: { querySelector: (s) => fields[s] || null }, k: { shadowRoot: { activeElement: null } }, vg() { return this.plan.wallList; }, rm() { return this.plan.room; }, before() { this.hist.push(JSON.stringify(this.plan)); }, after() {}, drawSide() {}, draw() {}, updTools() {}, toSelected() {}, notify(t) { said.push(t); } });
  rt.write = (mc, value) => { const t = { id: "x", dataset: { mc }, value, bad: false, setAttribute() { this.bad = true; }, removeAttribute() { this.bad = false; } }; T.others(rt, t, rt.plan.room[0]); return t; }; rt.html = () => T.roomHtml(rt, rt.plan.room[0]); return rt;
}
test("a measure is written and said, and the drawing stays as it is", () => {
  const rt = tool(box(0, 0, 4.24, 3.6)), p = JSON.stringify(rt.plan.room[0].p); rt.write("width", "4,05");
  assert.deepEqual(rt.plan.room[0].measured, [{ what: "width", m: 4.05 }]); assert.equal(rt.said.at(-1), "Measured width: 4.05 m. Drawn 4 cm too wide."); assert.equal(JSON.stringify(rt.plan.room[0].p), p); assert.equal(rt.hist.length, 1);
  assert.match(rt.html(), /Drawn 4 cm too wide\./); assert.match(rt.html(), /<details[^>]* open>/); assert.match(rt.html(), /Move the right wall 4 cm/);
  assert.equal(rt.write("width", "405").bad, true); assert.equal(rt.hist.length, 1); rt.write("width", ""); assert.equal(rt.plan.room[0].measured, undefined); assert.equal(rt.said.at(-1), "The measure is removed."); rt.write("depth", ""); assert.equal(rt.hist.length, 2, "nothing to undo when nothing was there");
});
test("the button changes the drawing to what is measured", () => {
  const rt = tool(box(0, 0, 4.24, 3.6)); rt.write("width", "4.05"); T.click(rt, { dataset: { mcb: "move", way: "after", what: "width" } }, rt.plan.room[0]);
  assert.deepEqual(rt.plan.room[0].p, box(0, 0, 4.2, 3.6)); assert.match(rt.html(), /The drawing is right\./); assert.deepEqual(rt.plan.room[0].measured, [{ what: "width", m: 4.05 }], "the wall was pulled and the measure is still there");
});
test("crooked or wrong is said in words", () => {
  const rt = tool(box(0, 0, 4.2, 3.6)); rt.write("width", "4.05"); rt.write("depth", "3.45"); assert.match(rt.html(), /Measure from corner to corner too/);
  rt.write("0-2", "5.45"); assert.match(rt.said.at(-1), /do not agree\. Either the room is crooked, with corner [A-D] at \d+(\.\d)?°, or a measure is wrong\. Measure corner B to corner D too: it tells which\.$/);
  rt.write("1-3", "5.18"); assert.match(rt.said.at(-1), /The room is crooked: corner [A-D] is \d+(\.\d)?° and is drawn as 90(\.0)?°\.$/);
  rt.write("0-2", "5.62"); rt.write("1-3", "5.32"); assert.match(rt.said.at(-1), /One measure is wrong: corner A to corner C should be about 5\.32 m\. Measure it again\.$/);
});
test("every field has a name and a description, and a room that is not square gets a choice of corners", () => {
  for (const p of [box(0, 0, 4.2, 3.6), L]) {
    const rt = tool(p); if (p === L) rt.write("0-1", "4.81"); const h = rt.html(), ids = [...h.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]); assert.equal(new Set(ids).size, ids.length);
    for (const [, id] of h.matchAll(/<(?:input|select) id="([^"]+)"/g)) assert.ok(h.includes(`<label for="${id}">`), id); for (const [, id] of h.matchAll(/aria-describedby="([^"]+)"/g)) assert.ok(ids.includes(id), id);
    assert.equal(/id="rtmcw"/.test(h), p === L); assert.match(h, /A at the top left, B at the top right/); assert.equal((h.match(/<(details|div|p|label|select|summary|small|button|span)\b/g) || []).length, (h.match(/<\/(details|div|p|label|select|summary|small|button|span)>/g) || []).length);
  }
  const rt = tool(L); rt.fields["#rtmcw"] = { value: "0-5" }; rt.write("new", "3.8"); assert.deepEqual(rt.plan.room[0].measured, [{ what: [0, 5], corners: 6, m: 3.8 }]); assert.match(rt.said.at(-1), /^Measured from corner A to corner F: 3\.80 m\. Drawn 5 cm too long\./);
});
test("the measuring guide says how much is measured and what comes next", () => {
  const rt = tool(box(0, 0, 4.2, 3.6)), f = rt.fields[".rtmch"] = { dataset: {}, innerHTML: "" }; T.drawHouse(rt); assert.match(f.innerHTML, /^<p[^>]*>0 % .*value="0".*Measure next: the width in Kitchen\./s); assert.match(f.innerHTML, /data-what="width"/);
  rt.write("width", "4.05"); rt.write("depth", "3.45"); T.drawHouse(rt); assert.match(f.innerHTML, /100 %.*Measure next: corner A to corner C in Kitchen\. It tells whether the room is square\./s); rt.write("0-2", "5.32"); T.drawHouse(rt); assert.match(f.innerHTML, /also from corner to corner/); assert.ok(!f.innerHTML.includes("<button"));
  rt.plan.room = []; T.drawHouse(rt); assert.equal(f.innerHTML, "");
});
test("old measures of a room with a new shape can be taken away, and a room that is split has none", () => {
  const rt = tool(box(0, 0, 4.2, 3.6)); rt.write("width", "4.05"); const r = rt.plan.room[0]; r.p = L; rt.plan.wallList = tool(L).plan.wallList; assert.match(rt.html(), /Old measures that are not used: 1\./); T.click(rt, { dataset: { mcb: "loose" } }, r); assert.equal(r.measured, undefined);
  const s = tool(box(0, 0, 4.2, 3.6)); s.write("width", "4.05"); s.cv = null; s.addRoom = () => null; s.sharing = [{ r: s.plan.room[0], surfaces: [box(0, 0, 2.5, 3.6), box(2.5, 0, 4.2, 3.6)] }]; try { s.shareRoom(0); } catch { /* the page is not there */ } assert.equal(s.plan.room[0].p[1][0], 2.5); assert.equal(s.plan.room[0].measured, undefined);
});
test("the measures are kept with the drawing, and are no unknown field", () => {
  const rt = tool(box(0, 0, 4.2, 3.6)); rt.write("width", "4.01"); const file = JSON.parse(JSON.stringify(planToStorage(rt.plan))), back = planForm(file); assert.deepEqual(back.room[0].measured, [{ what: "width", m: 4.01 }]); assert.deepEqual(keptNames(back), []); assert.equal(normPlan({ ...rt.plan, room: [{ ...rt.plan.room[0], measured: "x" }] }).room[0].measured, undefined);
});
test("the letters stand inside the room", () => {
  const rt = tool(box(0, 0, 4.2, 3.6)); rt.toSk = ([x, y]) => [x * 50, y * 50]; const at = [], x = { save() {}, restore() {}, strokeText() {}, fillText: (t, a, b) => at.push([t, a, b]) }; T.drawCorners(rt, x, { bg: "#000", current: "#fff" }); assert.equal(at.length, 0, "not while it is closed");
  rt.folds.tape = true; T.drawCorners(rt, x, { bg: "#000", current: "#fff" }); assert.deepEqual(at.map((q) => q[0]), ["A", "B", "C", "D"]); assert.ok(at.every(([, a, b]) => a > 4 && a < 206 && b > 4 && b < 176));
});
test("a drawing in the open format is not told that 'measured' is unknown", async () => {
  const { check } = await import("../custom_components/windowlit/www/windowlit/fn/plan-check.js"), S = [[0, 0], [4, 0], [4, 3], [0, 3]], box = { walls: S.map((a, i) => ({ id: "v" + i, a, b: S[(i + 1) % 4], t: 0.15 })), rooms: [{ id: "r", name: "Hall", p: S }], openings: [] };
  const r = check({ ...box, rooms: [{ id: "r", name: "Hall", p: S, measured: [{ what: "width", m: 3.85 }] }] }); assert.equal(r.error, undefined); assert.deepEqual(r.fixed.filter((n) => JSON.stringify(n).includes("measured")), []);
});
