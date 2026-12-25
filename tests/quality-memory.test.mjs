import test from 'node:test';
import assert from 'node:assert/strict';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) };
const { recall, keep, forget } = await import('../custom_components/windowlit/www/windowlit/fn/quality-memory.js');
const T = 1.8e12, HOUR = 36e5;

test('a level that was too heavy is remembered for a day, for one version, and for the screensaver and the 3D view apart', () => {
  saved.clear(); assert.equal(recall('idle', '?v=1', T), null);
  keep('idle', 'medium', '?v=1', T); keep('awake', 'high', '?v=1', T);
  assert.equal(recall('idle', '?v=1', T + 23 * HOUR), 'medium'); assert.equal(recall('awake', '?v=1', T), 'high');
  assert.equal(recall('idle', '?v=1', T + 25 * HOUR), null, 'a new try the day after'); assert.equal(recall('idle', '?v=2', T), null, 'a new version gets a new try');
  assert.equal(recall('idle', '?v=1', T - HOUR), null, 'a clock that was wrong does not keep it for ever');
  forget(); assert.equal(recall('idle', '?v=1', T), null);
});

test('what cannot be read is no memory, and a browser without storage still works', () => {
  for (const x of ['{', 'null', '[]', '{"idle":{"q":"low","v":"","t":' + T + '}}', '{"idle":7}']) { saved.set('sg_hus_takt', x); assert.equal(recall('idle', '', T), null, x); }
  globalThis.localStorage = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); }, removeItem() { throw new Error('no'); } };
  keep('idle', 'medium', '', T); forget(); assert.equal(recall('idle', '', T), null);
});
