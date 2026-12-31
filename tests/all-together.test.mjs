/* Round walls, heights at the ends of a wall, holes in a floor, sockets, drawings with a name, the code on the paper, drafts, heights from a file and IFC in one and the same home: drawn with the hands of the real drawing tool, saved, read again, and looked at by each of the others.
   Each of them has tests of its own. Here is only what one does to another. No page: what is seen is not tried. */
import test from "node:test";
import assert from "node:assert/strict";
import { Tool } from "./drawing-promises.mjs";
import { ready } from "./drawing-round-changes.mjs";
import { homeAssistant, open, press, toFile, openFile, KEY } from "./web-home-file.mjs";
const W = "../custom_components/windowlit/www/windowlit/", load = (n) => import(W + "fn/" + n + ".js"), tops = await load("drawer-tops"), holes = await load("drawer-holes"), round = await load("drawer-round"), { normPlan, buildHouseEverything } = await load("planbuild"), { planForm, planToStorage } = await load("planbuild-format");
const { arcOf, curveOf, openingAt } = await load("wall-arc"), C = await load("drawing-code"), N = await load("drawing-names"), V = await load("drawing-names-view"), P = await load("plan-diff-picture"), { difference } = await load("plan-diff"), { floorArea } = await load("floor-holes"), { Drafts } = await load("draw-draft");
const BOX = [[0, 0], [6, 0], [6, 4], [0, 4]], clone = (x) => JSON.parse(JSON.stringify(x)), near = (a, b, e = 0.011, what = "") => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b} ${what}`);
const walls = (s) => BOX.map((a, i) => ({ id: `${s ? "u" : "v"}${i + 1}`, a, b: BOX[(i + 1) % 4], t: 0.2, storey: s })), plain = () => normPlan({ v: 1, use: true, roof: "flat", storeys: 2, wallList: [...walls(0), ...walls(1)], room: [{ id: "r1", nameLabel: "Hall", noArea: true, p: BOX }, { id: "r2", nameLabel: "Landing", noArea: true, storey: 1, p: BOX }], openings: [] });
function tool(plan, storey = 0) {
  const T = new Tool("show-home", ready), { rt } = T; Object.assign(rt, { plan, kr: "k1", hist: [], forward: [], view: { s: 60, cx: 3, cz: 2 }, ulImage: () => null, ulCorner: () => [], storey, _tops: tops, _holes: holes }); rt.saveLinks?.(); T.said.length = 0; rt.tallySuggestion(); rt.thickness = () => 0.2; const px = (p) => rt.toSk(p);
  T.tap = (p) => { for (const e of ["pointermove", "pointerdown", "pointerup"]) T.page.send(e, px(p)); }; T.drag = (a, b) => { for (const [e, p] of [["pointerdown", a], ["pointermove", [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]], ["pointermove", b], ["pointerup", b]]) T.page.send(e, px(p)); };
  T.pick = (type, id) => { rt.tools = "choose"; rt.many = null; rt.selected = { type, id }; }; T.wall = (id) => rt.plan.wallList.find((w) => w.id === id); T.last = () => T.said.join(" | "); return T;
}
/** Everything drawn in one go: the wall at the bottom is pulled out into a bow with a door in it, a wall upstairs is higher at one end, and the floor upstairs has a hole. */
async function drawn() {
  const T = tool(plain()), { rt } = T; T.pick("wall", "v3"); const k = round.knob(rt), a = rt.toV(...k.at); T.drag(a, [a[0], a[1] + 1]); assert.ok(arcOf(T.wall("v3")), T.last());
  const c = curveOf(T.wall("v3")); rt.addOpening("door", T.wall("v3"), c.length * 0.3); assert.equal(rt.plan.openings.length, 1, T.last());
  rt.storey = 1; T.pick("wall", "u1"); T.field({ tps: "1" }, "3.4"); assert.deepEqual(T.wall("u1").tops, [2.4, 3.4], T.last()); T.pick("room", "r2"); await T.press(undefined, { "#rthl-w": "2", "#rthl-d": "1.5" }, { hol: "middle" }); assert.equal(rt.plan.room.find((r) => r.id === "r2").holes?.length, 1, T.last()); return T;
}
const T0 = await drawn(), HOME = clone(T0.rt.drawingPart(T0.rt.plan)), text = (p) => JSON.stringify(planToStorage(planForm(clone(p)))); T0.stop();

test("drawn, saved, read, put in a file, opened in another home and saved again: the same drawing with the same code", async () => {
  const ha = homeAssistant(), m = await open(ha.hass); m.before(); Object.assign(m.plan, clone(HOME)); m.after(""); const first = await press(m), code = C.codeOf(HOME); assert.equal(C.codeOf(first), code);
  for (const [k, id] of [["wallList", "v3"], ["wallList", "u1"], ["room", "r2"], ["openings", HOME.openings[0].id]]) { const [a, b] = [HOME, first].map((p) => p[k].find((x) => x.id === id)); for (const f of ["a", "b", "arc", "tops", "holes", "pos", "p"]) assert.deepEqual(b[f], a[f], `${id} ${f}`); }
  const file = await toFile(m), other = await open(homeAssistant().hass); await openFile(other, file); const second = await press(other); assert.equal(C.codeOf(second), code); assert.equal(text({ ...second, nameLabel: "" }), text({ ...first, nameLabel: "" }));
});
test("a draft of it, also beside another one, is the drawing itself", () => {
  const m = new Map(), box = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }, T = tool(planForm(clone(HOME))), plan = JSON.stringify(T.rt.drawingPart(T.rt.plan)); T.stop(); new Drafts("", box).keep("base", plan); new Drafts("", box).keep("base", text(plain()));
  const kept = new Drafts("", box).all().map((d) => JSON.parse(d.plan)); assert.equal(kept.length, 2); assert.ok(kept.some((p) => text(p) === text(HOME) && C.codeOf(p) === C.codeOf(HOME)));
});
test("kept under a name and taken back: the bow, the heights and the hole come again, and one Undo takes them away", async () => {
  const entry = N.listOf(N.add({}, HOME, "Before", 1).value)[0], T = tool(plain()), { rt } = T; rt.adapt = () => {}; rt.before(); rt.after(""); const was = T.text(); V.goBack(rt, entry); await null; assert.equal(C.codeOf(rt.plan), C.codeOf(HOME)); assert.equal(arcOf(T.wall("v3")), arcOf(HOME.wallList.find((w) => w.id === "v3"))); assert.deepEqual(T.wall("u1").tops, [2.4, 3.4]); rt.undo(); await null; assert.equal(T.text(), was); T.stop();
});
test("the picture of what is different has a round wall round, the door in it where it is, and the hole", () => {
  const base = plain(), now = planForm(clone(HOME)), w = now.wallList.find((x) => x.id === "v3"), o = now.openings[0], S = P.shapeOf(now, "wall", "v3"), top = Math.max(...S.p.map((p) => p[1])); assert.ok(S.p.length > 4); near(top - 4, Math.abs(curveOf(w).height), 0.02);
  const at = openingAt(w, o), D = P.shapeOf(now, "opening", o.id).p; near(D[0][0], at.a[0]); near(D[0][1], at.a[1]); near(D[1][0], at.b[0]); near(D[1][1], at.b[1]);
  const { html, marks } = P.changePicture(base, now), bow = marks.find((m) => m.id === "v3"); near(bow.by, Math.abs(curveOf(w).height), 0.03, "how far the wall has gone out"); const HOLE = 'points="' + now.room.find((r) => r.id === "r2").holes[0].p.map((p) => p.join()).join(" ") + '"'; assert.ok(html.split("<").some((x) => x.includes(HOLE) && x.includes('data-df="new"')), "the hole"); near(marks.find((m) => m.hole).at[0], 3); assert.doesNotMatch(html, /NaN|undefined/);
  assert.ok(P.changePicture(now, base).html.split("<").some((x) => x.includes(HOLE) && x.includes('data-df="gone"')), "and when it is gone");
});
test("a paper from before the hole, the heights or the bow is old, and it is not said that its measures are right", () => {
  for (const [what, f] of Object.entries({ hole: (p) => { delete p.room.find((r) => r.id === "r2").holes; }, heights: (p) => { delete p.wallList.find((w) => w.id === "u1").tops; }, bow: (p) => { delete p.wallList.find((w) => w.id === "v3").arc; } })) { const p = clone(HOME); f(p); assert.equal(C.compareCodes(C.codeOf(p), C.codeOf(HOME)), "other", what); assert.ok(difference(planForm(p), planForm(clone(HOME))), what); }
});

test("a new door has the size of the country, and one that is there keeps its own (assignment 239)", async () => {
  const { translateData } = await load("field-names"), T = tool(plain()), { rt } = T, land = (country) => { rt.k._hass = { config: { country }, states: {} }; delete rt.k._hassLive; }, size = (i) => [rt.plan.openings[i].width, rt.plan.openings[i].height];
  const h = [rt.k._hass, rt.k._hassLive]; rt.plan.wallList.push({ id: "mid", a: [3, 0], b: [3, 4], t: 0.1, storey: 0 }); rt.plan.room = [0, 3].map((x, i) => ({ ...rt.plan.room[0], id: "h" + i, storey: 0, p: [[x, 0], [x + 3, 0], [x + 3, 4], [x, 4]] }));
  land("SE"); rt.addOpening("door", T.wall("v1"), 1); assert.deepEqual(size(0), [0.9, 2.1], T.last()); land("US"); rt.addOpening("door", T.wall("mid"), 2); rt.addOpening("door", T.wall("v3"), 2); rt.addOpening("windowPane", T.wall("v2"), 2);
  assert.deepEqual([0, 1, 2, 3].map(size), [[0.9, 2.1], [0.81, 2.03], [0.91, 2.03], [1.2, 1.2]], T.last()); assert.deepEqual(planForm(translateData(clone(planToStorage(rt.plan)))).openings.map((o) => [o.width, o.height]), rt.plan.openings.map((o) => [o.width, o.height]));
  [rt.k._hass, rt.k._hassLive] = h;
});
