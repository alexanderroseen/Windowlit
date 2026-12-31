/* Several things under one press in the drawing: the one on top is chosen, the others are buttons with their names, and each of them can be chosen (drawer-under.js). In the real drawing tool without a page. */
import test from "node:test";
import assert from "node:assert/strict";
import { Tool } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n + ".js"), plot = await load("drawer-plot"), many = await load("drawer-many"), U = await load("drawer-under"), { normPlan } = await load("planbuild");
const sq = (x, z, a, b) => [[x, z], [x + a, z], [x + a, z + b], [x, z + b]], BOX = sq(0, 0, 8, 6), wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 });
const HOUSE = () => normPlan({ v: 1, use: true, wallList: [...BOX.map((a, i) => wall("v" + (i + 1), a, BOX[(i + 1) % 4])), wall("mid", [4, 0], [4, 6]), wall("on", [4, 1], [4, 5])], room: [{ id: "a", nameLabel: "Hall", p: sq(0, 0, 4, 6) }, { id: "b", nameLabel: "Study", p: sq(4, 0, 4, 6) }, { id: "c", nameLabel: "Study", p: sq(5, 1, 2, 2) }], openings: [{ id: "d", wall: "v1", type: "door", pos: 2, width: 0.9, height: 2.1 }],
  mark: [{ id: "m1", sort: "grass", p: sq(-4, 8, 14, 8) }, { id: "m2", sort: "gravel", p: sq(0, 9, 5, 5) }], beds: [{ id: "b1", nameLabel: "Roses", p: sq(1, 10, 3, 3), plants: [{ species: "hydrangea", n: 3 }] }], tree: [{ species: "birch", x: 2.5, z: 11.5, h: 6, r: 1, nameLabel: "" }] });
function tool(more = {}) {
  const T = new Tool("show-home", (rt) => { rt._plot = plot; rt._many = many; }), { rt } = T; Object.assign(rt, { plan: HOUSE(), hist: [], forward: [], krMode: null, tools: "choose", view: { s: 40, cx: 4, cz: 6 }, ulImage: () => null, ulCorner: () => [], ...more }); T.said = []; const { modeKey } = rt; rt.modeKey = function (t, ...r) { T.said.push(t); return modeKey.call(this, t, ...r); };
  const at = (p) => rt.toSk(p); T.tap = (p) => { T.page.send("pointerdown", at(p)); T.page.send("pointerup", at(p)); return T; }; T.names = () => [...U.html(rt).matchAll(/aria-pressed="(\w+)">([^<]*)</g)].map(([, on, t]) => (on === "true" ? "*" : "") + t); return T;
}
test("a door in a wall beside a room: all three by name, the door first, and each can be chosen", () => {
  const T = tool(), { rt } = T; T.tap([2, 0.02]); const [door, ...rest] = T.names(); assert.equal(rt.selected.id, "d"); assert.match(door, /^\*/); assert.deepEqual(rest, ["Wall 1", "Hall"]); assert.doesNotMatch(T.said.at(-1), /things lie here/, "nothing is hidden: the wall is seen beside the door");
  U.choose(rt, "wall:v1"); assert.deepEqual(rt.selected, { type: "wall", id: "v1" }); assert.match(T.said.at(-1), /selected/); assert.equal(T.names()[1], "*Wall 1"); U.choose(rt, "room:a"); assert.equal(T.names()[2], "*Hall"); U.choose(rt, "opening:d"); assert.equal(rt.selected.id, "d"); assert.equal(rt.hist.length, 0, "choosing changes nothing"); T.stop();
});
test("a wall drawn on another and a room in a room are told about, and two with one name are told apart", () => {
  const T = tool(), { rt } = T; T.tap([4, 3.5]); assert.match(T.said.at(-1), /things lie here. Choose another under Selected\.$/); assert.ok(T.names().some((t) => /Wall 5$/.test(t)) && T.names().some((t) => /Wall 6$/.test(t)), String(T.names()));
  T.tap([6, 2]); assert.match(T.said.at(-1), /2 things lie here/); assert.deepEqual(T.names(), ["*Study, 4 m²", "Study, 24 m²"]); U.choose(rt, "room:b"); assert.equal(rt.selected.id, "b"); T.stop();
});
test("where walls only meet, and where one thing lies, nothing is said", () => {
  const T = tool(); T.tap([4, 0.05]); assert.doesNotMatch(T.said.at(-1), /things lie here/); T.tap([7.5, 5.5]); assert.deepEqual(T.names(), []); assert.equal(T.rt.selected.id, "b"); T.tap([-3, -3]); assert.deepEqual(T.names(), []); T.stop();
});
test("the buttons go when something else is chosen in the list, when it is gone, and while several walls are picked", () => {
  const T = tool(), { rt } = T; T.tap([2, 0.02]); rt.selected = { type: "room", id: "b" }; assert.equal(U.html(rt), ""); rt.selected = { type: "opening", id: "d" }; assert.equal(T.names().length, 3); rt.plan.openings = []; assert.equal(U.html(rt), ""); rt.selected = { type: "wall", id: "v1" }; assert.equal(T.names().length, 2); rt.many = new Set(); assert.equal(U.html(rt), ""); T.stop();
});
test("on the plot: the tree, the bed, the gravel and the lawn under one press, by name, and the lawn can be chosen", () => {
  const T = tool({ krMode: "plot", tools: "tchoose", view: { s: 30, cx: 3, cz: 9 } }), { rt } = T; T.tap([2.5, 11.5]); assert.equal(rt.plotPick.kind, "tree"); const names = T.names(); assert.equal(names.length, 4); assert.deepEqual(names.slice(1), ["Roses", "Ground surface 2", "Ground surface 1"]); assert.match(T.said.at(-1), /4 things lie here/);
  U.choose(rt, "mark:m1"); assert.deepEqual(rt.plotPick, { kind: "mark", id: "m1" }); assert.match(T.said.at(-1), /Ground surface 1/); assert.match(plot.html(rt), /data-under="tree:0" aria-pressed="false"/); T.tap([9, 15]); assert.deepEqual(T.names(), []); T.stop();
});
test("a name cannot put anything into the page", () => { const T = tool(), { rt } = T; rt.plan.room[0].nameLabel = '<img src=x onerror="1">'; T.tap([2, 0.02]); assert.doesNotMatch(U.html(rt), /<img/); T.stop(); });
