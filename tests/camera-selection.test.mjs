import test from "node:test";
import assert from "node:assert/strict";
globalThis.self ??= globalThis;
const base = process.env.CARD_FN || "../custom_components/windowlit/www/windowlit/fn/";
const load = (name) => import(base + name + ".js");
const { coverageRow, calculate, coverageList, coveragePlane } = await load("camera-coverage");
const { selectedCells } = await load("camera-selection");
const { THREE } = await load("../overview");

test("empty, single and overlapping selections use only cached hits", () => {
  const grid = { num: Int8Array.from([-1, 1, 2, 1]) };
  const rows = ["a", "b"].map((id, i) => ({ id, ready: true, cells: [1 + i, 2 + i] }));
  const counts = (...ids) => selectedCells({ grid, rows }, new Set(ids));
  assert.equal(counts(), grid.num);
  assert.deepEqual([...counts("a")], [0, 1, 1, 0]);
  assert.deepEqual([...counts("a", "b")], [0, 1, 2, 1]);
  assert.deepEqual([...counts()], [-1, 1, 2, 1]);
});

test("checkboxes identify indoor cameras, guesses and missing aim", () => {
  const k = { _data: {}, _roomAt: () => ({}) };
  const c = { modeKey: [1, 1], goal: [1, 2], height: 2 };
  const rows = [c, { ...c, uncertain: true }, { ...c, goal: c.modeKey }, {}]
    .map((cam, i) => coverageRow(k, { ...cam, id: String(i), nameLabel: "<door>" }));
  const html = coverageList({ rows, grid: {} }, new Set(["0"]), s => s, s => s.replaceAll("<", "&lt;"));
  assert.match(html, / checked>/);
  assert.match(html, /Indoor camera/);
  assert.doesNotMatch(html, /<door>/);
  assert.equal(html.match(/ disabled/g).length, 3);
  assert.equal(html.match(/Position or direction missing/g).length, 3);
});

test("the overlay follows ground elevations at both ends", () => {
  const data = { mark: { level: 1, heights: [{ h: 0, p: [[[0, 0]]] }, { h: 2, p: [[[2, 0]]] }] } };
  const p = coveragePlane(THREE, data, { x0: 0, z0: 0, nx: 2, nz: 1, step: 1 }).attributes.position;
  assert.ok(Math.abs(p.getY(0) - 1.04) < 1e-5 && Math.abs(p.getY(4) - 3.04) < 1e-5);
});

test("the calculation caches only the plot cells in front of a solid wall", async () => {
  const wall = { n: "wall", d: [{ p: [200,0,0, 200,300,0, 200,300,100, 200,0,100], i: [0,1,2, 0,2,3] }] };
  const k = {
    _data: { mark: { plot: [0,0,4,1] }, object: [wall], room: [] }, _room: [],
    _hass: { states: { "camera.garden": { attributes: {} } } },
    _objBox: () => new Map(), _roomAt: () => null,
    _readOut: async () => ({ cameras: { garden: { modeKey: [0,0.5], goal: [4,0.5], height: 1.5 } } })
  };
  const result = await calculate(k, new Set(), async () => true);
  assert.deepEqual(result.rows[0].cells, [0,1]);
  assert.deepEqual([...result.grid.num], [1,1,0,0]);
});
