import test from 'node:test';
import assert from 'node:assert/strict';
const W = '../custom_components/windowlit/www/windowlit/';
globalThis.self ??= globalThis;
const { LoadCalm } = await import(W + 'fn/load-calm.js'), THREE = await import(W + 'three.module.min.js'), { treeGeo } = await import(W + 'fn/tree-shapes.js');

function card(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const s = { now: 0, asked: 0, given: [] }, k = { _drawNow() { s.asked++; }, set hass(h) { if (this._calm.later(h)) return; this._hassLive = h; s.given.push(h); } };
  k._calm = new LoadCalm(k, () => s.now); s.go = (ms) => { for (let i = 0; i < ms; i += 10) { s.now += 10; t.mock.timers.tick(10); } }; return { k, s, c: k._calm };
}
test('while the house loads a picture is followed by a pause of four pictures, and what was asked for meanwhile is drawn once', (t) => {
  const { s, c } = card(t); assert.equal(c.hold(), false, 'the first picture at once');
  s.now = 60; c.drawn(0); assert.equal(c.hold(), true); assert.equal(c.hold(), true); s.go(230); assert.equal(s.asked, 0); s.go(20); assert.equal(s.asked, 1); assert.equal(c.hold(), false);
  const from = s.now; s.now += 2000; c.drawn(from); assert.equal(c.hold(), true); s.go(1000); assert.equal(s.asked, 2, 'never more than a second');
});
test('whoever turns the house gets every picture, also while it glides to a stop', (t) => {
  const { k, s, c } = card(t); s.now = 500; c.drawn(0); k._touch = true; assert.equal(c.hold(), false); k._touch = false; c.drawn(0); s.go(1000); assert.equal(c.hold(), false); s.go(600); c.drawn(s.now - 100); assert.equal(c.hold(), true);
  k._cctv = {}; assert.equal(c.hold(), false, 'a flight is not chopped up');
});
test('the states come in bunches, the newest wins, and asking again with the old ones does not lose the new', (t) => {
  const { k, s, c } = card(t), h = [0, 1, 2, 3].map((n) => ({ n })); k.hass = h[0]; k.hass = h[1]; k.hass = h[2]; assert.deepEqual(s.given, [h[0]]);
  k.hass = k._hassLive; s.go(1200); assert.deepEqual(s.given, [h[0], h[2]]);
  k.hass = h[3]; c.end(); assert.deepEqual(s.given, [h[0], h[2], h[3]], 'nothing is left behind when the load is over'); k.hass = h[1]; k.hass = h[2]; assert.equal(s.given.length, 5, 'then every state at once');
});
test('a load that never ends is not held back for ever, and a card that was stopped does nothing more', (t) => {
  const { k, s, c } = card(t); s.now = 60001; c.drawn(59000); assert.equal(c.hold(), false); assert.equal(c.later({}), false);
  const b = card.length && new LoadCalm(k, () => s.now); k._calm = b; b.drawn(s.now - 100); b.hold(); b.later({}); b.later({}); b.stop(); s.go(3000); assert.equal(s.asked, 0); assert.equal(s.given.length, 0);
});
test('new surfaces are shown to the graphics card before they are drawn, unseen ones are left alone, and it is not waited for longer than three seconds', (t) => {
  const { k, s, c } = card(t), known = new Map(), scen = new THREE.Scene(), part = (o = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(o)); scen.add(m); return m; };
  const a = part(), hidden = part({ visible: false }), away = part(); away.visible = false; let ready = false, asked = [];
  k._scen = scen; k._cam = {}; k._renderer = { properties: { get: (m) => known.get(m) || {} }, compile(some, cam, at) { assert.equal(at, scen); const l = new Set(); some.traverse((o) => { asked.push(o); l.add(o.material); known.set(o.material, { currentProgram: { isReady: () => ready } }); }); return l; } };
  assert.equal(c.prepare(), true); assert.deepEqual(asked, [a]); assert.ok(!asked.includes(hidden)); assert.equal(c.hold(), true); s.go(300); assert.equal(s.asked, 0);
  ready = true; s.go(40); assert.equal(s.asked, 1); assert.equal(c.hold(), false); assert.equal(c.prepare(), false, 'now it is drawn'); assert.equal(c.prepare(), false, 'nothing new');
  part(); ready = false; assert.equal(c.prepare(), true); s.go(3100); assert.equal(s.asked, 2);
  part(); k._renderer.compile = () => { throw new Error('lost'); }; assert.equal(c.prepare(), false, 'drawn as before'); k._composer = {}; assert.equal(c.prepare(), false);
  let into = 'screen', saw; Object.assign(k._renderer, { getRenderTarget: () => into, setRenderTarget: (x) => { into = x; }, compile: () => { saw = into; return []; } }); k._composer = { readBuffer: 'effects' }; assert.equal(c.prepare(), true, 'prepared for the picture of the effects'); assert.equal(saw, 'effects'); assert.equal(into, 'screen');
});
const CROWN = [8949, 174782.76];   // drawn in to the width and the height of the tree 2026-12-27, before that [8859, 176676.41]: the lighter crown: 80 or 20 faces a clump instead of 180, and none that is hidden inside another. Until 2026-12-25 it was [33480, 672821.22]
test('the corners of a crown that are counted once end up where they were', () => {
  const g = treeGeo(THREE, 'maple', 7, 2.1, 38, 1).lov, p = g.attributes.position, n = g.attributes.normal; let sum = 0; for (let i = 0; i < p.array.length; i++) sum += p.array[i] * (i % 7 + 1) + n.array[i] * (i % 5 + 1);
  assert.deepEqual([p.count, Math.round(sum * 100) / 100], CROWN);
});

/* The garden's own trees: light crowns, forms that are shared, and a catalogue that is not touched by it. */
globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { default: trees } = await import(W + 'fn/trees.js'), shapes = await import(W + 'fn/tree-shapes.js'), plants = await import(W + 'fn/garden-plants.js');
const faces = (g) => g.attributes.position.count / 3, LEAFY = ['birch', 'rowan', 'maple', 'young', 'deciduous'];
function garden(tree, over = {}) {
  const k = { _data: { tree, object: [], mark: { level: 0 } }, _level: { shadows: false }, _q: 'high', _meshPerName: {}, _pickGoal: [], _scen: new THREE.Scene(), _seasonMonth: () => 7, _displayMode: 0, _drawNow() {}, ...over };
  const T = Object.assign(Object.create(trees), { k, f: shapes, plants }); T.build(); T.instant(); return { k, T, groups: T.grp.children };
}
const row = (n, species, height, more = {}) => Array.from({ length: n }, (_, i) => ({ n: i, species, height, x: i * 4, z: 0, y: 0, ...more }));
const crownOf = (tg) => tg.children[1].geometry;
test('a crown has at most 3 000 faces, on Low half of that, whatever the tree and its size', () => {
  for (const type of LEAFY) for (const [h, r] of [[2, 0.8], [7, 2.1], [12, 6]]) for (let seed = 0; seed < 8; seed++) {
    const g = treeGeo(THREE, type, h, r, seed * 7, 1).lov, low = treeGeo(THREE, type, h, r, seed * 7, 1, true).lov, name = `${type} ${h} m, seed ${seed}`;
    assert.ok(faces(g) <= 3000 && faces(g) > 1200, `${name}: ${faces(g)}`); assert.ok(faces(low) <= 1500 && faces(low) > 300, `${name} on Low: ${faces(low)}`);
    for (const k of ['x', 'y', 'z']) assert.ok(Math.abs(low.boundingBox.max[k] - g.boundingBox.max[k]) < 0.12 * h, `${name} on Low is as large`);
  }
});
test('Low has the same trunk and the same bare branches', () => {
  for (const type of LEAFY) { const [a, b] = [false, true].map((low) => treeGeo(THREE, type, 7, 2.1, 38, 1, low)); for (const part of ['trunk', 'twig']) assert.deepEqual(b[part].attributes.position.array, a[part].attributes.position.array, `${type} ${part}`); assert.ok(a.twig.attributes.position.count > 100); }
  const [low, high] = ['low', 'high'].map((_q) => garden(row(1, 'maple', 8), { _q }).groups[0]); assert.ok(faces(crownOf(low)) < faces(crownOf(high)) / 2);
});
test('what is left out of a crown cannot be seen: every line from outside meets a face there at the same place or closer', () => {
  const g = treeGeo(THREE, 'maple', 8, 3.4, 59, 1).lov, m = new THREE.Mesh(g, new THREE.MeshBasicMaterial()), back = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.BackSide })), ray = new THREE.Raycaster(), c = g.boundingBox.getCenter(new THREE.Vector3()); let hits = 0, holes = 0;
  for (let i = 0; i < 400; i++) {   // through a hole one would see the inside of the crown first
    const y = 1 - 2 * (i + 0.5) / 400, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q), to = c.clone().add(new THREE.Vector3(Math.sin(i * 7), Math.sin(i * 3), Math.cos(i * 5)));
    ray.set(to.clone().addScaledVector(d, 30), d.clone().negate()); const front = ray.intersectObject(m)[0], inner = ray.intersectObject(back)[0]; if (!front && !inner) continue;
    hits++; if (!front || (inner && inner.distance < front.distance - 1e-6)) holes++;
  }
  assert.ok(hits > 300); assert.ok(holes <= hits * 0.005, `${holes} holes in ${hits}`);
});
test('trees of one kind and about one size share three forms, each as tall as it is, and other trees have their own', () => {
  const list = row(9, 'birch', 7).map((t, i) => ({ ...t, height: 6.6 + i * 0.1 })), { T, groups } = garden([...list, { n: 9, species: 'birch', height: 12, x: 0, z: 9 }, { n: 10, species: 'rowan', height: 7, x: 9, z: 9 }]);
  assert.equal(new Set(groups.slice(0, 9).map(crownOf)).size, 3); assert.equal(new Set(groups.map(crownOf)).size, 5); assert.equal(new Set(groups.map((g) => g.children[1])).size, 11, 'but every tree is there by itself');
  list.forEach((t, i) => { const f = T.forms.birch.find((x) => x.geo.lov === crownOf(groups[i])); assert.ok(Math.abs(f.h * groups[i].scale.y - t.height) < 1e-9); assert.ok(Math.abs(f.r * groups[i].scale.x - shapes.crownRadius('birch', t.height)) < 1e-9); });
  assert.deepEqual(groups.slice(0, 3).map((g) => g.scale.toArray()), [[1, 1, 1], [1, 1, 1], [1, 1, 1]], 'a garden with a few trees looks as it did');
});
test('trees that share a form are moved, hidden and tapped one by one, and change with the seasons', () => {
  let month = 7; const { k, T, groups } = garden(row(6, 'rowan', 7), { _seasonMonth: () => month, _cam: { position: new THREE.Vector3(0, 6, 40) }, _displayMode: 1 });
  assert.ok(crownOf(groups[0]) === crownOf(groups[3])); assert.equal(k._pickGoal.length, 12);
  T.housePkt = [[0, 2.5, -10]]; T.cctvS = null; T.obscures(); assert.deepEqual([groups[0].visible, groups[3].visible], [false, true]);
  groups[3].position.x = -30; assert.equal(groups[0].position.x, 0);
  for (const [m, leaves] of [[7, true], [10, true], [1, false]]) { month = m; T.instant(); for (const g of groups) assert.deepEqual([g.children[1].visible, g.children[2].visible], [leaves, !leaves], `month ${m}`); }
  T.stop(); assert.equal(k._pickGoal.length, 0); assert.equal(k._scen.children.length, 0);
});
const DRAWN = 'oak beech ash elm linden birdCherry cherryTree appleTree pearTree plumTree crabApple juniper yew deciduous'.split(' ');
test('the other species are drawn as in the catalogue: one mesh, at most 3 000 faces, as high as the tree and with its foot in place, every month and with snow', () => {
  let month = 7; for (const species of DRAWN) for (const height of [3, 9]) {
    const { k, T, groups: [g] } = garden(row(1, species, height), { _seasonMonth: () => month }), [m] = g.children; assert.equal(g.children.length, 1); assert.deepEqual(k._pickGoal, [m]); assert.ok(m.name === 'trad_0_form');
    for (month = 1; month <= 12; month++) for (const snow of [false, true]) {
      k._snow_on = snow; T.instant(); const name = `${species} ${height} m, month ${month}, snow ${snow}`, geo = m.geometry, c = geo.attributes.color; geo.computeBoundingBox(); const { min, max } = geo.boundingBox;
      assert.ok(faces(geo) <= 3000 && faces(geo) > 100, `${name}: ${faces(geo)}`); assert.ok([...c.array].every((v) => v >= 0 && v <= 1), name); assert.ok(min.y > -0.01 && min.y < 0.05 * height && max.y < height * 1.1, name);
      if (month === 7 && !snow) { assert.ok(Math.abs(max.y - height) < 0.1 * height, `${name}: ${max.y}`); const wide = Math.max(max.x - min.x, max.z - min.z), want = shapes.crownRadius(species, height) * 2; assert.ok(wide > want * 0.8 && wide < want * 1.3, `${name}: ${wide}, not ${want}`); }
    }
    month = 7;
  }
});
test('they share forms like the others, and the shared form changes with the season for every tree that has it', () => {
  let month = 7; const { k, T, groups } = garden(row(8, 'oak', 9), { _seasonMonth: () => month }), of = () => new Set(groups.map((g) => g.children[0].geometry)), summer = of(); assert.equal(summer.size, 3);
  let gone = 0; for (const g of summer) g.addEventListener('dispose', () => gone++);
  T.instant(); assert.deepEqual(of(), summer, 'the same month draws nothing new'); month = 1; T.instant(); const winter = of(); assert.equal(winter.size, 3); assert.equal(gone, 3); assert.ok(![...winter].some((g) => summer.has(g)));
  k._snow_on = true; T.instant(); assert.ok([...of()].every((g) => !winter.has(g))); assert.equal(groups.length, 8); assert.equal(k._pickGoal.length, 8); T.stop(); assert.equal(k._pickGoal.length, 0);
});
test('a hedge of thujas is one form', () => {
  const object = Array.from({ length: 12 }, (_, i) => ({ n: `tuja_${i}_0`, d: [{ p: [i * 60, 0, 0, i * 60, i < 8 ? 180 : 150, 0] }] })), { groups } = garden([], { _data: { tree: [], object, mark: { level: 0 } } });
  assert.equal(groups.length, 12); assert.equal(new Set(groups.map(crownOf)).size, 2);
});
test('the trees of the catalogue are the same whether the card has drawn its own first or not', async () => {
  const drawn = (P) => JSON.stringify(['rowan', 'maple', 'birch', 'deciduous'].flatMap((t) => [1, 7].map((month) => P.outdoorPlant(t, 3, 3, 6, { month, snow: false })))), after = drawn(plants);
  const { mkdtemp, readFile, writeFile, rm } = await import('node:fs/promises'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), { fileURLToPath, pathToFileURL } = await import('node:url');
  const fn = new URL(W + 'fn/', import.meta.url), dir = await mkdtemp(join(tmpdir(), 'trees-'));
  try {   // garden-plants.js once more, with a tree-shapes.js that has not drawn anything
    const own = (f) => pathToFileURL(join(dir, f.replace('.js', '.mjs'))).href;
    for (const f of ['tree-shapes.js', 'garden-plants.js']) await writeFile(join(dir, f.replace('.js', '.mjs')), (await readFile(new URL(f, fn), 'utf8')).replace(/from "(\.[^"]+)"/g, (_, x) => `from "${x === './tree-shapes.js' ? own('tree-shapes.js') : new URL(x, fn).href}"`));
    const fresh = await import(own('garden-plants.js'));
    assert.ok(after.length > 1000); assert.equal(drawn(fresh), after);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('a picture that somebody waits for is drawn without a pause, and nobody waits for ever', async (t) => {
  const { k, s, c } = card(t); s.now = 60; c.drawn(0); assert.equal(c.hold(), true);
  let seen = 0; const p = c.picture().then(() => seen++); assert.equal(s.asked, 1); assert.equal(c.hold(), false, 'no pause'); await null; assert.equal(seen, 0); c.drawn(s.now); await p; assert.equal(seen, 1);
  const q = c.picture().then(() => seen++); s.go(3000); await q; assert.equal(seen, 2, 'a page in the background draws nothing'); const r = c.picture().then(() => seen++); c.stop(); await r; assert.equal(seen, 3); assert.ok(k);
});
