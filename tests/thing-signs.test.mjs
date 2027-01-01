/* The home as the card builds it, with machines connected: a sign comes and goes, the thing itself keeps its shape, nothing is a lamp, and the list says what every thing is. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), { TYPES, layerOn, linksOf, types, validItems } = await import(W + 'fn/kit.js'); await types(json);
const { workOf, WORK_LINKS } = await import(W + 'fn/item-state.js'), { signShape, showThing, updateThing } = await import(W + 'fn/thing-signs.js'), { default: movable } = await import(W + 'fn/movable.js'), thing = await import(W + 'fn/movable-thing.js'), { Control } = await import(W + 'fn/control.js');
const { default: furnish } = await import(W + 'fn/furnish-module.js'), { LAMP } = await import(W + 'fn/lamp-items.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];

const ROOM = { id: 'hall', nameLabel: 'Hall', floor: 'golv_hall', box: [0, 0, 5, 4], windowPane: [], light: [] };
const floor = { n: 'golv_hall', d: [{ m: 'white', p: [0, 0, 0, 500, 0, 0, 500, 0, 400, 0, 0, 400], i: [0, 1, 2, 0, 2, 3] }] };
const item = (type, more = {}) => ({ type, nameLabel: TYPES[type].nameLabel, x: 2, z: 1, y: 0, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ...more });
const say = (entity_id, state, attributes = {}, last_changed = new Date(Date.now() - 6e4).toISOString()) => ({ [entity_id]: { entity_id, state, attributes, last_changed } });
function home(layer) {
  const data = { ceilHeight: 2.5, room: [ROOM], roomGroups: [], hooks: { lampObject: {} }, snow: {}, openings: [], entityList: { garageDoor: {} }, material: { white: { c: '#ffffff' } }, groups: { roof: [], wall: [] }, object: [floor], outdoorLamps: [] };
  const { d } = layerOn(data, layer), k = Object.create(Card.prototype), stop = new Error('built'); let drawn = 0;
  Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [], _fmStorage: layer, _data: d, _hass: { states: {} } });
  Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _poleVision: { value() {} }, _drawNow: { value: () => { drawn++; } } });
  assert.throws(() => k._buildScen(d), (e) => e === stop); const m = Object.assign(Object.create(movable), { k }), id0 = Object.keys(layer)[0];
  const at = async (states) => { k._hass = { states }; m.update(); await new Promise(resolve => setImmediate(resolve)); thing.update(k); };
  const signs = () => { const l = []; k._scen.traverse((o) => { if (o.name === 'thing_sign') l.push(o); }); return l; };
  /* Everything the renderer would be asked to draw: one call for each mesh that is seen. */
  const calls = () => { let n = 0; k._scen.traverseVisible((o) => { if (o.isMesh) n++; }); return n; };
  return { k, d, at, signs, calls, sign: () => signs()[0]?.userData.key || '', meshes: (id = id0) => k._meshPerName[id], drawn: () => drawn };
}
const points = (meshes) => meshes.filter((m) => m.visible).flatMap((m) => { m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix), p = g.attributes.position, c = m.material.color.getHexString(); return Array.from({ length: p.count }, (_, i) => c + [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4) || 0).join()); }).sort();
const POWER = { device_class: 'power', unit_of_measurement: 'W' }, PERCENT = { device_class: 'battery', unit_of_measurement: '%' };
/* One entity for each kind that makes it work, and the sign. */
const WORKS = { cycle: ['sensor.x', 'running', {}, 'run'], heat: ['climate.x', 'heat', { hvac_action: 'heating' }, 'heat'], tank: ['sensor.x', '2000', POWER, 'heat'], pump: ['climate.x', 'cool', { hvac_action: 'cooling' }, 'cool'], air: ['fan.x', 'on', {}, 'air'], dry: ['humidifier.x', 'on', {}, 'dry'], moist: ['humidifier.x', 'on', { device_class: 'humidifier' }, 'air'], battery: ['sensor.x', '64', PERCENT, 'level'], leak: ['binary_sensor.x', 'on', { device_class: 'moisture' }, 'leak'], play: ['media_player.x', 'playing', {}, 'play'], print: ['sensor.x', 'printing', { device_class: 'enum' }, 'print'], thermo: ['climate.x', 'heat', { hvac_action: 'heating' }, 'heat'], bath: ['climate.x', 'heat', { hvac_action: 'heating', current_temperature: 37, temperature: 39 }, 'warming'],
  sauna: ['climate.x', 'heat', { hvac_action: 'heating', current_temperature: 41, temperature: 80 }, 'warming'], fish: ['climate.x', 'auto', { hvac_action: 'heating', current_temperature: 23, temperature: 26 }, 'warming'], post: ['binary_sensor.x', 'on', {}, 'done'], sprinkle: ['valve.x', 'open', {}, 'run'], litter: ['sensor.x', 'dfs', { device_class: 'enum' }, 'error'], flow: ['sensor.x', '300', POWER, 'run'], salt: ['binary_sensor.x', 'on', {}, 'error'], fire: ['sensor.x', '62', { device_class: 'temperature', unit_of_measurement: '°C' }, 'heat'], clean: ['vacuum.x', 'cleaning', {}, 'run'] };
const MACHINES = Object.keys(TYPES).filter((type) => workOf(type) && !/^(show|gauge|food)$/.test(workOf(type)) && linksOf(TYPES[type]).length);   // a projector, a coffee maker, a lock and an alarm panel have no sign: a lamp in them shines. What measures has none either, nor what feeds a pet: a tap says its value

test('every machine keeps its shape, and gets one sign, one more thing to draw, only while there is something to say', async () => {
  assert.equal(MACHINES.length, 74);
  for (const type of MACHINES) for (const aimDir of [0, 130]) {
    const [ent, state, attributes, sign] = WORKS[workOf(type)], plain = home({ fm_plain01: item(type, { aimDir }) }), h = home({ fm_thing001: item(type, { aimDir, ent }) }), shape = points(plain.meshes()), extra = h.calls() - plain.calls();
    assert.equal(validItems('fm_thing001', item(type, { ent })), true, type); assert.ok(extra <= (/^(cycle|bath)$/.test(workOf(type)) ? 2 : 1), `${type} at rest: ${extra}`); if (workOf(type) === 'bath') await h.at({}); const rest = h.calls();
    for (const s of [{}, say(ent, 'unavailable', attributes), say(ent, 'unknown', attributes)]) { await h.at(s); assert.equal(h.signs().length, 0, type); assert.equal(h.calls(), rest); assert.deepEqual(points(h.meshes()), shape, type); }
    await h.at(say(ent, state, attributes)); assert.equal(h.sign().split(' ')[0], sign, type); assert.equal(h.calls(), rest + 1); assert.deepEqual(points(h.meshes()), shape, type);
    const n = h.drawn(); for (let i = 0; i < 4; i++) await h.at(say(ent, state, attributes)); assert.equal(h.drawn(), n, `${type}: nothing is drawn again without a change`);
    await h.at(say(ent, 'unavailable', attributes)); assert.equal(h.signs().length, 0); assert.equal(h.calls(), rest); assert.ok(h.drawn() > n);
  }
});
test('the sign of a stove that reaches the ceiling stands in front of it, and that of a low one above it', async () => {
  for (const [type, tall] of [['roundTiledStove', true], ['cornerTiledStove', true], ['hoodedFireplace', true], ['cornerBrickFireplace', true], ['fireplace', true], ['woodCooker', false]]) {   // the flue of the stove goes up to the ceiling of its room
    const h = home({ fm_thing001: item(type, { ent: 'sensor.x' }) }), [, state, attributes] = WORKS.fire; const box = new THREE.Box3(); for (const m of h.meshes()) box.expandByObject(m); await h.at(say('sensor.x', state, attributes));
    const s = h.signs()[0], at = s.parent.localToWorld(s.position.clone()); assert.equal(at.y < box.max.y, tall, type); if (tall) assert.ok(at.y > 1.4 && at.y < 2, type);
  }
});
test('running and done are two signs, and a power sensor never says done', async () => {
  for (const type of MACHINES.filter((id) => workOf(id) === 'cycle')) {
    const h = home({ fm_thing001: item(type, { ent: 'sensor.x' }) }); for (const [s, sign] of [['running', 'run 0'], ['finished', 'done 0'], ['off', ''], ['running', 'run 0'], ['unknown', '']]) { await h.at(say('sensor.x', s)); assert.equal(h.sign(), sign, type); assert.ok(h.signs().length <= 1); }
    for (const [w, sign] of [['1900', 'run 0'], ['2', ''], ['0', '']]) { await h.at(say('sensor.x', w, POWER)); assert.equal(h.sign(), sign); }
    const door = home({ fm_thing001: item(type, { ent: 'binary_sensor.x' }) }), shut = points(door.meshes()); await door.at(say('binary_sensor.x', 'on', { device_class: 'running' })); assert.equal(door.sign(), 'run 0'); assert.deepEqual(points(door.meshes()), shut);
    await door.at(say('binary_sensor.x', 'on', { device_class: 'door' })); assert.equal(door.sign(), ''); assert.notDeepEqual(points(door.meshes()), shut, 'a door sensor opens the door as before');
  }
});
test('the signs differ in shape, not only in colour, and a battery is drawn again when it changes by a tenth', async () => {
  const outline = (sign, level) => { const { p, c } = signShape(sign, level); assert.ok(p.every((v) => Math.abs(v) <= 0.6 && Number.isFinite(v)) && c.length === p.length / 2 && p.length / 6 < 500, sign); const back = c[0]; return p.map((v) => v.toFixed(2)).join() + back; };
  assert.equal(new Set(['run', 'done', 'heat', 'cool', 'air', 'dry', 'leak', 'level', 'play', 'print', 'error'].map((s) => outline(s, 0.5))).size, 11);
  const h = home({ fm_thing001: item('homeBattery', { ent: 'sensor.x' }) }), seen = []; for (const v of [0, 3, 40, 41, 44, 100]) { await h.at(say('sensor.x', String(v), PERCENT)); seen.push(h.sign()); } assert.deepEqual(seen, ['level 0', 'level 0', 'level 0.4', 'level 0.4', 'level 0.4', 'level 1']); assert.equal(h.drawn(), 3);
});
test('a leak is seen through what is in front, everything else is hidden by it, and signs face the viewer in a readable size', async () => {
  const cam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 320); for (const [type, through] of [['waterLeakSensor', true], ['washer', false], ['airHeatPumpIndoorUnit', false]]) {
    const [ent, state, attributes] = WORKS[workOf(type)], y = TYPES[type].up / 100 || 0, h = home({ fm_thing001: item(type, { ent, y }) }); await h.at(say(ent, state, attributes)); const [m] = h.signs(); assert.equal(m.material.depthTest, !through); assert.equal(m.material.depthWrite, false);
    const box = new THREE.Box3(); for (const q of h.meshes()) box.union(q.geometry.boundingBox || (q.geometry.computeBoundingBox(), q.geometry.boundingBox)); assert.ok(type === 'airHeatPumpIndoorUnit' ? m.position.y < box.min.y : m.position.y > box.max.y);
    for (const far of [3, 40]) { cam.position.set(2, far * 0.7, far * 0.7); cam.lookAt(2, 0, 1); cam.updateMatrixWorld(); m.onBeforeRender(null, null, cam); assert.ok(m.quaternion.angleTo(cam.quaternion) < 1e-6); const part = m.scale.x / (2 * Math.tan(Math.PI / 12) * cam.position.distanceTo(m.position)); assert.ok(m.scale.x >= 0.26 && part > (through ? 0.049 : 0.02), `${type} ${far}: ${part}`); }
  }
});
test('a machine that works is not a lamp, and the list calls things what they are', async () => {
  const layer = { fm_fan00001: item('fan', { ent: 'fan.a' }), fm_heat0001: item('radiator', { ent: 'switch.b' }), fm_spa00001: item('hotTub', { ent: 'lock.c' }), fm_wash0001: item('washer', { ent: 'sensor.d' }), fm_robe0001: item('wardrobe', { ent: 'light.e' }), fm_car00001: item('car', { ent: 'device_tracker.f' }), fm_leak0001: item('waterLeakSensor', { ent: 'binary_sensor.g' }) }, { k, at } = home(layer);
  assert.deepEqual([...new Set(k._lamps.map((l) => l.ent))].filter((e) => /^(fan|switch|sensor|binary)/.test(e)), []); k._outdoor = []; k._roomAt = () => ROOM; Object.defineProperty(k, '_lampFixtures', { value() {} }); k._lampInit(); assert.deepEqual(k._lampFm.map(([e]) => e), ['light.e']); assert.ok(!k._lamps.some((l) => l.ent === 'device_tracker.f'));
  await at({ ...say('fan.a', 'on'), ...say('switch.b', 'off'), ...say('lock.c', 'locked'), ...say('sensor.d', 'finished'), ...say('light.e', 'on'), ...say('device_tracker.f', 'home') });
  let html = ''; const ul = { set innerHTML(v) { html = v; } }, det = { hidden: true, querySelector: (s) => (s === 'ul' ? ul : { textContent: '' }) }, root = { querySelector: () => det, activeElement: null };
  Object.defineProperties(k, { shadowRoot: { value: root }, _entOnCat: { value: (c) => c === 'lamps' }, _isHidden: { value: () => false } }); k._entListDraw(true);
  const listed = [...html.matchAll(/class="(aktiv)?" data-e="([^"]+)">[^<]*<span class="kat">([^<]*)</g)].map(([, on, e, text]) => [e, text, !!on]);
  assert.deepEqual(listed, [['light.e', 'Lamp · on', true], ['fan.a', 'Fan · On', true], ['switch.b', 'Radiator · Turned off', false], ['lock.c', 'Hot tub · Locked', false], ['sensor.d', 'Washing machine · The washing is done', true], ['device_tracker.f', 'Car · Home', false], ['binary_sensor.g', 'Water leak sensor · Not responding', false]]);
});
test('a tap says in words what the machine is doing, and the words follow while the panel is open', async () => {
  const { k, at } = home({ fm_wash0001: item('washer', { nameLabel: 'The <washer>', ent: 'sensor.d' }), fm_fan00001: item('fan', { ent: 'fan.a' }), fm_robe0001: item('singleWardrobe', { ent: 'binary_sensor.h' }) }); let more = [], dd = null;
  const panel = { hidden: true, setAttribute() {}, set innerHTML(v) { this.html = v; dd = { dataset: { thing: /data-thing="([^"]+)"/.exec(v)[1] }, textContent: /data-thing="[^"]+">([^<]*)</.exec(v)[1] }; }, querySelector: (s) => (s === '[data-thing]' ? dd : null) };
  Object.assign(k, { _panel: panel, _control: null }); Object.defineProperties(k, { _closePanel: { value() { panel.hidden = true; } }, _moreInfo: { value: (e) => more.push(e) }, profileAllows: { value: (e) => e !== 'sensor.secret' } });
  await at(say('sensor.d', '1200', POWER)); const c = Object.assign(Object.create(Control.prototype), { k, timeTravel: () => false, assign() { more.push('toggle'); } }); assert.deepEqual(['sensor.d', 'fan.a', 'binary_sensor.h', 'sensor.secret'].map((e) => c.tells(e)), [true, false, false, false]);
  c.press('sensor.d'); await new Promise((ok) => setTimeout(ok, 20)); assert.equal(panel.hidden, false); assert.match(panel.html, /The &lt;washer&gt;/); assert.match(panel.html, /data-act="info" data-e="sensor.d"/); assert.equal(dd.textContent, 'Running'); assert.deepEqual(more, []);
  await at(say('sensor.d', 'finished')); assert.equal(dd.textContent, 'The washing is done'); await at({}); assert.equal(dd.textContent, 'Not responding'); c.press('binary_sensor.h'); assert.deepEqual(more, ['binary_sensor.h'], 'a door opens the dialog as before');
  panel.hidden = true; dd.textContent = 'x'; updateThing(k); assert.equal(dd.textContent, 'x'); assert.equal(showThing(k, 'binary_sensor.h'), false);
});
/* type, entity, state, attributes -> the words when it is tapped, in English. */
const VALUES = [['gasMeter', 'sensor.x', '1234.5', { device_class: 'gas', unit_of_measurement: 'm³' }, '1,234.5 m³'], ['electricityMeterCabinet', 'sensor.x', '830', POWER, '830 W'], ['solarInverter', 'sensor.x', '4.2', { device_class: 'power', unit_of_measurement: 'kW' }, '4.2 kW'],
  ['wallThermometer', 'sensor.x', '21.5', { device_class: 'temperature', unit_of_measurement: '°C' }, '21.5 °C'], ['roundWallSensor', 'sensor.x', '44', { device_class: 'humidity', unit_of_measurement: '%' }, '44 %'], ['roundWallSensor', 'sensor.x', '1200', { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' }, 'The air could be better · 1,200 ppm'],
  ['airPurifier', 'sensor.x', '60', { device_class: 'pm25', unit_of_measurement: 'µg/m³' }, 'The air is poor · 60 µg/m³'], ['dialThermostat', 'climate.x', 'heat', { hvac_action: 'heating' }, 'Heating'], ['dialThermostat', 'climate.x', 'heat', { hvac_action: 'idle' }, 'Idle']];
test('a tap on a meter, a thermometer, a thermostat or a sensor for the air says its value in words, and changes nothing', async () => {
  for (const [type, ent, state, attributes, text] of VALUES) {
    const plain = home({ fm_plain01: item(type) }), h = home({ fm_thing001: item(type, { ent }) }), { k, at } = h, shape = points(plain.meshes()), more = []; let dd = null; assert.equal(validItems('fm_thing001', item(type, { ent })), true, type);
    const panel = { hidden: true, setAttribute() {}, set innerHTML(v) { this.html = v; dd = { dataset: { thing: /data-thing="([^"]+)"/.exec(v)[1] }, textContent: /data-thing="[^"]+">([^<]*)</.exec(v)[1] }; }, querySelector: (s) => (s === '[data-thing]' ? dd : null) };
    Object.assign(k, { _panel: panel, _control: null }); Object.defineProperties(k, { _closePanel: { value() { panel.hidden = true; } }, _moreInfo: { value: (e) => more.push(e) }, profileAllows: { value: () => true } });
    const c = Object.assign(Object.create(Control.prototype), { k, timeTravel: () => false, assign() { more.push('changed'); }, service() { more.push('changed'); } });
    await at(say(ent, state, attributes)); assert.equal(h.sign(), text === 'Heating' ? 'heat 0' : '', type); assert.deepEqual(points(h.meshes()), shape, type); c.press(ent); await new Promise((ok) => setTimeout(ok, 20)); assert.equal(panel.hidden, false); assert.equal(dd.textContent, text); assert.deepEqual(more, []);
    await at(say(ent, 'unavailable', attributes)); assert.equal(dd.textContent, 'Not responding'); assert.equal(h.signs().length, 0); if (ent === 'sensor.x') { await at(say(ent, state, { ...attributes, unit_of_measurement: 'lx' })); assert.equal(dd.textContent, 'Unknown', type); } assert.deepEqual(points(h.meshes()), shape, type);
    const u = item(type, { ent }), e = Object.assign(Object.create(LAMP), { k: { _hass: { states: say(ent, state, attributes) }, _name: (x) => x, _newerList: [] }, layer: () => ({}), draft: u }); assert.match(e.lampConnectHtml(u), type === 'dialThermostat' ? /A sign shows when it is heating/ : type === 'airPurifier' ? /It shows when it works or how the air is/ : /It says what it measures/, type);
  }
});
test('a meter only offers the class that it measures', () => {
  const S = (id, device_class, unit_of_measurement) => say(`sensor.${id}`, '5', { device_class, unit_of_measurement }), states = { ...S('gas', 'gas', 'm³'), ...S('energy', 'energy', 'kWh'), ...S('power', 'power', 'W'), ...S('temp', 'temperature', '°C'), ...S('damp', 'humidity', '%'), ...S('co2', 'carbon_dioxide', 'ppm'), ...S('dust', 'pm25', 'µg/m³'), ...S('odd', 'temperature', 'lx'), ...say('sensor.text', 'on'), ...say('climate.room', 'heat'), ...say('switch.plug', 'on') };
  const offered = (type) => { const m = Object.assign(Object.create(furnish), LAMP, { k: { _hass: { states }, _name: (e) => e, _newerList: [] }, layer: () => ({}), draft: null }); m.lampConnectHtml({ id: 'fm_x', type }); return m.entEntries.map((q) => q.e.replace('sensor.', '')).sort().join(); };
  for (const [type, found] of [['gasMeter', 'gas'], ['electricityMeterCabinet', 'energy,power'], ['solarInverter', 'energy,power'], ['wallThermometer', 'temp'], ['roundWallSensor', 'co2,damp,dust,temp'], ['airPurifier', 'co2,dust,power,switch.plug,text'], ['dialThermostat', 'climate.room']]) assert.equal(offered(type), found, type);
});
test('only what a machine can show is offered', () => {
  const states = { ...say('binary_sensor.door', 'off', { device_class: 'door' }), ...say('binary_sensor.runs', 'off', { device_class: 'running' }), ...say('binary_sensor.wet', 'off', { device_class: 'moisture' }), ...say('sensor.power', '4', POWER), ...say('sensor.programme', 'off'), ...say('sensor.temp', '20', { device_class: 'temperature', unit_of_measurement: '°C' }), ...say('sensor.soc', '50', PERCENT), ...say('switch.plug', 'on'), ...say('climate.room', 'heat'), ...say('light.led', 'on') };
  const offered = (type, ent) => { const m = Object.assign(Object.create(furnish), LAMP, { k: { _hass: { states }, _name: (e) => e, _newerList: [] }, layer: () => ({}), draft: null }), html = m.lampConnectHtml({ id: 'fm_x', type, ent }); return [m.entEntries.map((q) => q.e).sort().join(), html]; };
  assert.equal(offered('washer')[0], 'binary_sensor.door,binary_sensor.runs,sensor.power,sensor.programme'); assert.equal(offered('homeBattery')[0], 'sensor.soc'); assert.equal(offered('waterLeakSensor')[0], 'binary_sensor.wet'); assert.equal(offered('radiator')[0], 'binary_sensor.runs,climate.room,sensor.power,sensor.programme,switch.plug'); assert.equal(offered('waterHeater')[0], 'binary_sensor.runs,climate.room,sensor.power,sensor.programme');
  assert.match(offered('washer', 'binary_sensor.door')[1], /The door is open when the sensor says so/); assert.match(offered('washer', 'sensor.power')[1], /A sign shows when it is running/); assert.match(offered('airHeatPumpIndoorUnit', 'climate.room')[1], /A sign shows when it is working/);
  for (const type of MACHINES) for (const d of linksOf(TYPES[type])) assert.ok(WORK_LINKS[workOf(type)].includes(d) || (/^(hotTub|yardSpa|roundTub)$/.test(type) && /^(lock|binary_sensor)$/.test(d)), type);
});
test('a sign is drawn in one pass: with two, the figures that are wound the other way end up under the plate', async () => {
  const code = await readFile(new URL(W + 'fn/thing-signs.js', import.meta.url), 'utf8'); assert.match(code, /DoubleSide, forceSinglePass: true/);
  const { p } = signShape('leak'), way = new Set(); for (let k = 0; k < p.length; k += 6) way.add(Math.sign((p[k + 2] - p[k]) * (p[k + 5] - p[k + 1]) - (p[k + 4] - p[k]) * (p[k + 3] - p[k + 1]))); assert.ok(way.has(1) && way.has(-1), 'the triangles go both ways');
});
test('a speaker that plays gets a note and never becomes a black screen, a television is one as before, and a tap on the speaker opens its player', async () => {
  for (const type of ['tableSpeaker', 'floorSpeaker', 'soundbar', 'turntable', 'projector']) {
    const plain = home({ fm_plain01: item(type) }), h = home({ fm_thing001: item(type, { ent: 'media_player.x' }) }), shape = points(plain.meshes()), sign = type === 'projector' ? '' : 'play 0'; assert.equal(h.d.tv, undefined, type); assert.equal(h.d.hooks.lampObject.fm_thing001, 'media_player.x');
    const tone = () => new Set(h.meshes().map((m) => m.material.color.getHexString())), before = tone(); assert.ok(before.size > 1, `${type} keeps its colours`);
    for (const [state, want] of [['playing', sign], ['paused', ''], ['playing', sign], ['idle', ''], ['off', ''], ['unavailable', '']]) { await h.at(say('media_player.x', state)); assert.equal(h.sign(), want, `${type} ${state}`); assert.deepEqual(points(h.meshes()), shape); assert.deepEqual(tone(), before); }
    let asked = 0; const c = Object.create(Control.prototype); Object.assign(c, { k: h.k }); Object.defineProperties(h.k, { profileAllows: { value: () => { asked++; return true; } } }); c.timeTravel = () => false; assert.equal(c.tells('media_player.x'), false); assert.equal(c.controllable('media_player.x'), null, 'a tap does not turn it off');
  }
  for (const type of ['tv', 'tvWall']) { const { d } = home({ fm_thing001: item(type, { ent: 'media_player.x' }) }); assert.deepEqual(d.tv.map((t) => t.player), [['media_player.x']]); assert.equal(d.hooks.lampObject.fm_thing001, undefined); }
});
test('the lens of a projector shines when it is on, and is dark when it is off or nobody knows', async () => {
  const h = home({ fm_thing001: item('projector', { ent: 'media_player.x' }) }), lens = h.meshes().filter((m) => m.userData.r === 'led'); assert.equal(lens.length, 1); const lit = () => lens[0].material.emissive.getHex() && lens[0].material.emissiveIntensity > 0;
  for (const [state, on] of [['unavailable', false], ['on', true], ['off', false], ['playing', true], ['standby', false], ['idle', true], ['unknown', false]]) { await h.at(say('media_player.x', state)); assert.equal(!!lit(), on, state); assert.equal(h.signs().length, 0); }
});
test('a printer says that it prints, that it is done and that something is wrong, in the scene and in words', async () => {
  for (const type of ['allInOnePrinter', 'enclosedPrinter']) {
    const h = home({ fm_thing001: item(type, { ent: 'sensor.x' }) }), shape = points(h.meshes()), E = { device_class: 'enum' };
    for (const [state, sign] of [['idle', ''], ['printing', 'print 0'], ['error', 'error 0'], ['finished', 'done 0'], ['paused', ''], ['unavailable', '']]) { await h.at(say('sensor.x', state, E)); assert.equal(h.sign(), sign, `${type} ${state}`); assert.ok(h.signs().length <= 1); assert.deepEqual(points(h.meshes()), shape); }
    await h.at(say('sensor.x', 'stopped', { ...E, state_reason: 'media-jam' })); assert.equal(h.sign(), 'error 0'); assert.equal(h.signs()[0].material.depthTest, true, 'only a leak is seen through the walls');
  }
});
test('what can be connected says what it will show', () => {
  const hass = { states: { ...say('media_player.kitchen', 'idle'), ...say('media_player.tv', 'on', { device_class: 'tv' }), ...say('sensor.printer', 'idle', { device_class: 'enum' }), ...say('sensor.power', '4', POWER), ...say('camera.yard', 'idle') } };
  for (const [type, ent, text, found] of [['soundbar', 'media_player.kitchen', 'A note shows when it is playing', ['media_player.kitchen']], ['projector', 'media_player.tv', 'The lens shines when it is on', ['media_player.kitchen', 'media_player.tv']], ['enclosedPrinter', 'sensor.printer', 'A sign shows when it is printing and when something is wrong', ['sensor.printer']], ['bulletCamera', 'camera.yard', 'Its field of view starts here', ['camera.yard']], ['tv', 'media_player.tv', 'The screen lights up when in use', ['media_player.kitchen', 'media_player.tv']]]) {
    const u = item(type), e = Object.assign(Object.create(LAMP), { k: { _hass: hass, _name: (x) => x }, layer: () => ({}), draft: u }); e.lampConnectHtml(u); assert.deepEqual(e.entEntries.map((x) => x.e).sort(), found, type); assert.match(e.lampConnectHtml({ ...u, ent }), new RegExp(text), type);
  }
});
test('a Brother printer in the scene: the sign follows both of its sensors, also when only the other one changes', () => {
  const E = (options) => ({ device_class: 'enum', options }), r = (translation_key) => ({ platform: 'brother', device_id: 'd', translation_key }), entities = { 'sensor.job': r('printer_status'), 'sensor.fit': r('device_status') };
  const h = home({ fm_thing001: item('allInOnePrinter', { ent: 'sensor.job' }) }), at = (job, fit) => { h.k._hass = { language: 'en', entities, states: { ...say('sensor.job', job, E(['idle', 'printing'])), ...say('sensor.fit', fit, E(['running', 'testing', 'down', 'warning'])) } }; thing.update(h.k); return h.sign(); };
  assert.deepEqual([at('idle', 'running'), at('printing', 'running'), at('printing', 'down'), at('idle', 'down'), at('idle', 'running')], ['', 'print 0', 'error 0', 'error 0', '']);
  const panel = { hidden: true, setAttribute() {}, querySelector: () => null }; Object.assign(h.k, { _closePanel() {} }); Object.defineProperty(h.k, '_panel', { value: panel }); at('printing', 'warning'); assert.equal(showThing(h.k, 'sensor.job'), true); assert.match(panel.innerHTML, /Printing · Needs attention/);
});
/* Twenty more things that can be connected (assignment 106). A sauna, the water and the desk move or heat something: a tap only says how it is. */
const HAS = { saunaHeater: ['climate.x', 'heat', { current_temperature: 78, temperature: 80 }, 'The sauna is warm · 78 °C'], barrelSauna: ['sensor.x', '78', { device_class: 'temperature', unit_of_measurement: '°C' }, '78 °C'], solarRoofPanels: ['sensor.x', '2.1', { device_class: 'power', unit_of_measurement: 'kW' }, 'The sun gives 2.1 kW'], solarGroundPanels: ['sensor.x', '2.1', { device_class: 'power', unit_of_measurement: 'kW' }, 'The sun gives 2.1 kW'],
  yardMailbox: ['binary_sensor.x', 'on', {}, 'The post has arrived'], mailboxBank: ['sensor.x', '3', {}, 'The post has arrived'], parcelBox: ['binary_sensor.x', 'on', { device_class: 'occupancy' }, 'A parcel has arrived'], appliance: ['sensor.x', '4', { device_class: 'temperature', unit_of_measurement: '°C' }, '4 °C'], sitStandDesk: ['cover.x', 'open', { current_position: 40 }, 'Raised · 40 %'], lawnSprinkler: ['valve.x', 'open', {}, 'Watering'],
  aquarium: ['sensor.x', '25', { device_class: 'temperature', unit_of_measurement: '°C' }, '25 °C'], litterBox: ['sensor.x', 'dfs', { device_class: 'enum' }, 'The drawer is full'], backupPower: ['sensor.x', '90', PERCENT, '90 %'], bed: ['binary_sensor.x', 'on', { device_class: 'occupancy' }, 'Somebody is in the bed'], catFlap: ['lock.x', 'locked', {}, 'Locked'], weatherStation: ['sensor.x', '6.4', { device_class: 'wind_speed', unit_of_measurement: 'm/s' }, '6.4 m/s'],
  gameConsole: ['media_player.x', 'playing', {}, ''], streamingBox: ['media_player.x', 'playing', {}, ''], boatOnTrailer: ['device_tracker.x', 'home', {}, ''], electricBicycle: ['device_tracker.x', 'home', {}, ''],
  garageDoorOpener: ['cover.x', 'open', { device_class: 'garage' }, 'Open'], irrigationController: ['valve.x', 'open', { device_class: 'water' }, 'Watering'], powerStrip: ['sensor.x', '86', { device_class: 'power', unit_of_measurement: 'W' }, '86 W'], airQualityMonitor: ['sensor.x', '640', { device_class: 'carbon_dioxide', unit_of_measurement: 'ppm' }, 'The air is good · 640 ppm'], petFeeder: ['sensor.x', '64', { unit_of_measurement: '%' }, '64 %'],
  baseboardHeater: ['climate.x', 'heat', { hvac_action: 'heating' }, 'Heating'], spaceHeater: ['climate.x', 'heat', { hvac_action: 'heating' }, 'Heating'], wallFireplace: ['climate.x', 'heat', { hvac_action: 'heating' }, 'Heating'], smartDisplay: ['media_player.x', 'playing', {}, ''], carMinivan: ['device_tracker.x', 'home', {}, ''],
  cornerTiledStove: ['sensor.x', '62', { device_class: 'temperature', unit_of_measurement: '°C' }, 'Warm · 62 °C'], homeWindTurbine: ['sensor.x', '740', { device_class: 'power', unit_of_measurement: 'W' }, 'The wind gives 740 W'], poolRobot: ['vacuum.x', 'cleaning', {}, 'Cleaning'] };
test('the twenty newer things say how they are when they are tapped, are never lamps, and nothing in the home changes', async () => {
  assert.equal(Object.keys(HAS).length, 33);
  for (const [type, [ent, state, attributes, text]] of Object.entries(HAS)) {
    const plain = home({ fm_plain01: item(type) }), h = home({ fm_thing001: item(type, { ent }) }), { k, at } = h, shape = points(plain.meshes()), done = []; let dd = null; assert.equal(validItems('fm_thing001', item(type, { ent })), true, type); assert.notEqual(validItems('fm_thing001', item(type, { ent: 'switch.x' })), true, type); assert.notEqual(validItems('fm_thing001', item(type, { ent: 'light.x' })), true, type);
    const panel = { hidden: true, setAttribute() {}, set innerHTML(v) { dd = { dataset: { thing: /data-thing="([^"]+)"/.exec(v)[1] }, textContent: /data-thing="[^"]+">([^<]*)</.exec(v)[1] }; }, querySelector: (s) => (s === '[data-thing]' ? dd : null) };
    Object.assign(k, { _panel: panel, _control: null, _outdoor: [], _roomAt: () => ROOM }); Object.defineProperties(k, { _closePanel: { value() { panel.hidden = true; } }, _moreInfo: { value: () => {} }, profileAllows: { value: () => true }, _lampFixtures: { value() {} } });
    k._lampInit(); assert.deepEqual([k._lamps.filter((l) => l.ent === ent).length, k._lampFm.length], [0, 0], `${type} is a lamp`);
    const c = Object.assign(Object.create(Control.prototype), { k, timeTravel: () => false, assign() { done.push('changed'); }, service() { done.push('changed'); } });
    await at({}); assert.deepEqual(points(h.meshes()), shape, `${type} without an answer`); await at(say(ent, state, attributes)); assert.deepEqual(points(h.meshes()), shape, type); assert.equal(c.controllable(ent), null, `${type}: a tap would change it`);
    if (text) { c.press(ent); await new Promise((ok) => setTimeout(ok, 20)); assert.equal(dd?.textContent, text, type); await at(say(ent, 'unavailable', attributes)); assert.equal(dd.textContent, 'Not responding', type); }
    assert.deepEqual(done, [], type);
  }
});
test('a car, a boat or a bicycle that is followed is not a lamp', () => {
  const types = Object.keys(TYPES).filter((type) => linksOf(TYPES[type])[0] === 'device_tracker'); assert.equal(types.length, 15);
  for (const type of types) { const { k } = home({ fm_thing001: item(type, { ent: 'device_tracker.x' }) }); Object.assign(k, { _outdoor: [], _roomAt: () => ROOM }); Object.defineProperty(k, '_lampFixtures', { value() {} }); k._lampInit(); assert.deepEqual([k._lamps.filter((l) => l.ent).length, k._lampFm.length], [0, 0], type); }
});
test('the newer things say what they will show, and offer only that', () => {
  const S = (id, state, device_class, unit_of_measurement) => say(id, state, { device_class, unit_of_measurement }), states = { ...S('sensor.temp', '20', 'temperature', '°C'), ...S('sensor.power', '4', 'power', 'W'), ...S('sensor.height', '1.1', 'distance', 'm'), ...S('sensor.soc', '50', 'battery', '%'), ...S('sensor.wind', '4', 'wind_speed', 'm/s'), ...say('sensor.letters', '2'), ...say('sensor.robot', 'rdy', { device_class: 'enum', options: ['ccp', 'rdy'] }), ...S('binary_sensor.door', 'off', 'door'), ...S('binary_sensor.bed', 'off', 'occupancy'), ...S('binary_sensor.wet', 'off', 'moisture'), ...S('binary_sensor.runs', 'off', 'running'),
    ...say('climate.sauna', 'off'), ...say('switch.plug', 'on'), ...say('light.led', 'on'), ...say('valve.lawn', 'closed'), ...S('valve.gas', 'open', 'gas'), ...say('cover.desk', 'open'), ...S('cover.blind', 'open', 'blind'), ...say('lock.flap', 'locked'), ...say('media_player.box', 'off'), ...S('media_player.tv', 'off', 'tv'), ...say('device_tracker.boat', 'home') };
  const offered = (type, ent) => { const m = Object.assign(Object.create(furnish), LAMP, { k: { _hass: { states }, _name: (e) => e, _newerList: [] }, layer: () => ({}), draft: null }), html = m.lampConnectHtml({ id: 'fm_x', type, ent }); return [m.entEntries.map((q) => q.e).sort().join(), html]; };
  const warm = ['climate.sauna,sensor.temp', 'climate.sauna'], mail = ['binary_sensor.bed,binary_sensor.door,sensor.letters', 'sensor.letters', 'A sign shows when something has arrived'], sun = ['sensor.power', 'sensor.power', 'It says what it measures'], plays = ['media_player.box', 'media_player.box', 'A note shows when it is playing'], away = ['device_tracker.boat', 'device_tracker.boat', 'Shown when it is home'];
  for (const [type, [found, ent, text]] of Object.entries({ saunaHeater: [...warm, 'It says how warm the sauna is'], barrelSauna: [...warm, 'It says how warm the sauna is'], aquarium: [...warm, 'It says how warm the water is'], solarRoofPanels: sun, solarGroundPanels: sun, yardMailbox: mail, mailboxBank: mail, parcelBox: mail, appliance: ['binary_sensor.door,sensor.temp', 'sensor.temp', 'It says how cold it is, or whether the door is open'], sitStandDesk: ['cover.desk,sensor.height', 'cover.desk', 'It says how high it is'], lawnSprinkler: ['binary_sensor.runs,valve.lawn', 'valve.lawn', 'A sign shows when it is watering'],
    litterBox: ['sensor.letters,sensor.robot', 'sensor.robot', 'A sign shows when it is cleaning and when the drawer is full'], backupPower: ['sensor.soc', 'sensor.soc', 'A sign shows how full it is'], gameConsole: plays, streamingBox: plays, boatOnTrailer: away, electricBicycle: away, bed: ['binary_sensor.bed', 'binary_sensor.bed', 'It says whether somebody is in the bed'], catFlap: ['lock.flap', 'lock.flap', 'It says whether it is locked'], weatherStation: ['sensor.temp,sensor.wind', 'sensor.wind', 'It says what it measures'] })) {
    assert.equal(offered(type)[0], found, type); assert.match(offered(type, ent)[1], new RegExp(text), type);
  }
});

test('a built-in dishwasher is the first front of the counter, with no second appliance', async () => {
  const h = home({ fm_thing001: item('kitchenRow', { ent: 'sensor.dishwasher_status', m:[180,61,90] }) });
  await h.at(say('sensor.dishwasher_status','running'));
  assert.equal(h.signs().length, 1); assert.ok(Math.abs(h.signs()[0].position.x - 1.4) < .02);
  await h.at(say('sensor.dishwasher_status','unavailable')); assert.equal(h.signs().length,0);
});
test('both dishwashers offer state, programme, watts then the door, with no automatic choice', () => {
  const states = { ...say('binary_sensor.dishwasher_door','off',{device_class:'door'}), ...say('sensor.dishwasher_w','23',POWER),
    ...say('sensor.dishwasher_status','run'), ...say('sensor.dishwasher_program','eco'), ...say('sensor.dishwasher_other','unknown') };
  for (const type of ['dishwasher','kitchenRow']) {
    const draft = item(type), editor = Object.assign(Object.create(LAMP), { k: { _hass: { states }, _name: (x) => x }, layer: () => ({}), draft });
    editor.lampConnectHtml(draft);
    assert.deepEqual(editor.entEntries.map((q) => q.e), ['sensor.dishwasher_status','sensor.dishwasher_program','sensor.dishwasher_w','binary_sensor.dishwasher_door','sensor.dishwasher_other']);
    assert.ok(editor.entEntries.every(q=>q.group)); assert.equal(draft.ent, undefined);
  }
});
