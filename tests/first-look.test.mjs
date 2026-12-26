// What somebody sees who opens Windowlit for the first time: sky above the house, and no garden lamps in sunshine. The lights that come on room by room: first-lights.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { startView } = await import(W + 'fn/house-frame.js');
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const house = { room: [{ id: 'a', box: [0, 0, 10, 8] }] }, tilt = (v) => Math.atan2(v.pos[1] - v.goal[1], Math.hypot(v.pos[0] - v.goal[0], v.pos[2] - v.goal[2])) * 180 / Math.PI;

test('from outside the camera is low enough for the sky, inside it looks down into the rooms', () => {
  assert.ok(tilt(startView(house, true)) < 25); assert.ok(tilt(startView(house)) > 29);
  const flat = { ...house, type: 'apartment' }; assert.deepEqual(startView(flat, true), startView(flat));
  const own = { ...house, own: { startView: { pos: [1, 2, 3], goal: [0, 0, 0] } } }; assert.deepEqual(startView(own, true), startView(own));
});

test('the garden lamps of an example home are off in daylight', async () => {
  const { demoSource } = await import(W + 'datasource/demo.js'), { readFile } = await import('node:fs/promises'), plan = JSON.parse(await readFile(new URL('demo_homes/show-home.json', W), 'utf8')), real = Date.now;
  const lit = async (t) => { Date.now = () => +new Date(t); try { const s = await demoSource({ plan, planName: 'x', language: 'en', permanent: false }); return Object.values(s.hass.states).filter((x) => /^light\.demo_outdoor/.test(x.entity_id) && x.state === 'on').length; } finally { Date.now = real; } };
  assert.equal(await lit('2026-06-20T12:00'), 0); assert.ok(await lit('2026-12-26T21:00') >= 6);
});
