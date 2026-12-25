import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The drawing with measures on paper (SKISS-EXPORT): a true scale, the measures of dimensions.js, every room by name, for every kind of home.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { floorsOf, planSheet, slice } = await import(W + 'fn/plan-sheet.js'), B = await import(W + 'fn/planbuild.js'), { dimensionsOf, ringArea, lengthText } = await import(W + 'fn/dimensions.js');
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
