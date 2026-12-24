/* A lamp from the catalogue that is linked to a lamp the house already has outdoors is that lamp: it shines once, from the model, and up and down like the fitting it stands in for. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { THREE, TYPES, drawn, lampHome, sources, cost } from './lamp-home.mjs';
import { SHINES } from '../custom_components/windowlit/www/windowlit/fn/kit.js';
import { WallSheen } from '../custom_components/windowlit/www/windowlit/fn/wall-glow.js';
import { LightLevel } from '../custom_components/windowlit/www/windowlit/fn/light-level.js';

const wall = (id, a, b) => ({ id, a, b, t: 0.2, storey: 0 }), P = [[0, 0], [6, 0], [6, 6], [0, 6]];
const plan = (items) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 1, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: P.map((a, i) => wall('w' + i, a, P[(i + 1) % 4])), room: [{ id: 'den', area_id: 'den', nameLabel: 'Den', p: P, storey: 0 }], items });
const DEN = (await drawn(plan(undefined))).room[0], X = DEN.box[2] + 0.2, Z = (DEN.box[1] + DEN.box[3]) / 2, ID = 'light.porch';   // the outside of the wall to the right
const item = (type, more = {}) => ({ type, nameLabel: type, x: X + TYPES[type].m[1] / 200, z: Z, y: 1.5, aimDir: 90, m: TYPES[type].m, f: TYPES[type].f, entity: ID, ...more });
const row = (style, p = [[X + 0.3, 1.7, Z + 0.4]], more = {}) => ({ ent: [ID], style, p, ...more });
const home = async (items, rows, more) => { const d = await drawn(plan(items)); d.outdoorLamps.push(...structuredClone(rows)); return { d, k: await lampHome(d, more) }; };
const litMiddle = (d, id = 'fm_lamp001') => { const b = new THREE.Box3(), v = new THREE.Vector3(), o = d.object.find((q) => q.n === id), lit = o.d.filter((q) => !q.dark), bulb = lit.filter((q) => q.m === 'fm_fff1c9'); for (const { p } of bulb.length ? bulb : lit) for (let i = 0; i < p.length; i += 3) b.expandByPoint(v.set(p[i] / 100, p[i + 1] / 100, p[i + 2] / 100)); return b.getCenter(new THREE.Vector3()); };
const near = (a, b, why, off = 0.011) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) <= off, `${why}: ${a} and ${b}`));
const flow = (k) => k.sources.map((s) => ({ up: !!s.upDown && s.spotAimDir.y > 0, b: s.b, br: s.br, w: +s.w.toFixed(6), part: s.part, outdoor: s.outdoor, force: !!s.force, low: !!s.low, small: s.small, roof: s.roof })).sort((a, b) => a.up - b.up);

test('a lamp that shines all round has one light, in the model, as strong as the lamp it stands in for', async () => {
  for (const type of ['sixSidedWallLantern', 'postLantern', 'globeLamp']) {
    const it = item(type), before = (await home(undefined, [row('wallLantern')])).k, { d, k } = await home({ fm_lamp001: it }, [row('wallLantern')]), all = sources(k);
    assert.deepEqual(all.map((s) => s.kind), ['outdoor'], type); near(all[0].at, litMiddle(d).toArray(), type); assert.deepEqual(flow(k), flow(before), type);
    const [u] = k._outdoor; near([0, 1, 2].map((i) => u.pts.geometry.attributes.position.array[i] + u.pts.position.getComponent(i)), litMiddle(d).toArray(), `${type}, the glow`);
    assert.equal(cost(k).glow, cost(before).glow, `${type}: no second glow is drawn`); assert.ok(!k._lampM.has(ID), 'it is moved as furniture, not in Place');
    k._hass.states[ID].state = 'off'; k._apply(); assert.equal(k.sources.length, 0, type);
  }
});
test('a lamp that is furnished on the card does the same as one in the drawing', async () => {
  const f = { fm_lamp001: item('sixSidedWallLantern') }, a = await home(f, [row('wallLantern')]), b = await home(undefined, [row('wallLantern')], { items: f }); assert.equal(sources(b.k).length, 1); assert.deepEqual(sources(b.k), sources(a.k));
});
/* The house's own fitting: the parts of the model under the names that fn/lamps3d.js knows, one dark material and one of glass. */
const fitting = async (type, name) => { const d = await drawn(plan({ fm_lamp001: item(type) })), o = d.object.find((q) => q.n === 'fm_lamp001'), empty = await drawn(plan(undefined)); Object.assign(empty.material, d.material); o.d.forEach((part, i) => empty.object.push({ n: `${name}_${['fot', 'kropp', 'glas', 'lock', 'kant', 'skarv'][i % 6]}`, d: [{ ...structuredClone(part), m: part.dark ? o.d.find((q) => q.dark).m : part.m }] })); return empty; };
test('up and down like the fitting: the same number of lights, the same way, as strong, from the same place', async () => {
  for (const [type, name, kinds] of [['upDownWallLamp', 'armatur_uppner_porch', ['down', 'up']], ['downWallLamp', 'armatur_svart_porch', ['down']]]) {
    const old = await fitting(type, name), rows = [row('lantern', [[X + 0.1, 1.6, Z]])]; old.outdoorLamps.push(...structuredClone(rows)); const a = await lampHome(old), { k } = await home({ fm_lamp001: item(type) }, rows), by = (q) => sources(q).sort((x, y) => x.kind.localeCompare(y.kind));
    assert.deepEqual(by(a).map((s) => s.kind), kinds, `${type}, the fitting`); assert.deepEqual(by(k).map((s) => s.kind), kinds, type); assert.deepEqual(flow(k), flow(a), type);
    by(k).forEach((s, i) => near(s.at, by(a)[i].at, type, 0.08)); assert.equal(cost(k).glow, cost(a).glow, type);
  }
});
test('a fitting with two lamps: the first shines up, the second down', async () => {
  const two = 'light.porch_low', rows = [{ ...row('lantern'), ent: [ID, two] }], { k } = await home({ fm_lamp001: item('upDownWallLamp') }, rows), now = () => sources(k).map((s) => `${s.ent} ${s.kind}`).sort();
  assert.deepEqual(now(), [`${ID} up`, `${two} down`]); k._hass.states[ID].state = 'off'; k._apply(); assert.deepEqual(now(), [`${two} down`]);
  assert.ok(k._lamps.filter((l) => l.ent === ID).every((l) => l.ents.includes(two)), 'the glass shines when one of them is on');
  const one = await home({ fm_lamp001: item('downWallLamp') }, rows); one.k._hass.states[ID].state = 'off'; one.k._apply(); assert.deepEqual(sources(one.k).map((s) => `${s.ent} ${s.kind}`), [`${two} down`]);
});
test('a floodlight shines where the model points', async () => {
  for (const [aimDir, x, z] of [[0, 0, 1], [90, 1, 0], [215, Math.sin(215 * Math.PI / 180), Math.cos(215 * Math.PI / 180)]]) {
    const { k } = await home({ fm_lamp001: item('floodlight', { aimDir }) }, [row('cold')]), [s] = k.sources; assert.equal(k.sources.length, 1); assert.ok(s.force); near([s.spotAimDir.x, s.spotAimDir.z], [x * 0.6, z * 0.6], `${aimDir}`);
  }
});
test('one point is one lamp: a string and the other spots on the same switch keep their light, and so does a lamp outdoors when the item is in the room', async () => {
  const string = [0, 1, 2, 3].map((i) => [X + 2, 2, Z + i]), a = await home({ fm_lamp001: item('sixSidedWallLantern') }, [row('lightString', string)]); assert.ok(!a.k._outdoor[0].item);
  assert.deepEqual(a.k._lightPoints(a.k._hass.states, a.k.sources, null).filter((l) => l.p.length > 1).length, 1, 'the string'); assert.equal(sources(a.k).length, 1, 'and the lantern');
  const spots = [2, 0.5, 4].map((x) => row('point', [[X + x, 0.1, Z]])), b = await home({ fm_lamp001: item('sixSidedWallLantern') }, spots); assert.deepEqual(b.k._outdoor.map((u) => !!u.item), [false, true, false]); assert.equal(sources(b.k).length, 3);
  const c = await home({ fm_lamp001: item('tableLamp', { x: X - 3, y: 0.7 }) }, [row('lantern')]); assert.deepEqual(sources(c.k).map((s) => s.kind).sort(), ['lamp', 'outdoor']);
});
test('the house may still draw its old fitting and its old bulb: the light is the model\'s, and the lamp next to it keeps its own', async () => {
  const old = await fitting('upDownWallLamp', 'armatur_uppner_porch'), next = { ent: ['light.flood'], style: 'cold', p: [[X + 0.1, 2.4, Z]] }, bulb = structuredClone(old.object.at(-1)); bulb.n = 'lampa_porch';
  old.object.push(bulb); old.hooks.lampObject.lampa_porch = ID; old.own = { items: { [ID]: 'armatur_uppner_porch_fot' } }; old.outdoorLamps.push(row('lantern', [[X + 0.1, 1.6, Z]]), next);
  const k = await lampHome(old, { items: { fm_lamp001: item('sixSidedWallLantern', { z: Z + 1 }) } }); assert.deepEqual(sources(k).map((s) => `${s.ent} ${s.kind}`).sort(), ['light.flood outdoor', `${ID} outdoor`]);
  assert.ok(Math.abs(sources(k).find((s) => s.ent === ID).at[2] - Z - 1) < 0.05);
});
test('a lamp that followed a plant, or has a saved place of its own, is where the model is', async () => {
  const { d, k } = await home({ fm_lamp001: item('floodlight', { y: 0 }) }, [row('point', [[X + 3, 0.1, Z]], { follow: 'P1', d0: [X + 3.4, Z] })], { entities: { [ID]: { entity_id: ID, name: 'Porch' } }, outdoor: { [ID]: [X + 9, Z + 9] }, positions: { [ID]: [X + 9, Z + 9] } }), [s, ...rest] = sources(k);
  assert.equal(rest.length, 0); near([s.at[0], s.at[2]], [litMiddle(d).x, litMiddle(d).z], 'place'); assert.equal(k._outdoor[0].follow, null); assert.equal(k._outdoor[0].body, null, 'the model is the body');
});
test('the map of how light it is counts the lamp once, from the model, and nothing that is saved or drawn is changed', async () => {
  for (const [type, style, n] of [['sixSidedWallLantern', 'wallLantern', 1], ['floodlight', 'cold', 1], ['upDownWallLamp', 'lantern', 1], ['downWallLamp', 'wallLantern', 1]]) {
    const items = { fm_lamp001: item(type) }, rows = [row(style)], text = JSON.stringify([items, rows]), { d, k } = await home(items, rows), k2 = Object.assign(Object.create(k), { _lightPoints: (_, known) => known }), known = LightLevel.prototype._light.call({ k: k2, modeKey: 'all' }).filter((l) => !(l.spotAimDir?.y > 0 && l.upDown));
    assert.equal(known.length, n, type); const c = litMiddle(d); near([known[0].pos.x, known[0].pos.z], [c.x, c.z], type, known[0].upDown ? 0.62 : 0.011);
    assert.equal(JSON.stringify([items, rows]), text); assert.deepEqual(d.outdoorLamps, rows);
  }
});
test('which lamps shine up and down is known without the catalogue: a home read from a file never fetches its rows', async () => {
  assert.deepEqual(SHINES, Object.fromEntries(Object.entries(TYPES).filter(([, t]) => t.shines).map(([type, t]) => [type, t.shines])), 'SHINES in fn/kit.js is the same as shines in catalog.json');
  const rows = [row('lantern')], { d } = await home({ fm_lamp001: item('upDownWallLamp') }, rows), was = TYPES.upDownWallLamp; delete TYPES.upDownWallLamp;
  try { assert.deepEqual(sources(await lampHome(d)).map((s) => s.kind).sort(), ['down', 'up']); } finally { TYPES.upDownWallLamp = was; }
});
test('the light of a lamp from the catalogue lands on the wall behind it, not on its own bulb', async () => {
  const { k } = await home({ fm_porch1: item('sixSidedWallLantern') }, [row('wallLantern')]), [q] = k.sources, seen = () => new WallSheen(k).surfaceFor(ID, q.pos).wall;
  // the wall of the house, as the browser draws it: the test home has only the parts that carry light
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 6), new THREE.MeshLambertMaterial()); wall.name = 'wall'; wall.position.set(X - 0.1, 1.2, Z); k._scen.add(wall);
  const s = seen(); assert.ok(s && Math.abs(s.point.x - X) < 0.001 && s.n.x === 1, 'the outside of the wall');
  const own = k._data.hooks.lampObject; k._data.hooks.lampObject = {}; assert.notEqual(seen()?.dist, s.dist, 'its own bulb is nearer when nobody knows that it is a lamp'); k._data.hooks.lampObject = own;
});
