import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { createElement: () => ({ style: {}, setAttribute() {}, append() {} }), head: { append() {} }, addEventListener() {} };
const W = '../custom_components/windowlit/www/windowlit/', B = await import(W + 'fn/quick-badges.js'), { zoomTo } = await import(W + 'fn/quick-fit.js'), { zoomedIn } = await import(W + 'fn/quick-dots.js');
const home = (o) => ({ states: Object.fromEntries(Object.entries(o).map(([e, [state, device_class, x]]) => [e, { entity_id: e, state, attributes: { device_class, ...x } }])), entities: Object.fromEntries(Object.entries(o).map(([e, [, , , r]]) => [e, { entity_id: e, area_id: 'room', ...r }])), devices: {} });

test('a room tells how many of its doors and windows stand open', () => {
  const h = home({ 'binary_sensor.window': ['on', 'window'], 'binary_sensor.door': ['off', 'door'], 'cover.gate': ['open', 'garage'], 'cover.blind': ['open', 'blind'], 'binary_sensor.motion': ['on', 'motion'], 'binary_sensor.elsewhere': ['on', 'door', {}, { area_id: 'other' }] });
  assert.equal(B.roomOpen(h, 'room'), 2); assert.equal(B.roomOpen(h, null), 0); assert.equal(B.roomOpen(h, 'empty'), 0);
});
test('a fridge, a hidden sensor, one that does not answer and "any window open" are not an open room', () => {
  const h = home({ 'binary_sensor.f': ['on', 'door', { friendly_name: 'Freezer door' }], 'binary_sensor.h': ['on', 'door', {}, { hidden: true }], 'binary_sensor.u': ['unavailable', 'window'], 'binary_sensor.any': ['on', 'window', { entity_id: ['binary_sensor.u'] }] });
  assert.equal(B.roomOpen(h, 'room'), 0);
});
test('the television is on by the same rule as in 3D', () => {
  const on = (o) => { const h = home(o); return B.tvOn(h, Object.keys(o)); };
  assert.equal(on({ 'media_player.tv': ['on', 'tv'] }), true); assert.equal(on({ 'media_player.tv': ['paused', 'tv'] }), true);
  assert.equal(on({ 'media_player.tv': ['off', 'tv'], 'media_player.cast': ['playing'] }), false, 'the television itself decides');
  assert.equal(on({ 'media_player.tv': ['unavailable', 'tv'], 'media_player.cast': ['playing'] }), true); assert.equal(on({ 'media_player.cast': ['idle'] }), false); assert.equal(on({ 'media_player.tv': ['standby', 'tv'] }), false);
  assert.equal(B.tvOn({ states: {} }, ['media_player.gone']), false); assert.equal(B.tvOn({ states: {} }, undefined), false);
});
test('only a television that is on gives light, and its light stays inside the room', () => {
  const r = { id: 'living', poly: '0,0 1,0 1,1', tv: [{ on: true, line: [[0.2, 0.2], [0.3, 0.2]], top: [[0.1, 0.1], [0.5, 0.1], [0.5, 0.4]] }, { on: false, line: [[0.4, 0.2], [0.4, 0.3]] }] }, l = B.tvLights([r, { id: 'hall', poly: '0,0 1,1' }]);
  assert.equal(l.length, 1); assert.match(l[0][1], /clip-path:polygon\(10\.00% 10\.00%,50\.00% 10\.00%,50\.00% 40\.00%\)/); assert.match(l[0][1], /left:25\.00%;top:20\.00%/);
});
test('the sign says it in words, not only in colour, and the name of the room says the same', async () => {
  const { roomAria } = await import(W + 'fn/quick-card.js'), r = { nameLabel: 'Hall', turnedOn: false, temp: 21.46, open: 1, tv: [{ on: true }] };
  assert.deepEqual(B.factText({}, r), ['21.5°', 'Open now', 'TV on']); assert.equal(roomAria({}, r), 'Hall, off, 21.5°, Open now, TV on'); assert.deepEqual(B.factText({}, { temp: null, open: 0, tv: [{ on: false }] }), []); assert.deepEqual(B.factText({}, { temp: 0 }), ['0°']);
});
test('two taps show the whole room in the middle, never outside the picture and always near enough for its lamps', () => {
  const W0 = 800, H0 = 600, see = (box) => { const z = zoomTo(box, W0, H0); return { z, q: [box[0] * z.s + z.x, box[1] * z.s + z.y, box[2] * z.s + z.x, box[3] * z.s + z.y] }; };
  for (const box of [[300, 200, 500, 350], [0, 0, 100, 80], [700, 500, 800, 600], [390, 290, 395, 294], [10, 250, 380, 330]]) {
    const { z, q } = see(box); assert.ok(z.s >= 2 && z.s <= 4 && zoomedIn(z), String(z.s)); assert.ok(z.x <= 0 && z.y <= 0 && z.x >= W0 - W0 * z.s && z.y >= H0 - H0 * z.s);
    assert.ok(q[0] >= -1 && q[1] >= -1 && q[2] <= W0 + 1 && q[3] <= H0 + 1, box + ' -> ' + q);
  }
  const { q } = see([300, 200, 500, 350]); assert.ok(Math.abs((q[0] + q[2]) / 2 - 400) < 1 && Math.abs((q[1] + q[3]) / 2 - 300) < 1);
  assert.equal(zoomTo([0, 0, 800, 600], W0, H0).s, 2, 'a very large room is still zoomed'); assert.equal(zoomedIn({ s: 1.6 }), false); assert.equal(zoomedIn(undefined), false);
});
test('the picture remembers where the screens are: the room on the right floor, and the long side', async () => {
  const { THREE } = await import(W + 'overview.js'), { screens } = await import(W + 'fn/quick-render.js');
  const box = (x, y, z, sx, sz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.7, sz)); m.position.set(x, y, z); return m; }, room = [{ id: 'living', box: [0, 0, 5, 5] }, { id: 'bed', box: [0, 0, 5, 5], y: 3, storey: 1 }];
  const near = (a, b) => a.flat().every((v, i) => Math.abs(v - b.flat()[i]) < 1e-6);
  const l = screens({ room, tv: [{ obj: ['a'], player: ['media_player.a'] }, { obj: ['b'], player: ['media_player.b'] }, { obj: ['gone'], player: ['media_player.c'] }, { obj: ['a'], player: [] }, { obj: ['out'], player: ['media_player.d'] }] }, { a: [box(2, 1, 1, 1.2, 0.1)], b: [box(4, 4.2, 2, 0.1, 1)], out: [box(9, 1, 9, 1, 0.1)] });
  assert.deepEqual(l.map((t) => [t.room, t.player]), [['living', ['media_player.a']], ['bed', ['media_player.b']]]); assert.ok(near(l[0].ends, [[1.4, 1], [2.6, 1]])); assert.ok(near(l[1].ends, [[4, 1.5], [4, 2.5]]));
  assert.deepEqual(screens({}, {}), []);
});
test('a pinch on a touchpad zooms where the pointer is, and scrolling still scrolls the page', async () => {
  let kind; const was = customElements.define; customElements.define = (n, c) => { if (c.prototype?._zoomInit) kind = c; }; await import(W + 'fn/quick-card.js?wheel'); customElements.define = was; assert.ok(kind);
  const on = {}, frame = { getBoundingClientRect: () => ({ left: 100, top: 50 }) }, k = Object.create(kind.prototype); Object.defineProperty(k, 'shadowRoot', { value: { addEventListener: (n, f) => { on[n] = f; }, querySelector: () => frame } });
  k._zApply = () => {}; k._noTap = () => {}; k._zoomInit(); let stopped = 0;
  const wheel = (o) => on.wheel({ ctrlKey: true, deltaY: -20, deltaMode: 0, clientX: 300, clientY: 150, target: { closest: (q) => (q === '.bild' ? frame : null) }, preventDefault() { stopped++; }, ...o });
  wheel({ ctrlKey: false }); assert.equal(k._z.s, 1); assert.equal(stopped, 0); wheel(); assert.ok(k._z.s > 1.2 && k._z.s < 1.25); assert.equal(stopped, 1);
  assert.ok(Math.abs((200 - k._z.x) / k._z.s - 200) < 1e-9, 'what is under the pointer stays there'); wheel({ deltaY: -900 }); assert.ok(k._z.s < 1.6, 'one step of a mouse wheel is not the whole way');
});
