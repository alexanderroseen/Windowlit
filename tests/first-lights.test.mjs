// The first time an example home is opened on a screen its lights come on room by room. Never in a home that somebody lives in, and no lamp is asked to do anything.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const { Motion } = await import(W + 'fn/motion.js'), { firstLights } = await import(W + 'fn/first-lights.js');
const ALL = ['light.up', 'light.a', 'light.b', 'light.garden'], fresh = () => { for (const k of Object.keys(store)) delete store[k]; };
const card = (on, more = {}) => { const heard = {}, k = { _data: { exampleHouse: true, room: [{ id: 'up', y: 2.8 }, { id: 'down', y: 0 }], roomGroups: [{ id: 'up', light: ['light.up'] }, { id: 'down', light: ['light.a', 'light.b'] }] }, _outdoor: [{ ent: ['light.garden'] }], _glowL: [{ ent: 'light.a' }], steps: [], at: [], calls: [],
  _hass: { states: {}, callService: (...a) => k.calls.push(a) }, _on: (e) => on.includes(e), _withoutMotion: () => !!k.calm, _drawNow() {}, addEventListener: (n, f) => { heard[n] = f; }, removeEventListener: (n) => { delete heard[n]; }, press: () => heard.pointerdown?.(), heard, ...more };
  k.motion = new Motion(k); k.motion.remembersPlan = () => {}; k._apply = () => { k.steps.push([...k.motion.isDark].sort().join()); k.at.push(performance.now()); }; return k; };

test('room by room from the ground up, the garden last, and no lamp is asked to do anything', async () => {
  fresh(); const k = card(ALL); await k.motion.wakeUp();
  assert.deepEqual(k.steps, ['light.a,light.b,light.garden,light.up', 'light.garden,light.up', 'light.garden', '']); assert.deepEqual(k.heard, {}); assert.deepEqual(k.calls, []);
});
test('once on each screen: not the next time, not the next day, and in every kind of example', async () => {
  fresh(); let k = card(ALL); await k.motion.wakeUp(); assert.equal(k.steps.length, 4);
  k = card(ALL); await k.motion.wakeUp(); assert.deepEqual(k.steps, []);
  store.sg_vaknat = '2026-01-01'; k = card(ALL); await k.motion.wakeUp(); assert.equal(k.steps[0].split(',').length, 3, 'the lamps of the rooms, one by one, as every morning'); assert.equal(k.steps.at(-1), '');
  fresh(); k = card(ALL, { _demohus: () => 'villa-1-storey' }); delete k._data.exampleHouse; await k.motion.wakeUp(); assert.equal(k.steps.length, 4);
});
test('a real home never gets it, not even the first time', async () => {
  fresh(); const k = card(ALL); delete k._data.exampleHouse; const done = k.motion.wakeUp(); assert.ok(!k.motion.isDark.has('light.garden')); await done; assert.equal(store.sg_first_lights, undefined);
});
test('not for somebody who wants less motion, and it is not used up', async () => {
  fresh(); let k = card(ALL, { calm: true }); await k.motion.wakeUp(); assert.deepEqual(k.steps, []); assert.equal(store.sg_first_lights, undefined);
});
test('a touch turns on what is left at once, and lights that are off are never shown as on', async () => {
  fresh(); let k = card(ALL), done = k.motion.wakeUp(); while (!k.motion.isDark.size) await new Promise((r) => setTimeout(r, 5)); k.press(); assert.equal(k.motion.isDark.size, 0); await done; assert.deepEqual(k.steps, ['light.a,light.b,light.garden,light.up', '']);
  fresh(); k = card(['light.up']); await k.motion.wakeUp(); assert.deepEqual(k.steps, ['light.up', '']);
});
test('under two seconds with thirty rooms, also on a screen that needs 200 ms for each picture', async () => {
  const many = Array.from({ length: 30 }, (_, i) => 'light.r' + i), data = { exampleHouse: true, room: [], roomGroups: many.map((e, i) => ({ id: 'r' + i, light: [e] })) };
  for (const slow of [0, 200]) {
    fresh(); const k = card(many, { _data: data, _outdoor: [], _glowL: [] }), apply = k._apply; k._apply = () => { apply(); const t = performance.now(); while (performance.now() - t < slow); };
    await k.motion.wakeUp(); assert.equal(k.steps.at(-1), ''); assert.ok(k.at.at(-1) - k.at[0] < 2000, `${Math.round(k.at.at(-1) - k.at[0])} ms`); assert.ok(k.steps.length > 4, 'still in turn');
  }
});
test('the example homes: every light that is on comes on once, with its own room and not all at once', async () => {
  const { demoSource } = await import(W + 'datasource/demo.js'), real = Date.now; Date.now = () => +new Date('2026-12-26T21:00');
  try { for (const n of ['villa-1-storey', 'show-home']) {
    fresh(); const plan = JSON.parse(readFileSync(new URL(`demo_homes/${n}.json`, W), 'utf8')), storeys = new Map(plan.room.map((r) => [r.id, r.storey || 0])), { hass } = await demoSource({ plan: structuredClone(plan), planName: n, language: 'en', permanent: false });
    const lit = Object.values(hass.states).filter((x) => x.entity_id.startsWith('light.') && x.state === 'on').map((x) => x.entity_id), out = lit.filter((e) => /demo_outdoor/.test(e)), room = (e) => hass.entities[e].area_id || hass.devices[hass.entities[e].device_id].area_id;
    const { order, before, step } = firstLights({ _hass: hass, _on: (e) => hass.states[e]?.state === 'on', _outdoor: [{ ent: out }], _glowL: plan.furniture.filter((f) => /^light/.test(f.entity)).map((f) => ({ ent: f.entity })),
      _data: { room: plan.room.map((r) => ({ id: r.id, y: (r.storey || 0) * 2.8 })), regions: Object.fromEntries(plan.room.map((r) => [r.id, r.id])), roomGroups: plan.room.map((r) => ({ id: r.id, light: [`light.demo_${r.id}_ceiling`] })) } });
    const all = order.flat(); assert.deepEqual([...all].sort(), [...lit].sort(), n); assert.ok(order.length >= 5, `${n}: ${order.length}`); assert.ok(before + step * order.length < 1500, n);
    for (const l of order) assert.equal(new Set(l.map(room)).size, 1, `${n}: ${l}`); assert.equal(room(order.at(-1)[0]), 'outdoor', `${n}: ${JSON.stringify(order)}`);
    const up = order.slice(0, -1).map((l) => storeys.get(room(l[0]))); assert.deepEqual(up, [...up].sort(), `${n}: from the ground up`);
  } } finally { Date.now = real; }
});
