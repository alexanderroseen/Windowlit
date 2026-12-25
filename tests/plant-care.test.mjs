import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis;
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), json = async (path) => JSON.parse(await readFile(new URL(path, www), 'utf8'));
const { _om: about, ...care } = await json('plants/care.json'), { types } = await json('fn/catalog.json');
const { OUTDOOR_TYPES, POTTED_TYPES } = await import(new URL('fn/plant-templates.js', www));
const { PARTS } = await import(new URL('fn/home-templates-parts.js', www));
const { skotsel } = await import(new URL('plants/plantdata.js', www));

/* Which care every species in the catalogue has. The value is the Type to write in the plant list. */
const CARE = {
  thujaSmaragd: 'Thuja', spruce: 'Spruce', scotsPine: 'Pine', rowan: 'Rowan', maple: 'Maple', birch: 'Birch', appleTree: 'Apple', pearTree: 'Pear', plumTree: 'Plum', crabApple: 'Crab apple',
  blueberry: 'Blueberry', honeyberry: 'Honeyberry', currant: 'Currant', gooseberry: 'Gooseberry', raspberry: 'Raspberry', blackberry: 'Blackberry', bushCherry: 'Cherry bush',
  wingedSpindle: 'Spindle', europeanSpindle: 'Spindle', mockOrange: 'Mock orange', snowballBush: 'Snowball bush', lilacBush: 'Lilac', smoothHydrangea: 'Hydrangea', bigleafHydrangea: 'Bigleaf hydrangea', panicleHydrangea: 'Panicle hydrangea',
  hopVine: 'Hop', featherReedGrass: 'Feather reed grass', hosta: 'Hosta', rhubarb: 'Rhubarb', strawberry: 'Strawberry',
  palm: 'Canary palm', monstera: 'Monstera', yucca: 'Spineless yucca', strelitzia: 'Bird of paradise', alocasia: 'Elephant ear', fern: 'Boston fern',
  snakePlant: 'Snake plant', zzPlant: 'ZZ plant', mothOrchid: 'Moth orchid', pelargonium: 'Pelargonium', fiddleLeafFig: 'Fiddle-leaf fig', peaceLily: 'Peace lily', goldenPothos: 'Golden pothos', spiderPlant: 'Spider plant', umbrellaTree: 'Dwarf umbrella tree', ponytailPalm: 'Ponytail palm', aloeVera: 'Aloe vera', columnCactus: 'Cactus', poinsettia: 'Poinsettia', hyacinth: 'Hyacinth', amaryllis: 'Amaryllis',
  peony: 'Peony', lavender: 'Lavender', tulip: 'Tulip', chives: 'Chives', spirea: 'Spirea', rose: 'Rose', rhododendron: 'Rhododendron', daffodil: 'Daffodil', boxwood: 'Boxwood', yew: 'Yew', beechHedge: 'Beech', clematis: 'Clematis', tomato: 'Tomato', squash: 'Squash',
  oak: 'Oak', linden: 'Linden', ash: 'Ash', elm: 'Elm', beech: 'Beech', birdCherry: 'Bird cherry', cherryTree: 'Cherry', juniper: 'Juniper', daylily: 'Daylily', coneflower: 'Coneflower', blackEyedSusan: 'Black-eyed Susan',
  magnolia: 'Magnolia', lupin: 'Lupin', dahlia: 'Dahlia', astilbe: 'Astilbe', sunflower: 'Sunflower', petunia: 'Petunia', potMarigold: 'Pot marigold', christmasRose: 'Christmas rose', crocus: 'Crocuses', snowdrop: 'Snowdrops', heather: 'Heather', grapevine: 'Grapevine', honeysuckle: 'Honeysuckle', ivy: 'Ivy', potato: 'Potato plant', cucumber: 'Cucumber plant', carrot: 'Carrots', lettuce: 'Lettuce', pepper: 'Pepper plant', pea: 'Pea plants', onion: 'Onions', kale: 'Kale', basil: 'Basil', parsley: 'Parsley', rosemary: 'Rosemary', thyme: 'Thyme', mint: 'Mint', dill: 'Dill', dragonTree: 'Dragon tree', rubberPlant: 'Rubber plant',
  olive: 'Olive tree', lemon: 'Lemon tree', orange: 'Orange tree', fig: 'Fig tree', pomegranate: 'Pomegranate', almond: 'Almond tree', bayLaurel: 'Bay laurel', italianCypress: 'Italian cypress', silverDollarGum: 'Silver dollar gum', canaryDatePalm: 'Canary Island date palm', mexicanFanPalm: 'Mexican fan palm', windmillPalm: 'Windmill palm', oleander: 'Oleander', chineseHibiscus: 'Chinese hibiscus', bottlebrush: 'Crimson bottlebrush', bougainvillea: 'Bougainvillea', commonJasmine: 'Common jasmine', centuryPlant: 'Century plant', agapanthus: 'Agapanthus',
};
const NO_SPECIES = ['conifer', 'deciduous'];   // any conifer or deciduous tree: no advice fits them all
const TEXT = ['latin', 'sol', 'jord', 'ph', 'vatten', 'blott', 'zon', 'gods', 'beskar', 'vinter'], FIELDS = [...TEXT, 'solMin', 'blom', 'kalender', 'lowest'].sort(), PLACE = ['indoors', 'coldOnly', 'stays', 'pot'];   // PLACE: only where it says something, see fn/plant-climate.js

test('every species in the catalogue has care', (t) => {
  const species = [...OUTDOOR_TYPES, ...POTTED_TYPES, ...['flowers', 'climbers', 'vegetables', 'mildtrees', 'mildflowers'].flatMap((part) => PARTS[part].split(' '))], without = species.filter((type) => !skotsel(care, { type: CARE[type] }));
  t.diagnostic(`${species.length - without.length} of ${species.length} have care; without: ${without.join(', ')}`);
  assert.deepEqual(without.sort(), NO_SPECIES);
  assert.deepEqual(Object.keys(CARE).filter((type) => !types[type]), []);
  assert.deepEqual(Object.keys(care).filter((key) => !Object.values(CARE).includes(key)), [], 'no care without a species');
});

test('the care has the fields the card reads', () => {
  assert.match(about, /poorly\/moderately\/well/);
  for (const [key, row] of Object.entries(care)) {
    assert.deepEqual(Object.keys(row).filter((f) => !PLACE.includes(f)).sort(), FIELDS, key);
    assert.ok(row.lowest === null || (row.lowest <= 0 && row.lowest >= -50), `${key}: ${row.lowest}`); for (const f of ['indoors', 'pot']) assert.ok(row[f] === undefined || row[f] === true, `${key}.${f}`);
    for (const f of ['coldOnly', 'stays']) assert.ok(row[f] === undefined || (Array.isArray(row[f]) && row[f].length && row[f].every((x) => typeof x === 'string')), `${key}.${f}`);
    for (const f of TEXT) assert.equal(typeof row[f], 'string', `${key}.${f}`);
    assert.ok(row.latin && row.sol && row.jord, key); assert.ok(['', 'poorly', 'moderately', 'well'].includes(row.blott), `${key}: ${row.blott}`);
    assert.ok(row.solMin === null || (Number.isFinite(row.solMin) && row.solMin >= 0 && row.solMin <= 12), key);
    assert.match(row.ph, /^(\d(,\d)?–\d(,\d)?)?$/, key);
    assert.ok(Array.isArray(row.blom) && row.blom.every((m) => Number.isInteger(m) && m >= 1 && m <= 12), key);
    for (const [month, tasks] of Object.entries(row.kalender)) assert.ok(+month >= 1 && +month <= 12 && tasks.length && tasks.every((x) => /^[A-Z].*[^.]$/.test(x)), `${key} ${month}`);
  }
});

test('every plant in the demo home finds its care', async () => {
  for (const own of (await json('plants/plants.json')).plants) assert.ok(skotsel(care, own), own.type);
});

test('a plant that was saved under an older name keeps its care', () => {
  for (const [old, now] of Object.entries({ Benved: 'Spindle', Humle: 'Hop', Schersmin: 'Mock orange', Prydnadsapel: 'Crab apple', 'Syrénhortensia': 'Panicle hydrangea', 'Tufted hair-grass': 'Feather reed grass', 'Blueberry bush': 'Blueberry', 'blackcurrant ': 'Currant', Pion: 'Peony', 'Äpple': 'Apple', 'Päron': 'Pear', Plommon: 'Plum', 'Blåbär': 'Blueberry', Hallon: 'Raspberry', 'Vinbär': 'Currant', Hortensia: 'Hydrangea', 'Syrén': 'Lilac', Gran: 'Spruce', Tall: 'Pine', 'Rönn': 'Rowan', 'Lönn': 'Maple', 'Påsklilja': 'Daffodil', 'Beech hedge': 'Beech', Zucchini: 'Squash' })) assert.equal(skotsel(care, { type: old }), care[now], old);
  assert.equal(skotsel({ Benved: 1 }, { type: 'Benved' }), 1, 'a file of your own with older names still works'); assert.equal(skotsel(care, { type: 'Unknown plant', nameLabel: '' }), null);
  for (const key of Object.keys(care)) assert.match(key, /^[A-Z][A-Za-z -]+$/, key);   // letters of the English alphabet only: ZZ plant, Fiddle-leaf fig
});

test('house plants never show up in the garden warnings for rain and frost', () => {
  for (const type of POTTED_TYPES) { const row = care[CARE[type]]; assert.equal(row.blott, '', type); assert.deepEqual(row.blom, [], type); assert.match(row.zon, /^House plant/); }
});

test('a house plant finds its care by its Swedish name too', () => {
  for (const [name, key] of Object.entries({ 'svärmorstunga': 'Snake plant', Garderobsblomma: 'ZZ plant', 'Orkidé': 'Moth orchid', Pelargon: 'Pelargonium', Fiolfikus: 'Fiddle-leaf fig', Fredskalla: 'Peace lily', Gullranka: 'Golden pothos', Ampellilja: 'Spider plant', Paraplyaralia: 'Dwarf umbrella tree', Elefantfot: 'Ponytail palm', Aloe: 'Aloe vera', Kaktus: 'Cactus', 'Julstjärna': 'Poinsettia', Hyacint: 'Hyacinth', Hippeastrum: 'Amaryllis' })) assert.equal(skotsel(care, { type: '', nameLabel: name }), care[key], name);
});
