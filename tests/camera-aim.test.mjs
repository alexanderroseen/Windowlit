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
function home({ pan = '1000', position = true, unit, saved = {}, admin = true, media, presets, arrows } = {}) {
  const id = 'yard' + Math.random().toString(36).slice(2, 8), cam = `camera.${id}_main`, sensor = `sensor.${id}_whatever_language`, person = `binary_sensor.${id}_p`, calls = [];
  const entities = { [cam]: { device_id: id }, [person]: { device_id: id, translation_key: 'person' }, ...(position ? { [sensor]: { device_id: id, translation_key: 'ptz_pan_position' } } : {}) };
  const st = (e, state, attributes = {}) => ({ entity_id: e, state, attributes, last_changed: new Date(NOW - 1e6).toISOString() });
  if (presets) entities[`select.${id}_x`] = { device_id: id, translation_key: 'ptz_preset' };
  if (arrows) for (const w of ['left', 'stop']) entities[`button.${id}_${w}`] = { device_id: id, translation_key: `ptz_${w}` };
  const h = { entities, user: { is_admin: admin }, language: 'en', states: { [cam]: st(cam, 'idle', { friendly_name: 'Yard' }), [person]: st(person, 'off'), ...(position ? { [sensor]: st(sensor, pan, unit ? { unit_of_measurement: unit } : {}) } : {}), ...(presets ? { [`select.${id}_x`]: st(`select.${id}_x`, 'unknown', { options: presets }) } : {}), ...(arrows ? { [`button.${id}_left`]: st('', 'unknown'), [`button.${id}_stop`]: st('', 'unknown') } : {}) },
    callWS: async (m) => { calls.push(m); return media ? media(m) : { children: [] }; } };
  const scene = { add() {} }, sheet = { opened: [], said: [], openUp(v) { this.opened.push(v); this.v = v; this.inner = element(); this.inner.firstElementChild = element(); v.draw(this.inner); return Promise.resolve(true); }, status(t) { this.said.push(t); } };
  const k = { _hass: h, _hassLive: h, _config: { camera: cam }, _scen: scene, _data: {}, _timeT: null, dataset: {}, shadowRoot: { activeElement: null }, _sheet: sheet, _drawNow() {}, _withoutMotion: () => true, isAdmin: () => admin, _childMode: () => false,
    profileAllows: () => true, _flyTo(...a) { this.flown = a; }, _now() { return this._timeT ?? Date.now(); }, _call() { throw new Error('a command was sent'); }, _error(w, e) { throw e; }, _ovRow: () => element(), _ovTakeAway() {} };
  D.discover(h); D.useOwnCameras([{ id, image: cam, name: 'Yard', position: [0, 0], aim: [6, 0] }]); D.discover(h);
  k._cctvMode = D.normal({ cameras: { [id]: saved } });
  k._others = async (_key, change, normal) => { const d = normal(structuredClone(k._cctvMode)); change(d); return (k.stored = d); };
  k._readOut = async () => k._cctvMode;
  return { k, h, id, cam, person, calls, sheet, select: `select.${id}_x`, turnTo(v) { h.states = { ...h.states, [sensor]: st(sensor, v, unit ? { unit_of_measurement: unit } : {}) }; } };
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

/* A model from the catalogue that is connected to a camera (KAT-KAMERA). */
const { readFile } = await import('node:fs/promises'), K = await load('kit.js'); await K.types(async (p) => JSON.parse(await readFile(new URL(base + p, import.meta.url), 'utf8')));
const model = (type, more = {}) => ({ type, nameLabel: 'Eye', x: 2, z: 1, y: 2.3, aimDir: 0, m: K.TYPES[type].m.slice(), f: K.TYPES[type].f.slice(), ...more });
/* The middle of the glass in front of the lens, in metres, as the model is drawn. */
function glass(f) {
  const { o, material } = K.buildObject('fm_eye001', f), hex = K.TYPES[f.type].pal ? K.TYPES[f.type].pal.glass2 : f.f[1], part = o.d.find((d) => material[d.m]?.c === hex), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; assert.ok(part, `${f.type} ${hex}`);
  part.p.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v / 100); hi[i % 3] = Math.max(hi[i % 3], v / 100); }); return lo.map((v, i) => (v + hi[i]) / 2);
}
test('a camera from the catalogue can be connected to a camera, and is not a lamp', () => {
  for (const type of ['bulletCamera', 'domeCamera', 'babyCamera']) {
    assert.equal(K.validItems('fm_eye001', model(type, { ent: 'camera.yard_main' })), true, type); assert.notEqual(K.validItems('fm_eye001', model(type, { ent: 'light.yard' })), true); assert.notEqual(K.validItems('fm_eye001', model(type, { ent: 'switch.yard' })), true, 'one tap would turn it off');
    const { d } = K.layerOn({ ceilHeight: 2.5, room: [], object: [], material: {}, hooks: { lampObject: {} } }, { fm_eye001: model(type, { ent: 'camera.yard_main' }) }); assert.equal(d.hooks.lampObject.fm_eye001, 'camera.yard_main'); assert.equal(K.tellsState('camera.yard_main'), true, 'gives no light');
  }
});
test('the field of view starts at the lens of the model and turns with it, whatever was saved before', () => {
  for (const type of ['bulletCamera', 'domeCamera', 'babyCamera', 'videoDoorbell']) for (const aimDir of [0, 90, 215]) for (const s of [1, 1.4]) {
    const x = home({ position: false, saved: { modeKey: [9, 9], goal: [9, 3], fov: 90, range: 14 } }), f = model(type, { aimDir, m: K.TYPES[type].m.map((v) => v * s), ent: type === 'videoDoorbell' ? x.person : x.cam }); x.k._fmStorage = { fm_eye001: f };
    const c = D.camera(x.k, x.id), at = glass(f), [px, py, pz] = [c.modeKey[0], c.height, c.modeKey[1]], far = Math.hypot(px - at[0], pz - at[2]), say = `${type} ${aimDir} ${s}`;
    assert.ok(far < 0.06 && Math.abs(py - at[1]) < 0.015, `${say}: ${[px, py, pz]} is not ${at}`); assert.deepEqual([c.model, c.moved, c.fov, c.range], ['fm_eye001', true, 90, 14]);
    const way = Math.atan2(at[2] - f.z, at[0] - f.x) * 180 / Math.PI, off = Math.abs(A.turn(A.directionTo(c.modeKey, c.goal) - way)); assert.ok(off < (type === 'babyCamera' ? 8 : 1), `${say}: looks where the lens is, ${off}`);   // the face of the baby camera is a bowl, so its middle is less exact
  }
});
test('any stream of the camera will do, and a model of another camera or without one changes nothing', () => {
  const x = home({ position: false }), before = D.camera(x.k, x.id), place = (more, type = 'bulletCamera') => { x.k._fmStorage = { fm_eye001: model(type, more) }; return D.camera(x.k, x.id); };
  assert.equal(place({ ent: x.cam.replace('_main', '_sub') }).model, 'fm_eye001'); for (const more of [{}, { ent: 'camera.street_main' }]) assert.deepEqual(place(more), before);
  assert.deepEqual(place({ ent: x.person }, 'smokeAlarm'), before, 'only a camera'); x.k._fmStorage = {}; x.k._data = { planItems: { fm_eye002: { ...model('domeCamera'), entity: x.cam } } }; assert.equal(D.camera(x.k, x.id).model, 'fm_eye002', 'a home from a file');
});
test('the cone follows the model when it is moved, turned or taken away, and a camera that turns still turns', async () => {
  const x = home({ position: false }); x.k._fmStorage = { fm_eye001: model('bulletCamera', { ent: x.cam }) }; const L = await layer(x), cone = () => L.ko.get(x.id), first = cone(), from = () => { const p = cone().surface.geometry.attributes.position; return [p.getX(0), p.getZ(0)]; }, symbol = () => L.grp.children.find((o) => o.isSprite).position;
  near(cone().dir, 90); assert.ok(Math.abs(from()[0] - 2) < 1e-6 && Math.abs(from()[1] - 1.096) < 1e-6, String(from())); assert.ok(Math.abs(symbol().y - 2.3 - 0.048 - 0.35) < 0.01); assert.equal(L.grp.children.some((o) => o.type === 'Line'), false, 'no pole under a camera that is seen');
  L.update(x.h); assert.equal(cone(), first, 'nothing is drawn again without a change');
  x.k._fmStorage = { fm_eye001: model('bulletCamera', { ent: x.cam, x: 4, aimDir: 90 }) }; L.update(x.h); near(cone().dir, 0); assert.ok(Math.abs(from()[0] - 4.096) < 1e-6);
  L.placed = x.id; L.draw(); assert.match(L.html, /starts at the model of the camera/); assert.doesNotMatch(L.html, /Move in 3D|Aim in 3D/); assert.match(L.html, /Field of view/);
  x.k._fmStorage = {}; L.update(x.h); near(cone().dir, 0); assert.deepEqual(from(), [0, 0]); assert.match(L.html, /Move in 3D/); assert.equal(L.grp.children.some((o) => o.type === 'Line'), true); L.stop();
  const y = home({ saved: { heading: TWO }, pan: '1450' }); y.k._fmStorage = { fm_eye001: model('domeCamera', { ent: y.cam }) }; const M = await layer(y); near(M.ko.get(y.id).dir, 45); const start = () => { const p = M.ko.get(y.id).surface.geometry.attributes.position; return [p.getX(0), p.getZ(0)]; }, lens = D.camera(y.k, y.id).modeKey; for (const pan of ['1000', '1900', '1450']) { y.turnTo(pan); M.update(y.h); assert.ok(Math.hypot(start()[0] - lens[0], start()[1] - lens[1]) < 1e-5 && Math.hypot(lens[0] - 2, lens[1] - 1) < 0.1, `from the model at ${pan}`); } y.turnTo('unknown'); M.update(y.h); near(M.ko.get(y.id).dir, 90, 'the way of the model'); M.stop();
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

// Assignment 79: the saved positions of the camera. Every camera here is made up, and _call only writes down what would have been sent.
const DIRS = [{ name: 'Gate', pan: 1000 }, { name: 'Lawn', pan: 1900 }, { name: 'Shed', pan: 2800 }];   // 0, 90 and 180 degrees
const all = () => true, sees = (fov) => (c) => Math.abs(A.turn(A.directionTo(c.modeKey, c.goal) - sees.to)) <= fov / 2;
const pick = (x, at, options, fov = 90) => { const c = D.camera(x.k, x.id); sees.to = A.directionTo(c.modeKey, at); return A.choosePreset(x.h, { ...c, fov }, options, at, sees(fov)); };
const ALL = ['Gate', 'Lawn', 'Shed'];
test('the position that sees the point best is chosen, and none when none does', () => {
  const x = home({ saved: { heading: TWO, presets: DIRS, range: 10 }, presets: ALL });
  assert.deepEqual(pick(x, [5, 1], ALL), { name: 'Gate' }); assert.deepEqual(pick(x, [1, 5], ALL), { name: 'Lawn' }); assert.deepEqual(pick(x, [-5, 0.5], ALL), { name: 'Shed' });
  assert.deepEqual(pick(x, [0, -5], ALL), { why: 'turned' });
  const c = D.camera(x.k, x.id), no = () => false;
  assert.deepEqual(A.choosePreset(x.h, c, ALL, [30, 0], no), { why: 'far' }); assert.deepEqual(A.choosePreset(x.h, c, ALL, [5, 0], no), { why: 'hidden' });
});
test('two equally good: the shortest way to turn, then the order of the camera', () => {
  const x = home({ saved: { heading: TWO, presets: DIRS }, presets: ALL, pan: '1900' }), at = [5, 5];   // 45 degrees, between Gate and Lawn
  assert.deepEqual(pick(x, at, ALL), { name: 'Lawn' }); x.turnTo('1000'); assert.deepEqual(pick(x, at, ALL), { name: 'Gate' });
  x.turnTo('1450'); assert.deepEqual(pick(x, at, ALL), { name: 'Gate' }); assert.deepEqual(pick(x, at, ['Lawn', 'Gate']), { name: 'Lawn' });
});
test('round 360 degrees: the point and the position may be on each side of where the numbers start over', () => {
  const x = home({ saved: { heading: TWO, presets: [{ name: 'Back', pan: 2750 }, { name: 'Side', pan: 1900 }] }, presets: ['Back', 'Side'] });   // 175 and 90
  assert.deepEqual(pick(x, [-5, -0.4], ['Side', 'Back']), { name: 'Back' });   // the point is at -175
  const y = home({ unit: '°', pan: '350', saved: { heading: [{ pan: 350, dir: 0 }], presets: [{ name: 'Near', pan: 10 }, { name: 'Away', pan: 180 }] }, presets: ['Near', 'Away'] });
  assert.deepEqual(A.presetDirections(y.h, D.camera(y.k, y.id), ['Near', 'Away']), [{ name: 'Near', dir: 20 }, { name: 'Away', dir: -170 }]); assert.deepEqual(pick(y, [5, 1.8], ['Near', 'Away']), { name: 'Near' });
});
test('a position the camera no longer has is never chosen, and it goes when another is learned', () => {
  const x = home({ saved: { heading: TWO, presets: DIRS }, presets: ['Gate', 'New'] }), c = D.camera(x.k, x.id);
  assert.deepEqual(pick(x, [0, 5], ['Gate', 'New']), { why: 'turned' }); assert.deepEqual(A.choosePreset(x.h, c, ['New'], [0, 5], all), { why: 'unknown' });
  assert.deepEqual(A.learned(x.h, c, ['Gate', 'New'], 'New', 1900), [DIRS[0], { name: 'New', pan: 1900 }]);
  assert.equal(A.learned(x.h, c, ['Gate', 'New'], 'Gate', 1005), null);   // known already: nothing to write
});
test('what is saved about positions is checked', () => {
  const read = (presets) => D.normal({ cameras: { yard: { fov: 90, presets } } }).cameras.yard.presets, a = { name: 'Gate', pan: 1 };
  assert.deepEqual(read([a, { name: 'Gate', pan: 2 }, { name: '', pan: 1 }, { name: 'x' }, null, { name: 3, pan: 1 }]), [a]); assert.equal(read('x'), undefined); assert.equal(read([]), undefined);
  assert.equal(read(Array.from({ length: 90 }, (_, i) => ({ name: 'p' + i, pan: i }))).length, 64);
});
test('at rest: the pan is kept first when the camera has turned and then been still', async () => {
  const run = async (values, o) => { let i = 0; return A.settled(() => values[Math.min(i++, values.length - 1)], 1000, async () => {}, { still: 1000, tick: 500, start: 3000, max: 10000, ...o }); };
  assert.equal(await run([1000, 1200, 1500, 1900, 1900, 1900]), 1900); assert.equal(await run([1000]), null, 'never turned');
  assert.equal(await run([1200, null, null, null, 1500, 1500, 1500]), 1500, 'no answer is not standing still'); assert.equal(await run([null]), null);
  assert.equal(await run([1200, 1300, undefined]), null, 'another move'); assert.equal(await run(Array.from({ length: 50 }, (_, i) => 1000 + i * 10)), null, 'never at rest');
});

const until = async (f) => { for (let i = 0; i < 200 && !f(); i++) await new Promise((r) => setTimeout(r, 5)); return f(); };
// a home where the made-up camera goes to where the position is
function moving(o = {}) {
  const x = home({ presets: ALL, arrows: true, saved: { heading: TWO }, ...o }), to = { Gate: '1000', Lawn: '1900', Shed: '2800' }; x.sent = []; x.k._data = { object: [], material: {} };
  x.k._call = async (d, s, e, extra) => { x.sent.push([d, s, e, extra && extra.option]); if (d === 'select' && !x.stuck) x.turnTo(to[extra.option]); return true; };
  x.k._pickUp = () => null; x.k._groundPoint = () => null; x.k._interlockMedd = () => {}; x.sheet.el = { querySelector: () => element() }; x.sheet.close = () => { x.sheet.v = null; }; return x;
}
const turnOfTheLoop = () => new Promise((r) => setImmediate(r));
const quick = (L) => { L.live.sleep = turnOfTheLoop; return L; };   // no clock: the outcome does not depend on how busy the computer is
const tap = async (L, x, p) => { x.k._pickUp = () => ({ point: { x: p[0], y: 0, z: p[1], clone() { return { ...this }; } } }); const n = x.sheet.said.length, taken = x.k._pressHook && x.k._pressHook({}); if (taken) await until(() => x.sheet.said.length > n); return taken; };

test('a position chosen in the live view is learned when the camera is still, and other fields stay', async () => {
  const x = moving({ saved: { heading: TWO, fov: 90 } }), L = quick(await layer(x)); L.live.openUp(x.id);
  assert.match(x.sheet.inner.innerHTML, /known for 0 of 3 positions/);
  assert.equal(await L.live.go(x.id, 'Lawn'), true); await until(() => x.k._cctvMode.cameras[x.id].presets);
  assert.deepEqual(x.k._cctvMode.cameras[x.id], { fov: 90, heading: TWO, presets: [{ name: 'Lawn', pan: 1900 }] }); assert.match(x.sheet.said.at(-1), /the direction of Lawn is saved/);
  assert.equal(await L.live.go(x.id, 'Gone'), false); assert.equal(x.sent.length, 1); L.stop();
});
test('nothing is learned: another move began, the camera stood still, its direction is not known, or an ordinary user chose', async () => {
  const run = async (o, during) => { const x = moving(o), L = quick(await layer(x)); if (o.stuck) x.stuck = true; L.live.openUp(x.id); await L.live.go(x.id, 'Lawn'); if (during) await during(L, x); for (let i = 0; i < 1000; i++) await turnOfTheLoop(); L.stop(); return x.k._cctvMode.cameras[x.id]?.presets; };
  const none = await Promise.all([run({}, (L) => { L.live.moving = null; }), run({}, (L) => L.live.click({ dataset: { ptz: 'left' }, setAttribute() {}, removeAttribute() {} })), run({ stuck: true }), run({ saved: { heading: [TWO[0]] } }), run({ position: false }), run({ admin: false })]);
  assert.deepEqual(none, Array(6).fill(undefined));
  assert.deepEqual(await run({}), [{ name: 'Lawn', pan: 1900 }]);   // the same with nothing in the way
});
test('Look here: one tap moves the camera to the best position, says which, and the next tap moves nothing', async () => {
  const x = moving({ saved: { heading: TWO, presets: DIRS, range: 10 } }), L = quick(await layer(x)); assert.match(L.html, /Look here/);
  assert.equal(x.k._pressHook, undefined); L.beginLook(x.id, D.camera(x.k, x.id)); assert.deepEqual(x.sent, [], 'the button itself moves nothing');
  await tap(L, x, [0.5, 5]); assert.deepEqual(x.sent, [['select', 'select_option', x.select, 'Lawn']]); assert.match(x.sheet.said.at(-1), /moving to Lawn, the saved position that sees/); assert.equal(x.sheet.v.id, 'camera');
  assert.ok(!(await tap(L, x, [5, 0]))); assert.equal(x.sent.length, 1); L.stop();
});
test('Look here that was left behind turns no camera: another panel was opened, or a minute went', async (t) => {
  const x = moving({ saved: { heading: TWO, presets: DIRS, range: 10 } }), L = quick(await layer(x)), arm = () => L.beginLook(x.id, D.camera(x.k, x.id)), press = () => { x.k._pickUp = () => ({ point: { x: 0.5, y: 0, z: 5, clone() { return this; } } }); return x.k._pressHook && x.k._pressHook({}); };
  x.sheet.v = { id: 'koll' }; arm(); assert.ok(x.k._pressHook); x.sheet.v = { id: 'room' }; assert.equal(press(), false, 'an ordinary tap'); assert.ok(!x.k._pressHook); assert.equal(L.moves, null);
  t.mock.timers.enable({ apis: ['setTimeout'] }); arm(); t.mock.timers.tick(59000); assert.ok(x.k._pressHook); t.mock.timers.tick(2000); assert.ok(!x.k._pressHook); t.mock.timers.reset();
  assert.deepEqual(x.sent, []); L.stop();
});
test('Look here: no position sees the spot, it is too far, behind a wall, or nothing is learned: said, the arrows are shown, nothing is sent', async () => {
  const ask = async (o, p, wall) => { const x = moving({ saved: { heading: TWO, presets: DIRS, range: 10 }, ...o }), L = quick(await layer(x));
    if (wall) x.k._data = { material: {}, object: [{ n: 'wall_1', d: [{ m: 'a', i: [0, 1, 2], p: [200, -500, -900, 200, -500, 900, 200, 900, 0] }] }] };
    L.beginLook(x.id, D.camera(x.k, x.id)); if (x.k._pressHook) await tap(L, x, p); else await until(() => x.sheet.said.length); assert.deepEqual(x.sent, []); assert.match(x.sheet.inner.innerHTML, /data-ptz="left"/); L.stop(); return x.sheet.said.at(-1); };
  assert.match(await ask({}, [0, -5]), /No saved position of Yard sees that spot/); assert.match(await ask({}, [25, 0]), /farther away/);
  assert.match(await ask({}, [5, 0], true), /Something is in the way/); assert.match(await ask({ saved: { heading: TWO } }), /No direction is known yet/);
});
test('Look here is for an administrator with a camera that has positions and reports how it is turned', async () => {
  const button = async (o, f) => { const x = moving({ saved: { heading: TWO, presets: DIRS }, ...o }), L = Object.create(cameras); await L.start({ card: x.k, admin: o.admin !== false }); clearInterval(L.blinkTm); if (f) f(x, L); L.html = null; L.draw(); const yes = /data-act="look"/.test(L.html); if (!yes) { L.beginLook(x.id, D.camera(x.k, x.id)); assert.ok(!x.k._pressHook); } L.stop(); return yes; };
  assert.equal(await button({}), true);
  for (const o of [{ admin: false }, { presets: null }, { presets: [] }, { position: false }, { saved: {} }]) assert.equal(await button(o), false, JSON.stringify(o));
  assert.equal(await button({}, (x) => { x.k._timeT = NOW - 36e5; }), false); assert.equal(await button({}, (x) => { x.k._fn = { only: () => true }; }), false);
});
test('Look here with a sensor that does not answer: said, nothing is armed and nothing is sent', async () => {
  const x = moving({ pan: 'unavailable', saved: { heading: TWO, presets: DIRS } }), L = quick(await layer(x)); let said = ''; L.notify = (t) => { said = t || said; };
  L.beginLook(x.id, D.camera(x.k, x.id)); assert.match(said, /does not report how it is turned right now/); assert.ok(!x.k._pressHook); assert.deepEqual(x.sent, []);
  x.turnTo('1000'); L.beginLook(x.id, D.camera(x.k, x.id)); x.turnTo('unknown'); assert.deepEqual(A.presetDirections(x.h, D.camera(x.k, x.id), ALL), []); L.stop();
});

test('coverage: the real direction when it is known, first when the camera has rested; otherwise the saved aim', async () => {
  const V = await load('camera-coverage.js'), x = home({ saved: { heading: TWO }, pan: '1450' }), dir = (start, t) => { const c = V.camerasNow(x.k, start, t).find((q) => q.id === x.id); return A.directionTo(c.modeKey, c.goal); };
  near(dir(true, 0), 45); const sig = V.cameraSig(x.k, 0);
  x.turnTo('1700'); near(dir(false, 1000), 45); x.turnTo('1900'); near(dir(false, 3000), 45, 'on its way'); assert.equal(V.cameraSig(x.k, 5000), sig); near(dir(false, 6000), 90, 'at rest'); assert.notEqual(V.cameraSig(x.k, 6000), sig);
  x.turnTo('unavailable'); near(dir(true, 7000), 0); x.turnTo('1900'); x.k._timeT = NOW; near(dir(true, 8000), 0, 'Time travel'); x.k._timeT = null;
  const still = home({ position: false }), c = V.camerasNow(still.k, true).find((q) => q.id === still.id); assert.deepEqual(c.goal, D.camera(still.k, still.id).goal);
});
test('the ring of the screensaver follows the real direction, without a new ring for every step', async () => {
  const I = await load('idle-camera.js'), x = home({ saved: { heading: TWO }, pan: '1000' }), at = (type) => { const s = x.h.states[x.person]; x.h.states = { ...x.h.states, [x.person]: { ...s, state: type, last_changed: new Date().toISOString() } }; };
  globalThis.Image ??= class {}; const kids = []; x.k._scen = { add: (g) => { g.parent = x.k._scen; kids.push(g); }, remove() {} }; at('on');
  const memory = new Map(), draw = () => { x.k._hassLive = x.h; I.cursors(x.k, true, I.discoveries(x.k, x.h, { camera: x.cam, vila_camera: true }, memory)); return x.k._restCctv && x.k._restCctv.children[0].userData.ring.position; };
  const p = draw(); assert.ok(p, 'a ring is shown'); near(Math.atan2(p.z, p.x) * 180 / Math.PI, 0); x.turnTo('1900'); draw(); near(Math.atan2(p.z, p.x) * 180 / Math.PI, 90); assert.equal(kids.length, 1);
  x.turnTo('unavailable'); draw(); near(Math.atan2(p.z, p.x) * 180 / Math.PI, 0, 'the saved aim');
});
