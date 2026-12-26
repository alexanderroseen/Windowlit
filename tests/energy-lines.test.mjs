/* Energy: the lines from the electricity meter to what draws the most. Which lines, how wide, where they go and which one a finger meant. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { linesFor, sourcesFor, pace, lineWidth, bow, nearest, geometry, LINES_MAX } = await import(new URL('energy-lines.js', base));
const at = (x, z, y = 1) => ({ x, y, z }), meter = at(0, 0), item = (id, w) => ({ id, nameLabel: id, w });

test('the lines are the appliances that draw the most, never more than six', () => {
  const list = Array.from({ length: 12 }, (_, i) => item('a' + i, 10 + i * 100)), places = Object.fromEntries(list.map((x, i) => [x.id, at(3 + i, 2)]));
  const l = linesFor(list, (id) => places[id], meter);
  assert.equal(l.length, LINES_MAX); assert.deepEqual(l.map((x) => x.w), [1110, 1010, 910, 810, 710, 610]);
});
test('off, silent, without a place or at the meter itself: no line', () => {
  const p = { off: at(4, 0), silent: at(5, 0), here: at(0.2, 0.1), on: at(6, 0) };
  assert.deepEqual(linesFor([item('off', 2), item('silent', null), item('nowhere', 900), item('here', 900), item('on', 80)], (id) => p[id], meter).map((x) => x.itemList[0].id), ['on']);
  assert.deepEqual(linesFor([item('on', 80)], (id) => p[id], null), [], 'a meter without a place has no lines');
});
test('appliances that are only known by their room share one line with the sum', () => {
  const l = linesFor([item('tv', 90), item('box', 30), item('oven', 100)], (id) => (id === 'oven' ? at(8, 1) : at(3, 3)), meter);
  assert.deepEqual(l.map((x) => [x.w, x.itemList.length]), [[120, 2], [100, 1]]);
});
test('a line is thin and its width follows the power', () => {
  const w = [5, 60, 400, 1500, 3000, 9000].map(lineWidth);
  for (let i = 1; i < 5; i++) assert.ok(w[i] > w[i - 1]);
  assert.ok(w[0] >= 2 && w[0] < 2.5); assert.equal(w[4], 7); assert.equal(w[5], 7);
});
test('a line starts at the meter, ends at the appliance and bows over the furniture', () => {
  const p = bow(at(0, 0, 1.3), at(6, 2, 0.8));
  assert.deepEqual(p[0], [0, 1.3, 0]); assert.deepEqual(p.at(-1).map((v) => Math.round(v * 1e6) / 1e6), [6, 0.8, 2]);
  assert.ok(Math.max(...p.map((q) => q[1])) > 1.6);
});
test('all lines are one mesh', () => {
  const l = linesFor([item('a', 50), item('b', 500)], (id) => (id === 'a' ? at(4, 0) : at(0, 5)), meter), g = geometry(l, meter, () => ({ r: 1, g: 1, b: 0 }));
  assert.equal(g.getAttribute('position').count, 2 * 25 * 2); assert.equal(g.index.count, 2 * 24 * 6);
  for (const n of ['position', 'next', 'info', 'tint']) assert.ok([...g.getAttribute(n).array].every(Number.isFinite), n);
});
test('the sun and a battery that gives run to the meter, a battery that charges runs from it, and a dark sun has no line', () => {
  const places = { s: at(4, 0), b: at(0, 5) }, ids = { sun: 's', battery: 'b' }, names = { sun: 'Solar panels', battery: 'Home battery' }, ask = (sun, battery) => sourcesFor({ sun: { w: sun }, battery: { w: battery } }, ids, (id) => places[id], meter, names);
  assert.deepEqual(ask(4200, -1800).map((l) => [l.kind, l.w, l.into]), [['sun', 4200, true], ['battery', 1800, false]]);
  assert.deepEqual(ask(0, 900).map((l) => [l.kind, l.into]), [['battery', true]]); assert.deepEqual(ask(null, null), []); assert.deepEqual(sourcesFor(null, ids, () => null, meter, names), []);
  const l = ask(4200, -1800); geometry(l, meter, () => { throw new Error('a source has its own colour'); });
  assert.deepEqual([l[0].path[0][0], l[0].path.at(-1)[0]].map(Math.round), [4, 0], 'from the panels to the meter'); assert.deepEqual([l[1].path[0][2], l[1].path.at(-1)[2]].map(Math.round), [0, 5], 'from the meter to the battery');
  assert.ok(l.every((x) => x.itemList[0].nameLabel), 'colour alone does not say what it is');
});
test('the dots run faster when there is more, in whole steps', () => {
  assert.deepEqual([50, 900, 4000].map(pace), [1, 2, 3]);
});
test('a finger beside a line means that line; far away or behind the camera means none', () => {
  const a = { key: 'a', px: [{ x: 0, y: 0 }, { x: 100, y: 0 }] }, b = { key: 'b', px: [{ x: 0, y: 30 }, { x: 100, y: 30 }] }, c = { key: 'c', px: [{ x: 0, y: 60, hidden: true }, { x: 100, y: 60 }] };
  assert.equal(nearest([a, b], 50, 10).key, 'a'); assert.equal(nearest([a, b], 50, 20).key, 'b'); assert.equal(nearest([a, b], 50, 60), null); assert.equal(nearest([c], 50, 60), null);
});
test('the lines are asked for, and are put away with the mode', async () => {
  const s = await readFile(new URL('energy.js', base), 'utf8');
  assert.match(s, /const meter = this\.flow \? this\.meterPlace\(\) : null/); assert.match(s, /this\.flow = false;/);
  assert.match(s, /register\(\{ id: "energyLines"[^}]*close: \(\) => this\.assignFlow\(false\)/);
  assert.match(await readFile(new URL('energy-lines.js', base), 'utf8'), /!k\._withoutMotion\(\) && now - this\.start < FLOW_MS/);
});
