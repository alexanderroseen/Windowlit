/* The picture of the house as a set of light switches: one sign for each room with lamps, with how many are on. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.self ??= globalThis;
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { roomLamps, lampText, lampAria, lampsKey, signHtml } = await import(W + 'house-mode.js');
const home = (o) => ({ states: Object.fromEntries(Object.entries(o).map(([e, state]) => [e, { state, attributes: {} }])), entities: {}, devices: {}, areas: {}, connected: true });
const room = (...lights) => ({ id: 'kitchen', nameLabel: 'Kitchen', lights });

test('the sign says how many of the lamps of the room are on', () => {
  const h = home({ 'light.a': 'on', 'light.b': 'off', 'light.c': 'on' }), r = room('light.a', 'light.b', 'light.c');
  assert.deepEqual(roomLamps(h, r), { on: 2, total: 3, gone: 0 });
  assert.equal(lampText(h, roomLamps(h, r)), '2 of 3'); assert.equal(lampAria(h, r), '2 of 3 on');
  assert.match(signHtml(h, r), /class="hms on"[^>]*aria-hidden="true"/); assert.match(signHtml(h, r), /Kitchen/);
});
test('a room without lamps has no sign, also when its lamps are gone from the home', () => {
  const h = home({}); for (const r of [room(), room('light.gone'), { id: 'x', nameLabel: 'X' }]) { assert.equal(roomLamps(h, r), null); assert.equal(signHtml(h, r), ''); assert.equal(lampAria(h, r), ''); }
});
test('a lamp that does not answer is not counted as off', () => {
  const h = home({ 'light.a': 'on', 'light.b': 'unavailable', 'light.c': 'unknown' }), r = room('light.a', 'light.b', 'light.c');
  assert.deepEqual(roomLamps(h, r), { on: 1, total: 1, gone: 2 }); assert.equal(lampAria(h, r), '1 of 1 on, Not responding: 2');
});
test('nothing answers: it says so, and the room does not look dark or lit', () => {
  const h = home({ 'light.a': 'unavailable' }), r = room('light.a');
  assert.equal(lampText(h, roomLamps(h, r)), 'Not responding'); assert.equal(lampAria(h, r), 'Not responding'); assert.doesNotMatch(signHtml(h, r), /hms on/);
});
test('the signs are written again when a dark lamp stops answering, and not otherwise', () => {
  const r = [room('light.a')], k = (s) => JSON.stringify(lampsKey(home({ 'light.a': s }), r));
  assert.notEqual(k('off'), k('unavailable')); assert.notEqual(k('off'), k('on')); assert.equal(k('off'), k('off'));
});
test('the name of a room is text, never markup', () => {
  assert.doesNotMatch(signHtml(home({ 'light.a': 'on' }), { id: 'a"b', nameLabel: '<img src=x>', lights: ['light.a'] }), /<img|a"b/);
});
test('the mode is a property of the card and not a setting, and an unknown one is none', () => {
  const c = fs.readFileSync(new URL(W + 'quick-card.js', import.meta.url), 'utf8'), m = fs.readFileSync(new URL(W + 'quick-model.js', import.meta.url), 'utf8');
  assert.match(c, /HOUSE_MODES\.includes\(v\) \? v : ""/); assert.doesNotMatch(m, /houseMode|house_mode/);
});
