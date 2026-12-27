/* Garden furniture that is put away for the winter: chosen on the thing, for several at once, and hidden outside its months. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const F = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), B = await import(new URL('kit.js', F)), S = await import(new URL('item-season.js', F)), { hiddenNames, validSeason } = await import(new URL('seasonal-objects.js', F)), { WITH } = await import(new URL('furniture-multi.js', F));
const { buildHouseEverything } = await import(new URL('planbuild.js', F)), { undrawn } = await import(new URL('planbygge-items.js', F)); await B.templates({ a: { type: 'gardenChair' }, b: { type: 'chair' } });
const thing = (x, more = {}) => ({ type: 'chair', nameLabel: 'Chair', x, z: 0, y: 0, aimDir: 0, m: [50, 50, 90], f: ['#aa8855'], ...more }), card = (lat, month) => ({ _hass: { config: { latitude: lat } }, _data: {}, _seasonDate: () => new Date(2026, month - 1, 15) });

test('which seasons can be saved', () => {
  for (const v of ['summer', 'winter', [5, 9], [11, 2], [3, 3]]) { assert.ok(validSeason(v)); assert.equal(B.validItems('fm_chair1', thing(0, { season: v })), true); }
  for (const v of ['spring', [0, 4], [5], [5, 13], [5.5, 9], true, null]) { assert.ok(!validSeason(v)); assert.equal(B.validItems('fm_chair1', thing(0, { season: v })), 'invalid months'); }
});
test('a thing with months is hidden outside them, in the north and in the south', () => {
  const d = B.layerOn({ object: [], material: {}, room: [], furnitureName: {} }, { fm_summer1: thing(0, { season: 'summer' }), fm_winter1: thing(1, { season: 'winter' }), fm_months1: thing(2, { season: [11, 2] }), fm_always1: thing(3) }).d; assert.equal(d.object.length, 4);
  assert.deepEqual([...hiddenNames(d, 1)], ['fm_summer1']); assert.deepEqual([...hiddenNames(d, 7)].sort(), ['fm_months1', 'fm_winter1']); assert.deepEqual([...hiddenNames(d, 1, true)], ['fm_winter1'], 'January is summer in the south, and chosen months are those months');
});
test('the choice in the panel: words first, months when they are asked for, in the half of the earth where the home lies', () => {
  const u = {}, set = (f, value, k = card(59, 6)) => S.seasonField(k, u, f, { value }); assert.match(S.seasonHtml(card(59, 6), u), /<option value="" selected>All year/); assert.equal(set('nameLabel', 'x'), false);
  assert.ok(set('season', 'summer')); assert.equal(u.season, 'summer'); assert.match(S.seasonHtml(card(59, 6), u), /Shown from April to October/); assert.match(S.seasonHtml(card(-33, 6), u), /Shown from October to April/);
  set('season', 'own'); assert.deepEqual(u.season, [5, 9]); set('seasonFrom', '6'); set('seasonTo', '8'); set('seasonTo', '14'); assert.deepEqual(u.season, [6, 8]); assert.match(S.seasonHtml(card(59, 6), u), /<option value="6" selected>June/);
  set('season', 'own', card(-33, 6)); assert.deepEqual(u.season, [11, 3]); set('season', ''); assert.ok(!('season' in u));
});
test('somebody who saves a summer chair in winter is told that it is put away', () => {
  assert.equal(S.hiddenText(card(59, 1), 'summer'), 'It is put away now and comes back in April.'); assert.equal(S.hiddenText(card(59, 7), 'summer'), ''); assert.equal(S.hiddenText(card(-33, 1), 'summer'), ''); assert.equal(S.hiddenText(card(59, 1), undefined), '');
});
test('the ones that come along get the same months, and only when it is asked for', () => {
  const layer = { fm_a001: thing(1), fm_b001: thing(2, { season: 'winter' }), fm_c001: { copyOf: 'sofa', nameLabel: 'Copy', x: 0, z: 0, y: 0, aimDir: 0 } }, m = { ...WITH, k: {}, draft: { season: [5, 9] }, layer: () => layer, including: Object.keys(layer).map((id) => ({ id, copyOf: true })), withMode: (q) => ({ x: layer[q.id].x, z: 0, y: 0, aimDir: 0 }) };
  assert.equal(m.withSeasonal().length, 2); let e = m.withEntries(); assert.deepEqual([e.error, e.poster.fm_a001.season, e.poster.fm_b001.season], [undefined, undefined, 'winter']);
  m.draft.seasonAll = true; e = m.withEntries(); assert.deepEqual([e.poster.fm_a001.season, e.poster.fm_b001.season], [[5, 9], [5, 9]]); assert.ok(!('season' in e.poster.fm_c001)); delete m.draft.season; e = m.withEntries(); assert.ok(!('season' in e.poster.fm_b001), 'all year again'); assert.equal(layer.fm_b001.season, 'winter', 'the saved thing is not touched');
  assert.match(S.seasonHtml(card(59, 6), { season: 'summer' }, 2), /The same for the 2 that come along/);
});
test('a thing in a drawing with a field nobody knows is drawn, and one that cannot be drawn is named', async () => {
  const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), items = { fm_known1: thing(1), fm_extra1: thing(2, { fixed: true, bought: '2020' }), fm_wrong1: { ...thing(3), type: 'nothingLikeThis', nameLabel: 'Odd thing' } }, d = await buildHouseEverything({ use: true, wallList: [wall('a', [0, 0], [6, 0]), wall('b', [6, 0], [6, 4])], items });
  assert.deepEqual(Object.keys(d.planItems).sort(), ['fm_extra1', 'fm_known1']); assert.deepEqual(await undrawn(items), [['Odd thing', 'unknown type']]); assert.deepEqual(await undrawn(null), []); assert.equal(items.fm_extra1.fixed, true);
});
test('the furnishing tool saves the months, copies them, and asks before they are lost', () => {
  const s = readFileSync(new URL('furnish-module.js', F), 'utf8'); for (const q of ['if (u.season) entry.season = u.season;', 'JSON.stringify(f.season) !== JSON.stringify(u.season)', '{ season: u.season }', 'seasonHtml(k, u,']) assert.ok(s.includes(q), q);
});
