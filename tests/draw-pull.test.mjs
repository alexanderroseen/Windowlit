/* A wall and a room are drawn by dragging, and a tap that slips a little is still a tap. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const P = await import(F + 'draw-pull.js'), { default: planner } = await import(F + 'drawer.js');
const o = [planner, planner.methods, planner.prototype, Object.getPrototypeOf(planner)].find((q) => q && typeof q.snap === 'function');

const tool = (over = {}) => {
  const said = [], g = { tools: 'wall', krMode: '', roomP: null, chain: null, storey: 0, finger: true, view: { s: 40, cx: 5, cz: 5 }, plan: { wallList: [], room: [], openings: [] }, hist: [], cameWith: {}, said };
  for (const k of ['snap', 'whenCorner', 'reach', 'toWall', 'align', 'boxInside', 'pullEnd', 'point', 'addWall', 'addRoom', 'wallsRound', 'wallsSaid', 'closeRoom', 'corner', 'toSk', 'toV', 'lengthM', 'angle', 'exact', 'vacantName', 'newItemId', 'iBody', 'm2Of']) g[k] = o[k];
  return Object.assign(g, { size: () => ({ w: 400, h: 400, d: 1 }), vg: () => g.plan.wallList, turnedOn: () => true, thickness: () => 0.15, krPoint: () => false, before: () => g.hist.push(1), after() {}, draw() {}, updTools() {}, toSelected() {}, notify() {}, tallySuggestion: () => [], modeKey: (t) => said.push(t) }, over);
};
const drag = (g, a, b) => { const [x, y] = g.toSk(a), [u, v] = g.toSk(b); g.pull = P.begin(g, x, y); g.mark = g.snap(u, v, g.pull.kind === 'wall' ? g.pull.from : null).p; return g.pullEnd(u, v); };

test('a drag draws a wall, and the next one goes on from its end', () => {
  const g = tool(); assert.equal(drag(g, [1, 1], [5, 1]), true);
  assert.equal(g.plan.wallList.length, 1); assert.deepEqual([g.plan.wallList[0].a, g.plan.wallList[0].b], [[1, 1], [5, 1]]); assert.equal(g.hist.length, 1, 'one step to undo'); assert.equal(g.chain.pulled, true);
  drag(g, [5.1, 1.1], [5, 4]); assert.deepEqual(g.plan.wallList[1].a, [5, 1]); assert.deepEqual(g.chain.start, [1, 1]);
  drag(g, [8, 7], [9, 7]); assert.deepEqual(g.chain.start, [8, 7], 'a drag from somewhere else is a wall of its own'); assert.equal(g.plan.wallList.length, 3);
});
test('a finger that slips is a tap, and nothing is drawn by the drag', () => {
  const g = tool(); assert.equal(drag(g, [1, 1], [1.3, 1.2]), false); assert.equal(g.plan.wallList.length, 0); assert.equal(g.pull, null);
});
test('a drag with Room is a room with its walls, measured between them', () => {
  const g = tool({ tools: 'room' }), [x, y] = g.toSk([1, 1]); g.pull = P.begin(g, x, y); g.mark = [5, 4]; const box = g.boxInside(); assert.ok(Math.abs(box.width - 3.85) < 1e-9 && Math.abs(box.depth - 2.85) < 1e-9, JSON.stringify(box));
  assert.equal(drag(g, [5, 4], [1, 1]), true, 'from any corner'); assert.equal(g.plan.room.length, 1); assert.equal(g.plan.wallList.length, 4); assert.equal(g.roomP, null); assert.equal(g.selected.type, 'room'); assert.equal(g.hist.length, 1);
  drag(g, [5, 1], [8, 4]); assert.equal(g.plan.room.length, 2); assert.equal(g.plan.wallList.length, 7, 'the wall between them is shared');
  drag(g, [1, 8], [6, 8.2]); assert.equal(g.plan.room.length, 2, 'a strip is no room'); assert.match(g.said.at(-1), /opposite/);
});
test('only the wall and room tools of the house, and the areas on the plot, draw by dragging', () => {
  for (const [over, yes] of [[{}, true], [{ tools: 'room' }, true], [{ tools: 'room', roomP: [[1, 1]] }, false], [{ tools: 'choose' }, false], [{ krMode: 'plot' }, false], [{ krMode: 'plot', tools: 'tdack' }, true], [{ krMode: 'plot', tools: 'tlinje' }, false], [{ krMode: 'plot', tools: 'tmark', roomP: [[1, 1]] }, false], [{ krMode: 'plot', tools: 'tgrans' }, true], [{ krMode: 'plot', tools: 'tgrans', plan: { plot: { p: [] } } }, false], [{ ulMode: 'scale' }, false], [{ floorPart: {}, tools: 'room' }, false]]) assert.equal(P.pulls(tool(over)), yes, JSON.stringify(over));
});
test('the magnifier is seen and is not under the finger', () => {
  for (const w of [280, 400]) for (let a = 0; a <= w; a += 20) for (let b = 0; b <= 400; b += 20) {
    const [cx, cy] = P.lensAt([a, b], w); assert.ok(cx >= 46 && cx <= w - 46 && cy >= 20, `${a} ${b}: ${cx} ${cy}`); assert.ok(Math.hypot(cx - a, cy - b) >= 60, `covered at ${a} ${b}`);
  }
});

test("Alt and the touch switch bypass the grid and the last corner only while active", () => {
  for (const key of ["freehand", "freeDrag"]) {
    const g = tool({ chain: { last: [2,2] } }), p = [2.023,2.038], [x,y] = g.toSk(p);
    g[key] = true;
    const free = P.begin(g,x,y).from;
    assert.ok(Math.hypot(free[0]-p[0], free[1]-p[1]) < 0.0001);
    g[key] = false; assert.deepEqual(P.begin(g,x,y).from,[2,2]);
  }
});
