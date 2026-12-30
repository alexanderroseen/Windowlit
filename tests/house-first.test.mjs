// The house is shown before the panels, layers and signs have come.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const W = '../custom_components/windowlit/www/windowlit/';
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const card = await readFile(new URL(W + 'windowlit-card.js', import.meta.url), 'utf8'), features = await readFile(new URL(W + 'functions.js', import.meta.url), 'utf8');
const { LightMap } = await import(W + 'fn/light-map.js');
const body = (name) => { const i = card.indexOf(`  async ${name}() {`), j = card.indexOf('\n  }', i); assert.ok(i > 0, name); return card.slice(card.indexOf('{', i) + 1, j); };
const Async = (async () => {}).constructor;
const first = new Async('idleMode', body('_houseFirst')), look = new Async('CustomEvent', 'console', body('_houseLook'));

function home(o = {}) {
  const log = [], k = { _hass: {}, _scen: {}, _night: 0, _config: {}, log, shadowRoot: { querySelector: () => o.cover || null }, getAttribute: () => k.map, _size() {}, dispatchEvent: (e) => log.push(e.type), _wakeUp: () => log.push('lamps'),
    _calm: { give: () => log.push('states'), picture: async () => { log.push('drawn'); } }, _fnFetch: async () => ({ Features: class { async look() { log.push('look ' + k._looking); } } }), ...o };
  k._houseLook = () => look.call(k, class { constructor(t) { this.type = t; } }, { warn() {} }); k.go = (idle = false) => first.call(k, () => idle); return k;
}
test('what the house looks like comes first, with the newest states, and then the house is shown', async () => {
  const k = home(); assert.equal(await k.go(), true); assert.deepEqual(k.log, ['look true', 'states', 'drawn', 'drawn', 'sg-hus-syns', 'lamps']); assert.equal(k._looking, false);
});
test('in the evening the picture from the last visit stays until the light of the lamps is there', async () => {
  const k = home({ _night: 1, cover: {}, map: 'raknar' }); let shown = false; const p = k.go().then(() => { shown = true; }); await new Promise((r) => setTimeout(r, 150)); assert.equal(shown, false); k.map = 'klar'; await p; assert.ok(shown);
});
test('a card that rests, one without a home and one whose files do not come show everything at once', async () => {
  assert.equal(await home().go(true), false); assert.equal(await home({ _hass: null }).go(), false);
  const k = home({ _fnFetch: async () => { throw new Error('no net'); } }); assert.equal(await k.go(), false); assert.equal(k._looking, false); assert.deepEqual(k.log, []);
});
test('a house that is taken away meanwhile is not shown', async () => {
  const k = home(); k._calm.picture = async () => { k._scen = null; }; assert.equal(await k.go(), false); assert.ok(!k.log.includes('sg-hus-syns'));
});
test('the first round takes only features that exist and are a part of the house, and the others wait for the second', () => {
  const ids = JSON.parse(/const LOOK = new Set\((\[[^\]]+\])\)/.exec(features)[1]); for (const id of ids) assert.ok(features.includes(`{ id: "${id}"`), id);
  for (const id of ['cameras', 'network', 'sensors', 'designer', 'everythingOk']) assert.ok(!ids.includes(id)); assert.match(card, /!this\._fnRetrieved && !this\._looking/);
});
test('the light of the lamps is counted after the house is shown, but not in the evening under a picture where they are lit', () => {
  const m = (k, night) => Object.assign(Object.create(LightMap.prototype), { k, night })._later(), sr = (x) => ({ querySelector: () => x });
  assert.equal(m({ _looking: true, shadowRoot: sr(null) }, 1), true); assert.equal(m({ _looking: true, shadowRoot: sr({}) }, 0), true); assert.equal(m({ _looking: true, shadowRoot: sr({}) }, 1), false); assert.equal(m({ shadowRoot: sr(null) }, 1), false);
});
