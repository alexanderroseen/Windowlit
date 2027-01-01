/* The steps against a deck go along when the deck is changed: in the sums, and in the real drawing tool by mouse, by the fields and back with Undo. */
import test from "node:test";
import assert from "node:assert/strict";
import { Tool } from "./drawing-promises.mjs";
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n + ".js"), S = await load("deck-steps"), P = await load("plot-shape"), plot = await load("drawer-plot"), many = await load("drawer-many"), { normPlan } = await load("planbuild");
const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], deck = (id, p, h) => ({ id, p, h }), ext = (p) => [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))].map((v) => Math.round(v * 1000) / 1000 + 0);
const after = (decks, r, whole) => Object.fromEntries(Object.entries(S.stepsAfter(decks, decks[0], r, whole)).map(([k, p]) => [k, ext(p)])), copy = (x) => JSON.parse(JSON.stringify(x));
const D = deck("d", box(0, 0, 6, 4), 0.5);   // side 2 is the lower one, side 1 the right one
test("a step along the whole side goes out with it, and gets as long as the side", () => {
  const decks = [D, deck("s", box(0, 4, 6, 4.3), 0.25)], was = copy(decks);
  const out = P.moveSide(D.p, 2, P.outwards(D.p) * 1, true), y = ext(out.p)[3]; assert.equal(y, 5); assert.deepEqual(after(decks, out), { s: [0, 5, 6, 5.3] });
  assert.deepEqual(after(decks, P.moveSide(D.p, 1, P.outwards(D.p) * 2, true)), { s: [0, 4, 8, 4.3] }, "wider"); assert.deepEqual(decks, was, "nothing it was given is changed");
});
test("a short step stays where it was along the side, as far as the side reaches", () => {
  const decks = [D, deck("s", box(4, 4, 5.5, 4.3), 0.25)], side = (k, d) => P.moveSide(D.p, k, P.outwards(D.p) * d, true);
  assert.deepEqual(after(decks, side(2, 0.5)), { s: [4, 4.5, 5.5, 4.8] }); assert.deepEqual(after(decks, side(1, 2)), {}, "the deck got wider: the step is where it was"); assert.deepEqual(after(decks, side(1, -2)), { s: [2.5, 4, 4, 4.3] }, "narrower: it moves in"); assert.deepEqual(after(decks, side(3, 1)), {});
  assert.deepEqual(after(decks, side(1, -5)), { s: [0, 4, 1, 4.3] }, "and never wider than the side");
});
test("steps that go round a corner stay together there", () => {
  const decks = [D, deck("a", box(-0.3, 4, 6, 4.3), 0.25), deck("b", box(-0.3, 2, 0, 4), 0.25)], o = P.outwards(D.p);
  assert.deepEqual(after(decks, P.moveSide(D.p, 2, o, true)), { a: [-0.3, 5, 6, 5.3], b: [-0.3, 2, 0, 5] }); assert.deepEqual(after(decks, P.moveSide(D.p, 3, o, true)), { a: [-1.3, 4, 6, 4.3], b: [-1.3, 2, -1, 4] });
});
test("a flight of steps goes along, all of it, and what is no step stays", () => {
  const decks = [D, deck("a", box(1, 4, 3, 4.3), 0.34), deck("b", box(1, 4.3, 3, 4.6), 0.17), deck("high", box(4, 4, 5, 4.4), 0.8), deck("wide", box(6, 0, 9, 4), 0.2), deck("away", box(1, 7, 3, 7.3), 0.2)], o = P.outwards(D.p);
  assert.deepEqual(after(decks, P.moveSide(D.p, 2, o, true)), { a: [1, 5, 3, 5.3], b: [1, 5.3, 3, 5.6] }); assert.deepEqual(after(decks, P.moveAll(D.p, [1, 2]), true), { a: [2, 6, 4, 6.3], b: [2, 6.3, 4, 6.6] }); assert.deepEqual([...S.stepIds(decks, D)].sort(), ["a", "b"]);
});
test("a corner that is dragged turns the step with the side, and a new corner moves nothing", () => {
  const decks = [D, deck("s", box(2, 4, 4, 4.3), 0.25)], r = P.moveCorner(D.p, 2, [6, 6], true), p = S.stepsAfter(decks, D, r).s; assert.ok(p); const [a, b] = [r.p[2], r.p[3]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), away = p.map((q) => Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])) / L);
  for (const v of away) assert.ok(Math.min(Math.abs(v), Math.abs(v - 0.3)) < 0.003, String(away)); assert.deepEqual(after(decks, P.splitSide(D.p, 2, 3, true)), {});
  assert.deepEqual(S.stepsAfter(decks, D, { ok: false, why: "small" }), {}); for (const k of [0, 1, 2, 3]) for (const q of Object.values(S.stepsAfter(decks, D, P.dropCorner(D.p, k, true)))) assert.ok(q.flat().every(Number.isFinite));
});
test("drawn the other way round it is the same", () => {
  const back = deck("d", D.p.slice().reverse(), 0.5), decks = [back, deck("s", box(0, 4, 6, 4.3).reverse(), 0.25)], k = back.p.findIndex((q, i) => q[1] === 4 && back.p[(i + 1) % 4][1] === 4);
  assert.deepEqual(after(decks, P.moveSide(back.p, k, P.outwards(back.p), true)), { s: [0, 5, 6, 5.3] });
});
const HOUSE = [[0, 0], [6, 0], [6, 4], [0, 4]], plan = () => normPlan({ v: 1, use: true, wallList: HOUSE.map((a, i) => ({ id: "v" + (i + 1), a, b: HOUSE[(i + 1) % 4], t: 0.2, storey: 0 })), room: [{ id: "r1", nameLabel: "Hall", p: HOUSE }], openings: [],
  deck: [{ id: "d1", p: box(1, 4, 5, 7), h: 0.4, railing: "none", stairs: null }, { id: "s1", p: box(1, 7, 5, 7.3), h: 0.2, railing: "none", stairs: null }] });
function tool() {
  const T = new Tool("show-home", (rt) => { rt._plot = plot; rt._many = many; }), { rt } = T; Object.assign(rt, { plan: plan(), hist: [], forward: [], krMode: "plot", tools: "tchoose", view: { s: 60, cx: 3, cz: 6 }, ulImage: () => null, ulCorner: () => [] });
  Object.defineProperty(rt, "finger", { get: () => false, set() {} }); const px = (p) => { const [x, y] = rt.toSk(p); return { x, y }; }; return { T, rt, px };
}
test("in the drawing tool: in the field, by a button, by key, and one step back takes both", async () => {
  const { T, rt } = tool(), step = () => ext(rt.plan.deck[1].p), was = JSON.stringify(rt.plan.deck); rt.plotPick = { kind: "deck", id: "d1", side: 2 };
  plot.click(rt, "out"); const y = ext(rt.plan.deck[0].p)[3]; assert.ok(y > 7); assert.deepEqual(step(), [1, y, 5, Math.round((y + 0.3) * 1000) / 1000]); rt.undo(); assert.equal(JSON.stringify(rt.plan.deck), was); rt.doAbout(); assert.equal(step()[1], y); rt.undo();
  rt.plotPick = { kind: "deck", id: "d1", side: 1 }; plot.others(rt, "len", { value: "4,1" }); assert.equal(step()[1], ext(rt.plan.deck[0].p)[3]); assert.ok(step()[1] > 7.5); rt.undo();
  rt.deckSideWrite(rt.plan.deck[0], { dataset: { side: "1" }, value: "4,1" }); assert.equal(step()[1], ext(rt.plan.deck[0].p)[3]); assert.ok(step()[1] > 7.5); rt.undo(); assert.equal(JSON.stringify(rt.plan.deck), was);
  const g = plot.grab(rt, ...rt.toSk([2, 7])); assert.equal(g.id, "d1"); assert.equal(g.side, 2); for (const d of [0.3, 0.62, 1.01]) plot.drag(rt, g, 0, d); plot.drop(rt, g); assert.equal(rt.hist.length, 1); assert.equal(step()[1], ext(rt.plan.deck[0].p)[3]); assert.ok(Math.abs(step()[1] - 8) < 0.02, String(step())); assert.ok(Math.abs(step()[3] - step()[1] - 0.3) < 1e-6);
  rt.undo(); const h = plot.grab(rt, ...rt.toSk([2, 7])); plot.drag(rt, h, 0, 1); plot.drop(rt, h, true); assert.equal(JSON.stringify(rt.plan.deck), was, "taken back"); T.stop();
});
