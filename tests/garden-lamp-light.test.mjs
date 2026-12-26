/* A lamp from the catalogue that stands out of doors, with no lamp of the house in its place, is a lamp out of doors: its light lands on the deck and the grass around it, a row in a deck looks alike, and nothing is drawn in the air over it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, THREE, drawn, lampHome, sources } from './lamp-home.mjs';
const W = '../custom_components/windowlit/www/windowlit/fn/', { LightMap } = await import(W + 'light-map.js'), { spotsOf } = await import(W + 'tree-light.js');
const P = [[0, 0], [6, 0], [6, 6], [0, 6]], LEVEL = -0.45;
const plan = { v: 1, use: true, ceilHeight: 2.4, storeys: 1, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: P.map((a, i) => ({ id: 'w' + i, a, b: P[(i + 1) % 4], t: 0.2, storey: 0 })),
  room: [{ id: 'den', nameLabel: 'Den', p: P, storey: 0 }], plot: { p: [[-10, -10], [16, -10], [16, 16], [-10, 16]] }, deck: [{ id: 'd1', p: [[0, 6.2], [6, 6.2], [6, 9], [0, 9]], h: 0.3, railing: 'none' }] };
const { box: [X, Z] } = (await drawn(plan)).room[0], thing = (type, x, z, y, ent = 'light.deck') => ({ type, nameLabel: type, x: X + x, z: Z + z, y, aimDir: 0, m: TYPES[type].m, f: TYPES[type].f, ent });
const home = (items, on = 'on') => drawn(plan).then((d) => lampHome(d, { items, states: Object.fromEntries(Object.values(items).map((f) => [f.ent, on])) }));
/** How light the ground is in a point, 0 to 255, from the same sheets as in the picture. */
const sheet = (k) => {
  k._floorY = 0; const L = new LightMap(k), light = k._lightPoints(k._hass.states, k.sources, null); clearTimeout(L.time); L._send(light, k._room.map((r) => r.box), 0);
  return (x, z) => { for (const id of ['deck', 'outdoor']) { const m = L.mesh[id], q = L._maps[id]; if (!m || !q || !m.visible) continue; const i = Math.floor((X + x - q.x0) / q.step), j = Math.floor((Z + z - q.z0) / q.step); if (i >= 0 && j >= 0 && i < q.nx && j < q.nz) return m.material.map.image.data[(j * q.nx + i) * 4]; } return 0; };
};
const ROW = Object.fromEntries([1, 2, 3, 4, 5].map((x) => ['fm_lamp00' + x, thing('deckLight', x, 8.8, LEVEL + 0.3)]));

test('a row in the deck: a pool of light on the boards by each, alike, and nothing by day or when they are off', async () => {
  const k = await home(ROW), at = sheet(k), near = [1, 2, 3, 4, 5].map((x) => at(x + 0.05, 8.65)); assert.equal(sources(k).length, 5); assert.ok(sources(k).every((s) => s.kind === 'outdoor' && Math.abs(s.floor - LEVEL) < 1e-6));
  assert.ok(near.every((v) => v > 60), String(near)); assert.ok(Math.max(...near) - Math.min(...near) < 60, String(near)); assert.ok(at(3.05, 7) < near[2] / 3, 'not the whole deck');
  assert.equal(k._point.filter((l) => l.intensity > 0).length <= 5, true); const off = await home(ROW, 'off'); assert.equal(off.sources.length, 0);
});
test('one in the edge of the deck shines out over the grass and leaves the boards above it dark', async () => {
  const k = await home({ fm_lamp001: { ...thing('deckEdgeLight', 3, 9.012, LEVEL + 0.195), aimDir: 0 } }), at = sheet(k); assert.ok(at(3.05, 9.35) > 40, String(at(3.05, 9.35))); assert.ok(at(3.05, 8.7) < at(3.05, 9.35) / 4, String(at(3.05, 8.7)));
});
test('no glow is drawn in the air over a lamp that is sunk in the boards, and a bollard keeps its own', async () => {
  const shown = (k) => { let n = 0; k._scen.traverseVisible((o) => { if (o.isSprite) n++; }); return n; }; assert.equal(shown(await home(ROW)), 0);
  assert.equal(shown(await home({ fm_lamp001: thing('bollardLight', -3, 3, LEVEL, 'light.path') })), 1);
});
test('a bollard on the grass lights the grass, a lamp on a table indoors is as before', async () => {
  const k = await home({ fm_lamp001: thing('bollardLight', -3, 3, LEVEL, 'light.path'), fm_lamp002: thing('tableLamp', 3, 3, 0.7, 'light.table') }), at = sheet(k); assert.ok(at(-3.4, 3.4) > 40, String(at(-3.4, 3.4)));
  assert.deepEqual(sources(k).map((s) => [s.ent, s.kind, s.floor]).sort(), [['light.path', 'outdoor', LEVEL], ['light.table', 'lamp', 0]]);
});
test('a ground spotlight lights the tree it points at, like the other garden spotlights', () => {
  const lamp = (type) => ['light.spot', { item: { type, aimDir: 90 }, c0: new THREE.Vector3(1, 0.1, 2), meshes: [new THREE.Mesh()] }];
  assert.deepEqual(spotsOf({ _lampFm: [lamp('groundSpotlight')] }), spotsOf({ _lampFm: [lamp('lm_outdoorSpot')] })); assert.equal(spotsOf({ _lampFm: [lamp('deckLight')] }).length, 0);
});
