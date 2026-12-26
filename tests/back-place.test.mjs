/* "Back" never lies on the buttons that move the view: closed, open, raised by a bar, and in a low picture. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.location ??= { search: '' };
const { backPlace } = await import('../custom_components/windowlit/www/windowlit/fn/touch-camera.js');

const rect = (left, top, right, bottom) => ({ left, top, right, bottom }), px = (s) => parseFloat(s), H = 44, W = 90;
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
for (const [name, frame, size] of [['a phone', rect(0, 60, 390, 520), [324, 104]], ['a tablet', rect(0, 0, 700, 768), [324, 48]], ['a computer', rect(10, 10, 1290, 810), [324, 48]], ['a low picture', rect(0, 0, 390, 230), [156, 156]]])
  for (const open of [false, true]) for (const raised of [8, 96]) test(`${name}, ${open ? 'open' : 'closed'}, ${raised} px up`, () => {
    const [w, h] = open ? [size[0], size[1] + 56] : [48, 48], box = rect(frame.right - 8 - w, frame.bottom - raised - h, frame.right - 8, frame.bottom - raised);
    if (box.top < frame.top) return;   // the buttons themselves do not fit there
    const at = backPlace(frame, box, H), back = rect(frame.right - px(at.right) - W, frame.bottom - px(at.bottom) - H, frame.right - px(at.right), frame.bottom - px(at.bottom));
    assert.ok(apart(back, box), JSON.stringify([back, box])); assert.ok(back.top >= frame.top && back.left >= frame.left && back.bottom <= frame.bottom, 'inside the picture');
  });
