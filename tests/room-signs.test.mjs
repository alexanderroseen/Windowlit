import test from 'node:test';
import assert from 'node:assert/strict';
import { roomSigns } from '../custom_components/windowlit/www/windowlit/fn/room-signs.js';

const measure = (scale) => (text) => ({ width: [...text].length * 7 * scale, height: 13 * scale });
const rect = (id, nameLabel, x, y, w, h) => ({ id, nameLabel, temp: '21°', polygon: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] });
const bounds = ({ x, y, w, h }) => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];
const overlaps = ([l, t, r, b], [x, y, a, c]) => l < a && r > x && t < c && b > y;

for (const width of [390, 1280]) for (const scale of [1, 2]) for (const villa of [false, true]) {
  test(`${villa ? 'Villa' : 'Apartment'} at ${width}px, ${scale * 100}% text`, () => {
    const rooms = [
      rect('a', 'Hall', 0, 0, width * .4, 30 * scale),
      rect('b', 'Kitchen', 0, 80, width * .45, 130),
      rect('c', 'WC', 0, 220, 21, 20),
      rect('d', 'Ground floor guest bedroom', width * .5, 0, width * .44, 115),
    ];
    if (villa) rooms.push(rect('e', 'Study', width * .5, 120, width * .45, 150), rect('f', 'Office', width * .5, 120, width * .45, 150));
    const taken = [[width * .71, 130, width * .74, 145]], original = structuredClone({ rooms, taken });
    const output = roomSigns(rooms, measure(scale), taken);
    assert.deepEqual({ rooms, taken }, original);
    assert.equal(output[0].sign.text, 'Hall');
    assert.equal(output[0].sign.temp, '');
    assert.equal(output[1].sign.temp, '21°');
    assert.deepEqual(output[2], { id: 'c', name: 'WC', sign: null });
    assert.equal(output[3].name, rooms[3].nameLabel);
    if (width === 390 && scale === 2) assert.match(output[3].sign.text, /^Gro.*…$/);
    else { assert.equal(output[3].sign.text, output[3].name); if (width === 390) assert.deepEqual(output[3].sign.lines, ['Ground floor', 'guest bedroom']); }
    if (villa) assert.equal(output[4].sign.text, 'Study');
    for (const [i, { sign }] of output.entries()) if (sign) {
      const box = bounds(sign), [[l, t], , [r, b]] = rooms[i].polygon;
      assert.ok(box[0] >= l && box[1] >= t && box[2] <= r && box[3] <= b);
      for (const line of sign.lines || [sign.text]) assert.ok(sign.w >= measure(scale)(line).width + 12);
      assert.ok(!taken.some((other) => overlaps(box, other)));
      assert.notEqual(sign.text, rooms[i].temp);
      taken.push(box);
    }
  });
}
test('a narrow notch, a blocked room and a wide name cannot be replaced by degrees', () => {
  const room = rect('r', 'Wide', 0, 0, 65, 40);
  const notch = [[0, 0], [28, 0], [28, 35], [30, 35], [30, 0], [65, 0], [65, 40], [0, 40]];
  assert.equal(roomSigns([{ ...room, polygon: notch }], measure(1))[0].sign, null);
  assert.equal(roomSigns([room], measure(1), [[0, 0, 65, 40]])[0].sign, null);
  assert.equal(roomSigns([{ ...room, polygon: rect('r', '', 0, 0, 30, 40).polygon }], measure(2))[0].sign, null);
});
test('a whole name goes a little over the wall before it is cut short, and never over another sign', () => {
  const [a, b] = roomSigns([rect('a', 'Kitchen', 0, 0, 54, 40), rect('b', 'Bedroom', 54, 0, 54, 40)], measure(1));
  assert.equal(a.sign.text, 'Kitchen'); assert.ok(a.sign.w > 54 && a.sign.w <= 74);
  assert.ok(!b.sign || !overlaps(bounds(a.sign), bounds(b.sign)));
  const [c] = roomSigns([rect('c', 'Living room', 0, 0, 60, 60)], measure(1));
  assert.deepEqual(c.sign.lines, ['Living', 'room']); assert.equal(c.sign.text, 'Living room');
});
