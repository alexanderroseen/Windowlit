/* A room that is lit with a group in Home Assistant has the light of every lamp in the group. A lamp in the group that is an item from the catalogue is not lit once more. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, drawn, lampHome, sources, cost } from './lamp-home.mjs';

const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), P = [[0, 0], [6, 0], [6, 6], [0, 6]], GROUP = 'light.den', A = 'light.table', B = 'light.floor';
const plan = (items) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 1, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: P.map((a, i) => wall('w' + i, a, P[(i + 1) % 4])), room: [{ id: 'den', area_id: 'den', nameLabel: 'Den', p: P, storey: 0 }], items });
const [X0, Z0, X1, Z1] = (await drawn(plan(undefined))).room[0].box;
const item = (type, entity, x) => ({ type, nameLabel: type, x: X0 + x, z: (Z0 + Z1) / 2, y: 0.7, aimDir: 0, m: TYPES[type].m, f: TYPES[type].f, entity });
const home = async (light, members, items = { fm_lamp001: item('tableLamp', A, 2), fm_lamp002: item('tableLamp', B, 4) }) => {
  const d = await drawn(plan(items)); d.room[0].light = light; const states = Object.fromEntries([GROUP, A, B, ...Object.keys(members)].map((e) => [e, 'on'])), k = await lampHome(d, { states });
  for (const [e, l] of Object.entries(members)) k._hass.states[e].attributes.entity_id = l; k._apply(); return k;
};
const kinds = (k) => sources(k).map((s) => (s.kind === 'room' ? 'room' : 'lamp')).sort();

test('a lamp in the group the room is lit with is not lit once more, also when the group is in a group', async () => {
  for (const members of [{ [GROUP]: [A, B] }, { [GROUP]: ['light.half', B], 'light.half': [A] }, { [GROUP]: [A, B, GROUP] }]) assert.deepEqual(kinds(await home([GROUP], members)), ['room']);
});
test('a lamp that is not in the group keeps its light, and gets it back when it leaves the group', async () => {
  const k = await home([GROUP], { [GROUP]: [A] }), one = sources(k); assert.deepEqual(kinds(k), ['lamp', 'room']); assert.equal(one.find((s) => s.kind !== 'room').ent, B);
  const glow = cost(k).glow; k._hass.states[GROUP].attributes.entity_id = []; k._apply(); assert.deepEqual(kinds(k), ['lamp', 'lamp', 'room']); assert.ok(cost(k).glow > glow);
  k._hass.states[GROUP].attributes.entity_id = [A]; k._apply(); assert.equal(cost(k).glow, glow, 'nothing is left behind');
});
test('a room without a group is as before', async () => {
  assert.deepEqual(kinds(await home([], { [GROUP]: [A, B] })), ['lamp', 'lamp']);
});
test('a lamp in another room than the one the group lights keeps its light', async () => {
  const k = await home([GROUP], { [GROUP]: [A, B] }, { fm_lamp001: item('tableLamp', A, 2), fm_lamp002: item('tableLamp', B, X1 - X0 + 9) }); assert.deepEqual(kinds(k), ['lamp', 'room']);
});
