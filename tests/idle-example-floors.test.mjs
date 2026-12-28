import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self = globalThis.window = globalThis;
globalThis.location = new URL('http://localhost/');
globalThis.sgD = '.';
globalThis.fetch = async () => ({ ok: false });
const base = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url);
const { readPlan, buildHouse } = await import(base + 'fn/planbuild.js');
const { floorNow, floorsOf, SWAP_MS } = await import(base + 'fn/idle-board.js');

for (const name of ['flat-two-levels', 'flat-2-rooms', 'show-home', 'villa-1-storey', 'studio-stairs']) {
  test('screensaver floor cycle for ' + name, async () => {
    const raw = JSON.parse(await readFile(new URL('demo_homes/' + name + '.json', base), 'utf8'));
    const data = await buildHouse(await readPlan(raw));
    const k = { _data: data, _config: {}, _isLgh: () => data.type === 'apartment' };
    const split = name === 'flat-two-levels';
    const cycle = (saved) => [0, 1, 2, 3].map(n => floorNow(k, saved, n * SWAP_MS));
    if (split) assert.deepEqual(floorsOf(k), [0, 1]);
    assert.deepEqual(cycle({ views: [{}], toggle: false }), split ? [0, 1, 0, 1] : [null, null, null, null]);
    assert.deepEqual(cycle({ views: [{}, {}], toggle: true }), split ? [0, 0, 1, 1] : [null, null, null, null]);
    assert.deepEqual([...new Set(cycle(null))], split ? [0, 1] : [null]);
  });
}
