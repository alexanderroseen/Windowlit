import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Whoever installs the card must only meet their own home. The first tests read the source for entity ids and positions
// from the home where the card was made; the rest load the modules and move, enlarge and re-equip the house.
const elements = {};
globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {};
globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const ROOT = fileURLToPath(new URL('../', import.meta.url)), W = '../custom_components/windowlit/www/windowlit/';
await import(W + 'windowlit-card.js');
await import(W + 'plants/windowlit-plant-map.js');
const C = await import(W + 'fn/camera-data.js');
const AT_LOAD = C.CAMERAS.length;
const F = await import(W + 'fn/house-frame.js');
const { views } = await import(W + 'fn/quick-render.js');
const { zbItems } = await import(W + 'fn/zigbee3d.js');
const { weatherSensors } = await import(W + 'plants/windowlit-plant-map.js');
const { buildHouseEverything } = await import(W + 'fn/planbuild.js');
const { translateData } = await import(W + 'fn/field-names.js');
const { demoSource } = await import(W + 'datasource/demo.js');
const places = (await import(W + 'fn/places.js')).default;

// Only hashes: the ids and positions themselves are private and must not be published here either.
const hash = (s) => createHash('sha256').update('windowlit:' + s).digest('hex').slice(0, 12);
const KNOWN_IDS = new Set(`
  00350547bf14 00f0cc0705c4 01e0881e969a 05061945c4a0 058f1bcfa854 05e67f818947 06c7850e0a42 09c3b044b460 0a2f926b657a 0a8f8a389e7c 0ad98a9838c4 0b1af8830e05
  0bb0a74aaf34 0bfa7068d2ef 0c69219068e5 0c8661b15f65 0df807ef91e1 0e6dd9ce398a 0f6bb649191b 12700281cbcf 138ee5c17508 1690d1afc25a 16e87b53e84e 1a45355aa6cc
  1b8fa6acd513 1d2df3afc0e5 1e38f9244a0b 1e42142b3b3e 1ee0f479a2ae 1f17e1d72e09 277cb1e93cb7 283616f94370 2b888d8079ea 2c3af80b6496 2f9ab6ae076b 2fe8d0720735
  301d6e7617b4 310cabccc427 31a5e445e375 31fc021fca11 329a66654505 34654637b516 35b9238f35c9 3756bef03492 38680d878b58 3a52cab22810 3ac3b9a092af 3b73c60e96ed
  3d5854533d2c 3e5be8a35951 3f8779c05e14 3ff80cfe2a63 402f378d4bb4 4252b3fdd8f1 438e36f15752 44b04ac6b8c8 45e59e4d81e5 46a396c59bf8 47d8623ea09f 48028ff82709
  496c7a47cfb8 4a53ce0cacfa 4af527b17bfa 4ddd2b5eec4a 4e416c85ed60 515562f12769 52fd7a498390 53214c5eb3db 5358bcc267f9 538fdece1a23 543a5ec9a80f 55482c00f921
  55b1ccd37698 55e43b896bd1 5823f61565a0 587a44f7e0b8 59a03a289827 5aa5ddc1f350 5be640d54819 5c9f5d18b5b0 5d0a6e886543 5f3c4e1948de 619fc6a0fff6 61a730d6a8ed
  670173d5c010 6986a07463bd 69bba250708b 6a0e8de10881 6aadc2bf57eb 6ac98f0e2f5a 6aec506944b2 6b7a88304f94 6cd140cbeb54 6d1fddf577f9 6e01f2e4c672 6e17a24fe55c
  6e571fd470f9 6e6a7e26a583 6f50b8377ea8 6fd05d9152a3 72a3a57f6c24 72cd07ea6258 737ac18e8b12 75a96c819a61 7668cc5424ac 7696641950e2 78479e346380 798defb42854
  7995ce417a2a 799692981839 7b3b39340140 7c64bd51c7c1 7c7b2126d858 7ce660bc2444 7d04d1635682 7e39c32044e6 7e6d79001287 7eeb3b040026 82119de3fb6c 83176be87579
  83dfab55c09b 85963274c1d2 8733888c8771 881de71370cd 88d0b6f1353b 8ab87f55622e 8bea162d57ba 8d80b25831bc 8e50f0aaf7ed 8ebc7c4eb460 8f2a96d96924 9046af130123
  90a09dc29686 932d60378f15 933bd44db3ee 95711f94b7fc 95e806709f53 972058128502 972bacf0038b 979ed3b96c85 989d93bf9349 992cf21dad28 9ade9151cfd3 9c05a7d7ee2b
  9e378c23ab4a 9f6ba4404f79 a028487f633c a0a2c39fd055 a14b1d779482 a210bddea068 a27bf742b5d7 a2cccdf265e5 a332b6c34b3a a569799d640c a695a2cc31c0 a98734ae4193
  a99a08aae55e aa6c2c132ef8 aac0ea864068 ad2b45accfe1 adcf71cbc927 af6fc08d1447 b4fa986e2e3f b58f56039a3a b59989e0624c b5c41449a2d4 b5fa1433f4ae b6916d43afc5
  b78e758677bd b82494baef85 b8f8fe0d1a2d ba06cc30ac95 ba4ef0a005e8 baf6a3b294ae bcc8edd5cfe6 bde49075065f c1d0b86218aa c4cf35b36fd1 c6ee092dde3d c72ff17c2ea4
  c965af15a37b ca08c73549ef ca7e5f6fca24 cf4a99bc2891 cf636fcf0478 d05b541608ef d185130978e6 d26d831d5855 d2ab29bb695e d2f5d2b624d9 d3f4584acd65 d45e9177c25c
  d5bd51aef683 d82714c66bf8 d82c9c722f15 d9f7a88bf477 db60794e80d7 db90ee265b57 dcc67f8eec31 de61859471fc de81a87baea1 df9c0d554642 dfadec7c4951 e5d72cfdb1f0
  e6460884f3e4 e79966910641 e7e041e7cbaa e99da570f7d4 ea05de4a2800 ecd8c5f69d33 edb2e66fd657 ee9ac719171d ef63f32d6844 f01d6afd1eea f0a81f60a754 f15c91e6bbb8
  f15cddadbd61 f4a13493e5a1 f5d7a2395ad8 f716b90c1b7c f85415f3d172 f8694c6937f3 f8afaa7bdb05 f9fa6b1a6a20 fa1722fe654e fa758cbab0b3 fac5b2d43b68 fd8de6cef4d1
  ff7c95020c33
`.trim().split(/\s+/));
const KNOWN_PAIRS = new Set(`
  0292aa09fb35 048f86c5f79f 0906cc9c864f 0b69c7cb1069 0e4b91ae637e 0e83dfc65a6d 0edc1237020e 0f125a27cb8e 10abf41717e0 114a5123649e 1237577e7726 174b61435f04
  1c69abd77f06 1db5af33254f 2352ad6e1f06 244e8224a378 259decd7f35e 25a0150b3f12 26f784d46dce 2767d422ad6d 3224fb608e3d 353ddeaa2535 3645266e0266 365c55292101
  380350fcc6da 3eaae93cbf6e 45968baa4fe7 4de67d33d2a3 4e3c19e42177 55df39f0bd3b 5820c273dc62 5990c74c0c43 6595e03c310d 679f36967f68 6e2cf19fefef 7004da47f6e9
  72320ff5276f 73b85e927ada 784aa0ad02ad 7b3338b3f051 7cc7e0eb403b 7e50eade9e20 8a9e003fb7bd 8ad2b0e48740 8be20db05b9b 9bb8c11804c4 9bd43e4db810 a6b7fa424ece
  a86637a875d8 ad78a67ec912 b043dcca1e9c b632d905f031 b74eb4b3f4ac bd55ff82717b bddd26275069 bf1963dc9c7a c1450dfe548a c21903d56483 c5ed4549ecdb c7261bd0c0d2
  c83e51f19696 c8c4a32abba1 ca70d26c419b cd6f100a1730 cdff3bfd8083 ce2ca337b6f6 cea0a5920ac0 d16e2d523338 d26a58fe39cc d4090a8e487e d4b2fba7d7e3 d54ba466094e
  d6adfbb794f1 d7705a479f4e dbf1a7307b8a e38f3378f3f4 e5ae35c10d5b eab97c0aa787 ebdf1949cf3f ec9871bea99c ed7efbb15d30 f1a5ef293432 f272462457cb f3a5eb03c54e
  f3a5ffe93698 f4aacfc56d9a f81e570cbc0f f8916037aa46 f935acd323ef fc5094b47325
`.trim().split(/\s+/));

KNOWN_IDS.add(hash('camera.sentinel_main')); KNOWN_PAIRS.add(hash('123.25,-321.5'));   // made up, for the test of the search

const DEMO = /[\\/](datasource[\\/]demo|demo_homes[\\/])/, FOREIGN = /(three\.(core|module)|GLTF\w+|OrbitControls)[\w.]*js$/;
const files = readdirSync(ROOT, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.(js|json|py|yaml|md)$/.test(f.name)).map((f) => (f.parentPath ?? f.path).replace(/[\\/]$/, '') + '/' + f.name)
  .filter((f) => !/[\\/](tests|__pycache__|node_modules)[\\/]/.test(f) && !DEMO.test(f) && !FOREIGN.test(f));
const DOMAINS = 'binary_sensor|sensor|light|camera|switch|lawn_mower|vacuum|climate|media_player|lock|cover|device_tracker|input_[a-z]+|button|number|select|person|weather|scene|script|fan|event';
const idsIn = (text) => [...text.matchAll(new RegExp(`(?<![\\w.])(?:${DOMAINS})\\.[a-z0-9_]+`, 'g'))].map((m) => m[0]);
const pairsIn = (text) => [...text.matchAll(/(?<![\w.])(-?\d+(?:\.\d+)?)\s*,\s*(?=(-?\d+(?:\.\d+)?)(?![\w.]))/g)].map((m) => `${Number(m[1])},${Number(m[2])}`);
const leaks = (text) => [...idsIn(text).filter((e) => KNOWN_IDS.has(hash(e))), ...pairsIn(text).filter((p) => KNOWN_PAIRS.has(hash(p)))];

test('no entity id or position from the home where the card was made', () => {
  assert.ok(files.length > 200, 'the source files were not found');
  const found = [], declared = new Set();
  for (const f of files) {
    let hits = leaks(readFileSync(f, 'utf8'));
    // the storage format of drawn homes has one fixed point, declared once
    // (in a release with few files: once in all the packs together)
    const at = /fn[\\/]planbuild\.js$/.test(f) ? 'planbuild' : /windowlit[\\/]pack[\\/][\w-]+\.js$/.test(f) ? 'packs' : null, i = hits.indexOf('10.4,-0.6');
    if (at && i >= 0 && !declared.has(at)) { declared.add(at); hits = hits.toSpliced(i, 1); }
    if (hits.length) found.push(`${f.slice(ROOT.length)}: ${[...new Set(hits)].join(' ')}`);
  }
  assert.deepEqual(found, []);
});

test('the search itself would notice an id or a position that comes back', () => {
  assert.equal(leaks('const X = "camera.sentinel_main";').length, 1);
  assert.equal(leaks('at: { modeKey: [ 123.25,-321.50 ], goal: [1, 2] }').length, 1);
  assert.equal(leaks('new THREE.Vector3(123.25, -321.5, 33);').length, 1);
  assert.equal(leaks('const X = "camera.demo_entry", y = [1, 2.5];').length, 0);
});

test('a date, a time or a number is written in the language of the user, never straight in Swedish', () => {
  const found = [];
  for (const f of files.filter((x) => x.endsWith('.js'))) for (const m of readFileSync(f, 'utf8').matchAll(/toLocale\w*String\(\s*["']sv-SE["']/g)) found.push(`${f.slice(ROOT.length)}: ${m[0]}`);
  assert.deepEqual(found, []);
});

test('code names an entity only when it is a service, an example or a helper of the card', () => {
  const OK = new Set(['input_text.sg_justera', 'input_boolean.barnvaktslage', 'button.lk',
    'sensor.garden_weather_state', 'sensor.rain_last_7_days', 'sensor.rain_last_30_days', 'sensor.rain_next_3_days', 'sensor.lowest_temperature_next_48_h',
    'lock.unlock', 'lock.open', 'lock.lock', 'cover.open_cover', 'cover.close_cover', 'cover.toggle', 'lock.x', 'person.x', 'switch.x']);
  const found = [];
  for (const f of files.filter((x) => x.endsWith('.js'))) for (const m of readFileSync(f, 'utf8').matchAll(new RegExp(`["'\`]((?:${DOMAINS})\\.[a-z0-9_]+)["'\`]`, 'g')))
    if (!OK.has(m[1]) && !/^[a-z_]+\.example/.test(m[1])) found.push(`${f.slice(ROOT.length)}: ${m[1]}`);
  assert.deepEqual(found, []);
});

test('no camera is known before Home Assistant has been read', () => {
  assert.equal(AT_LOAD, 0);
  assert.deepEqual(C.customCameras({ states: { 'light.a': { state: 'on', attributes: {} } } }), []);
});

const home = (dx = 0, dz = 0, k = 1) => ({ room: [{ id: 'a', nameLabel: 'Den', box: [dx, dz, dx + 6 * k, dz + 5 * k] }, { id: 'b', nameLabel: 'Hall', box: [dx + 6 * k, dz, dx + 10 * k, dz + 8 * k] }],
  patios: [{ id: 'p', nameLabel: 'Terrace', box: [dx, dz + 8 * k, dx + 6 * k, dz + 12 * k] }], mark: { level: 0, plot: [dx - 5, dz - 5, dx + 20 * k, dz + 20 * k] } });
const near = (a, b, what) => { assert.equal(a.length, b.length, what); a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${what}: ${a} is not ${b}`)); };

test('every view and place follows the house when it stands somewhere else', () => {
  const dx = 137, dz = -52, A = home(), B = home(dx, dz), move = ([x, y, z]) => [x + dx, y, z + dz];
  const all = (d) => ({ start: F.startView(d), ...views(d) });
  for (const [name, v] of Object.entries(all(A))) { near(all(B)[name].pos, move(v.pos), name); near(all(B)[name].goal, move(v.goal), name); }
  near(F.middle(B), [F.middle(A)[0] + dx, F.middle(A)[1] + dz], 'middle');
  near(F.panLimit(B), F.panLimit(A).map((v, i) => v + (i % 2 ? dz : dx)), 'limit');
  F.places(A).forEach((p, i) => near([F.places(B)[i].x, F.places(B)[i].z], [p.x + dx, p.z + dz], p.nameLabel));
});

test('the start view stands further away from a larger house and always looks at it', () => {
  const far = (d) => { const v = F.startView(d); return Math.hypot(...v.pos.map((q, i) => q - v.goal[i])); };
  assert.ok(far(home(0, 0, 1)) < far(home(0, 0, 2)) && far(home(0, 0, 2)) < far(home(0, 0, 4)));
  for (const d of [null, {}, { room: [] }, { room: [{ id: 'x' }], patios: [{ box: [1, 'a', 2, 3] }] }]) assert.ok([...F.startView(d).pos, ...F.startView(d).goal, ...F.panLimit(d)].every(Number.isFinite));
});

test('shortcuts are the outdoor areas and rooms of the model', () => {
  assert.deepEqual(F.places(home()).map((p) => p.nameLabel), ['Terrace', 'Den', 'Hall']);
  assert.deepEqual(F.places({}), []);
  const made = [], bar = { hidden: true, replaceChildren(...l) { this.children = l; } }, flown = [];
  globalThis.document ??= { createElement: () => { const b = { style: {} }; made.push(b); return b; } };
  places.start({ rotation: { querySelector: () => bar }, card: { _data: home(), _flyTo: (...a) => flown.push(a) } });
  assert.deepEqual(bar.children.map((b) => b.textContent), ['Terrace', 'Den', 'Hall']);
  bar.children[1].onclick();
  assert.deepEqual(flown, [[3, 2.5, 6]]);
  places.stop();
  assert.equal(bar.children.length, 0);
});

const plan = (name) => translateData(JSON.parse(readFileSync(new URL(`${W}demo_homes/${name}.json`, import.meta.url), 'utf8')));
const source = async (name, edit = (p) => p) => (await demoSource({ plan: edit(plan(name)), planName: 'test-' + name, permanent: false })).hass;
const withoutCameras = (p) => ({ ...p, devices: (p.devices || []).filter((d) => !d[0].startsWith('camera.')) });

test('a demo home without cameras has none', async () => {
  for (const name of ['flat-2-rooms', 'flat-two-levels', 'villa-1-storey', 'show-home']) {
    const h = await source(name, withoutCameras);
    assert.ok(Object.keys(h.states).length > 5, name);
    assert.deepEqual(C.customCameras(h), [], name);
    assert.deepEqual(C.doorbells(h).filter((r) => h.states[r.ent]), [], name);
  }
});

test('a demo home with other cameras shows those, placed by its own house', async () => {
  const h = await source('villa-1-storey', (p) => ({ ...withoutCameras(p), devices: [...withoutCameras(p).devices,
    ['camera.back_gate_main', 'cam1', 'Back gate', 'X', 'hall', 'idle', {}, 'demo'], ['camera.back_gate_sub', 'cam1', 'Back gate', 'X', 'hall', 'idle', {}, 'demo'],
    ['binary_sensor.back_gate_person', 'cam1', 'Back gate person', 'X', 'hall', 'off', { device_class: 'motion' }, 'demo'],
    ['camera.shed', 'cam2', 'Shed', 'X', 'hall', 'idle', {}, 'demo']] }));
  const found = C.customCameras(h);
  assert.deepEqual(found.map((c) => c.id).sort(), ['back_gate', 'shed']);
  assert.equal(found.find((c) => c.id === 'back_gate').sensors.person, 'binary_sensor.back_gate_person');
  assert.equal(C.cameraForSensor('binary_sensor.back_gate_person').cctv.id, 'back_gate');
  const d = await buildHouseEverything(plan('villa-1-storey'), {}), b = F.frame(d), card = { _data: d };
  const at = found.map((c) => C.camera(card, c.id).modeKey);
  for (const [x, z] of at) assert.ok(x > b[0] - 3 && x < b[2] + 3 && z > b[1] - 3 && z < b[3] + 3, `${x},${z} is not at the house ${b}`);
  assert.notDeepEqual(at[0], at[1]);
});

const device = (id, list) => Object.fromEntries(list.map(([e, translation_key]) => [e, { entity_id: e, device_id: id, translation_key }]));
const states = (E, attributes = {}) => Object.fromEntries(Object.keys(E).map((e) => [e, { entity_id: e, state: 'off', attributes: attributes[e] || {} }]));

test('sensors and steering are found in any language through the device', () => {
  const entities = device('d1', [['camera.hof_klar', 'main'], ['binary_sensor.hof_bewegung', null], ['binary_sensor.hof_fahrzeug', 'vehicle'], ['binary_sensor.hof_besucher', 'visitor'],
    ['button.hof_links', 'ptz_left'], ['button.hof_halt', 'ptz_stop'], ['number.hof_vergroesserung', 'zoom']]);
  const h = { entities, states: states(entities, { 'binary_sensor.hof_bewegung': { device_class: 'motion' }, 'binary_sensor.hof_fahrzeug': { device_class: 'motion' } }) };
  const c = C.customCameras(h).find((x) => x.image === 'camera.hof_klar');
  assert.deepEqual(c.sensors, { visitor: 'binary_sensor.hof_besucher', vehicle: 'binary_sensor.hof_fahrzeug', motion: 'binary_sensor.hof_bewegung' });
  assert.deepEqual(C.ptzFor(c, h), { preset: null, arrows: { left: 'button.hof_links' }, stop: 'button.hof_halt', home: null, zoom: 'number.hof_vergroesserung' });
});

test('a recorder with several cameras keeps their sensors apart, and late entities are picked up', () => {
  const entities = device('nvr', [['camera.north_main', null], ['camera.south_main', null], ['binary_sensor.north_person', 'person']]);
  const h = { entities, states: states(entities) };
  const by = (id) => C.customCameras(h).find((c) => c.id === id);
  assert.deepEqual([by('north').sensors, by('south').sensors], [{ person: 'binary_sensor.north_person' }, {}]);
  h.entities = { ...entities, ...device('nvr', [['binary_sensor.south_person', 'person']]) }; h.states = states(h.entities);
  assert.deepEqual(by('south').sensors, { person: 'binary_sensor.south_person' });
});

test('the home file can place and name cameras, and the rest still comes from Home Assistant', () => {
  const entities = { ...device('d2', [['camera.pier_main', null], ['binary_sensor.pier_person', 'person']]) }, h = { entities, states: states(entities) };
  C.useOwnCameras([{ id: 'pier', name: 'The pier', image: 'camera.pier_main', position: [3, 4], aim: [3, 9], height: 1.4, fov: 120, range: 6 }, { image: 'light.wrong' }, null, { id: 'gone', image: 'camera.gone', position: [1, 1], aim: [2, 2] }]);
  const all = C.customCameras(h), c = C.camera({ _data: home() }, 'pier');
  assert.deepEqual(all.map((x) => x.id), ['pier']);
  assert.deepEqual([c.nameLabel, c.modeKey, c.goal, c.height, c.fov, c.range, c.sensors, c.moved], ['The pier', [3, 4], [3, 9], 1.4, 120, 6, { person: 'binary_sensor.pier_person' }, false]);
  const moved = C.camera({ _data: home(), _cctvMode: { cameras: { pier: { modeKey: [7, 7], goal: [8, 8] } } } }, 'pier');
  assert.deepEqual([moved.modeKey, moved.moved], [[7, 7], true]);
});

test('the own block in house.json survives loading and wins over what is derived', () => {
  const own = { startView: { pos: [1, 20, 30], goal: [2, 1, 3] }, places: [{ name: 'Sauna', x: 4, z: 5, distance: 12 }, { name: '', x: 1, z: 1 }, { name: 'Broken', x: 'a', z: 1 }],
    cameras: [{ id: 'garaget', image: 'camera.garage_main', position: [1, 2], aim: [3, 4] }], items: { 'binary_sensor.lid': 'mailbox_lid', 'light.wall': 'fixture_wall', nonsense: 'x' } };
  const d = translateData({ ...home(), own });
  assert.deepEqual(d.own, own);
  assert.deepEqual(F.startView(d), own.startView);
  assert.deepEqual(F.places(d), [{ nameLabel: 'Sauna', x: 4, z: 5, distance: 12 }]);
  assert.deepEqual(zbItems(d), { 'binary_sensor.lid': 'mailbox_lid' });
  assert.deepEqual(zbItems(home()), {});
});

test('doors and robots find their object through the model', () => {
  const d = { ...home(), clickable: { front_door: 'lock.front', brand_dock: 'vacuum.robot', brand_station: 'lawn_mower.robot', brand_mower: 'lawn_mower.robot' }, openings: [{ ent: 'binary_sensor.front', object: ['front_door'] }] };
  assert.deepEqual([F.itemOf(d)['binary_sensor.front'], F.itemOf(d)['lock.front']], ['front_door', 'front_door']);
  assert.deepEqual([F.robotBase(d, 'vacuum'), F.robotBase(d, 'lawn_mower'), F.robotBase(home(), 'vacuum')], ['brand_dock', 'brand_station', null]);
});

test('the plant map uses the sensors of the package unless the home names others', () => {
  assert.equal(weatherSensors({}, null).state, 'sensor.garden_weather_state');
  const own = weatherSensors({ weather_sensors: { rain_7_days: 'sensor.card' } }, { weatherSensors: { rain_7_days: 'sensor.file', state: 'sensor.mine', lowest_48_h: 'not an id' } });
  assert.deepEqual([own.rain_7_days, own.state, own.lowest_48_h], ['sensor.card', 'sensor.mine', 'sensor.lowest_temperature_next_48_h']);
});

test('a wall that meets another at a window stops at its face, and fills the corner everywhere else', async () => {
  const { wallEnds } = await import(W + 'fn/planbuild.js'), r = (l) => l.map((v) => Math.round(v * 1000) / 1000);
  const outer = { id: 'o', a: [4, 0], b: [4, 6], t: 0.3 }, inner = { id: 'i', a: [0, 3], b: [4, 3], t: 0.1 }, wall = (pos, width = 0.8) => ({ wallList: [outer, inner], openings: pos == null ? [] : [{ wall: 'o', pos, width }] });
  assert.deepEqual(r(wallEnds(inner, wall())), [-0.05, 4.05], 'no window'); assert.deepEqual(r(wallEnds(inner, wall(3))), [-0.05, 3.85], 'at the window');
  assert.deepEqual(r(wallEnds(inner, wall(3.42))), [-0.05, 3.85], 'a few centimetres of it are enough'); assert.deepEqual(r(wallEnds(inner, wall(5))), [-0.05, 4.05], 'the window is further on');
  const turned = { ...inner, a: inner.b, b: inner.a }; assert.deepEqual(r(wallEnds(turned, { ...wall(3), wallList: [outer, turned] })), [0.15, 4.05], 'drawn the other way');
  const beyond = { ...inner, a: [8, 3] }; assert.deepEqual(r(wallEnds(beyond, { ...wall(3), wallList: [outer, beyond] })), [-0.05, 3.85], 'from the other side');
  const short = { ...inner, b: [3.9, 3] }; assert.deepEqual(r(wallEnds(short, { ...wall(3), wallList: [outer, short] })), [-0.05, 3.85], 'drawn to somewhere inside the wall');
  const upstairs = { ...inner, storey: 1 }; assert.deepEqual(r(wallEnds(upstairs, { ...wall(3), wallList: [outer, upstairs] })), [-0.05, 4.05]);
  assert.deepEqual(r(wallEnds({ ...inner, b: [6, 3] }, wall(3))), [-0.05, 6.05], 'a wall that goes through is left alone');
});

test('in a square corner a wall goes to the far face of the other, also when that is thicker, thinner or drawn a little beside it', async () => {
  const { wallEnds } = await import(W + 'fn/planbuild.js'), r = (l) => l.map((v) => Math.round(v * 1000) / 1000), go = (w, ...others) => r(wallEnds(w, { wallList: [w, ...others], openings: [] }));
  const thin = { id: 'a', a: [0, 0], b: [4, 0], t: 0.15 }, thick = { id: 'b', a: [4, 0], b: [4, 6], t: 0.3 };
  assert.deepEqual(go(thin, thick), [-0.075, 4.15], 'no notch beside the thick wall'); assert.deepEqual(go(thick, thin), [-0.075, 6.15], 'the thick wall does not stand out as a plank');
  assert.deepEqual(go({ ...thin, a: thin.b, b: thin.a }, thick), [-0.15, 4.075], 'drawn the other way');
  const beside = { ...thin, b: [3.93, 0] }; assert.deepEqual(go(beside, thick), [-0.075, 4.15], 'the ends do not quite meet'); assert.deepEqual(go({ ...thin, b: [4.05, 0] }, thick), [-0.075, 4.15], 'drawn a little too far');
  assert.deepEqual(go(thin, { ...thick, a: [4, -3], b: [4, 3] }), [-0.075, 4.075], 'a wall that goes on past the corner changes nothing'); assert.deepEqual(go(thin, { ...thick, storey: 1 }), [-0.075, 4.075], 'nor one upstairs');
  assert.deepEqual(go(thin, { ...thick, b: [7, 3] }), [-0.075, 4.075], 'nor one that meets it askew'); assert.deepEqual(go(thin, { ...thick, a: [4.6, 0], b: [4.6, 6] }), [-0.075, 4.075], 'nor one that stands somewhere else');
  const like = { ...thick, t: 0.15 }; assert.deepEqual([go(thin, like), go(like, thin)], [[-0.075, 4.075], [-0.075, 6.075]], 'two walls alike: as it always was');
});
test('where walls of different looks meet, one of them fills the corner and the other stops at its face', async () => {
  const { wallMeets } = await import(W + 'fn/wall-meet.js'), r = (l) => l.map((v) => Math.round(v * 1000) / 1000), no = new Map();
  const outer = { id: 'o', a: [4, 0], b: [4, 6], t: 0.3, facade: 'lap' }, top = { id: 't', a: [0, 0], b: [4, 0], t: 0.3, facade: 'lap' }, inner = { id: 'i', a: [0, 3], b: [4, 3], t: 0.1 };
  const go = (list, { through = [], tall = {}, skip } = {}) => { const f = wallMeets({ wallList: list, openings: [] }, no, { sideOf: (w) => (through.includes(w.id) ? 0 : 1), span: (w) => [0, tall[w.id] || 250], skip }); return (w) => { const q = f(w); return [r(q.ends), r(q.core)]; }; };
  assert.deepEqual(go([outer, inner])(inner), [[-0.05, 3.85], [-0.05, 3.85]], 'a wall indoors stops at the outer wall'); assert.deepEqual(go([outer, inner])(outer)[0], [-0.15, 6.15], 'the outer wall goes on');
  assert.deepEqual(go([outer, top])(top), [[-0.15, 4.15], [-0.15, 4.15]], 'two walls alike fill the corner both');
  assert.deepEqual(go([top, outer], { through: ['o'] })(top), [[-0.15, 4.15], [-0.15, 3.85]], 'beside a wall that is facade right through only the inner part stops, the facade goes on to the corner');
  assert.deepEqual(go([top, outer], { through: ['o'] })(outer)[0], [-0.15, 6.15], 'and that wall fills the corner');
  const flat = { ...top, facade: undefined, side: 'neighbour', t: 0.25 }, plain = { ...outer, facade: undefined }, both = go([flat, plain]);
  assert.deepEqual([both(flat)[0], both(plain)[0]], [[-0.125, 4.15], [0.125, 6.15]], 'one fills the corner to the outside of the other, which stops at its face: never both, and nothing stands out');
  assert.deepEqual(go([outer, inner], { tall: { o: 200 } })(inner)[0], [-0.05, 4.05], 'a lower wall hides nothing'); assert.deepEqual(go([outer, inner], { skip: (w) => w.id === 'o' })(inner)[0], [-0.05, 4.05], 'nor does a wall of glass');
  assert.deepEqual(go([outer, { ...inner, facade: 'lap' }])({ ...inner, facade: 'lap' })[0], [-0.05, 4.05], 'alike: as it was');
});
