// The first view of a new home: the roof is off, the whole floor is in the picture and the floor of a room with a lamp is seen. Checked with rays against every triangle of the model, and not with the count in the file.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.self = globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} }; globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const W = '../custom_components/windowlit/www/windowlit/', { planForm } = await import(W + 'fn/planbuild-format.js'), { buildHouse } = await import(W + 'fn/planbuild.js'), { startView } = await import(W + 'fn/house-frame.js');
const { FirstView, choose, fit, floorPlan, lampRooms, seen, whole } = await import(W + 'fn/first-view.js');
const SHAPES = { phone: [390, 620, 60], 'folded out': [390, 420, 40], tablet: [1024, 700, 30], screen: [1600, 800, 30] }, HOMES = ['show-home', 'villa-1-storey', 'flat-2-rooms', 'flat-two-levels', 'studio-stairs'];
const raw = Object.fromEntries(HOMES.map((n) => [n, fs.readFileSync(new URL(`${W}demo_homes/${n}.json`, import.meta.url), 'utf8')]));
const home = (n, { night = true, add = [] } = {}) => {
  const h = JSON.parse(raw[n]), entities = {}, states = {};
  for (const [e, , , , area, state] of [...(h.devices || []), ...add]) { entities[e] = { entity_id: e, area_id: area }; states[e] = { state: e.startsWith('light.') && !night ? 'off' : state }; }
  return { _data: buildHouse(planForm(h)), _hass: { entities, states, devices: {} } };
};
const LAMP = ['light.kitchen', '', 'Kitchen lamp', 'bulb', 'kitchen', 'on'];
const view = (k, [w, h, fov]) => { k._frame_el = { clientWidth: w, clientHeight: h }; k._cam = { aspect: w / h, fov }; return (k._firstView ||= new FirstView(k)).view(); };
const lensOf = ([w, h, fov]) => ({ aspect: w / h, fov });

/** What is left when the roof is lifted off, with the walls half as high: every triangle that cannot be seen through. */
function triangles(d) {
  const roof = new Set(d.groups.roof), wall = new Set(d.groups.wall), out = [];
  for (const o of d.object) if (!roof.has(o.n) && !/^(golv_|sockel_|ground_|mark_)/.test(o.n)) for (const q of o.d) if (!q.over && q.m !== 'glass' && q.i) {
    const s = wall.has(o.n) ? 0.5 : 1, at = (i) => [q.p[i * 3] / 100, q.p[i * 3 + 1] / 100 * s, q.p[i * 3 + 2] / 100]; for (let i = 0; i < q.i.length; i += 3) { const [a, b, c] = [0, 1, 2].map((j) => at(q.i[i + j])); out.push([...a, ...b.map((v, j) => v - a[j]), ...c.map((v, j) => v - a[j])]); }
  }
  return out;
}
const hits = (T, [ox, oy, oz], [dx, dy, dz]) => T.some(([ax, ay, az, bx, by, bz, cx, cy, cz]) => {
  const px = dy * cz - dz * cy, py = dz * cx - dx * cz, pz = dx * cy - dy * cx, n = bx * px + by * py + bz * pz; if (Math.abs(n) < 1e-9) return false;
  const tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) / n; if (u < 0 || u > 1) return false;
  const qx = ty * bz - tz * by, qy = tz * bx - tx * bz, qz = tx * by - ty * bx, v = (dx * qx + dy * qy + dz * qz) / n; if (v < 0 || u + v > 1) return false; const t = (cx * qx + cy * qy + cz * qz) / n; return t > 1e-3 && t < 1;
});
function truth(k, id, v, lens) {
  const T = (k.T ||= triangles(k._data)), r = k._data.room.find((q) => q.id === id), [x0, z0, x1, z1] = r.box, P = r.poly; let n = 0, free = 0;
  const inside = (x, z) => { let s = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) s = !s; return s; };
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { const p = [x0 + (x1 - x0) * (i + 0.5) / 12, (r.y || 0) + 0.06, z0 + (z1 - z0) * (j + 0.5) / 12]; if (!inside(p[0], p[2])) continue; n++; if (whole([p], v, lens) && !hits(T, p, v.pos.map((c, i) => c - p[i]))) free++; }
  return free / n;
}

for (const name of HOMES) test(`${name}: at least 70 % of the floor of a room with a lamp is seen, and the whole floor is in the picture, in every shape of picture`, () => {
  const k = home(name, { add: name === 'studio-stairs' ? [LAMP] : [] });   // that home has no lamp of its own
  for (const [shape, s] of Object.entries(SHAPES)) {
    const v = view(k, s), f = k._firstView, at = `${name}, ${shape}`; assert.ok(v, at); assert.ok(whole(f.plan.corners, v, lensOf(s)), at + ': the whole floor');
    const { room } = f.ways[s[0] / s[1] < 1.1 ? 'upright' : 'lying'], free = truth(k, room, v, lensOf(s)); assert.ok(f.lamps.has(room), at); assert.ok(free >= 0.7, `${at}, ${room}: ${free}`);
  }
});
test('without lamps there is no such view, and one that comes later gives it', () => {
  const k = home('studio-stairs'); assert.equal(view(k, SHAPES.tablet), null); assert.equal(k._firstView.look(), false);
  k._hass.entities['light.kitchen'] = { area_id: 'kitchen' }; k._hass.states['light.kitchen'] = { state: 'unavailable' }; assert.equal(k._firstView.look(), false, 'nobody can light it'); k._hass.states['light.kitchen'].state = 'off'; assert.equal(k._firstView.look(), true); assert.ok(view(k, SHAPES.tablet));
  const none = home('flat-2-rooms'); delete none._data.lightWalls; assert.equal(view(none, SHAPES.tablet), null, 'a home that does not say where its walls are'); none._data = { ...none._data, room: [] }; assert.equal(view(none, SHAPES.tablet), null);
});
test('the view is the same whatever is lit, and the same after the picture has had another shape', () => {
  for (const n of HOMES.slice(0, 4)) { const a = home(n), b = home(n, { night: false }), first = view(a, SHAPES.phone); assert.deepEqual(first, view(b, SHAPES.phone), n); view(a, SHAPES['folded out']); view(a, SHAPES.screen); assert.deepEqual(view(a, SHAPES.phone), first, n); }
});
test('the room where people live is chosen, a garage only when nothing else has a lamp, and a lit room is seen when only one is lit', () => {
  const k = home('villa-1-storey', { night: false }), P = floorPlan(k._data), lens = { aspect: 1.6, fov: 30 }, off = lampRooms(k); assert.equal(choose(P, off, lens).room, 'living_room'); assert.equal(choose(floorPlan(home('show-home')._data), new Map([['garage', true], ['kitchen', false]]), lens).room, 'kitchen');
  assert.equal(choose(P, new Map([['garage', false]]), lens).room, 'garage'); assert.equal(choose(P, new Map(), lens), null);
  for (const id of off.keys()) if (P.rooms.some((r) => r.id === id && r.name !== 'Shed' && r.name !== 'Garage')) { const one = new Map([...off].map(([r]) => [r, r === id])), way = choose(P, one, lens), v = fit(P.corners, way.turn, way.tilt, lens, P.eye), r = P.rooms.find((q) => q.id === id); assert.ok(seen(r.spots, P.walls, v.pos) >= 0.7, id); }
});
test('a wall in front hides the floor and one behind does not', () => {
  const spots = [[0, 0, 0]], cam = [0, 10, 10]; assert.equal(seen(spots, [], cam), 1); assert.equal(seen(spots, [[-1, 1, 1, 1, 1.25]], cam), 0); assert.equal(seen(spots, [[-1, 2, 1, 2, 1.25]], cam), 1, 'seen over it'); assert.equal(seen(spots, [[-1, -1, 1, -1, 9]], cam), 1); assert.equal(seen(spots, [[1, 1, 3, 1, 9]], cam), 1, 'beside it');
});
test('a flat that can be seen well already keeps its view, to the last digit', () => {
  const k = home('flat-2-rooms'); k._data.lightWalls = k._data.lightWalls.map((w) => [...w.slice(0, 4), 0, 0.5]); assert.deepEqual(view(k, SHAPES.tablet), startView(k._data));
});
test('it takes at most 50 ms in the largest example home', () => {
  const times = Array.from({ length: 5 }, () => { const k = home('show-home'), t = performance.now(); view(k, SHAPES.screen); return performance.now() - t; }); assert.ok(Math.min(...times) <= 50, times.join());
});
test('nothing is asked of a lamp, and the house is not changed', () => {
  const k = home('show-home'), before = JSON.stringify(k._data), states = JSON.stringify(k._hass); k._hass.callService = () => assert.fail(); view(k, SHAPES.screen); assert.equal(JSON.stringify(k._data), before); assert.equal(JSON.stringify(k._hass), states);
});
