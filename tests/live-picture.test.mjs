/* The house of the full picture comes alive: the 3D card is laid on the finished picture from the same place, and a screen that cannot keep up goes on with the picture. */
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './dashboard-page.mjs';
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
const { LivePicture, Stage, cameraOf, inPicture, may, oldApple } = await import('../custom_components/windowlit/www/windowlit/fn/live-picture.js');
const KEY = 'windowlit-live', saved = () => JSON.parse(store[KEY] || 'null'), later = (ms) => new Promise((r) => setTimeout(r, ms));
beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; }); const open = []; afterEach(() => { for (const l of open.splice(0)) { l.show(false); l.away(); } });

const FROM = { camera: { pos: [1, 20, 15], aspekt: 4 / 3, fov: 30 }, view: { pos: [1, 20, 15], goal: [1, 0, -2] } };
test('the camera of the picture: its goal when that is saved, else fifty degrees down from the side of the entrance', () => {
  assert.deepEqual(cameraOf(FROM, 4 / 3), { pos: [1, 20, 15], fov: 30, goal: [1, 0, -2] });
  const c = cameraOf({ camera: FROM.camera, view: { pos: [6, 40, 25], goal: [11, 0, 0.5] } }, 4 / 3), down = Math.atan2(20, 15 - c.goal[2]) * 180 / Math.PI; assert.ok(Math.abs(down - 50) < 1e-6); assert.equal(c.goal[0], 1);
  const side = cameraOf({ camera: FROM.camera }, 3 / 4, 270); assert.ok(side.goal[0] > 1 && Math.abs(side.goal[2] - 15) < 1e-6, 'seen from the left');
  for (const x of [{}, { camera: {} }, { camera: { pos: [1, 2] } }, { camera: { pos: [1, 2, NaN] } }]) assert.equal(cameraOf(x, 1), null);
});
test('a picture that was cut out of a higher canvas has a narrower lens, one out of a wider canvas the same', () => {
  const f = (a) => cameraOf({ camera: { pos: [0, 1, 0], aspekt: a, fov: 30 } }, 4 / 3).fov, half = (x) => Math.tan(x * Math.PI / 360);
  assert.ok(Math.abs(half(f(1)) - half(30) * 0.75) < 1e-9); assert.equal(f(2), 30);
});
test('signs, plants and what the weather does are not in the picture, the house is', () => {
  for (const o of [{ isSprite: true, name: '' }, { name: 'plants' }, { name: 'robots' }, { name: 'vader_sno' }, { name: 'skog_3' }]) assert.ok(!inPicture(o), o.name); for (const name of ['', 'wall_1', 'sofa', 'plantskola']) assert.ok(inPicture({ name }), name);
});
test('a failure is remembered for a week, and one start without an end is not yet a failure', () => {
  const now = 1e12, nav = {}; assert.ok(may(now, nav)); store[KEY] = JSON.stringify({ no: now - 6 * 864e5 }); assert.ok(!may(now, nav)); store[KEY] = JSON.stringify({ no: now - 8 * 864e5 }); assert.ok(may(now, nav));
  store[KEY] = JSON.stringify({ trying: now }); assert.ok(may(now, nav)); assert.deepEqual(saved(), { n: 1, at: now }); store[KEY] = JSON.stringify({ trying: now, n: 1, at: now - 8 * 864e5 }); assert.ok(may(now, nav), 'the last time was long ago'); store[KEY] = JSON.stringify({ trying: now, n: 1, at: now - 864e5 }); assert.ok(may(now, nav, true), 'it is alive in another window'); assert.equal(saved().n, 1); assert.ok(!may(now, nav)); assert.equal(saved().no, now);
  delete store[KEY]; assert.ok(!may(now, { deviceMemory: 2 })); assert.ok(!may(now, { connection: { saveData: true } }));
});

const card = (o = {}) => { const el = document.createElement('div'); return Object.assign(el, { _scen: { traverse() {} }, _data: { room: [{ id: 'hall', box: [0, 0, 4, 3] }] }, _cam: {}, _controls: {}, _displayMode: 1, _size() {}, assignView(...a) { this.view = a; }, setConfig(c) { this.c = c; }, _renderer: {} }, o); };
const libs = async () => ({ features: { weather: false }, frame: () => ({ az: 0 }), snitt(k) { k._snitt = {}; }, snittAv(k) { k._snitt = null; }, around: () => [0, 0, 1, 1], whole: () => [], cut: 1 });
const make = (k, o = {}) => { const l = new LivePicture({ libs, make: () => k, test: () => 20, start: 5, ready: 300, ...o }), b = document.createElement('div'); b.innerHTML = '<span class="aktiv"></span>'; open.push(l); l.hass({ states: {} }); l.place(b, 'left:0', FROM, 4 / 3); return { l, b }; };
const ready = async (k) => { await later(40); k.dispatchEvent({ type: 'sg-hus-klar' }); await later(700); };
test('it is laid under what is said on the picture, seen from its place, and shown when the light is right', async () => {
  const k = card(), { l, b } = make(k); await later(30); assert.equal(b.querySelector('.live'), null, 'not before somebody can see Home');
  l.show(true); await later(40); const box = b.querySelector('.live'); assert.ok(box && !box.classList.contains('on')); assert.equal(box.getAttribute('aria-hidden'), 'true'); assert.ok(saved().trying);
  await ready(k); assert.ok(l.on && box.classList.contains('on')); assert.deepEqual(k.view, [[1, 20, 15], [1, 0, -2]]); assert.equal(k._plan2d.lens(), 30); assert.equal(k._controls.enabled, false); assert.equal(k.c.features.weather, false);
  k._plan2d = null; k.dispatchEvent({ type: 'sg-hus-klar' }); assert.ok(k._plan2d instanceof Stage, 'a house that is built again is held as well');
  l.place(b, 'left:0', null, 1); assert.ok(!box.classList.contains('on') && k._visible === false, 'the plan has no counterpart'); l.away(); assert.equal(b.querySelector('.live'), null); assert.equal(saved(), null);
});
test('a slow screen, a house that never comes and a lost graphics card: the picture stays, without a word', async () => {
  for (const [o, come, lose] of [[{ test: () => 400 }, true], [{ ready: 30 }, false], [{}, true, true]]) {
    delete store[KEY]; const k = card(), { l, b } = make(k, o); l.show(true); if (come) await ready(k); else await later(150); if (lose) { assert.ok(l.on); k._glGone(); }
    assert.ok(l.never && !l.on); assert.equal(b.querySelector('.live'), null); assert.ok(saved().no); l.place(b, 'left:0', FROM, 4 / 3); await later(30); assert.equal(b.querySelector('.live'), null);
  }
});
test('the browser closes the page while the house is alive, long after it came: the second time the picture stays', async () => {
  for (const last of [false, true]) {
    const k = card(), { l } = make(k); l.show(true); await ready(k); assert.ok(l.on); assert.ok(saved().trying, 'still written while it is alive'); const left = store[KEY];
    l.away(); assert.ok(!saved()?.trying, 'left in the usual way'); assert.equal(saved()?.n, last ? 1 : undefined, 'a good start does not wipe out what happened before'); store[KEY] = left;   // the page was gone in the middle of it
  }
  const { l, b } = make(card()); l.show(true); await later(40); assert.ok(l.never); assert.equal(b.querySelector('.live'), null); assert.ok(saved().no);
});
test('left on the way, nothing is held against the screen', async () => {
  const k = card(), { l, b } = make(k); l.show(true); await later(40); l.away(); assert.equal(b.querySelector('.live'), null); assert.equal(saved(), null); assert.ok(!l.never);
});
test('to the plan and back: the same house, not drawn meanwhile, and given back when nobody comes back', async () => {
  let made = 0, drawn = 0; const k = card({ _drawNow() { drawn++; } }), { l, b } = make(k, { rest: 60, make: () => { made++; return k; } }); l.show(true); await ready(k); assert.ok(l.on);
  const box = b.querySelector('.live'); l.place(b, 'left:0', null, 4 / 3); assert.ok(!box.classList.contains('on')); assert.equal(k._visible, false);
  await later(20); l.place(b, 'left:0', FROM, 4 / 3); assert.equal(b.querySelector('.live'), box); assert.ok(box.classList.contains('on') && k._visible); assert.equal(drawn, 1); assert.equal(made, 1);
  await later(90); assert.ok(l.on, 'it is seen, so nothing takes it away'); l.place(b, 'left:0', null, 4 / 3); await later(100); assert.equal(b.querySelector('.live'), null); assert.ok(!l.on); assert.equal(saved(), null);
});
test('an old iPad is known without its memory or its version, and keeps the finished picture', () => {
  const pad = { vendor: 'Apple Computer, Inc.', maxTouchPoints: 5 }, old = { canParse() {} }, now = { canParse() {}, parse() {} };
  assert.ok(oldApple(pad, old)); assert.ok(!oldApple(pad, now)); assert.ok(!oldApple({ ...pad, maxTouchPoints: 0 }, old), 'a Mac'); assert.ok(!oldApple({ vendor: 'Google Inc.', maxTouchPoints: 5 }, old)); assert.ok(!oldApple({}, old));
  const was = URL.parse; try { URL.parse = undefined; assert.ok(!may(1e12, pad)); assert.ok(may(1e12, {})); } finally { URL.parse = was; }
});
test('the quick card builds its page anew: the house is moved into the new one, and torn down only when it is given back', async () => {
  let torn = 0; const k = card(), { l, b } = make(k, { rest: 60 }), out = () => { if (!k._rest.park(() => torn++)) torn++; }; l.show(true); await ready(k); const box = b.querySelector('.live');
  const page = () => { const n = document.createElement('div'); n.innerHTML = '<span class="aktiv"></span>'; return n; };
  box.remove(); out(); l.place(page(), 'left:0', null, 4 / 3); assert.equal(torn, 0); const b2 = page(); l.place(b2, 'left:0', FROM, 4 / 3); assert.ok(k._rest.back()); assert.equal(b2.querySelector('.live'), box); assert.ok(l.on && box.classList.contains('on'));
  await later(90); assert.ok(l.on); box.remove(); out(); await later(100); assert.equal(torn, 1, 'nobody asked for it again'); assert.ok(!l.on); assert.equal(k._rest.park(() => {}), false, 'not ours any more');
});
test('what the 3D card asks of the one that holds it, before every picture, the living house answers', async () => {
  const src = readFileSync(new URL('../custom_components/windowlit/www/windowlit/windowlit-card.js', import.meta.url), 'utf8'), asked = [...new Set([...src.matchAll(/_rest\?\.(\w+)\(/g)].map((m) => m[1]))]; assert.ok(asked.includes('draws'));
  const k = card(), { l } = make(k); l.show(true); await ready(k); assert.ok(l.on); for (const n of asked) assert.equal(typeof k._rest[n], 'function', `without ${n} every picture is an error and the house stands still`); assert.equal(k._rest.draws(), false, 'the card draws as usual');
});
