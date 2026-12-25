import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FN, SHAPES, WHOLE, packed, shapesOf, unpacked } from './lamp-catalogue-shapes.mjs';

const text = async (name) => (await readFile(new URL(name, FN), 'utf8')).replace(/\r\n/g, '\n');
const catalogue = JSON.parse(await text(WHOLE)), written = await text(SHAPES);

test('the small file with the shapes is as new as the lamp catalogue', () => {
  assert.ok(written === shapesOf(catalogue), 'run: node lamp-catalogue-shapes.mjs --write');
});

test('every model number has the same family, source code, length, shape and count in both files', () => {
  const small = new Map();
  for (const [fam, code, len, body, count, numbers] of JSON.parse(written).rows) for (const nr of unpacked(numbers)) { assert.ok(!small.has(nr), nr + ' is there twice'); small.set(nr, [fam, code, len, body, count]); }
  assert.equal(small.size, Object.keys(catalogue.k).length);
  for (const [nr, [fam, code, , len, body, count]] of Object.entries(catalogue.k)) assert.deepEqual(small.get(nr), [fam, code, len ?? null, body ?? null, count ?? null], nr);
});

test('numbers are written as what they do not share with the one before, and come back as they were', () => {
  assert.equal(packed(['LWB010', 'LWA001', 'LWA004']), 'aLWA001f4cB010');
  const odd = ['1', '12', '12 (B)', 'A/B', 'A/B/C', 'X"\\Y', '\uFFFD-1', 'M'.repeat(40) + '1', 'M'.repeat(40) + '2']; assert.deepEqual(unpacked(packed(odd)), [...odd].sort());
  assert.deepEqual(unpacked(packed([])), []); assert.throws(() => shapesOf({ k: { 'lwa001': ['lightBulb', 'z', 'A lamp'] } }), /small letters/);
});

test('the file a viewer fetches stays small and carries no names or links', () => {
  assert.ok(written.length < 60_000, written.length + ' bytes'); assert.doesNotMatch(written, /https?:|Govee /);
});
