/* A path on the plot as a line with a width, and the heights chosen and dragged: the counting, and the real drawing tool without a page. */
import test from "node:test";
import assert from "node:assert/strict";
import { Tool } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n + ".js"), { pathOutline, pathOf, PATH } = await load("plot-path"), plot = await load("drawer-plot"), many = await load("drawer-many"), { normPlan, surface } = await load("planbuild"), { planForm, planToStorage } = await load("planbuild-format"), { asNew } = await load("old-words"), { shapesOf } = await load("plot-shape"), { normOutdoor } = await load("planbuild-ground");
const near = (a, b, e = 0.006) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`), at = (p, q) => { near(p[0], q[0]); near(p[1], q[1]); }, area = (p) => Math.abs(surface(p));
const BOX = [[0, 0], [6, 0], [6, 4], [0, 4]], LOT = [[-8, -8], [14, -8], [14, 12], [-8, 12]], c = (p) => p.map((q) => q.slice());
const PLAN = (more) => ({ ...normPlan({ v: 1, use: true, wallList: BOX.map((a, i) => ({ id: "v" + (i + 1), a, b: BOX[(i + 1) % 4], t: 0.2, storey: 0 })), room: [{ id: "r1", nameLabel: "Hall", p: BOX }], openings: [], plot: { p: c(LOT) } }), ...more });
function tool({ touch = false, scale = 30, plan = PLAN(), tools = "tmark" } = {}) {
  const T = new Tool("show-home", (rt) => { rt._plot = plot; rt._many = many; }), { rt } = T; Object.assign(rt, { plan, hist: [], forward: [], krMode: "plot", tools, view: { s: scale, cx: 3, cz: 4 }, ulImage: () => null, ulCorner: () => [] }); T.said.length = 0;
  Object.defineProperty(rt, "finger", { get: () => touch, set() {} });
  T.at = (e, p) => T.page.send(e, rt.toSk(p)); T.tap = (p) => { T.at("pointerdown", p); T.at("pointerup", p); }; T.drag = (a, b) => { T.at("pointerdown", a); T.at("pointermove", [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); T.at("pointermove", b); T.at("pointerup", b); };
  T.key = (key, x = {}) => rt.tangent({ key, preventDefault() {}, stopPropagation() {}, ...x }); T.last = () => T.said.join(" | "); T.go = (v) => T.press(undefined, {}, { kr: "outdoor:" + v }); T.pl = (what, value) => T.field({ ute: what }, value);
  T.back = (was) => { const now = T.text(); rt.undo(); assert.equal(T.text(), was, "Undo gives exactly the same drawing"); rt.doAbout(); assert.equal(T.text(), now); }; return T;
}
const saved = async (plan) => planForm(await asNew(JSON.parse(JSON.stringify(planToStorage(normPlan(JSON.parse(JSON.stringify(plan))))))));

test("the outline of a path has its width all the way, also round a corner, and what is given is not changed", () => {
  const p = [[0, 0], [4, 0], [4, 3]], was = JSON.stringify(p), o = pathOutline(p, 1); assert.equal(JSON.stringify(p), was); assert.equal(o.length, 6); near(area(o), 7);
  for (const q of [[0, -0.5], [0, 0.5], [4.5, -0.5], [3.5, 0.5], [4.5, 3], [3.5, 3]]) assert.ok(o.some((x) => Math.hypot(x[0] - q[0], x[1] - q[1]) < 0.002), String(q)); near(area(pathOutline([[0, 0], [5, 5]], 2)), 2 * Math.hypot(5, 5), 0.02);
  const sharp = pathOutline([[0, 0], [6, 0], [1, 2]], 1); assert.ok(sharp); assert.ok(Math.max(...sharp.map((q) => q[0])) < 6.8, "no long point at a sharp corner");
});
test("a path that turns too sharply for its width, is too short or too wide has no outline", () => {
  for (const [p, w] of [[[[0, 0], [4, 0], [4, 0.4], [0, 0.4]], 1], [[[0, 0], [0, 0]], 1], [[[0, 0]], 1], [[[0, 0], [4, 0]], 0.1], [[[0, 0], [4, 0]], 11], [[[0, 0], [5, 0], [2, 3], [2, -3]], 1], [null, 1]]) assert.equal(pathOutline(p, w), null, JSON.stringify(p));
  assert.ok(pathOutline(Array.from({ length: PATH.points }, (_, i) => [i, Math.sin(i / 3)]), 1).length <= 64);
});
test("a surface whose outline something else has changed is a surface like any other, and so is one with a broken line", () => {
  const way = { p: [[0, 0], [4, 0]], w: 1 }, m = { id: "m1", sort: "gravel", p: pathOutline(way.p, 1), way }; assert.equal(pathOf(m), way); assert.equal(shapesOf({ mark: [m] })[0].closed, false);
  for (const x of [{ ...m, p: m.p.map((q) => [q[0] + 1, q[1]]) }, { ...m, way: { p: "x", w: 1 } }, { ...m, way: { p: [[0, 0], null], w: 1 } }, { ...m, way: {} }, { ...m, way: null }]) { assert.equal(pathOf(x), null); assert.equal(shapesOf({ mark: [x] })[0].closed, true); }
});
for (const touch of [true, false]) test(`${touch ? "by finger" : "by mouse"} a path is dragged piece by piece, finished with its button, and one step back`, () => {
  const T = tool({ touch }), { rt } = T, was = T.text(), cx = rt.view.cx; T.go("mform:path"); T.go("sort:gravel"); T.drag([8, 0], [8, 5]); assert.equal(T.text(), was, "half drawn"); assert.equal(rt.roomP.length, 2); assert.equal(rt.finishKind(), "Finish the line"); assert.match(T.last(), /Point 2/);
  T.drag([8, 5], [12, 5]); assert.equal(rt.roomP.length, 3); assert.equal(rt.view.cx, cx, "the picture stays"); rt.outdoorClose(); const m = rt.plan.mark[0]; assert.equal(m.sort, "gravel"); assert.deepEqual(m.way, { p: [[8, 0], [8, 5], [12, 5]], w: 1.2 }); near(area(m.p), 9 * 1.2); assert.equal(rt.roomP, null); assert.match(T.last(), /Path 1: 9[.,]00 × 1[.,]20 m/); T.back(was); assert.equal(rt.hist.length, 1);
  T.stop();
});
test("a path is also tapped, and finished by tapping the last point again or with Enter. The length so far is said", () => {
  const T = tool(), { rt } = T; T.go("mform:path"); T.pl("pathw:", "2"); T.tap([8, 0]); T.tap([8, 6]); T.at("pointermove", [11, 6]); assert.match(rt.groundMode(), /3[.,]00 m from the previous point/); T.tap([8, 6]); assert.equal(rt.plan.mark[0].way.w, 2); near(area(rt.plan.mark[0].p), 12);
  T.go("mform:path"); rt.mark = [10, 0]; T.key("Enter"); rt.mark = [10, 3]; T.key("Enter"); T.key("Enter"); assert.equal(rt.plan.mark.length, 2); T.said.length = 0; T.pl("pathw:", "20"); assert.match(T.last(), /between 0[.,]3 and 10 metres/); T.stop();
});
test("a point that would turn the path too sharply is refused and said, and a pool is always an area", () => {
  const T = tool(), { rt } = T; T.go("mform:path"); T.pl("pathw:", "2"); T.tap([8, 0]); T.tap([8, 4]); T.tap([8.5, 4]); T.said.length = 0; T.tap([8.5, 0]); assert.ok(rt.roomP.length <= 3); assert.match(T.last(), /turns too sharply for its width/); rt.roomP = null;
  T.go("sort:pool"); assert.equal(rt.markPath(), false); T.drag([8, 0], [11, 5]); assert.equal(rt.plan.mark[0].sort, "pool"); assert.equal(rt.plan.mark[0].p.length, 4); assert.ok(!("way" in rt.plan.mark[0])); T.stop();
});
test("a path is chosen, bent, made wider and moved, and keeps its width", async () => {
  const way = { p: [[9, 0], [9, 6]], w: 1.2 }, T = tool({ tools: "tchoose", plan: PLAN({ mark: [{ id: "m1", sort: "grass", p: c(LOT), depth: 1.4 }, { id: "m2", sort: "tiles", p: pathOutline(way.p, 1.2), depth: 1.4, way }] }) }), { rt } = T, m = () => rt.plan.mark[1], was = T.text();
  T.tap([9.45, 2]); assert.deepEqual([rt.plotPick.kind, rt.plotPick.id], ["mark", "m2"], "also beside its middle"); assert.match(T.last(), /Path 1, 6[.,]00 × 1[.,]20 m/); T.drag([9, 6], [10, 7]); at(m().way.p[1], [10, 7]); assert.deepEqual(m().p, pathOutline(m().way.p, 1.2)); T.back(was);
  const h = plot.html(rt); assert.match(h, /Width of the path \(m\)/); T.pl("wide:m2", "2,5"); assert.equal(m().way.w, 2.5); assert.deepEqual(m().p, pathOutline(m().way.p, 2.5)); T.said.length = 0; T.pl("wide:m2", "0"); assert.match(T.last(), /The width must be between/); assert.equal(m().way.w, 2.5);
  rt.plotPick = { kind: "mark", id: "m2", side: 0 }; T.go("pl:split"); assert.equal(m().way.p.length, 3); assert.equal(rt.plotPick.corner, 1); T.key("ArrowRight", { altKey: true }); assert.ok(pathOf(m())); T.pl("p:m2", "8; 0\n8; 3"); assert.deepEqual(m().way.p, [[8, 0], [8, 3]]); near(area(m().p), 7.5);
  const s = await saved(rt.plan); assert.deepEqual(s.mark[1].way, m().way, "it is a path in the file too"); assert.ok(pathOf(s.mark[1])); assert.deepEqual(normOutdoor(s).mark[1].p, m().p); T.stop();
});
test("a path cannot be bent so that it lies across itself: it is said and the last shape stays", () => {
  const way = { p: [[8, 0], [8, 5], [12, 5]], w: 1.2 }, T = tool({ tools: "tchoose", plan: PLAN({ mark: [{ id: "m1", sort: "tiles", p: pathOutline(way.p, 1.2), depth: 1.4, way }] }) }), { rt } = T; T.tap([8, 5]); T.said.length = 0; T.drag([12, 5], [8.3, 4.5]); assert.match(T.last(), /turn too sharply for its width/); assert.ok(pathOf(rt.plan.mark[0])); T.stop();
});
test("a hedge and a fence are dragged piece by piece too, and what was tapped works as before", () => {
  const T = tool({ tools: "tlinje", touch: true }), { rt } = T; T.go("line:hedge"); T.drag([-8, -8], [14, -8]); T.drag([14, -8], [14, 6]); rt.outdoorClose(); assert.deepEqual(rt.plan.lines[0].p, [[-8, -8], [14, -8], [14, 6]]); T.tap([10, 0]); T.tap([10, 3]); T.tap([10, 3]); assert.equal(rt.plan.lines.length, 2); T.said.length = 0; T.drag([2, 8], [2.7, 8]); assert.equal(rt.roomP.length, 2); T.stop();
});
const HEIGHTS = () => PLAN({ height: [{ x: 10, z: 8, h: 0.5 }, { h: -0.4, p: [[-7, 0], [-4, 0], [-4, 4], [-7, 4]] }, { h: 1, p: [[-7, 9], [5, 9]], line: true }] });
test("heights are chosen by a tap: a point, a level area and a line, with the height beside them", () => {
  const T = tool({ tools: "tchoose", plan: HEIGHTS() }), { rt } = T; T.tap([10, 8]); assert.deepEqual(rt.plotPick, { kind: "height", id: "0" }); assert.match(T.last(), /Height point 1, \+0[.,]50 m/); assert.match(plot.html(rt), /<label for="rtpls-hh-0">[^<]*metres above the house/);
  T.said.length = 0; T.tap([-5, 1]); assert.deepEqual(rt.plotPick, { kind: "height", id: "1" }); assert.match(T.last(), /Level area 1, -?−?0[.,]40 m, 12 m²/); T.said.length = 0; T.tap([0, 9]); assert.deepEqual(rt.plotPick, { kind: "height", id: "2", side: 0 }); assert.match(T.last(), /Height line 1, \+1[.,]00 m, 12[.,]00 m/); T.pl("ghh:2", "1,5"); assert.equal(rt.plan.height[2].h, 1.5); T.stop();
});
test("heights are dragged: the point, a corner and a side of a level area, and each is one step back. Delete takes one away", () => {
  const T = tool({ tools: "tchoose", plan: HEIGHTS() }), { rt } = T; let was = T.text(); T.drag([10, 8], [11, 7]); at([rt.plan.height[0].x, rt.plan.height[0].z], [11, 7]); T.back(was); was = T.text(); T.drag([-4, 4], [-3, 5]); at(rt.plan.height[1].p[2], [-3, 5]); T.back(was); was = T.text(); T.drag([-7, 2], [-7.5, 2]); assert.equal(rt.hist.length, 3); T.back(was);
  rt.plotPick = { kind: "height", id: "1" }; T.key("Delete"); assert.equal(rt.plan.height.length, 2); rt.undo(); assert.equal(rt.plan.height.length, 3); T.stop();
});
test("a height that was just drawn is the one Select begins with, and a level area with the corners of the boundary goes along with it", () => {
  const T = tool({ tools: "thojd" }), { rt } = T; T.tap([9, 9]); assert.deepEqual(rt.plotPick, { kind: "height", id: "0" }); rt.heightChoose("line"); T.drag([8, 0], [8, 4]); rt.outdoorClose(); assert.equal(rt.plan.height[1].line, true); assert.deepEqual(rt.plotPick, { kind: "height", id: "1" });
  rt.plan.height.push({ h: 0.2, p: c(LOT) }); rt.tools = "tchoose"; rt.plotPick = { kind: "plot", id: "plot", side: 1 }; T.go("pl:out"); near(rt.plan.plot.p[1][0], 14.1); assert.deepEqual(rt.plan.height[2].p, rt.plan.plot.p); T.stop();
});
