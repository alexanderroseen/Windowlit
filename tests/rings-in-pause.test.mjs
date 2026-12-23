import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.self = globalThis;
const { keyDelay } = await import('../custom_components/windowlit/www/windowlit/fn/move-mark.js');
const event = (type, o) => Object.assign(new Event(type), o);

test('arrow keys in Rings in fly once, when the choice has stood still', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); let flown = 0; const sel = new EventTarget(); keyDelay(sel, () => flown++);
  const arrow = () => { sel.dispatchEvent(event('keydown', { key: 'ArrowDown' })); sel.dispatchEvent(event('change')); };
  for (let i = 0; i < 4; i++) { arrow(); t.mock.timers.tick(300); } assert.equal(flown, 0);
  t.mock.timers.tick(300); assert.equal(flown, 1); t.mock.timers.tick(5000); assert.equal(flown, 1);
  arrow(); sel.dispatchEvent(event('keydown', { key: 'Enter' })); assert.equal(flown, 2);
  sel.dispatchEvent(event('pointerdown')); sel.dispatchEvent(event('change')); assert.equal(flown, 3);
});
