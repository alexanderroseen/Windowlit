// Heights from a file in the drawing tool: shown on the plot first, used or not, and undone. Nothing leaves the browser.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/"); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const F = "../custom_components/windowlit/www/windowlit/fn/", { terrain } = await import(F + "terrain.js"), { proposal, readHeights, terrainAnswer, terrainField, terrainHtml } = await import(F + "terrain-file.js"), { outdoorMethods } = await import(F + "drawer-outdoor.js"), { heightMethods } = await import(F + "drawer-heights.js"), { normHeights } = await import(F + "ground-levels.js");
const run = async (file, options) => { try { return { height: await terrain(file, options) }; } catch (e) { return { error: e.message }; } };   // what the worker does
const rows = (east, north, size = 20, f = (x, y) => 40 + x * 0.2) => { let s = ""; for (let x = 0; x <= size; x++) for (let y = 0; y <= size; y++) s += `${east + x} ${north + y} ${f(x, y)}\n`; return s; }, file = (s, n = "ground.xyz") => new File([s], n);
function tool(more = {}) {
  const hist = [], said = [], rt = { ...heightMethods, tools: "thojd", plan: { plot: { p: [[-10, -10], [10, -10], [10, 10], [-10, 10]] }, room: [{ storey: 0, p: [[-3, -3], [3, -3], [3, 3], [-3, 3]] }], deck: [], mark: [], height: [{ x: 1, z: 1, h: 1 }], north: 0, ...more }, dlg: { querySelector: () => null },
    fold: () => "", notify: (t, bad) => said.push([t, !!bad]), drawSide() {}, draw() {}, before() { hist.push(structuredClone(this.plan.height)); }, outdoorNewItem() {}, hist, said };
  return rt;
}
test("the file is shown first, and Use and Undo change the drawing one step", async () => {
  const rt = tool(), was = structuredClone(rt.plan.height); await readHeights(rt, file(rows(674000, 6580000)), run);
  assert.deepEqual(rt.plan.height, was, "nothing is changed by reading"); assert.equal(rt.hist.length, 0); const T = proposal(rt); assert.ok(T.guessed && T.height.length > 20 && T.height.length <= 64); assert.deepEqual(normHeights(T.height), T.height);
  const html = terrainHtml(rt); assert.match(html, /ground\.xyz/); assert.match(html, /Nothing is changed yet/); assert.match(html, /replace the heights you have \(1\)/); assert.match(html, /terrain:use/);
  terrainAnswer(rt, "use"); assert.equal(rt.plan.height, T.height); assert.deepEqual(rt.hist, [was]); assert.equal(proposal(rt), null); assert.match(rt.said.at(-1)[0], /undo/);
  const no = tool(); await readHeights(no, file(rows(0, 0)), run); terrainAnswer(no, "no"); assert.deepEqual(no.plan.height, was); assert.equal(no.hist.length, 0); assert.equal(proposal(no), null);
});
test("a file cut out round the plot and one with coordinates give the same ground, also with north turned", async () => {
  for (const north of [0, 37, -120]) {
    const guess = tool({ north }), told = tool({ north }), s = rows(674000, 6580000); await readHeights(guess, file(s), run); terrainField(told, "east", { value: "674 010" }); terrainField(told, "north", { value: "6580010,0" }); await readHeights(told, file(s), run);
    assert.deepEqual(proposal(guess).height, proposal(told).height); assert.equal(proposal(told).guessed, false);
    const a = north * Math.PI / 180, far = proposal(told).height.filter((q) => Math.hypot(q.x, q.z) > 6); for (const q of far) { const E = q.x * Math.cos(a) + q.z * Math.sin(a); if (Math.abs(E) > 4 && Math.abs(q.h) > 0.3) assert.equal(Math.sign(q.h), Math.sign(E), "it rises to the east"); }
  }
});
test("what cannot be used says why, in words, and changes nothing", async () => {
  for (const [f, at, text] of [[file("hello"), {}, /could not be read/], [file(rows(0, 0), "a.pdf"), {}, /could not be read/], [file("x y z feet\n0 0 1"), {}, /in metres/], [file("II", "a.tif"), {}, /could not be read|cannot be read/], [file(rows(0, 0)), { east: "5000", north: "0" }, /No heights in the file/], [file(rows(0, 0, 200)), {}, /covers much more/], [file(rows(0, 0, 20, (x) => x * 3)), {}, /more than 10 m/]]) {
    const rt = tool(); rt._terrainAt = at; await readHeights(rt, f, run); assert.equal(proposal(rt), null); assert.match(rt.said.at(-1)[0], text); assert.equal(rt.said.at(-1)[1], true); assert.equal(rt._terrainBusy, false); assert.equal(rt.plan.height.length, 1);
  }
  for (const at of [{ east: "1" }, { east: "a", north: "2" }]) { const rt = tool(); rt._terrainAt = at; await readHeights(rt, file(rows(0, 0)), run); assert.match(rt.said.at(-1)[0], /both coordinates/); }
  const broken = tool(); await readHeights(broken, file("x"), () => Promise.reject(new Error("no worker"))); assert.match(broken.said.at(-1)[0], /could not be read/);
});
test("a proposal belongs to the drawing it was read for", async () => {
  const rt = tool(); await readHeights(rt, file(rows(0, 0)), run); rt.plan = tool().plan; assert.equal(proposal(rt), null); terrainAnswer(rt, "use"); assert.equal(rt.plan.height.length, 1);
  const late = tool(); await readHeights(late, file(rows(0, 0)), async (f, o) => { late.plan = tool().plan; return run(f, o); }); assert.equal(proposal(late), null);
});
test("the plot shows the proposal in place of the heights, and the panel says the formats and that nothing is sent", async () => {
  const rt = tool(), drawn = [], x = new Proxy({}, { get: () => () => {}, set: () => true }); rt.view = { s: 1 }; rt.toSk = (p) => p; rt.heightDraw(x, (t) => drawn.push(t)); assert.equal(drawn.length, 1); await readHeights(rt, file(rows(0, 0)), run); drawn.length = 0; rt.heightDraw(x, (t) => drawn.push(t)); assert.equal(drawn.length, proposal(rt).height.length);
  rt.tools = "ttrad"; drawn.length = 0; rt.heightDraw(x, (t) => drawn.push(t)); assert.equal(drawn.length, 1, "another tool shows the drawing as it is");
  const html = tool().heightPanel(); for (const w of [".asc", ".xyz", ".csv", ".tif", "not sent anywhere", "before they are used"]) assert.ok(html.includes(w), w); assert.match(tool({ plot: null }).heightPanel(), /Draw the plot line first/);
  for (const n of ["terrain-file.js", "terrain-worker.js", "terrain.js"]) assert.doesNotMatch(readFileSync(new URL(F + n, import.meta.url), "utf8"), /fetch\(|callWS|callApi|XMLHttpRequest|sendBeacon|WebSocket/);
});
test("the panel's own buttons and fields lead there", () => {
  if (!outdoorMethods) return; const rt = Object.assign(tool(), { outdoorOthers: outdoorMethods.outdoorOthers, greeneryOthers() { throw new Error("not there"); } }); rt.outdoorOthers({ dataset: { ute: "terrain:east" }, value: "12" }); assert.equal(rt._terrainAt.east, "12");
});
