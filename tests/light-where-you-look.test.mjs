/* More lamps than lights: the room you look at has light on its furniture. */
import test from 'node:test'; import assert from 'node:assert/strict';
import { THREE } from './lamp-home.mjs';
const { LightDistribution } = await import('../custom_components/windowlit/www/windowlit/fn/light-budget.js');
const lamp = (x) => ({ ent: 'light.l' + x, pos: new THREE.Vector3(x, 2.1, 0), colour: new THREE.Color(), w: 3, roof: true });
const make = (distance) => {
  const heard = [], c = { target: new THREE.Vector3(0, 0, 0), addEventListener: (n, f) => heard.push(f) }, k = { _controls: c, _cam: { position: new THREE.Vector3(0, distance, 0) }, _scen: {}, _withoutMotion: () => true, _drawNow() {}, applied: 0 };
  k._point = [0, 1].map(() => new THREE.PointLight(0, 0)); k._spot = []; k._lightFord = new LightDistribution(k); const all = [0, 5, 10, 15, 20].map(lamp);
  k._apply = () => { k.applied++; const near = k._lightFord.near(), weight = (q) => (near ? q.w / (1 + q.pos.distanceToSquared(near) / 9) : q.w); k.lit = [...k._lightFord.distribute([...all].sort((a, b) => weight(b) - weight(a)), weight, () => ({ I: 1, dist: 5 }))].map((q) => q.pos.x).sort((a, b) => a - b); };
  return { k, c, rest: (x) => { c.target.x = x; k._cam.position.x = x; heard.forEach((f) => f()); return new Promise((r) => setTimeout(r, 400)); } };
};
test('the lights follow the view when it has come to rest', async () => {
  const { k, rest } = make(8); k._apply(); assert.deepEqual(k.lit, [0, 5]);
  await rest(20); assert.deepEqual(k.lit, [15, 20]); const n = k.applied;
  await rest(20.5); assert.equal(k.applied, n, 'a small step changes nothing');
});
test('from far away no room comes first, and nothing is worked out again', async () => {
  const { k, rest } = make(30); k._apply(); assert.deepEqual(k.lit, [0, 5]); await rest(20); assert.equal(k.applied, 1); assert.deepEqual(k.lit, [0, 5]);
});
test('a finger on the screen, a walk indoors or a card that is gone is left alone', async () => {
  for (const x of [{ _touch: true }, { _gaOn: true }, { _scen: null }, { _lightFord: null }]) { const { k, rest } = make(8); k._apply(); Object.assign(k, x); await rest(20); assert.equal(k.applied, 1); }
});
test('the most important lamp gets a light even when those that shine are all better than the one that is left', async () => {
  const { k } = make(8), w = { 0: 1, 5: 1, 10: 3, 15: 0.5, 20: 0.4 }, all = [0, 5, 10, 15, 20].map(lamp), give = (l, weight) => [...k._lightFord.distribute([...l].sort((a, b) => weight(b) - weight(a)), weight, () => ({ I: 1, dist: 5 }))].map((q) => q.pos.x).sort((a, b) => a - b);
  assert.deepEqual(give([all[0], all[1]], () => 1), [0, 5]); assert.ok(give(all, (q) => w[q.pos.x]).includes(10));
});
test('two that are nearly the same do not change places', () => {
  const { k } = make(8), all = [0, 5, 10].map(lamp), give = (w) => [...k._lightFord.distribute([...all].sort((a, b) => w[b.pos.x] - w[a.pos.x]), (q) => w[q.pos.x], () => ({ I: 1, dist: 5 }))].map((q) => q.pos.x).sort((a, b) => a - b);
  assert.deepEqual(give({ 0: 1, 5: 1, 10: 0.9 }), [0, 5]); assert.deepEqual(give({ 0: 1, 5: 0.9, 10: 1 }), [0, 5]); assert.deepEqual(give({ 0: 1, 5: 0.5, 10: 1 }), [0, 10]);
});
test('seen from outside, a lamp under the roof gives way to those outdoors; indoors and on a walk no lamp does', () => {
  const { k } = make(8); k._roomAt = (x) => (x < 12 ? { id: 'r' } : null); const under = () => k._lightFord.underRoof();
  assert.equal(under()(lamp(5)), true); assert.equal(under()(lamp(15)), false, 'a lamp in the garden'); assert.equal(under()({ ...lamp(5), outdoor: true }), false, 'the wall lamp on the porch');
  k._displayMode = 1; assert.equal(under(), null); k._displayMode = 0; k._gaNear = new THREE.Vector3(); assert.equal(under(), null);
});
test('a lamp in the window or against the wall is near it, one out in the room is not, and outdoors there is no wall', async () => {
  const { byWall } = (await import('./lamp-home.mjs'), await import('../custom_components/windowlit/www/windowlit/fn/lamps3d.js')), room = { box: [0, 0, 4, 3] };
  assert.equal(byWall(room, 2, 0.15), true); assert.equal(byWall(room, 3.8, 1.5), true); assert.equal(byWall(room, 2, 1.5), false); assert.equal(byWall(null, 2, 0.1), false);
});
