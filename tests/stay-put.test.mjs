import test from 'node:test';
import assert from 'node:assert/strict';

// A choice in a long list stays where it is on the screen, whatever the choice changes above it.
globalThis.window ??= globalThis; let frames = [], clock = 0; const heard = {};
globalThis.requestAnimationFrame = (f) => frames.push(f); globalThis.cancelAnimationFrame = () => { frames = []; };
globalThis.window.addEventListener = (n, f) => { heard[n] = f; }; globalThis.window.removeEventListener = (n) => { delete heard[n]; };
const { stayPut, markOf } = await import('../custom_components/windowlit/www/windowlit/fn/stay-put.js');

const control = (id, at) => ({ tagName: 'INPUT', id, name: '', dataset: { id }, type: 'checkbox', offsetHeight: 20, isConnected: true, closest(s) { return s.includes('tablist') || s === 'label' ? null : this; }, getBoundingClientRect() { return { top: at(), width: 20, height: 20 }; } });
function rig() {
  const r = { scroll: 0, above: 300, page: 'settings|idle', on: {}, items: [] };
  const root = { style: { minHeight: '' }, offsetHeight: 2000, contains: (e) => r.items.includes(e), querySelectorAll: () => r.items, addEventListener: (n, f) => { r.on[n] = f; } };
  r.add = (id, y = 0) => { const c = control(id, () => r.above + y - r.scroll); r.items.push(c); return c; };
  r.root = root; r.stay = stayPut(root, { page: () => r.page, roll: (d) => { r.scroll += d; }, now: () => clock }); return r;
}
const frame = () => { const l = frames; frames = []; clock += 16; l.forEach((f) => f()); };

test('what comes above the choice is taken up by the scroll, also when the list is written anew', () => {
  const r = rig(), c = r.add('snow'); r.on.click({ target: c }); r.on.change({ target: c }); assert.equal(r.stay.active, true);
  r.above = 480; frame(); assert.equal(c.getBoundingClientRect().top, 300);
  c.isConnected = false; r.items = []; const fresh = r.add('snow'); r.above = 350; frame(); assert.equal(fresh.getBoundingClientRect().top, 300, 'the new one stands where the old one stood');
  clock += 2000; frame(); assert.equal(r.stay.active, false); r.above = 600; frame(); assert.equal(r.scroll, 50, 'then the list is left alone'); assert.equal(r.root.style.minHeight, '');
});
test('whoever scrolls is not held, and neither is another page', () => {
  let r = rig(), c = r.add('a'); r.on.click({ target: c }); heard.touchmove({ type: 'touchmove' }); r.above = 900; frame(); assert.equal(r.scroll, 0); assert.deepEqual(Object.keys(heard), []);
  r = rig(); c = r.add('a'); r.on.click({ target: c }); r.page = 'settings|home'; r.above = 900; frame(); assert.equal(r.scroll, 0); assert.equal(r.stay.active, false);
});
test('two controls alike are told apart by their order, and a radio by its value', () => {
  const r = rig(); r.add('x', 0); const two = r.add('x', 100); r.on.change({ target: two }); two.isConnected = false; r.items = []; r.add('x', 0); r.add('x', 100); r.above = 340; frame(); assert.equal(r.scroll, 40);
  r.stay.stop(); const a = { ...control('t', () => 0), type: 'radio', value: 'neon', getAttribute: () => null, textContent: '' }; assert.notEqual(markOf(a), markOf({ ...a, value: 'focus' }));
});
