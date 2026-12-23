import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis;
const { litUp } = await import('../custom_components/windowlit/www/windowlit/fn/quick-render.js');
const card = (state, o = {}) => ({ state, steps: 0, getAttribute() { return this.state; }, _lightStep() { this.steps++; return false; }, ...o });

test('picture waits until the light on the floor is worked out, then finishes the fading', async () => {
  const k = card('raknar'); let ready = 0; setTimeout(() => { k.state = 'klar'; ready = performance.now(); }, 200);
  await litUp(k); assert.ok(ready && performance.now() >= ready); assert.equal(k.steps, 1);
});
test('picture waits for a second calculation that starts right after the first', async () => {
  const k = card('raknar'); let second = false;
  setTimeout(() => { k.state = 'klar'; setTimeout(() => { k.state = 'raknar'; setTimeout(() => { k.state = 'klar'; second = true; }, 150); }, 100); }, 100);
  await litUp(k); assert.ok(second);
});
test('picture waits while the floor light itself is being loaded', async () => {
  const k = card(null, { _ljkP: {}, _ljk: null }); let there = false; setTimeout(() => { k._ljk = {}; there = true; }, 150);
  await litUp(k); assert.ok(there);
});
test('nothing to wait for goes straight on', async () => {
  const t = performance.now(); await litUp(card('klar')); await litUp(card(null)); assert.ok(performance.now() - t < 45);
});
test('floor light that never comes gives an error instead of a wrong picture, and stop works while waiting', async () => {
  await assert.rejects(litUp(card('raknar'), null, 120), /never became ready/);
  const c = new AbortController(); setTimeout(() => c.abort(), 80);
  await assert.rejects(litUp(card('raknar'), c.signal), { name: 'AbortError' });
});
