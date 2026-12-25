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
});
const CROWN = [33480, 672821.22];   // from the tree before its corners were shared
test('the corners of a crown that are counted once end up where they were', () => {
  const g = treeGeo(THREE, 'maple', 7, 2.1, 38, 1).lov, p = g.attributes.position, n = g.attributes.normal; let sum = 0; for (let i = 0; i < p.array.length; i++) sum += p.array[i] * (i % 7 + 1) + n.array[i] * (i % 5 + 1);
  assert.deepEqual([p.count, Math.round(sum * 100) / 100], CROWN);
});
