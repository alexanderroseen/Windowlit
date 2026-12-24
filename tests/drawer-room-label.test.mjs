import test from 'node:test';
import assert from 'node:assert/strict';

// The plan on a phone: the name of a room stays inside the room, so that two rooms beside each other never write over each other.
globalThis.self = globalThis;
const { roomLabel } = await import('../custom_components/windowlit/www/windowlit/fn/drawer.js');
const width = (t, px) => t.length * px * 0.55, texts = (l) => l.map((x) => x.text);

test('a wide room has its name and its area in full size', () => {
  const l = roomLabel(width, 'Living room', '30.00 m²', 200, 100);
  assert.deepEqual(texts(l), ['Living room', '30.00 m²']); assert.ok(l.every((x) => x.px === 13)); assert.equal(l[0].y, -l[1].y);
});

test('a narrow room gets smaller letters, then two lines, last a cut name', () => {
  assert.deepEqual(roomLabel(width, 'Bathroom', '6 m²', 50, 60).map((x) => [x.text, x.px]), [['Bathroom', 11], ['6 m²', 11]]);
  assert.deepEqual(texts(roomLabel(width, "Children's room", '9 m²', 64, 60)), ["Children's", 'room', '9 m²']);
  assert.deepEqual(texts(roomLabel(width, 'Bathroom', '15.00 m²', 30, 60)), ['Bat…']);
});

test('nothing is ever wider than the room, and the lines fit its height', () => {
  for (const name of ['Hall', 'Kitchen', "Children's room", 'The big living room', 'A']) for (let w = 14; w < 160; w += 7) for (const h of [16, 34, 60, 120]) {
    const l = roomLabel(width, name, '22.50 m²', w, h);
    assert.ok(l.length && l.every((x) => width(x.text, x.px) <= w || x.text.length <= 2), `${name} ${w}`); if (l.length > 1) assert.ok(l.length * (l[0].px + 4) <= h + 0.1, `${name} ${w} x ${h}`);
  }
});
