import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/* Older models that once missed their size: they fill it, and follow a smaller and a larger one. */
globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { types, buildObject } = await import(new URL('kit.js', base)), registry = await types(async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8')));
const checker = await import('./check-catalogue.mjs');
const corrected = 'stairs returnStairs stairPost tv trampoline playhouse flowerbed powerRack weightBench legPress treadmill gymRings carModel roundTub stoneGrill stoneGrill2 paellaGrill foldingChair octagonTable cantileverParasol slatFence deckStairs'.split(' ');
for (const type of corrected) test('older model: ' + type, () => { for (const scale of [0.75, 1, 1.3]) { const m = registry[type].m.map((v) => Math.round(v * scale)); assert.deepEqual(checker.shape(type, registry[type], buildObject, m).errors, [], `${type} ${m}`); } });

const top = (part) => Math.max(...part.p.filter((_, i) => i % 3 === 1));
test('a staircase ends at the height between the floors, with a handrail on the way up', () => {
  for (const type of ['stairs', 'stairPost', 'returnStairs']) for (const h of [220, 250, 300]) {
    const [b, d] = registry[type].m, model = buildObject('fm_test', { type, m: [b, d, h], f: registry[type].f, x: 0, y: 0, z: 0 }).o.d;
    const rail = model.find((part) => part.m.endsWith(registry[type].f[1].slice(1))), steps = model.find((part) => part !== rail);
    assert.equal(top(steps), h); assert.ok(top(rail) <= h && top(rail) > h * 0.75, `${type} ${h}: handrail to ${top(rail)}`);
  }
});
