/* Drawing the first house: a room has walls, undo takes the last thing, a rectangle finds a free place, and no saved drawing is touched. The whole way in a browser is in the assignment's own test. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), src = (n) => readFile(new URL(n, base), 'utf8');
const { default: planner, sidesWithoutWall, freePlace } = await import(new URL('drawer.js', base)), { openingMethods } = await import(new URL('drawer-openings.js', base));
const { normPlan } = await import(new URL('planbuild.js', base));
const wall = (id, a, b, x = {}) => ({ id, a, b, t: 0.15, storey: 0, ...x }), sq = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const areas = { kitchen: { area_id: 'kitchen', name: 'Kitchen' }, hall: { area_id: 'hall', name: 'Hall' } };
/** The planner with a drawing in its hand and a page that is only noted. */
function hand(plan = {}, card = {}) {
  const said = [], el = () => ({ dataset: {}, value: '', removeAttribute() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [] });
  return Object.assign(Object.create(planner), openingMethods, { said, k: { _hass: { areas, states: {} }, ...card }, dlg: { querySelector: () => null, querySelectorAll: () => [] }, plan: normPlan(plan), hist: [], forward: [], fieldBack: [], fieldAgain: [], cameWith: {}, departure: new Set(), folds: {}, chain: null, roomP: null, selected: null, storey: 0, tools: 'wall', activeTab: 'draw', mark: [0, 0], el,
    draw() {}, drawSide() {}, updTools() {}, updStorey() {}, updHouse() {}, ulCancel() {}, ul: () => true, krPoint: () => false, notify(t) { if (t) said.push(t); }, modeKey(t) { said.push(t); }, modeEl: {} });
}

test('a side has a wall where a wall covers it, whole or in part', () => {
  const r = sq(0, 0, 4, 3);
  assert.equal(sidesWithoutWall(r, []).length, 4);
  assert.deepEqual(sidesWithoutWall(r, [wall('a', [-2, 0], [9, 0])]).map((s) => s[0]), [[4, 0], [4, 3], [0, 3]], 'a longer wall covers the side');
  assert.deepEqual(sidesWithoutWall(r, [wall('a', [1, 0], [2, 0])]).slice(0, 2), [[[0, 0], [1, 0]], [[2, 0], [4, 0]]], 'the rest of the side is left');
  assert.equal(sidesWithoutWall(r, [wall('a', [0, 1], [4, 1]), wall('b', [5, 0], [9, 0])]).length, 4, 'a wall beside it or further along covers nothing');
});
test('a room that is drawn gets walls, the next one shares them, and one undo takes both', () => {
  const m = hand(); m.tools = 'room'; m.roomP = sq(0, 0, 4, 3); m.closeRoom();
  assert.equal(m.plan.wallList.length, 4); assert.match(m.said.at(-1), /4 walls were added/);
  m.roomP = sq(4, 0, 3, 3); m.closeRoom(); assert.equal(m.plan.wallList.length, 7); assert.equal(m.plan.room.length, 2);
  m.undo(); assert.deepEqual([m.plan.wallList.length, m.plan.room.length], [4, 1]);
});
test('an open plan stays open: no wall across an area that walls enclose', () => {
  const m = hand({ wallList: sq(0, 0, 8, 4).map((a, i, p) => wall('v' + i, a, p[(i + 1) % 4])) });
  m.tools = 'room'; m.roomP = sq(0, 0, 4, 4); m.closeRoom(); assert.equal(m.plan.wallList.length, 4);
  assert.equal(m.wallsRound(m.plan.room[0], true), 1, 'asked for, it comes'); assert.equal(m.plan.wallList.length, 5);
});
test('a balcony gives back the walls that came with it, but not the wall of the house or one with a door', () => {
  const m = hand(); m.tools = 'room'; m.roomP = sq(0, 0, 4, 3); m.closeRoom(); m.roomP = sq(4, 0, 2, 3); m.closeRoom();
  const r = m.plan.room[1]; m.wallsAway(r); assert.equal(m.plan.wallList.length, 4);
  const n = hand(); n.tools = 'room'; n.roomP = sq(0, 0, 4, 3); n.closeRoom(); n.plan.openings.push({ id: 'o1', wall: n.plan.wallList[0].id }); n.wallsAway(n.plan.room[0]); assert.equal(n.plan.wallList.length, 1);
});
test('a rectangle goes where the cursor is, or beside the rest when that place is taken', () => {
  const rooms = [sq(0, 0, 4, 3)];
  assert.deepEqual(freePlace([0, 0], 4, 3, [], []), [0, 0]); assert.deepEqual(freePlace([0, 0], 4, 3, rooms, []), [4, 0]);
  assert.deepEqual(freePlace([0, 3], 4, 3, rooms, []), [0, 3], 'wall to wall is free'); assert.deepEqual(freePlace([1, 1], 2, 2, [], [wall('a', [0, 0], [6, 5])]), [6, 0]);
});
test('undo takes the last corner of a half drawn room, not the room before it', () => {
  const m = hand(); m.tools = 'room'; m.roomP = sq(0, 0, 4, 3); m.closeRoom();
  for (const p of [[6, 0], [9, 0]]) m.point({ p }); assert.equal(m.canUndo(), true);
  m.undo(); assert.deepEqual(m.roomP, [[6, 0]]); m.undo(); assert.equal(m.roomP, null); assert.equal(m.plan.room.length, 1);
});
test('undo in a row of walls goes on from where the removed wall began', () => {
  const m = hand(); for (const p of [[0, 0], [4, 0], [4, 3]]) m.point({ p });
  m.undo(); assert.equal(m.plan.wallList.length, 1); assert.deepEqual(m.chain.last, [4, 0]);
  m.point({ p: [4, 5] }); assert.deepEqual(m.plan.wallList.at(-1).a, [4, 0]); m.undo(); m.undo(); assert.deepEqual(m.chain.last, [0, 0]); m.undo(); assert.equal(m.chain, null); assert.equal(m.canUndo(), false);
});
test('what is half drawn has a button that finishes it, and no message asks for a key', async () => {
  const m = hand(); assert.equal(m.finishKind(), ''); m.point({ p: [0, 0] }); assert.equal(m.finishKind(), 'Finish the wall'); m.finish(); assert.equal(m.chain, null);
  m.tools = 'room'; m.point({ p: [0, 0] }); assert.equal(m.finishKind(), 'Cancel'); m.point({ p: [4, 0] }); m.point({ p: [4, 3] }); assert.equal(m.finishKind(), 'Close the room'); m.finish(); assert.equal(m.plan.room.length, 1);
  m.krMode = 'plot'; m.tools = 'tlinje'; m.roomP = [[0, 0], [1, 0]]; assert.equal(m.finishKind(), 'Finish the line'); m.tools = 'tmark'; assert.equal(m.finishKind(), 'Cancel');
  const text = await src('drawer.js'), hints = /const TOOL_HINT = (\{.*?\});/s.exec(text)[1]; assert.doesNotMatch(hints, /\bEsc\b|\bEnter\b/);
  for (const [, t] of text.matchAll(/modeKey\((.*)/g)) assert.doesNotMatch(t, /press (Esc|Enter)/);
});
test('an area gives its name to a room that only has a number, and belongs to one room', () => {
  const m = hand({ room: [{ id: 'r1', nameLabel: 'Room 1', p: sq(0, 0, 4, 3) }, { id: 'r2', nameLabel: 'My den', p: sq(4, 0, 4, 3) }] }), [a, b] = m.plan.room, field = (value) => ({ ...m.el(), value });
  m.linkArea(a, field('kitchen')); assert.deepEqual([a.area_id, a.nameLabel], ['kitchen', 'Kitchen']);
  m.linkArea(b, field('kitchen')); assert.ok(!b.area_id); assert.match(m.said.at(-1), /already linked to Kitchen/);
  m.linkArea(b, field('hall')); assert.deepEqual([b.area_id, b.nameLabel], ['hall', 'My den']);
});
test('Rooms shows the drawing at hand; the house that is shown only when it is the same or asked for', () => {
  const room = [{ id: 'r1', nameLabel: 'A', p: sq(0, 0, 4, 3) }], of = (data, more) => Object.assign(hand({ room }, { _data: data }), { saved: '' }, more).roomsWhose();
  assert.equal(of({ exampleHouse: true, drawn: true }), true, 'never the rooms of the example');
  assert.equal(of({ drawn: true }), true, 'changed'); const m = hand({ room }, { _data: { drawn: true } }); m.saved = JSON.stringify(m.drawingPart(m.plan)); assert.equal(m.roomsWhose(), false, 'the same');
  assert.equal(of({}, { roomsShown: false }), true, 'on the way from the drawing'); assert.equal(of({}, { roomsShown: true }), false);
});
test('a door says which room it opens into, and right and left only when both sides are the same', () => {
  const m = hand({ room: [{ id: 'r1', nameLabel: 'Hall', p: sq(0, 0, 4, 3) }] }), w = wall('v1', [0, 0], [4, 0]), o = { pos: 2 };
  assert.deepEqual(m.openingSides(o, w), ['Into Hall', 'Outwards']); assert.deepEqual(m.openingSides(o, wall('v1', [4, 0], [0, 0])), ['Outwards', 'Into Hall']);
  assert.equal(m.openingSides(o, wall('v2', [0, 9], [4, 9])), null);
});
test('the drawing takes the place of the example without a question, and nothing of the example counts as drawn', async () => {
  const text = await src('drawer.js');
  assert.match(text, /earlier = !example && !!\(k\._data && k\._data\.drawn\)/); assert.match(text, /this\.want = !!this\.plan\.use \|\| this\.example\(\)/);
});
