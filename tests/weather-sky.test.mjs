import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Clouds take the blue out of the sky and fog hides what is far away, in the ordinary look of the 3D view.
globalThis.self ??= globalThis; globalThis.window ??= globalThis;
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { fogRange, greySky, mistRange } = await import(W + 'fn/scene.js'), { THREE } = await import(W + 'overview.js');
const blue = (c) => c.b - c.r, sky = () => [new THREE.Color(0x9ccaf0), new THREE.Color(0xdcefff)];

test('a clear or half clear sky is left alone, and rain makes it grey by day and dark by night', () => {
  for (const cloud of [0, 0.4, undefined]) { const [a, b] = sky(); greySky({ _cloud: cloud }, a, b, 1); assert.equal(a.getHexString(), '9ccaf0'); assert.equal(b.getHexString(), 'dcefff'); }
  const [a, b] = sky(), was = blue(a); greySky({ _cloud: 0.9 }, a, b, 1); assert.ok(blue(a) < was / 2 && a.r > 0.2); const [n, m] = sky(); greySky({ _cloud: 0.9 }, n, m, 0); assert.ok(n.r < 0.1);
});
test('the pictures of the home and the themes with a look of their own keep their sky', () => {
  for (const k of [{ _cloud: 1, _pictureMoon: {} }, { _cloud: 1, _lookIs: {} }]) { const [a, b] = sky(); greySky(k, a, b, 1); assert.equal(a.getHexString(), '9ccaf0'); }
});
test('in fog the home is seen, and what is far behind it is not', () => {
  for (const d of [12, 25, 45]) { const [near, far] = mistRange(d), hidden = (x) => (x - near) / (far - near); assert.ok(hidden(d) > 0.2 && hidden(d) < 0.5, `${d}: ${hidden(d)}`); assert.ok(hidden(d + 40) > 0.75); assert.ok(fogRange(d)[0] > d, 'without fog the home is quite clear'); }
});
