/* The light on the ground is two sheets: a fine one round the decks and a coarse one for the plot. They go over into each other, without a line and without a brighter band. */
import test from 'node:test';
import assert from 'node:assert/strict';
import './lamp-home.mjs';
const { BLEND, fineShare, giveWay } = await import('../custom_components/windowlit/www/windowlit/fn/light-map.js');
const BOX = [0, 0, 10, 6];
test('the fine sheet is not there at its edge, and all there half a metre in', () => {
  for (const [x, z] of [[0, 3], [10, 3], [5, 0], [5, 6], [-1, 3], [5, 9]]) assert.equal(fineShare(x, z, BOX), 0);
  assert.equal(fineShare(5, 3, BOX), 1); assert.equal(fineShare(BLEND, 3, BOX), 1);
  let was = 0; for (let x = 0; x <= BLEND; x += 0.01) { const v = fineShare(x, 3, BOX); assert.ok(v >= was && v - was < 0.05, 'no step in it'); was = v; }
});
test('in the shader the two shares are one whole light, and the two sheets have a program each', () => {
  const made = (fine) => {
    const m = { onBeforeCompile() {}, customProgramCacheKey: () => 'key' }, s = { uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <dithering_fragment>' };
    giveWay(m, BOX, fine); m.onBeforeCompile(s); return { key: m.customProgramCacheKey(), ...s };
  };
  const f = made(true), c = made(false), share = (s) => /float sgShare = (.*);/.exec(s.fragmentShader)[1];
  assert.equal(share(c), '1.0 - ' + share(f)); assert.notEqual(f.key, c.key); assert.equal(f.uniforms.deckBox, BOX);
  for (const s of [f, c]) { assert.match(s.vertexShader, /vDeckAt = /); assert.ok(s.fragmentShader.indexOf('gl_FragColor.a *= sgShare') > s.fragmentShader.indexOf('dithering_fragment'), 'after the colour is made'); }
});
