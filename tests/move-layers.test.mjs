/* A layer that is shown because something is moved is only borrowed: nothing is saved, and it is put away also when the person goes on before it has loaded. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: () => null, define() {}, whenDefined: async () => {} };
globalThis.location ??= { search: '', hash: '', pathname: '/' }; globalThis.window ??= globalThis; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.document ??= { documentElement: { lang: 'en', getAttribute: () => null }, addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {}, append() {}, getContext: () => null }), querySelector: () => null, querySelectorAll: () => [] };
globalThis.screen ??= { width: 1280, height: 800 }; globalThis.innerWidth ??= 1280; globalThis.innerHeight ??= 800;
const W = '../custom_components/windowlit/www/windowlit/';
const { Features } = await import(W + 'functions.js');
function features(own = {}) {
  const F = Object.assign(Object.create(Features.prototype), { error: new Set(), custom: { ...own }, data: { standard: {}, displays: {} }, display: { id: 'a', type: 'platta' }, card: { _data: {}, _config: {}, _hass: { callWS() {} }, isAdmin: () => true }, applied: 0, written: 0 });
  F.apply = async () => { F.applied++; }; F.write = async () => { F.written++; }; F.fits = () => true; F.profile = () => 'alla'; return F;
}
test('a borrowed layer is shown, and nothing is saved', async () => {
  const F = features({ zigbee: false }); assert.equal(F.active('zigbee'), false);
  await F.lend(['zigbee', 'no-such-layer'], true); assert.equal(F.active('zigbee'), true); assert.equal(F.applied, 1);
  await F.lend(['zigbee'], false); assert.equal(F.active('zigbee'), false); assert.equal(F.written, 0); assert.deepEqual(F.custom, { zigbee: false });
});
test('a layer the person had on is still on when it is given back', async () => {
  const F = features({ zigbee: true }); await F.lend(['zigbee'], true); await F.lend(['zigbee'], false); assert.equal(F.active('zigbee'), true);
});
test('the person puts a borrowed layer away: the own choice goes first', async () => {
  const F = features({ zigbee: true }); await F.lend(['zigbee'], true); await F.assignSeveral({ zigbee: false }); assert.equal(F.active('zigbee'), false); assert.equal(F.written, 1);
});
test('move mode never saves a layer, and looks again when the waiting is over', () => {
  const text = readFileSync(new URL(W + 'fn/move-mode.js', import.meta.url), 'utf8');
  assert.ok(!/assignSeveral/.test(text)); assert.equal(text.match(/leftWaiting\(\); };/g).length, 2);
});
test('the screen of a child or a babysitter has no Move and no Edit, also when an administrator is signed in on it', () => {
  const text = readFileSync(new URL(W + 'fn/move-mode.js', import.meta.url), 'utf8'), may = /const mayHere = \(\) => (.+?);/.exec(text)[1], here = (F) => new Function('F', `return ${may}`)(() => F);
  assert.match(text, /const available = \(s\) => card\.isAdmin\(\) && mayHere\(\) && /);
  for (const profile of ['barnvakt', 'barn']) { const F = features(); F.profile = () => profile; F.only = () => false; assert.equal(here(F), false, profile); }
  const F = features(); F.only = () => false; assert.equal(here(F), true); F.only = () => true; assert.equal(here(F), false, 'a screen that only shows'); assert.equal(here(undefined), true);
});
/** A home as the card has it: floors is how many, drawn is not true for a house with a file of its own. */
function home(floors, { drawn = true, profile = 'alla', on = {} } = {}) {
  const node = () => ({ style: {}, dataset: {}, setAttribute() {}, addEventListener() {}, append() {}, after() {}, remove() {}, contains: () => false, querySelector: () => null, querySelectorAll: () => [] });
  const room = Array.from({ length: floors }, (_, i) => ({ id: 'r' + i, storey: i, y: i * 2.7, box: [0, 0, 4, 4], poly: [[0, 0], [4, 0], [4, 4], [0, 4]] }));
  const k = { _data: { drawn, room }, _room: room, _config: { features: on, profile: profile === 'alla' ? undefined : profile }, _hass: { states: {}, entities: {}, devices: {} }, _scen: { children: [], traverse() {} }, _roof: { children: [] }, _meshPerName: {}, shadowRoot: { appendChild() {}, firstChild: node(), activeElement: null }, _canvas: node(), isAdmin: () => false, _drawNow() {}, _assignDisplayMode() {}, _displayMode: 0, _readOut: async () => ({}) };
  const F = new Features(k); k._fn = F; F.sysLib = { shows: () => true }; F._startUp = async (id) => { F.activeOnes.set(id, {}); }; F.files = 0; const file = F._floorFile; F._floorFile = (n) => { F.files++; return file.call(F, n); };
  return { k, F, wait: async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 1)); } };
}
const make = globalThis.document.createElement; const withNodes = async (f) => { const node = () => ({ style: {}, dataset: {}, hidden: false, innerHTML: '', setAttribute() {}, addEventListener() {}, append() {}, appendChild() {}, after() {}, remove() {}, contains: () => false, querySelector: () => null, querySelectorAll: () => [], getContext: () => null }); document.createElement = node; try { await f(); } finally { document.createElement = make; } };
test('every screen has the floors of the house, also with Show only when turned off, and fetches them once', () => withNodes(async () => {
  await import(W + 'fn/floors.js');
  for (const profile of ['alla', 'barn', 'barnvakt']) for (const visanar of [true, false]) {
    const why = `${profile}, Show only when ${visanar ? 'on' : 'off'}`, { k, F, wait } = home(2, { profile, on: { visanar } }); assert.equal(F.active('visanar'), visanar, why);
    await F.apply(); F.update(k._hass); await wait(); assert.ok(k._storeys, why); assert.equal(k._storeys.el.hidden, false, why); assert.match(k._storeys.el.innerHTML, /data-v="1"/); const first = k._storeys;
    F.update(k._hass); await F.apply(); await wait(); assert.equal(k._storeys, first); assert.equal(F.files, 1, why); F.haltAll(); await wait(); assert.equal(k._storeys, null, 'gone with the house');
  }
  assert.doesNotMatch(readFileSync(new URL(W + 'fn/show-when.js', import.meta.url), 'utf8'), /floors\.js/, 'not once more from there');
}));
test('a home on one floor, or with a house from a file, fetches no floors; a floor that is drawn later does', () => withNodes(async () => {
  for (const o of [[1], [2, { drawn: false }]]) { const { k, F, wait } = home(...o); await F.apply(); F.update(k._hass); await wait(); assert.equal(F.files, 0); assert.ok(!k._storeys); }
  const { k, F, wait } = home(1); await F.apply(); k._data = home(2).k._data; F.update(k._hass); await wait(); assert.equal(F.files, 1); assert.ok(k._storeys);
  k._data = home(1).k._data; F.update(k._hass); await wait(); assert.equal(k._storeys.el.hidden, true, 'and the buttons go away with the floor');
}));
test('floors that could not be fetched are asked for again, but not at every change; a house that is closed meanwhile gets none', () => withNodes(async () => {
  const { k, F, wait } = home(2), file = F._floorFile, said = console.error, no = []; console.error = () => {}; F._floorFile = async (n) => { no.push(n); throw new Error('offline'); };
  try { await F.apply(); F.update(k._hass); await wait(); F.update(k._hass); await wait(); } finally { console.error = said; } assert.deepEqual(no, [0]); assert.ok(F.floorsAt > Date.now() + 10e3);
  F.floorsAt = 0; F._floorFile = (n) => { no.push(n); return file(0); }; F.update(k._hass); await wait(); assert.deepEqual(no, [0, 1]); assert.ok(k._storeys);
  const b = home(2); await b.F.apply(); b.F.haltAll(); await b.wait(); assert.ok(!b.k._storeys);
}));
