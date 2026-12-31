/* Heights at the ends of a wall, holes in a floor and windows high up, in the real drawing tool without a page: by finger, by keyboard and in the fields, and undone. The house they give is measured in wall-top.test.mjs, floor-holes.test.mjs and roof-window.test.mjs. */
import test from "node:test";
import assert from "node:assert/strict";
import { Tool } from "./drawing-promises.mjs";
import { ready } from "./drawing-round-changes.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n + ".js"), tops = await load("drawer-tops"), holes = await load("drawer-holes"), { normPlan } = await load("planbuild"), { planForm, planToStorage } = await load("planbuild-format"), { asNew } = await load("old-words"), { leanIn } = await load("wall-top"), { difference } = await load("plan-diff"), { cut: cutWall } = await load("round-wall"), { carryFloors } = await load("surface-fields");
const BOX = [[0, 0], [6, 0], [6, 4], [0, 4]], near = (a, b, e = 0.001, what = "") => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b} ${what}`);
const walls = (s = 0) => BOX.map((a, i) => ({ id: `${s ? "u" : "v"}${i + 1}`, a, b: BOX[(i + 1) % 4], t: 0.2, storey: s }));
const HOUSE = (more = {}) => normPlan({ v: 1, use: true, roof: "flat", wallList: walls(), room: [{ id: "r1", nameLabel: "Hall", noArea: true, p: BOX }], openings: [], ...more });
const TWO = (more = {}) => normPlan({ v: 1, use: true, roof: "flat", storeys: 2, wallList: [...walls(), ...walls(1)], room: [{ id: "r1", nameLabel: "Hall", noArea: true, p: BOX }, { id: "r2", nameLabel: "Landing", noArea: true, storey: 1, p: BOX }], openings: [], ...more });
function tool(plan, storey = 0) {
  const T = new Tool("show-home", ready), { rt } = T; Object.assign(rt, { plan, kr: "k1", hist: [], forward: [], view: { s: 60, cx: 3, cz: 2 }, ulImage: () => null, ulCorner: () => [], storey, _tops: tops, _holes: holes }); rt.saveLinks(); T.said.length = 0; rt.tallySuggestion(); rt.thickness = () => 0.2; const px = (p) => rt.toSk(p);
  T.tap = (p) => { for (const e of ["pointermove", "pointerdown", "pointerup"]) T.page.send(e, px(p)); }; T.wall = (id) => rt.plan.wallList.find((w) => w.id === id); T.room = (id) => rt.plan.room.find((r) => r.id === id); T.pick = (type, id) => { rt.tools = "choose"; rt.many = null; rt.selected = { type, id }; }; T.last = () => T.said.join(" | ");
  T.back = (was) => { const now = T.text(); rt.undo(); assert.equal(T.text(), was, "Undo gives exactly the same drawing"); rt.doAbout(); assert.equal(T.text(), now, "and Redo the one after"); }; return T;
}
/** A panel: a label for every field, a name for every button, buttons and fields in the classes that are 44 px high, and one column on a phone. */
function panel(html) {
  const ids = [...html.matchAll(/<(?:input|select|textarea) id="([^"]+)"/g)].map((m) => m[1]); for (const id of ids) assert.ok(html.includes(`<label for="${id}">`), id); for (const [, x] of html.matchAll(/aria-describedby="([^"]+)"/g)) assert.ok(html.includes(`id="${x}"`), x);
  assert.ok([...html.matchAll(/<button [^>]*>/g)].every((m) => /class="rtk"/.test(m[0]) && / id="/.test(m[0])), "buttons of the tool"); assert.doesNotMatch(html, /undefined|NaN|style=/); return ids;
}
const saved = async (plan) => planForm(await asNew(JSON.parse(JSON.stringify(planToStorage(normPlan(JSON.parse(JSON.stringify(plan))))))));

test("two heights are written on a wall: the corners it shares get the same, the ceiling follows, and Undo gives exactly the same drawing", async () => {
  const T = tool(HOUSE()), { rt } = T, was = T.text(); T.pick("wall", "v2"); assert.deepEqual(panel(tops.html(rt, T.wall("v2"))), ["rttp0", "rttp1"]);
  T.field({ tps: "1" }, "3,6"); assert.deepEqual(T.wall("v2").tops, [2.4, 3.6]); assert.match(T.last(), /Wall 2: 2[.,]40 m high at one end and 3[.,]60 m at the other/); assert.equal(rt.hist.length, 1); T.back(was);
  T.pick("wall", "v3"); T.field({ tps: "0" }, "3.6"); T.field({ tps: "1" }, 3.6); T.pick("wall", "v4"); T.field({ tps: "0" }, 3.6); const lean = leanIn(rt.plan); near(lean.top(T.wall("v2"), 2), 3); near(lean.top(T.wall("v1"), 3), 2.4); near(lean.top(T.wall("v3"), 3), 3.6);
  T.said.length = 0; T.pick("wall", "v3"); T.field({ tps: "0" }, 3); assert.deepEqual(T.wall("v2").tops, [2.4, 3], "the corner is one place"); assert.match(T.last(), /Walls that meet it there got the same height: 1/);
  assert.match(tops.html(rt, T.wall("v3")), /The ceiling in Hall goes from 2[.,]40 to 3[.,]60 m/); const s = (await saved(rt.plan)); assert.deepEqual(s.wallList.map((w) => w.tops), rt.plan.wallList.map((w) => w.tops)); T.stop();
});
test("the same height again takes the field away, an empty field is the ceiling height, and what cannot be is said", async () => {
  const T = tool(HOUSE()), { rt } = T, was = T.text(); T.pick("wall", "v1"); T.field({ tps: "0" }, 3); assert.ok(T.wall("v1").tops); T.field({ tps: "0" }, ""); assert.equal("tops" in T.wall("v1"), false); assert.equal(T.text(), was);
  T.field({ tps: "1" }, 3); await T.press(undefined, {}, { tps: "flat" }); assert.equal(T.text(), was); const n = rt.hist.length; for (const v of [0.2, 9, "abc"]) { T.said.length = 0; T.field({ tps: "0" }, v); assert.match(T.last(), /The height must be between 0[.,]5 and 8 metres/); } assert.equal(T.text(), was); assert.equal(rt.hist.length, n); T.stop();
});
test("under a sloping roof and under another floor there are no fields, but the reason; heights that are there are kept", async () => {
  const T = tool(HOUSE({ roof: "gableRoof" })), { rt } = T; assert.match(tops.html(rt, T.wall("v1")), /The roof decides how high the walls are/); assert.doesNotMatch(tops.html(rt, T.wall("v1")), /rttp0/); T.stop();
  const U = tool(TWO()); assert.match(tops.html(U.rt, U.wall("v1")), /There is a floor above this wall/); assert.match(tops.html(U.rt, U.wall("u1")), /rttp0/); U.stop();
  const P = HOUSE(); P.wallList[1].tops = [2.4, 3.6]; P.roof = "gableRoof"; const V = tool(P); const h = tops.html(V.rt, V.wall("v2")); assert.match(h, /The heights are kept, but they do not count now/); assert.match(h, /rttp-flat/); assert.deepEqual((await saved(V.rt.plan)).wallList[1].tops, [2.4, 3.6]); V.stop();
});
test("a window follows the wall: how high it can go is said, and so is it when the wall gets lower under it", async () => {
  const P = HOUSE({ openings: [{ id: "o1", wall: "v3", type: "windowPane", pos: 3, width: 1, height: 1, sill: 1 }] }); for (const [i, t] of [[1, [2.4, 4]], [2, [4, 4]], [3, [4, 2.4]]]) P.wallList[i].tops = t; const T = tool(P), { rt } = T, o = () => rt.plan.openings[0];
  T.pick("opening", "o1"); assert.match(rt.reachText(o(), T.wall("v3")), /The top of the wall leans\. Here a window can reach 3[.,]9\d m/); T.field({ ov: "sill" }, 2.7); near(o().sill, 2.7); near(o().height, 1);
  T.said.length = 0; T.pick("wall", "v3"); T.field({ tps: "0" }, 2.6); T.field({ tps: "1" }, 2.6); assert.match(T.last(), /The wall is lower now where a door or window sits, so it was moved down or made lower\. Undo brings it back/); assert.ok(o().sill + o().height <= 2.56); rt.undo(); rt.undo(); near(o().sill, 2.7); T.stop();
});
test("in a gable a window stays where it is written, and is told when it cannot", async () => {
  const T = tool(HOUSE({ roof: "gableRoof", roofPitch: 40, ridge: "x", openings: [{ id: "o1", wall: "v2", type: "windowPane", pos: 2, width: 0.8, height: 0.6, sill: 1 }] })), { rt } = T, o = () => rt.plan.openings[0]; T.pick("opening", "o1"); assert.match(rt.reachText(o(), T.wall("v2")), /The wall goes on up to the roof/);
  T.field({ ov: "sill" }, 2.6); near(o().sill, 2.6); near(o().height, 0.6); assert.doesNotMatch(T.last(), /moved down|adjusted/); T.said.length = 0; T.field({ ov: "pos" }, 0.6); assert.ok(o().sill < 2); assert.match(T.last(), /The roof is lower there, so it was moved down or made lower/);
  rt.undo(); near(o().sill, 2.6); const start = { pos: o().pos, height: o().height, sill: o().sill }; rt.before(); assert.ok(rt.rvAssign(o(), "pos", 0.7, start)); assert.ok(o().sill < 2); assert.match(rt.rvLower(o(), "pos", start), /The wall is lower there/); assert.ok(rt.rvAssign(o(), "pos", 1.9, start)); near(o().sill, 2.6, 0.001, "pulled back it is where it was"); assert.equal(rt.rvLower(o(), "pos", start), "");
  const was = T.text(), n = rt.hist.length, px = (p) => rt.toSk(p); T.said.length = 0; T.pick("opening", "o1"); T.page.send("pointerdown", px([6, o().pos])); for (const z of [1.5, 1, 0.6]) T.page.send("pointermove", px([6, z])); T.page.send("pointerup", px([6, 0.6])); near(o().pos, 0.6, 0.06, "pulled in the drawing"); assert.ok(o().sill < 2); assert.match(T.last(), /The wall is lower now where a door or window sits/); assert.equal(rt.hist.length, n + 1); rt.undo(); assert.equal(T.text(), was); T.stop();
});
test("a hole by the keyboard: its size, a button, its corners, and away again", async () => {
  const T = tool(TWO(), 1), { rt } = T, was = T.text(); T.pick("room", "r2"); assert.deepEqual(panel(holes.html(rt, T.room("r2"))), ["rthl-w", "rthl-d"]); assert.equal(holes.html(rt, T.room("r1")), "", "nothing to make a hole down to");
  await T.press(undefined, { "#rthl-w": "2", "#rthl-d": "1,5" }, { hol: "middle" }); assert.deepEqual(T.room("r2").holes, [{ p: [[2, 1.25], [4, 1.25], [4, 2.75], [2, 2.75]] }]); assert.match(T.last(), /Landing has a hole in the floor, 3[.,]00 m²/); T.back(was); near(rt.m2Room(T.room("r2")), 5.8 * 3.8 - 3, 0.001);
  assert.deepEqual(panel(holes.html(rt, T.room("r2"))), ["rthl0h", "rthl-w", "rthl-d"]); T.field({ hol: "0" }, "1; 1\n3; 1\n3; 3\n1; 3"); assert.deepEqual(T.room("r2").holes[0].p, [[1, 1], [3, 1], [3, 3], [1, 3]]); const now = T.text(); T.field({ hol: "0" }, "1; 1\n3"); assert.equal(T.text(), now); assert.match(T.last(), /The corners could not be read/);
  T.said.length = 0; T.field({ hol: "0" }, "5; 1\n8; 1\n8; 3\n5; 3"); assert.match(T.last(), /A part of the hole is outside the room/); assert.match(holes.html(rt, T.room("r2")), /⚠ A part of the hole is outside/); assert.deepEqual((await saved(rt.plan)).room[1].holes, T.room("r2").holes);
  await T.press(undefined, {}, { hol: "away:0" }); assert.equal(T.text(), was); T.said.length = 0; await T.press(undefined, { "#rthl-w": "9", "#rthl-d": "9" }, { hol: "middle" }); assert.match(T.last(), /There is no place for a hole of that size in Landing/); await T.press(undefined, { "#rthl-w": "", "#rthl-d": "1" }, { hol: "middle" }); assert.match(T.last(), /Enter the width and the depth of the hole/); assert.equal(T.text(), was); T.stop();
});
test("a hole by finger: its corners are tapped, and Cancel leaves the drawing as it was", async () => {
  const T = tool(TWO(), 1), { rt } = T, was = T.text(); T.pick("room", "r2"); await T.press(undefined, {}, { hol: "new" }); assert.equal(rt.holePart, "r2"); assert.match(holes.html(rt, T.room("r2")), /Tap the corners of the hole/); await T.press(undefined, {}, { hol: "stop" }); assert.equal(rt.holePart, null); assert.equal(T.text(), was);
  T.pick("room", "r2"); await T.press(undefined, {}, { hol: "new" }); for (const p of [[1, 1], [3, 1], [3, 2.5], [1, 2.5], [1, 1]]) T.tap(p); const h = T.room("r2").holes; assert.equal(h?.length, 1, T.last()); for (const [i, q] of [[1, 1], [3, 1], [3, 2.5], [1, 2.5]].entries()) { near(h[0].p[i][0], q[0], 0.06); near(h[0].p[i][1], q[1], 0.06); } assert.equal(rt.plan.room.length, 2); assert.equal(rt.holePart, null); T.back(was); T.stop();
});
test("holes and heights go with what they belong to, and are told in the list of changes", async () => {
  const P = TWO(); P.room[1].holes = [{ p: [[1, 1], [2, 1], [2, 2], [1, 2]] }, { p: [[4, 1], [5, 1], [5, 2], [4, 2]] }]; P.wallList[5].tops = [2.4, 3]; const A = structuredClone(P), Q = structuredClone(P); Q.room[1].holes.pop(); delete Q.wallList[5].tops;
  assert.match(difference(A, Q).text, /as high as the ceiling again/); assert.match(difference(A, Q).text, /a hole in the floor of Landing removed/); assert.match(difference(Q, A).text, /the height at the ends of wall/);
  P.wallList.push({ id: "u5", a: [3, 0], b: [3, 4], t: 0.1, storey: 1 }); const T = tool(P, 1), { rt } = T; assert.equal(rt.sharing.length, 1); rt.shareRoom(0); assert.deepEqual(rt.plan.room.filter((r) => r.storey === 1).map((r) => [r.p.every((q) => q[0] <= 3), r.holes.length, r.holes[0].p[0][0]]).sort(), [[false, 1, 4], [true, 1, 1]], "each hole is in the part it lies in"); T.stop();
  const w = { id: "w", a: [0, 0], b: [6, 0], t: 0.2, storey: 0, tops: [2, 4] }; assert.deepEqual(cutWall(w, 1.5).map((x) => x.tops), [[2, 2.5], [2.5, 4]], "a wall that is cut keeps its line"); const cm = (q) => [q[0] + 1, q[1]]; carryFloors(T.rt.plan.room, cm); assert.ok(rt.plan.room.some((r) => r.holes?.[0].p[0][0] === 2));
});
