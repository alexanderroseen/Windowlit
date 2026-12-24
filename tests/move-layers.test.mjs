/* A layer that is shown because something is moved is only borrowed: nothing is saved, and it is put away also when the person goes on before it has loaded. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
globalThis.self ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: () => null, define() {}, whenDefined: async () => {} };
globalThis.location ??= { search: '', hash: '', pathname: '/' }; globalThis.window ??= globalThis; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.document ??= { documentElement: { lang: 'en', getAttribute: () => null }, addEventListener() {}, createElement: () => ({ style: {}, setAttribute() {}, append() {}, getContext: () => null }), querySelector: () => null, querySelectorAll: () => [] };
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
