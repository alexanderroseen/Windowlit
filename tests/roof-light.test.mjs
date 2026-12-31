import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const W = '../custom_components/windowlit/www/windowlit/';
const THREE = await import(W + 'three.module.min.js');
const { aboveCeiling, lampDecay, roofAbove } = await import(W + 'fn/roof-light.js');
const { createPool, LightDistribution } = await import(W + 'fn/light-budget.js');
const compile = (m) => { const sh = { uniforms: {}, vertexShader: '', fragmentShader: '#include <lights_fragment_begin>' }; m.onBeforeCompile(sh, null); return sh.fragmentShader; };

test('what stands on the roof is not lit by a lamp under the ceiling, only by lamps outdoors', () => {
  const code = compile(aboveCeiling(new THREE.MeshLambertMaterial(), 'tak_gavel_1'));
  const limit = Number(/pointLight\.decay > ([\d.]+) \) directLight\.color = vec3\( 0\.0 \)/.exec(code)[1]);
  assert.ok(lampDecay({ outdoor: false }) > limit); assert.ok(lampDecay({ outdoor: true }) < limit);
  assert.ok(code.indexOf('getPointLightInfo( pointLight') < code.indexOf('pointLight.decay'), 'after the light is worked out');
  assert.ok(Math.abs(7.5 ** (lampDecay({}) - 2) - 1) < 0.03, 'the rooms look the same');
});

test('the ceiling of a room keeps its light, and the surface structure of the roof is kept', () => {
  const m = new THREE.MeshLambertMaterial(), hook = m.onBeforeCompile;
  assert.equal(aboveCeiling(m, 'tak_inne_1').onBeforeCompile, hook);
  const s = new THREE.MeshStandardMaterial(); s.onBeforeCompile = (sh) => { sh.uniforms.own = 1; sh.fragmentShader = 'own\n' + sh.fragmentShader; }; s.customProgramCacheKey = () => 'sg-real';
  assert.match(compile(aboveCeiling(s, 'tak_1')), /^own\n[^]*pointLight\.decay/); assert.equal(s.customProgramCacheKey(), 'sg-roof|sg-real');
});

test('a light that moves from a room to the garden follows', () => {
  const pool = createPool(new THREE.Scene(), 'high', true, 4), card = { _point: pool.point.slice(0, 1), _spot: [], _withoutMotion: () => true }, d = new LightDistribution(card);
  const lamp = (x, outdoor) => ({ ent: 'light.' + x, outdoor, pos: new THREE.Vector3(x, 1, 0), colour: new THREE.Color(1, 1, 1) }), goal = () => ({ I: 1, dist: 5 });
  for (const outdoor of [false, true, false]) { const k = lamp(outdoor ? 2 : 1, outdoor); d.distribute([k], () => 1, goal); assert.equal(card._point[0].decay, lampDecay(k)); }
});

test('every part in the group of the roof goes through it', () => {
  assert.match(readFileSync(new URL(W + 'windowlit-card.js', import.meta.url), 'utf8'), /_roofMat\.push\(aboveCeiling\(m, o\.n\)\)/);
});

test('a lamp under a porch does not shine on the roof above it', () => {
  const flat = (n, y, over) => ({ n, d: [{ p: [0, y, 0, 300, y, 0, 300, y, 200, 0, y, 200], i: [0, 1, 2, 0, 2, 3], ...(over && { over }) }] }), data = { object: [flat('fm_porch', 230, 1), flat('fm_table', 220)] }, at = (x, y) => ({ outdoor: true, pos: { x, y, z: 1 } });
  assert.equal(roofAbove(data, 1, 2, 1), 2.3); const porch = lampDecay(at(1, 2), data), free = lampDecay(at(5, 2), data); assert.equal(free, 2); assert.equal(lampDecay(at(1, 3), data), 2, 'on the roof it is outdoors');
  const code = compile(aboveCeiling(new THREE.MeshLambertMaterial(), 'roof_1')), limit = Number(/decay > ([\d.]+) && dot\( geometryNormal/.exec(code)[1]); assert.ok(porch > limit && free < limit); assert.ok(porch < 2.005 && porch < 2.01, 'it is not a lamp of a room');
});

test('a carport, a patio roof or a tent from the catalogue is a roof over a lamp too, a table and a hedge are not', async () => {
  globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
  const { TYPES, buildObject, types } = await import(W + 'fn/kit.js'); await types(async (path) => JSON.parse(readFileSync(new URL(W + 'fn/' + path, import.meta.url), 'utf8')));
  const over = (type) => { const { m, f } = TYPES[type], { o } = buildObject('fm_1', { type, x: 0, y: 0, z: 0, aimDir: 0, m, f }); return lampDecay({ outdoor: true, pos: { x: 0, y: m[2] * 0.003, z: 0 } }, { object: [o] }); };
  const covered = [...Object.keys(TYPES).filter((t) => TYPES[t].carries === 'roof'), 'entrancePorch', 'partyTent', 'awningOpen']; assert.ok(covered.length > 10);
  for (const type of covered) assert.ok(over(type) > 2 && over(type) < 2.005, type);
  for (const type of ['rotaryDryer', 'beechHedge', 'elm', 'bistroTable'].filter((t) => TYPES[t])) assert.equal(over(type), 2, type);
});

test('a ceiling light outdoors hangs from the porch over it, in whichever order they were put there, and as before under the open sky', async () => {
  const { TYPES, buildObject, ceilingOver, layerOn } = await import(W + 'fn/kit.js'), at = (type, x, z, y) => ({ type, nameLabel: type, x, z, y, aimDir: 0, m: TYPES[type].m, f: TYPES[type].f });
  const top = (o) => Math.max(...o.d.flatMap((q) => q.p.filter((_, i) => i % 3 === 1))) / 100, house = { ceilHeight: 2.5, room: [{ id: 'hall', box: [0, 0, 4, 4], y: 0, ceilHeight: 2.5 }], object: [], material: {} };
  const porch = at('patioRoof', 8, 2, -0.1), lamp = at('ceilingLight', 8, 2.1, -0.1), under = roofAbove({ object: [buildObject('fm_9', porch).o] }, 8, 1.1, 2.1);
  for (const layer of [{ fm_lamp001: lamp, fm_porch02: porch }, { fm_porch02: porch, fm_lamp001: lamp }]) { const { d } = layerOn(house, layer), o = d.object.find((q) => q.n === 'fm_lamp001'); assert.ok(Math.abs(top(o) - under) < 0.011, `${top(o)} under ${under}`); }
  assert.equal(ceilingOver(house, at('ceilingLight', 20, 20, 0)), 2.5); assert.equal(ceilingOver(house, at('ceilingLight', 2, 2, 0)), 2.5);
  const high = { ...house, object: [{ n: 'tak_1', d: [{ p: [600, 420, 0, 1000, 420, 0, 1000, 420, 400, 600, 420, 400], i: [0, 1, 2, 0, 2, 3] }] }] }; assert.equal(ceilingOver(high, lamp), 2.5, 'a roof far up is no ceiling');
});
