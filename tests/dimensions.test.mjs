import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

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
test('with the rooms apart a measure goes with its room in one piece, also an end on the wall to the next room', () => {
  const D = dimensionsOf(home()), lines = linesFor(D, [3, 8, 20], true), [a, b] = D.rooms, left = Math.min(a.box[0], b.box[0]), first = a.box[0] === left ? a : b, next = first === a ? b : a, edge = Math.max(first.box[2], next.box[0]);
  const shift = (x) => (x < edge ? [-1, 0, 0] : [1, 0.5, 0]), out = apartLines(lines, D.rooms, shift, true), of = (l, id) => l.filter((x) => x.room === id);
  assert.ok(lines.some((l) => l.size >= 1000)); assert.ok(out.every((l) => l.room), 'the house has come apart and has no width'); assert.ok(apartLines(lines, D.rooms, shift, false).some((l) => l.size >= 1000), 'floors apart: it still has one');
  for (const [r, dx, dy] of [[first, -1, 0], [next, 1, 0.5]]) of(out, r.id).forEach((l, i) => { const was = of(lines, r.id)[i]; near(l.y, was.y + dy); l.ways.forEach((w, j) => { near(w.a[0], was.ways[j].a[0] + dx); near(w.b[0], was.ways[j].b[0] + dx); }); });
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

// Outdoors (SKISS-MATT-UTE): the decks, the sides of the plot and the shortest way from a building to its boundary.
globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const { apartLines, textOf } = await import(W + 'scene-measures.js'), { buildHouseEverything, readPlan } = await import(W + 'planbuild.js'), { readFileSync } = await import('node:fs');
const example = async (f, change = () => {}) => { const raw = JSON.parse(readFileSync(new URL('../demo_homes/' + f, W))), p = raw.plan || raw; change(p); return dimensionsOf(await buildHouseEverything(await readPlan(p), {})); };
const box = (x, z, w, d) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]], spin = (t, P) => P.map(([x, z]) => [x * Math.cos(t) - z * Math.sin(t), x * Math.sin(t) + z * Math.cos(t)]), ring = (r, n, x = 0, z = 0) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 2 * Math.PI), z + r * Math.sin(i / n * 2 * Math.PI)]);
/** The first example home with one deck of this outline, far from the house. */
const deck = async (p, more = {}) => (await example('show-home.json', (h) => { h.deck = [{ id: 'd', p, h: 0.3, railing: 'none', ...more }]; })).decks;
/** The two rooms above, 6.2 × 3.2 over the walls from (−0.1, −0.1), on a plot. */
const on = (plotBoundary, more = {}) => dimensionsOf({ ...home(), plotBoundary, ...more });
const lengths = (l) => l.map((s) => s.m).sort((a, b) => a - b), all = (l, want, t) => { assert.equal(l.length, want.length, `${l} is not ${want}`); l.forEach((v, i) => near(v, want[i], t)); };

test('the decks and plots of the example homes have the sizes they were drawn with', async () => {
  const a = await example('show-home.json'); assert.deepEqual(a.decks.map((k) => k.id), ['deck', 'entrance']); near(a.decks[0].w, 6.5); near(a.decks[0].d, 3.45); all(lengths(a.plot.sides), [25, 25, 29, 29]); assert.equal(a.plot.rough, true); assert.equal(a.plot.gaps.length, 2); near(a.plot.gaps[0].m, 4.85); near(a.plot.gaps[1].m, 2.7);
  const b = await example('villa-1-storey.json'); assert.deepEqual(b.decks.map((k) => [k.id, k.w.toFixed(2), k.d.toFixed(2)].join(' ')), ['terrace 4.40 1.15', 'low 4.40 3.40', 'porch 1.70 1.10'], 'and the two steps have none'); all(lengths(b.plot.sides), [24.5, 24.5, 35, 35]); assert.equal(b.plot.gaps.length, 3);
});
test('a home without a plot has no measure of one, and neither has a flat, a floor upstairs or a home without rooms', async () => {
  for (const f of ['flat-2-rooms.json', 'flat-two-levels.json', 'studio-stairs.json']) { const D = await example(f); assert.equal(D.plot, null, f); assert.deepEqual(D.decks, [], f); assert.ok(linesFor(D, [30, 20, 40], false).every((l) => l.size >= 1000), f); }
  assert.equal(on(undefined).plot, null); assert.equal(on([[0, 0], [1, 1]]).plot, null); assert.equal(on(box(-5, -5, 20, 20), { type: 'apartment' }).plot, null); assert.equal(dimensionsOf({ room: [], plotBoundary: box(0, 0, 9, 9) }).plot, null);
  const d = { ...home(), plotBoundary: box(-5, -5, 20, 20) }; d.room.push({ id: 'up', storey: 1, y: 2.7, box: [0, 0, 4, 3] }); assert.equal(dimensionsOf(d, 1).plot, null); assert.ok(dimensionsOf(d, 0).plot);
});
test('an L-shaped deck has its whole length and width, straight or askew, with the lines from its own corners', async () => {
  const L = [[0, 0], [6, 0], [6, 2], [2.5, 2], [2.5, 5], [0, 5]].map(([x, z]) => [x + 10, z + 13]);
  for (const p of [L, [...L].reverse(), spin(0.3, L)]) { const [k] = await deck(p); all([k.w, k.d].sort((a, b) => a - b), [5, 6], 0.02); assert.equal(k.ring.length, 6); }
  const D = await example('show-home.json', (h) => { h.deck = [{ id: 'd', p: L, h: 0.3, railing: 'none' }]; }), lines = linesFor(D, [30, 60, 40], false).filter((l) => l.size < 0 && l.size > -1900);
  assert.equal(lines.length, 2); for (const l of lines) for (const w of l.ways) { near(Math.hypot(w.a[0] - w.b[0], w.a[1] - w.b[1]), l.m); for (const f of w.from) assert.ok(D.decks[0].ring.some((q) => Math.hypot(q[0] - f[0], q[1] - f[1]) < 0.001), 'a help line starts at a corner of the deck'); }
});
test('a deck with slanting sides has the length of each, a round one the way across, and one with a free shape none', async () => {
  const [skew] = await deck([[10, 13], [15, 13], [14, 16], [10, 16]]); assert.equal(skew.w, undefined); all(lengths(skew.sides), [3, Math.hypot(1, 3), 4, 5], 0.02);
  const [round] = await deck(ring(2, 48, 14, 15)); near(round.round, 4, 0.02); assert.equal(round.w, undefined);
  assert.deepEqual(await deck(ring(1, 48).map(([x, z]) => [14 + x * 3, 15 + z * 1.5])), [], 'an oval');
  const [bow] = await deck([[10, 13], [16, 13], ...ring(3, 48, 13, 15).slice(0, 25)]); assert.ok(bow.sides.every((s) => s.m > 1.9) && bow.sides.length === 3, 'a curved side has no length, the straight ones have'); assert.deepEqual(await deck(box(10, 13, 3, 0.4)), [], 'a step');
});
test('loose boards and what stands on a deck are no decks', () => {
  const top = (n, x, z, w, d, y = 30) => ({ n, d: [{ m: 'wood', p: box(x, z, w, d).flatMap(([a, b]) => [a * 100, y, b * 100]), i: [0, 1, 2, 0, 2, 3] }] }), of = (...o) => dimensionsOf({ ...home(), object: o }).decks.map((k) => k.id);
  assert.deepEqual(of(top('dack_a', 0, 5, 5, 4), top('dack_a_sofa', 1, 6, 2, 1, 70), top('dack_a_garage', 5, 5, 3, 3)), ['a', 'a_garage']); const boards = top('dack_b', 0, 5, 5, 0.1); boards.d.push(...[1, 2, 3].map((k) => top('', 0, 5 + k * 0.12, 5, 0.1).d[0])); assert.deepEqual(of(boards), []); assert.deepEqual(of({ n: 'dack_c' }, { n: 'dack_d', d: [{}] }), []);
});
test('a slanting plot has the length of each side, and the way to it is measured square to the boundary', () => {
  const P = [[-6, -5], [12, -8], [14, 9], [-4, 10]], D = on(P), side = (i) => Math.hypot(P[(i + 1) % 4][0] - P[i][0], P[(i + 1) % 4][1] - P[i][1]); all(D.plot.sides.map((s) => s.m), [0, 1, 2, 3].map(side));
  const [g] = D.plot.gaps, far = (p, a, b) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]); near(g.m, Math.min(...[0, 1, 2, 3].flatMap((i) => box(-0.1, -0.1, 6.2, 3.2).map((p) => far(p, P[i], P[(i + 1) % 4]))))); near(Math.hypot(g.a[0] - g.b[0], g.a[1] - g.b[1]), g.m);
  near(on(box(-3, -5, 20, 20)).plot.gaps[0].m, 2.9); near(on(box(-3, -5, 20, 20)).plot.gaps[0].a[1], 1.5, 0.02);   // from the middle of the wall
  assert.deepEqual(lengths(on([[-6, -5], [3, -5], [14, -5], [14, 9], [-6, 9]]).plot.sides).map(Math.round), [14, 14, 20, 20], 'a point on a straight side is no corner'); assert.deepEqual(on(ring(20, 60)).plot.sides, [], 'a round one'); near(on(ring(20, 60, 3, 1.5)).plot.gaps[0].m, 20 - Math.hypot(3.1, 1.6), 0.06);
});
test('the way to the boundary starts at the real wall of an L-shaped house, and there is none from a building outside the plot or on its boundary', () => {
  const room = [{ id: 'a', poly: [[0, 0], [8, 0], [8, 3], [3, 3], [3, 8], [0, 8]], box: [0, 0, 8, 8] }], D = dimensionsOf({ room, object: [], plotBoundary: [[-9, -9], [12, -9], [12, 5], [6, 12], [-9, 12]] }), [g] = D.plot.gaps; assert.ok(g.m > 2.5); assert.ok(g.a[0] <= 8 && (g.a[0] <= 3 || g.a[1] <= 3), 'not from the corner of the box around it');
  assert.deepEqual(on(box(2, -5, 20, 20)).plot.gaps, []); assert.deepEqual(on(box(-0.1, -5, 20, 20)).plot.gaps, []); assert.deepEqual(on(box(30, 30, 9, 9)).plot.gaps, []); assert.deepEqual(on([[-5, -5], [2, 1], [15, -5], [15, 15], [-5, 15]]).plot.gaps, [], 'a corner of the plot in the house');
  const two = { room: [{ id: 'a', storey: 0, y: 0, box: [0, 0, 6, 5] }, { id: 'b', storey: 1, y: 2.7, box: [0, 0, 8, 5] }, { id: 'c', storey: 1, y: 2.7, box: [8, 0, 9, 5], outdoor: true }], object: [], plotBoundary: box(-9, -9, 20, 30) }; near(dimensionsOf(two).plot.gaps[0].m, 3);
});
test('a plot nobody has measured says about, in tenths or half feet; one that is measured or from a map does not', () => {
  const us = { config: { unit_system: { length: 'mi' } } }, P = box(-5, -5, 20.04, 20), of = (more) => linesFor(on(P, more), [3, 60, 20], false).filter((l) => l.size < -1900), text = (h, l) => l.map((x) => textOf(h, x));
  const rough = text({}, of({})); assert.equal(rough.length, 5); assert.ok(rough.every((x) => /^about [\d.,]+ m$/.test(x)), rough.join()); assert.ok(rough.includes('about 20 m')); assert.ok(text(us, of({})).includes('about 65′ 6″'));
  for (const more of [{ plotBoundary_measured: true }, { plotBoundary_sources: [['The land registry', 'used', '']] }]) assert.ok(text({}, of(more)).every((x) => !x.includes('about'))); assert.equal(on(P, { plotBoundary_sources: [] }).plot.rough, true); assert.match(textOf({}, linesFor(on(P), [3, 60, 20], false)[0]), /^6[.,]20 m$/, 'the house is measured');
});
test('a box in the measuring guide says that the plot is measured, and takes about away', async () => {
  const { normPlan, buildHouseEverything } = await import(W + 'planbuild.js'), { rows } = await import(W + 'measure-guide.js'), raw = JSON.parse(await readFile(new URL('../demo_homes/show-home.json', W), 'utf8')), house = async (measure) => { const p = normPlan({ ...(raw.plan || raw), measure }); return [rows(p).map((r) => r[0]), await buildHouseEverything(p, {})]; };
  const [asked, drawn] = await house({}), [, ticked] = await house({ 'plot:drawn': true }); assert.ok(asked.includes('plot:drawn') && !asked.includes('plot')); assert.equal(dimensionsOf(drawn).plot.rough, true); assert.equal(dimensionsOf(ticked).plot.rough, false);
});
test('outdoors the buildings go first, then the decks, the way to the boundary and the plot; close to a room there are none', async () => {
  const D = await example('villa-1-storey.json'), kind = (l) => (l.size >= 1000 ? 0 : l.room ? 1 : l.size > -1000.1 && l.size < 0 ? 2 : l.size > -2000.1 ? 3 : 4), order = (l) => l.map(kind); for (const inside of [false, true]) { const o = order(linesFor(D, [5, 60, 5], inside)); assert.deepEqual(o, [...o].sort((a, b) => a - b)); for (const k of [0, 2, 3, 4]) assert.ok(o.includes(k), `${k}`); }
  assert.ok(linesFor(D, [5, 60, 5], D.rooms[0].id).every((l) => l.room === D.rooms[0].id));
});
test('a line outdoors that the house hides is left out, and one on a slope follows the ground', () => {
  const D = on(box(-5, -8, 20, 20)), sides = (eye) => linesFor(D, eye, false).filter((l) => l.size < -2900).flatMap((l) => l.ways.map((w) => (w.a[1] + w.b[1]) / 2)); assert.ok(!sides([5, 2, 25]).some((z) => z < -8), 'behind the house'); assert.ok(sides([5, 60, 25]).some((z) => z < -8), 'seen over the roof');
  const at = ([x, y, z]) => [x * 100, z * 100 - y * 100], [p] = place([{ m: 4, y: 0, text: '4 m', size: 1, ways: [{ a: [1, 3, 1], b: [5, 3] }] }], at, () => 40, 13, [0, 0, 1000, 600]); assert.deepEqual([p.p, p.q], [[100, 200], [500, 300]]);
});
