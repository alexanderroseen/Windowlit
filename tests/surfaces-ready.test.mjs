/* The surfaces are made for the lights of a picture before it is drawn, beside the page: light-budget.js, used by the pictures (quick-render.js) and the live plan (drawing2d.js). No browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const W = '../custom_components/windowlit/www/windowlit/', L = await import(W + 'fn/light-budget.js'), src = (f) => fs.readFileSync(new URL(W + f, import.meta.url), 'utf8');
function card({ asks = 3, fail = false } = {}) {
  const log = [], own = { isReady: () => assert.fail('it was there before') }, r = { info: { programs: [own] }, target: 'screen', getRenderTarget: () => r.target, setRenderTarget: (t) => { r.target = t; },
    compile(some, cam, scene) { if (fail) throw new Error('no'); const seen = []; some.traverse((o) => seen.push(o.name)); log.push({ seen, into: r.target, paused: k._paused, scene }); let n = 0; r.info.programs.push({ isReady: () => ++n > asks }); } };
  const things = [{ name: 'wall', isMesh: true, material: {} }, { name: 'group' }, { name: 'sign', isSprite: true, material: {} }];
  const k = { _renderer: r, _scen: { traverseVisible: (f) => things.forEach(f) }, _cam: {}, _paused: false, _raf: 0, drawn: 0, _drawNow() { if (!this._paused) this.drawn++; } }; return { k, r, log };
}
test('what is seen is made where it will be drawn, nothing is drawn meanwhile, and then the picture comes', async () => {
  const { k, r, log } = card(); k._composer = { readBuffer: 'effects' }; const p = L.surfacesReady(k, { every: 1 }); k._drawNow(); assert.equal(k.drawn, 0, 'held');
  assert.equal(await p, true); assert.deepEqual(log[0].seen, ['wall', 'sign']); assert.equal(log[0].into, 'effects'); assert.equal(log[0].scene, k._scen); assert.equal(r.target, 'screen'); assert.equal(k._paused, false); assert.equal(k.drawn, 1);
});
test('without hold the view goes on, and a card that was paused stays so', async () => {
  const { k } = card(), p = L.surfacesReady(k, { hold: false, every: 1 }); assert.equal(k._paused, false); k._drawNow(); assert.equal(k.drawn, 1); assert.equal(await p, true); assert.equal(k.drawn, 1);
  const q = card(); q.k._paused = true; assert.equal(await L.surfacesReady(q.k, { every: 1 }), true); assert.equal(q.k._paused, true, 'the map or the still picture is over it');
});
test('a surface gets the look of the theme before it is made, where the picture is drawn, and one that cannot does not stop the picture', async () => {
  const { k, r, log } = card(), asked = []; k._composer = { readBuffer: 'effects' };
  const paint = (name) => ({ name, onBeforeRender(...a) { asked.push([name, a[0] === r, a[1] === k._scen, a[2] === k._cam, a[4].name, r.target, log.length]); } }), was = k._scen.traverseVisible;
  k._scen.traverseVisible = (f) => { was(f); f({ name: 'door', isMesh: true, material: [paint('front'), paint('back')] }); };
  assert.equal(await L.surfacesReady(k, { every: 1 }), true); assert.deepEqual(asked, [['front', true, true, true, 'door', 'effects', 0], ['back', true, true, true, 'door', 'effects', 0]]);
  const d = card(); d.k._scen.traverseVisible = (f) => f({ isMesh: true, material: { onBeforeRender() { throw new Error('no'); } } });
  assert.equal(await L.surfacesReady(d.k, { every: 1 }), false); assert.equal(d.k._paused, false); assert.equal(d.r.target, 'screen');
});
test('it ends when it is cancelled, when the house is built anew, when it takes too long, and when it cannot be done', async () => {
  const never = () => card({ asks: Infinity }), stop = new AbortController(), a = never(), b = never(), c = never();
  const pa = L.surfacesReady(a.k, { signal: stop.signal, every: 1 }), pb = L.surfacesReady(b.k, { every: 1 }); stop.abort(); b.k._scen = {};
  assert.deepEqual([await pa, await pb, await L.surfacesReady(c.k, { most: 5, every: 1 })], [false, false, false]); for (const q of [a, b, c]) assert.equal(q.k._paused, false);
  const d = card({ fail: true }); assert.equal(await L.surfacesReady(d.k), false); assert.equal(d.k._paused, false); assert.equal(d.r.target, 'screen'); assert.equal(await L.surfacesReady({ _renderer: {}, _scen: {} }), false);
});
test('no shadow of a kind three no longer has: the surfaces would be made twice', () => {
  assert.doesNotMatch(src('windowlit-card.js'), /PCFSoftShadowMap/); assert.match(src('windowlit-card.js'), /shadowMap\.type = THREE\.PCFShadowMap;/);
  const r = src('fn/quick-render.js'), from = r.indexOf('const modeKey = async'), at = r.indexOf('await surfacesReady(', from); assert.ok(from > 0 && at > from && at < r.indexOf('const cv = capture(', from), 'before every picture');
  const look = r.indexOf('async function wearLook'), ready = r.indexOf('await surfacesReady(', look); assert.ok(ready > look && ready < r.indexOf('function paint(', look), 'and when a look is put on');
});
test('the furniture outdoors is as at home in every picture, whatever date a picture has', async () => {
  const store = new Map(), made = {}; globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => made[n], define: (n, c) => { made[n] = c; } };
  globalThis.localStorage ??= { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.addEventListener ??= () => {}; globalThis.screen ??= { width: 1, height: 1 };
  globalThis.document ??= { addEventListener() {}, createElement: () => ({ getContext: () => null }) }; await import(W + 'windowlit-card.js'); const Card = customElements.get('windowlit-card').prototype;
  const now = new Date().getMonth() + 1, other = ((now + 5) % 12) + 1, sofa = { visible: true }, k = Object.assign(Object.create(Card), { _data: { object: [{ n: 'sofa', season: [other, other] }] }, _config: {}, _meshPerName: { sofa: [sofa] }, _drawNow() {}, _sunTime: `2026-${String(other).padStart(2, '0')}-15T12:00` });
  Object.defineProperty(k, '_hass', { value: { states: {}, config: { latitude: 59 } } }); k._seasonalApply(); assert.equal(sofa.visible, true, 'somebody looks at another day');
  k._lookPause = ''; k._seasonalApply(); assert.equal(sofa.visible, false, 'a picture'); k._lookPause = null; k._seasonalApply(); assert.equal(sofa.visible, true);
});
