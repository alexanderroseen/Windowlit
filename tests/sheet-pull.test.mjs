import test from 'node:test';
import assert from 'node:assert/strict';

// On a phone the menu under the picture is pulled by the row of tabs: it follows the finger, in every tab.
globalThis.window ??= globalThis; let frames = []; globalThis.requestAnimationFrame = (f) => frames.push(f); globalThis.cancelAnimationFrame = () => { frames = []; };
globalThis.document ??= { createElement: () => ({ style: {}, offsetHeight: 800, remove() {} }), body: { appendChild() {} } };
const { pulled, stepOf, softAngle, pullEdge, PAST } = await import('../custom_components/windowlit/www/windowlit/fn/sheet-pull.js');

test('the picture follows every px between its ends, and says how far past the end the finger is', () => {
  for (let dy = -150; dy <= 150; dy++) assert.equal(Math.round(pulled(384, dy, 800).share * 800), 384 + dy);
  assert.equal(Math.round(pulled(384, -900, 800).share * 800), 192); assert.deepEqual(pulled(384, 300, 800), { share: 0.72, past: 108 }); assert.equal(pulled(200, -100, 500).share, 0.32, 'never under 160 px');
});
test('the arrow knows which step it is at, and the camera never jumps', () => {
  assert.deepEqual([0.24, 0.28, 0.48, 0.66, 0.72].map(stepOf), ['high', 'high', 'half', 'card', 'card']);
  let was = softAngle(0.6); assert.equal(was, 40); assert.equal(softAngle(1.7), 30); for (let a = 0.6; a < 1.7; a += 0.01) { const now = softAngle(a); assert.ok(was - now >= 0 && was - now < 0.3); was = now; }
});
const handle = () => { const on = {}; return { on, setPointerCapture() {}, addEventListener(n, f) { on[n] = f; }, removeEventListener(n) { delete on[n]; } }; };
const ev = (y, more = {}) => ({ pointerId: 1, isPrimary: true, button: 0, clientX: 50, clientY: y, type: 'pointermove', stopPropagation() {}, preventDefault() { this.stopped = true; }, ...more });
function rig(may = () => true) { const h = handle(), said = [], ended = []; pullEdge(h, { may, height: () => 384, set: (v) => said.push(Math.round(v * 800)), end: (v, past) => ended.push([v && Math.round(v * 800), past]) }); return { h, said, ended }; }
const tick = () => { const l = frames; frames = []; l.forEach((f) => f()); };

test('it is drawn once a frame, stays where it is let go, and the finger on a tab does not choose the tab', () => {
  const { h, said, ended } = rig(); h.on.pointerdown(ev(400)); h.on.pointermove(ev(410)); h.on.pointermove(ev(420)); h.on.pointermove(ev(431)); assert.equal(frames.length, 1); tick(); assert.deepEqual(said, [405]);
  h.on.pointermove(ev(440)); h.on.pointerup(ev(440, { type: 'pointerup' })); assert.deepEqual(ended, [[414, 0]]); assert.equal(said.at(-1), 414); const c = ev(440); h.on.click(c); assert.equal(c.stopped, true);
});
test('a tap and a pull sideways are left alone, and far down says so', () => {
  const { h, said, ended } = rig(); h.on.pointerdown(ev(400)); h.on.pointermove(ev(403)); h.on.pointerup(ev(403, { type: 'pointerup' })); h.on.pointerdown(ev(400)); h.on.pointermove(ev(410, { clientX: 90 })); h.on.pointercancel(ev(410, { type: 'pointercancel' }));
  assert.deepEqual([said, ended, h.on.click], [[], [], undefined]);
  h.on.pointerdown(ev(400)); h.on.pointermove(ev(407)); h.on.pointermove(ev(707)); h.on.pointerup(ev(707, { type: 'pointerup' })); assert.ok(ended[0][1] > PAST); const no = rig(() => false); no.h.on.pointerdown(ev(1)); no.h.on.pointermove(ev(100)); assert.deepEqual(no.said, []);
});
