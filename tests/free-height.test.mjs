/* A thing that stands on the floor or on a table, and a lamp in the ceiling, can be given a height of its own above the floor. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', json = async (path) => JSON.parse(await readFile(new URL(W + 'fn/' + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), kit = await import(W + 'fn/kit.js'), { TYPES, validItems } = kit; await kit.types(json);
const { default: furnish } = await import(W + 'fn/furnish-module.js'), { canRaise } = await import(W + 'fn/wall-items.js');

const ROOM = { id: 'hall', nameLabel: 'Hall', floor: 'golv_hall', box: [0, 0, 5, 4], windowPane: [] };
function editor(layer = {}, table = false) {
  const block = (name, x, top, z, b, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(b, 0.02, d), new THREE.MeshBasicMaterial()); m.name = name; m.position.set(x, top - 0.01, z); m.updateMatrixWorld(true); return m; };
  const goal = [block('golv_hall', 2.5, 0.04, 2, 5, 4)], said = []; if (table) goal.push(block('mobel_soffbord_1', 1.1, 0.78, 1.05, 1.2, 0.8));
  const k = { _pickGoal: goal, _meshPerName: {}, _floorY: 0, _objBox: () => new Map(), _data: { ceilHeight: 2.5, object: table ? [{ n: 'mobel_soffbord_1', d: [{ m: 'white', p: [50, 4, 65, 170, 78, 145, 50, 78, 145], i: [0, 1, 2] }] }] : [], furnishings: {}, room: [ROOM] }, _roomAt: (x, z) => (x >= 0 && x <= 5 && z >= 0 && z <= 4 ? ROOM : null), _isLast: () => false, _collisionText: () => '', _collisionStart() {}, _itemsName: (n) => n, _drawNow() {} };
  const m = Object.assign(Object.create(furnish), { k, turnedOn: true, draft: null, saving: false, catalog: {}, layer: () => layer, notify(t) { said.push(t); }, draw() {}, showRatio() {}, clearRatio() {}, rebuild: async () => {}, undoBars() {}, saveStart() {}, startPlace: () => ({ x: 1, z: 1 }), panel: { querySelector: () => null }, furnish: { begin() {}, drawBars() {}, iImage() {} } });
  m.write = async (change) => { change(layer); };
  return { m, layer, said, type: (id) => { m.fresh(); m.chooseType(id); return m.draft; }, set: (f, value) => m.others({ target: { dataset: { f }, value: String(value) } }, true) };
}
const is = (a, b, why) => assert.ok(Math.abs(a - b) < 0.0011, `${why || ''} ${a} should be ${b}`);
const old = (type, y, more = {}) => ({ type, nameLabel: type, x: 1, z: 1, y, aimDir: 0, m: TYPES[type].m.slice(), f: TYPES[type].f.slice(), ...more });

test('an oven, a cushion, a strip and a ceiling lamp get the height that is written, keep it when they are moved, and are saved', async () => {
  for (const id of ['glassOven', 'doorCabinet', 'throwCushion', 'lightBar', 'ceilingLamp', 'lightFrame']) {
    const { m, layer, said, type, set } = editor({}, true), u = type(id), start = u.y; assert.equal(m.raised(u), false, id); assert.match(m.raiseHtml(u, TYPES[id]), /data-f="height"/); assert.doesNotMatch(m.raiseHtml(u, TYPES[id]), /setdown/);
    set('height', 62); is(m.draft.y, 0.66, id); assert.match(said.at(-1), /0\.62 m over the floor/, id); assert.match(m.raiseHtml(m.draft, TYPES[id]), /value="62".*setdown/s);
    m.draft.x = 3; m.draft.z = 3; m.land(true); is(m.draft.y, 0.66, id + ' moved'); set('m2', 30); is(m.draft.y, 0.66, id + ' new size');
    const key = m.draft.id; await m.save(); is(layer[key].y, 0.66); assert.equal(validItems(key, layer[key]), true); assert.equal('height' in layer[key], false); assert.equal(layer[key].raised, TYPES[id].modeKey === 'roof' ? true : undefined, id);
    m.openUp(key); assert.equal(m.modified(), false, id); assert.equal(m.draft.height, 62, id); m.draft.x = 1; m.draft.z = 1; m.land(true); is(m.draft.y, 0.66, id + ' opened and moved');
    m.setDown(); assert.equal(m.raised(m.draft), false); is(m.draft.y, TYPES[id].modeKey === 'roof' ? 2.54 - 0.3 : start, id + ' lands again'); assert.equal(m.modified(), true, id);
  }
});
test('the field shows where a thing is when nobody has chosen a height', () => {
  const { m, type } = editor({}, true); assert.match(m.raiseHtml(type('tableLamp'), TYPES.tableLamp), /value="74"/); assert.match(m.raiseHtml(type('sofa'), TYPES.sofa), /value="0"/);
});
test('what stands where it lands is not tied to a height, and what already is higher stays', () => {
  const layer = { fm_onfloor1: old('sofa', 0.04), fm_sunk0001: old('sofa', 0), fm_ontable1: old('tableLamp', 0.78), fm_shelf001: old('tableLamp', 1.5), fm_shed0001: old('ceilingLamp', 1.59) }, before = structuredClone(layer), { m } = editor(layer, true);
  for (const [id, up] of [['fm_onfloor1', false], ['fm_sunk0001', false], ['fm_ontable1', false], ['fm_shelf001', true], ['fm_shed0001', true]]) {
    m.openUp(id); assert.equal(m.raised(m.draft), up, id); assert.equal(m.modified(), false, id); assert.equal(m.draft.y, layer[id].y); m.draft.x = 3; m.draft.z = 3; m.land(true); is(m.draft.y, up ? layer[id].y : 0.04, id);
  }
  assert.deepEqual(layer, before);
});
test('a copy keeps the height, another way to stand does not', () => {
  const { m, set, type } = editor(); type('glassOven'); set('height', 78); Object.assign(m.layer(), { [m.draft.id]: old('glassOven', 0.82) }); m.openUp(m.draft.id); m.copy(); m.cancel = () => { m.draft = null; }; m.paste(); is(m.draft.y, 0.82); assert.equal(m.draft.fresh, true);
  type('wallart'); assert.equal(m.draft.height, TYPES.wallart.up); m.draft.previousType = 'wallart'; m.draft.type = null; m.chooseType('sofa', true); is(m.draft.y, 0.04, 'a sofa instead of a picture');
});
test('what follows a roof, a wall or has its own measure has no second field', () => {
  for (const [id, t] of Object.entries(TYPES)) if (t.mount === 'wall' && Number.isFinite(t.up) || t.mount === 'roof' || t.modeKey === 'height') assert.equal(canRaise({ type: id }, t), false, id);
  assert.equal(canRaise({ type: 'modelRef' }, undefined), false); assert.equal(validItems('fm_test0001', old('ceilingLamp', 1, { raised: 5 })), 'invalid height');
});

test('a new thing has the size of the country, and what is in the home keeps its own (assignment 239)', () => {
  const { m, type } = editor(), land = (country) => { m.k._hass = { config: { country }, states: {} }; }, cm = () => m.draft.m.join('x');
  land('US'); type('bed'); assert.equal(cm(), '152x213x100'); type('stove'); assert.equal(cm(), '76x68.5x91'); type('sofa'); assert.deepEqual(m.draft.m, TYPES.sofa.m);
  m.draft = { ...old('bed', 0.04), id: 'fm_bed', fresh: false }; m.chooseType('bed', true); assert.equal(cm(), '160x210x100', 'a bed in the home');
  m.draft = { ...old('sofa', 0.04), id: 'fm_sofa', fresh: false }; m.chooseType('bed'); assert.equal(cm(), '160x210x100', 'another shape for a thing in the home, as before');
  m.fresh(old('bed', 0.04, { m: [90, 200, 90] })); assert.equal(cm(), '90x200x90', 'a copy');
  land('SE'); type('bed'); assert.equal(cm(), '160x210x100');
});
