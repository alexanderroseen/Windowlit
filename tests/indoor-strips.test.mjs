/* A light strip from Home Assistant can go round corners indoors too. It lights its room along its line, and only once. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, lampHome, sources } from './lamp-home.mjs';
const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), P = [[0, 0], [6, 0], [6, 5], [0, 5]];
const d = await drawn({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: P.map((a, i) => wall('v' + i, a, P[(i + 1) % 4])), room: [{ id: 'hall', area_id: 'hall', nameLabel: 'Hall', p: P, storey: 0 }] });
const [x0, z0, x1, z1] = d.room[0].box, ID = 'light.hall_strip', entities = { [ID]: { entity_id: ID, area_id: 'hall', name: 'Hall LED strip' } };
const D = [[x0 + 0.1, 2.2, z0 + 0.1], [x1 - 0.1, 2.2, z0 + 0.1], [x1 - 0.1, 2.2, z1 - 0.1]], saved = { [ID]: [x0 + 3, z0 + 1, { form: { d: [D], cc: 0.2, s: 0, f: 'own' } }] };
const lines = (k) => k._lightPoints(k._hass.states, k.sources, null).filter((l) => l.ent === ID);

test('the shape of a strip indoors can be changed, and a bulb has none', async () => {
  const k = await lampHome(d, { entities: { ...entities, 'light.hall_ceiling': { entity_id: 'light.hall_ceiling', area_id: 'hall', name: 'Hall ceiling' } } });
  Object.assign(k, { _isLast: () => false, _multiIds: () => null }); assert.match(k._slingButton(ID), /Change the shape/); assert.equal(k._slingButton('light.hall_ceiling'), '');
});
test('with corners it lights its own room along the line, once, and nothing outside the house', async () => {
  const k = await lampHome(d, { entities, outdoor: saved }), u = k._outdoor.find((q) => q.ent.includes(ID)); assert.ok(u, 'it is drawn with its corners');
  assert.equal(sources(k).length, 0, 'no lamp in the middle as well'); const [l, more] = lines(k); assert.equal(more, undefined); assert.equal(l.outdoor, false); assert.deepEqual(l.rect, d.room[0].box); assert.ok(l.p.length > 20);
  assert.equal(u.pole, null, 'no light on the ground outside'); assert.equal(new Set(k._allMat).size, k._allMat.length); assert.ok(!k._newerL[ID].meshes[0].visible);
  k._hass.states[ID].state = 'off'; k._apply(); assert.equal(lines(k).length, 0);
});
test('a straight strip is as before, and it comes back when the corners are taken away', async () => {
  const straight = await lampHome(d, { entities }), k = await lampHome(d, { entities, outdoor: saved }); assert.equal(sources(straight).length, 1); k._slingAssign(ID, null); k._apply(); assert.deepEqual(sources(k), sources(straight)); assert.equal(lines(k).length, 1);
});
test('the editor stays inside and offers no roof edge there, and outdoors it is as before', async () => {
  const k = await lampHome(d, { entities, outdoor: saved }), modes = []; Object.assign(k, { _displayMode: 1, _assignDisplayMode: (m) => modes.push(m), _withoutMotion: () => true, _isLast: () => false, _slingIsVisible() {}, _slingPanel() {} });
  k._slingOpenUp(ID); assert.deepEqual(modes, []); assert.equal(k._slingUnder(D[0]).n, 'the floor'); k._slingE = null;
  k._newerL[ID].isOutdoor = true; k._slingOpenUp(ID); assert.deepEqual(modes, [0]);
});
