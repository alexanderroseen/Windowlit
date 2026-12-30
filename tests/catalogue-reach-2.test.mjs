import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const { types, shelves } = JSON.parse(await readFile(new URL('catalog.json', base), 'utf8'));
const { makeFinder } = await import(new URL('catalogue-search.js', base)), search = makeFinder(types, shelves), answers = new Map();
const find = (text) => { if (!answers.has(text)) answers.set(text, search(text)); return answers.get(text); };

test('every type can be reached on its shelf and by name, part 2 of 3', () => {
  for (const [id, row] of Object.entries(types).filter((_, index) => index % 3 === 1)) {
    assert.ok(shelves[row.shelf], id); const { hits, near } = find(row.nameLabel), place = hits.indexOf(id);
    assert.ok(place >= 0 && !near, `${id} is not found as ${row.nameLabel}`); assert.ok(place < 3, `${id} is number ${place + 1} for ${row.nameLabel}`);
    for (const text of row.search) assert.ok(find(text).hits.includes(id), `${id} is not found as ${text}`);
  }
});
