import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAIN_SHAPES, UPRIGHT, kindHeight, kindOf, plainShape } from '../custom_components/windowlit/www/windowlit/fn/zigbee-shapes.js';

const shows = (...list) => list.map((x, i) => { const [domain, dc] = x.split('.'); return { ent: `${domain}.thing_${i}`, dc }; });
// a type for each shape, as the layer asks for them
const TYPES = { bulb: 'e27', plug: 'plug_circular', remote: 'dimmer_hue', contact: 'magnet_large', motion: 'motion_pir', thermometer: 'thermo_sonoff', smoke: 'smokeAlarm', gas: 'gasAlarm', soil: 'soilSensor', air: 'airSensor', light: 'lightSensor', lock: 'read' };

test('every plain shape is small, solid, centred and at most 300 triangles', () => {
  assert.equal(PLAIN_SHAPES.length, 20);
  const seen = new Set();
  for (const name of PLAIN_SHAPES) {
    const m = plainShape(TYPES[name] || name);
    assert.ok(m, name); assert.ok(!seen.has(m), `${name} shares its shape with another`); seen.add(m);
    assert.ok(m.t.length <= 300, `${name}: ${m.t.length} triangles`);
    assert.ok(m.p.every(Number.isFinite) && m.p.length % 3 === 0, name);
    assert.ok(m.f.every((c) => /^#[0-9a-f]{6}$/.test(c)) && m.f.length >= 2, `${name}: colours`);
    const at = (i) => m.p.slice(i * 3, i * 3 + 3), n = m.p.length / 3; let volume = 0;
    for (const [a, b, c, f] of m.t) {
      assert.ok([a, b, c].every((i) => i >= 0 && i < n) && f < m.f.length, `${name}: a triangle points outside`);
      const [p, q, r] = [at(a), at(b), at(c)];
      volume += (p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0])) / 6;
    }
    assert.ok(volume > 0, `${name} is inside out`);
    // every edge is met by one going the other way: no hole, no triangle turned inwards
    const edges = new Map(), key = (i) => at(i).join();
    for (const [a, b, c] of m.t) for (const [x, y] of [[a, b], [b, c], [c, a]]) { const k = [key(x), key(y)]; if (k[0] !== k[1]) { edges.set(k.join('|'), (edges.get(k.join('|')) || 0) + 1); } }
    for (const [k, v] of edges) assert.equal(edges.get(k.split('|').reverse().join('|')), v, `${name}: an open edge`);
    for (const axis of [0, 1, 2]) {
      const v = m.p.filter((_, i) => i % 3 === axis), low = Math.min(...v), high = Math.max(...v);
      assert.ok(high - low <= 770, `${name} is ${high - low} mm`);
      assert.ok(Math.abs(high + low) / 2 <= Math.max(10, (high - low) * 0.35), `${name} is not centred`);
    }
  }
});

test('the most telling sensor decides, a leak before a temperature', () => {
  for (const [list, kind] of [
    [['sensor.temperature', 'binary_sensor.moisture'], 'leak'], [['sensor.temperature', 'binary_sensor.smoke'], 'smokeAlarm'], [['switch', 'siren', 'binary_sensor.smoke'], 'smokeAlarm'],
    [['binary_sensor.window', 'climate', 'sensor.temperature'], 'thermostat'], [['switch', 'sensor.volume_flow_rate', 'binary_sensor.moisture'], 'valve'], [['switch', 'sensor.power'], 'plug_circular'],
    [['sensor.illuminance', 'binary_sensor.occupancy'], 'motion_pir'], [['sensor.distance', 'binary_sensor.occupancy'], 'presence'], [['sensor.illuminance', 'binary_sensor.presence'], 'presence'], [['sensor.illuminance', 'binary_sensor.motion'], 'motion_pir'], [['light', 'binary_sensor.motion'], 'e27'],
    [['binary_sensor.door', 'binary_sensor.vibration'], 'magnet_large'], [['sensor.temperature', 'sensor.moisture'], 'soilSensor'], [['sensor.humidity', 'sensor.pm25'], 'airSensor'],
  ]) { assert.equal(kindOf(shows(...list)), kind, list.join(' + ')); assert.equal(kindOf(shows(...list.reverse())), kind, 'in any order: ' + list.join(' + ')); }
});

test('what nothing tells stays unknown, and rain is not a leak', () => {
  for (const list of [[], ['sensor.battery'], ['sensor.power'], ['binary_sensor.tamper'], ['number'], ['update'], ['sensor.pressure'], ['sensor.gas']]) assert.equal(kindOf(shows(...list)), 'unknown', list.join());
  assert.equal(kindOf([{ ent: 'binary_sensor.garden_rain', dc: 'moisture' }]), 'unknown');
  assert.equal(kindOf([{ ent: 'binary_sensor.garden_rain', dc: 'moisture' }, { ent: 'sensor.garden_light', dc: 'illuminance' }]), 'lightSensor');
  assert.equal(kindOf(shows('cover.garage')), 'module', 'a door opener is not a blind');
  assert.equal(plainShape('unknown'), null);
  assert.equal(plainShape('constructor'), null);
});

test('Zigbee2MQTT gives motion and presence the same class, and the id tells them apart', () => {
  assert.equal(kindOf([{ ent: 'binary_sensor.hall_occupancy', dc: 'occupancy' }]), 'motion_pir');
  assert.equal(kindOf([{ ent: 'binary_sensor.hall_presence', dc: 'occupancy' }]), 'presence');
  assert.equal(kindOf([{ ent: 'switch.garden', dc: undefined }, { ent: 'binary_sensor.garden_valve_state', dc: 'opening' }]), 'valve');
  assert.equal(kindOf([{ ent: 'binary_sensor.shed_opening', dc: 'opening' }]), 'magnet_large');
});

test('each kind sits where such a thing sits', () => {
  assert.ok(kindHeight('leak') < 0.05); assert.ok(kindHeight('presence') > 2.2); assert.ok(kindHeight('blind') > 2);
  assert.equal(kindHeight('thermostat', 'Bedroom'), 0.5);
  for (const n of ['Wall thermostat', 'Väggtermostat', 'Golvvärme badrum', 'Floor heating']) assert.equal(kindHeight('thermostat', n), 1.4, n);
  assert.ok(kindHeight('fan', 'Ceiling fan') > 2); assert.ok(kindHeight('fan', 'Luftrenare') < 0.5);
  assert.equal(kindHeight('e27'), null, 'the heights that were there before are left alone');
  for (const type of UPRIGHT) { assert.ok(plainShape(type), type); assert.notEqual(kindHeight(type), null, type); }
});
