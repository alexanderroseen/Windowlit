import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The areas and the paint of each room (RUM-MANGD). The numbers called "by hand" are worked out from the drawing with a pencil: the lines of the walls less half their thickness, times the height, less what is cut out.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.sgD = '.';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), F = W + 'fn/';
const A = await import(F + 'room-amounts.js'), B = await import(F + 'planbuild.js'), { planForm } = await import(F + 'planbuild-format.js');
const MILES = { config: { unit_system: { length: 'mi' } } }, near = (a, b, by, m) => assert.ok(Math.abs(a - b) <= by, `${m}: ${a} is not ${b}`);
const home = async (n) => ({ _data: await B.buildHouseEverything(await B.readPlan(JSON.parse(readFileSync(new URL('demo_homes/' + n + '.json', W), 'utf8')))) });
const drawn = async (R, more = {}) => ({ _data: await B.buildHouseEverything(planForm({ v: 2, use: true, bodies: [{ id: 'k1', floors: 1, ceiling: 2.4, roof: more.roof || { shape: 'flat' } }], walls: [...R.map((a, i) => ({ id: 'w' + i, a, b: R[(i + 1) % R.length], t: 0.3, floor: 0, ...more.wall })), ...(more.walls || [])], rooms: more.rooms || [{ id: 'a', name: more.name || 'Den', floor: 0, p: R }], openings: more.openings || [] })) });
const BOX = [[0, 0], [8, 0], [8, 6], [0, 6]], tan = (g) => Math.tan(g * Math.PI / 180);

test('by hand 1: the kitchen of the show home, open to the living room, with two windows', async () => {
  // 6.5 × 3.6 to the middle of the walls. Outer walls 0.30, the wall to the hall 0.12, no wall to the living room: 6.5 - 0.15 - 0.06 = 6.29 and 3.6 - 0.15 = 3.45
  const r = A.amountsOf(await home('show-home')).find((q) => q.id === 'kitchen'), gross = (6.29 + 2 * 3.45) * 2.5, holes = 2.2 * 1.05 + 1.2 * 1.3;
  near(r.floor, 21.70, 0.01, 'floor'); near(gross, 32.975, 1e-9, 'gross'); near(r.openings, holes, 0.005, 'openings'); near(r.wall, 29.105, 0.005, 'wall'); assert.equal(r.wet, false);
  assert.equal(A.paintText(null, A.litres(null, r.wall, { coats: 2, covers: 8 })), '7.3 l');   // 29.105 × 2 / 8 = 7.28
});
test('by hand 2: the bathroom of the villa, a wet room with a window and three doors', async () => {
  // 3 × 5 to the middle of the walls. 3 - 2 × 0.075 = 2.85 and 5 - 0.15 - 0.075 = 4.775. The model is in whole centimetres, so half of a wall of 0.15 can be 0.07
  const r = A.amountsOf(await home('villa-1-storey')).find((q) => q.id === 'bathroom'), holes = 0.8 * 0.6 + 3 * 0.9 * 2.1;
  near(r.floor, 13.61, 0.03, 'floor'); near(r.openings, holes, 0.005, 'openings'); near(r.wall, 2 * (2.85 + 4.775) * 2.5 - holes, 0.03, 'wall'); near(r.wall, 31.975, 0.03, 'wall'); assert.equal(r.wet, true);
  assert.equal(A.paintText(null, A.litres(null, r.wall, { coats: 2, covers: 8 })), '8 l');
});
test('by hand 3: an attic with low walls under a gable roof, and a window in one gable', async () => {
  // Inside 7.7 × 5.7. The roof begins at 1.2 at the outside and rises 35°; it is 0.18 thick and the ceiling hangs 0.01 under it. Flat ceiling at 2.4 (0.005 under)
  const r = A.amountsOf(await drawn(BOX, { roof: { shape: 'gable', pitch: 35, ridge: 'x', wall_height: 1.2 }, openings: [{ id: 'f', wall: 'w1', type: 'window', pos: 3, width: 1, height: 1.2, sill: 0.9 }] }))[0];
  const low = 1.2 - 0.19 + 0.3 * tan(35), high = 2.395, run = (high - low) / tan(35), gable = 5.7 * high - run * (high - low);
  near(low, 1.220, 0.001, 'the low wall'); near(gable, 11.68, 0.01, 'a gable'); near(r.floor, 43.89, 0.01, 'floor'); near(r.openings, 1.2, 0.005, 'openings'); near(r.wall, 2 * 7.7 * low + 2 * gable - 1.2, 0.02, 'wall'); near(r.wall, 40.95, 0.02, 'wall');
});
test('a room that is open up to the roof beside a loft has the gable too, and under the loft only what is below it', async () => {
  // A house of two floors, the loft over the half to the left. Each wall by itself: left under the loft, front and back half under it and half up to the roof, right up to the ridge
  const at = [0, 1].flatMap((s) => BOX.map((a, i) => ({ id: `w${s}${i}`, a, b: BOX[(i + 1) % 4], t: 0.3, floor: s }))), rooms = [{ id: 'a', name: 'A', floor: 0, p: BOX }, { id: 'loft', name: 'Loft', floor: 1, p: [[0, 0], [4, 0], [4, 6], [0, 6]] }];
  const d = await B.buildHouseEverything(planForm({ v: 2, use: true, bodies: [{ id: 'k1', floors: 2, ceiling: 2.4, roof: { shape: 'gable', pitch: 35, ridge: 'x' } }], walls: at, rooms, openings: [] })), r = A.amountsOf({ _data: d }).find((q) => q.id === 'a');
  const under = 2.395, eaves = 5.1 - 0.19, high = eaves + 0.3 * tan(35), right = 5.7 * eaves + tan(35) * (3.15 ** 2 - 0.3 ** 2); near(right, 34.87, 0.01, 'the right wall'); near(r.wall, 5.7 * under + 2 * 3.85 * (under + high) + right, 0.15, 'wall'); near(r.openings, 0, 0.01, 'openings');
});
test('under the low side of a roof the wall goes up to the ceiling', async () => {
  const r = A.amountsOf(await home('show-home')).find((q) => q.id === 'garage'); near(r.wall, (2 * 5.95 + 6.2) * 2.9 + 6.2 * 2.5 - 4.6 * 2.1 - 0.9 * 2.1, 0.01, 'the garage: its floor lies lower, and the wall of the house begins on its foundation');
});
test('a side without a wall is no wall and no opening, and a passage up to the ceiling is neither', async () => {
  const by = Object.fromEntries(A.amountsOf(await home('show-home')).map((r) => [r.id, r])); near(by.living_room.wall + by.living_room.openings, (6.29 + 2 * 4.25) * 2.5, 0.01, 'three sides');
  const k = await drawn(BOX, { openings: [{ id: 'p', wall: 'w0', type: 'door', passage: 'ceiling', pos: 4, width: 2 }] }), r = A.amountsOf(k)[0]; near(r.wall, (2 * (7.7 + 5.7) - 2) * 2.4, 0.01, 'wall'); near(r.openings, 0, 1e-6, 'openings');
});
test('a wall between two rooms is counted once in each, also a thinner one that goes on from a thick one', async () => {
  const rooms = [{ id: 'a', name: 'A', floor: 0, p: [[0, 0], [5, 0], [5, 6], [0, 6]] }, { id: 'b', name: 'B', floor: 0, p: [[5, 0], [8, 0], [8, 6], [5, 6]] }];
  for (const walls of [[{ id: 'm', a: [5, 0], b: [5, 6], t: 0.1, floor: 0 }], [{ id: 'm', a: [5, 0], b: [5, 4], t: 0.3, floor: 0 }, { id: 'n', a: [5, 4], b: [5, 6], t: 0.1, floor: 0 }]]) {
    const l = A.amountsOf(await drawn(BOX, { rooms, walls })), h = walls[0].t / 2; near(l[0].wall, 2 * (5 - 0.15 - h + 5.7) * 2.4, 0.03, 'A'); near(l[1].wall, 2 * (3 - 0.15 - h + 5.7) * 2.4, 0.03, 'B');
  }
});
test('the panels of a facade and a home that stands askew change nothing', async () => {
  const flat = A.amountsOf(await drawn(BOX))[0].wall, turn = ([x, z]) => [x * Math.cos(0.5) - z * Math.sin(0.5), x * Math.sin(0.5) + z * Math.cos(0.5)]; near(flat, 2 * (7.7 + 5.7) * 2.4, 0.01, 'straight');
  for (const facade of ['panel', 'lap', 'brick', 'stone']) { const k = await drawn(BOX, { wall: { facade } }); assert.ok(k._data.object.some((o) => o.core), facade); near(A.amountsOf(k)[0].wall, flat, 0.01, facade); } near(A.amountsOf(await drawn(BOX.map(turn)))[0].wall, flat, 0.15, 'askew');
});
test('every room of every example home has numbers that hold together, and a balcony has none', async () => {
  for (const n of ['show-home', 'flat-2-rooms', 'flat-two-levels', 'villa-1-storey', 'studio-stairs']) {
    const k = await home(n), l = A.amountsOf(k), out = k._data.room.filter((r) => r.outdoor); assert.equal(l.length, k._data.room.length - out.length, n);
    for (const r of l) { assert.ok([r.floor, r.wall, r.openings].every((v) => Number.isFinite(v) && v >= 0), r.id); assert.ok(r.wall > 5 && r.wall + r.openings < 2.7 * 4.5 * Math.sqrt(r.floor) * 1.5, `${n} ${r.id} ${r.wall}`); }
  }
  assert.deepEqual(A.amountsOf(null), []); assert.deepEqual(A.amountsOf({ _data: { room: [], object: [] } }), []);
});
test('a shower makes any room a wet room, and a kitchen is none', async () => {
  const k = await drawn(BOX, { name: 'Office' }), b = k._data.room[0].box, at = { x: (b[0] + b[2]) / 2, z: (b[1] + b[3]) / 2, y: 0 }; assert.equal(A.amountsOf(k)[0].wet, false);
  assert.equal(A.amountsOf({ ...k, _fmStorage: { s: { type: 'shower', ...at } } })[0].wet, true); assert.equal(A.amountsOf({ ...k, _fmStorage: { s: { type: 'sinkUnit', ...at } } })[0].wet, false);
});
test('paint follows the coats and how far it goes, is rounded up, and is in gallons where rooms are in feet', () => {
  assert.equal(A.litres(null, 40, { coats: 1, covers: 8 }), 5); assert.equal(A.litres(null, 40, { coats: 3, covers: 10 }), 12); assert.equal(A.paintText(null, 7.21), '7.3 l'); assert.equal(A.paintText(null, 7.2), '7.2 l');
  // 350 ft² is 32.516 m²: two coats on it are two gallons
  assert.equal(A.paintText(MILES, A.litres(MILES, 350 * 0.09290304, { coats: 2, covers: 350 })), '2 gal');
});
const O = { coats: 2, covers: 8, floorName: (s) => 'Floor ' + s, name: 'A <home>', date: 'today' };
const rooms = (n, storey = 0) => Array.from({ length: n }, (_, i) => ({ id: 'r' + i, name: 'Room ' + i, storey, floor: 10, wall: 30, openings: 2, wet: i === 0 }));
test('the sums are those of the rooms, with the wet rooms apart, and one coat is said as one', () => {
  const T = A.amountsTable(null, rooms(3), O); assert.deepEqual(T.sums.map((r) => [r.name, r.floor, r.wall, r.paint]), [['All rooms', '30 m²', '90 m²', '22.5 l'], ['Of that in dry rooms', '20 m²', '60 m²', '15 l'], ['Of that in wet rooms', '10 m²', '30 m²', '7.5 l']]);
  assert.match(T.notes[0], /2 coats.*litre covers 8 m²/); assert.match(A.amountsTable(null, rooms(3), { ...O, coats: 1 }).notes[0], /one coat/); assert.match(A.amountsTable(MILES, rooms(3), { ...O, covers: 350 }).notes[0], /gallon covers 350 ft²/);
  assert.equal(A.amountsTable(null, rooms(3).slice(1), O).sums.length, 1); assert.equal(A.amountsTable(null, rooms(1), O).sums.length, 1); assert.equal(T.rows.some((r) => r.heading), false); assert.equal(A.amountsTable(null, [...rooms(2), ...rooms(2, 1)], O).rows.filter((r) => r.heading).length, 2);
});
test('on paper: every room is there once, nothing is outside the sheet, and a large home goes on to the next one', () => {
  for (const [n, paper, h] of [[1, 'a4'], [33, 'a4'], [34, 'a4'], [35, 'a4'], [38, 'a4'], [39, 'a4'], [90, 'a4'], [90, 'a3'], [40, undefined, MILES]]) {
    const l = [...rooms(n), ...rooms(3, 1).map((r) => ({ ...r, name: 'Up ' + r.name }))], s = A.amountSheets(h, l, { ...O, paper }), all = s.map((p) => p.svg).join('');
    for (const r of l) assert.equal(all.split(`>${r.name}<`).length, 2, `${n} ${paper}: ${r.name}`); assert.equal(all.split('>All rooms<').length, 2); assert.doesNotMatch(all, /NaN|undefined|A <home>/); if (n === 90 && paper === 'a4') assert.ok(s.length > 2);
    for (const { svg, page } of s) for (const [, x, y] of svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"/g)) assert.ok(+x <= page[0] - 10 + 0.01 && +y <= page[1] - 10, `${n} ${paper}: ${x} ${y} of ${page}`);
    for (const { svg } of s) { const t = [...svg.matchAll(/y="[\d.]+" font-size="([\d.]+)" font-weight="600">([^<]*)</g)].map((m) => m[2]), last = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].pop()[1]; assert.ok(t.length); assert.notEqual(last, 'Floor 1', 'a heading alone at the foot'); }
  }
  assert.deepEqual(A.amountSheets(null, [], O), []);
});
test('the table on the screen has names as text, headings for rows and columns, and says wet room in words', async () => {
  const { tableHtml } = await import(F + 'plan-sheet-view.js'), s = tableHtml(A.amountsTable(null, [{ ...rooms(1)[0], name: '<b>' }, ...rooms(3).slice(1)], O));
  assert.ok(s.includes('&lt;b&gt;<small>wet room</small>')); assert.equal(s.split('scope="col"').length, 5); assert.equal(s.split('scope="row"').length, 7); assert.ok(s.includes('30 m²<small>openings: 2 m²</small>'));
});
/** A box as openUpDialog makes it, as far as this one uses it. */
function box() {
  const parts = {}, listen = {}, part = (q) => (parts[q] ??= { hidden: false, dataset: {}, innerHTML: '', textContent: '', focus() {} }); let html = '', reply;
  const el = { querySelector: (q) => (q.startsWith('.') && !html.includes(`class="${q.slice(1)}`) ? null : part(q)), querySelectorAll: (q) => (q === '[data-ps-in]' ? [part('d'), part('t')] : []), addEventListener: (n, f) => { listen[n] = f; } }; part('d').dataset.psIn = 'drawing'; part('t').dataset.psIn = 'table';
  return { part, html: () => html, press: async (v) => { reply(v); await new Promise((r) => setTimeout(r)); }, set: async (ps, value) => { const target = Object.assign(part(`[data-ps=${ps}]`), { dataset: { ps }, value }); const event = { target }, done = listen.change(event); event.target = null; await done; return target.value;   /* as in a browser: inside the card an event has no target once it has been sent */ }, dlg: { el, onClose() {}, content: (s) => { html = s; return new Promise((ok) => { reply = ok; }); } } };
}
test('in the box: the table comes the first time it is chosen, also when nothing else is touched', async () => {
  const { open } = await import(F + 'plan-sheet-view.js'), b = box(), was = [URL.createObjectURL, URL.revokeObjectURL]; URL.createObjectURL = () => 'blob:x'; URL.revokeObjectURL = () => {};
  try { open(await home('villa-1-storey'), null, () => b.dlg); await new Promise((r) => setTimeout(r)); assert.equal(await b.set('view', 'table'), 'table'); assert.equal(b.part('t').hidden, false); assert.match(b.part('.pstabell').innerHTML, /Bathroom/); }
  finally { [URL.createObjectURL, URL.revokeObjectURL] = was; }
});
test('in the box: the table comes when it is asked for, follows the choices, keeps them, and is what is saved', async () => {
  const { open } = await import(F + 'plan-sheet-view.js'), k = await home('villa-1-storey'), b = box(), saved = [], was = [globalThis.document, URL.createObjectURL, URL.revokeObjectURL]; Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'x' }, configurable: true });
  const blobs = [], printed = []; URL.createObjectURL = (v) => { blobs.push(v); return 'blob:x'; }; URL.revokeObjectURL = () => {}; globalThis.document = { querySelector: () => null, createElement: () => ({ dataset: {}, style: {}, setAttribute() {}, addEventListener() {}, set srcdoc(v) { printed.push(v); }, click() { saved.push(this.download); }, remove() {} }), body: { append() {} } };
  try {
    open(k, null, () => b.dlg); await new Promise((r) => setTimeout(r)); assert.equal(b.part('d').hidden, false); assert.equal(b.part('t').hidden, true); assert.match(b.part('.psskala').textContent, /^Scale 1:/);
    const first = b.set('view', 'table'); b.part('[data-ps=view]').value = 'drawing'; await first; assert.equal(b.part('t').hidden, true, 'back to the drawing while the table was fetched');
    await b.set('view', 'table'); assert.equal(b.part('d').hidden, true); assert.equal(b.part('t').hidden, false); const two = b.part('.psskala').textContent; assert.match(two, /^All rooms: [\d.]+ l$/); assert.match(b.part('.pstabell').innerHTML, /Bathroom/);
    await b.set('coats', '1'); near(parseFloat(b.part('.psskala').textContent.slice(11)) * 2, parseFloat(two.slice(11)), 0.21, 'half'); assert.equal(await b.set('covers', 'x'), 8); assert.equal(await b.set('covers', '500'), 20); assert.equal(await b.set('covers', '6.5'), 6.5); const now = b.part('.psskala').textContent;
    await b.press('save'); assert.deepEqual(saved, ['areas-and-paint.svg'].map((n) => (k._data.nameLabel ? saved[0] : n))); assert.match(saved[0], /areas-and-paint\.svg$/); assert.match(await blobs.at(-1).text(), /All rooms/); assert.equal(b.part('.psskala').textContent, now); assert.match(b.html(), /value="table" selected/); assert.match(b.html(), /value="6.5"/); assert.match(b.html(), /<option value="1" selected>1</);
    await b.press('read'); assert.match(printed[0], /All rooms/); assert.match(printed[0], /size:210mm 297mm/);
    await b.set('view', 'drawing'); assert.match(b.part('.psskala').textContent, /^Scale 1:/); await b.press('read'); assert.doesNotMatch(printed[1], /All rooms/);
  } finally { [globalThis.document, URL.createObjectURL, URL.revokeObjectURL] = was; }
});
