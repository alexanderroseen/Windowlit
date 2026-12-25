/* Lit lamps show in the picture of the quick card by day too: a cool veil over what is dark, a warm tone over the lit rooms. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const { clipOf, softMask, dayLayers } = await import('../custom_components/windowlit/www/windowlit/fn/quick-daylight.js');
const square = (x, y) => `${x},${y} ${x + 0.1},${y} ${x + 0.1},${y + 0.1} ${x},${y + 0.1}`, h = { states: { 'light.a': { state: 'on', attributes: { brightness: 255 } } } };
const room = (id, level, o = {}) => ({ id, turnedOn: level > 0, level, mask: id + '.png', poly: square(0.1, 0.1), area: '', lights: ['light.a'], lamps: [], box: null, ...o });
const draw = (rooms, snow) => dayLayers(h, rooms, 1.5, (which, css) => `${which}|${css}`, (r) => r.mask, snow);

test('nothing lies on the day picture when no lamp is lit, or when the picture has no shape for the room', () => {
  assert.deepEqual(draw([room('a', 0)]), []); assert.deepEqual(draw([room('a', 80, { poly: '0,0 1,1' })]), []); assert.deepEqual(draw([]), []);
});
test('the veil comes first, then one warm picture for each step of brightness, then the light of each room', () => {
  const l = draw([room('a', 100), room('b', 90), room('c', 20), room('d', 0)]);
  assert.deepEqual(l.map((x) => x[0]), ['veil', 'warm 1', 'warm 4', 'amber', 'day a', 'day b', 'day c']);
  const o = (k) => Number(/opacity:([\d.]+)/.exec(l.find((x) => x[0] === k)[1])[1]); assert.ok(o('warm 4') > o('warm 1')); assert.ok(o('day a') > o('day c'));
});
test('the light stops at the floor of the room, so that none of the dark evening picture stains the lawn', () => {
  const l = draw([room('a', 100, { area: square(0.5, 0.5) })]); assert.match(l.find((x) => x[0] === 'day a')[1], /clip-path:polygon\(50% 50%/); assert.match(decodeURIComponent(l[1][1]), /M750 500L/);
});
test('a room without a picture of its light is still shown as lit', () => assert.deepEqual(draw([room('a', 80, { mask: '' })]).map((x) => x[0]), ['veil', 'warm 4', 'amber']));
test('a lamp at one per cent does not look like one at full', () => { const o = (v) => Number(/opacity:([\d.]+)/.exec(draw([room('a', v)])[1][1])[1]); assert.ok(o(100) - o(1) > 0.35); });
test('the soft shape can stand in a style attribute, and is empty without a room', () => {
  const m = softMask([square(0.1, 0.1)], 1.5); assert.ok(!m.includes('"')); assert.equal(m.split("'").length - 1, 4, 'only the quotes round the two addresses'); assert.equal(softMask(['', 'a,b c,d'], 1.5), ''); assert.equal(clipOf('0,0 1,1'), '');
});
test('snow gets a tone of its own, so that a bright floor is not washed out', () => assert.notEqual(draw([room('a', 100)], true)[1][1], draw([room('a', 100)])[1][1]));
