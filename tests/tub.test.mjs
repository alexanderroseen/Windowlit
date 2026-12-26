/* A hot tub that is connected to its thermostat: the sign with degrees, the words, the lid on a lock as before, and the bubbles. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.document ??= { hidden: false, createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
const W = '../custom_components/windowlit/www/windowlit/', THREE = await import(W + 'three.module.min.js');
const { bubblesOf, fitsWork, workOf, workState, workText } = await import(W + 'fn/item-state.js'), { signShape, updateSign } = await import(W + 'fn/thing-signs.js'), { placeOn } = await import(W + 'fn/tub.js');
const spa = (state, attributes) => ({ entity_id: 'climate.tub', state, attributes }), h = { config: { unit_system: { temperature: '°F' } } };

test('the thermostat says how warm the water is and where it is going', () => {
  const at = (state, a, home = null) => { const x = spa(state, a), s = workState('hotTub', x); return [s.sign, workText(home, 'hotTub', x)]; };
  assert.deepEqual(at('heat', { hvac_action: 'heating', current_temperature: 36.6, temperature: 39 }), ['warming', 'Heating · 37 → 39 °C']);
  assert.deepEqual(at('heat', { hvac_action: 'idle', current_temperature: 39, temperature: 39 }), ['degrees', 'On · 39 °C']);
  assert.deepEqual(at('heat', { current_temperature: 102, temperature: 104 }, h), ['degrees', 'On · 102 °F'], 'one that never says if it heats');
  assert.deepEqual(at('off', { current_temperature: 21, temperature: 39 }), ['', 'Switched off · 21 °C']);
  assert.deepEqual(at('heat', { hvac_action: 'heating', current_temperature: null, temperature: 39 }), ['heat', 'Heating'], 'null is not 0 degrees');
  assert.deepEqual(at('heat', { hvac_action: 'heating', current_temperature: 40, temperature: 39 }), ['heat', 'Heating · 40 °C'], 'never an arrow that goes down while it heats');
  assert.deepEqual(at('heat', { hvac_action: 'heating', current_temperature: 38.8, temperature: 39 }), ['heat', 'Heating · 39 °C'], 'nor from 39 to 39');
  assert.deepEqual(at('unavailable', { current_temperature: 39 }), ['', 'Not responding']);
});
test('a tub on a lock only has a lid, and works for nothing else', () => {
  assert.equal(workOf('hotTub', 'lock.x'), ''); assert.equal(workOf('hotTub', 'climate.x'), 'bath'); assert.equal(workOf('hotTub', 'water_heater.x'), 'bath'); assert.equal(workOf('washer', 'binary_sensor.x'), 'cycle');
  assert.equal(fitsWork('hotTub', 'lock.x'), false); assert.equal(fitsWork('roundTub', 'climate.x'), true); assert.equal(fitsWork('pool', 'switch.x'), false);
});
test('the switch for the bubbles is found in the same device and nowhere else', () => {
  const e = (entity_id, device_id, translation_key) => [entity_id, { entity_id, device_id, translation_key }], of = (...l) => bubblesOf({ entities: Object.fromEntries([e('climate.tub', 'a'), ...l]) }, 'climate.tub');
  assert.equal(of(e('switch.spa_power', 'a'), e('switch.spa_bubbles', 'a')), 'switch.spa_bubbles'); assert.equal(of(e('switch.other_bubbles', 'b')), ''); assert.equal(of(e('switch.x', 'a', 'airjet')), 'switch.x');
  assert.equal(of(e('sensor.bubble_hours', 'a')), ''); assert.equal(bubblesOf({}, 'climate.tub'), ''); assert.equal(bubblesOf(null, 'climate.tub'), '');
});
test('the name of the bath says nothing about its switches: "AirJet Spa" has no bubbles because its filter runs', () => {
  const bath = (dev, list) => bubblesOf({ devices: { d: dev }, entities: Object.fromEntries(['climate.x', ...Object.keys(list)].map((e) => [e, { entity_id: e, device_id: 'd' }])), states: Object.fromEntries(Object.entries(list).map(([e, friendly_name]) => [e, { state: 'on', attributes: { friendly_name } }])) }, 'climate.x');
  const only = { 'switch.airjet_spa_filter': 'AirJet Spa Filter', 'switch.airjet_spa_heater': 'AirJet Spa Heater', 'switch.airjet_spa_power': 'AirJet Spa Power', 'switch.airjet_spa': 'AirJet Spa' };
  assert.equal(bath({ name: 'AirJet Spa' }, only), ''); assert.equal(bath({ name: 'AirJet Spa' }, { ...only, 'switch.airjet_spa_bubbles': 'AirJet Spa Bubbles' }), 'switch.airjet_spa_bubbles'); assert.equal(bath({ name: 'AirJet Spa' }, { ...only, 'switch.airjet_spa_airjet': 'AirJet Spa AirJet' }), 'switch.airjet_spa_airjet');
  assert.equal(bath({ name: 'AirJet Spa', name_by_user: 'Pool' }, { 'switch.airjet_spa_filter': 'Pool Filter', 'switch.airjet_spa_power': 'Pool Power' }), '', 'renamed by its owner'); assert.equal(bath({ name: 'AirJet Spa' }, { 'switch.air_jet_power': 'Air Jet power' }), '', 'a part of the name');
  assert.equal(bath({ name: 'Bubbelpool' }, { 'switch.bubbelpool_pump': 'Bubbelpool Pump', 'switch.bubbelpool_bubblor': 'Bubbelpool Bubblor' }), 'switch.bubbelpool_bubblor'); assert.equal(bath({ name: 'Whirlpool' }, { 'switch.whirlpool_airjet_filter': 'Whirlpool AirJet filter' }), '');
});
test('every figure can be written, stays on its plate, and two temperatures are two signs', () => {
  const seen = new Set(); for (const [sign, text] of [['degrees', '39°'], ['degrees', '-1°'], ['degrees', '104°'], ['warming', '37>39°'], ['warming', '20>68°'], ['warming', '54>104°'], ...[...'0123456789'].map((x) => ['degrees', `${x}°`])]) {
    const { p, c } = signShape(sign, 0, text), xs = p.filter((_, k) => k % 2 === 0), ys = p.filter((_, k) => k % 2); assert.ok(p.every(Number.isFinite)); assert.equal(c.length, p.length / 2);
    assert.ok(Math.max(...ys) <= 0.5001 && Math.min(...ys) >= -0.5001, text); assert.ok(p.length / 6 < 1500, `${text}: ${p.length / 6}`);
    const plate = p.slice(0, 2 * 3 * 32).filter((_, k) => k % 2 === 0); assert.equal(Math.max(...xs), Math.max(...plate), 'the figures are inside the plate'); seen.add(p.map((v) => v.toFixed(2)).join());
  }
  assert.equal(seen.size, 16);
});
const TYPES = JSON.parse(await readFile(new URL(W + 'fn/catalog.json', import.meta.url), 'utf8')).types;
function tub(type, more = {}) {
  const scene = new THREE.Scene(), mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 0.9, 2), new THREE.MeshBasicMaterial()); scene.add(mesh); let drawn = 0;
  const states = {}, k = { _scen: scene, _meshPerName: { fm_t: [mesh] }, _stat: (e) => states[e], _drawNow() { drawn++; }, _hass: { states, entities: { 'climate.tub': { entity_id: 'climate.tub', device_id: 'a' }, 'switch.b': { entity_id: 'switch.b', device_id: 'a', translation_key: 'bubbles' } } } };
  const f = { type, ent: 'climate.tub', x: 1, y: 0, z: 2, aimDir: 30, m: TYPES[type].m, ...more };
  return { k, mesh, states, scene, drawn: () => drawn, set(bubbles, a = { hvac_action: 'idle', current_temperature: 39, temperature: 39 }) { states['climate.tub'] = spa('heat', a); states['switch.b'] = { entity_id: 'switch.b', state: bubbles }; return updateSign(k, 'fm_t', f); }, effect: () => mesh.children.find((x) => x.name === 'tub_bubbles') };
}
test('bubbles only while the switch is on, on the water, and nothing is left when they stop or the scene is built again', async () => {
  for (const type of ['hotTub', 'yardSpa', 'roundTub']) {
    const t = tub(type); assert.equal(t.set('off'), true, 'the sign'); assert.equal(t.effect(), undefined); assert.equal(t.set('off'), false, 'no change, nothing drawn');
    assert.equal(t.set('on'), true); const g = t.effect(); assert.ok(g); assert.equal(g.children.length, type === 'roundTub' ? 3 : 2); assert.ok(g.position.y > 0.5 && g.position.y < 1); assert.equal(t.set('on'), false);
    await new Promise((ok) => setTimeout(ok, 250)); assert.ok(t.drawn() >= 2, 'it moves'); assert.equal(t.set('unavailable'), true); assert.equal(t.effect(), undefined); const n = t.drawn(); await new Promise((ok) => setTimeout(ok, 250)); assert.equal(t.drawn(), n, 'and stands still');
    t.set('on'); t.k._scen = new THREE.Scene(); await new Promise((ok) => setTimeout(ok, 150)); assert.equal(t.effect(), undefined, 'the old scene');
  }
  const shut = tub('hotTub', { open: false }); shut.set('on'); assert.equal(shut.effect(), undefined, 'the lid is on'); const pool = tub('pool'); pool.set('on'); assert.equal(pool.effect(), undefined);
  for (let k = 0; k < 400; k++) { const [x, z] = placeOn({ r: 0.7 }, k), [u, v] = placeOn({ x: 0.9, z: 0.5 }, k); assert.ok(Math.hypot(x, z) <= 0.7 && Math.abs(u) <= 0.9 && Math.abs(v) <= 0.5); }
});
test('degrees are read near by, and heating also far away', () => {
  const t = tub('hotTub'), cam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 320), size = (far) => { const m = t.mesh.userData.sign; cam.position.set(0, 1, far); cam.updateMatrixWorld(); m.onBeforeRender(null, null, cam); return m.scale.x; };
  t.set('off'); assert.ok(size(8) > 0.2); assert.ok(size(60) < 0.001); t.set('off', { hvac_action: 'heating', current_temperature: 37, temperature: 39 }); assert.equal(t.mesh.userData.sign.userData.key, 'warming 37>39°'); assert.ok(size(60) > 0.2);
});
