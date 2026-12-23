import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/* The furniture catalogue is read when somebody opens it, not when the card starts. */
globalThis.self = globalThis; globalThis.location ||= { search: '', hash: '', pathname: '/' };
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), read = []; let broken = false;
globalThis.fetch = async (url) => { read.push(String(url).split('/').pop().split('?')[0]); if (broken) throw new Error('offline'); return { ok: true, json: async () => JSON.parse(await readFile(url, 'utf8')) }; };
const catalogue = () => read.filter((name) => name === 'catalog.json').length;
const { default: items } = await import(new URL('items.js', base)), kit = await import(new URL('kit.js', base)), { default: furnish, filterTypes } = await import(new URL('furnish-module.js', base));

/* The parts of the card that the start and the first press use. */
function admin(own = {}) {
  const said = [], opened = [], m = Object.assign(Object.create(furnish), {
    rad: { contains: () => true }, notify(text) { said.push(text); }, draw() {}, fresh(from) { opened.push(from || 'object'); }, furnish: { bars: { contains: () => false }, scrollToTo() {}, listen(on) { opened.push('listen ' + on); }, end() {}, leave() {} },
    k: { dataset: {}, _readOut: async () => own, _error() {}, shadowRoot: {} }, catalog: {}, admin: true, button: { setAttribute() {}, textContent: '' } });
  const press = (fm) => m.click({ target: { closest: () => ({ dataset: { fm } }) }, stopPropagation() {} });
  return { m, said, opened, press };
}
const settle = () => new Promise((done) => setTimeout(done, 300));

test('nothing is read when an administrator starts the card', async () => {
  const card = { _source: async () => ({}), _readOut: async () => ({}), shadowRoot: { addEventListener() {} }, dataset: {}, _error(what, e) { throw e; }, _ovRow: () => { throw new Error('row'); } };
  const own = Object.create(items); await assert.rejects(own.start({ card, admin: true }), /row/);   // the module is there and has begun to build its row
  assert.equal(catalogue(), 0); assert.ok(!kit.TYPES.loftBed);
});
test('a failed read says so and can be tried again', async () => {
  const { said, opened, press } = admin(); broken = true; press('fresh'); await settle(); broken = false;
  assert.match(said.at(-1), /could not be read/); assert.deepEqual(opened, []);
});
test('Add object reads the catalogue once and then opens, with the own items in it', async () => {
  const before = catalogue(), own = { kat_test1: { type: 'loftBed', nameLabel: 'My bed', m: [208, 98, 185], f: ['#ffffff'] } }, { m, opened, press } = admin(own);
  press('fresh'); assert.deepEqual(opened, []); await settle();
  assert.deepEqual(opened, ['object']); assert.equal(catalogue(), before + 1); assert.ok(kit.TYPES.loftBed); assert.deepEqual(Object.keys(m.catalog), ['kat_test1']);
  press('nylampa'); await settle(); assert.deepEqual(opened[1], { lampItem: true }); assert.equal(catalogue(), before + 1);
});
test('Edit objects waits for the catalogue too', async () => {
  const { m, opened } = admin(); m.assign(true, true); assert.ok(!m.turnedOn); await settle(); assert.equal(m.turnedOn, true); assert.deepEqual(opened, ['listen true']);
});
test('the search field finds words in Swedish and English', () => {
  const button = (type) => ({ dataset: { v: type }, textContent: kit.TYPES[type].nameLabel, hidden: false }), list = ['cornerSofaLeft', 'loftBed', 'dryingRack'].map(button), set = { querySelectorAll: () => list, hidden: false }, panel = { querySelectorAll: () => [set] };
  const shown = (text) => (filterTypes(panel, text), list.filter((b) => !b.hidden).map((b) => b.dataset.v));
  assert.deepEqual(shown('Hörnsoffa'), ['cornerSofaLeft']); assert.deepEqual(shown('tvättstuga'), ['dryingRack']); assert.deepEqual(shown('loft'), ['loftBed']); assert.equal(shown('').length, 3); assert.deepEqual(shown('zzz'), []); assert.equal(set.hidden, true);
});
