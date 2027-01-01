import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The drawing with measures on paper (SKISS-EXPORT): a true scale, the measures of dimensions.js, every room by name, for every kind of home.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { floorsOf, planSheet, slice, whole } = await import(W + 'fn/plan-sheet.js'), B = await import(W + 'fn/planbuild.js'), { dimensionsOf, ringArea, lengthText } = await import(W + 'fn/dimensions.js');
globalThis.sgD = '.';
const home = async (n) => B.buildHouse(await B.readPlan(JSON.parse(readFileSync(new URL('demo_homes/' + n + '.json', W), 'utf8'))));
const I = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 0, 3, 5, 0, 5, 4, 3, 2, 6, 3, 6, 5, 2, 1, 7, 2, 7, 6, 1, 0, 4, 1, 4, 7];
const box = (x0, z0, x1, z1, y0, y1) => ({ p: [[x0, y0, z0], [x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].flat().map((v) => v * 100), i: I });
/** One room of w × d inside walls of 0.2, turned by t. */
const single = (w, d, t = 0, name = 'Den') => {
  const turn = (x, z) => [x * Math.cos(t) - z * Math.sin(t), x * Math.sin(t) + z * Math.cos(t)], wall = (...a) => { const b = box(...a); for (let q = 0; q < b.p.length; q += 3) [b.p[q], b.p[q + 2]] = turn(b.p[q], b.p[q + 2]); return { n: 'wall_x', d: [b] }; };
  const poly = [[0, 0], [w, 0], [w, d], [0, d]].map((p) => turn(...p)), xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
  return { ceilHeight: 2.4, room: [{ id: 'a', nameLabel: name, poly, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }], object: [wall(-0.2, -0.2, w + 0.2, 0, 0, 2.4), wall(-0.2, d, w + 0.2, d + 0.2, 0, 2.4), wall(-0.2, 0, 0, d, 0, 2.4), wall(w, 0, w + 0.2, d, 0, 2.4)] };
};

test('a cut through a wall is one closed outline with its true size, and nothing above or below it', () => {
  const [s, ...more] = slice(box(1, 2, 4, 2.2, 0, 2.4), 1.5); assert.equal(more.length, 0); assert.ok(s.closed); assert.equal(s.line.length, 4); assert.ok(Math.abs(ringArea(s.line) - 0.6) < 1e-6); assert.deepEqual(slice(box(1, 2, 4, 2.2, 0, 1), 1.5), []);
});
test('the scale is one people have on a ruler, the largest that fits, and lengths on the paper follow it', () => {
  const r = planSheet(single(4, 3), 0); assert.equal(r.scale, 25); assert.deepEqual(r.page, [297, 210]);
  const [, x0, x1] = r.svg.match(/M([\d.]+) [\d.]+L([\d.]+) [\d.]+"\/>/) || []; assert.ok(Math.abs(Math.abs(x1 - x0) * r.scale / 1000 - 4.4) < 0.01, `${x1 - x0} mm`);
  assert.equal(planSheet(single(4, 3), 0, { paper: 'a3' }).scale, 20); assert.equal(planSheet(single(300, 20), 0).scale % 100, 0, 'a very long building still gets a scale');
  assert.deepEqual(planSheet(single(3, 9), 0).page, [210, 297], 'a deep home stands');
});
test('a home that stands askew is drawn straight, with the same measures', () => {
  const a = planSheet(single(6, 3), 0), b = planSheet(single(6, 3, 0.4), 0); assert.equal(a.scale, b.scale); for (const t of ['6.00 m × 3.00 m', '6.40 m', '3.40 m', '18 m²']) for (const r of [a, b]) assert.ok(r.svg.includes(`>${t}<`), t);
  assert.notEqual(a.svg.match(/rotate\([-\d.]+\)"><path d="M0 -5/)[0], b.svg.match(/rotate\([-\d.]+\)"><path d="M0 -5/)[0], 'north turns with it');
});
test('every room of every example home is there by name, and no number is broken', async () => {
  for (const n of ['show-home', 'flat-2-rooms', 'flat-two-levels', 'villa-1-storey']) { const d = await home(n); for (const s of floorsOf(d)) {
    const r = planSheet(d, s, { floorName: 'Floor ' + s, date: 'today' }); assert.doesNotMatch(r.svg, /NaN|undefined|Infinity/, n);
    for (const q of dimensionsOf(d, s).rooms) assert.ok(r.svg.includes(`>${q.name.replace(/&/g, '&amp;')}<`), `${n}: ${q.name}`);
    for (const b of dimensionsOf(d, s).bodies) assert.ok(r.svg.includes(`>${lengthText(null, b.w)}<`), `${n}: the width of ${b.id || 'the house'}`);
    for (const [, x, y] of r.svg.matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)) if (!/^-|^0$|^2\.2/.test(x)) assert.ok(+x <= r.page[0] && +y <= r.page[1], `${n} outside the paper: ${x} ${y}`);
  } }
});
test('feet and inches in a home that measures in miles, on Letter with a scale of its own', () => {
  const r = planSheet(single(4, 3), 0, { h: { config: { unit_system: { length: 'mi' } } } }); assert.deepEqual(r.page, [279.4, 215.9]); assert.equal(r.scale, 24); assert.match(r.svg, /13′ 1″ × 9′ 10″/); assert.match(r.svg, /on Letter/);
});
test('a name is text, never code, and a floor without rooms has no sheet', () => {
  assert.ok(planSheet(single(4, 3, 0, '<b onload="x">&'), 0).svg.includes('&lt;b onload=&quot;x&quot;&gt;&amp;')); assert.equal(planSheet({ room: [], object: [] }, 0), null); assert.deepEqual(floorsOf(null), []);
});
test('the page to print has one sheet per floor in its own size, and a file name without strange signs', async () => {
  const { printPage, fileName } = await import(W + 'fn/plan-sheet-view.js'), html = printPage([planSheet(single(4, 3), 0), planSheet(single(3, 9), 0)], 'A <home>');
  assert.match(html, /@page s0\{size:297mm 210mm;margin:0\}/); assert.match(html, /@page s1\{size:210mm 297mm;margin:0\}/); assert.equal(html.split('<svg').length, 3); assert.ok(html.includes('A &lt;home&gt;'));
  assert.equal(fileName('Mitt hus / Åsa', 'Floor 1'), 'mitt-hus-åsa-floor-1.svg');
});
test('walls that overlap in a corner are filled one by one, so that the corner is not left white', () => {
  const r = planSheet(single(4, 3), 0), walls = r.svg.match(/<g fill="#111" fill-rule="evenodd"[^>]*>(.*?)<\/g>/)[1]; assert.equal(walls.split('<path').length - 1, 4);
  assert.match(r.svg, /stroke-dasharray/, 'the outline of the room is there where no wall is');
});

// ---------- how the doors open ----------
const HOMES = ['show-home', 'flat-2-rooms', 'flat-two-levels', 'villa-1-storey', 'studio-stairs'], near = (a, b, by, t) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) <= by, `${t}: ${a} is not ${b}`);
const planOf = async (n) => B.normPlan(await B.readPlan(JSON.parse(readFileSync(new URL('demo_homes/' + n + '.json', W), 'utf8')))), swing = (p) => p.openings.filter((o) => o.type === 'door' && !o.passage);
/** What is drawn for each door of a sheet: { id: { line: [from, to], arc: [from, to, radius, centre], dashed, arrow } }, in mm. */
const marksOf = (svg) => Object.fromEntries([...svg.matchAll(/<g data-door="([^"]*)"[^>]*>(.*?)<\/g>/g)].map(([, id, s]) => {
  const lines = [...s.matchAll(/ d="M([-\d.]+) ([-\d.]+)L([-\d.]+) ([-\d.]+)" ?([^/]*)\/>/g)].map((m) => [[+m[1], +m[2]], [+m[3], +m[4]]]), a = s.match(/M([-\d.]+) ([-\d.]+)A([\d.]+) [\d.]+ 0 0 ([01]) ([-\d.]+) ([-\d.]+)"/);
  let arc = null; if (a) { const [x, y, r, w, X, Y] = a.slice(1).map(Number), L = Math.hypot(X - x, Y - y), h = Math.sqrt(Math.max(0, r * r - L * L / 4)) * (w ? 1 : -1); arc = [[x, y], [X, Y], r, [(x + X) / 2 - (Y - y) / L * h, (y + Y) / 2 + (X - x) / L * h]]; }
  return [id, { lines, arc, dashed: /dasharray/.test(s), arrow: (s.match(/ d="M[^"]*L[^"]*L[^"]*"/g) || []).length }];
}));
/** From metres in the drawing of the home to mm on the sheet, worked out from the corners of its largest room and not from any door. */
const toPaper = (plan, d, s, svg) => {
  const R = dimensionsOf(d, s).rooms, paths = [...svg.match(/<g fill="none" stroke="#888"[^>]*>(.*?)<\/g>/)[1].matchAll(/ d="M([^"]*)Z"/g)].map((m) => m[1].split('L').map((q) => q.split(' ').map(Number))), n = R.map((r, i) => [r.area, i]).sort((a, b) => b[0] - a[0])[0][1], P = R[n].ring, Q = paths[n], [a, b, c] = [0, 1, 2];
  const u = [P[b][0] - P[a][0], P[b][1] - P[a][1]], v = [P[c][0] - P[a][0], P[c][1] - P[a][1]], D = u[0] * v[1] - u[1] * v[0], move = d.room[0].poly[0].map((q, i) => q - plan.room[0].p[0][i]);
  return ([x, z]) => { const p = [x + move[0] - P[a][0], z + move[1] - P[a][1]], f = (p[0] * v[1] - p[1] * v[0]) / D, g = (u[0] * p[1] - u[1] * p[0]) / D; return [0, 1].map((i) => Q[a][i] + f * (Q[b][i] - Q[a][i]) + g * (Q[c][i] - Q[a][i])); };
};
/** Every door of every floor against the drawing of the home: where its hinge is, how wide it is, and which way it opens. */
const check = async (n, change, look) => {
  const plan = await planOf(n); change(plan); const d = await B.buildHouseEverything(plan), before = { ...d, doorSwings: undefined }; let seen = 0;
  for (const s of floorsOf(d)) {
    const r = planSheet(d, s, {}), old = planSheet(before, s, {}), marks = marksOf(r.svg), here = plan.openings.filter((o) => /door/i.test(o.type) && !o.passage && plan.wallList.find((w) => w.id === o.wall).storey === s); assert.deepEqual(Object.keys(marks).sort(), here.map((o) => o.id).sort(), n);
    assert.deepEqual([r.scale, r.page], [old.scale, old.page], `${n}: the scale is as before`); assert.doesNotMatch(r.svg, /NaN|undefined|Infinity/); if (here.length) assert.ok(r.svg.lastIndexOf('data-door') < r.svg.indexOf('<text'), 'the names and the measures lie over the doors');
    const M = toPaper(plan, d, s, r.svg); for (const o of here) {
      const w = plan.wallList.find((x) => x.id === o.wall), L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), u = [(w.b[0] - w.a[0]) / L, (w.b[1] - w.a[1]) / L], at = (v, out = 0) => M([w.a[0] + u[0] * v - u[1] * out, w.a[1] + u[1] * v + u[0] * out]);
      look(marks[o.id], o, { s0: o.pos - o.width / 2, s1: o.pos + o.width / 2, at, mm: o.width * 1000 / r.scale, name: `${n} ${o.id}`, t: w.t }); seen++;
    }
  }
  return seen;
};
const swings = (m, o, { s0, s1, at, mm, name }) => {
  if (o.type !== 'door') return; const turned = o.handle === 'start', hinge = turned ? s1 : s0, end = turned ? s0 : s1, [from, to, r, centre] = m.arc, [leaf] = m.lines; assert.equal(m.lines.length, 1);
  near(leaf[0], at(hinge), 0.08, name + ' hinge'); near(leaf[1], at(hinge, o.out * o.width), 0.08, name + ' the leaf'); near(from, at(end), 0.08, name + ' the arc begins'); near(to, leaf[1], 0.001, name + ' the arc ends'); near(centre, leaf[0], 0.08, name + ' the arc goes round the hinge'); assert.ok(Math.abs(r - mm) < 0.02, name);
};
for (const [handle, side] of [['end', 'at the start'], ['start', 'at the end']]) for (const [out, way] of [[1, 'to the one side'], [-1, 'to the other']]) test(`every example home: the hinge ${side} of the opening, open ${way}`, async () => {
  for (const n of HOMES) assert.ok(await check(n, (p) => { for (const o of swing(p)) { o.out = out; if (handle === 'start') o.handle = 'start'; else delete o.handle; } }, swings) > 1, n);
});
test('every example home as it is saved: the doors open as the file says', async () => { let all = 0; for (const n of HOMES) all += await check(n, () => {}, swings); assert.equal(all, 12 + 5 + 2 + 9 + 2); });
test('a double door is two leaves that meet, in every example home', async () => {
  for (const n of HOMES) {
    const two = {}; await check(n, (p) => { const o = p.openings.find((x) => x.type === 'door' && !x.passage), w = o.width / 2, i = p.openings.indexOf(o); p.openings.splice(i, 1, { ...o, id: 'left', width: w, pos: o.pos - w / 2 }, { ...o, id: 'right', width: w, pos: o.pos + w / 2, handle: 'start' }); }, (m, o, x) => { swings(m, o, x); two[o.id] = m; });
    near(two.left.arc[0], two.right.arc[0], 0.03, n + ' the leaves meet'); assert.ok(Math.abs(Math.hypot(two.left.lines[0][0][0] - two.right.lines[0][0][0], two.left.lines[0][0][1] - two.right.lines[0][0][1]) - 2 * two.left.arc[2]) < 0.05, n + ' and hang at the two ends');
  }
});
test('a sliding door has an arrow the way it goes and no arc, in every example home', async () => {
  for (const out of [1, -1]) for (const n of HOMES) await check(n, (p) => { for (const o of swing(p)) Object.assign(o, { type: 'slidingDoor', out }); }, (m, o, { s0, s1, at, name, t, mm }) => {
    if (o.type !== 'slidingDoor') return; assert.equal(m.arc, null); assert.equal(m.arrow, 1, name); const [fixed, arrow] = m.lines, v = (q) => s0 + (s1 - s0) * q, d = out * (t / 2 + 1.4 * o.width / mm); near(fixed[0], at(s0), 0.08, name); near(fixed[1], at(v(0.5)), 0.08, name + ' the half that stands still'); near(arrow[0], at(v(0.75), d), 0.08, name); near(arrow[1], at(v(0.25), d), 0.08, name + ' the arrow');
  });
});
test('a garage door is a dashed line across its opening', async () => {
  let gates = 0; for (const n of HOMES) await check(n, () => {}, (m, o, { s0, s1, at, name }) => { assert.equal(m.dashed, o.type === 'garageDoor', name); if (!m.dashed) return; gates++; assert.equal(m.arc, null); near(m.lines[0][0], at(s0), 0.08, name); near(m.lines[0][1], at(s1), 0.08, name); }); assert.equal(gates, 2);
});
test('when the file does not say how the doors open nothing is guessed: the sheet has no arc, and the doors stand closed as before', async () => {
  for (const n of HOMES) { const d = await B.buildHouseEverything(await planOf(n)); for (const list of [undefined, null, 'left', [], [{ id: 'x', storey: 0 }, null, { id: 'y', a: [0, 0], b: [1, 0], n: null }, { id: 'z', a: [0, NaN], b: [1, 0], n: [0, 1] }, { id: 'w', a: [0, 0], b: [1, 0], n: [0, NaN] }]]) for (const s of floorsOf(d)) {
    const r = planSheet({ ...d, doorSwings: list }, s, {}); assert.doesNotMatch(r.svg, /data-door| d="[^"]*A|paint-order|NaN/, n); assert.equal(r.svg, planSheet({ ...d, doorSwings: undefined }, s, {}).svg);
    const closed = d.doorSwings.filter((q) => q.storey === s && q.type === 'door').length, leaves = r.svg.match(/<g fill="#fff" stroke="#111" stroke-width="\.18">(?:<path[^>]*>)+<\/g>/g) || []; if (closed) assert.ok(leaves.some((g) => g.split('<path').length - 1 === closed), `${n}: ${closed} doors stand closed`);
  } }
});
test('one door is known and one is not: only the one that is known has an arc', async () => {
  const d = await home('flat-2-rooms'), r = planSheet({ ...d, doorSwings: d.doorSwings.slice(0, 1) }, 0, {}); assert.deepEqual(Object.keys(marksOf(r.svg)), [d.doorSwings[0].id]);
  const closed = (svg) => Math.max(0, ...[...svg.matchAll(/<g fill="#fff" stroke="#111" stroke-width="\.18">(.*?)<\/g>/g)].slice(1).map((m) => m[1].split('<path').length - 1)); assert.deepEqual([closed(r.svg), closed(planSheet(d, 0, {}).svg)], [4, 0], 'a door that stands open is not drawn closed as well');
  const p = await planOf('flat-2-rooms'); for (const o of swing(p)) o.type = 'slidingDoor'; assert.ok(closed(planSheet(await B.buildHouseEverything(p), 0, {}).svg) >= 5, 'the moving half of a sliding door is seen');
});
test('a home whose looks come from a 3D file has no doors of its own, and gets no arc', async () => {
  const p = await planOf('flat-2-rooms'); p.openings = []; p.shell = { file: 'house.glb', x: 0, y: 0, z: 0, levels: [{ y: 0, h: 2.4 }] }; const d = await B.buildHouseEverything(p); assert.deepEqual(d.doorSwings, []); assert.doesNotMatch(planSheet(d, 0, {}).svg, /data-door| d="[^"]*A/);
});
test('an open passage has no leaf', async () => { const p = await planOf('flat-2-rooms'), o = swing(p)[0]; o.passage = 'wall'; const d = await B.buildHouseEverything(p); assert.ok(d.doorSwings.length && !d.doorSwings.some((q) => q.id === o.id)); });
test('an arc never hides a name or a measure: the text has white round it where they meet, and only there', async () => {
  const r = planSheet(await home('show-home'), 0, {}), group = (name) => r.svg.slice(0, r.svg.indexOf(`>${name}<`)).split('<g text-anchor="middle"').pop().split('>')[0]; assert.match(group('Laundry'), /paint-order="stroke" stroke="#fff"/); for (const n of ['Kitchen', 'Garage', 'Guest bathroom']) assert.equal(group(n), '', n);
  const d = { ...single(4, 3), doorSwings: [{ id: 'a', name: 'door_a', type: 'door', storey: 0, t: 0.2, a: [2, 3.1], b: [3, 3.1], n: [0, 1] }] }; assert.match(planSheet(d, 0).svg, /<text[^>]*paint-order="stroke"[^>]*>4\.40 m</, 'a measure outside the wall');
});
test('a door that opens over the edge of the sheet keeps the scale: the drawing moves where there is room, and the rest is cut off before the edge', () => {
  const doors = (z, n) => [{ id: '<d>', name: 'door_a', type: 'door', storey: 0, t: 0.2, a: [1, z], b: [2, z], n: [0, n] }], plain = planSheet(single(4, 3), 0), up = planSheet({ ...single(4, 3), doorSwings: doors(-0.1, -1) }, 0), wide = planSheet({ ...single(9, 5.75), doorSwings: doors(-0.1, -1) }, 0);
  assert.equal(up.scale, plain.scale); assert.match(up.svg, /<svg aria-hidden="true" x="5" y="5" width="287"[^>]*><g data-door="&lt;d&gt;"/); assert.equal(up.svg.split('<svg').length, 3); assert.equal(plain.svg.split('<svg').length, 2);
  assert.equal(wide.svg.split('<svg').length, 2, 'here there is empty paper to move into'); const [a, b] = marksOf(wide.svg)['&lt;d&gt;'].lines[0]; assert.ok(b[1] >= 9.99 && b[1] < 10.02 && a[1] > b[1], `${b}`);
});

test('a wall whose facade is a mesh of its own is still one filled outline, also when the two are turned the other way', () => {
  const b = box(1, 2, 4, 2.2, 0, 2.4), cutUp = (n, last) => { const face = I.slice(n, n + 6), rest = [...I.slice(0, n), ...I.slice(n + 6)]; return (last ? [rest, face] : [face, rest]).map((i) => slice({ p: b.p, i }, 1.5)); }; let split = 0;
  for (const n of [0, 6, 12, 18, 24, 30]) for (const last of [true, false]) { const parts = cutUp(n, last); if (!parts.flat().some((l) => !l.closed)) continue; split++; const l = whole(parts).flat(); assert.equal(l.length, 1, String(n)); assert.ok(l[0].closed); assert.ok(Math.abs(ringArea(l[0].line) - 0.6) < 1e-6, `${n}: ${ringArea(l[0].line)}`); }
  assert.equal(split, 8); const loose = [[{ line: [[0, 0], [1, 0]], closed: false }], [{ line: [[5, 5], [6, 5]], closed: false }]]; assert.equal(whole(loose).flat().filter((l) => l.closed).length, 0, 'lines that do not meet are left alone');
});
test('a wall with a facade is black on paper: its own side towards the slab is not in the model', () => {
  // The north wall of the show home as the card has it: a slab of 3 cm, and the wall without the face that lies against it
  const slab = box(1.15, -4.75, 2.8, -4.72, 0, 2.5), body = box(1.18, -4.72, 2.8, -4.45, 0, 2.5), next = box(2.8, -4.72, 5, -4.45, 0, 2.5), slab2 = box(2.8, -4.75, 5, -4.72, 0, 2.5);
  const without = (b) => { const i = []; for (let q = 0; q < b.i.length; q += 3) if (!b.i.slice(q, q + 3).every((v) => Math.abs(b.p[v * 3 + 2] + 472) < 0.01)) i.push(...b.i.slice(q, q + 3)); assert.equal(i.length, 30); return { p: b.p, i }; };
  const cut = [slab, without(body), slab2, without(next)].map((d) => slice(d, 1.5)); assert.ok(cut.flat().some((l) => !l.closed)); const l = whole(cut).flat(); assert.ok(l.every((x) => x.closed)); assert.equal(l.length, 4);
  assert.ok(Math.abs(l.reduce((n, x) => n + ringArea(x.line), 0) - (1.65 * 0.03 + 2.2 * 0.03 + 1.62 * 0.27 + 2.2 * 0.27)) < 1e-6);
  assert.ok(whole([without(body)].map((d) => slice(d, 1.5))).flat().every((x) => !x.closed), 'without a slab nothing is made up');
});
