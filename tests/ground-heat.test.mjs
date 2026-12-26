/* Heat from the ground: what is chosen for the pump, where it lies on the plot, which way the heat goes, the same in words, and what it costs to draw. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
globalThis.document ??= { createElement: () => ({ style: {}, getContext: () => new Proxy({ measureText: () => ({ width: 50 }) }, { get: (o, n) => o[n] ?? (() => {}), set: () => true }) }) };
const W = '../custom_components/windowlit/www/windowlit/', read = async (path) => JSON.parse(await readFile(new URL(W + path, import.meta.url), 'utf8'));
const THREE = await import(W + 'three.module.min.js'), kit = await import(W + 'fn/kit.js'), { validGround } = await import(W + 'fn/lamp-build.js');
await kit.types((path) => read('fn/' + path));
const V = await import(W + 'fn/system/heat-view.js'), G = await import(W + 'fn/ground-heat.js'), { buildHouseEverything, normPlan } = await import(W + 'fn/planbuild.js'), { within, groundAt } = await import(W + 'fn/ground-height.js'), { cornersOf } = await import(W + 'fn/outer-doors.js');
const PUMP = 'groundSourceHeatPump', HOLE = { kind: 'borehole', count: 1, depth: 150 }, LOOP = { kind: 'loop', length: 300 };
const show = await buildHouseEverything(normPlan(await read('demo_homes/show-home.json'))), villa = await buildHouseEverything(normPlan(await read('demo_homes/villa-1-storey.json'))), flat = await buildHouseEverything(normPlan(await read('demo_homes/flat-2-rooms.json')));
const thing = (type, more) => ({ type, nameLabel: type, x: 11, y: 0, z: -3.5, aimDir: 0, m: kit.TYPES[type].m.slice(), f: kit.TYPES[type].f.slice(), ...more });
const wait = () => new Promise((ok) => setTimeout(ok, 5));
/* A card with a home in it. floors: the rooms with underfloor heating. */
function card(data, layer, floors = {}, more = {}) {
  const k = { _data: data, _fmStorage: layer, _scen: new THREE.Scene(), _hass: { states: {}, config: {} }, _storey: null, isConnected: true, drawn: 0, _drawNow() { k.drawn++; }, _withoutMotion: () => false, _readOut: async (key) => (key === 'sg_varme' ? { heat: floors } : null), ...more };
  return k;
}
const shown = (scene) => { const l = []; scene.traverseVisible((o) => { if (o.isMesh || o.isSprite) l.push(o); }); return l; };
const state = (entity_id, s, attributes = {}) => ({ states: { [entity_id]: { entity_id, state: s, attributes } } });
const climate = (s, hvac_action) => state('climate.pump', s, hvac_action ? { hvac_action } : {});

test('only a whole choice is saved, only on a ground source heat pump, and it is the same after saving and loading', () => {
  for (const g of [HOLE, LOOP, { kind: 'borehole', count: 3 }, { kind: 'loop' }, { ...HOLE, x: 1, z: -2.5 }]) {
    assert.equal(validGround(g), true); const layer = { fm_pump01: thing(PUMP, { ground: g }) };
    assert.equal(kit.validItems('fm_pump01', layer.fm_pump01), true); assert.deepEqual(kit.normLayer(JSON.parse(JSON.stringify(layer))).fm_pump01.ground, g);
  }
  for (const g of [null, [], {}, 'borehole', { kind: 'lake' }, { kind: 'borehole' }, { ...HOLE, count: 0 }, { ...HOLE, count: 1.5 }, { ...HOLE, depth: 9000 }, { ...HOLE, x: 1 }, { ...HOLE, x: 1, z: NaN }, { ...LOOP, depth: 1 }, { ...HOLE, more: 1 }]) assert.equal(validGround(g), false, JSON.stringify(g));
  assert.equal(kit.validItems('fm_tub001', thing('hotTub', { ground: HOLE })), 'unknown field');
  assert.equal(kit.validItems('fm_pump01', thing(PUMP)), true, 'a pump from before is as it was');
});

test('the borehole is by the outer wall nearest to the pump, on the plot and outside every building; several stand apart', () => {
  for (const [data, pump] of [[show, thing(PUMP, { ground: HOLE })], [villa, thing(PUMP, { x: 0, z: -4.5, ground: HOLE })]]) {
    const site = G.siteOf(card(data, {})), [q] = G.holesAt(site, pump.ground, pump);
    assert.ok(within(q.x, q.z, data.plotBoundary)); assert.ok(!data.room.some((r) => within(q.x, q.z, cornersOf(r)))); assert.ok(Math.abs(q.z - (data === show ? -5.6 : -6.1)) < 0.01, 'a metre outside the wall behind it');
    for (const count of [2, 5, 10]) { const l = G.holesAt(site, { ...HOLE, count }, pump); assert.equal(l.length, count); l.forEach((a, i) => { assert.ok(G.free(site, a.x, a.z)); for (const b of l.slice(i + 1)) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 0.99); }); }
  }
  const site = G.siteOf(card(show, {}));
  assert.deepEqual(G.holesAt(site, { ...HOLE, x: 0, z: 8 }, thing(PUMP)).map((q) => [q.x, q.z]), [[0, 8]], 'moved');
  for (const [x, z] of [[3, 0], [60, 0]]) assert.equal(G.holesAt(site, { ...HOLE, x, z }, thing(PUMP)), null, 'under the house or outside the plot');
});

test('the loop lies under grass only: not under the house, the drive, the path, the bed or the deck, and never outside the plot', () => {
  for (const data of [show, villa]) {
    const site = G.siteOf(card(data, {})), pump = thing(PUMP, { ground: LOOP }), p = G.layout(card(data, {}), pump), [a, b, c, d] = p.loop;
    assert.ok(site.hard.length > 0); assert.ok((c - a) * (d - b) >= 6);
    for (let x = a; x <= c + 1e-9; x += 0.25) for (let z = b; z <= d + 1e-9; z += 0.25) { assert.ok(G.free(site, x, z, 0)); assert.ok(!site.hard.some((t) => within(x, z, t))); }
    for (const [x, y, z] of p.ways[0].slice(0, -2)) { assert.ok(x >= a && x <= c && z >= b && z <= d); assert.ok(y < groundAt(data, x, z)); }
  }
  const site = G.siteOf(card(show, {}));
  assert.equal(G.loopAt(site, { ...LOOP, x: 4, z: 0 }, thing(PUMP)), null); assert.equal(G.loopAt(site, { ...LOOP, x: 21.9, z: 15 }, thing(PUMP)), null);
});

test('what nobody digs under is every pool, shed and sauna outdoors in the catalogue of a square metre or more', () => {
  const l = Object.entries(kit.TYPES).filter(([id, t]) => id !== 'mowZone' && t.group === 'Outdoor' && ['pools', 'sheds', 'sauna'].includes(t.shelf) && t.m && t.m[0] * t.m[1] >= 1e4).map(([id]) => id);
  assert.deepEqual([...G.HEAVY].sort(), l.sort());
});

test('a place that is suggested keeps away from the pool, the shed and the sauna; a place somebody has chosen stays', () => {
  const pump = thing(PUMP, { ground: LOOP }), [a, b, c, d] = G.layout(card(show, {}), pump).loop, x = (a + c) / 2, z = (b + d) / 2;
  for (const type of ['pool', 'barrelSauna', 'pitchedShed', 'hotTub']) for (const aimDir of [0, 30, 90]) {
    const k = card(show, { fm_big001: thing(type, { x, z, aimDir }) }), site = G.siteOf(k), [e, f, g, h] = G.layout(k, pump).loop; assert.equal(site.things.length, 1); assert.equal(G.siteOf(k), site, 'looked for once');
    for (let u = e; u <= g + 1e-9; u += 0.25) for (let v = f; v <= h + 1e-9; v += 0.25) assert.ok(!within(u, v, site.things[0]), `${type} ${aimDir}`);
  }
  const first = G.layout(card(show, {}), thing(PUMP, { ground: HOLE })).holes[0], k = card(show, { fm_big001: thing('hotTub', { x: first.x, z: first.z }) }), q = G.layout(k, thing(PUMP, { ground: HOLE })).holes[0];
  assert.ok(Math.hypot(q.x - first.x, q.z - first.z) >= 1); assert.deepEqual(G.layout(k, thing(PUMP, { ground: { ...HOLE, x: first.x, z: first.z } })).holes.map((p) => [p.x, p.z]), [[first.x, first.z]]);
  for (const f of [thing('mowZone', { x, z }), thing('picnic', { x, z }), thing('pool', { x, z, hidden: true })]) assert.deepEqual(G.layout(card(show, { fm_big001: f }), pump).loop, [a, b, c, d]);
});

test('the depth is shortened in the picture, and the right figure is in the text', () => {
  for (const depth of [undefined, 40, 150, 400]) { const p = G.layout(card(show, {}), thing(PUMP, { ground: { ...HOLE, depth } })), q = p.holes[0]; assert.ok(q.top - q.end >= 2.5 && q.top - q.end <= 5); }
  assert.deepEqual(V.groundName({}, { ...HOLE, count: 2 }), ['2 boreholes', '150 m deep each']); assert.deepEqual(V.groundName({}, { kind: 'borehole', count: 1 }), ['Borehole'], 'a depth nobody has said is not made up'); assert.deepEqual(V.groundName({}, { kind: 'loop' }), ['Loop in the ground']);
});

test('what the pump does: heat, cold, at rest and not known', () => {
  const pump = thing(PUMP, { ent: 'climate.pump' }), v = (does, power = null, id = 'ground') => ({ sources: [{ id }], power, thermostats: does.map((x) => ({ kind: 'thermostat', does: x })) }), mode = (h, w = null, p = pump) => V.groundState(h, p, w).mode;
  assert.equal(mode(climate('heat', 'heating')), 'heat'); assert.equal(mode(climate('cool', 'cooling')), 'cool'); assert.equal(mode(climate('heat', 'idle')), 'still'); assert.equal(mode(climate('off')), 'still');
  for (const s of ['unavailable', 'unknown']) assert.equal(mode(climate(s)), 'unknown'); assert.equal(mode({ states: {} }), 'unknown'); assert.equal(mode(climate('heat')), 'unknown', 'it is on, but does not say that it works');
  assert.equal(mode({ states: {} }, null, thing(PUMP)), 'unknown', 'connected to nothing');
  const w = { ent: 'sensor.w' }, watts = (s, u = 'W') => state('sensor.w', s, { device_class: 'power', unit_of_measurement: u });
  assert.deepEqual(V.groundState(watts('2.4', 'kW'), thing(PUMP, w), null), { mode: 'heat', w: 2400 }); assert.equal(mode(watts('12'), null, thing(PUMP, w)), 'still'); assert.equal(mode(watts('unavailable'), null, thing(PUMP, w)), 'unknown');
  assert.equal(mode(climate('heat'), v([], 1500)), 'heat', 'the confirmed power of the heating'); assert.equal(mode(climate('heat'), v([], 20)), 'still'); assert.equal(mode(climate('heat'), v([], 1500, 'electric')), 'unknown', 'the power of something else');
  assert.equal(mode(watts('900'), v(['cooling', 'idle']), thing(PUMP, w)), 'cool'); assert.equal(mode(watts('900'), v(['cooling', 'heating']), thing(PUMP, w)), 'heat');
});

const FLOORS = { kitchen: 'floor', hall: 'floor', bedroom: 'floor', office: 'element' }, cabinet = thing('manifoldCabinet', { x: 10.2, y: 0.3, z: -1 });
async function drawn(data, ground, states, { floors = FLOORS, more = {}, heating = null, extra = { fm_cab001: cabinet }, pump = {} } = {}) {
  const k = card(data, { fm_pump01: thing(PUMP, { ground, ent: 'climate.pump', ...pump }), ...extra }, floors, more); k._hass = { config: {}, ...states };
  const g = new G.GroundHeat(k); await wait(); const text = g.update(k._hass, heating); return { k, g, text, mesh: g.mesh, arrows: g.mesh ? g.mesh.geometry.userData.arrows : 0 };
}
const speeds = (mesh) => new Set([...mesh.geometry.attributes.info.array].filter((_, i) => i % 4 === 3).map((v) => Math.floor(Math.abs(v) + 0.5)));
const FAKE = { getSize: (v) => v.set(800, 600) };

test('heat goes up to the pump, on to the cabinet and out in the rooms with underfloor heating, on both floors', async () => {
  const { k, g, text, mesh, arrows } = await drawn(show, HOLE, climate('heat', 'heating'));
  assert.ok(arrows > 5); assert.ok(speeds(mesh).has(1), 'a calm speed when the power is not measured'); g.frame(FAKE); assert.equal(g.mat.uniforms.flow.value, 1);
  assert.match(text, /^Borehole, 150 m deep\. Heat goes up from the ground to the heat pump\. Underfloor heating: Kitchen, Hall, Bedroom\.$/);
  const rooms = V.floorRooms(show.room, { heat: FLOORS }), p = G.layout(k, k._fmStorage.fm_pump01, { rooms, cabinets: [cabinet] });
  assert.equal(p.ways.length, 5); assert.deepEqual(p.ways[0].at(-1), p.ways[1][0]); assert.deepEqual(p.ways[1].at(-1), p.ways[2][0], 'from the cabinet to the rooms');
  assert.ok(p.ways[0][0][1] < p.ways[0].at(-1)[1], 'from the depth up to the pump');
  rooms.forEach((r, i) => { const way = p.ways[2 + i].slice(2); assert.ok(way.length >= 4); for (const [x, y, z] of way) { assert.ok(within(x, z, cornersOf(r)), r.id); assert.ok(y > (r.y || 0) && y < (r.y || 0) + 0.3, r.id); } });
  k._storey = 0; g.update(k._hass, null); const low = Math.max(...[...g.mesh.geometry.attributes.position.array].filter((_, i) => i % 3 === 1)); assert.ok(low < 2, 'the floor above is not in the picture when only the ground floor is shown');
  g.stop();
});
test('a home on one floor, without a cabinet: from the pump to the rooms', async () => {
  const { g, text, arrows } = await drawn(villa, LOOP, climate('heat', 'heating'), { floors: { bathroom: 'floor' }, extra: {}, pump: { x: 4.5, z: 3.5 } });
  assert.ok(arrows > 5); assert.match(text, /^Loop in the ground, 300 m of pipe\. Heat goes up/); assert.match(text, /Underfloor heating: Bathroom\.$/); g.stop();
});
test('cooling goes the other way', async () => {
  const up = await drawn(show, HOLE, climate('heat', 'heating')), down = await drawn(show, HOLE, climate('cool', 'cooling')); assert.match(down.text, /Heat goes from the home down into the ground/);
  const first = (x) => { const g = x.mesh.geometry, n = g.attributes.position.count - 4 * x.arrows, y = (i) => g.attributes.position.getY(i); return y(n + 2) - y(n); };   // the first arrow: from its foot to its point
  const tip = (x, want) => { const g = x.mesh.geometry, n = g.attributes.position.count - 4 * x.arrows; let hit = false; for (let i = n; i < g.attributes.position.count; i += 4) { const d = g.attributes.position.getY(i + 2) - g.attributes.position.getY(i); if (g.attributes.position.getY(i) < show.mark.level - 0.7 && Math.abs(d) > 0.2) { hit = true; assert.equal(Math.sign(d), want); } } assert.ok(hit); };
  assert.ok(first(up) > 0); tip(up, 1); tip(down, -1); up.g.stop(); down.g.stop();
});
test('more power is faster', async () => {
  const states = state('climate.pump', 'heat', { hvac_action: 'heating' }), v = (power) => ({ sources: [{ id: 'ground' }], power, thermostats: [] });
  for (const [w, n] of [[300, 1], [1200, 2], [3500, 3]]) { const x = await drawn(show, HOLE, states, { heating: v(w) }); assert.deepEqual(speeds(x.mesh), new Set([0, n])); assert.match(x.text, /The heat pump uses/); x.g.stop(); }
});
test('at rest or not known: no dots and no arrows, and the text says so', async () => {
  for (const [states, words] of [[climate('heat', 'idle'), /The heat pump is resting/], [climate('unavailable'), /It is not known whether the heat pump is working/]]) {
    const { g, text, mesh, arrows } = await drawn(show, HOLE, states); assert.equal(arrows, 0); assert.deepEqual(speeds(mesh), new Set([0])); g.frame(FAKE); assert.equal(g.mat.uniforms.flow.value, 0); assert.match(text, words); g.stop();
  }
});
test('reduced motion: the arrows are there and nothing moves; otherwise the dots rest after half a minute', async () => {
  const still = await drawn(show, HOLE, climate('heat', 'heating'), { more: { _withoutMotion: () => true } }), n = still.k.drawn; still.g.frame(FAKE); await new Promise((ok) => setTimeout(ok, 70));
  assert.equal(still.g.mat.uniforms.flow.value, 0); assert.equal(still.k.drawn, n); assert.ok(still.arrows > 5); still.g.stop();
  const x = await drawn(show, HOLE, climate('heat', 'heating')); x.g.start -= 31000; x.g.frame(FAKE); assert.equal(x.g.mat.uniforms.flow.value, 0); assert.ok(x.arrows > 5); x.g.stop();
});
test('no choice, a flat, a home without a drawn plot: nothing is drawn and the choice is not offered', async () => {
  const M = (k, u) => ({ k, draft: u, notify() {}, draw() {} });
  const none = card(show, { fm_pump01: thing(PUMP) }); let g = new G.GroundHeat(none); await wait(); assert.equal(g.update(none._hass, null), ''); assert.equal(shown(none._scen).length, 0); assert.match(G.html(M(none), thing(PUMP)), /Nothing is drawn under the ground until you choose/);
  for (const data of [flat, { ...show, plotBoundary: undefined }]) { const u = thing(PUMP, { ground: HOLE }), k = card(data, { fm_pump01: u }); g = new G.GroundHeat(k); await wait(); assert.equal(g.update(k._hass, null), ''); assert.equal(shown(k._scen).length, 0); assert.equal(G.html(M(k, u), u), ''); }
  const k = card(show, { fm_pump01: thing(PUMP, { ground: { ...LOOP, x: 4, z: 0 } }) }); g = new G.GroundHeat(k); await wait(); assert.match(g.update(k._hass, null), /There is no room for the loop under the grass, so it is not drawn/); assert.equal(shown(k._scen).length, 0);
});

test('the layer: off is no new draw call and no new file, on is two, and off again takes everything away', async () => {
  const k = card(show, { fm_pump01: thing(PUMP, { ground: HOLE, ent: 'climate.pump' }) }, FLOORS), o = { k, heating: null, n: 0, update() { this.n++; this.text = V.showGround(this, k._hass, this.on); } }; k._hass = { config: {}, ...climate('heat', 'heating') };
  const calls = counter(k._scen);
  assert.equal(V.showGround(o, k._hass, false), ''); assert.equal(o.groundLib, undefined); assert.equal(calls(), 0);
  o.on = true; assert.equal(V.showGround(o, k._hass, true), ''); await o.groundLoad; await wait(); assert.match(o.text, /Heat goes up/); assert.equal(calls(), 2, 'the pipes and the sign');
  o.on = false; assert.equal(V.showGround(o, k._hass, false), ''); assert.equal(calls(), 0); assert.equal(k._scen.children.length, 0);
  k._fmStorage = { fm_pump01: thing(PUMP) }; o.on = true; assert.equal(V.showGround(o, k._hass, true), ''); assert.equal(calls(), 0);
});
/* The renderer of the card counts the draw calls itself; only the graphics card behind it is not there. */
function counter(scene) {
  const names = {}, gl = new Proxy({}, { get(_, n) {
    if (n === 'getParameter') return (p) => (p === names.VERSION ? 'WebGL 2.0' : p === names.SHADING_LANGUAGE_VERSION ? 'WebGL GLSL ES 3.00' : p === names.SCISSOR_BOX || p === names.VIEWPORT ? [0, 0, 800, 600] : 16);
    if (n === 'getContextAttributes') return () => ({ alpha: false, antialias: false }); if (n === 'getShaderPrecisionFormat') return () => ({ precision: 23 }); if (n === 'getExtension') return () => null; if (n === 'getSupportedExtensions') return () => [];
    if (n === 'getProgramParameter') return (_p, q) => (q === names.ACTIVE_UNIFORMS || q === names.ACTIVE_ATTRIBUTES ? 0 : true); if (n === 'getProgramInfoLog' || n === 'getShaderInfoLog') return () => ''; if (n === 'getShaderParameter') return () => true; if (/^(create|fence)/.test(n)) return () => ({}); if (n === 'getAttribLocation') return () => 0; if (n === 'checkFramebufferStatus') return () => names.FRAMEBUFFER_COMPLETE;
    if (/^[A-Z][A-Z0-9_]*$/.test(n)) return (names[n] ??= 1000 + Object.keys(names).length); return () => null;
  } });
  const canvas = { width: 800, height: 600, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl }, r = new THREE.WebGLRenderer({ canvas, context: gl }), cam = new THREE.PerspectiveCamera(60, 4 / 3, 0.1, 500); r.setSize(800, 600, false); cam.position.set(10, 25, 30); cam.lookAt(8, 0, 0); cam.updateMatrixWorld();
  return () => { r.info.autoReset = false; r.info.reset(); r.render(scene, cam); return r.info.render.calls; };
}

test('the box of the pump: a choice, its figures, the place, and only when there is a plot', () => {
  const said = [], u = thing(PUMP), k = card(show, {}, {}, { _finAimDir: () => ({ x: 0, z: -1 }), _groundPoint: () => k.at }), M = { k, draft: u, draw() { G.preview(M); }, notify: (t) => said.push(t) }, put = (f, value, done = true) => G.changed(M, f, { value }, done), tap = (a, v) => G.click(M, a, { dataset: { v } });
  put('ghkind', 'borehole'); assert.deepEqual(u.ground, { kind: 'borehole', count: 1 }); put('ghcount', '3'); put('ghdepth', '180'); assert.deepEqual(u.ground, { kind: 'borehole', count: 3, depth: 180 }); put('ghdepth', '7'); assert.equal(u.ground.depth, 180); assert.match(said.at(-1), /from 10 to 500/);
  put('ghdepth', ''); assert.equal('depth' in u.ground, false); assert.equal(shown(k._scen).length, 2, 'it is shown while it is edited'); assert.equal(M.gh.mesh.geometry.userData.arrows, 0);
  let html = G.html(M, u); assert.match(html, /aria-pressed="false"/); for (const x of html.match(/<button[^>]*data-v[^>]*>/g)) assert.match(x, /aria-label="Move /); assert.doesNotMatch(html, /ghauto/);
  tap('ghmove', '1,0'); assert.equal(validGround(u.ground), true); assert.equal(u.ground.z, -6.1); assert.match(G.html(M, u), /ghauto/);
  tap('ghpick'); k.at = { x: 3, z: 0 }; assert.equal(G.press(M, {}), true); assert.equal(u.ground.z, -6.1, 'not under the house'); assert.match(said.at(-1), /not under the house/); k.at = { x: 0, z: 9 }; G.press(M, {}); assert.deepEqual([u.ground.x, u.ground.z], [0, 9]); assert.equal(G.press(M, {}), false, 'one press');
  tap('ghauto'); assert.equal('x' in u.ground, false);
  put('ghkind', 'loop'); put('ghlength', '400'); assert.deepEqual(u.ground, { kind: 'loop', length: 400 }); const before = G.layout(k, u).loop; let moved = 0; for (const v of ['1,0', '-1,0', '0,1', '0,-1']) { delete u.ground.x; delete u.ground.z; tap('ghmove', v); if (u.ground.x != null && String(G.layout(k, u).loop) !== String(before)) moved++; } assert.ok(moved >= 1);
  assert.equal(validGround(u.ground), true); put('ghkind', ''); assert.equal('ground' in u, false); assert.equal(shown(k._scen).length, 0); assert.equal(M.gh, null);
});

test('the rooms with underfloor heating are those of the heat balance', async () => {
  const { heatFor } = await import(W + 'fn/heat.js'), room = [{ id: 'a', heat: 'floor' }, { id: 'b', heat: 'element' }, { id: 'c' }, { id: 'd', heat: 'floor' }], saved = { heat: { b: 'floor', d: 'none' } };
  assert.deepEqual(V.floorRooms(room, saved).map((r) => r.id), ['a', 'b']);
  for (const r of room) assert.equal(heatFor({ _room: room }, saved, r.id, { [r.id]: {} }) === 'floor', V.floorRooms(room, saved).includes(r), r.id);
});

test('Furnish: the choice is a change, it is written with the pump, and a copy of the pump does not take it along', async () => {
  const { default: furnish } = await import(W + 'fn/furnish-module.js'), store = { fm_pump01: thing(PUMP) }, u = { id: 'fm_pump01', fresh: false, link: '', ...JSON.parse(JSON.stringify(store.fm_pump01)) }, k = card(show, store, {}, { shadowRoot: {}, _name: (x) => x, _itemsName: (x) => x });
  const M = Object.assign(Object.create(furnish), { k, draft: u, including: [], said: [], notify(t) { this.said.push(t); }, draw() {}, withEntries: () => ({ follow: [], before: {} }), takeAlong() {}, withWrite() {}, withDone() {}, withText: () => "", saveStart() {}, undoBars(_, before) { this.before = before; }, async rebuild() {}, async write(f) { f(store); }, clearRatio() {} });
  assert.equal(M.modified(), false); u.ground = { ...HOLE, count: 2 }; assert.equal(M.modified(), true);
  M.copy(); assert.equal('ground' in M.clipboard, false);
  M.draft = u; await M.save(); assert.deepEqual(kit.normLayer(JSON.parse(JSON.stringify(store))).fm_pump01.ground, { ...HOLE, count: 2 }, M.said.join(' ')); assert.equal('ground' in M.before.fm_pump01, false, 'Undo gives back a pump without a choice');
  M.draft = { id: 'fm_pump01', fresh: false, link: '', ...JSON.parse(JSON.stringify(store.fm_pump01)) }; assert.equal(M.modified(), false); delete M.draft.ground; assert.equal(M.modified(), true); await M.save(); assert.equal('ground' in store.fm_pump01, false);
});
