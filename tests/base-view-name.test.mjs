import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('House and plot keeps the saved base choice and the quick card keeps Only the house', async () => {
  const { BASE_VIEW } = await import('../custom_components/windowlit/www/windowlit/functions.js');
  const base = BASE_VIEW.find(v => v.id === 'huset');
  assert.equal(base.nameLabel, 'House and plot');
  assert.deepEqual(base.layer, { surroundings: false, tree: false });
  for (const file of ['docs/3D-VIEW.md', 'docs/PROBLEMS.md']) {
    assert.ok(read(file).includes('**' + base.nameLabel + '**'));
    assert.doesNotMatch(read(file), /\*\*Only the house\*\*/);
  }
  assert.match(read('DASHBOARD.md'), /### Only the house/);
  assert.match(read('custom_components/windowlit/www/windowlit/fn/quick-editor.js'), /data-onlyhouse="1"[^>]*>Only the house</);
});
