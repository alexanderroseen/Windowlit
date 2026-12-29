import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), head: { append() {} }, addEventListener() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { outsideLamps, outsideLayers, outsideDots, MOST } = await import(W + 'quick-outside.js'), { deckMap, deckNear, deckSheet, tally } = await import(W + 'light-map.js');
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
  assert.deepEqual(ent(far).sort(), ['light.a', 'light.b'], 'every lamp has a dot, lit or not'); assert.deepEqual(ent(near).sort(), ['light.a', 'light.b']); assert.deepEqual(ent(SK.dots(h, out)).sort(), ent(near).sort(), 'the same lamps in both views');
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
test('a deck has a sheet of light as fine as a room, on the lines of the coarse one, and only near a lamp', () => {
  const k = { x0: -20, z0: -20, step: 0.25, nx: 200, nz: 160, y: 0, top: new Float32Array(200 * 160) }, deck = (x0, z0, x1, z1) => { for (let j = 0; j < k.nz; j++) for (let i = 0; i < k.nx; i++) { const x = k.x0 + (i + 0.5) * k.step, z = k.z0 + (j + 0.5) * k.step; if (x > x0 && x < x1 && z > z0 && z < z1) k.top[j * k.nx + i] = 0.3; } };
  deck(0, 0, 8, 4); deck(20, 10, 26, 14);   // the second belongs to a neighbour: no lamp there
  const f = deckSheet(k, [[1, 0.3, 1], [7, 0.3, 3]]); assert.ok(f.step <= 0.125 + 1e-9 && f.step >= 0.1 - 1e-9, String(f.step));
  assert.deepEqual([f.x0, f.z0, f.x0 + f.nx * f.step, f.z0 + f.nz * f.step].map((v) => Math.round(v * 100) / 100), [-2, -2, 10, 6], 'past the squares of the coarse sheet that the deck lifts (light-seam.test.mjs)');
  assert.equal(deckSheet(k, [[-15, 1, -15]]), null, 'no deck near'); assert.equal(deckSheet({ ...k, top: null }, [[1, 1, 1]]), null); assert.equal(deckSheet(k, []), null);
  assert.equal(deckSheet({ ...k, step: 0.1 }, [[1, 1, 1]]), null, 'the plot is fine enough already');
  const L = [{ outdoor: true, f: 1, rad: 7, c: [1, 0.7, 0.4], p: [[4, 0.6, 2]] }], [c, d] = tally({ maps: [{ ...k, id: 'outdoor' }, { ...f, id: 'deck', top: new Float32Array(f.nx * f.nz).fill(0.3) }], light: L }), at = (m, r, x, z) => r.image[(Math.floor((z - m.z0) / m.step) * m.nx + Math.floor((x - m.x0) / m.step)) * 4];
  for (const [x, z] of [[2.1, 2.1], [6, 3], [0.6, 0.6]]) assert.ok(Math.abs(at(k, c, x, z) - at(f, d, x, z)) < 14, `as bright as before at ${x}, ${z}`);
});
test('a saved picture has the same moon whatever hour it is drawn', async () => {
  const { light, pictureMoon } = await import(W + 'astro.js'), THREE = await import(W + '../three.module.min.js'), real = Date.now;
  const lit = (t, extra) => { Date.now = () => t; try { const k = { _hass: { states: {}, config: { latitude: 65, longitude: 25 } }, _moon: new THREE.DirectionalLight(), _sun: new THREE.DirectionalLight(), _sunDirection: (e, a) => new THREE.Vector3(Math.sin(a / 57.3), Math.sin(e / 57.3), -Math.cos(a / 57.3)), _displayMode: 1, ...extra }; k._sun.intensity = 0; light(k, 0); return [k._moon.intensity, k._sun.intensity, ...k._sun.position.toArray(), k._sun.color.getHex()].map((v) => Math.round(v * 1000)); } finally { Date.now = real; } };
  const from = pictureMoon({ pos: [10, 44, 36], goal: [10, 0, 0] }), a = Date.UTC(2026, 11, 24, 15), b = Date.UTC(2026, 11, 24, 23);
  assert.ok(from.z > 0.7 && from.y > 0.2 && from.y < 0.5, 'low, from where one looks');
  assert.deepEqual(lit(a, { _pictureMoon: from }), lit(b, { _pictureMoon: from, _cloud: 1 })); assert.notDeepEqual(lit(a), lit(b), 'the live view has the real one');
});

test('light up a wall ends at the roof over it, a strip round a corner shines along itself, and what stands on a worktop is not put away with the walls', async () => {
  const { roofAbove, strips, alongStrips } = await import(W + 'lamps3d.js'), { highOnWalls } = await import(W + 'wall-items.js'), THREE = await import(W + '../three.module.min.js');
  const slab = (n, x0, y0, z0, x1, y1, z1) => ({ n, d: [{ m: 'a', p: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]].flat().map((v) => v * 100), i: [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 1, 1, 4, 5] }] });
  const d = { object: [slab('veranda_tak', 0, 2.4, 0, 3, 2.6, 2), slab('roof_k1_0', -9, 4, -9, 9, 4.2, 9), slab('fm_ientretakspot1', 0, 2, 0, 3, 2.1, 2)] };
  assert.equal(roofAbove(d, 1, 1.8, 1), 2.4); assert.equal(roofAbove(d, 5, 1.8, 1), 4); assert.equal(roofAbove(d, 50, 1.8, 1), Infinity);
  const b = [slab('a', 0, 0.16, 0, 5, 0.17, 0.012), slab('b', 4.988, 0.16, -1.2, 5, 0.17, 0.012)], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.flatMap((o) => o.d[0].i.flatMap((q) => o.d[0].p.slice(q * 3, q * 3 + 3).map((v) => v / 100))), 3)); g.computeBoundingBox();
  const S = strips(g.attributes.position, null, g.boundingBox); assert.equal(S.length, 2); assert.deepEqual(S.map((s) => Math.round(s.len * 100) / 100).sort(), [1.21, 5]);
  const P = alongStrips(S, 2.5, 0.165, -0.594); assert.ok(P.length >= 24 && P.every(([x, , z]) => Math.abs(z - 0.006) < 0.02 || Math.abs(x - 4.994) < 0.02), 'never out on the floor between them');
  const home = (y) => ({ ceilHeight: 2.4, object: [slab('bench', 0, 0, 0, 0.6, 0.92, 0.6), { ...slab('fm_dry', 0, y, 0, 0.6, 2.3, 0.6), wall: true }] }), rooms = [{ box: [0, 0, 4, 4] }];
  assert.equal(highOnWalls(home(0.92), rooms).size, 0); assert.ok(highOnWalls(home(1.4), rooms).has('fm_dry'), 'one that hangs is still put away');
});
test('a string of small lamps is told apart from a single one, so that its mask can be sharper', () => {
  const l = outsideLamps({ outdoorLamps: [{ ent: ['light.deck'], p: Array.from({ length: 9 }, (_, i) => [i, 0, 1]) }, { ent: ['light.wall'], p: [[5, 0, 5]] }] }, [], proj);
  assert.deepEqual(l.map((x) => [x.light[0], x.points]), [['light.deck', 9], ['light.wall', 1]]);
});
test('the narrow step along a deck is lit too, a shelf as small is not a floor, and a lamp in the edge leaves the lawn dark', () => {
  const top = deckMap({ object: [quad('dack_altan', 0, 0, 5, 5, 0.4), quad('dack_altan_steg_n', 1, 5, 3, 6.2, 0.2), quad('shelf', 8, 8, 9, 9, 0.5)] }, K, 0);
  assert.ok(Math.abs(at(top, 2, 5.7) - 0.2) < 1e-6); assert.equal(at(top, 8.5, 8.5), 0);
  const im = tally({ maps: [{ id: 'outdoor', ...K, y: 0, except: [], top }], light: [{ outdoor: true, f: 1, rad: 7, c: [1, 0.7, 0.4], p: [[2.2, 0.3, 5.7]] }] })[0].image, red = (x, z) => im[(Math.floor(z / 0.5) * 20 + Math.floor(x / 0.5)) * 4];
  assert.ok(red(2.2, 5.7) > 3 * Math.max(1, red(2.2, 6.7)), `${red(2.2, 5.7)} on the step, ${red(2.2, 6.7)} on the lawn`);
});

test('a lamp that is drawn but listed nowhere is switched off for the pictures, and shines on the plot only when it stands outside', async () => {
  const { looseLamps } = await import(W + 'quick-outside.js');
  const l = looseLamps(['light.bush', 'light.bush', 'light.deck', 'light.attic', 'light.nowhere', 'sensor.x'], ['light.deck'], { 'light.bush': [6, 1, 9], 'light.attic': [2, 3, 2] }, [[0, 0, 4, 4]]);
  assert.deepEqual(l.all, ['light.bush', 'light.attic', 'light.nowhere']); assert.deepEqual(l.outside, [{ ent: ['light.bush'], p: [[6, 1, 9]] }]);
});
