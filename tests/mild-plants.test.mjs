/* The plants of places with mild winters: their look every month, the names people use, and the advice in four places. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis;
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), json = async (path) => JSON.parse(await readFile(new URL(path, www), 'utf8')), mod = (path) => import(new URL(path, www));
const { types, shelves } = await json('fn/catalog.json'), { _om, ...care } = await json('plants/care.json');
const { PARTS, loadPart } = await mod('fn/home-templates-parts.js'), { skotsel } = await mod('plants/plantdata.js'), { makeFinder } = await mod('fn/catalogue-search.js'), { climate, careHere, monthsHere } = await mod('fn/plant-climate.js');
const KINDS = ['mildtrees', 'mildflowers'], SPECIES = KINDS.flatMap((part) => PARTS[part].split(' ')), draw = Object.assign({}, ...(await Promise.all(KINDS.map(loadPart))).map((part) => part.drawings()));
const metres = (type) => types[type].m.map((v) => v / 100), look = (type, season, m = metres(type)) => draw[type](...m, null, 0, false, season), MONTHS = Array.from({ length: 12 }, (_, k) => k + 1);
const points = (parts, ...colours) => (colours.length ? parts.filter((q) => colours.includes(q.c)) : parts.length === 1 ? parts : parts.filter((q) => q.c !== 'snow')).flatMap((q) => q.p), span = (p, k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); } return [lo, hi]; };
const BARE = ['fig', 'pomegranate', 'almond', 'commonJasmine'], row = (type) => care[types[type].nameLabel];

test('nineteen species on a shelf of their own', () => {
  assert.equal(SPECIES.length, 19); assert.deepEqual(Object.keys(draw).sort(), [...SPECIES].sort()); assert.deepEqual(Object.keys(types).filter((id) => types[id].shelf === 'mildWinters').sort(), [...SPECIES].sort());
  for (const type of SPECIES) { assert.equal(types[type].seasons, true, type); assert.equal(types[type].group, 'Outdoor'); assert.ok(types[type].source.every((s) => /^https:\/\/(plants\.ces\.ncsu\.edu|www\.rhs\.org\.uk|gardeningsolutions\.ifas\.ufl\.edu|ipm\.ucanr\.edu|extension\.usu\.edu)\/[\w./-]+$/.test(s)) && types[type].source.length, type); }
});
for (const type of SPECIES) test(`mild plant: ${type}`, () => {
  const used = new Set(), looks = new Set(), [, , high] = metres(type);
  for (const season of ['summer', 'winter', ...MONTHS.flatMap((month) => [{ month }, { month, snow: true }])]) {
    const parts = look(type, season), what = `${type} ${JSON.stringify(season)}`, tris = parts.reduce((n, q) => n + q.i.length / 3, 0); looks.add(JSON.stringify(parts.map((q) => [q.c, q.p.length])));
    assert.ok(tris > 0 && tris <= 1500, `${what}: ${tris} triangles`); for (const q of parts) { used.add(q.c); assert.ok(q.p.every(Number.isFinite), what); assert.ok(['a', 'b'].includes(q.c) || types[type].pal[q.c], `${what}: the colour ${q.c}`); }
    assert.ok(span(points(parts), 1)[0] <= 0.02 * high + 0.005, `${what} stands on the ground`); assert.ok(span(points(parts), 1)[1] <= high * 1.03, `${what} is not higher than its measure`);
    assert.deepEqual(look(type, season), parts, `${what}: the same plant every time`);
  }
  assert.deepEqual([...used].filter((c) => c !== 'a' && c !== 'b').sort(), Object.keys(types[type].pal).sort(), 'every colour of the row is used'); assert.ok(looks.size >= 2, 'the look follows the year');
  for (const m of [metres(type), metres(type).map((v) => v * 0.5), metres(type).map((v, k) => v * [1.6, 0.8, 1.2][k])]) { const p = points(look(type, 'summer', m)); [0, 2].forEach((k, j) => { const [lo, hi] = span(p, k); assert.ok(Math.abs(hi - lo - m[j]) < 0.01, `${type}: ${hi - lo} of ${m[j]}`); }); assert.ok(Math.abs(span(p, 1)[1] - m[2]) < 0.01); }
  for (const c of ['a', 'b']) assert.ok(MONTHS.some((month) => points(look(type, { month }), c).length), `the colour ${c} can be chosen and seen`);
});
test('all of them stand in the winter; the evergreens keep their leaves and the others drop them', () => {
  for (const type of SPECIES) { const parts = look(type, { month: 1 }); assert.ok(span(points(parts), 1)[1] / metres(type)[2] > 0.45, type); assert.equal(!points(parts, 'a').length, BARE.includes(type), type); }
});
test('the flowers come in the months the care tells', () => {
  const FLOWER = { olive: 'olive_flower', lemon: 'white', orange: 'white', pomegranate: 'b', almond: 'b', oleander: 'b', chineseHibiscus: 'b', bottlebrush: 'b', bougainvillea: 'b', commonJasmine: 'b', agapanthus: 'b', canaryDatePalm: 'cream', mexicanFanPalm: 'cream', windmillPalm: 'yellow' };
  for (const type of ['canaryDatePalm', 'mexicanFanPalm', 'windmillPalm', 'oleander', 'chineseHibiscus', 'bottlebrush', 'bougainvillea', 'commonJasmine', 'agapanthus', 'almond']) for (const month of MONTHS) assert.equal(points(look(type, { month }), FLOWER[type]).length > 0, row(type).blom.includes(month), `${type} in month ${month}`);
});

/* What people call them -> the first answers. The care is only given to a name that means one species. */
const FOUND = { olive: 'olive', oliv: 'olive', olivträd: 'olive', lemon: 'lemon', citron: 'lemon', 'orange tree': 'orange', apelsinträd: 'orange', citrus: 'lemon', 'fig tree': 'fig', fikon: 'fig', oleander: 'oleander', nerium: 'oleander', bougainvillea: 'bougainvillea', cypress: 'italianCypress', palm: 'palm', 'palm tree': 'windmillPalm', palmträd: 'windmillPalm', 'garden palm': 'windmillPalm', 'fan palm': 'windmillPalm', chamaerops: 'windmillPalm', väderkvarnspalm: 'windmillPalm', washingtonia: 'mexicanFanPalm', 'date palm': 'canaryDatePalm', 'coconut palm': 'canaryDatePalm', kokospalm: 'canaryDatePalm', kanariepalm: 'palm', agave: 'centuryPlant', eucalyptus: 'silverDollarGum', eukalyptus: 'silverDollarGum', hibiscus: 'chineseHibiscus', hibiskus: 'chineseHibiscus', jasmine: 'commonJasmine', jasmin: 'commonJasmine',
  camellia: 'rhododendron', kamelia: 'rhododendron', wisteria: 'honeysuckle', laurel: 'bayLaurel', lagerträd: 'bayLaurel', bamboo: 'featherReedGrass', pampas: 'featherReedGrass', geranium: 'pelargonium', agapanthus: 'agapanthus', 'afrikas blå lilja': 'agapanthus', pomegranate: 'pomegranate', granatäpple: 'pomegranate', almond: 'almond', mandelträd: 'almond', bottlebrush: 'bottlebrush', lampborstbuske: 'bottlebrush', protea: 'bottlebrush', succulent: 'aloeVera', oregano: 'thyme', sage: 'basil', aubergine: 'pepper', melon: 'cucumber', sweetcorn: 'featherReedGrass', zucchini: 'squash', artichoke: 'sunflower' };
test('the names of warmer places find a plant, and the right one first', () => { const find = makeFinder(types, shelves); for (const [name, type] of Object.entries(FOUND)) { const { hits, near } = find(name); assert.ok(!near && hits[0] === type, `${name}: ${near} ${hits.slice(0, 4)}`); } });
test('a palm tree is a palm for the garden, three to choose from before the one in a pot', () => { const { hits } = makeFinder(types, shelves)('palm tree'); assert.deepEqual([...hits.slice(0, 3)].sort(), ['canaryDatePalm', 'mexicanFanPalm', 'windmillPalm']); assert.equal(hits[3], 'palm'); });
test('what came first before still comes first', () => { const find = makeFinder(types, shelves); for (const [name, type] of Object.entries({ basil: 'basil', tuja: 'thujaSmaragd', ek: 'oak', tall: 'scotsPine', kaprifol: 'honeysuckle', kaktus: 'columnCactus', fiolfikus: 'fiddleLeafFig', grönkål: 'kale', aloe: 'aloeVera', lampa: makeFinder(types, shelves)('lamp').hits[0] })) assert.equal(find(name).hits[0], type, name); });
test('another species never gets their care', () => {
  for (const name of ['Citrus', 'Lime', 'Agave', 'Eucalyptus', 'Eukalyptus', 'Hibiscus', 'Hibiskus', 'Jasmine', 'Jasmin', 'Cypress', 'Bottlebrush', 'Camellia', 'Kamelia', 'Protea', 'Laurel', 'Wisteria', 'Blåregn', 'Olive willow', 'Silverbuske', 'Fikus', 'Winter jasmine', 'Star jasmine', 'Cherry laurel', 'Lagerhägg', 'Palm', 'Palm tree', 'Fan palm', 'Date palm', 'Coconut palm', 'Artichoke', 'Rose of Sharon']) assert.equal(skotsel(care, { type: name, nameLabel: '' }), null, name);
  for (const type of SPECIES) assert.equal(skotsel(care, { type: '', nameLabel: types[type].nameLabel }), row(type), type);
});

const PLACES = { Umea: [63.83, 20.26, 12], Malmo: [55.6, 13, 12], Athens: [37.98, 23.73, 70], Melbourne: [-37.81, 144.96, 31] }, at = (name) => climate({ config: Object.fromEntries(['latitude', 'longitude', 'elevation'].map((k, i) => [k, PLACES[name][i]])) });
const month = (r, start) => +Object.entries(r.kalender).find(([, tasks]) => tasks.some((t) => t.startsWith(start)))?.[0], IN = /^Take (it|pots) indoors before/;
test('in Umeå the pot goes out in June and in again in September, and the text says so calmly', () => {
  for (const type of SPECIES) { const r = careHere(row(type), at('Umea')); assert.equal(month(r, 'Move out when the frost nights are over'), 6, type); assert.ok(r.kalender[9].some((t) => IN.test(t)), type); assert.match(r.vinter, /pot (indoors|in) /, type); assert.doesNotMatch(JSON.stringify(r), /!|danger|warning|must not|die[sd]?\b/i, type); assert.equal(r.zon, 'For mild winters; elsewhere in a pot'); }
});
test('in Athens and Melbourne nothing has to be taken indoors, and half a year lies between them', () => {
  for (const place of ['Athens', 'Melbourne']) for (const type of SPECIES) { const r = careHere(row(type), at(place)), tasks = Object.values(r.kalender).flat(); assert.equal(r.vinter, '', `${type} ${place}`); assert.ok(!tasks.some((t) => IN.test(t) || t.startsWith('Move out')) && tasks.length, `${type} ${place}`); }
  const when = (place) => [careHere(care['Olive tree'], at(place)).blom[0], month(careHere(care['Olive tree'], at(place)), 'Harvest'), month(careHere(care['Olive tree'], at(place)), 'Prune'), careHere(care['Almond tree'], at(place)).blom[0], month(careHere(care['Fig tree'], at(place)), 'Harvest')];
  assert.deepEqual(when('Athens'), [4, 11, 2, 2, 9]); assert.deepEqual(when('Melbourne'), [10, 5, 8, 8, 3]);
});
test('what cannot stand −8 °C goes in from the garden in Malmö a month later than in Umeå', () => {
  for (const type of ['lemon', 'orange', 'bougainvillea', 'bottlebrush', 'oleander', 'olive', 'agapanthus', 'centuryPlant', 'canaryDatePalm', 'mexicanFanPalm']) { const r = careHere(row(type), at('Malmo')); assert.equal(month(r, 'Move out'), 5, type); assert.equal(month(r, 'Take it indoors'), 10, type); assert.match(monthsHere(r.vinter, row(type), at('Malmo'), 'en', 'vinter'), /in October/, type); }
  assert.equal(month(careHere(care['Chinese hibiscus'], at('Malmo')), 'Take pots'), 9, 'it goes in before the cold nights, not before the frost');
});
test('the lowest temperature is told for every one, and what stands in a pot has all it needs to be moved', () => { for (const type of SPECIES) { const r = row(type); assert.ok(r.pot && r.lowest < 0 && r.lowest >= -18, type); assert.ok(r.coldOnly.includes('vinter') && r.coldOnly.length === 3, type); } });
