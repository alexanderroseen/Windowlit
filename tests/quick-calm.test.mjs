/* The dark pictures of the house: the ground is a quiet grey instead of a large blue field, and nothing else changes colour. The right picture is there from the start on a phone held upright. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), head: { append() {} }, addEventListener() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/', { calmDark, lifted, ownShare } = await import(W + 'quick-render.js');
const one = (rgb, unlit) => [...calmDark(Uint8ClampedArray.from([...rgb, 255]), unlit && Uint8ClampedArray.from([...unlit, 255]))].slice(0, 3), spread = (c) => Math.max(...c) - Math.min(...c);
const GROUND = [23, 38, 74], NIGHT = [12, 34, 81];

test('the blue ground becomes grey, in the evening and at night, and no brighter', () => {
  for (const c of [GROUND, NIGHT]) { const v = one(c); assert.ok(spread(v) <= 12, v.join()); assert.ok(Math.max(...v) < Math.max(...c)); }
});
test('wood, warm light, a pale wall and a blue lamp keep their colour', () => {
  for (const c of [[61, 40, 15], [235, 150, 90], [170, 175, 190], [40, 70, 230], [30, 30, 30]]) assert.deepEqual(one(c), c);
});
test('the glow of a lamp on the ground is warm all the way out: never bluer than red', () => {
  for (const add of [20, 40, 80, 150]) { const lit = [GROUND[0] + add, GROUND[1] + add * 0.6, GROUND[2] + add * 0.3].map(Math.round), v = one(lit, GROUND); assert.ok(v[0] >= v[2], `${add}: ${v.join()}`); }
});
test('what a lamp shines strongly on is left as it is, also where it was blue in the dark', () => {
  assert.deepEqual(one([200, 190, 180], GROUND), [200, 190, 180]);
});
test('a phone held upright is not shown the lying picture on the way to its own', () => {
  const c = fs.readFileSync(new URL(W + 'quick-card.js', import.meta.url), 'utf8');
  assert.match(c, /upright = this\._wantPortrait\(true\)/); assert.match(c, /up = beside && upright \? await loadRoom\(beside\) : null/);
  assert.ok(c.indexOf('await loadRoom(beside)') < c.indexOf('this._room = every'), 'the rooms of the upright picture are known before anything is drawn');
});
const px = (rgb) => Uint8ClampedArray.from([...rgb, 255]);
test('nothing inside the rooms is changed, dark or lit', () => {
  const room = px([255, 255, 255]), lawn = px([0, 0, 0]);
  assert.deepEqual([...calmDark(px(GROUND), undefined, room)].slice(0, 3), GROUND, 'a blue floor'); assert.deepEqual([...calmDark(px([96, 88, 98]), px(GROUND), room)].slice(0, 3), [96, 88, 98], 'a grey rug in lamplight');
  assert.ok(spread([...calmDark(px(GROUND), undefined, lawn)].slice(0, 3)) <= 12, 'the ground outside');
});
test('a lamp outside takes its own light with it and not that of the lamp beside it', () => {
  const dark = [30, 20, 15], all = [230, 150, 70], a = (own) => ownShare(px(own), px(dark), px(all), new Uint8ClampedArray(4))[3];
  assert.equal(a(dark), 0); assert.equal(a(all), 255); const half = a([130, 85, 42]); assert.ok(half > 115 && half < 140, String(half)); assert.ok(a([32, 21, 15]) < 8, 'what can hardly be seen is nothing');
});
test('a pool shared by two lamps is lifted, and nothing and everything stay as they are', () => {
  assert.deepEqual([0, 255].map(lifted), [0, 255]); assert.ok(lifted(140) > 190); for (let v = 1; v < 256; v++) assert.ok(lifted(v) >= lifted(v - 1));
});
