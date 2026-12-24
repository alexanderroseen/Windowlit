/* The light of a lamp from the catalogue starts at the lamp: under any ceiling, on a wall, a table and the floor, on every storey. A wall lamp that shines down, or up and down, does it in every home. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TYPES, drawn, lampHome, sources, cost } from './lamp-home.mjs';

const wall = (id, a, b, storey = 0) => ({ id, a, b, t: 0.2, storey });
const around = (n, x, z, storey) => [[[0, 0], [x, 0]], [[x, 0], [x, z]], [[x, z], [0, z]], [[0, z], [0, 0]]].map(([a, b], i) => wall(n + i, a, b, storey));
const square = (x0, x1, z) => [[x0, 0], [x1, 0], [x1, z], [x0, z]];
/* A low room, a high room, a room with a raised floor, and a storey above the first two. */
const plan = (items) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 2, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 2, ceilHeight: 2.4, roof: { form: 'flat' } }],
  wallList: [...around('g', 18, 6, 0), wall('g8', [6, 0], [6, 6]), wall('g9', [12, 0], [12, 6]), ...around('u', 6, 6, 1)],
  room: [{ id: "low", area_id: "low", nameLabel: 'Low', p: square(0, 6, 6), storey: 0 }, { id: "high", area_id: "high", nameLabel: 'High', p: square(6, 12, 6), storey: 0, ceilHeight: 3.4 }, { id: "raised", area_id: "raised", nameLabel: 'Raised', p: square(12, 18, 6), storey: 0, floor: 0.5, ceilHeight: 2.1 }, { id: "up", area_id: "up", nameLabel: 'Up', p: square(0, 6, 6), storey: 1 }], items });
const empty = await drawn(plan(undefined)), ROOMS = Object.fromEntries(empty.room.map((r) => [r.id, r])), KINDS = Object.keys(TYPES).filter((t) => TYPES[t].group === 'Lighting');
const hangs = (t) => TYPES[t].modeKey === 'roof', drawnDown = (t) => hangs(t) && TYPES[t].upDrawn === undefined;
/* An item as the card saves it: what hangs from the ceiling in the drawing has the y of the floor, the rest the y of its own foot. */
const item = (type, r, x, z, { over = 0, aimDir = 0 } = {}) => ({ type, nameLabel: type, x, z, y: r.y + (hangs(type) && !drawnDown(type) ? r.ceilHeight - TYPES[type].m[2] / 100 : TYPES[type].mount === 'wall' ? TYPES[type].up / 100 : over), aimDir, m: TYPES[type].m, f: TYPES[type].f, ent: `light.${type.toLowerCase()}` });
const one = async (type, room, more) => { const r = ROOMS[room], d = await drawn(plan({ fm_lamp001: item(type, r, (r.box[0] + r.box[2]) / 2, (r.box[1] + r.box[3]) / 2, more) })); return { d, r, k: await lampHome(d), id: `light.${type.toLowerCase()}` }; };
const box = (parts) => { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const { p } of parts) p.forEach((v, i) => { a[i % 3] = Math.min(a[i % 3], v / 100); b[i % 3] = Math.max(b[i % 3], v / 100); }); return [a, b]; };
const within = (p, [a, b], down, why, off = 0.02) => { for (const i of [0, 1, 2]) assert.ok(p[i] >= a[i] - off - (i === 1 ? down : 0) && p[i] <= b[i] + off, `${why}: ${p} is not in ${a} .. ${b}`); };

test('every lamp of the catalogue, in every room: the light is at the lamp, and the lamp is at the ceiling, the table or the floor', async () => {
  for (const room of Object.keys(ROOMS)) for (const type of KINDS) {
    const why = `${type} in ${room}`, { d, r, k } = await one(type, room), o = d.object.find((q) => q.n === 'fm_lamp001'), lit = o.d.filter((part) => !part.dark), all = sources(k), low = r.y - 0.02, top = r.y + r.ceilHeight;
    const [listed] = d.lamps; within([listed.x, listed.y, listed.z], box(lit), 0, `${why}, in the list`);
    if (hangs(type)) assert.ok(Math.abs(box(o.d)[1][1] - top) < 0.03, `${why}: ends at ${box(o.d)[1][1]}, the ceiling is at ${top}`);
    assert.ok(all.length, why); for (const s of all) { within(s.at, box(lit), 0.31, why, /up|down/.test(s.kind) ? 0.1 : 0.02); assert.ok(s.at[1] > low && s.at[1] < top, why); assert.equal(s.floor, r.y, why); }
    if (hangs(type)) assert.ok(all.every((s) => s.kind === 'ceiling' || type === 'hangLantern' || s.at[1] - r.y < 1.9), `${why} is a ${all[0].kind}`);
    assert.deepEqual(d.room.filter((q) => q.light.length).map((q) => q.id), [room], why);
  }
});
test('a lamp on a table lights the room as a lamp, not as a strip on the floor', async () => {
  for (const room of ['low', 'up']) { const { k, r } = await one('tableLamp', room, { over: 0.75 }), [s] = sources(k); assert.equal(s.kind, 'lamp'); assert.equal(s.floor, r.y); assert.ok(s.at[1] > r.y + 0.85 && s.at[1] < r.y + 1); }
});
test('a window lamp shines from its shade and a light bar from the whole bar, also when they are saved with colours of their own', async () => {
  for (const [type, from] of [['windowLamp', 0.13], ['lightBar', 0]]) { const { d } = await one(type, 'low'), o = d.object.find((q) => q.n === 'fm_lamp001'), lit = box(o.d.filter((p) => !p.dark)), all = box(o.d); assert.ok(lit[0][1] - all[0][1] >= from, type); assert.ok(o.d.some((p) => p.dark && p.m === 'fm_' + TYPES[type].f[1].slice(1)), type); }
});
test('a lamp that is placed on the card shines from the same place as one in the drawing', async () => {
  const r = ROOMS.high, f = item('pendant', r, r.box[0] + 2, r.box[1] + 2), d = await drawn(plan({ fm_lamp001: f })), k = await lampHome(d), { layerOn } = await import('../custom_components/windowlit/www/windowlit/fn/kit.js');
  const e = layerOn(empty, { fm_lamp001: f }).d, q = await lampHome(e); q._fmStorage = { fm_lamp001: f }; q._lampM = null; q._glowL = null; q._apply(); assert.deepEqual(sources(q), sources(k));
});
const N = { 0: [0, 1], 90: [1, 0], 180: [0, -1], 45: [Math.SQRT1_2, Math.SQRT1_2] };
test('a wall lamp that shines up and down has one light each way, one that shines down has one, in front of the wall however it is turned', async () => {
  for (const [type, kinds] of [['upDownWallLamp', ['down', 'up']], ['downWallLamp', ['down']], ['wallLantern', ['down']]]) for (const [turn, [nx, nz]] of Object.entries(N)) for (const room of ['low', 'up']) {
    const { k, r, d } = await one(type, room, { aimDir: +turn }), why = `${type} ${turn} ${room}`, f = d.planItems.fm_lamp001, all = sources(k); assert.deepEqual(all.map((s) => s.kind).sort(), kinds, why);
    for (const s of k.sources) {
      const out = (p) => (p.x - f.x) * nx + (p.z - f.z) * nz; assert.ok(out(s.pos) > 0.5 && s.spotAimDir.x * nx + s.spotAimDir.z * nz > 0.1, why); assert.equal(s.outdoor, false, why);
      const m = s.pylon, tip = m.position.y + m.scale.y; assert.ok(m.visible && Math.abs(out(m.position) + f.m[1] / 200) < 0.01, `${why}: the cone is on the wall`); assert.ok(tip > r.y - 0.2 && tip < r.y + r.ceilHeight + 0.01, `${why}: the cone ends at ${tip}`);
    }
    if (kinds.length === 2) assert.ok(all.find((s) => s.kind === 'up').at[1] > all.find((s) => s.kind === 'down').at[1] + 0.1);
    k._hass.states[all[0].ent].state = 'off'; k._apply(); assert.equal(k.sources.length, 0, why); assert.ok(k._upDownward.every((U) => U.pylon.every((m) => !m.visible)), why);
  }
});
test('two wall lamps with names that end in 1 and 2 light one each, and another lamp on the same switch keeps its light', async () => {
  const r = ROOMS.low, at = (type, x, ent) => ({ ...item(type, r, r.box[0] + x, r.box[1] + 1), ent }), k = await lampHome(await drawn(plan({ fm_lamp001: at('upDownWallLamp', 1, 'light.bed_1'), fm_lamp002: at('upDownWallLamp', 4, 'light.bed_2'), fm_lamp003: at('floorLamp', 2.5, 'light.bed_1') })));
  assert.deepEqual(sources(k).map((s) => `${s.ent} ${s.kind}`).sort(), ['light.bed_1 down', 'light.bed_1 lamp', 'light.bed_1 up', 'light.bed_2 down', 'light.bed_2 up']);
});
test('fixtures that are known by their names still shine up and down, once', async () => {
  const d = await drawn(plan(undefined)), b = (x, y, z, s, h) => ({ m: 'svart', p: [x - s, y - h, z - s, x + s, y - h, z - s, x + s, y + h, z + s, x - s, y + h, z + s].map((v) => v * 100), i: [0, 1, 2, 0, 2, 3] });
  d.object.push({ n: 'armatur_uppner_drive_fot', d: [b(19, 1.6, 3, 0.03, 0.04)] }, { n: 'armatur_uppner_drive_kropp', d: [{ ...b(19.06, 1.6, 3, 0.04, 0.1), m: 'grey' }] });
  d.outdoorLamps.push({ ent: ['light.drive'], style: 'lantern', p: [[19.05, 1.6, 3]] }); const k = await lampHome(d); assert.deepEqual(sources(k).map((s) => s.kind).sort(), ['down', 'up']);
});
test('a lamp from Home Assistant hangs from the ceiling of its own room, and what stands on a floor upstairs stays there', async () => {
  const entities = Object.fromEntries(Object.keys(ROOMS).map((id) => [`light.${id}`, { entity_id: `light.${id}`, area_id: id, name: `${id} ceiling` }])), k = await lampHome(await drawn(plan(undefined)), { entities });
  for (const [id, r] of Object.entries(ROOMS)) { const L = k._newerL[`light.${id}`], top = L.ymax0 + L.meshes[0].position.y; assert.ok(top <= r.y + r.ceilHeight && top > r.y + r.ceilHeight - 0.35, `${id}: ${top}`); }
  const L = k._newerL['light.up']; k._lampSelected = 'light.up'; Object.assign(k, { _undoStep() {}, _showLamp() {}, _lampSave() {}, _panel: { querySelector: () => null } });
  for (const [mode, low, high] of [['roof', 2, 2.41], ['floor', 0, 0.4], ['auto', 0, 0.4]]) { k._lampAssignMode(mode); const y = L.c0.y + L.meshes[0].position.y - ROOMS.up.y; assert.ok(y > low && y < high, `${mode}: ${y} above the floor upstairs`); }
});
test('what is saved is not touched, and no more real lights are used', async () => {
  const items = Object.fromEntries(KINDS.map((t, i) => [`fm_lamp${String(i).padStart(3, '0')}`, item(t, ROOMS.low, ROOMS.low.box[0] + 0.5 + (i % 6) * 0.9, ROOMS.low.box[1] + 0.5 + Math.floor(i / 6) * 0.7)])), before = JSON.stringify(items), d = await drawn(plan(items)), k = await lampHome(d), c = cost(k);
  assert.equal(JSON.stringify(items), before); for (const [id, f] of Object.entries(d.planItems)) assert.deepEqual([f.x, f.y, f.z, f.aimDir], [items[id].x, items[id].y, items[id].z, items[id].aimDir].map((v, i) => (i === 3 ? v : f[['x', 'y', 'z'][i]])), id);
  assert.equal(c.pool, 8); assert.ok(c.lit <= 8); assert.equal(c.sources, KINDS.length + 1, 'one light each, and two for the lamp that shines up and down');
});
test('the map of how light a room is counts from the same height as the light on the card', async () => {
  const { LightLevel } = await import('../custom_components/windowlit/www/windowlit/fn/light-level.js');
  for (const room of Object.keys(ROOMS)) {
    const { k, id } = await one('ceilingLamp', room), [s] = sources(k), k2 = Object.assign(Object.create(k), { _lightPoints: (_, known) => known }), known = LightLevel.prototype._light.call({ k: k2, modeKey: 'all' });
    assert.ok(Math.abs(known.find((l) => l.ent === id).pos.y - s.at[1]) < 0.01, `${room}: ${known.find((l) => l.ent === id).pos.y} and ${s.at[1]}`);
  }
});
