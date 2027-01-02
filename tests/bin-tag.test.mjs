import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const { binDay, wasteDay } = await import('../custom_components/windowlit/www/windowlit/fn/idle-bin.js');

test('the tag at the bin is a short date, written as the user writes dates', () => {
  const now = new Date(2026, 11, 22, 21, 0), h = { states: {}, language: 'en' };
  assert.equal(binDay(h, 1, now, 'sv-SE'), '23/12');
  assert.equal(binDay(h, 1, now, 'en-US'), '12/23');
  assert.equal(binDay(h, 0, now, 'sv-SE'), 'Today');
  assert.equal(binDay(h, 1, new Date(2026, 11, 31, 21, 0), 'sv-SE'), '1/1');
});

test('"tomorrow" said yesterday is today: the sensor often keeps the word past midnight', async () => {
  const { daysTo } = await import('../custom_components/windowlit/www/windowlit/fn/idle-info.js');
  const at = (d, hh) => new Date(2026, 11, d, hh), id = 'binary_sensor.waste_soon';
  const h = (state, nar, said) => ({ states: { [id]: { state, attributes: { nar, typ: 'Bin B' }, last_updated: said.toISOString() } } });
  assert.deepEqual(wasteDay(h('on', 'imorgon', at(22, 20)), {}, daysTo, at(22, 21)), { day: 1, type: 'Bin B' });
  assert.deepEqual(wasteDay(h('on', 'imorgon', at(22, 20)), {}, daysTo, at(23, 7)), { day: 0, type: 'Bin B' });
  assert.deepEqual(wasteDay(h('on', 'today', at(23, 8)), {}, daysTo, at(23, 9)), { day: 0, type: 'Bin B' });
  assert.equal(wasteDay(h('on', 'idag', at(23, 8)), {}, daysTo, at(24, 7)), null);
  assert.equal(wasteDay(h('off', 'imorgon', at(22, 20)), {}, daysTo, at(22, 21)), null);
});

test('every kind of wheeled bin shows the day, and the letter in its name says which one', async () => {
  const { theBins, chosen } = await import('../custom_components/windowlit/www/windowlit/fn/idle-bin.js');
  const { layerOn, types } = await import('../custom_components/windowlit/www/windowlit/fn/kit.js');
  const bins = theBins({ object: ['Sopkärl A (papper, mat)', 'Bin B'].map((bin, k) => ({ n: 'fm_bin' + k, bin, d: [] })) });
  assert.deepEqual(chosen(bins, 'Kärl A').map((x) => x.id), ['fm_bin0']); assert.deepEqual(chosen(bins, 'Bin B').map((x) => x.id), ['fm_bin1']);
  assert.deepEqual(chosen(bins, 'papper').map((x) => x.id), ['fm_bin0']); assert.equal(chosen(bins, 'glas').length, 2, 'not known which: both');
  const { readFile } = await import('node:fs/promises'), TYPES = await types(async (p) => JSON.parse(await readFile(new URL('../custom_components/windowlit/www/windowlit/fn/' + p, import.meta.url))));
  const layer = Object.fromEntries(['wasteBin', 'yardBin', 'sortingBin', 'sofa'].map((type, k) => ['fm_thing' + k, { type, nameLabel: 'Bin ' + k, x: k * 2, z: 1, y: 0, aimDir: 0, m: TYPES[type].m, f: TYPES[type].f }]));
  assert.deepEqual(layerOn({ object: [], material: {} }, layer).d.object.filter((o) => o.bin).map((o) => o.bin), ['Bin 0', 'Bin 1', 'Bin 2']);
});

test('the labels on a sorting bin follow its name, in the order they are written', async () => {
  const { layerOn, types } = await import('../custom_components/windowlit/www/windowlit/fn/kit.js'), { binLabels, squares } = await import('../custom_components/windowlit/www/windowlit/fn/bin-name.js'), { readFile } = await import('node:fs/promises');
  const pal = { label1: '#cca87d', label2: '#54a854', paper: '#f2f2ed' }, two = (n) => { const p = binLabels(n, pal); return [p.label1, p.label2]; };
  assert.deepEqual(two('Sopkärl A (papper, mat)'), ['#cca87d', '#54a854']); assert.deepEqual(two('Bin B (residual, plastic)'), ['#1f1f21', '#9e5499']);
  assert.deepEqual(two('Metal bin'), ['#8a939b', '#8a939b']); assert.equal(binLabels('Bin A', pal), pal); assert.equal(binLabels(undefined, pal), pal); assert.equal(binLabels('Den matta tunnan', pal), pal);
  const TYPES = await types(async (p) => JSON.parse(await readFile(new URL('../custom_components/windowlit/www/windowlit/fn/' + p, import.meta.url))));
  const bin = (nameLabel) => layerOn({ object: [], material: {} }, { fm_bin1: { type: 'sortingBin', nameLabel, x: 0, z: 0, y: 0, aimDir: 0, m: TYPES.sortingBin.m, f: TYPES.sortingBin.f } }).d.object[0].d.map((p) => p.m);
  const corners = (n) => layerOn({ object: [], material: {} }, { fm_bin1: { type: 'sortingBin', nameLabel: n, x: 0, z: 0, y: 0, aimDir: 0, m: TYPES.sortingBin.m, f: TYPES.sortingBin.f } }).d.object[0].d.reduce((s, p) => s + p.i.length / 3, 0);
  assert.equal(corners('Bin A') - corners('Bin'), 2 * squares('a').length, 'the letter is on the bin'); assert.ok(squares('a').length > 8); assert.deepEqual(squares(undefined), []);
  assert.ok(bin('Rest, plast').some((m) => m.includes('9e5499'))); assert.ok(!bin('Papper, mat').some((m) => m.includes('9e5499')));
});

test('light, sun and cameras go through a trellis, but not through a screen of slats', async () => {
  const { layerOn, types } = await import('../custom_components/windowlit/www/windowlit/fn/kit.js'), { readFile } = await import('node:fs/promises');
  const { obstacle } = await import('../custom_components/windowlit/www/windowlit/fn/rays.js'), { obstacleMap } = await import('../custom_components/windowlit/www/windowlit/fn/light-map.js');
  const TYPES = await types(async (p) => JSON.parse(await readFile(new URL('../custom_components/windowlit/www/windowlit/fn/' + p, import.meta.url))));
  const at = (type) => layerOn({ object: [], material: {}, room: [] }, { fm_thing1: { type, nameLabel: type, x: 3, z: 3, y: 0, aimDir: 0, m: TYPES[type].m, f: TYPES[type].f } }).d;
  const grid = { nx: 60, nz: 60, step: 0.1, x0: 0, z0: 0 }, filled = (d) => obstacleMap(d, grid, 0).some((v) => v > 0);
  assert.equal(obstacle({ _data: at('climbingTrellis') }).length, 0); assert.equal(filled(at('climbingTrellis')), false);
  assert.equal(obstacle({ _data: at('lyingSlatScreen') }).length, 1); assert.equal(filled(at('lyingSlatScreen')), true);
});

test("a collection on leap day is not silently moved to March in an ordinary year", async () => {
  const { daysTo } = await import("../custom_components/windowlit/www/windowlit/fn/idle-info.js");
  const at = new Date("2026-02-28T15:00Z");
  assert.equal(daysTo({ state: "2026-02-29" }, at, "Europe/Stockholm"), null);
  assert.equal(daysTo({ state: "2024-02-29" }, new Date("2024-02-28T15:00Z"), "Europe/Stockholm"), 1);
});
