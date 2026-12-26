import test from 'node:test';
import assert from 'node:assert/strict';

// The layer Zigbee devices, drawn without a page: what the devices of a home turn into, and that what somebody placed stays where it is.
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get() {}, define() {} };
const W = '../custom_components/windowlit/www/windowlit/';
const THREE = await import(W + 'three.module.min.js');
let ownFile = null;
globalThis.fetch = async () => (ownFile ? { ok: true, json: async () => ownFile } : { ok: false, status: 404 });
const { Methods, zbHeight } = await import(W + 'fn/zigbee3d.js');

const DEVICES = {
  leak: ['Sink', { 'sensor.sink_temperature': 'temperature', 'binary_sensor.sink_leak': 'moisture', 'sensor.sink_battery': 'battery' }],
  smoke: ['Hall smoke', { 'binary_sensor.hall_smoke': 'smoke' }],
  radiator: ['Bedroom radiator', { 'binary_sensor.radiator_window': 'window', 'climate.radiator': undefined }],
  known: ['Old alarm', { 'binary_sensor.old_smoke': 'smoke' }, 'SMSZB-120'],
  odd: ['Something', { 'sensor.odd_battery': 'battery' }],
};
function card(pos = {}) {
  const hass = { devices: {}, entities: {}, states: {}, areas: { hall: { name: 'Hall' } } };
  for (const [id, [name, shows, model]] of Object.entries(DEVICES)) {
    hass.devices[id] = { id, name, area_id: 'hall', model_id: model || 'X-' + id, identifiers: [['mqtt', 'zigbee2mqtt_0x' + id]] };
    for (const [e, dc] of Object.entries(shows)) { hass.entities[e] = { entity_id: e, device_id: id, ...(dc === 'battery' ? { entity_category: 'diagnostic' } : {}) }; hass.states[e] = { state: '20', attributes: { device_class: dc } }; }
  }
  const button = { setAttribute() {}, hidden: true }, k = Object.create(Methods.prototype);
  return Object.assign(k, {
    _hass: hass, _scen: new THREE.Scene(), _displayMode: 1, _saved: structuredClone(pos), _meshPerName: {}, _allMat: [], _textures: [],
    _data: { zigbee: { X0: 0, Y0: 0, W: 100, H: 100, OX: 0, OY: 0, ppm: 10, ratio: 1, zone: { hall: [10, 10, 60, 60] }, outdoor: [] }, hooks: { lampObject: {} }, room: [], regions: {} },
    shadowRoot: { querySelector: () => button }, _panel: { querySelector: () => null, querySelectorAll: () => [] },
    _zbRes: { slab: new THREE.SpriteMaterial(), errorRing: new THREE.SpriteMaterial(), sign: new THREE.SpriteMaterial(), mat: new THREE.MeshBasicMaterial(), line: new THREE.LineBasicMaterial(), dash: new THREE.BufferGeometry(), clear: new THREE.Object3D(), geo: {} },
    isAdmin: () => true, _isHidden: () => false, _withoutMotion: () => true, _turnApply() {}, _drawNow() {}, _message() {}, _error(t, e) { throw e || new Error(t); },
    async _readOut() { return structuredClone(this._saved); }, async _others(key, change) { change(this._saved); },
  });
}
const part = (k, id) => k._zbMesh.get(id), height = (k, id) => Math.round(part(k, id).position.y * 1000) / 1000;
const draw = async (pos) => { const k = card(pos); await k._zigbee(true); return k; };

test('devices nobody has placed get their own shape and sit where such a thing sits', async () => {
  const k = await draw();
  assert.deepEqual(Object.keys(DEVICES).map((id) => part(k, id).userData.type), ['leak', 'smokeAlarm', 'thermostat', 'smokeAlarm', 'unknown']);
  assert.deepEqual(Object.keys(DEVICES).map((id) => height(k, id)), [0.01, 2.38, 0.5, 2.38, 1.2]);
  const shape = (id) => part(k, id).userData.mesh.geometry;
  assert.equal(new Set(['leak', 'smoke', 'radiator', 'odd'].map(shape)).size, 4);
  for (const id of ['leak', 'smoke', 'radiator']) { const colours = shape(id).getAttribute('color'); assert.ok(new Set(Array.from(colours.array, (v) => v.toFixed(2))).size > 5, id + ' has its colours'); }
});

test('a device placed before is not moved, not even in height', async () => {
  const k = await draw({ leak: [40, 40], smoke: [42, 40], radiator: [44, 40], known: [46, 40], odd: [48, 40] });
  assert.deepEqual([part(k, 'leak').position.x, part(k, 'leak').position.z], [4, 4]);
  assert.deepEqual(Object.keys(DEVICES).map((id) => height(k, id)), [1.2, 1.2, 2, 2.38, 1.2]);   // the heights of the version before
  assert.equal(part(k, 'leak').userData.type, 'leak', 'it looks like what it is all the same');
});

test('a device that is placed now stays at the height it was placed at', async () => {
  const k = await draw();
  part(k, 'leak').position.set(3, 0.01, 3);
  assert.equal(await k._zbSave('leak'), true);
  assert.deepEqual(k._saved.leak, [30, 30, 0.01]);
  const again = await draw(k._saved);
  assert.deepEqual(part(again, 'leak').position.toArray().map((v) => Math.round(v * 1000) / 1000), [3, 0.01, 3]);
  const old = await draw({ leak: [40, 40] });
  part(old, 'leak').position.x = 5; await old._zbSave('leak');
  assert.equal(height(await draw(old._saved), 'leak'), 1.2, 'moving one from before sideways leaves its height');
});

test('a sensor that is connected to a thing in the home is drawn on the thing, small, and nowhere else', async () => {
  DEVICES.move = ['Hall motion', { 'sensor.move_battery': 'battery', 'sensor.move_lux': 'illuminance', 'binary_sensor.move': 'occupancy' }]; DEVICES.bulb = ['Lamp', { 'light.bulb': undefined }];
  try {
    const box = (x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05)); m.geometry.computeBoundingBox(); m.position.set(x, y, z); return [m]; };
    const put = async (link, pos) => { const k = card(pos); k._data.hooks.lampObject = link; k._meshPerName = { fm_move0001: box(3, 2.1, 1), fm_lamp0001: box(1, 1, 1) }; await k._zigbee(true); return k; }, spot = (k, id) => part(k, id).position.toArray().map((v) => Math.round(v * 100) / 100);
    for (const pos of [{}, { move: [50, 50, 1.2] }]) {
      const k = await put({ fm_move0001: 'binary_sensor.move' }, pos); assert.deepEqual(spot(k, 'move'), [3, 2.1, 1], 'also when its first entity is another one, and when it was placed by hand before'); assert.equal(part(k, 'move').userData.discrete, true);
      assert.equal([...k._zbMesh.keys()].filter((id) => id === 'move').length, 1); assert.deepEqual(k._saved, pos, 'nothing is saved');
    }
    const free = await put({}, { move: [50, 50, 1.2] }); assert.deepEqual(spot(free, 'move'), [5, 1.2, 5], 'without the connection it is where it was placed'); assert.equal(part(free, 'move').userData.discrete, false);
    const lamp = await put({ fm_lamp0001: 'light.bulb' }, { bulb: [50, 50, 1.2] }); assert.deepEqual([spot(lamp, 'bulb')[0], spot(lamp, 'bulb')[2]], [5, 5], 'a lamp as before');
  } finally { delete DEVICES.move; delete DEVICES.bulb; }
});
test('known models keep their type and height', () => { for (const [type, h] of [['smokeAlarm', 2.38], ['soilSensor', 0.4], ['lightSensor', 1.6], ['read', 1.05], ['unknown', 1.2]]) assert.equal(zbHeight(type, 'x'), h, type); });

test('a home with shapes of its own keeps them, and the rest get the plain ones', async () => {
  ownFile = { smokeAlarm: { p: [0, 0, 0, 100, 0, 0, 0, 100, 0], t: [[0, 1, 2, 0]], f: ['#ff0000'] } };
  try {
    const k = await draw();
    assert.equal(part(k, 'smoke').userData.mesh.geometry.getAttribute('position').count, 3);
    assert.ok(part(k, 'leak').userData.mesh.geometry.getAttribute('position').count > 100);
  } finally { ownFile = null; }
});

test('a Zigbee lamp hangs or stands where its name says in more languages, and one that is placed is not moved', async () => {
  for (const [type, name, h] of [['e27', 'Stehlampe Wohnzimmer', 1.4], ['e27', 'Gulvlampe stue', 1.4], ['e27', 'Lampadaire salon', 1.4], ['e27', 'Lampa podłogowa', 1.4], ['e27', 'Jalkalamppu', 1.4], ['e27', 'Wandleuchte Flur', 1.8], ['e27', 'Vegglampe gang', 1.8], ['e27', 'Applique couloir', 1.8], ['e27', 'Tischlampe', 1], ['e27', 'Bordlampe', 1], ['e27', 'Lámpara de mesa', 1], ['e27', 'Lampada da comodino', 1], ['e27', 'Deckenlampe Küche', 2.25], ['e27', 'Kattovalaisin', 2.25]]) { assert.equal(zbHeight(type, name), h, name); assert.equal(zbHeight(type, name, true), 2.25, name); }
  const lamp = async (pos) => { const k = card(pos); k._hass.devices.lamp = { id: 'lamp', name: 'Stehlampe', area_id: 'hall', model_id: 'X-lamp', identifiers: [['mqtt', 'zigbee2mqtt_0xlamp']] }; k._hass.entities['light.stehlampe'] = { entity_id: 'light.stehlampe', device_id: 'lamp' }; k._hass.states['light.stehlampe'] = { state: 'on', attributes: {} }; await k._zigbee(true); return height(k, 'lamp'); };
  assert.equal(await lamp(), 1.4); assert.equal(await lamp({ lamp: [20, 20] }), 2.25, 'placed without a height'); assert.equal(await lamp({ lamp: [20, 20, 0.7] }), 0.7);
});
