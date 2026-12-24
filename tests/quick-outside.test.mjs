import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), head: { append() {} }, addEventListener() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { outsideLamps, outsideLayers, outsideDots, MOST } = await import(W + 'quick-outside.js'), { deckMap, deckNear, tally } = await import(W + 'light-map.js');
const proj = (x, y, z) => [x / 10, z / 10], S = (o) => ({ states: Object.fromEntries(Object.entries(o).map(([e, b]) => [e, { state: b ? 'on' : 'off', attributes: { brightness: b } }])) });

test('the lamps outside that shine in the picture are found, the ones beyond its edge and the ones of a room are not', () => {
  const d = { outdoorLamps: [{ ent: ['light.deck'], p: [[1, 0, 1], [2, 0, 1], [3, 0, 1]] }, { ent: ['light.gate'], p: [[40, 0, 1]] }, { ent: ['light.kitchen'], p: [[5, 0, 5]] }, { ent: ['light.deck'], p: [[4, 0, 1]] }] };
  const l = outsideLamps(d, [{ light: ['light.group'] }], proj, { 'light.group': { attributes: { entity_id: ['light.kitchen'] } } });
  assert.deepEqual(l.map((x) => x.light), [['light.deck']]); assert.ok([0.2, 0.3].includes(l[0].at[0]), 'the dot stands on a lamp');
  assert.deepEqual(outsideLamps({}, [], proj), []);
  assert.equal(outsideLamps({ outdoorLamps: Array.from({ length: 60 }, (_, i) => ({ ent: ['light.' + i], p: [[1, 0, 1]] })) }, [], proj).length, MOST);
});
test('only lit lamps give light, in at most one picture for each step of brightness', () => {
  const list = [{ light: ['light.a'], mask: 'a.png' }, { light: ['light.b'], mask: 'b.png' }, { light: ['light.c'], mask: 'c.png' }, { light: ['light.d'], mask: 'd.png' }], url = (m) => '/x/' + m;
  assert.deepEqual(outsideLayers(S({ 'light.a': 0 }), list, url), []); assert.deepEqual(outsideLayers(S({}), undefined, url), []);
  const l = outsideLayers(S({ 'light.a': 255, 'light.b': 250, 'light.c': 30, 'light.d': 0 }), list, url);
  assert.equal(l.length, 2); assert.ok(l[0][1] < l[1][1]); assert.match(l[0][2], /c\.png/); assert.match(l[1][2], /a\.png.*b\.png/); assert.ok(!l.some((x) => /d\.png/.test(x[2])));
});
test('the lamps outside have dots of their own', () => {
  assert.deepEqual(outsideDots([{ light: ['light.a'], at: [0.1, 0.2] }])[0].lamps, [{ entity: 'light.a', xy: [0.1, 0.2] }]); assert.deepEqual(outsideDots(undefined), []);
});

test('the plan has the same dots outside as the section: no name, no floor to tap and no room to open', async () => {
  const VY = await import(W + 'sk-vy.js'), SK = await import(W + 'quick-dots.js'); globalThis.getComputedStyle ??= () => ({ fontSize: '16px' }); document.documentElement ??= {};
  const b = { clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => ({ left: 0, top: 0 }), querySelectorAll: () => [] }, h = { states: { 'light.a': { state: 'on', attributes: {} }, 'light.b': { state: 'off', attributes: {} } } };
  const out = outsideDots([{ light: ['light.a'], at: [0.1, 0.2] }, { light: ['light.b'], at: [0.9, 0.2] }]), L = { room: [] }, ent = (s) => [...s.matchAll(/data-e="([^"]+)"/g)].map((m) => m[1]);
  const far = VY.layer(h, L, b, 1, null, 'landscape', out), near = VY.layer(h, L, b, 2, null, 'landscape', out);
  assert.deepEqual(ent(far), ['light.a'], 'only the lit ones before zoom'); assert.deepEqual(ent(near), ['light.a', 'light.b']); assert.deepEqual(ent(SK.dots(h, out)), ent(near), 'the same lamps in both views');
  assert.ok(!/class="lbl"/.test(near) && !/<polygon/.test(near)); assert.match(near, /cx="80" cy="120"/); assert.deepEqual(ent(VY.layer(h, L, b, 2, null, 'landscape')), []);
});

const quad = (n, x0, z0, x1, z1, y) => ({ n, d: [{ m: 'wood', p: [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1].map((v) => v * 100), i: [0, 1, 2, 0, 2, 3] }] });
const K = { x0: 0, z0: 0, step: 0.5, nx: 20, nz: 20 }, at = (a, x, z) => a[Math.floor(z / 0.5) * 20 + Math.floor(x / 0.5)];
test('a deck is a floor for the light outside, a table on it is not', () => {
  const top = deckMap({ object: [quad('deck', 0, 0, 5, 5, 0.4), quad('table', 1, 1, 2, 2, 1.0)] }, K, 0);
  assert.ok(Math.abs(at(top, 1.5, 1.5) - 0.4) < 1e-6); assert.equal(at(top, 8, 8), 0); assert.equal(deckMap({ object: [quad('table', 1, 1, 2, 2, 1)] }, K, 0), null);
  assert.ok(Math.abs(deckNear({ ...K, top }, 5.6, 2, 1) - 0.4) < 1e-6); assert.equal(deckNear({ ...K, top }, 9, 9, 1), 0); assert.equal(deckNear(K, 1, 1, 1), 0);
});
test('a lamp at the edge of a deck lights the whole deck near it, although the deck stands above the ground, and its light stays warm', () => {
  const top = deckMap({ object: [quad('deck', 0, 0, 5, 10, 0.4)] }, K, 0), occ = Float32Array.from(top), light = [{ outdoor: true, f: 3, rad: 7, c: [1, 0.6, 0.3], p: [[4.9, 0.6, 5]] }];
  const run = (o) => tally({ maps: [{ id: 'outdoor', ...K, y: 0, except: [], occ, ...o }], light })[0].image, w = run({ top }), was = run({}), px = (im, x) => [0, 1, 2].map((i) => im[(10 * 20 + Math.floor(x / 0.5)) * 4 + i]);
  assert.ok(px(w, 2.7)[0] > 3 * Math.max(1, px(was, 2.7)[0]), `${px(w, 2.7)} against ${px(was, 2.7)}`); assert.ok(px(w, 6)[0] > 0, 'the ground beside it too');
  const [r, g, b] = px(w, 4.2); assert.ok(g / r > 0.7 && b / r > 0.45, `${[r, g, b]}`);
});
