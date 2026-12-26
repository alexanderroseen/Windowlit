// The vacuum and the mower of the show home are connected: drawn once, and a tap tells how they are and starts nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const elements = {}, soft = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' ? 10 : k === 'data' ? new Uint8ClampedArray(4) : soft), apply: () => soft, set: () => true });
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } }; globalThis.matchMedia ??= () => ({ matches: true });
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => soft }) };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const { layerOn, linksOf, types, TYPES } = await import(W + 'fn/kit.js'); await types(json);
const { Control } = await import(W + 'fn/control.js'), robots = (await import(W + 'fn/robots.js')).default, { demoSource } = await import(W + 'datasource/demo.js'), { asNew } = await import(W + 'fn/old-words.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];
const THREE = (await import(W + 'overview.js')).THREE, VACUUM = 'vacuum.demo_cleaner', MOWER = 'lawn_mower.demo_mower';

/** The robots of the show home in a house of one room, with the layer of robots as the card starts it. */
async function show() {
  const plan = await asNew(JSON.parse(await readFile(new URL(W + 'demo_homes/show-home.json', import.meta.url), 'utf8'))), source = await demoSource({ plan, planName: 'show-home', language: 'en', permanent: false }), all = await source.readOut('sg_foremal');
  const layer = Object.fromEntries(Object.entries(all).filter(([, f]) => /^robot(Vacuum|Mower)$/.test(f.type))), asked = [], shown = [];
  const floor = { n: 'golv_hall', d: [{ m: 'white', p: [0, 0, 0, 500, 0, 0, 500, 0, 400, 0, 0, 400], i: [0, 1, 2, 0, 2, 3] }] }, ROOM = { id: 'hall', nameLabel: 'Hall', floor: 'golv_hall', box: [0, 0, 5, 4], windowPane: [], light: [] };
  const { d } = layerOn({ ceilHeight: 2.5, room: [ROOM], roomGroups: [], hooks: { lampObject: {} }, snow: {}, openings: [], entityList: { garageDoor: {} }, material: { white: { c: '#ffffff' } }, groups: { roof: [], wall: [] }, object: [floor], outdoorLamps: [], regions: {}, zigbee: { X0: 0, Y0: 0, W: 1, H: 1, OX: 0, OY: 0, ppm: 100, zone: {}, poly: {}, outdoor: [] } }, layer);
  const hass = source.hass; hass.callService = (...a) => { asked.push(a); return Promise.resolve(); };
  const k = Object.create(Card.prototype), stop = new Error('built'); Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [], _fmStorage: layer, _data: d, _hass: hass, _hassLive: hass, _config: {}, _entChoice: new Set(), _hiddenOnes: {} });
  Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _poleVision: { value() {} }, _drawNow: { value() {} }, _isHidden: { value: () => false }, _withoutMotion: { value: () => true }, _childMode: { value: () => false }, profileAllows: { value: () => true },
    _showEnt: { value: (id) => shown.push([id, k._entMesh.get(id).userData.t.desc]) }, dispatchEvent: { value: (e) => shown.push(['Home Assistant', e.detail.entityId]) }, _dragOngoing: { value: () => false }, _readOut: { value: async () => null }, _nameRead: { value: async () => {} } });
  assert.throws(() => k._buildScen(d), (e) => e === stop);
  const L = Object.assign(Object.create(robots), { k, robot: new Map(), saver: new Map(), savedChoice: new Map(), insp: new Map(), rkarta: {}, grp: new THREE.Group(), draw() {}, retrieveImages() {}, drawSaver() {}, drawPanel() { shown.push([this.selected, 'its panel']); } }); k._robotLayer = L;
  const seen = (type) => Object.keys(layer).filter((id) => layer[id].type === type && k._meshPerName[id].every((m) => m.visible)).length, bodies = () => L.grp.children.filter((x) => /^robot_/.test(x.name)).map((x) => x.name.slice(6));
  k._control = Object.assign(Object.create(Control.prototype), { k, timeTravel: () => false });
  return { source, hass, layer, k, L, seen, bodies, asked, shown };
}

test('both are connected to their own device in the show home, and to nothing else', async () => {
  const { layer, hass } = await show(), of = (t) => Object.values(layer).filter((f) => f.type === t).map((f) => f.entity || f.ent);
  assert.deepEqual(of('robotVacuum'), [VACUUM]); assert.deepEqual(of('robotMower'), [MOWER]); for (const f of Object.values(layer)) { assert.ok(linksOf(TYPES[f.type]).includes((f.entity || f.ent).split('.')[0])); assert.equal(hass.states[f.entity || f.ent].state, 'docked'); }
});

test('each is drawn once: where it stands, or by the layer when somebody knows where it is', async () => {
  const { L, k, hass, seen, bodies } = await show(), count = (type, id) => seen(type) + bodies().filter((x) => x === id).length;
  L.update(hass); assert.deepEqual([...L.robot.keys()].sort(), [MOWER, VACUUM]); assert.deepEqual(bodies(), []); assert.equal(count('robotVacuum', VACUUM), 1); assert.equal(count('robotMower', MOWER), 1);
  // a home that says in which room the vacuum is: the layer draws it there, and the thing by the wall is put away
  const s = { ...hass.states, [VACUUM]: { ...hass.states[VACUUM], state: 'cleaning' }, 'sensor.demo_cleaner_current_room': { entity_id: 'sensor.demo_cleaner_current_room', state: 'Hall', attributes: {} } }; k._hass = k._hassLive = { ...hass, states: s };
  L.update(k._hass); assert.deepEqual(bodies(), [VACUUM]); assert.equal(seen('robotVacuum'), 0); assert.equal(count('robotVacuum', VACUUM), 1); assert.equal(count('robotMower', MOWER), 1);
  k._hass = k._hassLive = hass; L.update(hass); assert.equal(seen('robotVacuum'), 1); assert.deepEqual(bodies(), []);
});

test('a tap on the vacuum opens its panel, a tap on the mower says how it is, and neither of them starts', async () => {
  const { L, k, hass, source, asked, shown } = await show(); L.update(hass);
  for (const n of ['_highlight', '_floorColor', '_updateChips']) Object.defineProperty(k, n, { value() {} }); Object.defineProperties(k, { _pickUpEnt: { value: () => null }, _pickUpAlways: { value: () => null }, _pickUpEntity: { value: () => VACUUM } }); k._panel = { hidden: true, querySelector: () => null };
  assert.equal(L.pickUpConnected({}), VACUUM); try { L.show(VACUUM); } catch (e) { /* the rest is the panel of the browser */ } assert.deepEqual(shown[0], [VACUUM, 'its panel']); shown.length = 0;
  assert.equal(k._control.controllable(VACUUM), null); assert.equal(k._control.controllable(MOWER), null);
  assert.equal(k._control.press(MOWER), false); for (let i = 0; i < 50 && !shown.length; i++) await new Promise((ok) => setTimeout(ok, 10));
  assert.equal(shown.length, 1); assert.equal(shown[0][0], MOWER, 'told by the card, for Home Assistant does not know it'); assert.match(shown[0][1], /^(docked|in winter storage|charging.*|at .*)$/i);
  assert.equal(k._control.press(MOWER), false); assert.equal(shown.length, 2, 'the second time at once'); assert.equal(shown[1][0], MOWER);
  assert.deepEqual(asked, []); for (const id of [VACUUM, MOWER]) assert.equal(source.hass.states[id].state, 'docked');
});
