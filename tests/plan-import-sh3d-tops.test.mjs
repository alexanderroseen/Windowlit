// Sweet Home 3D: a wall with another height at its end (heightAtEnd) leans in the drawing too, and the ceiling follows. A home without any is read as before.
import test from "node:test";
import assert from "node:assert/strict";
import { sh3d } from "./plan-import-files.mjs";
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL("http://localhost/");
const F = "../custom_components/windowlit/www/windowlit/fn/", load = (n) => import(F + n + ".js"), S = await load("plan-import-sh3d"), { readHome } = await load("plan-import"), { check } = await load("plan-check"), { leanOf } = await load("wall-top"), { planForm, planToStorage } = await load("planbuild-format"), { buildHouseEverything: build } = await load("planbuild");
/** walls: [x1, y1, x2, y2, height at the start, height at the end or nothing, more] in centimetres. */
const xml = (walls, { levels = [[0, 250]], rooms = "", doors = "" } = {}) => `<?xml version='1.0'?><home version='7400' name='T' wallHeight='250'>${levels.map(([y, h], i) => `<level id='L${i}' name='F${i}' elevation='${y}' floorThickness='12' height='${h}' elevationIndex='0'/>`).join("")}${doors}${walls.map(([x1, y1, x2, y2, a, b, m = {}], i) => `<wall id='w${i}' level='${m.level || "L0"}' xStart='${x1}' yStart='${y1}' xEnd='${x2}' yEnd='${y2}' height='${a}'${b == null ? "" : ` heightAtEnd='${b}'`} thickness='20'${m.arc ? ` arcExtent='${m.arc}'` : ""}/>`).join("")}${rooms}</home>`;
const read = (...a) => S.toDrawing(S.parseXml(xml(...a)), { round: true }).drawing, plan = (...a) => check(read(...a), {}), near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);
const SHED = [[0, 0, 800, 0, 240], [800, 0, 800, 600, 240, 400], [800, 600, 0, 600, 400], [0, 600, 0, 0, 400, 240]], BARN = [[0, 0, 800, 0, 250], [800, 0, 800, 300, 250, 420], [800, 300, 800, 600, 420, 250], [800, 600, 0, 600, 250], [0, 600, 0, 300, 250, 420], [0, 300, 0, 0, 420, 250]];
test("2.4 m at one end and 4 m at the other: the wall leans, the others follow, and the ceiling follows", async () => {
  const { drawing: d } = S.toDrawing(S.parseXml(xml(SHED)), { round: true }); assert.deepEqual(d.walls.map((w) => w.tops), [undefined, [2.4, 4], undefined, [4, 2.4]]);
  const r = await readHome(new File([sh3d({}, {})], "x.sh3d")).catch(() => null); assert.ok(r, "the usual home is still read"); assert.ok(r.plan.wallList.every((w) => !w.tops));
  const p = check(d, {}).plan, lean = leanOf(p); assert.equal(p.room.length, 1); const [f] = lean.rooms.values(); near(f.at(4, 0.2), 2.4 + 1.6 * 0.2 / 6); near(f.at(4, 3), 3.2); near(f.at(4, 5.8), 2.4 + 1.6 * 5.8 / 6); assert.deepEqual([...lean.active].length, 2); near(lean.top(p.wallList[2], 4), 4);
  const again = planForm(JSON.parse(JSON.stringify(planToStorage(p)))); assert.deepEqual(again.wallList.map((w) => w.tops), p.wallList.map((w) => w.tops));
});
test("a low wall inside keeps its height", () => {
  const p = plan([...SHED, [400, 0, 400, 600, 180]]).plan, w = p.wallList.at(-1); assert.deepEqual(w.tops, [1.8, 1.8]); near(leanOf(p).top(w, 3), 1.8);
});
test("a gable drawn as two walls keeps its ridge", () => {
  const { plan: p, wrong } = plan(BARN), [f] = leanOf(p).rooms.values(); near(f.high, 4.2); for (const x of [0.5, 4, 7.5]) near(f.at(x, 3), 4.2); near(f.at(4, 1.5), 3.35); assert.deepEqual(wrong, []);
});
test("a window high up in a wall that is higher there is not lowered, and one that is too high is", () => {
  const win = (y, x, e, h) => `<doorOrWindow id='d' level='L0' catalogId='eTeks#window' name='Window' x='${x}' y='${y}' elevation='${e}' angle='0' width='100' depth='20' height='${h}'/>`;
  const at = (doors) => read(SHED, { doors }).openings[0]; assert.deepEqual([at(win(600, 400, 260, 100)).height, at(win(600, 400, 260, 100)).sill], [1, 2.6]); near(at(win(600, 400, 260, 180)).height, 1.35); near(at(win(0, 400, 100, 200)).height, 1.45);
});
test("the slope of the roof decides, as in the drawing tool: the heights are kept and do not count", async () => {
  const p = plan(SHED).plan, of = (form, tops) => planForm({ ...structuredClone(p), roof: form, roofPitch: 30, bodyList: [{ ...p.bodyList[0], roof: { form, slope: 30 } }], wallList: p.wallList.map(({ tops: t, ...w }) => (tops ? { ...w, tops: t } : w)) });
  const a = of("gableRoof", true), b = of("gableRoof", false); assert.ok(a.wallList.filter((w) => w.tops).every((w) => leanOf(a).why(w) === "roof")); assert.equal(leanOf(a).rooms.size, 0); const [A, B] = [await build(a), await build(b)].map((d) => JSON.stringify(d.object)); assert.equal(A === B, true);
  assert.notEqual(JSON.stringify((await build(of("flat", true))).object), JSON.stringify((await build(of("flat", false))).object));
});
test("under another floor, in a round wall, on a layer and without any wall that leans", () => {
  const two = plan([...SHED, ...SHED.map(([a, b, c, d]) => [a, b, c, d, 250, null, { level: "L1" }])], { levels: [[0, 250], [262, 250]] }); assert.equal(two.plan.wallList.filter((w) => w.tops).length, 2); assert.ok(two.wrong.some((l) => /under another floor/.test(l[0])));
  const up = plan([...SHED.map(([a, b, c, d]) => [a, b, c, d, 250]), ...SHED.map(([a, b, c, d, e, f = null]) => [a, b, c, d, e, f, { level: "L1" }])], { levels: [[0, 250], [262, 250]] }); assert.equal(leanOf(up.plan).rooms.size, 1);
  const round = read([[0, 0, 400, 0, 200, 300, { arc: 1 }], ...SHED]).walls[0]; assert.deepEqual(round.tops, [2, 3]);
  const layer = read([...SHED, [100, 100, 300, 100, 200, 300, { level: "L1" }]], { levels: [[0, 250], [50, 250]] }).walls.at(-1); assert.deepEqual(layer.tops, [2.5, 3.5]);
  assert.ok(read([[0, 0, 800, 0, 240, 240], [800, 0, 800, 600, 300], [800, 600, 0, 600, 240], [0, 600, 0, 0, 240]]).walls.every((w) => !("tops" in w)));
});
