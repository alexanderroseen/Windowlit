/* Load catalogue: out and in again gives the same things, nothing is written over, and a file that is not right does no harm. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const { types, TYPES } = await import(W + 'fn/kit.js'); await types(json);
const { catalogFil, normCatalog, validCatalogEntry } = await import(W + 'fn/catalog-file.js'), { freeName, picture, previewHtml, show, verifyCatalog } = await import(W + 'fn/catalog-import.js');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const lamp = Object.keys(TYPES).find((id) => TYPES[id].lm);
const MINE = { kat_sofa1: { type: 'sofa', nameLabel: 'Blå soffan', m: [220, 95, 80], f: ['#334455', '#111111'], link: 'https://example.com/soffa' }, kat_sofa2: { type: 'sofa', nameLabel: 'Little sofa', m: [150, 80, 75], f: ['#AA5544'] },
  kat_model1: { type: 'drawer', nameLabel: 'Own model', m: [50, 40, 60], f: ['#9aa0a6'], glb: 'glb_abcdef12.glb' }, kat_lamp01: { type: lamp, nameLabel: 'My lamp', m: TYPES[lamp].m.slice(), f: TYPES[lamp].f.slice() } };
const file = (items, more = {}) => JSON.stringify({ format: 'sg-katalog', version: 1, items, ...more }), sofa = (more = {}) => ({ id: 'kat_other1', type: 'sofa', nameLabel: 'Sofa', m: [200, 90, 80], f: ['#445566'], ...more });
const asCatalog = (r) => Object.fromEntries(r.items.map((x) => [x.id, x.entry]));

test('the sample is valid', () => { for (const [id, x] of Object.entries(MINE)) assert.equal(validCatalogEntry(id, x), true, id); });
test('out and in again gives the same things in an empty home, and nothing twice in the same one', () => {
  const text = JSON.stringify(catalogFil(MINE), null, 2), r = verifyCatalog(text, {}); assert.deepEqual(asCatalog(r), MINE); assert.deepEqual(r.skipped, []); assert.equal(JSON.stringify(catalogFil(asCatalog(r)).items), JSON.stringify(catalogFil(MINE).items));
  const again = verifyCatalog(text, MINE); assert.equal(again.items.length, 0); assert.equal(again.equal.length, 4);
});
test('the same name on another thing gets a new name, and the same id a new id', () => {
  const r = verifyCatalog(file([sofa({ id: 'kat_sofa1', nameLabel: 'little SOFA' }), sofa({ id: 'kat_other2', nameLabel: 'Little sofa', m: [100, 90, 80] }), sofa({ id: 'kat_other2', nameLabel: 'New' , m: [90, 90, 80] })]), MINE);
  assert.deepEqual(r.items.map((x) => x.entry.nameLabel), ['little SOFA (2)', 'Little sofa (3)', 'New']); assert.deepEqual(r.items.map((x) => x.was), ['little SOFA', 'Little sofa', undefined]);
  const ids = r.items.map((x) => x.id); assert.equal(new Set([...ids, ...Object.keys(MINE)]).size, 7); for (const { id, entry } of r.items) assert.equal(validCatalogEntry(id, entry), true);
  const long = 'x'.repeat(60); assert.equal(freeName(long, new Set([long])).length, 60);
});
test('a file that is broken or something else is refused as a whole', () => {
  for (const bad of ['', '{', 'null', '[]', '"sg-katalog"', '{}', JSON.stringify(catalogFil(MINE)).slice(0, -9), JSON.stringify({ format: 'sg-twin', version: 1, storage: {} }), file([], { version: 0 }), file([], { version: 2 }), file([], { version: '1' }), file({}), file(undefined)]) { const r = verifyCatalog(bad, MINE); assert.equal(typeof r.error, 'string', bad.slice(0, 40)); assert.equal(r.items, undefined); }
});
test('one bad item is left out and named, the others come in', () => {
  const bad = [null, 7, [], sofa({ type: 'hovercraft' }), sofa({ type: 'constructor' }), sofa({ type: undefined }), sofa({ nameLabel: ' ' }), sofa({ nameLabel: 'x'.repeat(61) }), sofa({ m: [1, 2] }), sofa({ m: [200, 90, 1e9] }), sofa({ m: ['200', 90, 80] }), sofa({ f: ['red'] }), sofa({ f: ['#445566"><script>'] }), sofa({ link: 'javascript:alert(1)' }), sofa({ glb: '../../x.glb' }), sofa({ ent: 'light.kitchen' }), sofa({ x: 1 })];
  const r = verifyCatalog(file([...bad, sofa({ nameLabel: 'Good' })]), {}); assert.deepEqual(r.items.map((x) => x.entry.nameLabel), ['Good']); assert.equal(r.skipped.length, bad.length); assert.equal(r.skipped[3].type, 'hovercraft'); for (const s of r.skipped) assert.equal(typeof s.reason, 'string');
  const proto = file([]).replace('[]', '[{"id":"kat_proto1","nameLabel":"P","__proto__":{"type":"sofa","m":[1,1,1],"f":["#111111"]}}]'), p = verifyCatalog(proto, {}); assert.equal(p.items.length, 0); assert.equal(p.skipped.length, 1); assert.equal({}.type, undefined);
});
test('a very long file ends at 500 items and says so', () => { const r = verifyCatalog(file(Array.from({ length: 503 }, (_, i) => sofa({ id: undefined, nameLabel: 'S' + i }))), {}); assert.equal(r.items.length, 500); assert.equal(r.skipped.length, 3); });
test('the preview has a picture per thing in its own colours, and names cannot be code', () => {
  assert.match(picture(MINE.kat_sofa1), /^<svg.*<path fill="#/); assert.notEqual(picture(MINE.kat_sofa1), picture(MINE.kat_sofa2)); for (const x of Object.values(MINE)) assert.ok(picture(x).length > 100);
  const html = previewHtml(verifyCatalog(file([sofa({ nameLabel: '<img src=x>' }), sofa({ type: '<b>', nameLabel: '<i>' })]), {}), esc); assert.doesNotMatch(html, /<img|<i>|“<b>/); assert.equal(html.match(/<svg/g).length, 1); assert.match(html, /does not exist in this version/);
});

function card(store, reply) {
  const said = [], asked = [], m = { catalog: normCatalog(store), busy: () => false, notify: (t) => said.push(t), draw() {}, k: { shadowRoot: { querySelector: () => null }, _twinHelp: () => ({ esc }), _others: async (key, change) => { assert.equal(key, 'sg_katalog'); const v = structuredClone(store); change(v); Object.assign(store, v); return v; } } };
  return { m, said, asked, open: () => ({ content: async (html, buttons) => { asked.push([html, buttons.map((b) => b[0])]); return typeof reply === 'function' ? reply(store) : reply; }, close() {} }) };
}
const asFile = (text, size = text.length) => ({ size, text: async () => text });
test('nothing is added without a yes', async () => {
  const store = structuredClone(MINE), c = card(store, 'cancel'); await show(c.m, asFile(file([sofa()])), null, c.open); assert.deepEqual(store, MINE); assert.deepEqual(c.asked[0][1], ['cancel', 'read']);
  const e = card(store, 'close'); await show(e.m, asFile(JSON.stringify(catalogFil(MINE))), null, e.open); assert.deepEqual(e.asked[0][1], ['close']); assert.deepEqual(store, MINE);
});
test('yes adds and keeps all that was there, also what another screen added meanwhile', async () => {
  const store = structuredClone(MINE), c = card(store, (s) => { s.kat_other1 = { type: 'chair', nameLabel: 'Sofa', m: [50, 50, 90], f: ['#222222'] }; return 'read'; }); await show(c.m, asFile(file([sofa()])), null, c.open);
  assert.equal(Object.keys(store).length, 6); assert.equal(store.kat_other1.type, 'chair'); for (const id of Object.keys(MINE)) assert.deepEqual(store[id], MINE[id]); assert.ok(Object.values(store).some((x) => x.nameLabel === 'Sofa (2)')); assert.equal(Object.keys(c.m.catalog).length, 6); assert.match(c.said.at(-1), /1/);
});
test('too large, broken and unreadable files are told about, without a question', async () => {
  const store = structuredClone(MINE); for (const f of [asFile(file([sofa()]), 2 ** 21), asFile('{'), { size: 5, text: async () => { throw new Error('gone'); } }]) { const c = card(store, 'read'); await show(c.m, f, null, c.open); assert.equal(c.asked.length, 0); assert.equal(c.said.length, 1); assert.match(c.said[0], /No changes were made/); } assert.deepEqual(store, MINE);
});
