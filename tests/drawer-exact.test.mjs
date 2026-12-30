import test from "node:test";
import assert from "node:assert/strict";
import { Tool } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", { default: designer } = await import(F + "drawer.js"), { normPlan } = await import(F + "planbuild.js"), { deckSides } = await import(F + "deck-measure.js"), { insideSize } = await import(F + "room-inside.js"), { lengthOf } = await import(F + "round-wall.js");
const { planForm, planToStorage } = await import(F + "planbuild-format.js"), { asNew } = await import(F + "old-words.js"), saved = async (plan) => planForm(await asNew(JSON.parse(JSON.stringify(planToStorage(normPlan(JSON.parse(JSON.stringify(plan))))))));
/** The grid of the tool is chosen when it opens, so it is opened as far as that. */
const units = (feet) => { try { designer.buildDialog.call({ k: { _hass: { config: feet ? { unit_system: { length: "mi" } } : {} } } }); } catch (e) {} };
const wall = (id, a, b, t = 0.2) => ({ id, a, b, t, storey: 0 }), BOX = [[0, 0], [6, 0], [6, 4.75], [0, 4.75]], MEDIA = "media-source://media_source/local/sgytor/underlag_abc123.jpg";
const HOUSE = (more = {}) => normPlan({ v: 1, use: true, wallList: BOX.map((a, i) => wall("v" + (i + 1), a, BOX[(i + 1) % 4])), room: [{ id: "r1", nameLabel: "The box", p: BOX }], openings: [], ...more });
const u = { storey: 0, media: MEDIA, b: 600, h: 500, x: 2.15, z: 1.85, mpp: 0.01, rotation: 0, op: 0.5, isVisible: true }, PICTURE = () => normPlan({ v: 1, use: true, underlay: [u] });
/** The dialogs: every question is answered with the next of the answers, a text for the field or null for Cancel. */
function page(answers, asked) {
  const node = () => ({ value: "", dataset: {}, style: {}, setAttribute() {}, getAttribute: () => null, focus() {}, on: {}, addEventListener(k, f) { this.on[k] = f; }, classList: { add() {}, remove() {}, toggle() {} }, querySelector: () => null, querySelectorAll: () => [] });
  return { activeElement: null, body: null, addEventListener() {}, removeEventListener() {}, createElement(tag) {
    if (tag !== "dialog") throw new Error("no " + tag); const on = {}, parts = {};
    return Object.assign(node(), { open: false, innerHTML: "", querySelector(s) { const o = parts[s] ||= node(); if (s === "#rtask" && !o.value) o.value = /id="rtask"[^>]*value="([^"]*)"/.exec(this.innerHTML)?.[1] ?? ""; return o; }, addEventListener(k, f) { (on[k] ||= []).push(f); }, dispatchEvent(e) { for (const f of on[e.type] || []) f(e); }, remove() {}, close() { this.open = false; },
      showModal() { this.open = true; setImmediate(() => { asked.push({ text: this.innerHTML.replace(/<style>.*?<\/style>/s, "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(), value: this.querySelector("#rtask").value }); const a = answers.shift(); if (typeof a === "string") parts["#rtask"].value = a; const b = { dataset: { i: a === null ? "1" : "0" } }; if (a === "Enter") { parts["#rtask"].value = "10"; parts["#rtaskf"].on.submit({ preventDefault() {} }); return; } on.click.forEach((f) => f({ target: { closest: () => b } })); }); } });
  } };
}
async function tool(plan, { feet = false, scale = 60, answers = [] } = {}, f) {
  units(feet); const T = new Tool("show-home"), { rt } = T, asked = [], had = globalThis.document; globalThis.document = page(answers, asked); rt.k._hass.config = feet ? { unit_system: { length: "mi" } } : {};
  Object.assign(rt, { plan, kr: "k1", hist: [], forward: [], view: { s: scale, cx: 2, cz: 3 }, ulImage: () => null, ulCorner: () => [] }); T.said.length = 0; rt.tallySuggestion();
  const px = (p) => rt.toSk(p).map((v) => (T.whole ? Math.round(v) : v)), wait = async () => { for (let i = 0; i < 6; i++) await new Promise((r) => setImmediate(r)); };
  T.tap = (p) => { T.page.send("pointermove", px(p)); T.page.send("pointerdown", px(p)); T.page.send("pointerup", px(p)); }; T.drag = async (a, b) => { T.page.send("pointerdown", px(a)); T.page.send("pointermove", px([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])); T.page.send("pointermove", px(b)); T.page.send("pointerup", px(b)); await wait(); };
  T.key = (key, more = {}) => rt.tangent({ key, preventDefault() {}, stopPropagation() {}, ...more }); T.wait = wait; T.asked = asked;
  try { await f(T, rt); } finally { T.stop(); globalThis.document = had; units(false); }
}
const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), FOOT = 0.3048, ZOOM = [30, 60, 120, 300];
const deckOf = (rt) => deckSides(rt.plan.deck[0].p, rt.plan.wallList).map((s) => s.length);

for (const feet of [false, true]) test(`a deck that is drawn 2 m out from a wall at 4.75 m is 2 m deep at every zoom${feet ? ", in feet and inches" : ""}, and Undo gives exactly the same drawing`, async () => {
  const out = feet ? 6.5 * FOOT : 2, wide = feet ? 10 * FOOT : 3, x = feet ? 3.5 * FOOT : 1;
  for (const whole of [false, true]) for (const scale of ZOOM) await tool(HOUSE(), { feet, scale }, async (T, rt) => {
    T.whole = whole; Object.assign(rt, { krMode: "plot", tools: "tdack" }); const was = T.text(), z = 4.85 + out;
    for (const p of [[x, 4.75], [x, z], [x + wide, z], [x + wide, 4.75]]) T.tap(p); T.tap(rt.roomP[0]);
    const S = deckOf(rt); near(S[0], out); near(S[2], out); near(S[1], wide); assert.equal(rt.hist.length, 1); assert.deepEqual(rt.plan.deck[0].p.map((p) => p[1]).filter((v) => v < 4.8), [4.75, 4.75]);
    const now = T.text(); rt.undo(); assert.equal(T.text(), was); rt.doAbout(); assert.equal(T.text(), now); assert.deepEqual((await saved(rt.plan)).deck[0].p, rt.plan.deck[0].p);
  });
});
test("a deck round the corner of the house is straight and has whole decimetres on the outside", async () => {
  for (const scale of ZOOM) await tool(HOUSE(), { scale }, async (T, rt) => {
    Object.assign(rt, { krMode: "plot", tools: "tdack" }); for (const p of [[3, 4.75], [3, 6.86], [-2.09, 6.84], [-2.11, 1.04], [0.02, 1.06], [0, 4.75]]) T.tap(p); T.tap([3, 4.75]);
    assert.deepEqual(rt.plan.deck[0].p, [[3, 4.75], [3, 6.85], [-2.1, 6.85], [-2.1, 1.05], [0, 1.05], [0, 4.75]]);
  });
});
test("with the arrow keys the deck gets the same measures as with a finger", async () => {
  for (const feet of [false, true]) await tool(HOUSE(), { feet }, async (T, rt) => {
    Object.assign(rt, { krMode: "plot", tools: "tdack", mark: [1, 4.3] }); let n = 0; while (Math.abs(rt.mark[1] - 4.75) > 1e-6 && n++ < 9) T.key("ArrowDown"); assert.equal(rt.mark[1], 4.75); T.key("Enter");
    for (let i = 0; i < 6; i++) T.key("ArrowDown"); T.key("Enter"); const step = feet ? 0.1524 : 0.1, k = (rt.mark[1] - 4.85) / step; near(k, Math.round(k), 0.01); assert.ok(k >= 4.99);
    n = 0; while (rt.mark[1] > 4.3 && n++ < 20) T.key("ArrowUp"); assert.ok(rt.mark[1] <= 4.31, "the cursor goes through the wall"); for (let i = 0; i < 40; i++) { const m = rt.mark.slice(); T.key(i % 2 ? "ArrowLeft" : "ArrowUp"); assert.notDeepEqual(rt.mark, m); }
  });
});
test("the measure of an edge is written, it is said which edge moved, and Undo takes it back", async () => {
  const plan = HOUSE({ deck: [{ id: "d1", p: [[1, 4.75], [1, 6.85], [5, 6.85], [5, 4.75]], h: 0.3, railing: "auto", stairs: { edge: 1, pos: 1.4, width: 1.2 } }] });
  await tool(plan, {}, async (T, rt) => {
    rt.krMode = "plot"; const was = T.text(), html = rt.deckSideHtml(rt.plan.deck[0]); assert.deepEqual([...html.matchAll(/value="([^"]*)"/g)].map((m) => m[1]), ["2.00", "4.00", "2.00", "4.00"]); assert.match(html, /Edge 1 \(m\).*Edge 2 moves/);
    rt.outdoorOthers({ dataset: { ute: "side:d1", side: "0" }, value: "2,5" }); near(deckOf(rt)[0], 2.5, 0.001); assert.equal(T.said.at(-1), "Edge 1 is 2.50 m. Edge 2 moved 0.50 m outwards."); assert.equal(rt.hist.length, 1); assert.deepEqual(rt.plan.deck[0].stairs, { edge: 1, pos: 1.4, width: 1.2 }); rt.undo(); assert.equal(T.text(), was);
    for (const [v, said] of [["", /between 0.1 and 100/], ["200", /between 0.1 and 100/]]) { rt.outdoorOthers({ dataset: { ute: "side:d1", side: "0" }, value: v }); assert.match(T.said.at(-1), said); assert.equal(T.text(), was); assert.equal(rt.hist.length, 0); }
    rt.outdoorOthers({ dataset: { ute: "side:d1", side: "1" }, value: "4.00" }); assert.equal(rt.hist.length, 0);
  });
});

for (const feet of [false, true]) test(`a room that is dragged between the middles of the walls in a picture gets its right size inside at every zoom${feet ? ", in feet and inches" : ""}`, async () => {
  for (const scale of ZOOM) await tool(PICTURE(), { feet, scale, answers: ["10"] }, async (T, rt) => {
    rt.tools = "room"; const was = T.text(); await T.drag([0, 0], [4.3, 3.7]); assert.equal(T.asked.length, 1); assert.match(T.asked[0].text, /^How thick are the walls in the picture\?/); assert.doesNotMatch(T.asked[0].text, /They look/); assert.equal(T.asked[0].value, feet ? "15.00" : "15");
    const s = insideSize(rt.plan.room[0].p, rt.plan.wallList); near(s.width, 4.2); near(s.depth, 3.6); assert.equal(rt.plan.wallList.length, 4); assert.ok(rt.plan.wallList.every((w) => w.t === 0.1)); assert.equal(rt.hist.length, 1);
    const now = T.text(); rt.undo(); assert.equal(T.text(), was); rt.doAbout(); assert.equal(T.text(), now); rt.undo();
    await T.drag([0, 0], [4.3, 3.7]); assert.equal(T.asked.length, 1, "the answer is kept"); assert.equal(T.text(), now); rt.undo(); assert.equal(T.text(), was);
  });
});
test("with whole pixels, as a mouse gives them, a room on whole decimetres is right at every zoom", async () => {
  for (const scale of ZOOM) await tool(PICTURE(), { scale, answers: ["10"] }, async (T, rt) => { T.whole = true; rt.view.cx = 2.013; rt.tools = "room"; await T.drag([0, 0], [4.3, 3.7]); const s = insideSize(rt.plan.room[0].p, rt.plan.wallList); near(s.width, 4.2); near(s.depth, 3.6); });
});
test("the question comes once, for a wall too, and is kept with the picture until it is changed", async () => {
  await tool(PICTURE(), { answers: ["abc", "12"] }, async (T, rt) => {
    rt.tools = "wall"; await T.drag([0, 0], [4, 0]); assert.equal(T.asked.length, 2, "what cannot be read is asked again"); assert.match(T.asked[1].text, /between 5 and 100 cm/); assert.equal(rt.plan.wallList.length, 1); assert.equal(rt.plan.wallList[0].t, 0.12); assert.equal(rt.chain.pulled, true);   // as for a wall that nobody was asked about, so that Undo ends it
    await T.drag([4, 0], [4, 3]); T.tap([4, 3]); rt.chain = null; T.tap([1, 1]); T.tap([1, 2]); await T.wait(); assert.equal(T.asked.length, 2); assert.equal(rt.plan.wallList.length, 3); assert.ok(rt.plan.wallList.every((w) => w.t === 0.12));
    assert.equal((await saved(rt.plan)).underlay[0].thick, 0.12); rt.ulOthers({ id: "rtult", dataset: { ul: "thick" }, value: "20" }); assert.equal(rt.plan.underlay[0].thick, 0.2); assert.equal(rt.thickness(), 0.2); rt.undo(); assert.equal(rt.thickness(), 0.12);
  });
});
test("a room that is tapped corner by corner asks when it is closed, and Cancel draws nothing", async () => {
  await tool(PICTURE(), { answers: [null, "10", null] }, async (T, rt) => {
    const was = T.text(); rt.tools = "room"; await T.drag([0, 0], [4.3, 3.7]); assert.equal(T.text(), was); assert.equal(rt.hist.length, 0); assert.match(T.said.at(-1), /^Nothing was drawn/); assert.equal(rt.roomP, null);
    for (const p of [[0, 0], [4.3, 0], [4.3, 3.7], [0, 3.7]]) T.tap(p); rt.closeRoom(); await T.wait(); assert.equal(rt.plan.room.length, 1); const s = insideSize(rt.plan.room[0].p, rt.plan.wallList); near(s.width, 4.2); rt.undo(); assert.equal(T.text(), was);
  });
  await tool(PICTURE(), { answers: [null] }, async (T, rt) => { const was = T.text(); rt.tools = "wall"; await T.drag([0, 0], [4, 0]); assert.equal(T.text(), was); assert.equal(rt.chain, null); });
});
test("Enter in the field answers, as the button does", async () => { await tool(PICTURE(), { answers: ["Enter"] }, async (T, rt) => { rt.tools = "wall"; await T.drag([0, 0], [4, 0]); assert.equal(T.asked.length, 1); assert.equal(rt.plan.wallList[0].t, 0.1); }); });
test("without a picture, with a hidden one and beside the picture nobody is asked, and the grid is the same as before", async () => {
  for (const plan of [normPlan({ v: 1, use: true }), normPlan({ v: 1, use: true, underlay: [{ ...u, isVisible: false }] }), normPlan({ v: 1, use: true, underlay: [{ ...u, x: 50 }] })]) await tool(plan, { scale: 120 }, async (T, rt) => { rt.tools = "room"; await T.drag([0.02, 0.03], [4.33, 3.68]); assert.equal(T.asked.length, 0); assert.deepEqual(rt.plan.room[0].p, [[0, 0], [4.3, 0], [4.3, 3.7], [0, 3.7]]); assert.ok(rt.plan.wallList.every((w) => w.t === 0.15)); });
});
test("the thickness is suggested when the picture shows it", async () => {
  await tool(PICTURE(), { answers: [undefined] }, async (T, rt) => {
    const black = (x, y) => { const X = (x + 0.5 - 300) * 0.01 + 2.15, Z = (y + 0.5 - 250) * 0.01 + 1.85, o = (a, b, m) => X > a[0] - m && X < b[0] + m && Z > a[1] - m && Z < b[1] + m; return o([0, 0], [4.3, 3.7], 0.05) && !o([0, 0], [4.3, 3.7], -0.05); }, data = new Uint8ClampedArray(600 * 500 * 4).fill(255); for (let y = 0; y < 500; y++) for (let x = 0; x < 600; x++) if (black(x, y)) data.fill(10, 4 * (y * 600 + x), 4 * (y * 600 + x) + 3);
    const make = globalThis.document.createElement; globalThis.document.createElement = (t) => (t === "canvas" ? { getContext: () => ({ fillRect() {}, drawImage() {}, getImageData: () => ({ data }) }) } : make(t)); rt.ulImage = () => ({}); rt.tools = "room"; await T.drag([0, 0], [4.3, 3.7]);
    assert.match(T.asked[0].text, /They look 10 cm thick\./); assert.equal(T.asked[0].value, "10"); near(insideSize(rt.plan.room[0].p, rt.plan.wallList).width, 4.2);
  });
});

test("a selected wall is split with the button and with S, and Undo gives exactly the same drawing", async () => {
  const plan = () => HOUSE({ openings: [{ id: "o1", wall: "v1", type: "door", pos: 3, width: 0.9, height: 2.1 }] });
  await tool(plan(), {}, async (T, rt) => {
    const was = T.text(), w = rt.plan.wallList[0]; rt.selected = { type: "wall", id: w.id }; rt.cameWith = { r1: ["v1"] }; assert.match(rt.splitHtml(w), /value="(2\.50|3\.50)"/);   // beside the door in the middle
    await T.press("splitwall", { "#rtsp": "2" }); const two = rt.plan.wallList.filter((x) => x.a[1] === 0 && x.b[1] === 0); assert.deepEqual(two.map((x) => lengthOf(x)), [2, 4]); const o = rt.plan.openings[0]; assert.equal(o.wall, two[1].id); assert.equal(o.pos, 1); assert.deepEqual(rt.cameWith.r1, ["v1", two[1].id]);
    assert.equal(T.said.at(-1), "The wall is split: wall 1 is 2.00 m and wall 2 is 4.00 m."); assert.equal(rt.hist.length, 1); rt.undo(); assert.equal(T.text(), was);
    rt.selected = { type: "wall", id: "v1" }; rt.mark = [4.5, 0.02]; T.key("s"); assert.equal(lengthOf(rt.plan.wallList[0]), 4.5); rt.undo(); assert.equal(T.text(), was);
    rt.selected = { type: "wall", id: "v1" }; for (const [at, said] of [["3", /^Not split: .* is there\. The nearest places are 2\.50 m and 3\.50 m/], ["0.05", /at least 0\.1 m/], ["", /at least 0\.1 m/]]) { await T.press("splitwall", { "#rtsp": at }); assert.match(T.said.at(-1), said); assert.equal(T.text(), was); assert.equal(rt.hist.length, 0); }
    rt.selected = null; T.key("S"); assert.match(T.said.at(-1), /^Select a wall first/); rt.selected = { type: "wall", id: "v1" }; T.key("s", { ctrlKey: true }); assert.equal(T.text(), was);
  });
});
