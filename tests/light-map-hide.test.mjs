// The light on the ground is worked out in a thread of its own. When it is hidden, by day or before the lamps go out, an answer on its way must not light the ground again.
import test from 'node:test';
import assert from 'node:assert/strict';
const { LightMap } = await import('../custom_components/windowlit/www/windowlit/fn/light-map.js');
const card = () => { const a = {}; return { _data: { object: [], material: {} }, _lightShadow: false, _scen: { add() { assert.fail('the ground is lit again'); } }, setAttribute: (n, v) => { a[n] = v; }, getAttribute: (n) => a[n] ?? null }; };
const LAMP = [{ outdoor: true, f: 2, c: [1, .7, .4], p: [[0, 1, 0]] }];

test('an answer that comes after the light was hidden is dropped, and nobody waits for it', () => {
  const k = card(), m = new LightMap(k), sent = []; m.w = { postMessage: (x) => sent.push(x) };
  m._send(LAMP, [], 0); assert.equal(k.getAttribute('data-ljuskarta'), 'raknar'); assert.equal(sent.length, 1);
  m.hide(); assert.equal(k.getAttribute('data-ljuskarta'), 'klar');
  m._done({ nr: sent[0].nr, out: [{ id: 'outdoor', image: new Uint8Array(4), max: 1 }], calc: 1 });
});
test('light that was asked for just before it was hidden is never worked out', async () => {
  const k = card(), m = new LightMap(k); m.w = { postMessage: () => assert.fail('sent') };
  m.update(LAMP, [], 0, 1); m.hide(); await new Promise((ok) => setTimeout(ok, 140));
});
