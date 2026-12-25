// The screensaver of a drawn home: the house fills the screen evenly, and a flat is shown open from above without ground, sky or flagpole.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../custom_components/windowlit/www/windowlit/three.module.min.js';
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL('http://localhost/');
globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), head: { append() {} } };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { autoView, selectedView, distance, houseBox, noGround, calmTone, Picture } = await import(W + 'idle-board.js');
const { onScreen } = await import(W + 'idle-free.js');
const { IdleCard } = await import(W + 'idle-card.js');
const { sunMode } = await import(W + 'idle-sky.js');
const { storeyBoxes } = await import(W + 'lamps3d.js');

const card = (data, aspect = 4 / 3, config = {}) => {
  const c = new THREE.PerspectiveCamera(40, aspect); c.position.set(0, 20, 30);
  return { _room: data.room, _data: { drawn: true, ceilHeight: 2.5, ...data }, _cam: c, _controls: { target: new THREE.Vector3() }, _config: config, _isLgh() { return this._data.type === 'apartment'; } };
};
const FLAT = { type: 'apartment', mark: { level: 0, plot: [-2, -2, 12, 9], visible: false }, room: [{ box: [0, 0, 6, 6] }, { box: [6, 0, 10, 6] }] };
const TWO = { type: 'apartment', mark: { visible: false }, room: [{ box: [0, 0, 7, 6], storey: 0, y: 0 }, { box: [0, 0, 7, 6], storey: 1, y: 2.8 }, { box: [1, 6, 5, 7.4], storey: 1, y: 2.8 }] };
const VILLA = { type: 'house', mark: { level: 0, plot: [-10, -10, 25, 20] }, room: [{ box: [0, 0, 14, 9] }, { box: [14, 1, 20, 9] }] };
const NO_PLOT = { room: VILLA.room };
const share = (k, v, a) => { const B = houseBox(k), P = onScreen(B.box, noGround(k) ? B.height - 0.8 : B.height, { m: v.m, a, e: v.e, l: distance(k, v) }, Math.tan(Math.PI / 9), k._cam.aspect); return [0, 1].map((i) => Math.max(...P.map((p) => Math.abs(p[i] - 0.5) * 2))); };

test('a drawn home is as large as its share of the screen allows, lying and standing, at every angle of the sway', () => {
  for (const [name, data] of Object.entries({ FLAT, TWO, VILLA, NO_PLOT })) for (const aspect of [4 / 3, 390 / 844, 16 / 10]) {
    const k = card(data, aspect), v = autoView(k), S = [-1, -0.5, 0, 0.5, 1].map((s) => share(k, v, v.a + (s * Math.PI) / 6));
    assert.ok(S.every(([w, h]) => w <= 0.921 && h <= 0.641), `${name} ${aspect} ${JSON.stringify(S)}`);
    assert.ok(S.some(([w, h]) => w > 0.9 || h > 0.62), `${name} ${aspect} is small ${JSON.stringify(S)}`);
  }
});
test('the distance follows the screen when the tablet is turned, and a whole lap fits too', () => {
  const k = card(VILLA), v = autoView(k), lying = distance(k, v); k._cam.aspect = 0.5; assert.ok(distance(k, v) > lying);
  const lap = card(VILLA, 4 / 3, { idle_motion: 'varv' }), u = autoView(lap);
  for (let i = 0; i < 8; i++) assert.ok(share(lap, u, u.a + (i * Math.PI) / 4).every((x) => x <= 0.921));
});
test('a house with a finished house file, a home with its plot drawn and a saved view keep their distance', () => {
  const k = card({ ...VILLA, drawn: undefined }), v = autoView(k); assert.ok(!v.fill);
  assert.ok(Math.abs(distance(k, v) - (0.86 * Math.hypot(20, 9)) / 1.2 / (Math.tan(Math.PI / 9) * (4 / 3))) < 1e-9);
  const plot = card({ ...VILLA, plotBoundary: [[-9, -9], [24, -9], [24, 19], [-9, 19]] }); assert.ok(!autoView(plot).fill); assert.equal(distance(plot, autoView(plot)), distance(k, v));
  const saved = selectedView(card(FLAT), { views: [{ a: 1, e: 0.4, f: 1, l: 9, t: [0, 0, 0] }] }); assert.ok(saved.saved && !saved.fill);
});
test('a flat is seen from above, also from the other side; a house and a flat with a plot of its own are not', () => {
  for (const d of [FLAT, TWO]) { const k = card(d); assert.ok(noGround(k)); assert.ok(autoView(k).e > 0.8); }
  assert.ok(selectedView(card(FLAT), null).e > 0.8);
  for (const d of [VILLA, NO_PLOT, { ...FLAT, mark: { plot: [0, 0, 9, 9] } }]) { const k = card(d); assert.ok(!noGround(k)); assert.ok(autoView(k).e < 0.5); }
});
test('of a flat on two levels only the floor that is shown counts', () => {
  const k = card(TWO); assert.deepEqual(houseBox(k).box, [0, 0, 7, 6]); assert.ok(autoView(k).m.y < 2.5);
  k._storey = 1; assert.deepEqual(houseBox(k).box, [0, 0, 7, 7.4]); assert.ok(autoView(k).m.y > 2.8);
});
test('light indoors lies on its own storey, and a home on one level is as before', () => {
  assert.deepEqual(storeyBoxes(card(TWO), 0), [[0, 0, 7, 6]]);
  assert.equal(storeyBoxes(card(TWO), 2.8).length, 2);
  assert.equal(storeyBoxes(card(VILLA), 0).length, 2);
});
test('no flagpole and no rain over an open flat, but over a house', () => {
  const p = Object.create(Picture.prototype); p.k = card(FLAT); p.P = [[0, 0]]; p.theFlag(); assert.equal(p.FP, undefined);
  const layer = (d) => IdleCard.prototype.layer.call({ T: { noGround }, k: card(d) }, 'weather');
  assert.equal(layer(FLAT), false); assert.equal(layer(VILLA), true);
});
test('the surface behind a flat is calm, darker at the edges and follows the hour', () => {
  const l = (c) => new THREE.Color(c).getHSL({}, THREE.SRGBColorSpace), day = calmTone('#9ccaf0', '#dcefff'), night = calmTone('#040a1e', '#14244f');
  for (const t of [day, night]) { assert.ok(l(t[0]).l > l(t[1]).l); assert.ok(l(t[0]).s <= 0.26); }
  assert.ok(l(day[0]).l <= 0.63 && l(day[0]).l > 4 * l(night[0]).l);
});
test('midnight sun and polar night give a sun arc or none, never a broken number', () => {
  const s = (state, a) => sunMode({ state, attributes: a }, Date.parse('2026-06-21T22:00:00Z'));
  assert.equal(s('below_horizon', {}), null);
  for (const a of [{}, { next_setting: '2026-07-15T21:00:00Z', next_rising: '2026-07-16T00:30:00Z' }]) { const p = s('above_horizon', a); assert.ok(p === null || (p >= 0 && p <= 1), String(p)); }
});
