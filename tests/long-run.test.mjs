import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Months on a wall: the screen rests and wakes thousands of times. A drawn two-storey home with the card's own methods goes through rest and
// waking, and everything that would take graphics memory is counted the way the renderer does it: from the first frame until dispose().
// What a real graphics card does (shaders, textures of its own, frame times) is not measured here.
const elements = {}, W = '../custom_components/windowlit/www/windowlit/', quiet = () => {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.screen = { width: 1280, height: 800 }; globalThis.getComputedStyle = () => ({ getPropertyValue: () => '', display: 'block', visibility: 'visible' }); globalThis.fetch = async () => ({ ok: false, status: 404 });
globalThis.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 1); globalThis.cancelAnimationFrame = clearTimeout;
const listeners = { n: 0 }, add = () => { listeners.n++; }, rem = () => { listeners.n--; };
globalThis.addEventListener = add; globalThis.removeEventListener = rem;
const ctx = new Proxy({}, { get: (_, k) => (k === 'createImageData' || k === 'getImageData' ? (a, b, c, d) => ({ data: new Uint8ClampedArray((c ? c * d : a * b) * 4) }) : k === 'measureText' ? () => ({ width: 10 }) : () => ({ addColorStop() {} })), set: () => true });
function el(tag = 'div') {
  const own = { tagName: tag.toUpperCase(), style: { setProperty() {}, removeProperty() {}, getPropertyValue: () => '' }, dataset: {}, children: [], hidden: false, innerHTML: '', textContent: '', width: 4, height: 256, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, getContext: () => ctx };
  const self = new Proxy(own, { get(o, k) { if (k in o) return o[k]; if (k === 'querySelector' || k === 'firstElementChild' || k === 'closest') return k === 'firstElementChild' ? (o.fe ||= el()) : k === 'closest' ? () => null : (q) => ((o.q ||= {})[q] ||= el());
    if (k === 'firstChild' || k === 'lastChild') return (o[k + '_'] ||= el()); if (k === 'ownerDocument') return globalThis.document; if (k === 'getRootNode') return () => globalThis.document; if (k === 'addEventListener' || k === 'removeEventListener') return () => {}; if (k === 'querySelectorAll') return () => []; if (k === 'getBoundingClientRect') return () => ({ left: 0, top: 0, width: 1280, height: 800, right: 1280, bottom: 800 }); if (k === 'getAttribute') return () => null; if (k === Symbol.toPrimitive) return () => '';
    if (typeof k === 'symbol' || k === 'then' || k === 'parentNode' || k === 'activeElement') return undefined; if (k === 'contains' || k === 'matches' || k === 'hasAttribute') return () => false; return () => undefined; }, set(o, k, v) { o[k] = v; return true; } });
  return self;
}
globalThis.document = el(); document.hidden = false; document.createElement = el; document.createElementNS = (_, t) => el(t); document.addEventListener = add; document.removeEventListener = rem;
await import(W + 'windowlit-card.js');
const THREE = await import(W + 'three.module.min.js');
const { houseOutOfPlan } = await import(W + 'datasource/demo.js'); const { buildHouseEverything } = await import(W + 'fn/planbuild.js');
const Card = elements['windowlit-card'].prototype;
async function home(name) {
  const { plan, deviceList } = houseOutOfPlan(JSON.parse(readFileSync(new URL(W + `demo_homes/${name}.json`, import.meta.url))), 'en');
  const data = await buildHouseEverything(plan), entities = {}, devices = {}, states = { 'sun.sun': { state: 'above_horizon', attributes: { elevation: 20, azimuth: 180 } }, 'weather.home': { state: 'rainy', attributes: { temperature: 4, wind_speed: 5 } } };
  deviceList.deviceList.forEach(([id, , n, , area, state, attributes]) => { entities[id] = { entity_id: id, area_id: area, device_id: id }; if (id.startsWith('light.')) devices[id] = { id, name: n, area_id: area, identifiers: [['mqtt', 'zigbee2mqtt_0x' + id]] }; states[id] = { entity_id: id, state, last_changed: new Date().toISOString(), attributes: { friendly_name: n, ...attributes } }; });
  const R = data.room.slice(0, 4).map((r) => ({ name: r.nameLabel, x0: r.box[0] * 1000, y0: r.box[1] * 1000, x1: r.box[2] * 1000, y1: r.box[3] * 1000 })), at = { x: (R[0].x0 + R[0].x1) / 2, y: (R[0].y0 + R[0].y1) / 2, a: 0 };
  states['camera.demo_cleaner_map'] = { entity_id: 'camera.demo_cleaner_map', state: 'idle', last_updated: new Date().toISOString(), attributes: { rooms: R, vacuum_position: at, charger_position: { x: R[0].x0 + 300, y: R[0].y0 + 300, a: 90 }, virtual_walls: [{ x0: at.x, y0: at.y, x1: at.x + 900, y1: at.y }] } };
  const k = Object.create(Card), nothing = () => {};
  for (const n of ['getAttribute', 'setAttribute', 'removeAttribute', 'toggleAttribute', 'dispatchEvent', 'addEventListener', 'removeEventListener']) Object.defineProperty(k, n, { value: n === 'getAttribute' ? (a) => (a === 'data-design' ? '2' : null) : n.endsWith('Listener') ? (n[0] === 'a' ? add : rem) : nothing, writable: true });
  Object.defineProperty(k, 'isConnected', { value: true }); Object.defineProperty(k, 'dataset', { value: {} }); Object.defineProperty(k, 'shadowRoot', { value: el() });
  const hass = { entities, states, devices, areas: {}, config: { latitude: 60, longitude: 18 }, connected: true, user: { is_admin: false }, callWS: async () => null };
  Object.assign(k, { _config: { idle_neighbourhood: 'dolt', weather: 'weather.home' }, _data: data, _hass: hass, _hassLive: hass, _level: { shadows: true, point: 4, tex: 512, structure: false }, _maxTex: 512, _displayMode: 1, _e: 1, _q: 'high', _visible: true,
    _canvas: el(), _frame_el: el(), _card: el(), _panel: el(), _with: el(), _chipsEl: el(), _readOut: async () => null, _writeTo: async () => {}, _others: async () => {}, _drawNow: nothing, _message: nothing, _updateChips: nothing, _ovRow: () => el(), _ovTakeAway: nothing, _lat: nothing, _floorAssign: nothing, _neighbourVision: nothing, _size: nothing, _profileApply: nothing, _fnChanged: nothing, _controls: { target: new THREE.Vector3(4, 1, 3), update() {} }, _cam: new THREE.PerspectiveCamera(45, 1.6, 0.5, 500), _night: 0.5,
    _renderer: { localClippingEnabled: false, shadowMap: {}, domElement: { width: 1280, height: 800 }, capabilities: { getMaxAnisotropy: () => 1, maxTextureSize: 4096 }, getSize: (v) => v.set(1280, 800), getPixelRatio: () => 1 } });
  return k;
}
function census(k) {   // the same bookkeeping as renderer.info.memory: known from the first frame it is drawn until dispose()
  const alive = { geo: new Set(), mat: new Set(), tex: new Set() }, reg = (s, x) => { if (!x || s.has(x)) return; s.add(x); const f = () => { x.removeEventListener('dispose', f); s.delete(x); }; x.addEventListener('dispose', f); };
  return () => { let n = 0; k._scen.traverse((o) => { n++; if (o.geometry) reg(alive.geo, o.geometry); for (const m of [].concat(o.material || [])) { reg(alive.mat, m); for (const p of ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap', 'bumpMap', 'lightMap']) if (m[p]) reg(alive.tex, m[p]); } });
    return { objects: n, geo: alive.geo.size, mat: alive.mat.size, tex: alive.tex.size, listeners: listeners.n }; };
}

const settle = () => new Promise((r) => setTimeout(r, 2));
const { moduleFile } = await import(W + 'fn/field-names.js');
const { Picture } = await import(W + 'fn/idle-board.js');
const { StoreyClip } = await import(W + 'fn/floors.js');

// the layers that stop when the screen rests and start again when it wakes, and those that go on
const LAYERS = ['season', 'show', 'plants', 'zigbee', 'network', 'sensors', 'compass', 'throughWall', 'plotBoundary', 'lawn', 'sun', 'weather', 'surroundings', 'tree', 'isOpen', 'robots', 'roomName'];
for (const [where, neighbours] of [['cut at the plot', 'dolt'], ['faded neighbours', 'svagt']]) test('forty rests, ' + where + ': nothing in the house grows', async (t) => {
  for (const n of ['error', 'warn']) t.mock.method(console, n, quiet);
  const k = await home('flat-two-levels'); k._config.idle_neighbourhood = neighbours; k._buildScen(k._data);
  const count = census(k), clip = new StoreyClip(k), modules = await Promise.all(LAYERS.map(async (id) => (await import(W + 'fn/' + moduleFile(id) + '.js')).default)), seen = [];
  const whole = () => ({ ...count(), materials: k._allMat.length, textures: k._textures.length, pick: k._pickGoal.length, cut: clip.materials.size });
  let robots = 0, needles = 0;
  for (let i = 0; i < 40; i++) {
    k._hass.states['weather.home'].state = ['rainy', 'sunny', 'snowy', 'fog'][i % 4];
    k._hass.states['vacuum.demo_cleaner'] = { ...k._hass.states['vacuum.demo_cleaner'], state: i % 3 ? 'cleaning' : 'docked' };
    const on = []; for (const m of modules) { const s = typeof m === 'function' ? new m() : Object.create(m); await s.start({ card: k, hass: k._hass, admin: true, rotation: k.shadowRoot }); s.update?.(k._hass); on.push(s); }   // awake
    clip.update({ n: 2, h: 2.7 }, i % 2); await settle(); count(); robots = k._robotLayer?.grp.children.length; needles = on.at(-1).needles.poster.length;
    for (const s of on) s.stop?.(); clip.update(null, -1);
    const p = new Picture(k); await p.turnedOn(null); count(); p.update(); p.of(); await settle();   // resting
    // the light map of the rooms is worked out once, a little at a time: the counting starts when it is there, however quick the computer's clock is
    if (i === 3) { const map = () => k._scen.getObjectByName('ljuskarta_indoor'); for (const t0 = performance.now(); performance.now() - t0 < 15000 && !map();) await settle(); assert.ok(map(), 'the light map was worked out'); }
    if (i % 4 === 3) seen.push(whole());
  }
  assert.ok(seen[0].geo > 30 && k._zbMesh.size > 0, 'the house and its devices were built');
  assert.ok(robots > 2 && needles > 3, 'the robot vacuum and the room names were drawn');
  assert.deepEqual(seen.at(-1), seen[1]);
});

/** Everything that is drawn, in its order: shapes, places, colours and what they are called. */
async function drawnAs(k) {
  const { createHash } = await import('node:crypto'), h = createHash('sha256'); let n = 0; k._scen.updateMatrixWorld(true);
  k._scen.traverse((o) => { if (!o.isMesh) return; n++; const g = o.geometry; h.update(JSON.stringify([o.name, o.matrixWorld.elements, o.visible, o.castShadow, o.receiveShadow, [o.material].flat().map((m) => [m.color?.getHex(), m.opacity, m.transparent, m.visible, m.userData])])); for (const a of [...Object.values(g.attributes), g.index]) if (a) h.update(Buffer.from(a.array.buffer, a.array.byteOffset, a.array.byteLength)); });
  h.update(JSON.stringify([Object.keys(k._meshPerName), k._pickGoal.map((m) => m.name), Object.keys(k._roomGroup), k._floor.length, k._windowPane.length, k._snow.length])); return [n, h.digest('hex')];
}
test('a house that is built a little at a time is the one that is built at once, and one that is stopped on the way leaves nothing', async (t) => {
  for (const n of ['error', 'warn']) t.mock.method(console, n, quiet);
  const once = await home('show-home'), parts = await home('show-home'), k = parts; once._buildScen(once._data); const want = await drawnAs(once); assert.ok(want[0] > 40, `${want[0]} meshes`); k._startId = 1;
  for (const stop of [1, 2, 4]) { const before = Object.keys(k).sort(); let n = 0; assert.equal(await k._buildInParts(k._data, 1, async () => { if (++n === stop) k._startId = 2; }), false); assert.deepEqual(Object.keys(k).sort(), before, `stopped after ${stop}`); assert.equal(k._scen, undefined); k._startId = 1; }
  let steps = 0; assert.equal(await k._buildInParts(k._data, 1, async () => { steps++; assert.equal(k._scen, undefined, 'a house that is not ready is never seen'); }), true); assert.ok(steps > 2, `${steps} parts`); assert.deepEqual(await drawnAs(k), want);
});
