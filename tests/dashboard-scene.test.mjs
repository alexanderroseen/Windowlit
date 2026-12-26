import test from 'node:test';
import assert from 'node:assert/strict';
// One slider for the scene that is on: the lamps keep their relation, the scene stays on, and a slow radio is not flooded.
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const F = '../custom_components/windowlit/www/windowlit/fn/';
const { activeScene, scaled, SceneDim, sceneHtml, ACTIVE_MS } = await import(F + 'dashboard-scene.js');
const NOW = Date.parse('2026-12-24T20:00:00Z'), ago = (m) => new Date(NOW - m * 6e4).toISOString();
const lamp = (p, a = {}) => ({ state: p ? 'on' : 'off', attributes: { supported_color_modes: ['brightness'], brightness: p ? Math.round(p * 2.55) : undefined, ...a } });
const scene = (at, ids) => ({ state: at, attributes: { entity_id: ids } });
const home = (over = {}) => ({ language: 'en', connected: true, entities: {}, states: { 'light.a': lamp(80), 'light.b': lamp(40), 'light.c': lamp(40), 'light.d': lamp(0), 'light.p': { state: 'on', attributes: { supported_color_modes: ['onoff'] } },
  'scene.cosy': scene(ago(30), ['light.a', 'light.b', 'light.c', 'light.d', 'light.p', 'switch.x']), 'scene.day': scene(ago(600), ['light.a', 'light.d']), ...over } });
const LIST = [{ entity: 'scene.day', name: 'Day' }, { entity: 'scene.cosy', name: 'Cosy' }];

test('the scene that was run last is the one that is on', () => {
  const x = activeScene(home(), LIST, NOW); assert.equal(x.name, 'Cosy'); assert.equal(x.on, 4); assert.deepEqual(x.dim, ['light.a', 'light.b', 'light.c']); assert.equal(x.level, 80);
  assert.equal(activeScene(home({ 'scene.day': scene(ago(1), ['light.a']) }), LIST, NOW).name, 'Day');
});
test('a scene an automation runs later does not take the place of the one with a button, and lamps belong to the scene that set them last', () => {
  const yard = home({ 'light.y': lamp(100), 'scene.yard': scene(ago(5), ['light.y', 'light.b']) }), all = [...LIST, { entity: 'scene.yard', name: 'Yard' }];
  assert.equal(activeScene(yard, all, NOW).name, 'Yard'); const x = activeScene(yard, all, NOW, ['scene.cosy']); assert.equal(x.name, 'Cosy'); assert.deepEqual(x.dim, ['light.a', 'light.c'], 'b was set by the newer one');
  const most = home({ 'scene.yard': scene(ago(5), ['light.a', 'light.b', 'light.c', 'light.p']) }); assert.equal(activeScene(most, all, NOW, ['scene.cosy']).name, 'Yard', 'most of the lamps have a newer scene');
});
test('none is on: never run, too long ago, or every lamp of it is off', () => {
  assert.equal(activeScene(home({ 'scene.cosy': scene('unknown', ['light.a']), 'scene.day': scene('unavailable', ['light.a']) }), LIST, NOW), null);
  assert.equal(activeScene(home(), LIST, NOW + ACTIVE_MS), null); assert.equal(activeScene(home({ 'light.a': lamp(0), 'light.b': lamp(0), 'light.c': lamp(0), 'light.p': { state: 'off', attributes: {} } }), LIST, NOW), null);
  assert.equal(sceneHtml(home(), { x: null }), '');
});
test('the lamps keep their relation, and none goes out', () => {
  assert.deepEqual([...scaled(new Map([['a', 80], ['b', 40], ['c', 40]]), 40)], [[40, ['a']], [20, ['b', 'c']]]); assert.deepEqual([...scaled(new Map([['a', 80], ['b', 2]]), 1).keys()], [1]);
  assert.deepEqual([...scaled(new Map([['a', 50], ['b', 25]]), 100)], [[100, ['a']], [50, ['b']]]);
});

function screen(c, h = home()) {
  c.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW }); const o = { h, calls: [], said: [], left: [], lost: false, answer: true, fail: false };
  const call = async (d, s, data, target) => { o.calls.push([data.brightness_pct, target.entity_id]); if (o.fail) throw new Error('nope'); if (o.answer) for (const e of target.entity_id) o.h = { ...o.h, states: { ...o.h.states, [e]: lamp(data.brightness_pct) } }; o.h.callService = call; };
  h.callService = call; o.S = new SceneDim({ hass: () => o.h, lost: () => o.lost, say: (x) => o.said.push(x), redraw: () => o.read(), before: (ids) => o.left.push(ids) }); o.read = () => o.S.read(o.h, LIST); o.read(); o.done = async (v) => { o.S.dim(v, true); for (let i = 0; i < 9; i++) await Promise.resolve(); o.read(); }; return o;
}
test('nothing is sent while the finger is down; lamps with the same value share a message; the scene is still on', async (c) => {
  const o = screen(c); o.S.hold(true); for (let v = 80; v >= 40; v--) { o.S.dim(v); c.mock.timers.tick(30); } assert.equal(o.calls.length, 0); assert.equal(o.S.level(), 40); o.S.held = false; await o.done(40);
  assert.deepEqual(o.calls, [[40, ['light.a']], [20, ['light.b', 'light.c']]]); assert.equal(o.S.d, null, 'the lamps have answered'); assert.equal(o.S.x.name, 'Cosy'); assert.equal(o.S.level(), 40); assert.deepEqual(o.left, [['light.a', 'light.b', 'light.c']]);
});
test('down to the lowest and up again gives the scene back as it was', async (c) => {
  const o = screen(c); await o.done(1); assert.equal(o.S.level(), 1); await o.done(80); assert.deepEqual(o.calls.slice(1), [[80, ['light.a']], [40, ['light.b', 'light.c']]]);
});
test('a lamp changed by hand in between counts as it is now', async (c) => {
  const o = screen(c); await o.done(40); o.h = { ...o.h, states: { ...o.h.states, 'light.b': lamp(40) } }; o.read(); o.calls.length = 0; await o.done(20); assert.deepEqual(o.calls, [[20, ['light.a', 'light.b']], [10, ['light.c']]]);
});
test('an arrow key held down ends in one message', async (c) => {
  const o = screen(c); for (let v = 79; v > 59; v--) { o.S.dim(v); c.mock.timers.tick(33); } assert.equal(o.calls.length, 0); c.mock.timers.tick(600); for (let i = 0; i < 9; i++) await Promise.resolve(); assert.deepEqual(o.calls[0], [60, ['light.a']]); assert.equal(o.calls.length, 2);
});
test('lamps that never answer, a refusal and a lost contact are said, and the slider goes back', async (c) => {
  const o = screen(c); o.answer = false; await o.done(20); assert.equal(o.S.level(), 20); c.mock.timers.tick(8100); assert.equal(o.S.level(), 80); assert.match(o.said.at(-1), /Cosy did not answer/);
  o.fail = true; await o.done(30); assert.match(o.said.at(-1), /Could not change Cosy: nope/); assert.equal(o.S.level(), 80); o.lost = true; const n = o.calls.length; await o.done(10); assert.equal(o.calls.length, n); assert.match(o.said.at(-1), /No connection/);
});
test('names cannot become markup, and the slider has a name and a value for a screen reader', () => {
  const h = home(), S = new SceneDim({ hass: () => h }, () => NOW); S.read(h, [{ entity: 'scene.cosy', name: '<img>' }]); const html = sceneHtml(h, S); assert.ok(!html.includes('<img>')); assert.match(html, /aria-label="Brightness of the whole scene, &lt;img&gt;"/); assert.match(html, /aria-valuetext="80 %"/);
});
