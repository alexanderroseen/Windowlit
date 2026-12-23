import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self ??= globalThis; globalThis.location ??= new URL('http://ha.example:8123/');
const { default: ok, STANDARD } = await import('../custom_components/windowlit/www/windowlit/fn/all-ok.js');
test('Hide until it changes and Show again do what they say', async () => {
  const p = { keyName: 'sensor.b', ent: 'sensor.b', text: 'Battery', order: 5 }, indoor = { innerHTML: '', contains: () => false };
  const m = Object.assign(Object.create(ok), { k: { isAdmin: () => true, shadowRoot: { activeElement: null, querySelector: () => null } }, h: { states: {} }, g: { ...STANDARD }, poster: [p], hiddenOnes: [], showHiddenOnes: true, indoor, statusEl: {}, rad: { classList: { toggle() {} }, querySelector: () => null, querySelectorAll: () => [], contains: () => true } });
  const saved = []; m.save = async (change) => { const v = structuredClone(m.g); change(v); saved.push(v); m.g = v; };
  const press = async (text) => { m.html = null; m.draw(); const act = new RegExp(`data-act="(\\w+)" data-n="sensor\\.b" aria-label="${text}`).exec(indoor.innerHTML)[1]; const b = { dataset: { act, n: 'sensor.b' } }; await m.click({ target: { closest: () => b } }); };
  await press('Hide until it changes'); assert.deepEqual(saved.at(-1)?.hiddenOnesTo, { 'sensor.b': 'battery' });
  m.poster = []; m.hiddenOnes = [p]; await press('Show again'); assert.deepEqual(saved.at(-1).hiddenOnesTo, {}); assert.equal(saved.length, 2);
});
