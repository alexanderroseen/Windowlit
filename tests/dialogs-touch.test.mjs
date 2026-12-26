import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

// Questions, fingers and shaders, as far as they can be tried without a browser. How it looks, how a real touch screen reports fingers
// and whether a real graphics card compiles the shaders is not tried here.
const elements = {}, W = '../custom_components/windowlit/www/windowlit/', on = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.screen ??= { width: 1280, height: 800 };
globalThis.addEventListener = (n, f) => { (on[n] ||= new Set()).add(f); }; globalThis.removeEventListener = (n, f) => { on[n]?.delete(f); };
globalThis.ResizeObserver = globalThis.IntersectionObserver = class { observe() {} disconnect() {} };
const context = { createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} };

let focused = null;
class Button extends EventTarget { constructor(i) { super(); this.dataset = { i: String(i) }; } closest() { return this; } focus() { focused = this; } }
class Dialog extends EventTarget {   // a browser's <dialog>: close() is silent when it is already closed, and its own event comes later
  open = false; attr = {}; buttons = [];
  setAttribute(k, v) { this.attr[k] = v; } getRootNode() { return root; } remove() { root.list = root.list.filter((d) => d !== this); }
  set innerHTML(x) { this.html = x; this.buttons = [...x.matchAll(/data-i="(\d+)"/g)].map((m) => new Button(m[1])); }
  querySelector(q) { return this.buttons[Number(q.match(/data-i="(\d+)"/)?.[1])]; }
  showModal() { this.open = true; } close() { if (!this.open) return; this.open = false; queueMicrotask(() => this.dispatchEvent(new Event('close'))); }
  press(i) { const e = new Event('click'); Object.defineProperty(e, 'target', { value: this.buttons[i] }); this.dispatchEvent(e); }
}
const root = { nodeType: 11, list: [], appendChild(d) { this.list.push(d); } };
globalThis.document = { hidden: false, body: root, addEventListener() {}, removeEventListener() {}, createElement: (n) => (n === 'dialog' ? new Dialog() : { getContext: () => context }) };
await import(W + 'windowlit-card.js');
const Card = elements['windowlit-card'].prototype;
const { ask, closeQuestions } = await import(W + 'fn/style.js');
const wait = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const opener = (connected = true) => (root.activeElement = { isConnected: connected, focus() { focused = this; } });

test('a dangerous question starts on Cancel, an ordinary one on Continue, and the focus goes back afterwards', async () => {
  const from = opener(), a = ask({ shadowRoot: root }, { title: 'Remove?', dangerous: true }), d = root.list[0];
  assert.equal(d.attr.role, 'alertdialog'); assert.equal(focused, d.buttons[1]);
  d.press(1); assert.equal(await a, false); assert.equal(focused, from); assert.equal(root.list.length, 0);
  const b = ask({ shadowRoot: root }, { title: 'Go on?' }), e = root.list[0]; assert.equal(focused, e.buttons[0]);
  e.press(0); assert.equal(await b, true); assert.equal(focused, from);
});

test('Escape and a card that is taken down both answer no, once, and leave no question behind', async () => {
  opener(false); const a = ask({ shadowRoot: root }, { title: 'x', dangerous: true }), esc = new Event('cancel', { cancelable: true });
  focused = null; root.list[0].dispatchEvent(esc); assert.equal(esc.defaultPrevented, true); assert.equal(await a, false); assert.equal(focused, null, 'an opener that is gone gets no focus');
  let answers = 0; const q = [1, 2].map((n) => ask({ shadowRoot: root }, { title: 'q' + n }).then((x) => { answers++; return x; }));
  closeQuestions(root); closeQuestions(root); assert.deepEqual(await Promise.all(q), [false, false]); await wait(5);
  assert.equal(answers, 2); assert.equal(root.list.length, 0);
});

function touch() {
  const c = { on: {}, style: {}, addEventListener(n, f) { (this.on[n] ||= []).push(f); }, removeEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) }, log = [], k = Object.create(Card);
  Object.defineProperty(k, 'isConnected', { value: true });
  Object.assign(k, { _canvas: c, _frame_el: {}, _size() {}, _drawNow() {}, _pressOn: () => { log.push('press'); }, _centerOn: () => log.push('double'), _hold: () => { log.push('hold'); return true; } });
  k._listen();
  const fire = (n, x = 100, y = 100, o = {}) => { for (const f of c.on['pointer' + n]) f({ clientX: x, clientY: y, isPrimary: true, button: 0, pointerType: 'touch', ...o }); };
  return { k, log, fire };
}
test('a tap is a tap, two are a double tap, and a drag or a taken-over finger is neither', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); let now = 1000; t.mock.method(performance, 'now', () => now);
  const { log, fire } = touch(), take = () => log.splice(0);
  fire('down'); now += 80; fire('up', 104, 103); assert.deepEqual(take(), ['press']);
  now += 150; fire('down'); now += 80; fire('up'); assert.deepEqual(take(), ['double']);
  now += 5000; fire('down'); fire('move', 130); fire('move', 100); now += 80; fire('up'); assert.deepEqual(take(), [], 'dragged away and back again');
  fire('down'); fire('cancel'); t.mock.timers.tick(5000); fire('up'); assert.deepEqual(take(), []);
  fire('down'); fire('down', 300, 300, { isPrimary: false }); t.mock.timers.tick(5000); now += 80; fire('up'); assert.deepEqual(take(), [], 'two fingers move the view');
  fire('down'); t.mock.timers.tick(501); now += 501; fire('up'); assert.deepEqual(take(), ['hold'], 'a held finger gives one answer');
  fire('down', 1, 1, { button: 2 }); t.mock.timers.tick(5000); fire('up'); assert.deepEqual(take(), []);
});
test('a finger that is held while the card is taken down does nothing afterwards', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { k, log, fire } = touch(); fire('down'); down(k); t.mock.timers.tick(5000); fire('up'); assert.deepEqual(log, []);
});

function down(k) { for (const n of ['_saverForget', '_slingStop', '_pointAtClose', '_undoClear']) k[n] ||= () => {}; k._stop(); }
test('a card that has left the page is not kept by the page', () => {
  const at = () => Object.values(on).reduce((n, s) => n + s.size, 0), before = at();
  for (let i = 0; i < 20; i++) { const { k } = touch(); k._followPage(); assert.ok(at() > before); down(k); }
  assert.equal(at(), before);
});

test('the features file is fetched again when it could not be fetched, more and more seldom, and at once when Home Assistant is back', async (t) => {
  t.mock.method(console, 'error', () => {}); t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const said = [], asked = []; let works = false, made = 0; const k = Object.create(Card), flush = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
  class Features { constructor() { made++; } async retrieve() {} async apply() {} update() {} haltAll() {} }
  Object.defineProperty(k, 'isConnected', { value: true });
  Object.assign(k, { _scen: { traverse() {} }, _hass: { connected: true }, _message: (x) => said.push(x), _drawNow() {}, _fnFetch: async (n) => { asked.push(n); if (!works) throw new TypeError('Failed to fetch'); return { Features }; } });
  await k._fnStart(); assert.match(said.at(-1), /Could not load the feature choices/); assert.equal(made, 0);
  t.mock.timers.tick(16e3); await flush(); assert.deepEqual(asked, [0, 1]);
  t.mock.timers.tick(16e3); await flush(); assert.equal(asked.length, 2, 'the next wait is longer');
  works = true; k._fnAgain(); await flush(); assert.equal(made, 1); assert.equal(said.at(-1), ''); assert.ok(k._fn);
  t.mock.timers.tick(10 * 60e3); await flush(); assert.equal(asked.length, 3); assert.equal(made, 1);
  down(k);
  const gone = Object.create(Card); Object.assign(gone, { _scen: { traverse() {} }, _message() {}, _fnFetch: async () => { asked.push('gone'); throw 1; } });
  await gone._fnStart(); down(gone); t.mock.timers.tick(10 * 60e3); await flush(); assert.equal(asked.filter((x) => x === 'gone').length, 1, 'not after the card was taken down');
});

test('a feature that could not be fetched is asked for under a new address the next time', async () => {
  const { Features } = await import(W + 'functions.js'), F = Object.assign(Object.create(Features.prototype), { failed: new Map() });
  await assert.rejects(F._fetch('no-such-feature')); assert.equal(F.failed.get('no-such-feature'), 1);
  F.failed.set('compass', 1); const again = await F._fetch('compass'); F.failed.clear(); const plain = await F._fetch('compass');
  assert.ok(again.default);
  // In a release with few files a second copy would be a second copy of everything in the pack: the new address is only used when the usual one cannot give it.
  if (existsSync(new URL(W + 'pack/load.js', import.meta.url))) assert.equal(again, plain); else assert.notEqual(again, plain);
  assert.equal(await F._fetch('compass'), plain);
});

// three.js changes the names of its shader pieces now and then. A replace() that finds nothing says nothing: the effect is just gone.
test('every piece of shader the card adds something to exists in the three.js that is shipped', async () => {
  const THREE = await import(W + 'three.module.min.js'), dir = new URL(W + 'fn/', import.meta.url), lib = THREE.ShaderLib;
  const used = {}; for (const f of ['floor-texture', 'idle-board', 'realism', 'see-through-walls', 'surface-texture'])
    for (const m of readFileSync(new URL(f + '.js', dir), 'utf8').matchAll(/(vertexShader|fragmentShader|\n\s*)\.replace\("#include <(\w+)>"/g)) (used[m[2]] ||= new Set()).add(f);
  assert.deepEqual(Object.keys(used).sort(), ['begin_vertex', 'clipping_planes_fragment', 'color_fragment', 'dithering_fragment', 'normal_fragment_maps', 'project_vertex', 'roughnessmap_fragment']);
  const only = { normal_fragment_maps: ['physical'], roughnessmap_fragment: ['physical'] };
  for (const [piece, files] of Object.entries(used)) for (const type of only[piece] || ['lambert', 'physical']) {
    const code = lib[type][/vertex$/.test(piece) ? 'vertexShader' : 'fragmentShader'];
    assert.equal(code.split(`#include <${piece}>`).length, 2, `${type}: ${piece} (${[...files]})`);
  }
});
test('a wall keeps its texture when the see-through walls come and go, and nothing is added twice', async () => {
  const THREE = await import(W + 'three.module.min.js'), surface = (await import(W + 'fn/surface-texture.js')).create({ _renderer: { capabilities: { getMaxAnisotropy: () => 1 } }, _textures: [] });
  const through = (await import(W + 'fn/see-through-walls.js')).default;
  const m = surface.apply('wall', new THREE.MeshLambertMaterial()), mesh = new THREE.Mesh(new THREE.BoxGeometry(), m), scen = new THREE.Scene(), wall = new THREE.Group(); mesh.name = 'w'; wall.add(mesh); scen.add(wall);
  const k = { _scen: scen, _wall: wall, _allMat: [m], _drawNow() {} }, s = Object.create(through), key0 = m.customProgramCacheKey();
  const built = (x) => { const L = THREE.ShaderLib.lambert, sh = { uniforms: {}, vertexShader: L.vertexShader, fragmentShader: L.fragmentShader }; x.onBeforeCompile(sh, {}); return sh; };
  for (let i = 0; i < 30; i++) {
    s.start({ card: k }); const sh = built(mesh.material);
    assert.ok(sh.uniforms.uSgTex && sh.uniforms.uSgTone); for (const v of ['vSgUv', 'vSgV']) { assert.equal(sh.fragmentShader.match(new RegExp('varying vec\\d ' + v + '\\b', 'g')).length, 1); assert.equal(sh.vertexShader.match(new RegExp('varying vec\\d ' + v + '\\b', 'g')).length, 1); }
    assert.notEqual(mesh.material.customProgramCacheKey(), key0); s.stop();
    assert.equal(mesh.material.customProgramCacheKey(), key0); assert.equal(k._allMat.length, 1);
  }
  const sh = built(mesh.material); assert.ok(sh.uniforms.uSgTex && !sh.uniforms.uSgTone);
});
