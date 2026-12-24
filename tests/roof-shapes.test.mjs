/* The roof of a drawn home: the chosen colour is on every shape of roof, and nothing that belongs to the roof is left in the air when a floor is seen from inside. */
import test from 'node:test';
import assert from 'node:assert/strict';

const elements = {};
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/');
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get: (n) => elements[n], define: (n, t) => { elements[n] = t; } };
const W = '../custom_components/windowlit/www/windowlit/', THREE = await import(W + 'three.module.min.js');
const { buildHouseEverything } = await import(W + 'fn/planbuild.js'), { textureName } = await import(W + 'fn/material-names.js'), { default: Storeys } = await import(W + 'fn/floors.js');
await import(W + 'windowlit-card.js'); const Card = elements['windowlit-card'];

const COLOUR = '#7a2f2a', OTHER = '#2f5d3a';
/* A building of w x d metres with its lowest left corner at x, 0, and one room on every floor. */
const building = (id, x, w, d, storeys, roof, more = {}) => ({
  body: { id, storeys, ceilHeight: 2.4, roof, ...more },
  walls: Array.from({ length: storeys }, (_, storey) => [[[x, 0], [x + w, 0]], [[x + w, 0], [x + w, d]], [[x + w, d], [x, d]], [[x, d], [x, 0]]].map(([a, b], i) => ({ id: `${id}w${storey}${i}`, a, b, t: 0.2, storey, body: id }))).flat(),
  rooms: Array.from({ length: storeys }, (_, storey) => ({ id: `${id}r${storey}`, nameLabel: `Room ${id} ${storey}`, p: [[x, 0], [x + w, 0], [x + w, d], [x, d]], storey, body: id })),
});
const home = (...b) => buildHouseEverything({ v: 1, use: true, ceilHeight: 2.4, building: { type: 'villa' }, wallList: b.flatMap((q) => q.walls), room: b.flatMap((q) => q.rooms), openings: [], bodyList: b.map((q) => q.body), roof: b[0].body.roof.form });
/* A gable roof that is drawn as panels: two sides and the two gables. */
const PANELS = [
  { corners: [[0, 2.4, 0], [10, 2.4, 0], [10, 4, 4], [0, 4, 4]], offset: [0, -0.18, 0] }, { corners: [[0, 2.4, 8], [10, 2.4, 8], [10, 4, 4], [0, 4, 4]], offset: [0, -0.18, 0] },
  { corners: [[0, 2.4, 0], [0, 2.4, 8], [0, 3.8, 4]], offset: [0.2, 0, 0], wall: true }, { corners: [[10, 2.4, 0], [10, 2.4, 8], [10, 3.8, 4]], offset: [-0.2, 0, 0], wall: true }];
const SHAPES = {
  gable: { form: 'gableRoof', slope: 27, ridge: 'x', eaves: 0.4 }, 'one slope': { form: 'monoPitch', slope: 12, slopeDir: 0, eaves: 0.3 }, hip: { form: 'hipRoof', slope: 30, ridge: 'x', eaves: 0.4 },
  flat: { form: 'flat' }, 'gable in panels': { form: 'gableRoof', slope: 22, ridge: 'x', eaves: 0, panels: PANELS }, 'flat in panels': { form: 'flat', panels: [{ corners: [[0, 2.4, 0], [10, 2.4, 0], [10, 2.4, 8], [0, 2.4, 8]], offset: [0, 0.2, 0] }] },
};
const isRoof = (n) => /^(tak|roof)_/.test(n) && !/gavel/.test(n), isGable = (n) => /^gable_|^tak_gavel_/.test(n);
const colours = (d, wanted) => d.object.filter((o) => d.groups.roof.includes(o.n) && wanted(o.n)).flatMap((o) => o.d.map((q) => d.material[q.m]?.c));

test('the colour that is chosen for a building is on its roof, whatever shape it has, and the gables keep the colour of the wall', async () => {
  for (const [name, roof] of Object.entries(SHAPES)) {
    const plain = await home(building('k1', 0, 10, 8, 1, roof)), d = await home(building('k1', 0, 10, 8, 1, { ...roof, colour: COLOUR })), wall = plain.material.wall.c;
    const seen = colours(d, isRoof); assert.ok(seen.length, name + ': there is a roof'); assert.deepEqual([...new Set(seen)], [COLOUR], name);
    assert.deepEqual([...new Set(colours(plain, isRoof))], [plain.material.roof.c], name + ': without a colour it is as before');
    const gables = colours(d, isGable); assert.equal(gables.length > 0, /gable|one slope/.test(name), name); for (const c of gables) assert.equal(c, wall, name);
    for (const o of d.object) for (const q of o.d) if (d.material[q.m]?.c === COLOUR) assert.equal(textureName(q.m), 'roof', name + ': it still looks like a roof');
    const shape = (h) => JSON.stringify(h.object.map((o) => [o.n, o.d.map(({ p, i }) => [p, i])])); assert.equal(shape(d), shape(plain), name + ': only the colour is new');
  }
});
test('every building has its own colour, also on a lower floor that sticks out, and a chimney keeps its own', async () => {
  const chimney = { parts: [{ id: 'p1', type: 'chimney', x: 13, z: 4, b: 0.6, d: 0.6 }] };
  const house = building('k1', 0, 10, 8, 2, { ...SHAPES.gable, colour: COLOUR }); house.rooms.push({ id: 'k1out', nameLabel: 'Out', p: [[0, 8], [10, 8], [10, 11], [0, 11]], storey: 0, body: 'k1' });
  const d = await home(house, building('k2', 10.5, 5, 8, 1, { form: 'flat', colour: OTHER, ...chimney }), building('k3', 16, 5, 8, 1, { form: 'flat' }));
  const of = (n) => d.object.filter((o) => o.n.startsWith(n)).flatMap((o) => o.d.map((q) => d.material[q.m].c));
  assert.deepEqual([...new Set(of('tak_sadel_k1'))], [COLOUR]); assert.deepEqual(of('tak_k1out'), [COLOUR]); assert.deepEqual(of('tak_k2r0'), [OTHER]); assert.deepEqual(of('tak_k3r0'), [d.material.roof.c]); assert.deepEqual(of('chimney_k2'), ['#8a4b3a']);
});

/* The house as the card builds it, up to where the ground and the lamps are added, with the floors to choose from. */
function floors(d) {
  const k = Object.create(Card.prototype), stop = new Error('built');
  Object.assign(k, { _data: d, _level: { shadows: false }, _e: 0, _roofMat: [], _displayMode: 0 });
  Object.defineProperties(k, Object.fromEntries(['_neighbourVision', '_poleVision', '_drawNow', '_message'].map((n) => [n, { value: n === '_neighbourVision' ? () => { throw stop; } : () => {} }])));
  assert.throws(() => k._buildScen(d), (e) => e === stop);
  k._scen ||= new THREE.Scene(); k._withoutMotion = () => true; k._assignDisplayMode = (m) => { k._displayMode = m; k._e = m; k._applyE(); };
  const s = Object.assign(Object.create(Storeys.prototype), { k, selected: -1, relocated: [], html_: '', clip: { update() {} }, update() {} });
  const seen = () => Object.entries(k._meshPerName).filter(([, l]) => l.some((m) => { for (let o = m; o; o = o.parent) if (!o.visible) return false; return true; })).map(([n]) => n);
  return { s, seen };
}
const PARTS = (x, z) => [{ id: 'p1', type: 'chimney', x, z: z - 1.5, b: 0.6, d: 0.6 }, { id: 'p2', type: 'skylight', x: x + 1, z: z + 1.5, b: 0.8, d: 1.2 }, { id: 'p3', type: 'dormer', x: x - 1.5, z: z + 2, b: 1.5, d: 1.2 }];
test('no chimney, roof window, dormer or panel is left in the air when a floor is seen from inside', async () => {
  const low = [[10.5, 2.4, 0], [16.5, 2.4, 0], [16.5, 3.2, 8], [10.5, 3.2, 8]];
  const homes = {
    'a lower building beside it': [building('k1', 0, 10, 8, 2, { ...SHAPES.gable, parts: PARTS(5, 4) }), building('k2', 10.5, 6, 8, 1, { ...SHAPES.gable, parts: PARTS(13.5, 4) })],
    'a flat garage with a chimney': [building('k1', 0, 10, 8, 2, SHAPES.hip), building('k2', 10.5, 6, 8, 1, { form: 'flat', parts: PARTS(13.5, 4).slice(0, 2) })],
    'panels beside it': [building('k1', 0, 10, 8, 2, SHAPES.gable), building('k2', 10.5, 6, 8, 1, { form: 'monoPitch', slope: 6, eaves: 0, panels: [{ corners: low, offset: [0, -0.18, 0] }, { corners: [[10.5, 2.2, 0], [10.5, 2.2, 8], [10.5, 3, 8]], offset: [0.2, 0, 0], wall: true }] })],
    'three floors': [building('k1', 0, 10, 8, 3, { ...SHAPES['one slope'], parts: PARTS(5, 4) }), building('k2', 10.5, 6, 8, 2, { ...SHAPES.hip, parts: PARTS(13.5, 4) })],
  };
  for (const [name, list] of Object.entries(homes)) {
    const d = await home(...list), { s, seen } = floors(d), top = Math.max(...list.map((b) => b.body.storeys)) - 1, all = seen(), OF_ROOF = /^(tak|roof|gable|chimney|skylight|dormer)_/;
    assert.ok(all.some((n) => OF_ROOF.test(n)), name + ': the whole house has its roof');
    for (let i = 0; i <= top; i++) {
      s.choose(i); const now = seen(); assert.deepEqual(now.filter((n) => OF_ROOF.test(n)), [], `${name}, floor ${i}`);
      for (let v = 1; v <= i; v++) assert.ok(now.includes(`golv_k1r${v}`) && now.includes(`vagg_k1w${v}0`), `${name}: floor ${v} is there when floor ${i} is chosen`);
      s.choose(-1); s.k._assignDisplayMode(0); assert.deepEqual(seen().sort(), all.slice().sort(), name + ': everything comes back');
    }
  }
});
