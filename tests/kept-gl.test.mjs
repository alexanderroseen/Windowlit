import test from 'node:test';
import assert from 'node:assert/strict';
import { listening, canKeep, hold, giveBack, kept, keptEffects, takeUp, drop } from '../custom_components/windowlit/www/windowlit/fn/kept-gl.js';

const canvas = () => { const on = []; return { on, addEventListener(t, f, o) { on.push([t, f, o]); }, removeEventListener(t, f, o) { const i = on.findIndex((x) => x[0] === t && x[1] === f && x[2] === o); if (i >= 0) on.splice(i, 1); } }; };
const renderer = (n = 2) => ({ info: { programs: Array.from({ length: n }, () => ({ usedTimes: 1 })), autoReset: false }, lost: false, gone: [], shadowMap: {}, getContext() { return { isContextLost: () => this.lost }; },
  setRenderTarget(t) { this.target = t; }, dispose() { this.gone.push('dispose'); }, forceContextLoss() { this.gone.push('context'); } });
const card = (over = {}) => ({ _canvas: listening(canvas()), _renderer: renderer(), _q: 'high', _level: {}, ...over });

test('a canvas that is used again has forgotten who listened to it, but not the graphics card', () => {
  const k = card(), f = () => {}, o = { passive: true };
  k._canvas.addEventListener('webglcontextlost', f); k._canvas.addEventListener('pointerdown', f); k._canvas.addEventListener('wheel', f, o); k._canvas.addEventListener('keydown', f); k._canvas.removeEventListener('keydown', f);
  kept(k); assert.deepEqual(k._canvas.on.map((x) => x[0]), ['webglcontextlost']);
  k._canvas.addEventListener('pointerdown', f); assert.equal(k._canvas.on.length, 2); kept(k); assert.equal(k._canvas.on.length, 1, 'every time');
});
test('the graphics card is kept only when it can go on', () => {
  assert.equal(canKeep(card()), true); assert.equal(canKeep(card({ _renderer: null })), false); assert.equal(canKeep(card({ _real: {} })), false, 'Ultra'); assert.equal(canKeep(card({ _level: { pbr: true } })), false); assert.equal(canKeep(card({ _glIsLost: true })), false);
  assert.equal(canKeep(card({ _renderer: Object.assign(renderer(), { lost: true }) })), false); assert.equal(canKeep(card({ _canvas: canvas() })), false, 'a canvas nobody wrote down'); assert.equal(canKeep(card({ _renderer: renderer(161) })), false, 'too many programs: from the beginning');
});
test('a program gets one more user, once', () => {
  const r = renderer(); hold(r); hold(r); r.info.programs.push({ usedTimes: 1 }); hold(r); assert.deepEqual(r.info.programs.map((p) => p.usedTimes), [2, 2, 2]);
});
test('the old house gives back its surfaces, pictures, shadows and rows of copies, each of them once', () => {
  const gone = [], thing = (n, x = {}) => ({ ...x, dispose() { gone.push(n); } }), map = thing('map', { isTexture: true }), m = thing('surface', { map, uniforms: { t: { value: thing('uniform', { isTexture: true }) }, n: { value: 1 } } });
  const list = [{ material: m }, { material: [m, thing('second', { map })] }, thing('lamp', { isLight: true }), thing('copies', { isInstancedMesh: true, material: m }), {}];
  giveBack({ traverse: (f) => list.forEach(f), background: thing('sky', { isTexture: true }), environment: null });
  assert.deepEqual(gone.sort(), ['copies', 'lamp', 'map', 'second', 'sky', 'surface', 'uniform']);
});
test('it is taken up as if it was new, but not in another quality or when it is lost', () => {
  const k = card(), old = kept(k, null); old.r.localClippingEnabled = true; old.r.clippingPlanes = [1]; old.r.autoClear = false;
  assert.equal(takeUp(old, 'medium'), null); assert.equal(takeUp(old, 'high'), k._renderer); assert.deepEqual([old.r.localClippingEnabled, old.r.clippingPlanes, old.r.autoClear, old.r.shadowMap.needsUpdate, old.r.target], [false, [], true, true, null]);
  old.r.lost = true; assert.equal(takeUp(old, 'high'), null); drop(old); assert.deepEqual(old.r.gone, ['dispose', 'context']);
});
test('the glow goes on to the next house and lets go of the old one, unless the photo mode has put its own in between', () => {
  const gone = [], d = (n) => ({ dispose() { gone.push(n); } }), bloom = d('bloom'), out = d('out'), first = { scene: 1, camera: 2 }, c = { ...d('composer'), passes: [first, bloom, out] }, k = card({ _composer: c, _bloom: bloom, _outputPass: out });
  const e = keptEffects(k); assert.deepEqual([e._composer, e._bloom, e._outputPass], [c, bloom, out]); assert.deepEqual(first, { scene: null, camera: null });
  drop(kept(k, e)); assert.deepEqual(gone.sort(), ['bloom', 'composer', 'out']);
  c.passes.splice(1, 0, {}); assert.equal(keptEffects(k), null); assert.equal(keptEffects(card()), null);
});
