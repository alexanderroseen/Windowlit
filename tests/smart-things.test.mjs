/* Smart things from the catalogue: their lamp says how it is, one tap never changes a lock, an alarm or a heater, and nothing is seen twice when the card has a layer of its own for the same thing. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const { TYPES, layerOn, linksOf, types, validItems } = await import(W + 'fn/kit.js'); await types(json);
const { default: movable } = await import(W + 'fn/movable.js'), thing = await import(W + 'fn/movable-thing.js'), { Control } = await import(W + 'fn/control.js'), { LAMP } = await import(W + 'fn/lamp-items.js'), robots = await import(W + 'fn/robots.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];

const ROOM = { id: 'hall', nameLabel: 'Hall', floor: 'golv_hall', box: [0, 0, 5, 4], windowPane: [], light: [] };
const floor = { n: 'golv_hall', d: [{ m: 'white', p: [0, 0, 0, 500, 0, 0, 500, 0, 400, 0, 0, 400], i: [0, 1, 2, 0, 2, 3] }] };
const item = (type, more = {}) => ({ type, nameLabel: TYPES[type].nameLabel, x: 2, z: 1, y: 0, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ...more });
const say = (entity_id, state, attributes = {}) => ({ [entity_id]: { entity_id, state, attributes, last_changed: new Date(Date.now() - 6e4).toISOString() } });
function home(layer) {
  const data = { ceilHeight: 2.5, room: [ROOM], roomGroups: [], hooks: { lampObject: {} }, snow: {}, openings: [], entityList: { garageDoor: {} }, material: { white: { c: '#ffffff' } }, groups: { roof: [], wall: [] }, object: [floor], outdoorLamps: [] };
  const { d } = layerOn(data, layer), k = Object.create(Card.prototype), stop = new Error('built');
  Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [], _fmStorage: layer, _data: d, _hass: { states: {} } });
  Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _poleVision: { value() {} }, _drawNow: { value() {} }, _isHidden: { value: () => false } });
  assert.throws(() => k._buildScen(d), (e) => e === stop); const m = Object.assign(Object.create(movable), { k });
  const at = async (states) => { k._hass = { states }; m.update(); await new Promise((ok) => setTimeout(ok)); thing.update(k); };
  const signs = () => { let n = 0; k._scen.traverse((o) => { if (o.name === 'thing_sign') n++; }); return n; };
  return { k, d, at, signs, meshes: (id = Object.keys(layer)[0]) => k._meshPerName[id] };
}
/* type, entity, class, states where the lamp shines, where it is dark, where it shines red. */
const LAMPS = [
  ['smokeAlarm', 'binary_sensor.x', 'smoke', ['on'], ['off'], []], ['videoDoorbell', 'binary_sensor.x', 'occupancy', ['on'], ['off'], []], ['wifiRouter', 'binary_sensor.x', 'connectivity', ['on'], ['off'], []], ['meshNode', 'binary_sensor.x', 'connectivity', ['on'], ['off'], []],
  ['networkCabinet', 'binary_sensor.x', 'running', ['on'], ['off'], []], ['nasBox', 'binary_sensor.x', 'connectivity', ['on'], ['off'], []], ['coffeeMaker', 'switch.x', undefined, ['on'], ['off'], []], ['coffeeMaker', 'binary_sensor.x', 'running', ['on'], ['off'], []],
  ['smartLock', 'lock.x', undefined, ['unlocked', 'open'], ['locked'], ['jammed']], ['alarmPanel', 'alarm_control_panel.x', undefined, ['armed_away', 'armed_night', 'pending'], ['disarmed', 'arming'], ['triggered']],
];
test('the lamp of a smart thing shines when it should, is dark when nobody knows, and the thing is not a lamp in the room', async () => {
  for (const [type, ent, device_class, on, off, red] of LAMPS) {
    const f = item(type, { ent }), h = home({ fm_thing001: f }), led = h.meshes().filter((m) => m.userData.r === 'led'); assert.equal(validItems('fm_thing001', f), true, type); assert.equal(led.length, 1, type);
    const lit = () => led[0].material.emissiveIntensity > 0 && led[0].material.emissive.getHex(), own = led[0].material.color.getHex(), tone = () => h.meshes().filter((m) => m !== led[0]).map((m) => m.material.emissive?.getHex() || 0), before = tone();
    for (const [states, want] of [[off, 0], [on, own], [['unavailable', 'unknown'], 0], [red, 0xe0412b], [off, 0]]) for (const s of states) { await h.at(say(ent, s, { device_class })); assert.equal(lit() || 0, want, `${type} ${s}`); assert.deepEqual(tone(), before, `${type}: only the lamp shines`); assert.equal(h.signs(), 0); }
    h.k._outdoor = []; h.k._roomAt = () => ROOM; Object.defineProperty(h.k, '_lampFixtures', { value() {} }); h.k._lampInit(); assert.deepEqual(h.k._lampFm, [], type);
  }
});
test('one tap never changes a lock, an alarm, a smoke alarm, the network or what heats', () => {
  for (const [type, row] of Object.entries(TYPES)) if (/^(smartLock|alarmPanel|smokeAlarm|videoDoorbell|wifiRouter|meshNode|networkCabinet|nasBox|patioHeater|infraredHeater|portableAirConditioner)$/.test(type)) {
    assert.ok(linksOf(row).length, type);
    for (const d of linksOf(row)) {
      const ent = d + '.x', h = home({ fm_thing001: item(type, { ent }) }), c = Object.create(Control.prototype); h.k._hass = { states: say(ent, 'on') }; Object.defineProperties(h.k, { profileAllows: { value: () => true }, _moreInfo: { value() {} } }); Object.assign(c, { k: h.k }); c.timeTravel = () => false;
      assert.equal(c.controllable(ent), null, `${type} ${ent}`);
      if (/^(lock|alarm_control_panel|climate)$/.test(d)) assert.equal(c.tells(ent), true, `${type} ${ent}: a tap tells how it is`);
    }
  }
});
test('what can be connected says what it will show', () => {
  const states = { ...say('binary_sensor.smoke', 'off', { device_class: 'smoke' }), ...say('binary_sensor.wan', 'on', { device_class: 'connectivity' }), ...say('lock.door', 'locked'), ...say('alarm_control_panel.home', 'disarmed'), ...say('switch.plug', 'off'), ...say('humidifier.air', 'on', { device_class: 'humidifier' }), ...say('humidifier.cellar', 'on', { device_class: 'dehumidifier' }) };
  for (const [type, ent, text, found] of [['smokeAlarm', 'binary_sensor.smoke', 'It shines red when there is smoke', ['binary_sensor.smoke']], ['wifiRouter', 'binary_sensor.wan', 'The lamps shine when it answers', ['binary_sensor.wan']], ['smartLock', 'lock.door', 'The lamp shines when it is not locked', ['lock.door']], ['alarmPanel', 'alarm_control_panel.home', 'The lamp shines when the alarm is on', ['alarm_control_panel.home']],
    ['coffeeMaker', 'switch.plug', 'The lamp shines when it is on', ['switch.plug']], ['humidifier', 'humidifier.air', 'A sign shows when it is working', ['humidifier.air', 'switch.plug']], ['patioHeater', '', 'A sign shows when it is working', []]]) {
    const u = item(type), e = Object.assign(Object.create(LAMP), { k: { _hass: { states }, _name: (x) => x }, layer: () => ({}), draft: u }); e.lampConnectHtml(u); assert.deepEqual((e.entEntries || []).map((x) => x.e).sort(), found, type); if (ent) assert.match(e.lampConnectHtml({ ...u, ent }), new RegExp(text), type);
  }
});
test('the symbol of a sensor sits on the thing it is connected to, and the list has one row for the two', () => {
  const layer = { fm_smoke001: item('smokeAlarm', { ent: 'binary_sensor.smoke', nameLabel: 'Smoke alarm upstairs', x: 3, z: 2, y: 2.4 }), fm_lamp0001: item('floorLamp', { ent: 'light.a' }) }, { k } = home(layer), at = k._entAnchor();
  assert.deepEqual(Object.keys(at), ['binary_sensor.smoke'], 'a lamp has no symbol of its own'); assert.ok(Math.abs(at['binary_sensor.smoke'].x - 3) < 0.05 && Math.abs(at['binary_sensor.smoke'].z - 2) < 0.05 && at['binary_sensor.smoke'].y > 2.3); assert.deepEqual(Object.keys(k._entAnchor('binary_sensor.smoke')), ['binary_sensor.smoke']);
  assert.equal(k._entItemsName('fm_smoke001'), 'Smoke alarm upstairs');
  let html = ''; const ul = { set innerHTML(v) { html = v; } }, det = { querySelector: (s) => (s === 'ul' ? ul : { textContent: '' }) }, rows = () => [...html.matchAll(/data-e="([^"]+)"/g)].map(([, e]) => e);
  const part = { visible: true, position: { x: 3, z: 2 }, userData: { id: 'binary_sensor.smoke', nameLabel: 'Smoke', cat: 'fire', t: { desc: 'no smoke' }, items: 'fm_smoke001' } };
  k._hass = { states: { ...say('binary_sensor.smoke', 'off', { device_class: 'smoke' }), ...say('light.a', 'off') } }; k._lampM = new Map(); k._lampFm = [['light.a', {}]]; k._entChoice = new Set(['lamps', 'fire']); k._entMesh = new Map([['binary_sensor.smoke', part]]);
  Object.defineProperties(k, { shadowRoot: { value: { querySelector: () => det, activeElement: null } }, _entOnCat: { value: (c) => k._entChoice.has(c) } });
  k._entListDraw(true); assert.deepEqual(rows(), ['light.a', 'binary_sensor.smoke']); assert.match(html, /Smoke alarm upstairs/);
  part.visible = false; k._entListDraw(true); assert.deepEqual(rows(), ['light.a', 'binary_sensor.smoke'], 'without the symbol, the thing is the row');
});
test('a robot and its dock from the catalogue are not drawn a second time by the layer', () => {
  const layer = { fm_dock0001: item('vacuumDock', { x: 1, z: 1 }), fm_rob00001: item('robotVacuum', { x: 1.1, z: 1.3 }), fm_rob00002: item('robotVacuum', { x: 4, z: 3 }), fm_lamp0001: item('floorLamp') };
  const DOCK = /^(vacuumDock|dock)$/; assert.equal(robots.closestOwn(layer, DOCK, [1.3, 1.2], { max: 0.8 }), 'fm_dock0001'); assert.equal(robots.closestOwn(layer, DOCK, [4, 3], { max: 0.8 }), null, 'a dock in another room is another dock'); assert.equal(robots.closestOwn({}, DOCK, [1, 1]), null);
  const gone = (...l) => [...robots.standIns(layer, l)]; assert.deepEqual(gone({ drawn: true, dock: [1, 1] }), ['fm_rob00001']); assert.deepEqual(gone({ drawn: true, dock: [4, 3] }, { drawn: true, dock: [3.8, 3] }), ['fm_rob00002', 'fm_rob00001'], 'one each'); assert.deepEqual(gone({ drawn: false, dock: [1, 1] }), [], 'a robot that is not drawn hides nothing'); assert.deepEqual(gone({ drawn: true, pos: [4, 2.8] }), ['fm_rob00002']);
  const { k, meshes } = home(layer), L = Object.assign(Object.create(robots.default), { k, time: false, robot: new Map([['vacuum.a', { v: {}, dock: [1, 1] }]]) }), seen = (id) => meshes(id).every((m) => m.visible);
  L.ownRobots(); assert.deepEqual(['fm_rob00001', 'fm_rob00002', 'fm_dock0001'].map(seen), [false, true, true]); L.ownRobots(); assert.equal(seen('fm_rob00001'), false);
  L.robot.get('vacuum.a').v = null; L.ownRobots(); assert.equal(seen('fm_rob00001'), true, 'nobody knows where it is: the placed one stands there'); L.robot.get('vacuum.a').v = {}; L.ownRobots(); L.ownRobots(true); assert.equal(seen('fm_rob00001'), true, 'the layer is shut');
});
