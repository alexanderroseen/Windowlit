/* A home that is read from a file never fetches the rows of the catalogue. The signs go below what hangs high there too. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const W = '../custom_components/windowlit/www/windowlit/', THREE = await import(W + 'three.module.min.js'), kit = await import(W + 'fn/kit.js'), { updateSign } = await import(W + 'fn/thing-signs.js'), { workOf } = await import(W + 'fn/item-state.js');
const rows = JSON.parse(await readFile(new URL(W + 'fn/catalog.json', import.meta.url), 'utf8')).types, SAYS = { tank: ['sensor.x', '2000', { device_class: 'power', unit_of_measurement: 'W' }], pump: ['climate.x', 'heat', { hvac_action: 'heating' }], air: ['fan.x', 'on'], heat: ['switch.x', 'on'], cycle: ['sensor.x', 'running'] };
/* The thing as the file has it: a mesh, and no row that says how high it hangs. */
const sign = (type) => {
  const [ent, state, attributes = {}] = SAYS[workOf(type)], m = rows[type].m, y = (rows[type].up || 0) / 100, g = new THREE.BoxGeometry(m[0] / 100, m[2] / 100, m[1] / 100).translate(0, y + m[2] / 200, 0), mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
  const k = { _meshPerName: { fm_x: [mesh] }, _hass: { states: {} }, _stat: () => ({ entity_id: ent, state, attributes }) }; assert.equal(updateSign(k, 'fm_x', { type, ent, m, aimDir: 0 }), true, type);
  g.computeBoundingBox(); return { y: mesh.userData.sign.position.y, box: g.boundingBox };
};

test('the sign of a thing under the ceiling is below it in a home that is read from a file', () => {
  for (const type of ['infraredHeater', 'airHeatPumpIndoorUnit', 'bathroomFan', 'ceilingFan', 'cookerHood', 'chimneyHood']) { assert.equal(kit.TYPES[type]?.up, undefined, 'the row is not fetched'); const s = sign(type); assert.ok(s.y < s.box.min.y, `${type}: ${s.y}`); }
  for (const type of ['washer', 'patioHeater', 'wallWaterHeater', 'ventilationUnit']) { const s = sign(type); assert.ok(s.y > s.box.max.y, `${type}: ${s.y}`); }
});
test('the list of what hangs high is the same as in the catalogue', () => {
  const signed = Object.keys(rows).filter((type) => workOf(type) && !/^(show|gauge)$/.test(workOf(type)));   // the others never have a sign
  assert.deepEqual([...(kit.HANGS_HIGH || [])].sort(), signed.filter((type) => rows[type].up >= 150 || rows[type].modeKey === 'roof').sort(), 'HANGS_HIGH in fn/kit.js is what hangs high in catalog.json');
});
