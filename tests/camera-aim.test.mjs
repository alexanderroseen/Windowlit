import test from 'node:test';
import assert from 'node:assert/strict';
// CARD_FN: run the same cases against another build of the card
globalThis.self ??= globalThis;
const element = (tag = 'div') => ({ tagName: tag.toUpperCase(), className: '', dataset: {}, innerHTML: '', textContent: '', children: [], setAttribute() {}, append(...x) { this.children.push(...x); }, addEventListener() {}, contains: () => false,
  querySelector: () => null, querySelectorAll: () => [], getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), canPlayType: () => 'maybe' });
globalThis.document ??= { createElement: element, addEventListener() {}, removeEventListener() {} };
globalThis.customElements ??= { get: () => undefined, whenDefined: () => Promise.resolve() };
const base = process.env.CARD_FN || '../custom_components/windowlit/www/windowlit/fn/', load = (f) => import(base + f);
const [A, D, C, { default: cameras, symbolSize }, { default: time }] = [await load('camera-aim.js'), await load('camera-data.js'), await load('clip.js'), await load('cameras.js'), await load('time.js')];

const near = (a, b, msg) => assert.ok(Math.abs(A.turn(a - b)) < 0.2, `${msg || ''} ${a} is not ${b}`);
const steps = (pan) => ({ pan, degrees: false }), deg = (pan) => ({ pan, degrees: true });

test('two points give the direction for any unit, and for a camera that hangs upside down', () => {
  const upright = [{ pan: 1000, dir: 10 }, { pan: 1900, dir: 100 }], mirrored = [{ pan: 1000, dir: 10 }, { pan: 1900, dir: -80 }];
  near(A.heading(upright, steps(1450)), 55); near(A.heading(upright, steps(100)), -80);
  near(A.heading(mirrored, steps(1450)), -35); near(A.heading(mirrored, steps(100)), 100);
  near(A.heading([{ pan: -0.5, dir: 0 }, { pan: 0.5, dir: 90 }], steps(0)), 45);
});
test('round 360 degrees: the direction in the house and the number of the camera may both start over', () => {
  const p = [{ pan: 0, dir: 170 }, { pan: 200, dir: -170 }];   // 20 degrees apart, not 340
  near(A.heading(p, steps(100)), 180); near(A.heading(p, steps(-100)), 160); near(A.heading(p, steps(3600)), 170);
  const q = [{ pan: 350, dir: 0 }, { pan: 20, dir: 30 }], down = [{ pan: 350, dir: 0 }, { pan: 20, dir: -30 }];
  near(A.heading(q, deg(5)), 15); near(A.heading(q, deg(340)), -10); near(A.heading(down, deg(5)), -15);
  for (const x of [-540, -180, 180, 540]) assert.equal(A.turn(x), 180);
});
test('one point is enough only when the camera says degrees; otherwise nothing is guessed', () => {
  near(A.heading([{ pan: 350, dir: 80 }], deg(10)), 100);
  assert.equal(A.heading([{ pan: 1000, dir: 80 }], steps(1100)), null); assert.equal(A.heading([{ pan: 1000, dir: 80 }], steps(1000)), 80);
  assert.equal(A.heading([], steps(5)), null); assert.equal(A.heading(undefined, null), null);
});
test('a new point is kept with the one it says most with, and points that say too little are refused', () => {
  const one = A.addPoint(undefined, steps(1000), 10).points; assert.deepEqual(one, [{ pan: 1000, dir: 10 }]);
  assert.equal(A.addPoint(one, steps(1050), 15).error, 'near'); assert.equal(A.addPoint(one, steps(2750), -175).error, 'far');
  assert.deepEqual(A.addPoint(one, steps(1000), 40).points, [{ pan: 1000, dir: 40 }]);   // the same position again corrects it
  const two = A.addPoint(one, steps(1900), 100).points; assert.equal(two.length, 2);
  assert.deepEqual(A.addPoint(two, steps(2000), 110).points, [{ pan: 1000, dir: 10 }, { pan: 2000, dir: 110 }]);
});
test('what is saved is checked: at most two sound points', () => {
  const read = (heading) => D.normal({ cameras: { yard: { fov: 90, heading } } }).cameras.yard.heading, a = { pan: 1, dir: 2 }, b = { pan: 3, dir: 4 };
  assert.deepEqual(read([a, b, a]), [a, b]); assert.deepEqual(read([a, { pan: 1, dir: 9 }]), [a]);
  for (const bad of [null, 'x', [], [null, { pan: 'a', dir: 1 }, { pan: 1, dir: 900 }]]) assert.equal(read(bad), undefined);
});

const NOW = Date.now();
function home({ pan = '1000', position = true, unit, saved = {}, admin = true, media } = {}) {
  const id = 'yard' + Math.random().toString(36).slice(2, 8), cam = `camera.${id}_main`, sensor = `sensor.${id}_whatever_language`, person = `binary_sensor.${id}_p`, calls = [];
  const entities = { [cam]: { device_id: id }, [person]: { device_id: id, translation_key: 'person' }, ...(position ? { [sensor]: { device_id: id, translation_key: 'ptz_pan_position' } } : {}) };
  const st = (e, state, attributes = {}) => ({ entity_id: e, state, attributes, last_changed: new Date(NOW - 1e6).toISOString() });
  const h = { entities, user: { is_admin: admin }, language: 'en', states: { [cam]: st(cam, 'idle', { friendly_name: 'Yard' }), [person]: st(person, 'off'), ...(position ? { [sensor]: st(sensor, pan, unit ? { unit_of_measurement: unit } : {}) } : {}) },
    callWS: async (m) => { calls.push(m); return media ? media(m) : { children: [] }; } };
  const scene = { add() {} }, sheet = { opened: [], said: [], openUp(v) { this.opened.push(v); this.v = v; this.inner = element(); this.inner.firstElementChild = element(); v.draw(this.inner); return Promise.resolve(true); }, status(t) { this.said.push(t); } };
  const k = { _hass: h, _hassLive: h, _config: { camera: cam }, _scen: scene, _data: {}, _timeT: null, dataset: {}, shadowRoot: { activeElement: null }, _sheet: sheet, _drawNow() {}, _withoutMotion: () => true, isAdmin: () => admin, _childMode: () => false,
    profileAllows: () => true, _flyTo(...a) { this.flown = a; }, _now() { return this._timeT ?? Date.now(); }, _call() { throw new Error('a command was sent'); }, _error(w, e) { throw e; }, _ovRow: () => element(), _ovTakeAway() {} };
  D.discover(h); D.useOwnCameras([{ id, image: cam, name: 'Yard', position: [0, 0], aim: [6, 0] }]); D.discover(h);
  k._cctvMode = D.normal({ cameras: { [id]: saved } });
  k._others = async (_key, change, normal) => { const d = normal(structuredClone(k._cctvMode)); change(d); return (k.stored = d); };
  k._readOut = async () => k._cctvMode;
  return { k, h, id, cam, person, calls, sheet, turnTo(v) { h.states = { ...h.states, [sensor]: st(sensor, v, unit ? { unit_of_measurement: unit } : {}) }; } };
}
async function layer(x) { const L = Object.create(cameras); await L.start({ card: x.k, admin: true }); clearInterval(L.blinkTm); L.open = true; L.update(x.h); return L; }
const TWO = [{ pan: 1000, dir: 0 }, { pan: 1900, dir: 90 }];
const middle = (o) => { const p = o.surface.geometry.attributes.position, i = p.count - 17; return Math.atan2(p.getZ(i), p.getX(i)) * 180 / Math.PI; };   // the middle of the outer edge

test('the cone turns when the camera is turned by anyone, and sends nothing', async () => {
  const x = home({ saved: { heading: TWO } }), L = await layer(x), o = L.ko.get(x.id); near(middle(o), 0);
  x.turnTo('1450'); L.update(x.h); near(middle(o), 45); assert.equal(L.ko.get(x.id), o);
  L.open = false; x.turnTo('1900'); L.update(x.h); near(middle(o), 45, 'hidden: not redrawn'); L.open = true; L.blink(true); near(middle(o), 90, 'shown again');
  L.stop(); assert.deepEqual(x.calls, []);
});
test('the direction is unknown: the saved aim is shown and the row says so', async () => {
  const x = home({ saved: { heading: TWO }, pan: '1450' }), L = await layer(x), o = L.ko.get(x.id); near(middle(o), 45);
  for (const v of ['unavailable', 'unknown', '']) { x.turnTo('1450'); L.update(x.h); near(middle(o), 45); x.turnTo(v); L.update(x.h); near(middle(o), 0, v); assert.match(L.html, /direction unknown, the cone shows the saved aim/); }
  x.turnTo('1450'); L.update(x.h); assert.doesNotMatch(L.html, /direction/);
  x.k._timeT = NOW - 36e5; L.update(x.h); near(middle(o), 0, 'Time travel'); assert.match(L.html, /direction then unknown/); L.stop();
});
test('a camera that does not report its position is as before', async () => {
  const x = home({ position: false }), L = await layer(x), c = D.camera(x.k, x.id); near(middle(L.ko.get(x.id)), 0);
  assert.equal(A.aimed(x.h, c), c); assert.equal(A.aimState(x.h, c), 'none'); L.placed = x.id; L.draw(); assert.match(L.html, /Aim in 3D/); assert.doesNotMatch(L.html, /It looks here now/); L.stop();
});
test('saving where it looks: two presses, then the cone follows; a camera that moved meanwhile is not saved', async () => {
  const x = home(), L = await layer(x), at = async (p, during) => { L.beginMove(x.id, 'looks'); if (during) x.turnTo(during); x.k._groundPoint = () => ({ x: p[0], z: p[1] }); x.k._pressHook({}); await new Promise((r) => setTimeout(r, 5)); };
  L.placed = x.id; L.draw(); assert.match(L.html, /It looks here now/);
  await at([5, 0]); assert.deepEqual(x.k._cctvMode.cameras[x.id].heading, [{ pan: 1000, dir: 0 }]); assert.match(L.html, /quarter turn/);
  await at([0, 5], '1900'); assert.equal(x.k._cctvMode.cameras[x.id].heading.length, 1);
  await at([0, 5]); assert.deepEqual(x.k._cctvMode.cameras[x.id].heading, TWO); assert.match(L.html, /The cone follows the camera/); assert.doesNotMatch(L.html, /Aim in 3D/);
  x.turnTo('1450'); L.update(x.h); near(middle(L.ko.get(x.id)), 45);
  x.turnTo('unavailable'); L.beginMove(x.id, 'looks'); assert.equal(L.moves, null); L.stop();
});

const stamp = (ms) => { const d = new Date(ms), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
const noon = new Date(NOW - 864e5).setHours(12, 0, 0, 0);
const library = (files, name = 'Yard') => (m) => m.type === 'media_source/resolve_media' ? { url: '/clip.mp4' }
  : { children: m.media_content_id === 'media-source://reolink' ? [{ title: name, media_content_id: 'media-source://reolink/CAM|a|0' }] : files.map(([from, to]) => ({ title: '12:00 0:00:30 Person', media_content_id: `media-source://reolink/FILE|a|0|sub|x|${stamp(noon + from)}|${stamp(noon + to)}` })) };
// a press in the list of Time travel, through the real skip()
async function press(x) {
  const t = Object.assign(Object.create(time), { k: x.k, modeKey: '24h', from: noon - 36e5, play() {}, assign(v) { x.k._timeT = v; } });
  t.skip(noon, x.person, undefined, x.id); await new Promise((r) => setTimeout(r, 60));
  return x.sheet.inner && x.sheet.inner.firstElementChild;
}
// the list of cameras in the media library is fetched once per page: every home here has a camera of the same name
test('a press on a camera event plays the clip from that moment and still flies there', async () => {
  const x = home({ media: library([[-6e5, -5e5], [-1e4, 3e4]]) }), el = await press(x);
  assert.deepEqual(x.k.flown, [6, 0, 18]); assert.deepEqual([x.sheet.v.id, x.sheet.v.title], ['clip', 'Yard']);
  assert.match(el.innerHTML, /What was going on then plays/); assert.match(el.innerHTML, /data-nr="1" aria-pressed="true"/); assert.match(el.innerHTML, /ovklippspel/);
  assert.match(x.sheet.said.at(-1), /^Playing the clip from Yard/); assert.match(x.calls.at(-1).media_content_id, new RegExp(stamp(noon - 1e4)));
  assert.deepEqual([...new Set(x.calls.map((c) => c.type))].sort(), ['media_source/browse_media', 'media_source/resolve_media']);
  x.sheet.v.close(); assert.equal(x.k._clipSheet, null);
});
test('an event without a clip: said plainly, the nearest ones are offered and nothing plays by itself', async () => {
  const x = home({ media: library([[-6e5, -5e5]]) }), el = await press(x);
  assert.match(el.innerHTML, /No clip at .*The nearest ones/); assert.doesNotMatch(el.innerHTML, /ovklippspel|aria-pressed="true"/); assert.ok(!x.calls.some((c) => c.type === 'media_source/resolve_media'));
  assert.match((await press(home({ media: library([]) }))).innerHTML, /No clips from Yard that day/);
  const other = home({ media: library([[-1e4, 3e4]]) }); D.useOwnCameras([{ id: other.id, image: other.cam, name: 'Without a card', position: [0, 0], aim: [6, 0] }]); D.discover(other.h);
  assert.match((await press(other)).innerHTML, /Without a card has no recordings in Home Assistant/);
  assert.match((await press(home({ media: () => { throw new Error('offline'); } }))).innerHTML, /Could not fetch the clips/);
});
test('not an administrator: Time travel flies there as before and asks for no clips', async () => {
  const x = home({ admin: false, media: library([[-1e4, 3e4]]) }); await press(x);
  assert.deepEqual(x.k.flown, [6, 0, 18]); assert.deepEqual([x.sheet.opened.length, x.calls.length], [0, 0]);
});
test('a long recording starts at the moment, but only when the player can reach it', () => {
  const v = (end) => ({ currentTime: 0, seekable: { length: 1, end: () => end }, on: {}, addEventListener(n, f) { this.on[n] = f; }, removeEventListener(n) { delete this.on[n]; } });
  const a = v(300), b = v(20), c = v(300); C.jumpTo(a, 120); C.jumpTo(b, 120); C.jumpTo(c, 4);
  assert.deepEqual([a.currentTime, b.currentTime, c.currentTime], [120, 0, 0]);
  b.seekable.end = () => 200; b.on.progress(); assert.equal(b.currentTime, 120); assert.deepEqual(b.on, {});
});

test('a camera is called what the device is called, not what its stream is called, whatever the language', () => {
  const h = (friendly, device, more = {}) => ({ states: { 'camera.garden_clear': { state: 'idle', attributes: { friendly_name: friendly } } }, entities: { 'camera.garden_clear': { entity_id: 'camera.garden_clear', device_id: 'd1' }, 'camera.garden_fluent': { entity_id: 'camera.garden_fluent', device_id: 'd1' } }, devices: { d1: { id: 'd1', ...device } }, areas: {}, ...more });
  const name = (...a) => D.cameraName(h(...a), 'camera.garden_clear');
  assert.equal(name('Tradgarden Högupplöst videoström', { name: 'Tradgarden' }), 'Tradgarden');
  assert.equal(name('Tradgarden Högupplöst videoström', { name: 'Tradgarden' }, { areas: { a: { area_id: 'a', name: 'Trädgården' } } }), 'Trädgården');
  assert.equal(name('Baksidan High resolution channel', { name: 'RLC-823A', name_by_user: 'Baksidan' }), 'Baksidan');
  assert.equal(name('My garden view', { name: 'RLC-823A' }), 'My garden view');   // the owner's own name for the camera
  assert.equal(D.cameraName({ states: { 'camera.x': { attributes: { friendly_name: 'Porch Main' } } } }, 'camera.x'), 'Porch');
  const nvr = h('Recorder Drive', { name: 'Recorder' }); nvr.entities['camera.garden_fluent'] = { entity_id: 'camera.street', device_id: 'd1' };
  assert.equal(D.cameraName(nvr, 'camera.garden_clear'), 'Recorder Drive');   // several cameras on one device
});

test('the symbol of a camera is never more than 44 px on the screen, and 0.8 m from afar', () => {
  const cam = (l, zoom = 1) => ({ isPerspectiveCamera: true, fov: 45, zoom, position: { distanceTo: () => l } }), px = (l, h, zoom) => symbolSize(cam(l, zoom), h, {}) * h * (zoom || 1) / (2 * l * Math.tan(Math.PI / 8));
  for (const h of [400, 768, 1200]) { assert.ok(Math.abs(px(2, h) - 44) < 0.01); assert.ok(Math.abs(px(2, h, 3) - 44) < 0.01); assert.equal(symbolSize(cam(60), h, {}), 0.8); }
  assert.ok(Math.abs(symbolSize({ top: 2, bottom: -2, zoom: 1 }, 800, {}) - 0.22) < 1e-9);
});
