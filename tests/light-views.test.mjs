/* What the quick card, the dashboard and the maps lean on never brings the 3D view: it is half a megabyte that they do not draw with. The packing of a release stops at the same thing. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), HEAVY = new URL('three.module.min.js', W).href;
/** The way from a file to the 3D code through what it imports at once, or null. */
function wayTo3d(start) {
  const from = new Map([[start.href, null]]), queue = [start.href];
  for (const f of queue) {
    if (f === HEAVY) { const way = []; for (let x = f; x; x = from.get(x)) way.push(x.slice(W.href.length)); return way.reverse().join(' → '); }
    if (!f.endsWith('.js') || !existsSync(new URL(f))) continue;
    for (const [, n] of readFileSync(new URL(f), 'utf8').matchAll(/^\s*(?:import|export)\b[^;"'()]*?["'](\.[^"']+)["']/gm)) { const to = new URL(n, f).href.replace(/[?#].*$/, ''); if (!from.has(to)) { from.set(to, f); queue.push(to); } }
  }
  return null;
}
const LIGHT = ['fn/quick-card.js', 'fn/dashboard-card.js', 'fn/dashboard-home.js', 'fn/adjust-card.js', 'windowlit-zigbee-map.js', 'plants/windowlit-plant-map.js',
  'fn/ask-first.js', 'fn/media.js', 'fn/ha-storage.js', 'fn/quick-values.js', 'fn/quick-weather.js', 'fn/quick-plan.js', 'fn/time-strip.js'];
test('no view without 3D brings the 3D code with it', () => {
  for (const f of LIGHT) assert.ok(existsSync(new URL(f, W)), `${f} is gone: say here what took its place`);
  assert.deepEqual(LIGHT.map((f) => wayTo3d(new URL(f, W))).filter(Boolean), []);
});
test('the 3D view itself is found, so the way is followed', () => { assert.match(wayTo3d(new URL('fn/sun.js', W)) || '', /overview\.js/); });
