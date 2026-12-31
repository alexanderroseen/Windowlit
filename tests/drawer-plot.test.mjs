/* Choosing and dragging what is drawn on the plot, in the real drawing tool without a page: by finger, by mouse, by keyboard, in the fields, and undone. */
import test from "node:test";
import assert from "node:assert/strict";
import { Tool } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n + ".js"), plot = await load("drawer-plot"), many = await load("drawer-many"), { normPlan } = await load("planbuild"), { planForm, planToStorage } = await load("planbuild-format"), { asNew } = await load("old-words");
const near = (a, b, e = 0.006, what = "") => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b} ${what}`), at = (p, q) => { near(p[0], q[0], 0.006, `at ${q}`); near(p[1], q[1], 0.006, `at ${q}`); };
const BOX = [[0, 0], [6, 0], [6, 4], [0, 4]], LOT = [[-8, -8], [14, -8], [14, 12], [-8, 12]], wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), c = (p) => p.map((q) => q.slice());
const PLOT = () => normPlan({ v: 1, use: true, wallList: BOX.map((a, i) => wall("v" + (i + 1), a, BOX[(i + 1) % 4])), room: [{ id: "r1", nameLabel: "Hall", p: BOX }], openings: [],
  plot: { p: c(LOT) }, mark: [{ id: "m1", sort: "grass", p: c(LOT), depth: 1.4 }], deck: [{ id: "d1", p: [[1, 4], [5, 4], [5, 7], [1, 7]], h: 0.3, railing: "auto", stairs: { edge: 2, pos: 1, width: 1.2 } }],
  lines: [{ id: "l1", sort: "hedge", p: [[14, -8], [14, 12]], h: 1.2, ent: null }], beds: [{ id: "b1", nameLabel: "", p: [[8, 1], [11, 1], [11, 3], [8, 3]], plants: [{ species: "hydrangea", n: 3 }] }], tree: [{ species: "birch", x: 10, z: 8, h: 6, r: 1, nameLabel: "", ent: null }] });
function tool({ touch = false, scale = 30, plan = PLOT() } = {}) {
  const T = new Tool("show-home", (rt) => { rt._plot = plot; rt._many = many; }), { rt } = T; Object.assign(rt, { plan, hist: [], forward: [], krMode: "plot", tools: "tchoose", view: { s: scale, cx: 3, cz: 2 }, ulImage: () => null, ulCorner: () => [] }); T.said.length = 0; const px = (p) => rt.toSk(p), type = touch ? "touch" : "mouse";
  Object.defineProperty(rt, "finger", { get: () => touch, set() {} });
  T.at = (e, p) => T.page.send(e, px(p)); T.tap = (p) => { T.at("pointerdown", p); T.at("pointerup", p); }; T.drag = (a, b, end = "pointerup") => { T.at("pointerdown", a); T.at("pointermove", [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); T.at("pointermove", b); T.at(end, b); };
  T.key = (key, x = {}) => { let stopped = 0; rt.tangent({ key, preventDefault() {}, stopPropagation() { stopped++; }, ...x }); return stopped; }; T.last = () => T.said.join(" | "); T.type = type; T.deck = () => rt.plan.deck[0];
  T.back = (was, n) => { assert.equal(rt.hist.length, n + 1, "one step"); const now = T.text(); rt.undo(); assert.equal(T.text(), was, "Undo gives exactly the same drawing"); rt.doAbout(); assert.equal(T.text(), now, "and Redo the one after"); }; T.pl = (what, value) => T.field({ ute: "pl:" + what }, value); T.go = (what) => T.press(undefined, {}, { kr: "outdoor:pl:" + what }); return T;
}
test("a tap chooses: the tree, the hedge, the boundary before the lawn, the smallest surface, and nothing outside", () => {
  const T = tool(), { rt } = T, pick = (p) => { T.tap(p); return rt.plotPick; }; assert.deepEqual(pick([10, 8]), { kind: "tree", id: "0" }); assert.deepEqual(pick([3, 5.5]), { kind: "deck", id: "d1" }); assert.match(T.last(), /Deck 1, 12 m²/); assert.deepEqual(pick([9.5, 2]), { kind: "beds", id: "b1" }); assert.deepEqual(pick([14, 1]), { kind: "lines", id: "l1", side: 0 });
  assert.deepEqual(pick([-8, 1]), { kind: "plot", id: "plot", side: 3 }); assert.deepEqual(pick([-5, 1]).kind, rt.plotPick.kind); T.key("Escape"); assert.equal(rt.plotPick, null); assert.ok(["mark", "plot"].includes(pick([-5, -5]).kind)); T.key("Escape"); assert.equal(pick([-13, 2]), null); assert.match(T.last(), /Nothing selected/); assert.equal(rt.hist.length, 0); T.stop();
});
for (const scale of [20, 30, 60, 120]) test(`by mouse at ${scale} pixels a metre a side of the deck goes out at once: even measures from the house, the stairs stay, one step back`, () => {
  const T = tool({ scale }), { rt } = T, was = T.text(); rt.view.cz = 6; T.drag([2, 7], [2, 8.53]); const d = T.deck(); at(d.p[2], [5, 8.5]); at(d.p[3], [1, 8.5]); assert.deepEqual(rt.plotPick, { kind: "deck", id: "d1", side: 2 }); assert.match(T.last(), /Deck 1, 18 m²\. Side 3: 4[.,]00 m/); near(d.stairs.pos, 1); T.back(was, 0);
  assert.deepEqual(rt.plotPick, { kind: "deck", id: "d1", side: 2 }, "it is still chosen"); T.stop();
});
test("by finger only what is chosen can be dragged, else the picture moves. A drag that is taken away leaves nothing half done", () => {
  const T = tool({ touch: true }), { rt } = T, was = T.text(), cx = rt.view.cx; T.drag([5, 5.5], [7, 5.5]); assert.equal(T.text(), was); assert.notEqual(rt.view.cx, cx); rt.view.cx = 3; T.tap([3, 5.5]); T.drag([5, 5], [6.02, 5]); at(T.deck().p[1], [6, 4]); at(T.deck().p[2], [6, 7]); T.back(was, 0); rt.undo();
  T.drag([5, 5], [6, 5], "pointercancel"); assert.equal(T.text(), was); assert.equal(rt.hist.length, 0); T.at("pointerdown", [5, 5]); T.at("pointermove", [6, 5]); T.at("pointermove", [5, 5]); T.at("pointerup", [5, 5]); assert.equal(T.text(), was, "back where it was"); assert.equal(rt.hist.length, 0); T.stop();
});
test("how far it is to the boundary and the house is said while something is dragged", () => {
  const T = tool(), { rt } = T; T.tap([9.5, 2]); assert.match(T.last(), /To the boundary: 3[.,]00 m · To the house: 1[.,]90 m/); T.said.length = 0; T.drag([11, 2], [12, 2]); assert.match(T.last(), /To the boundary: 2[.,]00 m/); T.drag([12, 2], [15, 2]); assert.match(T.last(), /Reaches 1[.,]00 m outside the boundary/); assert.match(plot.html(rt), /id="rtpl-near"/); T.stop();
});
test("a hedge on the boundary is moved inside with a button, once, and still goes along with the boundary", () => {
  const T = tool(), { rt } = T, was = T.text(); T.tap([14, 1]); assert.match(plot.html(rt), /rtpl-inside/); T.go("inside"); assert.deepEqual(rt.plan.lines[0].p, [[13.7, -8], [13.7, 12]]); assert.ok(!/rtpl-inside/.test(plot.html(rt))); T.back(was, 0);
  T.tap([-8, 1]); T.drag([-8, 1], [-9, 1]); T.tap([14, -2]); assert.equal(rt.plotPick.kind, "plot"); T.drag([14, -2], [15, -2]); assert.deepEqual(rt.plan.lines[0].p, [[14.7, -8], [14.7, 12]]); T.stop();
});
test("two decks that lie against each other are made one with a button, and it can be undone", () => {
  const plan = PLOT(); plan.deck.push({ id: "d2", p: [[5, 4], [8, 4], [8, 7], [5, 7]], h: 0.3, railing: "auto", stairs: null }, { id: "d3", p: [[1, 7], [5, 7], [5, 9], [1, 9]], h: 0.6, railing: "auto", stairs: null });
  const T = tool({ plan }), { rt } = T, was = T.text(); T.tap([3, 5.5]); assert.match(plot.html(rt), /Join with Deck 2/); assert.ok(!/Join with Deck 3/.test(plot.html(rt)), "another height"); T.go("join-d2"); assert.deepEqual(rt.plan.deck.map((d) => d.id), ["d1", "d3"]); assert.equal(T.deck().p.length, 4); assert.match(T.last(), /Deck 1 and Deck 2 are one deck, 21[.,]0 m²|one deck, 21/); T.back(was, 0); T.stop();
});
test("a corner goes where the finger goes and in line with other corners, with both its sides over the enlarged picture", () => {
  const T = tool({ scale: 60, touch: true }), { rt } = T; rt.view.cz = 5; rt.view.cx = 6; T.tap([3, 5.5]); T.at("pointerdown", [5, 7]); T.at("pointermove", [5.5, 7.5]); T.at("pointermove", [6.04, 7.98]); assert.equal(rt.lens, true); assert.match(plot.lensText(rt), /^\d[.,]\d\d m · \d[.,]\d\d m$/); T.at("pointerup", [6.04, 7.98]); const q = T.deck().p[2]; near(q[0], 6, 0.006, "in line with the house"); assert.equal(rt.lens, null); assert.match(T.last(), /Corner 3: /); T.stop();
  const M = tool(), was = M.text(); M.drag([11, 3], [11.52, 3.48]); at(M.rt.plan.beds[0].p[2], [11.5, 3.5]); M.back(was, 0); M.stop();
});
test("what cannot be is said, and the last shape that could be stays", () => { const T = tool({ scale: 60 }), { rt } = T; rt.view.cz = 6; T.at("pointerdown", [2, 7]); T.at("pointermove", [2, 5]); T.at("pointermove", [2, 3]); T.at("pointerup", [2, 3]); at(T.deck().p[2], [5, 5]); assert.match(T.last(), /It stops here: a side would be shorter than 0.1 m/); assert.equal(rt.hist.length, 1); T.stop(); });
test("the boundary takes the lawn and the hedge along, and not the bed, the deck or the tree", async () => {
  const T = tool(), { rt } = T, was = T.text(); T.pl("pick", "plot.plot"); T.pl("part", "s1"); await T.go("out"); const p = rt.plan; at(p.plot.p[1], [14.1, -8]); assert.deepEqual(p.mark[0].p, p.plot.p); at(p.lines[0].p[0], [14.1, -8]); at(p.lines[0].p[1], [14.1, 12]); T.back(was, 0); rt.undo(); assert.equal(T.text(), was);
  T.pl("part", "s1"); await T.go("split"); assert.equal(p.plot.p.length, 5); assert.equal(p.mark[0].p.length, 5); assert.equal(p.lines[0].p.length, 3); assert.equal(rt.plotPick.corner, 2); await T.go("drop"); assert.equal(p.plot.p.length, 4); assert.equal(p.lines[0].p.length, 2); const other = PLOT(); assert.deepEqual([p.beds[0].p, p.tree[0].x], [other.beds[0].p, other.tree[0].x]); T.stop();
});
test("the whole of it: the round handle, the tree itself, and what a deck has with it goes along", () => {
  const T = tool({ scale: 60 }), { rt } = T; rt.view.cz = 6; T.tap([3, 6]); const stairs = JSON.stringify(T.deck().stairs), was = T.text(); T.drag([3, 5.5], [3.5, 6.28]); assert.equal(rt.hist.length, 1, "the handle is in the middle"); near(T.deck().p[1][1], 4.8); near(T.deck().p[1][0], 5.5, 0.1); assert.equal(JSON.stringify(T.deck().stairs), stairs); T.back(was, 0);
  const M = tool(); M.drag([10, 8], [11.03, 8.52]); near(M.rt.plan.tree[0].x, 11, 0.011); near(M.rt.plan.tree[0].z, 8.5, 0.011); M.stop(); T.stop();
});
test("by keyboard: Enter chooses, Alt and the arrows move, S puts in a corner, Delete takes away, Escape lets go and does not close the window", () => {
  const T = tool(), { rt } = T; rt.mark = [3, 5.5]; T.key("Enter"); assert.equal(rt.plotPick.kind, "deck"); T.key("ArrowRight", { altKey: true }); at(T.deck().p[0], [1.1, 4]); T.pl("part", "s2"); T.key("ArrowDown", { altKey: true, shiftKey: true }); assert.ok(T.deck().p[2][1] > 7.05); T.said.length = 0; T.key("ArrowLeft", { altKey: true }); assert.match(T.last(), /moves the other way/); T.key("s"); assert.equal(T.deck().p.length, 5); assert.equal(rt.plotPick.corner, 3);
  T.key("Delete"); assert.equal(T.deck().p.length, 4); T.key("Delete"); assert.equal(rt.plan.deck.length, 0); assert.match(T.last(), /Deck 1 removed/); while (rt.hist.length) rt.undo(); assert.deepEqual(T.deck().p, PLOT().deck[0].p); assert.equal(T.key("Escape"), 0, "nothing chosen: the window can close"); rt.plotPick = { kind: "deck", id: "d1" }; assert.equal(T.key("Escape"), 1); T.key("8"); assert.equal(rt.tools, "tchoose"); T.stop();
});
test("in the fields: a length for the deck, the boundary and a line, a length that cannot be, and a field for everything that is said", async () => {
  const T = tool(), { rt } = T; T.pl("pick", "deck.d1"); T.pl("part", "s1"); T.pl("len", "3,5"); near(T.deck().p[2][1] - T.deck().p[1][1], 3.6, 0.006, "from the face of the house"); near(T.deck().stairs.pos, 1); T.said.length = 0; T.pl("len", "500"); assert.match(T.last(), /between 0\.1 and 100 metres/); T.pl("pick", "plot.plot"); T.pl("part", "s0"); T.pl("len", "25"); near(rt.plan.plot.p[1][0], 17); assert.deepEqual(rt.plan.mark[0].p, rt.plan.plot.p); T.pl("pick", "lines.l1"); T.pl("part", "s0"); T.pl("len", "10"); near(rt.plan.lines[0].p[1][1], 2);
  for (const [pick, part] of [["", ""], ["deck.d1", "s1"], ["lines.l1", "s0"], ["plot.plot", "c1"], ["tree.0", ""]]) { T.pl("pick", pick); if (part) T.pl("part", part); const h = plot.html(rt), ids = [...h.matchAll(/<(?:input|select) id="([^"]+)"/g)].map((m) => m[1]); assert.ok(ids.length); for (const id of ids) assert.ok(h.includes(`<label for="${id}">`), id); }
  const s = planForm(await asNew(JSON.parse(JSON.stringify(planToStorage(normPlan(JSON.parse(JSON.stringify(rt.plan)))))))); assert.deepEqual([s.plot.p, s.deck[0].p, s.lines[0].p], [rt.plan.plot.p, T.deck().p, rt.plan.lines[0].p]); T.stop();
});
test("what is drawn can be chosen at once when the step is opened, and an empty plot begins with the boundary. A drag does not begin in another tool", () => {
  const T = tool(), { rt } = T; rt.tools = "wall"; rt.outdoorSwap(true); assert.equal(rt.tools, "tchoose"); rt.outdoorSwap(false); assert.equal(rt.tools, "wall"); for (const k of ["plot", "mark", "deck", "lines", "beds", "tree"]) delete rt.plan[k]; rt.outdoorSwap(true); assert.equal(rt.tools, "tgrans"); const M = tool(), was = M.text(); M.rt.tools = "tmark"; M.drag([2, 7], [2, 8.5]); assert.equal(M.text(), was); M.stop(); T.stop();
});
// ---- drag out a rectangle
const empty = (more) => { const p = PLOT(); Object.assign(p, { mark: [], deck: [], beds: [], lines: [], tree: [] }, more); delete p.plot; return p; }, opt = (tools, o) => { const T = tool({ plan: empty(), ...o }); T.rt.tools = tools; T.rt.view.cz = 4; return T; };
for (const touch of [true, false]) test(`${touch ? "by finger" : "by mouse"} one drag is a plot boundary, a surface, a deck or a flowerbed, and one step back`, () => {
  for (const [tools, kind, a, b] of [["tgrans", "plot", [-6, -4], [12, 11]], ["tmark", "mark", [8, 1], [11, 5]], ["tdack", "deck", [1, 4], [5, 7.1]], ["tbed", "beds", [11, 9], [8, 8.6]]]) {
    const T = opt(tools, { touch }), { rt } = T, was = T.text(), cx = rt.view.cx; T.drag(a, b); const x = kind === "plot" ? rt.plan.plot : rt.plan[kind][0]; assert.ok(x, tools); assert.equal(x.p.length, 4); at(x.p[0], a); at(x.p[2], b); assert.equal(rt.view.cx, cx); assert.equal(rt.roomP, null); assert.equal(rt.pull, null); assert.equal(rt.lens, null); T.back(was, 0); T.stop();
  }
});
test("while it is dragged out the measures are shown: straight ones, and for a deck from the outside of the house", () => {
  const T = opt("tmark", { touch: true }), { rt } = T; T.at("pointerdown", [8, 1]); T.at("pointermove", [9, 3]); T.at("pointermove", [11, 5]); assert.deepEqual(rt.boxInside(), { width: 3, depth: 4 }); assert.equal(rt.lens, true); assert.match(rt.groundMode(), /^3[.,]00 × 4[.,]00 m, 12 m²\./); T.at("pointercancel", [11, 5]); assert.equal(rt.plan.mark.length, 0); assert.equal(rt.hist.length, 0);
  rt.tools = "tdack"; T.at("pointerdown", [1, 4]); T.at("pointermove", [3, 6]); T.at("pointermove", [5, 7.1]); const box = rt.boxInside(); near(box.width, 4); near(box.depth, 3); T.at("pointerup", [5, 7.1]); assert.equal(rt.deckLength(rt.plan.deck[0], 1), 3); T.stop();
});
test("a drag begins and ends on the corners that are there, and a small slip is a tap", () => {
  const T = opt("tmark", { scale: 60 }), { rt } = T; rt.view.cx = 9; T.drag([8, 1], [11, 5]); T.drag([11.12, 0.9], [13, 4.9]); at(rt.plan.mark[1].p[0], [11, 1]); T.drag([8, 7], [8.1, 7.1]); assert.equal(rt.plan.mark.length, 2); assert.equal(rt.roomP.length, 1); const cx = rt.view.cx; T.drag([9, 7], [10, 8]); assert.equal(rt.plan.mark.length, 2, "an area that is half drawn goes on corner by corner"); assert.notEqual(rt.view.cx, cx); T.stop();
});
test("a boundary that is there is never drawn over by a drag, and what is too narrow is said", () => {
  const T = opt("tgrans", { touch: true }), { rt } = T; T.drag([-6, -4], [12, 11]); const was = T.text(), cx = rt.view.cx; T.drag([0, 8], [3, 10]); assert.equal(T.text(), was); assert.notEqual(rt.view.cx, cx, "the picture moves"); rt.view.cx = cx;
  rt.tools = "tbed"; T.drag([8, 8], [11, 8.1]); assert.equal((rt.plan.beds || []).length, 0); assert.match(T.last(), /Each side is at least 0\.2 m/); assert.equal(rt.hist.length, 1); T.stop();
});
test("the step opens with room for a boundary round the house, unless the view was moved, and Select begins with what was drawn last", () => {
  const T = opt("tgrans"), { rt } = T, out = () => [rt.toSk([-7.9, -7.9]), rt.toSk([13.9, 11.9])].every(([x, y]) => x >= 0 && y >= 0 && x <= rt.size().w && y <= rt.size().h); rt.krMode = ""; rt.tools = "wall"; rt.adapt(); const house = { ...rt.view }; assert.equal(out(), false); rt.krSwap("plot"); assert.equal(rt.tools, "tgrans"); assert.equal(out(), true); rt.krSwap(""); assert.deepEqual(rt.view, house);
  rt.view.s = 77; rt.krSwap("plot"); assert.equal(rt.view.s, 77, "a view of one's own stays"); rt.adapt(); T.drag([-6, -4], [12, 11]); rt.tools = "tbed"; T.drag([8, 7], [11, 9]); rt.tools = "tchoose"; assert.equal(plot.chosen(rt).s.kind, "beds"); rt.undo(); assert.equal(plot.chosen(rt), null, "it is gone, and nothing is chosen"); T.stop();
});
test("what a deck and a surface have is in the panel while they are selected, with ids of its own, and is changed there", () => {
  const T = tool(), { rt } = T, side = () => { const el = {}; rt.outdoorPanel(el); return el.innerHTML; }; T.tap([3, 5.5]);
  let s = side(); for (const id of ["rtplsh-d1", "rtplsr-d1", "rtplst-d1", "rtplsc-d1", "rtuh-d1"]) assert.equal(s.split(`id="${id}"`).length, 2, id); assert.ok(s.indexOf('id="rtplsh-d1"') < s.indexOf("Everything on the plot")); assert.ok(!s.includes('id="rtu-area"'), "the area belongs to the boundary");
  const ids = [...s.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]); assert.equal(new Set(ids).size, ids.length, "no id twice");
  T.field({ ute: "railing:d1" }, "none"); assert.equal(T.deck().railing, "none"); rt.plotPick = { kind: "mark", id: "m1" }; s = side(); assert.ok(s.indexOf('id="rtplsc-m1"') > 0 && !s.includes('id="rtplsh-d1"'));
  rt.tools = "tmark"; s = side(); assert.ok(s.includes('outdoor:sort:gravel"') && !s.includes('outdoor:sort:flowerbed"'), "beds have a tool of their own"); T.stop();
});
