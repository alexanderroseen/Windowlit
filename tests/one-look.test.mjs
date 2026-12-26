/* All screens have one look, so the colour themes are there for everybody: a browser or a card that was left on the older look gets them too, whoever is signed in. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const kept = new Map([['sg_design', '1']]); globalThis.self ??= globalThis; globalThis.location ??= { search: '?sg_design=1' };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) } });
const F = '../custom_components/windowlit/www/windowlit/fn/', { assignDesign } = await import(F + 'design2.js');

test('the older look is not used, wherever it was chosen', () => {
  const a = {}, el = { getAttribute: (n) => a[n] ?? null, setAttribute: (n, v) => { a[n] = v; } };
  assert.equal(assignDesign(el, { design: 1 }), '2'); assert.equal(a['data-design'], '2'); assert.equal(kept.has('sg_design'), false);
});
test('the place for the themes is always in Settings, Appearance', () => {
  const s = readFileSync(new URL(F + 'settings.js', import.meta.url), 'utf8'); assert.match(s, /return `<div class="inteman"><\/div><fieldset>/); assert.doesNotMatch(s, /fndesign|Previous look/);
});
