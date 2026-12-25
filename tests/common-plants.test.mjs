/* The common plants that are drawn in parts of their own: more flowers, climbers, vegetables and herbs. Plants in pots are in potted-plants.test.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis;
const www = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), json = async (path) => JSON.parse(await readFile(new URL(path, www), 'utf8'));
const { types, shelves } = await json('fn/catalog.json'), { _om, ...care } = await json('plants/care.json');
const { PARTS, partOf, loadPart } = await import(new URL('fn/home-templates-parts.js', www)), { skotsel } = await import(new URL('plants/plantdata.js', www)), { makeFinder } = await import(new URL('fn/catalogue-search.js', www));
const KINDS = ['flowers', 'climbers', 'vegetables'], SPECIES = KINDS.flatMap((part) => PARTS[part].split(' ')), draw = Object.assign({}, ...(await Promise.all(KINDS.map(loadPart))).map((part) => part.drawings()));
const metres = (type) => types[type].m.map((v) => v / 100), look = (type, season, m = metres(type)) => draw[type](...m, null, 0, false, season), MONTHS = Array.from({ length: 12 }, (_, k) => k + 1);
const points = (parts, ...colours) => (colours.length ? parts.filter((q) => colours.includes(q.c)) : parts.length === 1 ? parts : parts.filter((q) => q.c !== 'snow')).flatMap((q) => q.p), span = (p, k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); } return [lo, hi]; };
const EVERGREEN = ['christmasRose', 'heather', 'ivy', 'thyme', 'rosemary'], STANDS = [...EVERGREEN, 'magnolia', 'grapevine', 'honeysuckle', 'astilbe', 'kale'];   // STANDS: something of the plant is over the snow in January

test('each part draws the species that are listed for it', () => { assert.equal(SPECIES.length, 28); assert.deepEqual(Object.keys(draw).sort(), [...SPECIES].sort()); for (const type of SPECIES) { assert.equal(types[type].seasons, true, type); assert.equal(types[type].group, 'Outdoor'); assert.equal(partOf.get(type) !== undefined, true); } });

for (const type of SPECIES) test(`common plant: ${type}`, () => {
  const row = types[type], used = new Set(), looks = new Set();
  for (const season of ['summer', 'winter', ...MONTHS.flatMap((month) => [{ month }, { month, snow: true }])]) {
    const parts = look(type, season), what = `${type} ${JSON.stringify(season)}`, tris = parts.reduce((n, q) => n + q.i.length / 3, 0); looks.add(JSON.stringify(parts.map((q) => [q.c, q.p.length])));
    assert.ok(tris > 0 && tris <= 1500, `${what}: ${tris} triangles`); for (const q of parts) { used.add(q.c); assert.ok(q.p.every(Number.isFinite), what); assert.ok(['a', 'b'].includes(q.c) || row.pal[q.c], `${what}: the colour ${q.c}`); }
    assert.ok(span(parts.flatMap((q) => q.p), 1)[0] <= 0.02 * metres(type)[2] + 0.005, `${what} stands on the ground`); assert.ok(span(points(parts), 1)[1] <= metres(type)[2] * 1.03, `${what} is not higher than its measure`);
    assert.deepEqual(look(type, season), parts, `${what}: the same plant every time`);
  }
  assert.deepEqual([...used].filter((c) => c !== 'a' && c !== 'b').sort(), Object.keys(row.pal).sort(), 'every colour of the row is used'); assert.ok(looks.size >= 3, 'the look follows the month');
  for (const m of [metres(type), metres(type).map((v) => v * 0.5), metres(type).map((v, k) => v * [1.6, 0.8, 1.2][k])]) { const p = points(look(type, 'summer', m)); [0, 2].forEach((k, j) => { const [lo, hi] = span(p, k); assert.ok(Math.abs(hi - lo - m[j]) < 0.01, `${type}: ${hi - lo} of ${m[j]}`); }); assert.ok(Math.abs(span(p, 1)[1] - m[2]) < 0.01); }
  const summer = look(type, 'summer'); for (const c of ['a', 'b']) assert.ok(type === 'magnolia' && c === 'a' || points(summer, c).length || points(look(type, { month: 6 }), c).length, `the colour ${c} can be chosen and seen`);
  assert.ok(row.source.length && row.source.every((s) => /^https:\/\/(plants\.ces\.ncsu\.edu|www\.rhs\.org\.uk)\//.test(s)), type);
});

test('what stands in the winter stands, evergreens keep their leaves, and the rest is under the snow', () => {
  for (const type of SPECIES) { const parts = look(type, 'winter'), top = span(points(parts), 1)[1] / metres(type)[2]; assert.equal(top > 0.45, STANDS.includes(type), `${type}: ${top}`); if (EVERGREEN.includes(type)) assert.ok(points(parts, 'a').length, type); }
});
test('the flowers come in the months the care tells', () => {
  for (const [type, part] of Object.entries({ magnolia: 'b', lupin: 'b', dahlia: 'b', astilbe: 'b', sunflower: 'b', petunia: 'b', potMarigold: 'b', crocus: 'b', snowdrop: 'b', heather: 'b', honeysuckle: 'b', dill: 'b' })) {
    const told = care[types[type].nameLabel].blom; for (const month of told) assert.ok(points(look(type, { month }), part).length, `${type} flowers in month ${month}`);
    for (const month of [1, 11]) assert.ok(!points(look(type, { month }), part).length, `${type} in month ${month}`);
  }
});

/* Other common names lead to the nearest form. They must never give the care of the species that form was drawn after. */
const NEAREST = { vitlök: 'onion', purjolök: 'onion', bönor: 'pea', luktärt: 'pea', majs: 'featherReedGrass', pumpa: 'squash', broccoli: 'kale', vitkål: 'kale', blomkål: 'kale', rödbeta: 'carrot', palsternacka: 'carrot', rädisa: 'carrot', spenat: 'lettuce', mangold: 'lettuce', chili: 'pepper', aubergine: 'pepper', salvia: 'basil', citronmeliss: 'basil', koriander: 'parsley', oregano: 'thyme', palettblad: 'mint',
  pensé: 'petunia', viol: 'petunia', tagetes: 'potMarigold', scilla: 'crocus', vintergäck: 'snowdrop', liljekonvalj: 'snowdrop', riddarsporre: 'lupin', stockros: 'lupin', krysantemum: 'dahlia', lingon: 'heather', vildvin: 'grapevine', blåregn: 'honeysuckle', forsythia: 'mockOrange', fläder: 'snowballBush', kastanj: 'deciduous', iris: 'daylily', vallmo: 'tulip', begonia: 'pelargonium', benjaminfikus: 'rubberPlant', melon: 'cucumber', sötpotatis: 'potato' };
test('other common names find the nearest form, and never the care of another species', () => {
  const find = makeFinder(types, shelves);
  for (const [name, type] of Object.entries(NEAREST)) { const { hits, near } = find(name); assert.ok(!near && hits.slice(0, 3).includes(type), `${name}: ${hits.slice(0, 4)}`); if (name !== 'pumpa') assert.equal(skotsel(care, { type: name }), null, `${name} has no care`); assert.equal(skotsel(care, { type: '', nameLabel: name[0].toUpperCase() + name.slice(1) }) === null, true, name); }
});
test('a species finds its care by the name it has in the catalogue', () => { for (const type of [...SPECIES, 'dragonTree', 'rubberPlant']) assert.ok(skotsel(care, { type: '', nameLabel: types[type].nameLabel })?.latin, type); });
test('the care does not say anything about what is poisonous', () => { for (const [key, row] of Object.entries(care)) assert.doesNotMatch(JSON.stringify(row), /poison|toxic|harmful|edible/i, key); });
