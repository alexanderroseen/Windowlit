import test from 'node:test';
import assert from 'node:assert/strict';

// The measures of the home (TEMA-SKISS): between the walls of a room, over the outer walls of a building, and in 3D only where there is room for the number.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), { areaText, dimensionsOf, lengthText, ringArea } = await import(W + 'dimensions.js'), { linesFor, place, seen, svgOf } = await import(W + 'scene-measures.js');
const near = (a, b, t = 0.011) => assert.ok(Math.abs(a - b) <= t, `${a} is not ${b}`);

/** A wall as a box, in metres. */
const wall = (x0, z0, x1, z1, y0 = 0, y1 = 2.4) => ({ n: 'wall_1', d: [{ m: 'wall', p: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].flat().map((v) => v * 100), i: [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7] }] });
/** Two rooms of 4 × 3 and 2 × 3 metres in the drawing, outer walls 0.2 and an inner wall of 0.1 in the middle of the lines. */
const home = () => ({ ceilHeight: 2.4, room: [{ id: 'a', nameLabel: 'Kitchen', box: [0, 0, 4, 3] }, { id: 'b', nameLabel: 'Hall', box: [4, 0, 6, 3] }],
  object: [wall(-0.1, -0.1, 6.1, 0.1), wall(-0.1, 2.9, 6.1, 3.1), wall(-0.1, -0.1, 0.1, 3.1), wall(5.9, -0.1, 6.1, 3.1), wall(3.95, 0, 4.05, 1, 0), wall(3.95, 1, 4.05, 2, 2.1), wall(3.95, 2, 4.05, 3, 0), { n: 'sofa', d: [{ m: 'x', p: [50, 0, 50, 60, 0, 50, 60, 0, 250], i: [0, 1, 2] }] }] });

test('a room is measured between its walls and a building over them, with a door in the wall and a sofa in the room', () => {
  const D = dimensionsOf(home()), [a, b] = D.rooms, k = D.bodies[0]; near(a.w, 3.85); near(a.d, 2.8); near(b.w, 1.85); near(a.area, 3.85 * 2.8, 0.03); near(k.w, 6.2); near(k.d, 3.2); assert.equal(D.bodies.length, 1);
});
test('without walls, as between two open rooms, the line of the drawing holds', () => {
  const h = home(); h.object = h.object.filter((_, i) => i < 4); const [a, b] = dimensionsOf(h).rooms; near(a.w, 3.9); near(b.w, 1.9); h.object = []; near(dimensionsOf(h).rooms[0].w, 4); near(dimensionsOf(h).bodies[0].w, 6); assert.deepEqual(dimensionsOf({ room: [] }).rooms, []); assert.deepEqual(dimensionsOf(null).bodies, []);
});
test('an L-shaped room has the area of its outline, whichever way it was drawn', () => {
  const P = [[0, 0], [5, 0], [5, 2], [3, 2], [3, 4], [0, 4]]; for (const poly of [P, [...P].reverse()]) { const r = dimensionsOf({ room: [{ id: 'a', box: [0, 0, 5, 4], poly }], object: [wall(-0.1, -0.1, 5.1, 0.1)] }).rooms[0]; near(r.area, 16 - 0.5); near(r.w, 5); near(r.d, 3.9); } near(ringArea(P), 16);
});
test('a building that stands askew is measured along its own walls', () => {
  const t = 0.4, turn = ([x, z]) => [x * Math.cos(t) - z * Math.sin(t), x * Math.sin(t) + z * Math.cos(t)], poly = [[0, 0], [6, 0], [6, 3], [0, 3]].map(turn), xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  const D = dimensionsOf({ room: [{ id: 'a', poly, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }], object: [] }), [w, d] = [D.bodies[0].w, D.bodies[0].d].sort((a, b) => b - a); near(w, 6); near(d, 3); near(D.rooms[0].area, 18);
});
test('each floor has its own rooms, the lowest unless one is chosen', () => {
  const d = { room: [{ id: 'up', storey: 1, y: 2.7, box: [0, 0, 3, 3] }, { id: 'down', storey: 0, y: 0, box: [0, 0, 5, 3] }], object: [] }; assert.equal(dimensionsOf(d).rooms[0].id, 'down'); assert.equal(dimensionsOf(d, 1).rooms[0].id, 'up'); assert.equal(dimensionsOf(d, 1).bodies[0].y, 2.7);
});
test('metres, or feet and inches where the home measures in miles', () => {
  const us = { config: { unit_system: { length: 'mi' } } }; assert.match(lengthText({}, 3.856), /^3[.,]86 m$/); assert.equal(lengthText(us, 3.0479), '10′ 0″', 'never 9 feet 12'); assert.equal(lengthText(us, 3.86), '12′ 8″'); assert.match(areaText({}, 10.78), /^10[.,]8 m²$/); assert.equal(areaText(us, 10), '108 ft²');
});
test('from outside the measures lie at the sides that are seen, and rooms have none', () => {
  const l = linesFor(dimensionsOf(home()), [3, 8, 20], false); assert.ok(l.every((x) => !x.room)); const w = l.find((x) => Math.abs(x.m - 6.2) < 0.02); assert.equal(w.ways.length, 1); assert.ok(w.ways[0].a[1] > 3.1, 'in front of the house');
  const inside = linesFor(dimensionsOf(home()), [3, 8, 20], true); assert.equal(inside.filter((x) => x.room).length, 4); assert.equal(inside[0].ways.length, 2, 'behind it when the nearest has no room'); assert.deepEqual([...new Set(linesFor(dimensionsOf(home()), [3, 8, 20], 'b').map((x) => x.room))], ['b'], 'close to a room only its own');
});
test('a building behind another has no measure across the roof of the first', () => {
  const D = dimensionsOf({ room: [{ id: 'a', body: 'house', box: [0, 0, 10, 8] }, { id: 'b', body: 'shed', box: [3, -5, 6, -3] }], object: [] }), low = linesFor(D, [5, 5, 25], false), high = linesFor(D, [5, 60, 25], false), shed = (l) => l.filter((x) => x.m < 4).length; assert.equal(shed(low), 0); assert.ok(shed(high) > 0);
});
test('a number is only there when its line is longer, in the frame, and never on a mark or on another number', () => {
  const at = ([x, , z]) => [x * 100, z * 100], line = (m, x, more) => ({ m, y: 0, text: '4 m', size: m, ways: [{ a: [x, 1], b: [x + m, 1] }], ...more }), wide = () => 40, F = [0, 0, 1000, 600], go = (l, marks, f = F) => place(l, at, wide, 13, f, marks);
  assert.equal(go([line(4, 1)]).length, 1); assert.equal(go([line(0.4, 1)]).length, 0, 'shorter than its number'); assert.equal(go([line(1, 1, { room: 'a' })]).length, 0, 'a room waits until it is larger'); assert.equal(go([line(1.3, 1, { room: 'a' })]).length, 1);
  assert.equal(go([line(4, 1), line(4, 1)]).length, 2, 'beside each other on the same line'); assert.equal(go([line(0.6, 1), line(0.6, 1)]).length, 1); const [p] = go([line(4, 1)], [[280, 80, 320, 120]]); assert.ok(Math.abs(p.x - 300) > 40, 'moved from the lamp'); assert.equal(go([line(4, 1)], [[0, 0, 1000, 600]]).length, 0);
  const [cut] = go([line(20, -15)]); assert.ok(cut.x > 100 && cut.x < 400, 'in the middle of the part that is seen'); assert.equal(go([line(4, 30)]).length, 0); assert.equal(place([line(4, 1)], () => null, wide, 13, F).length, 0, 'behind the eye');
  const back = place([{ ...line(4, 1), ways: [{ a: [5, 1], b: [1, 1] }] }], at, wide, 13, F)[0]; assert.ok(Math.abs(back.turn) <= 90, 'never upside down'); assert.deepEqual(seen([0, 0], [10, 0], [2, -1, 5, 1]), [0.2, 0.5]); assert.match(svgOf([{ ...p, text: '<b>' }], at, 13), /&lt;b/);
});
test('the switch is only there in Sketch, and is kept on the screen', async () => {
  const { themeHtml } = await import(W + 'theme-choice.js'), { measuresOn, setMeasures } = await import(W + 'themes.js'), at = (look, measures) => themeHtml({ look, mode: 'light', admin: false, all: false, locked: false, screen: '', home: 'graphite', measures });
  assert.ok(!at('neon', true).includes('data-tema-matt')); assert.match(at('sketch', true), /data-tema-matt checked/); assert.match(at('sketch', false), /data-tema-matt>/);
  const kept = {}; globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; }, removeItem: (k) => { delete kept[k]; } }; setMeasures(false); assert.equal(measuresOn(), false); assert.deepEqual(kept, { sg_look_measures: 'off' }); setMeasures(true); assert.equal(measuresOn(), true); assert.deepEqual(kept, {});
});
