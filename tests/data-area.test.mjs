import test from 'node:test';
import assert from 'node:assert/strict';
import { currentUrl } from '../custom_components/windowlit/www/windowlit/fn/datadir.js';

globalThis.location = { href: 'https://ha.example.com/huset/0' };
const key = 'k'.repeat(43), info = { url: `/windowlit_data/${key}/`, files: { 'house.json': 7, 'hus.json': 7, 'bild/quick-plan.json': 3 } };
const own = `https://ha.example.com/windowlit_data/${key}/`;

test('an address without the private key finds the same file', () => {
  assert.equal(currentUrl(info, '/windowlit_data/hus.json'), own + 'hus.json?v=7');
  assert.equal(currentUrl(info, 'https://ha.example.com/windowlit_data/house.json?v=2'), own + 'house.json?v=7');
  assert.equal(currentUrl(info, '/windowlit_data/bild/quick-plan.json'), own + 'bild/quick-plan.json?v=3');
});
test('an address with an earlier key finds the same file', () => {
  assert.equal(currentUrl(info, `/windowlit_data/${'o'.repeat(43)}/house.json`), own + 'house.json?v=7');
});
test('other addresses stay as they are', () => {
  for (const u of ['/local/house.json', 'https://other.example.org/windowlit_data/house.json', `/windowlit_data/${key}/house.json`, '/windowlit_data/missing.json'])
    assert.equal(currentUrl(info, u), u);
  assert.equal(currentUrl(null, '/windowlit_data/house.json'), '/windowlit_data/house.json');
});
