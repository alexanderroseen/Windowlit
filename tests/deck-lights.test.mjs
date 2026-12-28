/* Lamps for a deck, a step, a path and a garden: they are found by their everyday names, lie on the deck wherever it is, shine from their own glass, and a row of them costs one draw call for its glass. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { THREE, TYPES, drawn, lampHome } from './lamp-home.mjs';

const W = '../custom_components/windowlit/www/windowlit/', json = (f) => JSON.parse(readFileSync(new URL(W + f, import.meta.url), 'utf8'));
const { makeFinder } = await import(W + 'fn/catalogue-search.js'), { collect } = await import(W + 'fn/merged-meshes.js'), kit = await import(W + 'fn/kit.js'), place = (await import(W + 'fn/furnish-module.js')).default;
const FOUR = ['deckLight', 'deckEdgeLight', 'stepLight', 'groundSpotlight', 'bollardLight'], P = [[0, 0], [6, 0], [6, 6], [0, 6]];
const plan = (deck = []) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 1, building: { type: 'villa' }, openings: [], roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: P.map((a, i) => ({ id: 'w' + i, a, b: P[(i + 1) % 4], t: 0.2, storey: 0 })),
  room: [{ id: 'den', nameLabel: 'Den', p: P, storey: 0 }], plot: { p: [[-10, -10], [16, -10], [16, 16], [-10, 16]] }, deck });

test('the everyday names of outdoor lamps find the lamp and not a guess', () => {
  const c = json('fn/catalog.json'), find = makeFinder(c.types, c.shelves);
  for (const [id, words] of Object.entries({ deckLight: 'deck light|decking light|recessed deck light|däcksljus|trallbelysning|altanbelysning', deckEdgeLight: 'deck edge light|deck fascia light|deck side light|trallkantsljus', stepLight: 'step light|stair light|trappbelysning|trappljus', groundSpotlight: 'garden spotlight|ground spotlight|pond light|solar light|markspot|trädgårdsspot|solcellslampa', bollardLight: 'path light|bollard light|pollare|pollarlampa|stolplampa' }))
    for (const w of words.split('|')) { const r = find(w); assert.ok(!r.near && r.hits[0] === id, `${w}: ${r.near ? 'a guess, ' : ''}${r.hits.slice(0, 3)}`); }
  for (const [w, id] of [['stair lift', 'stairLift'], ['trapphiss', 'stairLift'], ['stolplykta', 'postLantern'], ['julgran', 'christmasTree'], ['ljuslist', 'lightBar']]) assert.ok(find(w).hits[0].startsWith(id), `${w} is still ${id}`);
});
/* The surfaces a thing can stand on, as the browser has them. */
const surfaces = (k) => { for (const o of k._data.object) if (/^(dack_|ground_plot)/.test(o.n) && !k._pickGoal.some((m) => m.name === o.n)) for (const part of o.d) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(part.p.map((v) => v / 100), 3)); g.setIndex([...part.i]); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })); m.name = o.n; k._scen.add(m); k._pickGoal.push(m); } k._scen.updateMatrixWorld(true); };
test('a lamp in the deck lies on its boards, however high the deck is, and on the ground beside it', async () => {
  for (const h of [0.05, 0.3, 0.8, 1.6]) {
    const d = await drawn(plan([{ id: 'd1', p: [[0, 6.2], [6, 6.2], [6, 9], [0, 9]], h, railing: 'none' }])), k = await lampHome(d); surfaces(k);
    const [ox, oz] = [d.room[0].box[0], d.room[0].box[1]], at = (x, z) => Object.assign(Object.create(place), { k, draft: null }).restAt({ id: 'fm_new', type: 'deckLight', x: ox + x, z: oz + z, m: TYPES.deckLight.m }, TYPES.deckLight, false).y, ground = d.mark.level;
    assert.ok(Math.abs(at(3, 8) - ground - h) < 0.006, `a deck of ${h} m: ${at(3, 8) - ground}`); assert.ok(Math.abs(at(3, 12) - ground) < 0.006, 'beside the deck');
  }
});
const { Furnish } = await import(W + 'fn/furnish.js');
test('a lamp for the edge of a deck goes into the nearest edge when it is dragged there: in the middle of the boards, with its glass outwards, never in the corner, on the side of the house or from the lawn', async () => {
  for (const h of [0.05, 0.3, 0.8]) {
    const d = await drawn(plan([{ id: 'd1', p: [[0, 6.2], [6, 6.2], [6, 9], [0, 9]], h, railing: 'none' }])), k = await lampHome(d); surfaces(k);
    const [ox, oz] = d.room[0].box, ground = d.mark.level;
    const drag = (x, z, type = 'deckEdgeLight', near = 0.35) => { const m = Object.assign(Object.create(place), { k, draft: { id: 'fm_new', type, x: ox + x, z: oz + z, y: 0, aimDir: 45, height: 15, m: TYPES[type].m.slice() }, assignUnderlay() {} }), hit = Furnish.prototype.toEdge.call({ k, m }, ox + x, oz + z, near), u = m.draft; return { hit, x: u.x - ox, z: u.z - oz, aim: u.aimDir, y: u.y - ground }; };
    const middle = h - Math.min(h, 0.15) / 2 - 0.03;
    for (const [from, x, z, aim] of [[[3, 8.8], 3, 9.012, 0], [[3, 9.3], 3, 9.012, 0], [[5.8, 7.5], 6.012, 7.5, 90], [[0.1, 7.5], -0.012, 7.5, 270], [[5.99, 9.1], 5.95, 9.012, 0]]) {
      const q = drag(...from); assert.ok(q.hit, `${from} at ${h} m`); assert.ok(Math.abs(q.x - x) < 0.006 && Math.abs(q.z - z) < 0.006, `${from}: ${q.x}, ${q.z}`); assert.equal(q.aim, aim); assert.ok(Math.abs(q.y - Math.max(0, middle)) < 0.006, `${h} m: ${q.y}`);
    }
    assert.equal(drag(3, 6.3).hit, false, 'against the house'); assert.equal(drag(3, 9.6).hit, false, 'out on the lawn'); assert.equal(drag(3, 8.95, 'deckLight').hit, false, 'one that lies on the boards'); assert.equal(drag(3, 9.6, 'deckEdgeLight', 5).hit, true, 'by the button, from further away');
  }
});
test('each lamp shines from its glass: above the boards, under the edge of the step light, in front of the spotlight and under the cap of the bollard', async () => {
  for (const [type, low, high] of [['deckLight', 0.005, 0.015], ['deckEdgeLight', 0.025, 0.035], ['stepLight', 0.065, 0.085], ['groundSpotlight', 0.13, 0.2], ['bollardLight', 0.68, 0.76]]) {
    const { m, f } = TYPES[type], k = await lampHome(await drawn(plan()), { items: { fm_lamp001: { type, nameLabel: type, x: -4, z: 2, y: 0, aimDir: 90, m, f, ent: 'light.garden' } }, states: { 'light.garden': 'on' } }), [[ent, L]] = k._lampFm;
    assert.equal(ent, 'light.garden'); assert.ok(L.c0.y > low && L.c0.y < high, `${type}: ${L.c0.y}`); if (type === 'groundSpotlight') assert.ok(L.c0.x > -4 + 0.015, 'the glass is where it points');
  }
});
/** What is drawn with these things: the meshes that are left when still parts are joined, without the glow round the lamps, and the triangles. */
async function cost(items) {
  const states = { 'light.deck': 'on', 'light.wall': 'on' }, k = await lampHome(await drawn(plan()), { items, states }), lit = new Set(k._lamps.filter((l) => states[l.ent]).map((l) => l.m));
  for (const m of k._pickGoal) { const c = k._data.material[m.material.userData.nameLabel]; if (c) m.material.color.set(c.c); if (lit.has(m.material)) m.material.emissive.setHex(0xffd9a0); }
  const sprites = new Set(); k._scen.traverse((o) => { if (o.isSprite) sprites.add(o); }); collect(k); clearTimeout(k._pSam.t);
  let calls = 0, triangles = 0; k._scen.traverseVisible((o) => { if (!o.isMesh || !o.material.visible || !o.name || !/^(fm_|samlat_)/.test(o.name)) return; calls++; triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return { calls, triangles };
}
test('a row of the same lamp costs one draw call more for its glass, not one for each', async () => {
  const thing = (type, x, ent, more = {}) => ({ type, nameLabel: type, x, z: -4, y: 0, aimDir: 0, m: TYPES[type].m, f: TYPES[type].f, ...(ent ? { ent } : {}), ...more });
  const garden = { fm_table01: thing('plankGardenTable', -2), fm_table02: thing('plankGardenTable', -5) }; await kit.templates(garden); const before = await cost(garden);
  for (const type of FOUR) { const row = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [`fm_lamp00${i}`, thing(type, i - 3, 'light.deck')])), after = await cost({ ...garden, ...row }); assert.ok(after.calls - before.calls <= 1, `${type}: ${before.calls} and then ${after.calls}`); assert.ok((after.triangles - before.triangles) / 7 <= 200, `${type}: ${after.triangles - before.triangles} triangles for seven`); }
});
test('the example homes have a row of lights in the deck: on the boards, inside the edge, one lamp, and on in the evening with the other lights outdoors', () => {
  for (const [id, deckId, n] of [['show-home', 'deck', 7], ['villa-1-storey', 'low', 5]]) {
    const home = json(`demo_homes/${id}.json`), deck = home.deck.find((d) => d.id === deckId), xs = deck.p.map((p) => p[0]), zs = deck.p.map((p) => p[1]), row = home.furniture.filter((f) => f.type === 'deckLight');
    assert.equal(row.length, n, id); assert.equal(new Set(row.map((f) => f.entity)).size, 1); assert.equal(new Set(row.map((f) => f.z)).size, 1);
    for (const f of row) { assert.ok(f.x > Math.min(...xs) + 0.05 && f.x < Math.max(...xs) - 0.05); assert.ok(Math.max(...zs) - f.z > 0.04 && Math.max(...zs) - f.z < 0.2); assert.ok(Math.abs(f.y - (deck.h - 0.45)) < 0.001, `${id}: ${f.y}`); }
    const lamp = home.devices.filter((d) => d[0] === row[0].entity); assert.equal(lamp.length, 1); assert.equal(lamp[0][5], 'on'); assert.match(lamp[0][0], /^light\.demo_outdoor_/);
    for (const s of home.lines.filter((l) => l.ent)) assert.equal(home.devices.find((d) => d[0] === s.ent)[5], 'on', 'with the strings of lights');
  }
});

const { buildBody } = await import(W + 'fn/outdoor-body.js');
const nearFace = (value, expected) => assert.ok(Math.abs(value - expected) < .01, value + ' vs ' + expected);
for (const kind of ['drawn', 'catalogue', 'model']) test(kind + ': reposition an existing light on the exposed upper fascia by drag and by button', async () => {
  const shape = [[0, 6.2], [6, 6.2], [6, 9], [0, 9]];
  const d = await drawn(plan(kind === 'catalogue' ? [] : [{ id: 'upper', p: shape, h: .5, railing: 'none',
    ...(kind === 'drawn' ? { stairs: { edge: 2, pos: 2, width: 2 } } : {}) },
    ...(kind === 'model' ? [{ id: 'step', p: [[0, 9], [6, 9], [6, 9.3], [0, 9.3]], h: .32, railing: 'none' }] : [])]));
  const [ox, oz] = d.room[0].box, x = ox + 3, z = oz + 9, base = d.mark.level;
  if (kind === 'model') {
    delete d.drawn;
    for (const o of d.object.filter(o => o.n.startsWith('dack_'))) {
      o.n = 'dack_outside_' + o.n;
      for (const { p } of o.d) for (let i = 1; i < p.length; i += 3) if (p[i] < (base + .36) * 100 && o.n.endsWith('upper')) p[i] = base * 100;
    }
  }
  if (kind === 'catalogue') d.object.push(kit.buildObject('fm_board', { type: 'plankDeck', x, z: z - 1.5, y: base, m: [400, 300, 50], aimDir: 0 }).o);
  const k = await lampHome(d); surfaces(k);
  const centre = base + .5 - (kind === 'catalogue' ? .028 + .08 : kind === 'model' ? .09 : .075);
  const u = { id: 'fm_old', type: 'deckEdgeLight', fresh: false, x, z, y: 1, height: 100, aimDir: 180, m: [6, 2, 6] };
  const m = Object.assign(Object.create(place), { k, draft: u, assignUnderlay() {}, showRatio() {}, draw() {}, notify() {}, placeText: () => '' });
  const tool = Object.assign(Object.create(Furnish.prototype), { k, m, active: () => true, iImage() {} });
  for (const button of [false, true]) {
    u.z = z + (button ? 1 : .12);
    if (button) tool.againstWall(); else assert.ok(tool.toEdge(x, u.z, .35));
    const lamp = kit.buildObject(u.id, { ...u, ent: 'light.outdoor' }).o;
    const P = lamp.d.flatMap(q => q.p), axis = j => P.filter((_, i) => i % 3 === j).map(v => v / 100);
    nearFace(Math.min(...axis(2)), z);
    nearFace((Math.max(...axis(1)) + Math.min(...axis(1))) / 2, centre);
    assert.equal(u.aimDir, 0);
    assert.ok(lamp.d.filter(q => !q.dark).every(q => q.p.every((v, i) => i % 3 !== 2 || v / 100 > z + .01)));
  }
  const p = [[x, base + .56, z + .02]], pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)));
  const body = buildBody(k, { form0: 'deck', ent: ['light.outdoor'], p, pts });
  const mat = new THREE.Matrix4();
  body.group.children[0].getMatrixAt(0, mat);
  nearFace(mat.elements[14], z); nearFace(mat.elements[13], centre);
  assert.ok(mat.elements[10] > .99);
  nearFace(pts.geometry.attributes.position.getY(0), centre);
  body.relocate(0, x + .2, z - .04);
  nearFace(pts.geometry.attributes.position.getZ(0), z + .009);
  body.away();
});
