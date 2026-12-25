import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { FN, SHAPES, WHOLE } from './lamp-catalogue-shapes.mjs';

globalThis.self = globalThis;
let fetched = [], missing = new Set(), saved = null;
globalThis.fetch = async (url) => {
  const name = new URL(url).pathname.split('/').pop(); fetched.push(name);
  return missing.has(name) ? { ok: false, status: 404 } : saved && name === SHAPES ? { ok: true, json: async () => saved } : { ok: true, json: async () => JSON.parse(await readFile(new URL(name, FN), 'utf8')) };
};
const card = (copy) => import(new URL('lamp-models.js?' + copy, FN));   // each copy starts without anything fetched
const numbers = Object.keys(JSON.parse(await readFile(new URL(WHOLE, FN), 'utf8')).k);
const drawn = ({ fam, suggested, body, measure, level, nr }) => ({ fam, suggested, body, measure, level, nr });

test('every model number is drawn the same from the small file as from the whole catalogue, and only the small one is fetched', async () => {
  const small = await card('small'), whole = await card('whole'); fetched = [];
  await small.loadShapes(); assert.deepEqual(fetched, [SHAPES]); await whole.loadCatalog(); assert.ok(numbers.length > 3400);
  for (const nr of numbers) {
    for (const device of [{ model: nr }, { model_id: nr, model: 'A lamp', manufacturer: 'Somebody' }]) assert.deepEqual(drawn(small.feelAgain(device, 'light.test')), drawn(whole.feelAgain(device, 'light.test')), nr);
    assert.deepEqual(small.modelRefRow(nr), whole.modelRefRow(nr), nr);
  }
  assert.equal(small.catalogEntries(), null, 'a search still knows that the names are not here');
  fetched = []; await small.loadCatalog(); assert.deepEqual(fetched, [WHOLE]);
  for (const nr of numbers) { assert.deepEqual(small.feelAgain({ model: nr }, ''), whole.feelAgain({ model: nr }, ''), nr); assert.deepEqual(small.formSource(nr), whole.formSource(nr), nr); }
  fetched = []; await small.loadShapes(); assert.deepEqual(fetched, [], 'nothing more is needed after that');
});

test('a browser that still has the older small file draws the same lamps', async () => {
  const now = await card('now'), before = await card('before'); await now.loadShapes(); fetched = [];
  const { k } = JSON.parse(await readFile(new URL(WHOLE, FN), 'utf8')), rows = new Map();
  for (const [nr, [fam, code, , len, body, count]] of Object.entries(k)) { const key = JSON.stringify([fam, code, len ?? null, body ?? null, count ?? null]); rows.set(key, [...(rows.get(key) || []), nr]); }
  saved = { v: 1, shapes: [...rows].map(([key, list]) => [...JSON.parse(key), list.join('|')]) };
  await before.loadShapes(); saved = null; assert.deepEqual(fetched, [SHAPES], 'the whole catalogue is not needed');
  for (const nr of numbers) { assert.deepEqual(before.feelAgain({ model: nr }, 'light.test'), now.feelAgain({ model: nr }, 'light.test'), nr); assert.deepEqual(before.modelRefRow(nr), now.modelRefRow(nr), nr); }
});

test('a lamp without a name yet is called by its maker and number', async () => {
  const { loadShapes, feelAgain } = await card('names'); await loadShapes();
  const m = feelAgain({ manufacturer: 'Govee', model: 'H6065' }, ''); assert.equal(m.text, 'Govee H6065'); assert.equal(m.source, null); assert.equal(m.nr, 'H6065');
  assert.equal(feelAgain({ manufacturer: 'Govee', model: 'H1141' }, '').text, 'Govee H1141 is a lamp, but the shape is unknown');
});

test('the whole catalogue answers when the small file is missing, and a lost contact is tried again', async () => {
  const { loadShapes, feelAgain } = await card('missing'); missing = new Set([SHAPES, WHOLE]); fetched = [];
  assert.deepEqual(await loadShapes(), {}); assert.deepEqual(fetched, [SHAPES, WHOLE]); assert.equal(feelAgain({ model: 'LED2003G10' }, '').level, 'guess');
  missing = new Set([SHAPES]); await loadShapes(); assert.equal(feelAgain({ model: 'LED2003G10' }, '').level, 'known'); missing = new Set();
});

test('the details of a lamp get the name and the source when they are opened', async () => {
  const src = await readFile(new URL('lamps3d.js', FN), 'utf8'), { esc } = await import(new URL('../overview.js', FN)), { sourceHtml } = await import(new URL('lamp-search-html.js', FN)), M = await import(new URL('lamp-models.js', FN)), { say } = await import(new URL('lang.js', FN));
  const body = src.slice(src.indexOf('  _lampModText(M) {'), src.indexOf('  _lampModHtml(L) {')), Lamp = new Function('esc', 'sourceHtml', 'feelAgain', 'say', `return class {\n${body}\n}`)(esc, sourceHtml, M.feelAgain, say);
  await M.loadShapes(); const L = { dev: { manufacturer: 'Govee', model: 'H6065' }, lampName: 'Wall' }, k = Object.assign(new Lamp(), { _newerL: { 'light.a': L }, _lampModChoice: {} }), p = { innerHTML: '' };
  L.modelRef = M.feelAgain(L.dev, L.lampName); const { measure, level } = L.modelRef; assert.equal(k._lampModText(L.modelRef), 'Govee H6065');
  await M.loadCatalog(); k._lampModSource('light.a', { isConnected: false, querySelector: () => p }); assert.equal(p.innerHTML, '', 'a closed panel is left alone');
  k._lampModSource('light.a', { isConnected: true, querySelector: () => p }); assert.match(p.innerHTML, /^Govee Glide RGBIC Y Lights \(H6065\)\. /); assert.match(p.innerHTML, /href="https:\/\/eu\.govee\.com/);
  assert.equal(L.modelRef.measure, measure); assert.equal(L.modelRef.level, level);
  k._lampModSource('light.gone', { isConnected: true, querySelector: () => p });
});
