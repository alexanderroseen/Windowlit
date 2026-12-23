import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis;
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), json = async (path) => JSON.parse(await readFile(new URL(path, www), 'utf8'));
const { _om: about, ...care } = await json('plants/care.json'), { types } = await json('fn/catalog.json');
const { OUTDOOR_TYPES, POTTED_TYPES } = await import(new URL('fn/plant-templates.js', www));
const { skotsel } = await import(new URL('plants/plantdata.js', www));

/* Which care every species in the catalogue has. The value is the Type to write in the plant list. */
const CARE = {
  thujaSmaragd: 'Thuja', spruce: 'Spruce', scotsPine: 'Pine', rowan: 'Rowan', maple: 'Maple', birch: 'Birch', appleTree: 'Apple', pearTree: 'Pear', plumTree: 'Plum', crabApple: 'Prydnadsapel',
  blueberry: 'Blueberry', honeyberry: 'Blueberry bush', currant: 'Currant', gooseberry: 'Gooseberry', raspberry: 'Raspberry', blackberry: 'Blackberry', bushCherry: 'Cherry bush',
  wingedSpindle: 'Benved', europeanSpindle: 'Benved', mockOrange: 'Schersmin', snowballBush: 'Snowball bush', lilacBush: 'Lilac', smoothHydrangea: 'Hydrangea', bigleafHydrangea: 'Bigleaf hydrangea', panicleHydrangea: 'Syrénhortensia',
  hopVine: 'Humle', featherReedGrass: 'Tufted hair-grass', hosta: 'Hosta', rhubarb: 'Rhubarb', strawberry: 'Strawberry',
  palm: 'Canary palm', monstera: 'Monstera', yucca: 'Spineless yucca', strelitzia: 'Bird of paradise', alocasia: 'Elephant ear', fern: 'Boston fern',
  snakePlant: 'Snake plant', zzPlant: 'ZZ plant', mothOrchid: 'Moth orchid', pelargonium: 'Pelargonium', fiddleLeafFig: 'Fiddle-leaf fig', peaceLily: 'Peace lily', goldenPothos: 'Golden pothos', spiderPlant: 'Spider plant', umbrellaTree: 'Dwarf umbrella tree', ponytailPalm: 'Ponytail palm', aloeVera: 'Aloe vera', columnCactus: 'Cactus', poinsettia: 'Poinsettia', hyacinth: 'Hyacinth', amaryllis: 'Amaryllis',
  peony: 'Peony', lavender: 'Lavender', tulip: 'Tulip', chives: 'Chives', spirea: 'Spirea', rose: 'Rose', rhododendron: 'Rhododendron', daffodil: 'Daffodil', boxwood: 'Boxwood', yew: 'Yew', beechHedge: 'Beech', clematis: 'Clematis', tomato: 'Tomato', squash: 'Squash',
};
const NO_SPECIES = ['conifer', 'deciduous'];   // any conifer or deciduous tree: no advice fits them all
const TEXT = ['latin', 'sol', 'jord', 'ph', 'vatten', 'blott', 'zon', 'gods', 'beskar', 'vinter'], FIELDS = [...TEXT, 'solMin', 'blom', 'kalender'].sort();

test('every species in the catalogue has care', (t) => {
  const species = [...OUTDOOR_TYPES, ...POTTED_TYPES], without = species.filter((type) => !skotsel(care, { type: CARE[type] }));
  t.diagnostic(`${species.length - without.length} of ${species.length} have care; without: ${without.join(', ')}`);
  assert.deepEqual(without.sort(), NO_SPECIES);
  assert.deepEqual(Object.keys(CARE).filter((type) => !types[type]), []);
  assert.deepEqual(Object.keys(care).filter((key) => !Object.values(CARE).includes(key)), [], 'no care without a species');
});

test('the care has the fields the card reads', () => {
  assert.match(about, /poorly\/moderately\/well/);
  for (const [key, row] of Object.entries(care)) {
    assert.deepEqual(Object.keys(row).sort(), FIELDS, key);
    for (const f of TEXT) assert.equal(typeof row[f], 'string', `${key}.${f}`);
    assert.ok(row.latin && row.sol && row.jord, key); assert.ok(['', 'poorly', 'moderately', 'well'].includes(row.blott), `${key}: ${row.blott}`);
    assert.ok(row.solMin === null || (Number.isFinite(row.solMin) && row.solMin >= 0 && row.solMin <= 12), key);
    assert.match(row.ph, /^(\d(,\d)?–\d(,\d)?)?$/, key);
    assert.ok(Array.isArray(row.blom) && row.blom.every((m) => Number.isInteger(m) && m >= 1 && m <= 12), key);
    for (const [month, tasks] of Object.entries(row.kalender)) assert.ok(+month >= 1 && +month <= 12 && tasks.length && tasks.every((x) => /^[A-Z].*[^.]$/.test(x)), `${key} ${month}`);
  }
});

test('the flowers, herbs and shrubs of the demo home find their care', async () => {
  const { plants } = await json('plants/plants.json');
  for (const type of ['Peony', 'Lavender', 'Tulip', 'Chives', 'Spirea']) { const own = plants.find((v) => v.type === type); assert.ok(own, type); assert.ok(skotsel(care, own), type); }
});

test('house plants never show up in the garden warnings for rain and frost', () => {
  for (const type of POTTED_TYPES) { const row = care[CARE[type]]; assert.equal(row.blott, '', type); assert.deepEqual(row.blom, [], type); assert.match(row.zon, /^House plant/); }
});
