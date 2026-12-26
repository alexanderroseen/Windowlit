import test from 'node:test';
import assert from 'node:assert/strict';

// A door or a window beside another one: it moves aside or becomes narrower instead of being refused.
globalThis.self = globalThis;
const { roomFor } = await import('../custom_components/windowlit/www/windowlit/fn/drawer-openings.js');
const at = (pos, width) => ({ pos, width }), clear = (o, others, L) => o.pos - o.width / 2 >= -0.006 && o.pos + o.width / 2 <= L + 0.006 && others.every((x) => Math.abs(x.pos - o.pos) >= (x.width + o.width) / 2 + 0.05);

test('with room enough it keeps its width and only moves aside', () => {
  const others = [at(1, 1)], o = roomFor(others, 5, 1.7, 1.2); assert.equal(o.width, 1.2); assert.ok(o.pos > 1.7); assert.ok(clear(o, others, 5));
});
test('between two others it becomes as wide as there is room for', () => {
  const others = [at(1, 1), at(3, 1)], o = roomFor(others, 4, 1.9, 1.2); assert.ok(o.width < 1 && o.width >= 0.4); assert.ok(clear(o, others, 4));
});
test('never on top of another one, and never narrower than 40 cm', () => {
  assert.equal(roomFor([at(1, 1)], 5, 1.2, 1), null); assert.equal(roomFor([at(1, 1), at(2.4, 1)], 5, 1.7, 1), null);
});
test('every place on a crowded wall gives an opening that fits, or none', () => {
  const others = [at(0.9, 0.8), at(2.6, 1.2), at(4.4, 0.6)];
  for (let s = 0; s <= 6; s += 0.07) for (const w of [0.6, 0.9, 1.2, 2.4]) { const o = roomFor(others, 6, s, w); if (o) assert.ok(clear(o, others, 6), `${s} ${w} ${JSON.stringify(o)}`); }
});
