/* The home as the card builds it, with things connected to sensors: doors swing out from their hinge, lids, parcels and cars come and go, awnings come out, and nothing of it is a lamp. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), kit = await import(W + 'fn/kit.js'), { TYPES, buildObject, layerOn, linksOf, normLayer, validItems } = kit;
const early = Object.fromEntries(Object.entries(TYPES).map(([id, t]) => [id, linksOf(t)]));
const viewer = await kit.templates({ fm_spa0001: { type: 'hotTub' } }).then(() => normLayer({ fm_spa0001: { type: 'hotTub', nameLabel: 'Spa', x: 0, y: 0, z: 0, aimDir: 0, m: [200, 200, 90], f: ['#808080'], entity: 'lock.spa' } }));
await kit.types(json); await kit.templates({ fm_a: { type: 'evCharger' }, fm_b: { type: 'fridge' } });
const { default: movable } = await import(W + 'fn/movable.js'), thing = await import(W + 'fn/movable-thing.js'), { Live } = await import(W + 'fn/living.js'), { kindOf } = await import(W + 'fn/item-state.js');
const { updateSeasonalItems } = await import(W + 'fn/seasonal-items.js');
const { default: furnish } = await import(W + 'fn/furnish-module.js'), { LAMP } = await import(W + 'fn/lamp-items.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];

const ROOM = { id: 'hall', nameLabel: 'Hall', floor: 'golv_hall', box: [0, 0, 5, 4], windowPane: [], light: [] };
const floor = { n: 'golv_hall', d: [{ m: 'white', p: [0, 0, 0, 500, 0, 0, 500, 0, 400, 0, 0, 400], i: [0, 1, 2, 0, 2, 3] }] };
const item = (type, more = {}) => ({ type, nameLabel: type, x: 2, z: 1, y: 0, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ...more });
const say = (entity_id, state, attributes = {}) => ({ [entity_id]: { entity_id, state, attributes } });
/* The scene of the card itself, up to where the ground and the lamps are added. */
function home(layer) {
  const data = { ceilHeight: 2.5, room: [ROOM], roomGroups: [], hooks: { lampObject: {} }, snow: {}, openings: [], entityList: { garageDoor: {} }, material: { white: { c: '#ffffff' } }, groups: { roof: [], wall: [] }, object: [floor], outdoorLamps: [] };
  const { d } = layerOn(data, layer), k = Object.create(Card.prototype), stop = new Error('built'); let drawn = 0;
  Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [], _fmStorage: layer, _data: d, _hass: { states: {} } });
  Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _poleVision: { value() {} }, _drawNow: { value: () => { drawn++; } } });
  assert.throws(() => k._buildScen(d), (e) => e === stop);
  const m = Object.assign(Object.create(movable), { k });
  const box = (test = () => true, id = Object.keys(layer)[0]) => { const b = new THREE.Box3(); for (const q of k._meshPerName[id]) if (q.visible && test(q)) { q.updateMatrix(); const g = q.geometry.clone().applyMatrix4(q.matrix); g.computeBoundingBox(); b.union(g.boundingBox); } return b; };
  return { k, d, box, at: async (states) => { k._hass = { states }; m.update(); await new Promise((ok) => setTimeout(ok)); thing.update(k); }, meshes: (id = Object.keys(layer)[0]) => k._meshPerName[id], drawn: () => drawn };
}
/* Every point in the home, in tenths of a millimetre. */
const points = (meshes) => meshes.filter((m) => m.visible).flatMap((m) => { m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix), p = g.attributes.position; return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1e4) || 0).join()); }).sort();
const NOTHING = [{}, say('binary_sensor.x', 'unknown'), say('binary_sensor.x', 'unavailable')];
const DOORS = Object.keys(TYPES).filter((type) => kindOf(type) === 'door');
const LOWER = { topLoadWasher: 0.2 };   // its lid lies 10 cm lower than the top of the panel behind it, so it reaches 23 cm above the machine

test('every door is shut as before, swings out in front, and shuts again; no answer leaves it shut', async () => {
  assert.ok(DOORS.length >= 21);
  for (const type of DOORS) for (const aimDir of [0, 90, 200]) {
    const plain = home({ fm_plain01: item(type, { aimDir }) }), h = home({ fm_door001: item(type, { aimDir, ent: 'binary_sensor.x' }) }), shut = points(plain.meshes());
    const own = h.meshes().filter((m) => /^(left|right|down|back|slide)$/.test(m.userData.r)); assert.ok(own.length >= 1 && h.meshes().length <= plain.meshes().length + 2, `${type}: ${plain.meshes().length} to ${h.meshes().length} draw calls`);
    for (const s of [...NOTHING, say('binary_sensor.x', 'off')]) { await h.at(s); assert.deepEqual(points(h.meshes()), shut, type); }
    await h.at(say('binary_sensor.x', 'on', { device_class: 'door' })); assert.notDeepEqual(points(h.meshes()), shut, type);
    /* How far it reaches in front of the thing, and behind its front, seen from the thing itself. */
    const v = aimDir * Math.PI / 180, front = h.meshes().flatMap((m) => { m.updateMatrix(); const p = m.geometry.clone().applyMatrix4(m.matrix).attributes.position; return own.includes(m) ? Array.from({ length: p.count }, (_, i) => (p.getX(i) - 2) * Math.sin(v) + (p.getZ(i) - 1) * Math.cos(v)) : []; });
    const half = TYPES[type].m[1] / 200; if (own[0].userData.r === 'back') { assert.ok(Math.min(...front) > -half - 0.005 && h.box().max.y > plain.box().max.y + (LOWER[type] ?? 0.4), `${type} ${aimDir}: the lid goes up, and not into the wall behind`); await h.at({}); assert.deepEqual(points(h.meshes()), shut, type); continue; }
    assert.ok(Math.min(...front) > half - 0.12, `${type} ${aimDir}: opens into itself, ${Math.min(...front)}`);
    if (own[0].userData.r === 'slide') assert.ok(Math.max(...front) < half + 0.02, type); else assert.ok(Math.max(...front) > half + 0.15, `${type} ${aimDir}: does not come out, ${Math.max(...front)}`);
    await h.at({}); assert.deepEqual(points(h.meshes()), shut, type + ' shuts when the sensor is gone');
  }
});
test('the hinge stays where it is: the left edge of the door, or the lower edge of the hatch', async () => {
  const h = home({ fm_fridge01: item('fridge', { ent: 'binary_sensor.x' }) }), left = (m) => m.userData.r === 'left', before = h.box(left); await h.at(say('binary_sensor.x', 'on')); const after = h.box(left);
  assert.ok(Math.abs(before.min.x - after.min.x) < 0.02 && after.max.x < before.max.x - 0.2 && Math.abs(before.max.y - after.max.y) < 1e-6 && before.min.y > 0.9, 'the upper door');
  const o = home({ fm_oven0001: item('glassOven', { ent: 'binary_sensor.x' }) }), down = (m) => m.userData.r === 'down', shut = o.box(down); await o.at(say('binary_sensor.x', 'on')); const open = o.box(down); assert.ok(Math.abs(open.min.y - shut.min.y) < 0.02 && open.max.y < shut.min.y + 0.2);
});
test('nothing that follows a sensor is a lamp, but it can be tapped and is kept up to date', async () => {
  const layer = { fm_fridge01: item('fridge', { ent: 'binary_sensor.a' }), fm_charge01: item('evCharger', { ent: 'sensor.b' }), fm_water001: item('waterMeterShutoff', { ent: 'valve.c' }), fm_parcel01: item('parcel', { ent: 'binary_sensor.d' }), fm_glass001: item('ovenBaseCabinet', { ent: 'binary_sensor.e' }), fm_robe0001: item('wardrobe', { ent: 'binary_sensor.f' }), fm_robe0002: item('wardrobe', { ent: 'light.g' }) }, { k, d, meshes } = home(layer);
  assert.deepEqual([...new Set(k._lamps.map((l) => l.ent))], ['light.g']); assert.deepEqual(Object.values(d.hooks.lampObject), Object.values(layer).map((f) => f.ent));
  k._outdoor = []; k._roomAt = () => ROOM; Object.defineProperty(k, '_lampFixtures', { value() {} }); k._lampInit(); assert.deepEqual(k._lampFm.map(([ent]) => ent), ['light.g']);
  assert.ok(!meshes('fm_robe0002').some((m) => m.userData.r === 'left'), 'a wardrobe with a lamp costs nothing more');
});
const NO_LAMP = { cover: 'openCurtain curtain slidingPanel rolledBlind projectorScreen awningOpen awningClosed externalBlind venetianBlind', media_player: 'tv tvWall', lock: 'hotTub', calendar: 'wasteBin', switch: 'grill', lawn_mower: 'mowZone', device_tracker: 'car motorhome electricBicycle' };
test('only lamps are lamps: a blind, a television, a lock, a bin, a grill and a mowing area are not counted and do not shine, but look the same and can be tapped', () => {
  for (const [domain, types] of Object.entries(NO_LAMP)) for (const type of types.split(' ')) {
    const ent = domain + '.x', layer = { fm_thing001: item(type, { ent }), fm_lamp0001: item('floorLamp', { ent: 'light.a', x: 4 }) }, { k, d, meshes } = home(layer), parts = d.object.find((o) => o.n === 'fm_thing001').d;
    assert.deepEqual([...new Set(k._lamps.map((l) => l.ent))], ['light.a'], type); assert.ok(meshes().length && meshes().every((m) => k._pickGoal.includes(m)), type);
    if (d.hooks.lampObject.fm_thing001) assert.ok(parts.every((p) => p.dark), type); else assert.ok(/^(tv|tvWall|curtain|openCurtain)$/.test(type), type);
    k._outdoor = []; k._roomAt = () => ROOM; Object.defineProperty(k, '_lampFixtures', { value() {} }); k._lampInit(); assert.deepEqual([...k._lampFm.map(([e]) => e), ...k._lampM.keys()], ['light.a'], type);
    assert.deepEqual(k._entCatalogue(), d.hooks.lampObject.fm_thing001 ? [[ent, 'fm_thing001']] : [], `${type} has its symbol where it stands`);
    if (domain !== 'device_tracker') assert.deepEqual(k._thingFm.map(([e]) => e), d.hooks.lampObject.fm_thing001 ? [ent] : [], type);
  }
});
test('a tap on a thing or right beside it asks for it as before, and one that asks for a lamp does not', () => {
  const layer = { fm_grill001: item('grill', { ent: 'switch.grill' }) }, { k } = home(layer); k._outdoor = []; k._roomAt = () => ROOM; Object.defineProperty(k, '_lampFixtures', { value() {} });
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 100); cam.position.set(2, 3, 9); cam.lookAt(2, 0.5, 1); cam.updateMatrixWorld(); k._cam = cam; k._ray = new THREE.Raycaster(); k._canvas = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }) };
  for (const m of k._pickGoal) m.updateMatrixWorld(true); k._lampInit(); const c = k._thingFm[0][1].c0.clone().project(cam), at = (dx) => ({ clientX: (c.x + 1) * 200 + dx, clientY: (1 - c.y) * 200 });
  Object.defineProperty(k, '_throughWall', { value: () => false }); assert.equal(k._pickUpEntity(at(0)), 'switch.grill'); assert.equal(k._pickUpEntity(at(20)), 'switch.grill'); assert.equal(k._pickUpEntity(at(120)), null);
  assert.equal(k._pickUpEntity(at(20), { light: true, radius: 24, max: 1 }), null);
});
test('what gives light: a light, a switch on a lamp, and what the house itself draws', () => {
  for (const [type, ent, want] of [['floorLamp', 'light.a', true], ['floorLamp', 'switch.a', true], ['wardrobe', 'light.a', true], ['wardrobe', 'binary_sensor.a', false], ['grill', 'switch.a', false], ['wasteBin', 'calendar.a', false], [undefined, 'light.a', true], [undefined, 'switch.a', true], [undefined, 'sensor.a', false], ['a type from later', 'light.a', true], ['a type from later', 'cover.a', false], ['grill', '', false], ['grill', undefined, false]]) assert.equal(kit.givesLight(type, ent), want, `${type} ${ent}`);
});
test('the lamp of the charger and of the water shut-off', async () => {
  const led = (h) => { const m = h.meshes().find((q) => q.userData.r === 'led').material; return m.emissiveIntensity ? m.emissive.getHexString() : ''; };
  const c = home({ fm_charge01: item('evCharger', { ent: 'sensor.x' }) }); for (const [s, on] of [[{}, 0], [say('sensor.x', 'connected'), 0], [say('sensor.x', 'charging'), 1], [say('sensor.x', 'unavailable'), 0], [say('sensor.x', 'charging'), 1], [say('sensor.x', 'unknown'), 0]]) { await c.at(s); assert.equal(!!led(c), !!on, JSON.stringify(s)); }
  const w = home({ fm_water001: item('waterMeterShutoff', { ent: 'valve.x' }) }), own = TYPES.waterMeterShutoff.pal.led.slice(1); for (const [s, colour] of [[{}, ''], [say('valve.x', 'open'), own], [say('valve.x', 'closed'), 'e0412b'], [say('valve.x', 'unavailable'), ''], [say('valve.x', 'closed'), 'e0412b'], [say('valve.x', 'unknown'), '']]) { await w.at(s); assert.equal(led(w), colour, JSON.stringify(s)); }
});
test('the lid of the hot tub: by lock, by sensor and by hand', async () => {
  const lid = (h) => h.meshes().some((m) => m.userData.r === 'q1' && m.visible), lock = home({ fm_spa0001: item('hotTub', { ent: 'lock.x' }) });
  for (const [s, on] of [[{}, false], [say('lock.x', 'locked'), true], [say('lock.x', 'unlocked'), false], [say('lock.x', 'unknown'), false]]) { await lock.at(s); assert.equal(lid(lock), on, JSON.stringify(s)); }
  const kept = home({ fm_spa0001: item('hotTub', { ent: 'binary_sensor.x', open: false }) }); for (const [s, on] of [[{}, true], [say('binary_sensor.x', 'on'), false], [say('binary_sensor.x', 'off'), true], [say('binary_sensor.x', 'on'), false], [say('binary_sensor.x', 'unavailable'), true]]) { await kept.at(s); assert.equal(lid(kept), on, JSON.stringify(s)); }
  const by = (more) => home({ fm_spa0001: item('hotTub', more) }), without = by({}), open = by({ open: true }), on = by({ open: false });
  assert.deepEqual(points(open.meshes()), points(without.meshes())); assert.ok(Math.abs(without.box().max.y - 0.9) < 1e-6 && Math.abs(on.box().max.y - 0.94) < 1e-6, 'the lid lies on top'); assert.equal(on.meshes().length, without.meshes().length + 1, 'the top of the lid is one of its own, for the snow');
  const f = item('hotTub', { open: false }); assert.equal(validItems('fm_spa0001', f), true); assert.equal(validItems('fm_spa0001', { ...f, open: 'yes' }), 'unknown field'); assert.equal(validItems('fm_sofa001', { ...item('sofa'), open: false }), 'unknown field');
});
test('a curtain is drawn as far as its position says, and is itself again when it is open', async () => {
  for (const type of ['curtain', 'openCurtain']) for (const aimDir of [0, 90, 200]) {
    const h = home({ fm_curt0001: item(type, { aimDir, ent: 'cover.x' }) }), half = TYPES[type].m[0] / 200, a = aimDir * Math.PI / 180, cloth = (m) => /^q[23]$/.test(m.userData.r);
    /* The free gap in the middle, seen along the rail. */
    const gap = () => { let g = half; for (const m of h.meshes().filter((q) => q.visible && cloth(q))) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) - 2) * Math.cos(a) - (p.getZ(i) - 1) * Math.sin(a); assert.ok(Math.abs(u) < half + 0.002, `${type} ${aimDir}: stays on the rail`); g = Math.min(g, Math.abs(u)); } } return g; };
    await h.at(say('cover.x', 'open')); const open = points(h.meshes().filter(cloth)), wide = gap(); assert.ok(wide > half * 0.4, String(wide));
    let last = -1; for (const p of [5, 25, 50, 75, 100]) { await h.at(say('cover.x', 'open', { current_position: p })); assert.ok(Math.abs(gap() - wide * p / 100) < 0.01, `${type} ${aimDir} ${p}: ${gap()}`); assert.ok(gap() > last); last = gap(); }
    assert.deepEqual(points(h.meshes().filter(cloth)), open);
    await h.at(say('cover.x', 'closing', { current_position: 50 })); assert.ok(Math.abs(gap() - wide / 2) < 0.01, 'on its way');
    await h.at(say('cover.x', 'closed', { current_position: 0 })); assert.ok(gap() < half * 0.15, 'shut');
    await h.at(say('cover.x', 'open')); assert.deepEqual(points(h.meshes().filter(cloth)), open);
    await h.at(say('cover.x', 'open', { current_position: 30 })); await h.at(say('cover.x', 'unavailable')); assert.equal(h.meshes().some((m) => m.visible && m.userData.r === 'q3'), type === 'openCurtain');
    if (type === 'openCurtain') assert.deepEqual(points(h.meshes().filter(cloth)), open);
  }
});
test('snow lies on a lid that is built into the house as well as on one that can be picked', () => {
  for (const built of [false, true]) {
    const h = home({ fm_lid00001: item('yardManhole') }), o = h.d.object.find((q) => q.n === 'fm_lid00001'); if (built) delete o.fm;
    const k = Object.create(Card.prototype), stop = new Error('built');
    Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [], _fmStorage: {}, _data: h.d, _hass: { states: {} } });
    Object.defineProperties(k, { _neighbourVision: { value: () => { throw stop; } }, _poleVision: { value() {} }, _drawNow: { value() {} } });
    assert.throws(() => k._buildScen(h.d), (e) => e === stop); assert.equal(k._snow.length, 1, built ? 'built in' : 'an item');
  }
});
test('an awning is as far out as its position says, and is itself again at rest', async () => {
  for (const type of ['awningOpen', 'awningClosed']) for (const aimDir of [0, 90]) {
    const h = home({ fm_awning01: item(type, { aimDir, y: 1.8, ent: 'cover.x' }) }), rest = points(h.meshes()), wall = (b) => (aimDir ? b.min.x : b.min.z), reach = () => { const s = h.box().getSize(new THREE.Vector3()); return aimDir ? s.x : s.z; }, w0 = wall(h.box()), top = h.box().max.y;
    let last = 0; for (const p of [0, 25, 50, 75, 100]) { await h.at(say('cover.x', p ? 'open' : 'closed', { current_position: p })); assert.ok(Math.abs(wall(h.box()) - w0) < 0.005 && Math.abs(h.box().max.y - top) < 0.005, `${type} ${p} leaves the wall`); assert.ok(reach() > last); last = reach(); }
    assert.ok(Math.abs(last - 3) < 0.05, String(last)); await h.at(say('cover.x', 'closed')); assert.ok(reach() < 0.3);
    for (const s of [{}, say('cover.x', 'unavailable'), say('cover.x', 'unknown')]) { await h.at(say('cover.x', 'open', { current_position: 40 })); await h.at(s); assert.deepEqual(points(h.meshes()), rest, type); }
  }
});
test('a blind is up as far as its position says: the case and the side rails stay, and it is itself again at rest', async () => {
  for (const aimDir of [0, 90, 215]) {
    const plain = home({ fm_plain01: item('externalBlind', { aimDir, y: 0.6 }) }), h = home({ fm_blind001: item('externalBlind', { aimDir, y: 0.6, ent: 'cover.x' }) }), rest = points(plain.meshes()), up = (m) => m.userData.r === 'up', still = () => points(h.meshes().filter((m) => !up(m))), frame = still(), low = () => h.box(up).min.y, d0 = low();
    assert.deepEqual(points(h.meshes()), rest); assert.ok(h.meshes().length <= plain.meshes().length + 2); let last = -1;
    for (const p of [0, 25, 50, 100]) { await h.at(say('cover.x', p ? 'open' : 'closed', { current_position: p })); assert.ok(low() > last); last = low(); assert.deepEqual(still(), frame); if (p === 50) assert.ok(Math.abs(low() - (d0 + h.box(up).max.y) / 2) < 0.03); }
    assert.ok(h.box(up).max.y - last < 0.031 && last > 1.7, 'only the bottom rail is seen under the case'); for (const s of [{}, say('cover.x', 'unavailable'), say('cover.x', 'unknown'), say('cover.x', 'closed')]) { await h.at(say('cover.x', 'open')); assert.ok(low() > 1.7); await h.at(s); assert.deepEqual(points(h.meshes()), rest); }
  }
});
test('a roller blind indoors comes down from its roll, and is only the roll when it is up or nobody knows', async () => {
  for (const aimDir of [0, 90, 215]) {
    const plain = home({ fm_plain01: item('rolledBlind', { aimDir, y: 2 }) }), h = home({ fm_blind001: item('rolledBlind', { aimDir, y: 2, ent: 'cover.x' }) }), up = (m) => m.userData.r === 'up', roll = () => points(h.meshes().filter((m) => !up(m))), rest = points(plain.meshes()), low = () => h.box(up).min.y;
    assert.deepEqual(roll(), rest); assert.ok(h.meshes().length <= plain.meshes().length + 1); let last = 0;
    for (const p of [0, 25, 50, 100]) { await h.at(say('cover.x', p ? 'open' : 'closed', { current_position: p })); assert.ok(low() > last); if (!p) assert.ok(Math.abs(low() - 0.9) < 1e-3, 'the window sill'); last = low(); assert.deepEqual(roll(), rest); }
    for (const s of [{}, say('cover.x', 'unavailable', { current_position: 0 }), say('cover.x', 'unknown'), say('cover.x', 'open')]) { await h.at(say('cover.x', 'closed')); assert.ok(low() < 1); await h.at(s); const all = h.box(), own = plain.box(); for (const a of ['x', 'y', 'z']) assert.ok(all.min[a] > own.min[a] - 1e-6 && all.max[a] < own.max[a] + 1e-6, 'the cloth is hidden in the roll'); }
  }
  const m = [138, 6, 150], plain = home({ fm_plain01: item('rolledBlind', { m }) }), h = home({ fm_blind001: item('rolledBlind', { m, ent: 'cover.x' }) }), rest = points(plain.meshes()); assert.ok(h.box().max.y > 1.49 && h.box().min.y < 1e-6);
  for (const s of [{}, say('cover.x', 'unavailable'), say('cover.x', 'closed')]) { await h.at(say('cover.x', 'open')); assert.ok(h.box().min.y > 1.4); await h.at(s); assert.deepEqual(points(h.meshes()), rest, 'one that was put out with its cloth down'); }
});
test('a projector screen goes up into its case, and the glass door of a wine fridge opens towards the front', async () => {
  const s = home({ fm_screen001: item('projectorScreen', { y: 0.8, ent: 'cover.x' }) }), up = (m) => m.userData.r === 'up', rest = points(s.meshes()), low = () => s.box(up).min.y, d0 = low(), still = () => points(s.meshes().filter((m) => !up(m))), frame = still();
  await s.at(say('cover.x', 'open', { current_position: 100 })); assert.ok(low() > d0 + 1.3); assert.deepEqual(still(), frame); await s.at(say('cover.x', 'unavailable')); assert.deepEqual(points(s.meshes()), rest);
  const w = home({ fm_wine0001: item('wineFridge', { ent: 'binary_sensor.x' }) }), door = (m) => m.userData.r === 'left', shut = w.box(door).max.z; await w.at(say('binary_sensor.x', 'on')); assert.ok(w.box(door).max.z > shut + 0.4); await w.at(say('binary_sensor.x', 'off')); assert.ok(Math.abs(w.box(door).max.z - shut) < 1e-6);
});
test('parcels and cars', async () => {
  const seen = (h, id) => h.meshes(id).every((m) => m.visible), p = home({ fm_parcel01: item('parcel', { ent: 'sensor.x' }), fm_parcel02: item('parcelPile', { ent: 'sensor.x' }), fm_parcel03: item('parcel', { ent: 'sensor.y' }) });
  for (const [n, one, pile] of [['0', false, false], ['1', true, false], ['4', false, true], ['unknown', false, false], ['unavailable', false, false]]) { await p.at({ ...say('sensor.x', n), ...say('sensor.y', n) }); assert.deepEqual([seen(p, 'fm_parcel01'), seen(p, 'fm_parcel02'), seen(p, 'fm_parcel03')], [one, pile, one || pile], n); }
  await p.at({}); assert.equal(seen(p, 'fm_parcel01'), false);
  for (const type of Object.keys(TYPES).filter((id) => kindOf(id) === 'car')) { const h = home({ fm_car00001: item(type, { ent: 'device_tracker.x' }) }); for (const [s, on] of [[{}, true], [say('device_tracker.x', 'not_home'), false], [say('device_tracker.x', 'home'), true], [say('device_tracker.x', 'Work'), false], [say('device_tracker.x', 'unavailable'), true], [say('device_tracker.x', 'unknown'), true]]) { await h.at(s); assert.equal(seen(h), on, type + JSON.stringify(s)); } }
});
test('the older ones do as before, and nothing is drawn again without a change', async () => {
  const q1 = (h) => h.meshes().filter((m) => m.userData.r === 'q1').every((m) => m.visible), g = home({ fm_grill001: item('grill', { ent: 'switch.x' }) });
  for (const on of [true, false, true]) { await g.at(say('switch.x', on ? 'on' : 'off')); assert.equal(q1(g), on); }
  const pool = home({ fm_pool0001: item('pool', { ent: 'climate.x' }) }); await pool.at(say('climate.x', 'off')); assert.equal(q1(pool), true); await pool.at(say('climate.x', 'heat')); assert.equal(q1(pool), false);
  const panel = home({ fm_panel001: item('slidingPanel', { ent: 'cover.x' }) }), p2 = () => panel.meshes().find((m) => m.userData.r === 'p2').position.x; await panel.at(say('cover.x', 'open', { current_position: 50 })); assert.ok(Math.abs(p2() + 0.45) < 1e-9);
  const h = home({ fm_fridge01: item('fridge', { ent: 'binary_sensor.x' }) }); await h.at(say('binary_sensor.x', 'on')); const n = h.drawn(); for (let i = 0; i < 5; i++) await h.at(say('binary_sensor.x', 'on')); assert.equal(h.drawn(), n);
});
test('doors in a drawn house that follow the rules (Lives by) open towards the front, and get back', () => {
  const { k, meshes, box } = home({ fm_plain01: item('fridge') }), live = new Live(k), R = (hingeHw) => ({ fm_plain01: { entity: 'binary_sensor.x', type: 'hatch', hingeHw } }), shut = points(meshes()), front = box().max.z;
  for (const side of ['left', 'right', 'down']) { live.update({ states: say('binary_sensor.x', 'on') }, R(side)); assert.ok(box().max.z > front + 0.2, side); live.update({ states: say('binary_sensor.x', 'off') }, R(side)); assert.deepEqual(points(meshes()), shut, side); }
});
test('a rule that opens a thing from the catalogue moves its door and leaves the thing where it stands, and what glows is not its body', () => {
  const at = (h) => { const b = new THREE.Box3(); for (const m of h.meshes()) { m.updateMatrix(); b.union(new THREE.Box3().setFromBufferAttribute(m.geometry.attributes.position).applyMatrix4(m.matrix)); } return b; };
  for (const type of DOORS) {
    const h = home({ fm_plain01: item(type) }), live = new Live(h.k), rule = (kind) => ({ fm_plain01: { entity: 'binary_sensor.x', type: kind } }), shut = points(h.meshes()), before = at(h), looks = h.meshes().map((m) => m.material);
    live.update({ states: say('binary_sensor.x', 'on') }, rule('hatch')); const now = points(h.meshes()), kept = new Set(shut.map(String));
    assert.notDeepEqual(now, shut, type); assert.ok(now.filter((p) => kept.has(String(p))).length > 35, `${type}: the body stands still`); assert.ok(Math.abs(at(h).min.z - before.min.z) < 0.03, `${type}: its back stays at the wall`);
    live.update({ states: say('binary_sensor.x', 'off') }, rule('hatch')); assert.deepEqual(points(h.meshes()), shut, type);
    live.update({ states: say('binary_sensor.x', 'on') }, rule('glow')); const lit = h.meshes().filter((m, i) => m.material !== looks[i]).length; assert.ok(lit > 0 && (h.meshes().length < 2 || lit < h.meshes().length), `${type}: ${lit} of ${h.meshes().length}`);
    live.stop(); assert.deepEqual(h.meshes().map((m) => m.material), looks);
  }
});
test('a thing that is picked to be moved looks as it is at home: a curtain half way, a door that is open, a lid that is off', () => {
  const picked = (type, ent, states) => { const m = Object.assign(Object.create(furnish), { k: Object.assign(home({ fm_x0000001: item(type) }).k, { _hass: { states } }) }); return m.buildRatio({ id: 'fm_x0000001', ...item(type), ent }).children; };
  const shown = (meshes, r) => meshes.filter((m) => m.userData.r === r && m.visible).length;
  let c = picked('openCurtain', 'cover.x', say('cover.x', 'open', { current_position: 50 })); assert.equal(shown(c, 'q2'), 0); assert.ok(shown(c, 'q3') > 0); const half = points(c);
  c = picked('openCurtain', 'cover.x', say('cover.x', 'open', { current_position: 100 })); assert.notDeepEqual(points(c), half);
  c = picked('openCurtain', 'cover.x', say('cover.x', 'closed', { current_position: 0 })); assert.ok(shown(c, 'q2') > 0); assert.equal(shown(c, 'q3'), 0);
  const shut = points(picked('fridge', 'binary_sensor.x', say('binary_sensor.x', 'off'))); assert.notDeepEqual(points(picked('fridge', 'binary_sensor.x', say('binary_sensor.x', 'on'))), shut);
  assert.equal(shown(picked('hotTub', 'binary_sensor.x', say('binary_sensor.x', 'on')), 'q1'), 0); assert.ok(shown(picked('hotTub', 'binary_sensor.x', say('binary_sensor.x', 'off')), 'q1') > 0);
  assert.ok(picked('fridge', undefined, {}).every((m) => m.visible));
});
test('a home that never opens the catalogue knows the same connections', () => {
  for (const [id, links] of Object.entries(early)) if (!TYPES[id].lm) assert.deepEqual(links, linksOf(TYPES[id]), id);
  assert.equal(viewer.fm_spa0001?.ent, 'lock.spa', 'a hot tub with a lock is drawn for people who only look');
});
test('only what the thing can show is offered, and a wrong one is refused', () => {
  const states = { ...say('binary_sensor.door', 'off', { device_class: 'door' }), ...say('binary_sensor.motion', 'off', { device_class: 'motion' }), ...say('lock.spa', 'locked'), ...say('light.led', 'on'), ...say('valve.water', 'open'), ...say('switch.water', 'on') };
  const offered = (type, ent) => { const m = Object.assign(Object.create(furnish), LAMP, { k: { _hass: { states }, _name: (e) => e, _newerList: [] }, layer: () => ({}), draft: null }), html = m.lampConnectHtml({ id: 'fm_x', type, ent }); return [m.entEntries.map((q) => q.e).sort().join(), html]; };
  assert.equal(offered('fridge')[0], 'binary_sensor.door'); assert.equal(offered('hotTub')[0], 'binary_sensor.door,lock.spa'); assert.equal(offered('wardrobe')[0], 'binary_sensor.door,light.led'); assert.equal(offered('waterMeterShutoff')[0], 'valve.water');
  assert.match(offered('fridge', 'binary_sensor.door')[1], /The door is open when the sensor says so/); assert.match(offered('wardrobe', 'light.led')[1], /Lights up in 3D when on/); assert.match(offered('wardrobe')[1], /lamp or door sensor/);
  assert.equal(validItems('fm_fridge01', item('fridge', { ent: 'binary_sensor.x' })), true); assert.equal(validItems('fm_fridge01', item('fridge', { ent: 'light.x' })), 'Invalid entity domain'); assert.notEqual(validItems('fm_sofa0001', item('sofa', { ent: 'binary_sensor.x' })), true);
});
test('the lid is a choice in the form, and it is saved', async () => {
  const layer = { fm_spa0001: item('hotTub') }, m = Object.assign(Object.create(furnish), { k: { _meshPerName: {}, _collisionStart() {}, _drawNow() {}, _data: { ceilHeight: 2.5, object: [], furnishings: {}, room: [] }, _roomAt: () => null, _pickGoal: [], _collisionText: () => '', _isLast: () => false, _itemsName: (n) => n }, layer: () => layer, notify() {}, draw() {}, showRatio() {}, clearRatio() {}, rebuild: async () => {}, saveStart() {}, undoBars() {}, catalog: {}, furnish: { begin() {}, drawBars() {}, end() {} }, turnedOn: true, draft: null });
  m.write = async (change) => { change(layer); }; m.openUp('fm_spa0001'); assert.equal(m.modified(), false);
  m.others({ target: { dataset: { f: 'lid' }, value: 'on' } }, true); assert.equal(m.draft.open, false); assert.equal(m.modified(), true); await m.save(); assert.equal(layer.fm_spa0001.open, false); assert.equal(validItems('fm_spa0001', layer.fm_spa0001), true);
  m.draft = null; m.openUp('fm_spa0001'); m.others({ target: { dataset: { f: 'lid' }, value: 'off' } }, true); assert.equal(m.modified(), true); await m.save(); assert.equal('open' in layer.fm_spa0001, false);
});

test('a lid that is on when there is snow comes with the snow and goes with it, and a lock that answers decides first', async () => {
  const lid = (h) => h.meshes().some((m) => m.userData.r === 'q1' && m.visible), season = (h, snow) => updateSeasonalItems(Object.assign(h.k, { _snow_on: snow }), { month: 1, snow }, () => new THREE.MeshBasicMaterial());
  for (const type of ['hotTub', 'yardSpa', 'roundTub']) {
    const h = home({ fm_spa0001: item(type, { open: 'snow' }) }); assert.equal(validItems('fm_spa0001', item(type, { open: 'snow' })), true);
    for (const snow of [true, false, true]) { season(h, snow); assert.equal(lid(h), snow, `${type}: at once, when the season changes`); await h.at({}); assert.equal(lid(h), snow, `${type}: and after the next answer`); }
    const late = home({ fm_spa0001: item(type, { open: 'snow' }) }); late.k._snow_on = false; await late.at({}); assert.equal(lid(late), false, 'a house that was built again');
    const lock = home({ fm_spa0001: item(type, { open: 'snow', ent: 'lock.x' }) }); lock.k._snow_on = true; for (const [x, on] of [['unlocked', false], ['locked', true], ['unlocked', false], ['unavailable', true]]) { await lock.at(say('lock.x', x)); assert.equal(lid(lock), on, `${type} ${x}`); }
  }
  const round = (more) => home({ fm_spa0001: item('roundTub', more) }); assert.equal(points(round({}).meshes()).join(), points(round({ open: false }).meshes()).join(), 'the round one has its lid on from the start'); assert.ok(round({ open: true }).box().max.y < round({}).box().max.y - 0.03);
  assert.equal(validItems('fm_cur0001', item('curtain', { open: 'snow' })), 'unknown field'); assert.equal(validItems('fm_sofa001', item('sofa', { open: 'snow' })), 'unknown field');
});
test('the choice of lid in the form: what is usual is not saved, and the other two are', async () => {
  for (const [type, usual] of [['hotTub', 'off'], ['yardSpa', 'off'], ['roundTub', 'on']]) for (const [value, open] of [['on', false], ['off', true], ['snow', 'snow']]) {
    const m = Object.assign(Object.create(furnish), { showRatio() {}, draft: item(type) }); m.others({ target: { dataset: { f: 'lid' }, value } }, true); assert.equal(m.draft.open, value === usual ? undefined : open, `${type} ${value}`);
  }
});

test('a curtain is right from the first picture: its state was here before the file that reads it', () => {
  const cloth = (r) => ({ visible: true, userData: { r } }), q2 = cloth('q2'), q3 = cloth('q3'); let drawn = 0;
  const k = { _data: { entityList: {}, planItems: { fm_c: { type: 'openCurtain', x: 0, z: 0, aimDir: 0, m: [200, 12, 240], entity: 'cover.c' } } }, _meshPerName: { fm_c: [q2, q3] }, _stat: () => ({ state: 'open', attributes: {} }), _drawNow: () => { drawn++; } };
  Object.create(movable).start({ card: k }); assert.deepEqual([q2.visible, q3.visible, drawn], [false, true, 1], 'the drawn cloth is not shown together with the open one');
});
