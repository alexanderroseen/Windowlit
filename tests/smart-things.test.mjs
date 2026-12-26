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
  ['motionSensor', 'binary_sensor.x', 'motion', ['on'], ['off'], []], ['cornerMotionSensor', 'binary_sensor.x', 'occupancy', ['on'], ['off'], []], ['ceilingMotionSensor', 'binary_sensor.x', 'presence', ['on'], ['off'], []], ['motionSensor', 'binary_sensor.x', 'moving', ['on'], ['off'], []],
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
test('a tap on a robot or a motion sensor shows how it is and sends nothing, whatever the state is', async () => {
  for (const [type, ent, states] of [['robotVacuum', 'vacuum.x', ['docked', 'cleaning', 'paused', 'error', 'unavailable']], ['robotMower', 'lawn_mower.x', ['docked', 'mowing', 'paused', 'error', 'unknown']], ['motionSensor', 'binary_sensor.x', ['on', 'off', 'unavailable']]]) for (const state of states) {
    const { k } = home({ fm_thing001: item(type, { ent }) }), sent = [], shown = []; k._hass = { states: say(ent, state), callService: (...a) => { sent.push(a); }, callWS: async (m) => { sent.push(m); } };
    Object.defineProperties(k, { profileAllows: { value: () => true }, _moreInfo: { value: (e) => shown.push(e) }, _name: { value: (e) => e }, _fn: { value: null }, getAttribute: { value: () => null } });
    const c = Object.assign(Object.create(Control.prototype), { k, timeTravel: () => false, receipt() {} }); for (let i = 0; i < 3; i++) c.press(ent); await new Promise((ok) => setTimeout(ok));
    assert.equal(c.controllable(ent), null, ent); assert.deepEqual(sent, [], `${ent} ${state}`); assert.deepEqual(shown, [ent, ent, ent], `${ent} ${state}`);
  }
});
test('a connected motion sensor has its mark on the thing, and only there', () => {
  const { k } = home({ fm_move0001: item('motionSensor', { ent: 'binary_sensor.hall', x: 4, z: 3, y: 2.1 }), fm_move0002: item('ceilingMotionSensor', { ent: 'binary_sensor.hall', x: 1, z: 1, y: 2.4 }) }), at = k._entAnchor();
  assert.deepEqual(Object.keys(at), ['binary_sensor.hall']); const p = at['binary_sensor.hall']; assert.ok(Math.abs(p.x - 4) < 0.05 && Math.abs(p.z - 3) < 0.05 && p.y > 2, JSON.stringify(p));
  const see = (...on) => { const h = home(Object.fromEntries(on.map((ent, i) => ['fm_move000' + (i + 3), item('motionSensor', { ent, y: 2.1 })]))).k, ids = ['binary_sensor.hall_motion', 'binary_sensor.hall_radar', 'binary_sensor.hall_moving'];
    h._hass = { devices: { a: { id: 'a', name: 'Hall sensor' } }, entities: Object.fromEntries(ids.map((entity_id) => [entity_id, { entity_id, device_id: 'a' }])), states: { ...say(ids[0], 'on', { device_class: 'motion' }), ...say(ids[1], 'on', { device_class: 'presence' }), ...say(ids[2], 'on', { device_class: 'moving' }) } }; h._config = {};
    return h._entSubset().map((x) => [x.id, x.cat]); };
  assert.deepEqual(see(), [['binary_sensor.hall_motion', 'motion']], 'one mark for each device, as before');
  for (const id of ['binary_sensor.hall_radar', 'binary_sensor.hall_moving']) assert.deepEqual(see(id), [[id, 'motion']], 'the one that is connected has the mark, so that it sits on the thing');
});
test('what can be connected says what it will show', () => {
  const states = { ...say('binary_sensor.smoke', 'off', { device_class: 'smoke' }), ...say('binary_sensor.wan', 'on', { device_class: 'connectivity' }), ...say('lock.door', 'locked'), ...say('alarm_control_panel.home', 'disarmed'), ...say('switch.plug', 'off'), ...say('binary_sensor.hall', 'off', { device_class: 'motion' }), ...say('binary_sensor.desk', 'on', { device_class: 'presence' }), ...say('humidifier.air', 'on', { device_class: 'humidifier' }), ...say('humidifier.cellar', 'on', { device_class: 'dehumidifier' }) };
  for (const [type, ent, text, found] of [['smokeAlarm', 'binary_sensor.smoke', 'It shines red when there is smoke', ['binary_sensor.smoke']], ['wifiRouter', 'binary_sensor.wan', 'The lamps shine when it answers', ['binary_sensor.wan']], ['smartLock', 'lock.door', 'The lamp shines when it is not locked', ['lock.door']], ['alarmPanel', 'alarm_control_panel.home', 'The lamp shines when the alarm is on', ['alarm_control_panel.home']],
    ['motionSensor', 'binary_sensor.hall', 'The lamp shines when something moves', ['binary_sensor.desk', 'binary_sensor.hall']], ['coffeeMaker', 'switch.plug', 'The lamp shines when it is on', ['switch.plug']], ['humidifier', 'humidifier.air', 'A sign shows when it is working', ['humidifier.air', 'switch.plug']], ['patioHeater', '', 'A sign shows when it is working', []]]) {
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
// ---------- a robot from the catalogue that is connected to its own ----------
const LINKED = { skip: !(TYPES.robotVacuum.linking && TYPES.robotMower.linking) && 'catalog.json does not say yet that a robot can be connected' };
TYPES.robotVacuum.linking ||= 'vacuum'; TYPES.robotMower.linking ||= 'lawn_mower';   // the row in catalog.json belongs to another branch of the work: ut/konto2/u112
/* Two vacuums and a mower. The connected things stand further away from the docks than the others do. */
function robotHome(more = {}) {
  const layer = { fm_rob00001: item('robotVacuum', { x: 1, z: 1, ent: 'vacuum.b' }), fm_rob00002: item('robotVacuum', { x: 1.4, z: 1, ent: 'vacuum.a' }), fm_mow00001: item('robotMower', { x: 4, z: 3, ent: 'lawn_mower.m' }), ...more }, ent = Object.entries(layer).filter(([, f]) => f.type === 'robotVacuum' && f.ent).map(([id, f]) => [id, f.ent]);
  for (const [id] of ent) delete layer[id].ent;   // connected when the house stands: lamp-build.js does not know the word vacuum before the patch
  const h = home(layer), k = h.k; for (const [id, e] of ent) layer[id].ent = e;
  k._hass = { states: { ...say('vacuum.a', 'cleaning'), ...say('vacuum.b', 'docked'), ...say('lawn_mower.m', 'mowing') } };
  const L = Object.assign(Object.create(robots.default), { k, time: false, robot: new Map([['vacuum.a', { v: null, dock: [1, 1] }], ['vacuum.b', { v: null, dock: [1.4, 1] }], ['lawn_mower.m', { v: null, mower: true }]]) });
  const seen = () => Object.keys(layer).filter((id) => h.meshes(id).length && h.meshes(id).every((m) => m.visible)).map((id) => id.slice(3)), drawn = (...ids) => { for (const [id, o] of L.robot) o.v = ids.includes(id) ? {} : null; L.ownRobots(); return seen(); };
  return { ...h, L, layer, seen, drawn };
}
test('of two robots side by side the connected one is put away, not the closest', () => {
  const { drawn } = robotHome(), all = ['rob00001', 'rob00002', 'mow00001']; assert.deepEqual(drawn(), all, 'nobody knows where they are: the things stand there');
  assert.deepEqual(drawn('vacuum.a'), ['rob00001', 'mow00001']); assert.deepEqual(drawn('vacuum.b'), ['rob00002', 'mow00001']); assert.deepEqual(drawn('vacuum.a', 'vacuum.b'), ['mow00001']); assert.deepEqual(drawn('lawn_mower.m'), ['rob00001', 'rob00002']); assert.deepEqual(drawn(), all);
});
test('the things come back when the layer is shut and in Time travel, and go when it is opened again', () => {
  const { L, drawn, seen } = robotHome(); drawn('vacuum.a', 'vacuum.b', 'lawn_mower.m'); assert.deepEqual(seen(), []); L.ownRobots(true); assert.equal(seen().length, 3); L.ownRobots(); assert.equal(seen().length, 0); L.time = true; L.ownRobots(); assert.equal(seen().length, 3);
});
test('a robot without a connection hides the closest that is free, and one that is gone from Home Assistant ties nobody', () => {
  const free = robotHome({ fm_rob00003: item('robotVacuum', { x: 4, z: 1 }) }); free.L.robot.set('vacuum.c', { v: {}, dock: [1, 1] }); free.L.ownRobots(); assert.deepEqual(free.seen(), ['rob00001', 'rob00002', 'mow00001'], 'the connected ones are closer, but somebody else is them');
  const { k, L, drawn, seen } = robotHome(); drawn('vacuum.a', 'lawn_mower.m'); assert.deepEqual(seen(), ['rob00001']); delete k._hass.states['vacuum.a']; delete k._hass.states['lawn_mower.m']; L.robot.delete('vacuum.a'); L.robot.delete('lawn_mower.m'); L.ownRobots(); assert.equal(seen().length, 3, 'the devices are removed: their things are furniture');
  k._hass.states['vacuum.new'] = { state: 'cleaning' }; L.robot.set('vacuum.new', { v: {}, dock: [1.4, 1] }); L.ownRobots(); assert.deepEqual(seen(), ['rob00001', 'mow00001'], 'the new one is where the old one was');
});
test('a mower that nobody is connected to is found at the station, never the one that belongs to another', () => {
  const { L, seen } = { ...robotHome({ fm_mow00002: item('robotMower', { x: 4.2, z: 3 }) }) }; L.standIn(true, { x: 4, z: 3 }, 'lawn_mower.other'); assert.deepEqual(seen(), ['rob00001', 'rob00002', 'mow00001']); L.standIn(false, { x: 4, z: 3 }, 'lawn_mower.other');
  L.standIn(true, { x: 4, z: 3 }, 'lawn_mower.m'); assert.equal(seen().length, 4, 'the connected one is put away by ownRobots, where it is drawn');
});
test('a tap on the thing opens the panel of the robot, and what is in front of it goes first', () => {
  const { k, L } = robotHome(), hit = { ent: null, entity: 'vacuum.a', plant: null, camera: null }; const set = (o) => { for (const [n, v] of Object.entries(o)) Object.defineProperty(k, n, { value: v, configurable: true }); };
  set({ _pickUpEnt: () => hit.ent, _pickUpEntity: () => hit.entity, _pickUpAlways: () => hit.plant, _cctvLayer: { pickUp: () => hit.camera } });
  assert.equal(L.pickUpConnected({}), 'vacuum.a'); hit.entity = null; hit.ent = 'vacuum.b'; assert.equal(L.pickUpConnected({}), 'vacuum.b', 'its symbol'); hit.ent = 'binary_sensor.door'; hit.entity = 'vacuum.a'; assert.equal(L.pickUpConnected({}), null);
  hit.ent = null; hit.plant = 'fig'; assert.equal(L.pickUpConnected({}), null); hit.plant = null; hit.camera = 'yard'; assert.equal(L.pickUpConnected({}), null); hit.camera = null; hit.entity = 'lawn_mower.m'; assert.equal(L.pickUpConnected({}), null, 'the mower opens the ordinary panel, connected or not');
  hit.entity = 'light.a'; assert.equal(L.pickUpConnected({}), null); hit.entity = 'vacuum.a'; L.robot.delete('vacuum.a'); assert.equal(L.pickUpConnected({}), null, 'removed');
});
test('a robot is no lamp: it is not counted, does not shine and is not in the lights of the room', () => {
  const { k, d } = robotHome({ fm_lamp0001: item('floorLamp', { ent: 'light.a' }) }); k._hass.states['light.a'] = { state: 'on', attributes: {} }; k._lamps = []; k._outdoor = [];
  assert.deepEqual(linksOf(TYPES.robotVacuum), ['vacuum']); assert.deepEqual(linksOf(TYPES.robotMower), ['lawn_mower']);
  k._lampInit(); assert.deepEqual(k._lampFm.map(([e]) => e), ['light.a']); assert.deepEqual([...k._lampM.keys()].filter((e) => !e.startsWith('light.')), []); assert.deepEqual(k._thingFm.map(([e]) => e).sort(), ['lawn_mower.m']);
  assert.ok(d.object.filter((o) => /^fm_(rob|mow)/.test(o.n)).every((o) => o.d.every((p) => p.dark !== false))); assert.deepEqual((d.lamps || []).filter((l) => !/^light\./.test(l.entity || l.ent || 'light.')), []); assert.deepEqual(d.room[0].light, []);
});
test('the text beside the connection says what happens to a robot', () => {
  const { k, layer } = robotHome(), html = (type, ent) => LAMP.lampConnectHtml.call(Object.assign(Object.create(LAMP), { k: Object.assign(k, { _name: (e) => e }), layer: () => layer }), { type, ent, id: 'fm_new00001' });
  Object.defineProperty(k, '_newerList', { value: [], configurable: true }); assert.match(html('robotVacuum', 'vacuum.a'), /It is put away while the robot is shown where it is, and tapping it opens it/); assert.doesNotMatch(html('robotMower', 'lawn_mower.m'), /Stripes/); assert.doesNotMatch(html('robotVacuum'), /lamp off/);
});
test('a robot can be chosen, connected to its own kind and saved', LINKED, () => {
  const { k, d } = home({ fm_rob00001: item('robotVacuum', { ent: 'vacuum.a' }), fm_mow00001: item('robotMower', { ent: 'lawn_mower.m' }) }); k._lamps = []; k._outdoor = []; k._lampInit();
  assert.deepEqual(d.hooks.lampObject, { fm_rob00001: 'vacuum.a', fm_mow00001: 'lawn_mower.m' }); assert.equal(k._lampFm.length, 0); assert.deepEqual(k._thingFm.map(([e]) => e).sort(), ['lawn_mower.m', 'vacuum.a']); assert.ok(d.object.filter((o) => /^fm_/.test(o.n)).every((o) => o.d.every((p) => p.dark)));
  for (const [type, ent, ok] of [['robotVacuum', 'vacuum.a', true], ['robotVacuum', 'lawn_mower.m', false], ['robotVacuum', 'light.a', false], ['robotVacuum', 'switch.a', false], ['robotMower', 'lawn_mower.m', true], ['robotMower', 'vacuum.a', false], ['vacuumDock', 'vacuum.a', false]]) assert.equal(validItems('fm_new00001', item(type, { ent })) === true, ok, `${type} ${ent}`);
});
