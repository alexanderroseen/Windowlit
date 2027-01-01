import test from 'node:test';
import assert from 'node:assert/strict';
// A text sign in the 3D view is wide enough for its text. The canvas here measures 20 pixels per character.
const drawn = [], ctx = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === 'measureText' ? (s) => ({ width: String(s).length * 20 }) : k === 'fillText' ? (s, x, y, most) => drawn.push([s, x, most]) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document = { createElement: () => { const x = ctx(); return { width: 0, height: 0, getContext: () => x, style: {}, setAttribute() {}, append() {} }; }, head: { append() {} }, addEventListener() {} };
const { textSign, signsAgain } = await import('../custom_components/windowlit/www/windowlit/overview.js');
const canvas = (s) => s.material.map.image;

test('a short text keeps the size it was given', () => { const s = textSign(['21\u00b0'], { width: 320, height: 110, scale: 16 }); assert.equal(canvas(s).width, 320); assert.equal(s.scale.x, 16); });
test('a long text makes the sign wider, not the letters narrower', () => {
  drawn.length = 0; const s = textSign(['Solnedg\u00e5ng 14:02'], { width: 320, height: 110, scale: 16 }), w = canvas(s).width;
  assert.ok(w >= 16 * 20 + 40, String(w)); assert.ok(Math.abs(s.scale.x / s.scale.y - w / 110) < 1e-9); assert.equal(drawn.at(-1)[1], w / 2);
});
test('a sign that gets a longer text grows, keeps its new width afterwards, and lets the old picture go', () => {
  const s = textSign(['a'], { width: 200, height: 80, scale: 2 }); let gone = 0; s.material.map.addEventListener('dispose', () => gone++);
  s.userData.draw(['a much longer text']); const w = canvas(s).width; assert.ok(w > 200 && gone === 1); s.userData.draw(['a']); assert.equal(canvas(s).width, w); assert.equal(gone, 1); assert.ok(Math.abs(s.scale.x / s.scale.y - w / 80) < 1e-9);
});
test('there is a limit, and past it the text is squeezed in instead of cut', () => { drawn.length = 0; const s = textSign(['x'.repeat(200)], { width: 200, height: 80 }); assert.equal(canvas(s).width, 1200); assert.equal(drawn.at(-1)[2], 1160); });
test('a sign drawn before the language had come is drawn again in the new language, and one with a name stays as it is', () => {
  let word = 'Open'; const s = textSign(() => [word], { width: 240, height: 96 }), late = textSign([''], {}), name = textSign(['Kitchen'], {}); late.userData.draw(() => [word + ' late'], { frame: '#ff7d5c' });
  drawn.length = 0; word = '\u00d6ppen'; signsAgain(); assert.deepEqual(drawn.map((d) => d[0]), ['\u00d6ppen', '\u00d6ppen late']);
  late.userData.draw(['12']); drawn.length = 0; signsAgain(); assert.deepEqual(drawn.map((d) => d[0]), ['\u00d6ppen'], 'the last thing written counts'); assert.ok(name);
});
