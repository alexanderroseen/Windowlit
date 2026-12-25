/* What hangs on a wall gets its start height when it is new, stays where it is when it is old, and is put away while the walls are lowered. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), kit = await import(W + 'fn/kit.js');
const early = Object.fromEntries(Object.entries(kit.TYPES).map(([id, t]) => [id, t.mount]));
const { TYPES, buildObject, layerOn, validItems } = kit; await kit.types(json);
const { highOnWalls, LOWERED } = await import(W + 'fn/wall-items.js'), { default: furnish } = await import(W + 'fn/furnish-module.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];

const ROOM = { id: 'hall', nameLabel: 'Hall', floor: 'golv_hall', box: [0, 0, 5, 4], windowPane: [] };
/* Objects being edited: a floor at 4 cm and a table, as in a drawn home. */
function editor(layer = {}, floorY = 0.04, room = ROOM) {
  const plane = (name, x, y, z, b, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(b, 0.02, d), new THREE.MeshBasicMaterial()); m.name = name; m.position.set(x, y - 0.01, z); m.updateMatrixWorld(true); return m; };
  const goal = [plane('golv_hall', 2.5, floorY, 2, 5, 4)], said = [];
  const k = { _pickGoal: goal, _meshPerName: {}, _floorY: 0, _data: { ceilHeight: 2.5, object: [], furnishings: {}, room: [room] }, _roomAt: (x, z) => (x >= 0 && x <= 5 && z >= 0 && z <= 4 ? room : null), _isLast: () => false, _collisionText: () => '', _collisionStart() {}, _itemsName: (n) => n, _drawNow() {} };
  const m = Object.assign(Object.create(furnish), { k, turnedOn: true, draft: null, saving: false, catalog: {}, layer: () => layer, notify(t) { said.push(t); }, draw() {}, showRatio() {}, clearRatio() {}, rebuild: async () => {}, undoBars() {}, saveStart() {}, startPlace: () => ({ x: 2, z: 1 }), panel: { querySelector: () => null }, furnish: { begin() {}, drawBars() {} } });
  m.write = async (change) => { change(layer); };
  return { m, k, layer, said, type: (id) => { m.fresh(); m.chooseType(id); return m.draft; } };
}
/* The lowest and highest point of the drawing, in centimetres above the floor. */
const span = (u, floorY = 0.04) => { const y = buildObject('fm_test1', u).o.d.flatMap(({ p }) => p.filter((_, i) => i % 3 === 1)); return [Math.min(...y) - floorY * 100, Math.max(...y) - floorY * 100]; };
const near = (a, b, why) => assert.ok(Math.abs(a - b) <= 1, `${why || ''} ${a} should be ${b}`);

test('every new wall thing hangs at its start height, and only once', () => {
  const { type } = editor(); let n = 0;
  for (const [id, t] of Object.entries(TYPES)) if (t.mount === 'wall' && t.group !== 'Outdoor') { const u = type(id); near(span(u)[0], t.up, id); assert.equal(u.height, t.up, id); n++; }
  assert.ok(n > 50);
  near(span(type('sofa'))[0], 0); assert.equal(type('sofa').height, undefined);
});
test('a low ceiling lowers the start, and the new height is saved in y with no new field', async () => {
  const { m, layer, type } = editor({}, 0.04, { ...ROOM, ceilHeight: 1.9 });
  assert.equal(type('wallart').height, Math.round(190 - TYPES.wallart.m[2])); m.others({ target: { dataset: { f: 'height' }, value: '95' } }, true); near(span(m.draft)[0], 95);
  const id = m.draft.id; await m.save();
  assert.equal(layer[id].y, 0.99); assert.deepEqual(Object.keys(layer[id]).sort(), ['aimDir', 'f', 'm', 'nameLabel', 'type', 'x', 'y', 'z']); assert.equal(validItems(id, layer[id]), true);
});
const OLD = { type: 'wallart', nameLabel: 'Old picture', x: 1, z: 1, y: 0.04, aimDir: 0, m: [60, 3, 80], f: ['#6b7a8f', '#3a3a3a'] };
test('what is already in a home stays where it is, also when it is moved or gets a new size', () => {
  for (const [type, y] of [['wallart', 0.04], ['wallart', 1.337], ['mirror', 0.04], ['mirror', 0.3], ['wallLamp', 0.79], ['towelRail', 0.04]]) {
    const layer = { fm_old1: { ...OLD, type, y } }, before = structuredClone(layer), { m } = editor(layer);
    m.openUp('fm_old1'); assert.equal(m.draft.y, y, type); assert.equal(m.modified(), false); assert.deepEqual(layer, before);
    m.draft.x = 3; m.land(true); assert.equal(m.draft.y, y, type + ' moved'); m.others({ target: { dataset: { f: 'm2' }, value: '70' } }, true); assert.equal(m.draft.y, y, type + ' new size');
  }
  const { m } = editor({ fm_old1: { ...OLD, type: 'mirror' } }); m.openUp('fm_old1'); assert.equal(m.draft.height, 110, 'the height in the drawing is counted');
});
test('an old picture on the floor can be hung up', () => {
  const { m, said } = editor({ fm_old1: { ...OLD } }); m.openUp('fm_old1'); assert.match(said.at(-1), /stands on/);
  m.others({ target: { dataset: { f: 'height' }, value: '120' } }, true); near(m.draft.y * 100, 124); assert.match(said.at(-1), /1\.20 m over the floor/); assert.equal(m.modified(), true);
  assert.match(m.hangHtml(m.draft, TYPES.wallart), /data-f="height" value="120"/); assert.equal(m.hangHtml({ type: 'sofa' }, TYPES.sofa), '');
});
test('a copy keeps the height, another shape gets its own', () => {
  const { m } = editor({ fm_old1: { ...OLD, y: 1.54 } }); m.k._objBox = () => new Map(); m.furnish.drawBars = () => {};
  m.openUp('fm_old1'); m.copy(); m.cancel = () => { m.draft = null; }; m.paste(); assert.equal(m.draft.fresh, true); assert.equal(m.draft.y, 1.54);
  const e = editor(); e.type('wallart'); e.m.draft.previousType = 'wallart'; e.m.draft.type = null; e.m.chooseType('wallSocket'); assert.equal(e.m.draft.height, 20);
  e.type('sofa'); e.m.draft.previousType = 'sofa'; e.m.draft.type = null; e.m.chooseType('wallCabinet'); assert.equal(e.m.draft.height, 140);
});

/* The house as the card builds it, up to where the ground and the lamps are added. */
const cube = (n, y1, y2, x = 1, z = 0.1, w = 0.3) => ({ n, d: [{ m: 'white', p: [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [(x + (i & 1 ? w : -w)) * 100, i & 2 ? y2 : y1, (z + (i & 4 ? 0.02 : -0.02)) * 100]), i: [0, 1, 3, 0, 3, 2, 4, 5, 7, 4, 7, 6] }] });
function built(layer = {}, own = {}) {
  const data = { ceilHeight: 2.5, room: [ROOM], roomGroups: [], hooks: { lampObject: {} }, snow: {}, openings: [], entityList: { garageDoor: {} }, material: { white: { c: '#ffffff' } }, groups: { roof: [], wall: ['vagg_1'] }, ...own, object: [cube('vagg_1', 0, 250), cube('golv_hall', 0, 4, 2.5, 2, 2.5), ...(own.object || [])] };
  const { d } = layerOn(data, layer), k = Object.create(Card.prototype), stop = new Error('built');
  Object.assign(k, { _level: { shadows: false }, _e: 0, _roofMat: [] }); Object.defineProperties(k, Object.fromEntries(['_neighbourVision', '_poleVision', '_drawNow'].map((n) => [n, { value: n === '_neighbourVision' ? () => { throw stop; } : () => {} }])));
  assert.throws(() => k._buildScen(d), (e) => e === stop);
  const seen = (name) => { const l = (k._meshPerName[name] || k._mobPart[name].map((p) => p.mesh)); return l.every((m) => { for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; }); };
  return { k, seen, walls: (e) => { k._e = e; k._applyE(); } };
}
const item = (type, y, more = {}) => ({ type, nameLabel: type, x: 1, z: 0.1, y, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ...more });
test('lowered walls put away what hangs above them, and raised walls bring it back', () => {
  const { k, seen, walls } = built({ fm_picture1: item('wallart', 1.24), fm_mirror01: item('mirror', 0.04), fm_socket01: item('wallSocket', 0.24), fm_onfloor1: item('wallart', 0.04), fm_sofa0001: item('sofa', 0.04), fm_garden01: item('wallart', 1.24, { x: 20, z: 20 }) });
  walls(0); for (const id of ['fm_picture1', 'fm_mirror01', 'fm_socket01', 'fm_onfloor1', 'fm_sofa0001', 'fm_garden01']) assert.equal(seen(id), true, id);
  walls(1); assert.equal(k._wall.scale.y, LOWERED); assert.equal(seen('fm_picture1'), false); assert.equal(seen('fm_mirror01'), false);
  for (const id of ['fm_socket01', 'fm_onfloor1', 'fm_sofa0001', 'fm_garden01']) assert.equal(seen(id), true, id);
  k._highShown = true; k._highVision(); assert.equal(seen('fm_picture1'), true, 'shown while objects are edited'); k._highShown = false; k._highVision(); assert.equal(seen('fm_picture1'), false);
  walls(0); assert.equal(seen('fm_picture1'), true); assert.equal(seen('fm_mirror01'), true);
});
test('the pictures of a ready-made model follow too, but not the sofa under them or what is tapped', () => {
  const own = { object: [cube('mobel_hall_tavla', 150, 190), cube('mobel_hall_tavla_bild', 151, 189), cube('mobel_hall_soffa', 0, 80), cube('mobel_hall_spegel', 105, 185)], furnishings: { mobel_hall_tavla: ['mobel_hall_tavla', 'mobel_hall_tavla_bild'], mobel_hall_soffa: ['mobel_hall_soffa'], mobel_hall_spegel: ['mobel_hall_spegel'] }, clickable: { mobel_hall_spegel: 'light.mirror' } };
  const { seen, walls } = built({}, own); walls(1);
  assert.equal(seen('mobel_hall_tavla'), false); assert.equal(seen('mobel_hall_soffa'), true); assert.equal(seen('mobel_hall_spegel'), true); walls(0); assert.equal(seen('mobel_hall_tavla'), true);
});
test('a thing connected to Home Assistant stays, and an upper floor counts from its own floor', () => {
  const high = (layer, rooms) => [...highOnWalls({ ceilHeight: 2.5, object: Object.entries(layer).map(([id, f]) => buildObject(id, f).o) }, rooms)];
  assert.deepEqual(high({ fm_tv000001: item('tvWall', 0.99), fm_tv000002: item('tvWall', 0.99, { ent: 'media_player.hall' }) }, [ROOM]), ['fm_tv000001']);
  const two = [ROOM, { ...ROOM, id: 'up', storey: 1, y: 2.7 }];
  assert.deepEqual(high({ fm_low00001: item('wallSocket', 2.94), fm_high0001: item('wallart', 3.94) }, two), ['fm_high0001']);
});
test('a home that never opens the catalogue knows the same wall things', () => {
  for (const [id, t] of Object.entries(TYPES)) if (id in early && !t.lm) assert.equal(early[id] === 'wall', t.mount === 'wall', id);
});
test('a new thing is called what it is in the language of the home, and gets the new name with a new shape unless the person has written one', async () => {
  const L = await import(new URL('lang.js', new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url))), old = globalThis.fetch;
  const h = { language: 'sv', connection: {}, callWS: async (m) => (/data_info/.test(m.type) ? { url: '/d/', files: { 'lang/sv.json': 1 } } : { language: 'auto' }) };
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ 'Bullet camera': 'Kamera på väggfäste', 'Dome camera': 'Kupolkamera' }) }); L.setLanguage('sv');
  try {
    await L.loadLanguage(h); assert.equal(L.say('Bullet camera'), 'Kamera på väggfäste');
    const e = editor(), again = (type) => { e.m.draft.previousType = e.m.draft.type; e.m.draft.type = null; e.m.chooseType(type); return e.m.draft.nameLabel; };
    assert.equal(e.type('bulletCamera').nameLabel, 'Kamera på väggfäste'); assert.equal(again('domeCamera'), 'Kupolkamera');
    e.m.draft.nameLabel = 'Dome camera'; assert.equal(again('bulletCamera'), 'Kamera på väggfäste');   // saved before in English
    e.m.draft.nameLabel = 'Kameran vid grinden'; assert.equal(again('domeCamera'), 'Kameran vid grinden');
  } finally { L.setLanguage(''); globalThis.fetch = old; }
});
