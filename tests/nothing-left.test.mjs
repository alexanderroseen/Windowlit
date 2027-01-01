// What is out of sight or taken away does no work: no frames for rain nobody sees, no timers and drawings after a card that is gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const W = '../custom_components/windowlit/www/windowlit/', read = (f) => readFile(new URL(W + f, import.meta.url), 'utf8');
globalThis.self ??= globalThis; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };

test('rain and snow ask for no frames behind another tab, out of view or when they are gone, and go on when they are seen again', async () => {
  const on = {}, frames = new Map(); let id = 0, seen; const was = [globalThis.document, globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame, globalThis.IntersectionObserver, globalThis.getComputedStyle];
  globalThis.document = { hidden: false, addEventListener: (n, f) => { on[n] = f; }, removeEventListener: (n) => { delete on[n]; } }; globalThis.requestAnimationFrame = (f) => { frames.set(++id, f); return id; }; globalThis.cancelAnimationFrame = (i) => frames.delete(i);
  globalThis.IntersectionObserver = class { constructor(f) { seen = (v) => f([{ isIntersecting: v }]); } observe() {} disconnect() {} }; globalThis.getComputedStyle = () => ({ color: '#fff' });
  try {
    const { particles } = await import(W + 'fn/quick-weather.js'); let drawn = 0; const c = new Proxy({}, { get: (o, k) => k === 'clearRect' ? () => drawn++ : () => {}, set: () => true });
    const cv = { getContext: () => c, clientWidth: 300, clientHeight: 200, classList: { toggle() {} } }, tick = (t) => { const l = [...frames.values()]; frames.clear(); l.forEach((f) => f(t)); };
    const stop = particles(cv, 'rain', false); assert.equal(frames.size, 1); tick(100); assert.equal(drawn, 1); assert.equal(frames.size, 1, 'one at a time');
    document.hidden = true; on.visibilitychange(); assert.equal(frames.size, 0); document.hidden = false; on.visibilitychange(); on.visibilitychange(); assert.equal(frames.size, 1); tick(200); assert.equal(drawn, 2);
    seen(false); assert.equal(frames.size, 0); seen(true); assert.equal(frames.size, 1); stop(); assert.equal(frames.size, 0); assert.ok(!on.visibilitychange);
    particles(cv, 'rain', true)(); assert.equal(frames.size, 0, 'a weak screen has none');
  } finally { [globalThis.document, globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame, globalThis.IntersectionObserver, globalThis.getComputedStyle] = was; }
});
test('the lamps outside are asked for without a clock that goes on after the answer', async (t) => {
  const { drawnOutside } = await import(W + 'fn/dashboard-lamps.js'), real = globalThis.setTimeout, clear = globalThis.clearTimeout, open = new Set(); t.after(() => { globalThis.setTimeout = real; globalThis.clearTimeout = clear; });
  globalThis.setTimeout = (f, ms, ...a) => { const i = real(f, ms, ...a); open.add(i); return i; }; globalThis.clearTimeout = (i) => { open.delete(i); clear(i); };
  assert.deepEqual(await drawnOutside({ config: {} }, () => ({ _base: () => '' })), []); assert.equal(open.size, 0);
});
test('the lamps outside are asked for again when the start was too slow, a few times and no more', async (t) => {
  const { HomeView } = await import(W + 'fn/dashboard-home.js'), ask = HomeView.prototype.askOutside, real = globalThis.setTimeout, waits = []; t.after(() => { globalThis.setTimeout = real; });
  const card = { config: {}, redraw() {} }, view = (base) => ({ card, house: { _base: base }, askOutside: ask }); let asked = 0;
  const v = view(() => { asked++; return ''; }); globalThis.setTimeout = (f, ms, ...a) => (ms === 10000 ? (waits.push(f), waits.length) : real(f, ms, ...a));
  await v.askOutside(); assert.deepEqual(card.drawn, []); while (waits.length && asked < 9) await waits.shift()();
  assert.equal(asked, 4); globalThis.setTimeout = (f, ms, ...a) => (ms === 10000 ? (waits.push(f), waits.length) : real(f, ms, ...a));
  card.plotLamps = Promise.resolve(['light.gate']); await v.askOutside(); assert.deepEqual(card.drawn, ['light.gate']); assert.equal(waits.length, 0, 'an answer ends it');
});
test('a card that is gone draws nothing after the graphics came back, and one built again behind another tab is still put away', async () => {
  const s = await read('windowlit-card.js'), stop = s.slice(s.indexOf('  _stop(warm) {'), s.indexOf('_removeWall?.()', s.indexOf('  _stop(warm) {')));
  assert.match(stop, /clearTimeout\(this\._glRedraw\)/); assert.match(stop, /if \(!warm\) clearTimeout\(this\._hideT\)/); assert.match(s, /this\._glRedraw = setTimeout\(\(\) => this\._drawNow\(\), 250\)/);
});
