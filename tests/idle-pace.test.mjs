import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const W = '../custom_components/windowlit/www/windowlit/fn/';
const { IdleCard } = await import(W + 'idle-card.js');

test('while the camera sways other movements go along with its pictures, and ask for their own as soon as it stops', () => {
  const at = (o) => Object.assign(Object.create(IdleCard.prototype), { idling: true, calm: false, beat: performance.now(), ...o }).drawing();
  assert.equal(at({}), true);
  assert.equal(at({ calm: true }), false, 'standing still'); assert.equal(at({ idling: false }), false, 'awake');
  assert.equal(at({ beat: performance.now() - 400 }), false, 'a camera picture is shown, or the sway has stopped'); assert.equal(at({ beat: undefined }), false);
});
test('the light strings twinkle again when the camera stops', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { PlantStrings } = await import(W + 'plant-strings.js'); assert.ok(PlantStrings);
  let sway = true, drawn = 0; const k = { _rest: { drawing: () => sway }, _drawNow() { drawn++; }, _withoutMotion: () => false };
  const s = Object.assign(Object.create(PlantStrings.prototype), { k, batch: { uniforms: { snow: {}, seconds: {} }, lights: { visible: true } } });
  s.frame(0); for (let i = 0; i < 10; i++) t.mock.timers.tick(80); assert.equal(drawn, 0, 'the camera draws');
  sway = false; t.mock.timers.tick(80); assert.equal(drawn, 1); s.frame(1); t.mock.timers.tick(80); assert.equal(drawn, 2);
});

// SNO-HACK: each picture of the house holds the flakes up, also when they are drawn in a thread of their own
const resting = (o = {}) => { const asked = []; return { asked, rest: Object.assign(Object.create(IdleCard.prototype), { idling: true, calm: false, b: {}, phase: 0.2, jumpT: 0, laterT: 0, k: { _config: {}, _controls: {}, _cam: {}, _themeForce: null, _withoutMotion: () => false, getClientRects: () => [1] }, tv: { weatherLayers: new Map() }, p: (...a) => asked.push(a), ...o }) }; };
test('while snow or rain falls the house stands still, and the sway goes on from the same place afterwards', () => {
  const doc = globalThis.document; globalThis.document = { hidden: false };
  try {
    const { rest, asked } = resting(); let t = 1000; const go = (n) => { for (let i = 0; i < n; i++) rest.turn(t += 100); };
    assert.equal(rest.falling(), false); go(20); assert.equal(asked.length, 20, 'it sways'); const was = rest.phase;
    rest.tv.weatherLayers.set('vader_sno', {}); assert.equal(rest.falling(), true); asked.length = 0;
    go(600); assert.equal(asked.length, 0, 'a minute of snow: the camera asks for no picture'); assert.equal(rest.phase, was);
    assert.equal(rest.drawing(), true, 'water, twinkling lights and aircraft ask for none of their own either');
    rest.heldT = Date.now() - 11 * 60e3; go(5); assert.deepEqual(asked, [[false, false, false, true]], 'a little step every ten minutes, for the screen');
    rest.tv.weatherLayers.clear(); asked.length = 0; const held = rest.phase; go(1); assert.equal(rest.phase, held, 'no leap when it stops'); go(9); assert.equal(asked.length, 10); assert.ok(rest.phase > held);
  } finally { globalThis.document = doc; }
});
test('a screensaver without a picture yet gets its first one also in snow', () => {
  const doc = globalThis.document; globalThis.document = { hidden: false };
  try { const { rest, asked } = resting({ b: null }); rest.tv.weatherLayers.set('vader_sno', {}); rest.turn(1000); assert.equal(asked.length, 1); } finally { globalThis.document = doc; }
});
test('the texts that move give the house another place in snow too, without a leap in the sway', () => {
  const { rest, asked } = resting({ free: { goal: 1 } }); rest.freeAgain(); assert.equal(asked.length, 0, 'the sway takes care of it');
  rest.tv.weatherLayers.set('vader_sno', {}); rest.freeAgain(); assert.deepEqual(asked, [[false, false, true, true]]);
});

// SNO-SVANG: the house sways in snow too, drawn a little at a time
const { Parts, PARTS, TURN_MS, AHEAD_MS } = await import(W + 'idle-drift.js');
test('a picture drawn a little at a time has everything once, in the same order, whatever the room', () => {
  const thing = (id, count, o = {}) => [{ isScene: true }, { index: { count }, drawRange: { count: Infinity } }, { id, side: 2, depthTest: true, depthWrite: false }, { id, name: '', ...o }, null], list = [thing(1, 30), thing(2, 90000), thing(3, 30), thing(4, 30, { name: 'look_edge' }), thing(5, 300, { isInstancedMesh: true, count: 200 })];
  for (const room of [0.5, 3, 20, Infinity]) {
    const seen = [], r = { renderBufferDirect(c, s, g, m, o) { seen.push([o.id, m.depthWrite]); } }, own = r.renderBufferDirect, parts = new Parts(); let n = 0;
    while (!parts.run(r, room, () => { for (const [s, g, m, o, gr] of list) r.renderBufferDirect({}, s, g, m, o, gr); })) assert.ok(++n < 10);
    assert.deepEqual(seen.map((x) => x[0]), [1, 2, 3, 4, 5]); assert.deepEqual(seen.filter((x) => x[1]).map((x) => x[0]), [4], 'only the edges of the walls lend a depth');
    assert.ok(list.every((x) => x[2].depthWrite === false), 'and give it back'); assert.equal(r.renderBufferDirect, own); if (room === 0.5) assert.equal(n, 4); if (room === Infinity) assert.equal(n, 0);
  }
});
test('shadows are drawn only in the round that is for them, and a fault in the middle leaves the renderer as it was', () => {
  const seen = [], r = { renderBufferDirect(c, s) { seen.push(s); } }, own = r.renderBufferDirect, g = { attributes: { position: { count: 3 } } }, m = { id: 1 }, o = { id: 1 };
  const draw = () => { r.renderBufferDirect({}, null, g, m, o, null); r.renderBufferDirect({}, { isScene: true }, g, m, o, null); }, parts = new Parts();
  assert.equal(parts.run(r, 0, draw), false); assert.deepEqual(seen, [null]); assert.equal(parts.run(r, 9, draw), true); assert.equal(seen.length, 2); assert.ok(seen[1].isScene);
  assert.throws(() => parts.run(r, 9, () => { throw new Error('x'); })); assert.equal(r.renderBufferDirect, own);
});
test('the next picture is taken where the camera is in the middle of the time it is shown', () => {
  const ready = TURN_MS - 1200, gone = ready + TURN_MS + 1200; assert.ok(Math.abs(AHEAD_MS - (ready + gone) / 2) < 1); assert.ok(PARTS >= 16 && TURN_MS < 7000);
});
test('in snow the sway goes on when it can be drawn a little at a time, and a fault makes the house stand still instead', () => {
  const doc = globalThis.document, err = console.error; globalThis.document = { hidden: false }; console.error = () => {};
  try {
    const { rest, asked } = resting(); rest.tv.weatherLayers.set('vader_sno', {}); let steps = 0, off = 0; const was = rest.phase; rest.k._drawNow = () => {};
    rest.Drift = class { step(t, move) { steps++; move(100); return true; } frame() { return true; } of() { off++; } }; rest.drift = null;
    for (let i = 0; i < 20; i++) rest.turn(1000 + i * 100); assert.equal(steps, 20); assert.ok(rest.phase > was); assert.deepEqual(asked[0], [false, false, false, false, true], 'only the camera moves'); assert.equal(rest.draws(), true);
    rest.tv.weatherLayers.clear(); rest.turn(4000); assert.equal(off, 1, 'it has stopped snowing: the pictures are given back'); assert.equal(rest.drift, null);
    rest.tv.weatherLayers.set('vader_sno', {}); rest.Drift.prototype.step = () => { throw new Error('no such picture'); }; asked.length = 0; for (let i = 0; i < 5; i++) rest.turn(5000 + i * 100);
    assert.equal(rest.noDrift, true); assert.equal(off, 2); assert.equal(asked.length, 0); assert.equal(rest.draws(), false);
  } finally { globalThis.document = doc; console.error = err; }
});

// SNO-RYCK: a change in the home held the flakes up, because the house was drawn whole for it
test('in snow a change in the home comes with the next picture, a few things at a time, and never as a whole one', async () => {
  const THREE = await import('../custom_components/windowlit/www/windowlit/three.module.min.js'), { default: Drift, near, LATE_MS } = await import(W + 'idle-drift.js');
  const cam = new THREE.PerspectiveCamera(30, 1.6, 1, 500), goal = new THREE.Vector3(), k = { _cam: cam, _controls: { target: goal, update() {} }, _scen: { id: 1 }, _renderer: { capabilities: {}, getDrawingBufferSize: (v) => v.set(100, 60) } }, at = (deg) => { cam.position.set(40 * Math.sin(deg * Math.PI / 180), 20, 40 * Math.cos(deg * Math.PI / 180)); cam.lookAt(goal); };
  const d = new Drift({ k, phase: 0 }), log = []; let clock = 1000; const real = performance.now; performance.now = () => clock; d.rooms = function () { this.key = '100x60'; };
  d.some = (w, room) => { log.push(room === Infinity ? 'whole' : 'part'); w.n = (w.n || 0) + 1; return room === Infinity || w.n >= 24; }; d.finish = (w) => ({ at: {}, back: new THREE.Matrix4(), pose: w.pose, scene: k._scen }); d.show = (t) => { log.push('show'); d.shownAt = t; if (d.next && t - d.next.t >= 1200) { d.now = d.next; d.next = null; } }; k._frame = () => d.frame(); k._drawNow = () => d.frame();
  const go = (ms, change) => { for (const end = clock + ms; clock < end;) { clock += 50; if (change?.(clock)) d.frame(); d.step(clock, () => {}); } };
  try {
    at(0); d.frame(); assert.deepEqual(log, ['whole', 'show'], 'the first one'); log.length = 0;
    go(1000); const half = d.work; assert.ok(half?.n > 2); d.frame(); assert.equal(d.work, null, 'what was half drawn is begun again'); go(6000); assert.ok(d.next || d.now.scene); assert.ok(!log.includes('whole')); assert.ok(log.filter((x) => x === 'part').length >= 24);
    log.length = 0; let made = 0; const finish = d.finish; d.finish = (w) => { made++; return finish(w); }; go(60e3, (t) => t % 1000 === 0); assert.ok(made >= 3, `a home that changes every second still gets new pictures: ${made}`); assert.ok(!log.includes('whole')); d.finish = finish; assert.ok(LATE_MS < 20e3);
    log.length = 0; at(4); d.frame(); assert.ok(!log.includes('whole'), 'as far as the sway goes in the time of a picture'); at(40); d.frame(); assert.ok(log.includes('whole'), 'the camera stands somewhere else');
    log.length = 0; k._scen = { id: 2 }; d.frame(); assert.ok(log.includes('whole'), 'the house has been built again');
  } finally { performance.now = real; }
  const P = (x, offsetX = 0) => ({ p: new THREE.Vector3(x, 0, 40), v: offsetX ? { enabled: true, fullWidth: 100, fullHeight: 60, offsetX, offsetY: 0 } : null });
  assert.equal(near(P(0), P(2), goal), true); assert.equal(near(P(0), P(8), goal), false); assert.equal(near(P(0), P(0, 2), goal), true); assert.equal(near(P(0), P(0, 10), goal), false, 'the house has got another place beside the texts');
});
