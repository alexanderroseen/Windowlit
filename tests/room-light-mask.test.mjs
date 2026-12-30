/* A lamp lights its own room and not the one behind the wall. Rooms with no wall between them are one room to the light, and a strip shines along its whole length from one light. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { THREE as T } from './lamp-home.mjs';
import { install, regionOf, openPlan, roomWeight, wallDistance, nearestOnStrip, mapOf, headAt, stripShare, hook } from '../custom_components/windowlit/www/windowlit/fn/room-light-mask.js';
import { LightDistribution, createPool, morePoints } from '../custom_components/windowlit/www/windowlit/fn/light-budget.js';
import { stripSides, alongStrips } from '../custom_components/windowlit/www/windowlit/fn/lamps3d.js';
import { tally, WORKER_CODE } from '../custom_components/windowlit/www/windowlit/fn/light-map.js';
import { inRing } from '../custom_components/windowlit/www/windowlit/fn/room-at.js';
import * as P from '../custom_components/windowlit/www/windowlit/fn/planbuild.js';
import * as K from '../custom_components/windowlit/www/windowlit/fn/kit.js';

const root = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), read = (f) => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
await K.types(async (f) => read('fn/' + f));
const homes = await Promise.all(readdirSync(new URL('demo_homes/', root)).filter((n) => n.endsWith('.json')).map(async (n) => [n, await P.buildHouseEverything(await P.readPlan(read('demo_homes/' + n)))]));
const region = (data, r) => regionOf({ _data: data, _room: data.room }, { sourceRoom: r, pos: { x: 0, y: 1, z: 0 } });
const holds = (r, x, z) => (r.poly?.length > 2 ? inRing(r.poly, x, z) : x > r.box[0] && x < r.box[2] && z > r.box[1] && z < r.box[3]);
const rect = (...box) => ({ box, y: 0, storey: 0 });
const between = (from, to) => [3, from, 3, to, 0, 2.5];

test('in every example home the light of a room stays in it and in the rooms that are open to it', () => {
  let inside = 0, outside = 0, open = 0;
  for (const [, d] of homes) for (const r of d.room) {
    const w = region(d, r), group = openPlan(d, d.room, r); assert.ok(w, r.id); if (group.length > 1) open++;
    for (let x = w.box[0] - 0.21; x < w.box[2] + 0.25; x += 0.23) for (let z = w.box[1] - 0.22; z < w.box[3] + 0.25; z += 0.19) {
      const v = roomWeight(w, x, r.y || 0, z);
      if (!group.some((q) => holds(q, x, z))) { assert.ok(v < 1e-6, `${r.id} ${x} ${z}: ${v}`); outside++; } else if (v === 1) inside++;
    }
  }
  assert.ok(inside > 5000 && outside > 2000); assert.equal(open, 2, 'the kitchen and the living room of the show home');
});

test('no seam on the floor of an open plan, and the light still stops at the walls round it', () => {
  const d = homes.find(([n]) => n.startsWith('show'))[1], w = region(d, d.room.find((r) => r.id === 'kitchen'));
  for (let z = -4; z < 3; z += 0.05) assert.equal(roomWeight(w, 5, 0, z), 1, 'z ' + z);
  assert.equal(roomWeight(w, 8.2, 0, 0), 0, 'the hall'); assert.equal(w.edges.length, 0, 'together they are a rectangle, and the shader has nothing to go through');
});

test('a doorway is a wall to the light, a wide opening is not, and an L is one room', () => {
  const a = rect(0, 0, 3, 4), b = rect(3, 0, 5, 4), at = (walls, rooms = [a, b]) => openPlan({ lightWalls: walls }, rooms, a).length;
  assert.equal(at([]), 2); assert.equal(at([between(0, 1.5), between(2.4, 4)]), 1, 'a door of 0.9 m'); assert.equal(at([between(0, 1)]), 2); assert.equal(at([between(0, 2.6)]), 1, 'most of the border is wall');
  assert.equal(openPlan({}, [a, b], a).length, 1, 'a house without walls in its data');
  assert.equal(at([], [a, { ...b, storey: 1 }]), 1); assert.equal(at([], [a, { ...b, y: 1 }]), 1, 'a floor a metre up');
  const c = rect(3, 0, 5, 2), d = { drawn: true, lightWalls: [], room: [a, c] }, w = region(d, a);
  assert.equal(roomWeight(w, 3, 0, 1), 1, 'across the border'); assert.equal(roomWeight(w, 4, 0, 3), 0, 'the corner outside the L'); assert.equal(roomWeight(w, 4, 0, 1), 1); assert.ok(w.edges.length >= 6);
  assert.equal(roomWeight(w, 1, 3, 1), 0, 'the storey above');
});

const card = (over = {}) => { const scene = new T.Scene(), pool = createPool(scene, 'high', true, 4); return { scene, k: { _scen: scene, _textures: [], _renderer: { capabilities: { maxFragmentUniforms: 1024, maxTextures: 16 } }, _data: { drawn: true }, _room: [rect(0, 0, 3, 4), rect(3, 0, 5, 4)], _point: pool.point, _spot: pool.spot, _withoutMotion: () => true, ...over } }; };
const num = T.DataUtils.fromHalfFloat;
const lamp = (x, more = {}) => ({ pos: new T.Vector3(x, 1, 1), ent: 'light.' + x, colour: new T.Color(), ...more });

test('the limit follows the lamp when a light is handed over, also in a picture with 16 lights', () => {
  const { scene, k } = card(), d = (k._lightFord = new LightDistribution(k)); install(k, scene);
  const px = k._textures[0].image.data, l = k._point[0], goal = { I: 1, dist: 5 }, box = (i) => num(px[headAt(i) + 4]), next = lamp(4);
  d._assign(l, lamp(1), goal, true); assert.equal(box(0), 0);
  d._assign(l, next, goal, false); assert.equal(box(0), 0, 'it fades out where it was first'); d.step(160); d.step(16); assert.equal(box(0), 3); assert.equal(l.position.x, 4);
  d._assign(l, lamp(1, { outdoor: true }), goal, true); assert.equal(l.decay, 2, 'outdoors nothing changes');
  const undo = morePoints(k); assert.equal(k._point.length, 16);
  for (const [i, q] of k._point.entries()) { d._assign(q, lamp(i % 2 ? 1 : 4), goal, true); assert.equal(Math.round((Math.fround(q.decay) - 2.01) * 1e4), i + 1); assert.equal(box(i), i % 2 ? 0 : 3); }
  undo();
});

test('it stays off without a drawing and on a screen with too little room for it', () => {
  for (const over of [{ _data: {} }, { _renderer: { capabilities: { maxFragmentUniforms: 128, maxTextures: 16 } } }, { _roomLightMask: false }]) { const { scene, k } = card(over); install(k, scene); assert.equal(k._roomMask, undefined); }
});

test('a strip takes one light, and its sides reach the shader where the strip is drawn', () => {
  const S = [{ x: 0, z: 2, len: 4, v: 0 }, { x: 2, z: 0, len: 4, v: Math.PI / 2 }], turn = 0.4, sides = stripSides(S, 1, 1, turn);
  for (const [i, s] of S.entries()) { const [a, b, c, d] = sides[i]; assert.ok(Math.abs(Math.hypot(c - a, d - b) - s.len) < 1e-9); }
  const plain = stripSides(S, 0, 0), points = alongStrips(S, 0, 0, 0);
  for (const [x, , z] of points) assert.ok(plain.some(([a, b, c, d]) => Math.abs((x - a) * (d - b) - (z - b) * (c - a)) < 1e-9), 'the points of the light map lie on the same lines');
  const { scene, k } = card(); k._lightFord = new LightDistribution(k); install(k, scene);
  k._lightFord.distribute([lamp(1, { sides, strip: points })], () => 1, () => ({ I: 1, dist: 7 })); assert.equal(k._point.filter((p) => p.intensity > 0).length, 1);
  const px = k._textures[0].image.data, at = headAt(0) + 8; assert.equal(num(px[at]), 1); assert.equal(Math.round(num(px[at + 1])), 8);
  const middle = nearestOnStrip(sides, 0, 0); assert.ok(Math.abs(num(px[1]) - middle[0]) < 0.01 && Math.abs(num(px[2]) - middle[1]) < 0.01, 'the first point of its map');
  k._lightFord.distribute([lamp(1)], () => 1, () => ({ I: 1, dist: 7 })); assert.equal(num(px[at]), 0, 'an ordinary lamp after it is a point again');
});

test('a ring of strip light burns no spot under its middle, and the floor gets as much as from a lamp', () => {
  // the formula of the shader, over a garage of 6.4 x 3.9 m: h = 2.4 is the floor, 0.7 the roof of a car
  const w = 6.4, l = 3.9, S = [[0, 0, w, 0], [w, 0, w, l], [w, l, 0, l], [0, l, 0, 0]], span = 2 * (w + l);
  const light = (x, z, h) => { let ax = 0, az = 0, sum = 0; for (const [a, b, c, d] of S) { const vx = c - a, vz = d - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz))), qx = a + vx * t, qz = b + vz * t, g = (x - qx) ** 2 + (z - qz) ** 2 + 0.01, n = 1 / (g * g); ax += qx * n; az += qz * n; sum += n; }
    const D = Math.hypot(x - (ax / sum + w / 2) / 2, z - (az / sum + l / 2) / 2, h); return h / D ** 3 * stripShare(D, span); };
  const lampAt = (x, z, h) => h / Math.hypot(x - w / 2, z - l / 2, h) ** 3;
  const all = (f, h) => { const o = []; for (let x = 0.1; x < w; x += 0.1) for (let z = 0.1; z < l; z += 0.1) o.push(f(x, z, h)); return { mean: o.reduce((a, b) => a + b) / o.length, max: Math.max(...o) }; };
  const now = all(light, 2.4).mean / all(lampAt, 2.4).mean; assert.ok(now > 0.9 && now < 1.5, 'floor ' + now); assert.ok(all(light, 0.7).max < all(lampAt, 0.7).max / 3);
  let far = 0; for (let x = 0.2; x < w; x += 0.02) far = Math.max(far, Math.abs(light(x + 0.02, x * l / w, 0.7) - light(x, x * l / w, 0.7))); assert.ok(far < 0.03, 'no crease on the diagonal: ' + far);
});

test('every kind of material that light falls on gets the limit once, whatever it had before', () => {
  for (const type of ['Lambert', 'Standard', 'Physical', 'Phong']) {
    const m = new T[`Mesh${type}Material`](), key = m.customProgramCacheKey(); let had = 0; m.onBeforeCompile = () => { had++; };
    hook(m, {}); const first = m.onBeforeCompile; hook(m, {}); assert.equal(m.onBeforeCompile, first, 'not twice');
    const sh = { ...T.ShaderLib[type.toLowerCase()], uniforms: {} }; m.onBeforeCompile(sh, null);
    assert.equal(had, 1); assert.ok(sh.uniforms.wlRooms); assert.equal(sh.fragmentShader.match(/void wlPoint\(/g).length, 1); assert.match(sh.fragmentShader, /wlPoint\( pointLight,/); assert.notEqual(m.customProgramCacheKey(), key);
    assert.match(sh.fragmentShader, /middle\.y\)\.xzy/, 'height is the second number, not the third');
    const own = sh.fragmentShader.slice(sh.fragmentShader.indexOf('void wlPoint('), sh.fragmentShader.indexOf('void main()')); assert.doesNotMatch(own, /\b(for|if|while)\b/, 'Direct3D compiles it once for every lamp in every material: a loop or a branch here made the start ten seconds longer');
  }
});

test('the floor map takes over behind an opening, and not behind a wall', () => {
  const w = region({ drawn: true, room: [rect(0, 0, 3, 4), rect(3, 0, 5, 4)], lightWalls: [between(0, 2), between(3, 4)] }, rect(0, 0, 3, 4));
  const map = { x0: 0, z0: 0, nx: 50, nz: 40, step: 0.1, y: 0, mask: [[0, 0, 5, 4]], walls: [[3, 0, 3, 2], [3, 3, 3, 4]], occ: new Float32Array(2000) };
  const out = tally({ maps: [map], light: [{ p: [[2, 1, 2.5]], spill: w, f: 2, rad: 6, c: [1, 1, 1], outdoor: false }] })[0].image, at = (x, z) => out[(z * 50 + x) * 4];
  assert.equal(at(20, 25), 0, 'its own room has the light itself'); assert.equal(at(35, 5), 0, 'behind the wall'); assert.ok(at(35, 25) > 0, 'through the opening');
});

test('the map the shader reads says the same as the sum: how far to the wall, and where on the strip', () => {
  const read = (m, part) => { const at = part.map((v) => Math.max(0, Math.min(1, v)) * 63), c = at.map((v) => Math.min(62, Math.floor(v))), f = at.map((v, i) => v - c[i]), p = (i, j, n) => num(m[((c[1] + j) * 64 + c[0] + i) * 4 + n]);
    return (n) => (p(0, 0, n) * (1 - f[0]) + p(1, 0, n) * f[0]) * (1 - f[1]) + (p(0, 1, n) * (1 - f[0]) + p(1, 1, n) * f[0]) * f[1]; };
  const one = rect(0, 0, 3, 4), L = region({ drawn: true, lightWalls: [], room: [one, rect(3, 0, 5, 2)] }, one); assert.ok(L.edges.length >= 6);
  const sides = [[0.2, 0.2, 2.8, 0.2], [2.8, 0.2, 2.8, 1.8]], m = mapOf(L, sides); let far = 0, off = 0;
  for (let x = 0; x <= 5; x += 0.037) for (let z = 0; z <= 4; z += 0.041) { const q = read(m, [x / 5, z / 4]), [a, b] = nearestOnStrip(sides, x, z); far = Math.max(far, Math.abs(q(0) - wallDistance(L, x, z))); off = Math.max(off, Math.hypot(q(1) - a, q(2) - b)); }
  assert.ok(far < 0.03, 'the wall ' + far); assert.ok(off < 0.02, 'the strip ' + off);
  assert.equal(mapOf(L, sides), m, 'made once'); assert.notEqual(mapOf(L), m);
});

test('the light on the floor is worked out in a thread that has all it needs with it', () => {
  const one = rect(0, 0, 3, 4), L = region({ drawn: true, lightWalls: [], room: [one, rect(3, 0, 5, 2)] }, one), said = [];
  const run = new Function('postMessage', 'performance', WORKER_CODE.replace('onmessage=', 'const onmessage=') + ';return onmessage')((m) => said.push(m), performance);
  run({ data: { nr: 1, maps: [{ x0: 0, z0: 0, nx: 10, nz: 10, step: 0.5, y: 0, mask: [[0, 0, 5, 5]], walls: [], occ: new Float32Array(100) }], light: [{ p: [[1, 1, 2.5]], spill: L, f: 2, rad: 6, c: [1, 1, 1], outdoor: false }] } });
  assert.equal(said.length, 1);
});
