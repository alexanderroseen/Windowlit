/* A switch or a dimmer drawn on the wall, connected to the lamp or the switch in Home Assistant that it stands for: a button for it, and never a lamp. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), kit = await import(W + 'fn/kit.js'), { TYPES, givesLight, isSwitch, layerOn, linksOf, validItems } = kit;
await kit.types(json); await kit.templates({ fm_a: { type: 'rockerSwitch' }, fm_b: { type: 'wallDimmer' }, fm_c: { type: 'floorLamp' } });
const { itemState } = await import(W + 'fn/item-state.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];

const ROOM = { id: 'hall', nameLabel: 'Hall', floor: 'golv_hall', box: [0, 0, 5, 4], windowPane: [], light: [] };
const floor = { n: 'golv_hall', d: [{ m: 'white', p: [0, 0, 0, 500, 0, 0, 500, 0, 400, 0, 0, 400], i: [0, 1, 2, 0, 2, 3] }] };
const item = (type, more = {}) => ({ type, nameLabel: type, x: 2, z: 1, y: 0, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ...more });
const house = () => ({ ceilHeight: 2.5, room: [ROOM], roomGroups: [], hooks: { lampObject: {} }, snow: {}, openings: [], entityList: { garageDoor: {} }, material: { white: { c: '#ffffff' } }, groups: { roof: [], wall: [] }, object: [floor], outdoorLamps: [] });
function home(layer) {
  const { d } = layerOn(house(), layer), k = Object.create(Card.prototype), stop = new Error('built');
  Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [], _fmStorage: layer, _data: d, _hass: { states: {} } });
  Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _poleVision: { value() {} }, _drawNow: { value() {} }, _lampFixtures: { value() {} }, _throughWall: { value: () => false } });
  assert.throws(() => k._buildScen(d), (e) => e === stop); k._outdoor = []; k._roomAt = () => ROOM; for (const m of k._pickGoal) m.updateMatrixWorld(true); k._lampInit();
  return { k, d };
}

test('a switch and a dimmer can be connected to a switch or a lamp, and to nothing else', () => {
  for (const type of ['rockerSwitch', 'wallDimmer']) {
    assert.ok(isSwitch(type)); assert.deepEqual(linksOf(TYPES[type]), ['switch', 'light']);
    for (const [ent, ok] of [['switch.a', true], ['light.a', true], ['lock.a', false], ['binary_sensor.a', false]]) { assert.equal(validItems('fm_switch01', item(type, { ent })) === true, ok, type + ent); assert.equal(givesLight(type, ent), false); }
    for (const e of ['light.a', 'switch.a']) { assert.deepEqual(itemState(type, { entity_id: e, state: 'on', attributes: {} }), { known: true, v: 1 }); assert.equal(itemState(type, { entity_id: e, state: 'unavailable', attributes: {} }).known, false); }
  }
});
for (const type of ['rockerSwitch', 'wallDimmer']) test(`${type}: the lamp keeps its own place, and the switch is a button for it`, () => {
  const lamp = { fm_lamp0001: item('floorLamp', { ent: 'light.a', x: 4, z: 3 }) }, sw = { fm_switch01: item(type, { ent: 'light.a', y: 1, x: 1 }) };
  for (const layer of [{ ...lamp, ...sw }, { ...sw, ...lamp }]) {
    const { k, d } = home(layer); assert.deepEqual(d.hooks.lampObject, { fm_lamp0001: 'light.a' }); assert.equal(d.clickable.fm_switch01, 'light.a');
    assert.deepEqual(k._lampFm.map(([e, L]) => [e, L.nameLabel]), [['light.a', 'fm_lamp0001']]); assert.deepEqual(k._thingFm.map(([e, L]) => [e, L.nameLabel]), [['light.a', 'fm_switch01']]);
    assert.ok(k._lamps.length); assert.equal(k._lamps.length, home(lamp).k._lamps.length, 'the switch does not shine');
  }
});
test('a lamp that only has a switch is still a lamp without a place of its own', () => {
  const { k, d } = home({ fm_switch01: item('rockerSwitch', { ent: 'light.a', y: 1 }) }); assert.deepEqual(d.hooks.lampObject, {}); assert.equal(k._lampFm.length, 0); assert.equal(k._thingFm.length, 1);
});
test('a lamp that the house itself draws stays when a switch on the wall is connected to it', () => {
  const d0 = house(); d0.object.push({ n: 'lampa_hall', d: [{ m: 'white', p: [0, 200, 0, 20, 200, 0, 20, 200, 20], i: [0, 1, 2] }] }); d0.hooks.lampObject.lampa_hall = 'light.a';
  const { d } = layerOn(d0, { fm_switch01: item('rockerSwitch', { ent: 'light.a', y: 1 }) }); assert.ok(d.object.some((o) => o.n === 'lampa_hall')); assert.equal(d.hooks.lampObject.lampa_hall, 'light.a');
});
test('a switch in Home Assistant has its symbol where the switch sits', () => {
  const { k, d } = home({ fm_switch01: item('rockerSwitch', { ent: 'switch.a', y: 1 }) }); assert.deepEqual(d.hooks.lampObject, { fm_switch01: 'switch.a' }); assert.equal(d.clickable, undefined); assert.deepEqual(k._entCatalogue(), [['switch.a', 'fm_switch01']]);
});
test('a tap on the switch or right beside it asks for the lamp; somebody who looks for a lamp finds the lamp', () => {
  const { k } = home({ fm_switch01: item('rockerSwitch', { ent: 'light.a', y: 1 }) }), cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  cam.position.set(2, 3, 9); cam.lookAt(2, 0.5, 1); cam.updateMatrixWorld(); Object.assign(k, { _cam: cam, _ray: new THREE.Raycaster(), _canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) } });
  const c = k._thingFm[0][1].c0.clone().project(cam), at = (dx) => ({ clientX: (c.x + 1) * 200 + dx, clientY: (1 - c.y) * 200 });
  assert.equal(k._pickUpEntity(at(0)), 'light.a'); assert.equal(k._pickUpEntity(at(20)), 'light.a'); assert.equal(k._pickUpEntity(at(120)), null); assert.equal(k._pickUpEntity(at(20), { light: true, radius: 24, max: 1 }), null);
});
