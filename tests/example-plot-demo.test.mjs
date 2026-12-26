import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The example homes the way a person opens them: which of the features for a home with a garden are offered in each.
globalThis.self ??= globalThis; globalThis.location ??= new URL('http://localhost/');
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), load = (f) => import(new URL(f, W));
const { demoSource } = await load('datasource/demo.js'), { Features, FEATURES } = await load('functions.js'), { buildHouseEverything, readPlan } = await load('fn/planbuild.js');
/** The card's own way to the house (_modelRefChoice), and the features that then fit it. */
async function open(name, change = () => {}) {
  const plan = JSON.parse(readFileSync(new URL(`demo_homes/${name}.json`, W), 'utf8')), source = await demoSource({ plan, planName: name, language: 'en', permanent: false }); await change(source);
  const c = source.hass.config || {}, data = await buildHouseEverything(await readPlan(await source.readOut('sg_planritning')), { lat: c.latitude, lon: c.longitude, neighbourhood: await source.readOut('sg_grannskap') });
  const card = { _data: data, _hass: source.hass, _config: {}, _demohus: () => name }, fits = (id) => Features.prototype.fits.call({ card }, FEATURES.find((f) => f.id === id));
  return { data, source, fits };
}
test('the villa offers places, plants, the lawn, the neighbourhood and the plot boundary; pictures need pictures', async () => {
  const { data, source, fits } = await open('villa-1-storey');
  for (const id of ['places', 'plants', 'lawn', 'surroundings', 'plotBoundary']) assert.equal(fits(id), true, id);
  assert.equal(fits('bildlage'), false); assert.equal(data.surroundings.neighbours.length, 12); assert.equal(data.surroundings.roads.length, 1);
  assert.equal((await source.readOut('sg_planritning')).neighbourhood, undefined, 'the drawing is only the drawing');
});
test('an example home counts as the main house, so its neighbourhood is not taken for another house’s', async () => {
  const { houseId } = await load('fn/planbuild.js'), { source } = await open('show-home');
  assert.equal(typeof source.house, 'object'); assert.equal(houseId(source), ''); assert.equal(houseId({ house: 'cabin' }), 'cabin'); assert.equal(houseId({}), '');
  const card = readFileSync(new URL('windowlit-card.js', W), 'utf8'), outdoor = readFileSync(new URL('fn/drawer-outdoor.js', W), 'utf8');
  for (const text of [card, outdoor]) assert.doesNotMatch(text, /_source\(\)\)\.house/, 'the house of a source is asked for with houseId');
});
test('a flat offers only its places, and has no place in the world', async () => {
  for (const name of ['flat-2-rooms', 'flat-two-levels']) {
    const { source, fits } = await open(name); assert.equal(fits('places'), true);
    for (const id of ['plants', 'lawn', 'surroundings', 'plotBoundary', 'bildlage']) assert.equal(fits(id), false, `${name} ${id}`);
    assert.equal(source.hass.config, undefined); assert.equal(await source.readOut('sg_grannskap'), null);
  }
});
test('a neighbourhood that somebody takes away is gone', async () => {
  const { fits } = await open('villa-1-storey', (s) => s.writeTo('sg_grannskap', null)); assert.equal(fits('surroundings'), false); assert.equal(fits('lawn'), true);
});
