/* Lit lamps show in the picture of the quick card by day too: a cool veil over what is dark, a warm tone over the lit rooms. */
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const { clipOf, softMask, dayLayers, leastLight } = await import('../custom_components/windowlit/www/windowlit/fn/quick-daylight.js');
const square = (x, y) => `${x},${y} ${x + 0.1},${y} ${x + 0.1},${y + 0.1} ${x},${y + 0.1}`, h = { states: { 'light.a': { state: 'on', attributes: { brightness: 255 } } } };
const room = (id, level, o = {}) => ({ id, turnedOn: level > 0, level, mask: id + '.png', poly: square(0.1, 0.1), area: '', lights: ['light.a'], lamps: [], box: null, ...o });
const draw = (rooms, snow) => dayLayers(h, rooms, 1.5, (which, css) => `${which}|${css}`, (r) => r.mask, snow);

test('nothing lies on the day picture when no lamp is lit, or when the picture has no shape for the room', () => {
  assert.deepEqual(draw([room('a', 0)]), []); assert.deepEqual(draw([room('a', 80, { poly: '0,0 1,1' })]), []); assert.deepEqual(draw([]), []);
});
test('the veil comes first, then one warm picture for all the rooms, then the light of each room', () => {
  const l = draw([room('a', 100), room('b', 90), room('c', 20), room('d', 0)]);
  assert.deepEqual(l.map((x) => x[0]), ['veil', 'warm', 'amber', 'day a', 'day b', 'day c']);
  const o = (k) => Number(/opacity:([\d.]+)/.exec(l.find((x) => x[0] === k)[1])[1]); const g = [...decodeURIComponent(l[1][1]).matchAll(/<g opacity='([\d.]+)'><g/g)].map((x) => +x[1]); assert.deepEqual([...new Set(g)], [0.59], 'the weak room is weaker, the two strong ones are drawn whole'); assert.ok(o('day a') > o('day c'));
});
test('in the evening a room where something is on gets a little of the lit picture, never one flat tone over the furniture (SLACKT-GLAS)', () => {
  const asked = [], l = leastLight([room('a', 3), room('b', 90), room('d', 0)], 1.5, (css) => { asked.push(css); return `<img style="${css}">`; });
  assert.deepEqual(l.map((x) => x[0]), ['least'], 'one layer however many rooms are lit'); assert.equal(asked.length, 1); assert.match(asked[0], /^opacity:0\.\d+;.*mask-image/); assert.doesNotMatch(l[0][1], /background/);
  assert.deepEqual(leastLight([room('d', 0)], 1.5, () => assert.fail('no picture is asked for')), []); assert.deepEqual(leastLight([room('a', 3)], 1.5).map((x) => x[0]), ['amber'], 'by day, as before');
});
test('the light stops at the floor of the room, so that none of the dark evening picture stains the lawn', () => {
  const l = draw([room('a', 100, { area: square(0.5, 0.5) })]); assert.match(l.find((x) => x[0] === 'day a')[1], /clip-path:polygon\(50% 50%/); assert.match(decodeURIComponent(l[1][1]), /M750 500L/);
});
test('a room without a picture of its light is still shown as lit', () => assert.deepEqual(draw([room('a', 80, { mask: '' })]).map((x) => x[0]), ['veil', 'warm', 'amber']));
test('a lamp at one per cent does not look like one at full', () => { const o = (v) => Number(/<g opacity='([\d.]+)'><g/.exec(decodeURIComponent(draw([room('a', v)])[1][1]))?.[1] ?? 1); assert.ok(o(100) - o(1) > 0.35); });
test('the soft shape can stand in a style attribute, and is empty without a room', () => {
  const m = softMask([square(0.1, 0.1)], 1.5); assert.ok(!m.includes('"')); assert.equal(m.split("'").length - 1, 4, 'only the quotes round the two addresses'); assert.equal(softMask(['', 'a,b c,d'], 1.5), ''); assert.equal(clipOf('0,0 1,1'), '');
});
test('snow gets a tone of its own, so that a bright floor is not washed out', () => assert.notEqual(draw([room('a', 100)], true)[1][1], draw([room('a', 100)])[1][1]));
test('with one mask for the lamps the number of layers is the same however many rooms are lit', () => {
  const many = Array.from({ length: 20 }, (x, i) => room(`r${i}`, 5 * i + 5)), out = [['glow', 1, 'g']]; let got; const day = (one) => dayLayers(h, many, 1.5, (w, css) => `${w}|${css}`, (r) => r.mask, false, out, one).map((x) => x[0]);
  assert.deepEqual(day((l) => { got = l; return 'mask-image:x'; }), ['veil', 'warm', 'amber', 'day one', 'day glow']); assert.equal(got.length, 20);
  assert.ok(got.every(([m, o, parts]) => /png$/.test(m) && o > 0 && o <= 0.6 && parts.some((p) => p.flat === 1) && parts.some((p) => p.clip?.length === 4)), 'by day the light is cut by the floor, also in the joined mask');
  assert.deepEqual(day(() => ''), ['veil', 'warm', 'amber', 'day glow'], 'while it is made the rooms are warm already'); assert.equal(day(() => null).length, 24);
});
