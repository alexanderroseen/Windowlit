import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { MAX_TRIANGLES, loadCatalogue, shape } from './check-catalogue.mjs';

const { POTTED_TYPES, plantTemplates } = await import('../custom_components/windowlit/www/windowlit/fn/plant-templates.js');
const { catalogue, buildObject } = await loadCatalogue(), rows = catalogue.types, draw = plantTemplates();
const measure = (type) => rows[type].m.map((v) => v / 100), points = (parts, ...colours) => parts.filter((q) => colours.includes(q.c)).flatMap((q) => q.p);
const span = (p, k) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); } return [lo, hi]; };

test('six house plants are drawn in a pot', () => assert.deepEqual([...POTTED_TYPES].sort(), ['alocasia', 'fern', 'monstera', 'palm', 'strelitzia', 'yucca']));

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
  assert.ok(low === high && high < top && high > top * 0.6); assert.ok(x2 - x1 <= 0.41 * Math.min(...measure(type).slice(0, 2)) && top < 0.45 * h / 100);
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
