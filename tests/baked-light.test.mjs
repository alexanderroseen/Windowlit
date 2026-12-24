import test from 'node:test';
import assert from 'node:assert/strict';
import { unpack, add, adapt, seen, shelves, floorPlan, fits, inPlace, lampsOf, BakedLight } from '../custom_components/windowlit/www/windowlit/fn/baked-light.js';

/* Two lamps in a room of 2 x 2 x 2 points, a floor of 3 x 2 and four walls of 2 x 2. */
const face = [['floor', 3, 2], ['n', 2, 2], ['s', 2, 2], ['w', 2, 2], ['e', 2, 2]], AIR = 48, SKIN = 22;
const file = (over = {}) => {
  const bytes = new Uint8Array(2 * (AIR + SKIN)); bytes.fill(255, 0, AIR); bytes.fill(255, AIR, AIR + SKIN); bytes.fill(128, AIR + SKIN);
  return { v: 1, room: 'a', box: [0, 0, 4, 4], height: 2.4, dim: [2, 2, 2], floor: 0.04, walls: [0, 4, 0, 4], face,
    lights: [{ entity: ['light.a', 'light.a_1', 'light.a_2'], watt: 24, air: 2, skin: 1 }, { entity: ['light.b'], watt: 8, air: 1, skin: 0.5 }], data: Buffer.from(bytes).toString('base64'), ...over };
};
const white = { r: 1, g: 1, b: 1 };

test('a file is read, and something else is refused without an error', () => {
  const b = unpack(file()); assert.equal(b.air, AIR); assert.equal(b.skin, SKIN); assert.equal(b.width, 3); assert.equal(b.rows, 10); assert.ok(Math.abs(b.mean[0] - 1) < 1e-6);
  for (const j of [null, {}, 'x', file({ v: 2 }), file({ data: 'AAAA' }), file({ dim: [2, 2, 3] }), file({ lights: null })]) assert.equal(unpack(j), null);
});

const empty = () => ({ air: new Float32Array(4 * AIR), skin: new Float32Array(4 * 3 * 10) });

test('the light of two lamps is the sum of both, each in its own colour, and a lamp that goes out leaves the other', () => {
  const b = unpack(file()), acc = empty(); add(b, acc, 0, [1, 0, 0]); assert.deepEqual([...acc.air.slice(0, 4)], [2, 0, 0, 0]); assert.deepEqual([...acc.skin.slice(0, 4)], [1, 0, 0, 0]);
  add(b, acc, 1, [0, 0, 1]); assert.equal(acc.air[0], 2); assert.ok(Math.abs(acc.air[2] - (128 / 255) ** 4) < 1e-6); assert.ok(Math.abs(acc.skin[2] - 0.5 * (128 / 255) ** 4) < 1e-6);
  add(b, acc, 0, [-1, 0, 0]); assert.equal(acc.air[0], 0); assert.ok(acc.air[2] > 0);
});

test('a point in the air and on a wall ends up where the shader reads it', () => {
  const bytes = new Uint8Array(2 * (AIR + SKIN)), side = 3, z = 1, y = 0, x = 1; bytes[((side * 2 + z) * 2 + y) * 2 + x] = 255; bytes[AIR + 6 + 4 + 1] = 255;   // the second point of wall s
  const acc = empty(); add(unpack(file({ data: Buffer.from(bytes).toString('base64') })), acc, 0, [1, 1, 1]);
  assert.deepEqual([...acc.air].flatMap((v, i) => (v ? [i] : [])), [0, 1, 2].map((c) => 4 * (((z * 6 + side) * 2 + y) * 2 + x) + c)); assert.deepEqual([...acc.skin].flatMap((v, i) => (v ? [i] : [])), [0, 1, 2].map((c) => 4 * (4 * 3 + 1) + c));
});

test('rooms never lie on each other in the large picture', () => {
  const sizes = [[64, 31], [23, 31], [20, 40], [9, 28], [61, 9], [53, 32]], p = shelves(sizes);
  sizes.forEach(([w, h], i) => { const [x, y] = p.at[i]; assert.ok(x + w <= p.width && y + h <= p.height); sizes.forEach(([a, b], n) => { const [c, d] = p.at[n]; if (n !== i) assert.ok(x + w <= c || c + a <= x || y + h <= d || d + b <= y, `${i} on ${n}`); }); });
});

test('the plan knows the room of a point, on both sides of a shared wall, and nothing outside the house', () => {
  const p = floorPlan([[0, 0, 4, 4], [4, 0, 6, 4]]), at = (x, z) => p.data[Math.floor((z - p.z0) / 0.05) * p.w + Math.floor((x - p.x0) / 0.05)];
  assert.deepEqual([at(2, 2), at(3.93, 1), at(4.07, 1), at(5.9, 3.9), at(-0.15, 2), at(2, 4.15)], [1, 1, 2, 2, 0, 0]);
});

test('the eye looks where there is light: a dark room beside does not make a lit one brighter', () => {
  assert.equal(seen([]), 0); assert.equal(seen([{ mean: 0, size: 5 }]), 0); assert.equal(seen([{ mean: 2, size: 5 }, { mean: 0, size: 50 }]), 2);
});

test('more lamps make the room brighter, and never without end', () => {
  let last = 0; for (const m of [0.5, 1, 2, 5, 20, 100]) { const e = m * adapt(m); assert.ok(e > last && e < 1.2, String(e)); last = e; }
});

test('the bulbs of one lamp count together, a lamp no room knows keeps its point light, and all off is dark', () => {
  const sent = [], l = new BakedLight({ _renderer: { copyTextureToTexture: (from, to) => sent.push([from, to]) } });
  assert.equal(l.show([{ ent: 'light.a', I: 1, colour: white }]).size, 0, 'no room yet'); assert.equal(l.load([null, {}]), false);
  assert.ok(l.load([file(), null, file({ box: [4, 0, 8, 4], lights: [{ entity: ['light.c'], watt: 8, air: 1, skin: 1 }, { entity: ['light.b'], watt: 8, air: 1, skin: 1 }] })])); assert.equal(l.rooms.length, 2);
  const q = ['light.a_1', 'light.a_2', 'light.other'].map((ent) => ({ ent, I: 3, colour: white })), got = l.show(q), [one, two] = l.rooms;
  assert.deepEqual([...got], q.slice(0, 2)); assert.equal(l.u.uBkOn.value, 1); assert.equal(one.on.size, 1); assert.equal(two.on.size, 0);
  assert.equal(sent.length, 2, 'only the room that changed'); assert.equal(sent[0][1], l.u.uBkAir.value); l.show(q); assert.equal(sent.length, 2, 'the same lamps again: nothing is sent to the graphics card');
  const both = { ent: 'light.b', I: 1, colour: white }; l.show([...q, both]); assert.equal(sent.length, 6, 'a lamp that shines into two rooms'); assert.ok(two.acc.air[0] > 0);
  l.show([]); assert.equal(l.u.uBkOn.value, 0); assert.ok(one.acc.air.every((v) => v === 0) && two.acc.skin.every((v) => v === 0)); l.away(); assert.equal(l.u.uBkAir.value, null); assert.equal(l.rooms.length, 0);
});

test('the material keeps what it had before, and its own shader name', () => {
  const l = new BakedLight({}), seen = []; const m = l.hook({ onBeforeCompile: () => seen.push(1), customProgramCacheKey: () => 'sg-real' });
  const sh = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '#include <lights_fragment_maps>' }; m.onBeforeCompile(sh);
  assert.deepEqual(seen, [1]); assert.equal(m.customProgramCacheKey(), 'bk|sg-real'); assert.equal(sh.uniforms.uBkOn, l.u.uBkOn); assert.match(sh.fragmentShader, /irradiance \+= bkTaken/); assert.match(sh.vertexShader, /vBkP = \(modelMatrix/);
  assert.equal(m.surfaceHook[0], m.onBeforeCompile);
});

test('a lamp takes only so much of the light, everything else all of it', () => {
  const l = new BakedLight({}), mat = () => l.hook({ onBeforeCompile() {}, customProgramCacheKey: () => '' }), shade = mat(), item = mat(), wall = mat();
  l.k._lamps = [{ m: shade }]; l.k._glowL = [{ L: { meshes: [{ material: item }] } }, { L: null }]; l.load([file()]); l.show([{ ent: 'light.b', I: 1, colour: white }]);
  assert.deepEqual([shade, item, wall].map((m) => m.bakedShare.value < 0), [true, true, false]);
});

test('a room that has changed size, and a lamp that has been moved, go back to ordinary light', () => {
  const parts = [[0, 0, 4, 4], [4, 0, 6, 2]];
  assert.ok(fits({ parts }, [[9, 9, 10, 10], [4, 0, 6.05, 2], [0, 0, 4, 4]])); assert.ok(!fits({ parts }, [[0, 0, 4, 4], [4, 0, 6.5, 2]]), 'one part is larger'); assert.ok(!fits({ parts }, [[0, 0, 4, 4]]), 'one part is gone');
  assert.ok(fits({}, [[0, 0, 1, 1]]) && fits({ parts }, null), 'nothing to compare with');
  const l = { at: [[2, 2], [1, 2]] }; assert.ok(inPlace(l, { x: 2.1, z: 2.1 }) && inPlace(l, { x: 1, z: 2.2 }) && inPlace({}, { x: 9, z: 9 }) && inPlace(l, null)); assert.ok(!inPlace(l, { x: 3, z: 2 }));

  const b = new BakedLight({ _renderer: { copyTextureToTexture() {} } }), lights = [{ entity: ['light.a'], at: [[2, 2]], watt: 24, air: 2, skin: 1 }, { entity: ['light.b'], at: [[3, 3]], watt: 8, air: 1, skin: 0.5 }];
  assert.equal(b.load([file({ parts, lights })], [[0, 0, 5, 4]]), false); assert.ok(b.load([file({ parts: [parts[0]], lights })], [parts[0]]));
  const still = { ent: 'light.a', I: 1, colour: white, pos: { x: 2, y: 2, z: 2 } }, moved = { ent: 'light.b', I: 1, colour: white, pos: { x: 1, y: 2, z: 1 } };
  assert.deepEqual([...b.show([still, moved])], [still], 'the lamp that was moved keeps its point light'); assert.equal(b.rooms[0].on.size, 1);
});

test('a light group is taken apart into the lamps that are on, also when a group holds itself', () => {
  const s = (state, ids) => ({ state, attributes: ids ? { entity_id: ids } : {} }), st = { 'light.hall': s('on', ['light.spots', 'light.desk', 'light.gone']), 'light.spots': s('on', ['light.s1', 'light.s2', 'light.hall']), 'light.s1': s('on'), 'light.s2': s('off'), 'light.desk': s('on') };
  assert.deepEqual(lampsOf(st, 'light.hall'), ['light.s1', 'light.desk']); assert.deepEqual(lampsOf(st, 'light.desk'), ['light.desk']); assert.deepEqual(lampsOf(st, 'light.s2'), []); assert.deepEqual(lampsOf(st, 'light.gone'), []);
});
