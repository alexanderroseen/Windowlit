import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';

/* What one plant in the window costs to fetch. This has to be first: a module is fetched only once. */
globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), fetched = [];
const packed = existsSync(new URL('../pack/load.js', base)), PACK = new URL('../pack/', base).href;   // a release with few files: the parts lie together in packs
registerHooks({ load(url, context, next) { if (url.startsWith(base.href)) fetched.push(url.slice(base.href.length)); else if (url.startsWith(PACK) && /catalogue|drawing/.test(url)) fetched.push('../pack/' + url.slice(PACK.length)); return next(url, context); } });
const { partsFor, loadPart } = await import(new URL('home-templates-parts.js', base)); fetched.length = 0;
const onePlant = partsFor({ fm_a: { type: 'monstera' }, fm_b: { type: 'sofa' } }); await Promise.all(onePlant.map(loadPart));
const files = [...fetched].sort(), size = async (names) => (await Promise.all(names.map((name) => stat(new URL(name, base))))).reduce((sum, file) => sum + file.size, 0) / 1000;

const { MAX_TRIANGLES, loadCatalogue, shape } = await import('./check-catalogue.mjs');
const { POTTED_TYPES, OUTDOOR_TYPES, plantTemplates } = await import(new URL('plant-templates.js', base)), garden = await import(new URL('garden-plants.js', base)), potted = await import(new URL('potted-plants.js', base));
const { catalogue, buildObject } = await loadCatalogue(), rows = catalogue.types, draw = plantTemplates();
const measure = (type) => rows[type].m.map((v) => v / 100), points = (parts, ...colours) => parts.filter((q) => colours.includes(q.c)).flatMap((q) => q.p);
const span = (p, k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); } return [lo, hi]; };

const FIRST = ['yucca', 'palm', 'monstera', 'strelitzia', 'alocasia', 'fern'];
/* How much of the width the pot may take: a compact plant fills its pot, a wide one hangs far outside it. */
const POT = { snakePlant: 0.69, zzPlant: 0.49, mothOrchid: 0.53, pelargonium: 0.53, fiddleLeafFig: 0.43, peaceLily: 0.49, goldenPothos: 0.43, spiderPlant: 0.41, umbrellaTree: 0.47, ponytailPalm: 0.43, aloeVera: 0.55, columnCactus: 1.01, poinsettia: 0.41, hyacinth: 0.81, amaryllis: 0.55, dragonTree: 0.49, rubberPlant: 0.47 };
const SMALL = ['mothOrchid', 'snakePlant', 'aloeVera', 'columnCactus', 'poinsettia', 'hyacinth', 'amaryllis'];

test('twenty-three house plants are drawn in a pot', () => assert.deepEqual(POTTED_TYPES, [...FIRST, ...Object.keys(POT)]));

test('a home with one house plant fetches the plants in pots and not the garden', async (t) => {
  assert.deepEqual(onePlant, ['potted']); assert.deepEqual(files, packed ? ['../pack/catalogue.js'] : ['home-templates-base.js', 'home-templates-potted.js', 'potted-plants.js']);
  const kB = await size(files), outside = await size(['garden-plants.js', 'home-templates-plants.js', 'plant-shapes.js', 'tree-shapes.js', 'hydrangea.js']);
  t.diagnostic(`one house plant: ${kB.toFixed(1)} kB in ${files.length} files; the trees and shrubs it does not fetch: ${outside.toFixed(1)} kB`);
  assert.ok(kB < (packed ? 220 : 60), `${kB} kB`);   // packed: with everything else that is common in a home
});

/* The first six were moved from plant-templates.js to a file of their own. These are the prints of every point, triangle and colour before the move, in four sizes.
   When a plant is drawn better on purpose, its print is changed here together with the drawing. */
const BEFORE = { yucca: '3661e81d78d41afd17be359f', palm: '82d39b97c239fddd44fe3bb1', monstera: 'fcb633f87098208084cc3bf9', strelitzia: '79fdd16dd4fa470e43c8ba69', alocasia: '4a748d5686af2e0718896f9f', fern: '1613ea7c5bd34667aae4c962' };
test('the six house plants that were moved have exactly the shape they had', () => {
  for (const type of FIRST) {
    const h = createHash('sha256'), [b, d, tall] = rows[type].m.map((v) => v / 100);
    for (const m of [[1, 1, 1], [0.5, 0.5, 0.5], [1.4, 0.8, 1], [1, 1, 0.6]]) h.update(JSON.stringify(draw[type](b * m[0], d * m[1], tall * m[2])));
    assert.equal(h.digest('hex').slice(0, 24), BEFORE[type], type);
  }
});

test('plant-templates.js still answers for every plant, and the two files share nothing', () => {
  assert.deepEqual(Object.keys(draw), [...POTTED_TYPES, ...OUTDOOR_TYPES]); assert.equal(typeof garden.thujaGeo, 'function');
  assert.deepEqual([Object.keys(potted.pottedTemplates()), Object.keys(garden.outdoorTemplates())], [POTTED_TYPES, OUTDOOR_TYPES]);
});
test('the small tools that are copied, so that a house plant does not fetch the trees, are the same', async () => {
  const text = async (name) => (await readFile(new URL(name, base), 'utf8')).replaceAll('\r', ''), box = (s) => s.match(/function box\(p\).*\n/)[0];
  const code = (f) => String(f).replaceAll('\r', '').replace(/^function [\w$]+/, 'function');   // in a pack one of them has another name
  assert.equal(code(potted.random), code((await import(new URL('tree-shapes.js', base))).random));
  assert.equal(box(await text('potted-plants.js')), box(await text('garden-plants.js')));
});

for (const type of POTTED_TYPES) test('house plant: ' + type, () => {
  const row = rows[type], [b, d, h] = row.m;
  for (const m of [row.m, [b * 0.5, d * 0.5, h * 0.5], [b * 1.5, d * 1.5, h * 1.5], [b * 0.6, d, h], [b, d, h * 0.6]]) {   // the size is the one that is chosen, whatever its shape
    const { errors, triangles, size } = shape(type, row, buildObject, m);
    assert.deepEqual(errors, [], m.join(' x ')); assert.ok(triangles <= MAX_TRIANGLES);
    size.forEach((v, k) => assert.ok(Math.abs(v - m[k]) <= 0.5, `${'width depth height'.split(' ')[k]} ${v} of ${m[k]}`));
  }
  const parts = draw[type](...measure(type)), names = new Set(parts.map((q) => q.c));
  for (const c of names) assert.ok(['a', 'b'].includes(c) || row.pal[c], `the colour ${c} is in the row`);
  for (const c of Object.keys(row.pal)) assert.ok(names.has(c), `the colour ${c} is used`);
  assert.deepEqual(draw[type](...measure(type)), parts, 'the same plant every time');
  // the pot stands in the middle, is round, holds the soil and stays small beside the plant
  const pot = points(parts, 'b'), [x1, x2] = span(pot, 0), [z1, z2] = span(pot, 2), top = span(pot, 1)[1], [low, high] = span(points(parts, 'soil'), 1);
  assert.ok(Math.abs(x1 + x2) < 0.005 && Math.abs(z1 + z2) < 0.005 && Math.abs((x2 - x1) - (z2 - z1)) < 0.02);
  const floor = row.modeKey === 'roof' ? span(pot, 1)[0] : 0;
  assert.ok(low === high && high < top && high - floor > (top - floor) * 0.6); assert.ok(x2 - x1 <= (POT[type] || 0.41) * Math.min(...measure(type).slice(0, 2)) && top - floor < 0.45 * h / 100, 'the pot is small beside the plant');
  const wide = draw[type](measure(type)[0] * 2, measure(type)[1], h / 100), p = points(wide, 'b'), [a1, a2] = span(p, 0), [c1, c2] = span(p, 2);
  assert.ok(Math.abs((a2 - a1) - (c2 - c1)) < 0.02, 'the pot is round in a wide plant too');
});

test('every species grows in its own way', () => {
  const leaves = (type) => points(draw[type](...measure(type)), 'a'), low = (type) => span(leaves(type), 1)[0] / measure(type)[2];
  const pieces = (type) => { const p = leaves(type), at = (k) => [0, 1, 2].map((j) => Math.round(p[k + j] * 2000)).join(), up = new Map(), root = (v) => { while (up.has(v)) v = up.get(v); return v; }; for (let k = 0; k < p.length; k += 9) { const [a, b, c] = [k, k + 3, k + 6].map(at).map(root); if (b !== a) up.set(b, a); const e = root(c), g = root(a); if (e !== g) up.set(e, g); } return new Set(Array.from({ length: p.length / 3 }, (_, k) => root(at(k * 3)))).size; };
  assert.ok(low('yucca') > 0.25, 'a yucca has a bare stem'); assert.ok(low('fern') < 0.15, 'the fronds of a fern hang over the pot'); assert.ok(low('strelitzia') > 0.3, 'a strelitzia has long bare stalks');
  assert.deepEqual(['palm', 'monstera', 'strelitzia', 'alocasia', 'yucca', 'fern'].map(pieces), [294, 11, 10, 14, 42, 28], 'pairs of leaflets on the palm, whole leaves or fronds on the others');
  // The slits of a monstera reach far into the leaf: many sharp steps along the edge, compared with the whole edge of an alocasia.
  const edges = (type) => { const p = leaves(type), seen = new Map(), at = (k) => [0, 1, 2].map((j) => Math.round(p[k + j] * 2000)).join(); for (let k = 0; k < p.length; k += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) { const e = [at(k + a), at(k + b)].sort().join('|'); seen.set(e, (seen.get(e) || 0) + 1); } return [...seen.values()].filter((n) => n === 1).length; };
  assert.ok(edges('monstera') / 11 > 1.8 * edges('alocasia') / 14);
});

test('the older list is empty of plants', async () => {
  const text = await readFile(new URL('check-catalogue.mjs', import.meta.url), 'utf8'), older = [...text.matchAll(/"([\w ]+)"\.split\(" "\)/g)].flatMap((m) => m[1].split(' '));
  assert.ok(older.length); for (const type of POTTED_TYPES) assert.ok(!older.includes(type), type);
});

test('the plants for a window sill are light, land on what they are placed on, and take a colour of their own', () => {
  for (const type of SMALL) assert.ok(shape(type, rows[type], buildObject).triangles <= 600, type);
  for (const type of Object.keys(POT)) {
    const row = rows[type]; assert.equal(row.modeKey, { fiddleLeafFig: 'floor', goldenPothos: 'roof', dragonTree: 'floor', rubberPlant: 'floor' }[type] || 'surface', type);
    const { material } = buildObject('fm_test', { type, m: row.m, f: ['#123456', '#654321'], x: 0, y: 0, z: 0 }), colours = Object.values(material).map((v) => v.c);
    assert.ok(colours.includes('#123456') && colours.includes('#654321'), type); assert.ok(row.source.length, `${type} has a source`);
  }
  // a plant that is bought for its flowers takes the first colour in them, and the leaves stay green
  for (const type of ['mothOrchid', 'pelargonium', 'poinsettia', 'hyacinth', 'amaryllis']) { assert.ok(rows[type].pal.leaf, type); const leaf = span(points(draw[type](...measure(type)), 'leaf'), 1), bloom = span(points(draw[type](...measure(type)), 'a'), 1); assert.ok(bloom[1] > leaf[1], `${type}: the flowers stand above the leaves`); }
});

test('the hanging plant hangs from the ceiling of the room, with its vines below the pot', () => {
  for (const roof of [2.4, 2.7]) for (const h of [0.7, 1.15]) {
    const parts = draw.goldenPothos(0.4, 0.4, h, roof), [low, high] = span(parts.flatMap((q) => q.p), 1), pot = span(points(parts, 'b'), 1);
    assert.ok(Math.abs(high - roof) < 0.005 && Math.abs(low - (roof - h)) < 0.005); assert.ok(pot[0] - low > 0.35 * h, 'the vines reach far below the pot');
    assert.ok(span(points(parts, 'cord'), 1)[0] < pot[1], 'the cords reach the pot');
  }
});

test('the house plants are found by their Swedish and English names', () => {
  const words = { snakePlant: 'svärmorstunga', zzPlant: 'garderobsblomma', mothOrchid: 'orkidé', pelargonium: 'pelargon', fiddleLeafFig: 'fiolfikus', peaceLily: 'fredskalla', goldenPothos: 'gullranka', spiderPlant: 'ampellilja', umbrellaTree: 'paraplyaralia', ponytailPalm: 'elefantfot', aloeVera: 'aloe', columnCactus: 'kaktus', poinsettia: 'julstjärna', hyacinth: 'hyacint', amaryllis: 'hippeastrum', dragonTree: 'drakträd', rubberPlant: 'gummifikus' };
  assert.deepEqual(Object.keys(words), Object.keys(POT)); for (const [type, word] of Object.entries(words)) for (const w of [word, 'krukväxt', 'house plant']) assert.ok(rows[type].search.includes(w), `${type}: ${w}`);
});
