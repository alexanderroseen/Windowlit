import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), head: { append() {} }, addEventListener() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { maskCss } = await import(W + 'quick-lamp-sheet.js'), { lampsOf } = await import(W + 'quick-render.js'), { dayMode } = await import(W + 'quick-card.js');
const S = (o) => ({ states: Object.fromEntries(Object.entries(o).map(([e, s]) => [e, { state: s, attributes: { brightness: 255 } }])) });
const room = { lights: ['light.a', 'light.b'], box: [0.2, 0.2, 0.4, 0.5], lamps: [{ entity: 'light.a', xy: [0.25, 0.25] }, { entity: 'light.b', xy: [0.35, 0.45] }] };
const pool = (css) => [...css.split(';mask-image')[0].matchAll(/ellipse ([\d.]+)% ([\d.]+)% at ([\d.]+)% ([\d.]+)%/g)].map((m) => m.slice(1).map(Number));

test('one lit lamp of two lights its own end of the room, not where the other one is', () => {
  for (const [on, off, i, j] of [['light.a', 'light.b', 0, 1], ['light.b', 'light.a', 1, 0]]) {
    const [[rx, ry, x, y], ...more] = pool(maskCss(S({ [on]: 'on', [off]: 'off' }), room, 4 / 3, 'm.png')); assert.equal(more.length, 0);
    assert.deepEqual([x, y], room.lamps[i].xy.map((v) => v * 100)); const q = room.lamps[j].xy, d = Math.hypot((q[0] * 100 - x) / rx, (q[1] * 100 - y) / ry);
    assert.ok(d > 0.85, `the other lamp is ${d.toFixed(2)} out in the pool`);
  }
});
test('all lamps lit, or a lit lamp without a place: the whole room', () => {
  assert.equal(pool(maskCss(S({ 'light.a': 'on', 'light.b': 'on' }), room, 1, 'm')).length, 0);
  assert.equal(pool(maskCss(S({ 'light.a': 'on', 'light.b': 'off' }), { ...room, lamps: [] }, 1, 'm')).length, 0);
});
test('a group in Home Assistant stands for the lamps in it, also a group in a group and one that holds itself', () => {
  const st = { 'light.g': { attributes: { entity_id: ['light.a', 'light.h'] } }, 'light.h': { attributes: { entity_id: ['light.b', 'light.g'] } }, 'light.a': { attributes: {} } };
  assert.deepEqual(lampsOf(['light.g'], st).sort(), ['light.a', 'light.b', 'light.g', 'light.h']); assert.deepEqual(lampsOf(['light.x'], undefined), ['light.x']);
});
test('a low winter sun gives day, the sun below the horizon evening; dusk only when it is chosen', () => {
  const at = (e, hour = 10) => dayMode({ states: { 'sun.sun': { attributes: { elevation: e } } } }, 'auto', hour);
  assert.deepEqual([at(1.2), at(-1), at(-20, 20), at(-20, 23)], ['day', 'evening', 'evening', 'night']); assert.equal(dayMode({ states: {} }, 'dusk'), 'dusk');
});
