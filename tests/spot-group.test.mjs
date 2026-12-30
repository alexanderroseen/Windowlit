/* Several spotlights at once under Furnish: the box, Add and Save, dragging, turning, taking one out and which lamp they are. The furnishing module itself on a card without a browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawn, lampHome, sources, THREE } from './lamp-home.mjs';
const F = '../custom_components/windowlit/www/windowlit/fn/';
const K = await import(F + 'kit.js'), R = await import(F + 'spot-rows.js'), { SpotGroup } = await import(F + 'spot-group.js'), { Block } = await import(F + 'furniture-group.js'), { default: module } = await import(F + 'furnish-module.js'), { inFeetWords, unitOf } = await import(F + 'feet.js');
const near = (a, b, by = 0.03) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const box = (w, d, x = 0, z = 0) => [[x, z], [x + w, z], [x + w, z + d], [x, z + d]];
const plan = (rooms) => ({ v: 1, use: true, ceilHeight: 2.4, storeys: 1, building: { type: 'villa' }, roof: 'flat', bodyList: [{ id: 'k1', storeys: 1, ceilHeight: 2.4, roof: { form: 'flat' } }], wallList: rooms.flatMap((p, i) => p.map((a, j) => ({ id: 'abcd'[i] + j, a, b: p[(j + 1) % p.length], t: 0.2, storey: 0 }))), openings: [], room: rooms.map((p, i) => ({ id: 'r' + i, nameLabel: 'R' + i, p, storey: 0 })) });
/* The card after it has been built with what is saved, and the module on it. Saving builds it again, as in the browser. */
async function card(rooms, items = {}) {
  const base = await drawn(plan(rooms)), at = { undo: [], said: [] };
  const build = async (layer) => {
    const k = await lampHome(base, { items: layer }), m = Object.create(module), nothing = () => {};
    Object.assign(k, { _fmStorage: K.normLayer(layer), _storey: null, _controls: { target: new THREE.Vector3(base.room[0].box[0] + 1, 0, base.room[0].box[1] + 1) }, _cam: new THREE.PerspectiveCamera(), dataset: { design: '2' }, _isLast: () => false, _readStop: () => false, _itemsName: (n) => n, _collisionStart: nothing, _collisionText: () => '', _finShow: nothing, _finStep: () => 0.1, _finAimDir: () => ({ x: 0, z: -1 }), _undoClear: nothing, _undoNote: (a, b, e) => at.undo.push(e), _name: (e) => e, _fmActive: m,
      _others: async (key, change) => { const v = structuredClone(k._fmStorage); change(v); return JSON.parse(JSON.stringify(v)); }, _readOut: async () => ({}), _errors: nothing, _error: (t, e) => { throw e; } });
    k._roomAt = (x, z, y) => k._data.room.find((r) => x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3]) || null; k._objBox = () => new Map();
    Object.assign(m, { k, admin: true, held: new WeakMap(), turnedOn: true, draft: null, concealed: [], catalog: {}, isReady: true, saving: false, notify: (t) => { if (t) at.said.push(t); }, draw: nothing, saveStart() { this.saving = true; }, furnish: { begin: nothing, iImage: nothing, end: nothing, drawBars: nothing, bars: { contains: () => false }, measure: () => ({ x: 0, y1: 0, z: 0, b: 1, d: 1, h: 1, aimDir: 0 }) }, panel: { querySelector: () => null, querySelectorAll: () => [] } });
    m.rebuild = async () => { at.m = k._fmActive = await build(k._fmStorage); }; m.sr = new SpotGroup(m); m.blk = Object.assign(Object.create(Block.prototype), { m, k, itemList: {} }); return m;
  };
  at.m = await build(items); at.layer = () => at.m.k._fmStorage; at.room = base.room; at.spots = () => Object.entries(at.layer()).filter(([, f]) => f.type === 'recessedSpot').map(([id, f]) => ({ id, ...f }));
  at.fresh = (more = {}) => { const [x0, z0, x1, z1] = base.room[0].box; at.m.fresh({ type: 'recessedSpot', x: (x0 + x1) / 2, z: (z0 + z1) / 2, y: 0.04, ...more }); return at.m.draft; };
  at.put = (name, value) => at.m.sr.others({ dataset: { sr: name }, value: String(value) }, true); at.press = (a, v) => at.m.sr.click(a, { dataset: { v } });
  at.good = () => { for (const [id, f] of Object.entries(at.layer())) assert.equal(K.validItems(id, f), true, JSON.stringify(f)); for (const f of at.spots()) assert.ok(base.room.some((r) => R.allowed(R.shapeOf(base, r), [f.x, f.z], 0.07)), `${f.x}, ${f.z}`); };
  return at;
}
const start = async (n, more = {}, rooms = [box(6.2, 4.2)]) => { const c = await card(rooms); const u = c.fresh(more); c.put('count', n); await c.m.save(); c.good(); assert.equal(c.spots().length, n, c.said.at(-1)); return c; };

test('one is still one: nothing is said about a row until somebody asks for more', async () => {
  const c = await card([box(6.2, 4.2)]); c.fresh(); const h = c.m.sr.html(); assert.match(h, /Several at once/); assert.match(h, /A suggestion from the size: \d+/); assert.doesNotMatch(h, /Between them|radio/); await c.m.save(); assert.equal(c.spots().length, 1); assert.equal(c.spots()[0].row, undefined);
  c.m.fresh({ type: 'pendant' }); assert.equal(c.m.sr.html(), '');
});
test('ten are added with one Add, with one undo, and what is chosen is seen before', async () => {
  const c = await card([box(12.2, 1.3)]); c.fresh({ ent: 'light.corridor' }); c.put('count', 10); const h = c.m.sr.html(); assert.equal(h.match(/<circle/g).length, 10); assert.match(h, /10 spotlights, 1\.20 m apart and 0\.60 m from the wall/); for (const t of ['Between them (m)', 'To the wall (m)', 'Between the rows (m)']) assert.ok(h.includes(t), t);
  await c.m.save(); c.good(); assert.equal(c.spots().length, 10); assert.ok(c.spots().every((f) => f.ent === 'light.corridor' && f.row.room === 'r0')); assert.equal(new Set(c.spots().map((f) => f.nameLabel)).size, 10); assert.equal(c.undo.length, 1);
  await c.undo[0].restore(false); assert.equal(c.spots().length, 0);
});
/* The browser says "input" for every key and "change" when the field is left: the fields have to come with the first of them, and the number keeps the focus. */
test('the measures and the lamps come while the number is written, and go when it is one again', async () => {
  const c = await card([box(6.2, 4.2)]); c.fresh(); const parts = { '.srmeasures': { innerHTML: '' }, '.srlamps': { innerHTML: '' }, '.srvisa': { innerHTML: '' } }; c.m.panel = { querySelector: (s) => parts[s] || null, querySelectorAll: () => [] };
  let drawn = 0; c.m.draw = () => { drawn++; }; c.m.sr.html(); const write = (v) => { for (const done of [false, true]) c.m.sr.others({ dataset: { sr: 'count' }, value: v }, done); };
  write('4'); assert.match(parts['.srmeasures'].innerHTML, /data-sr="rows"[\s\S]*data-sr="gap"[\s\S]*data-sr="edge"/); assert.match(parts['.srlamps'].innerHTML, /radiogroup/); assert.match(parts['.srvisa'].innerHTML, /4 spotlights/);
  write('1'); assert.equal(parts['.srmeasures'].innerHTML + parts['.srlamps'].innerHTML, ''); assert.doesNotMatch(parts['.srvisa'].innerHTML, /<svg/); assert.equal(drawn, 0, 'the box is not drawn again under the finger');
});
test('the suggestion is used with one press, and a measure that is no measure is not saved', async () => {
  const c = await card([box(6.2, 4.2)]); c.fresh(); await c.press('srguess'); const n = c.m.sr.now().plan.count; assert.ok(n > 2); c.put('gap', 0.9); c.put('edge', 0.5); assert.equal(c.m.sr.now().plan.gap, undefined, 'one of the two decides');
  c.put('gap', 50); await c.m.save(); assert.equal(c.spots().length, 0); assert.match(c.said.at(-1), /too small or too large/); c.put('gap', ''); c.put('edge', '0,5'); await c.m.save(); c.good(); assert.equal(c.spots().length, n); assert.equal(c.spots()[0].row.edge, 0.5);
});
test('along a wall and along the worktop can be chosen', async () => {
  const c = await card([box(4.2, 3.2)]), r = c.room[0].poly[0]; c.m = await (async () => { c.m.k._fmStorage = { fm_bench001: { type: 'kitchenRow', nameLabel: 'Bench', x: r[0] + 1.8, z: r[1] + 0.42, y: c.room[0].y, aimDir: 0, m: [300, 61, 91], f: ['#eeece6', '#9aa0a6'] } }; await c.m.rebuild(); return c.m; })();
  c.fresh(); c.put('count', 5); assert.match(c.m.sr.html(), /Along wall 1, 4\.00 m[\s\S]*Along worktop 1, 3\.00 m/); c.put('where', c.m.sr.lines.findIndex((l) => l.kind === 'bench')); assert.match(c.m.sr.html(), /From the front edge \(m\)/); assert.match(c.m.sr.html(), /5 spotlights, 0\.60 m apart and 0\.30 m from the ends/);
  await c.m.save(); c.good(); assert.equal(c.spots().length, 5); for (const f of c.spots()) near(f.z - r[1], 0.735);
});
test('a tap on one takes the whole row: it is moved with the arrows, dragged and turned about its middle', async () => {
  const c = await start(4), before = c.spots(), mid = (l) => [l.reduce((s, f) => s + f.x, 0) / l.length, l.reduce((s, f) => s + f.z, 0) / l.length], a = mid(before);
  c.m.openUp(before[2].id); assert.equal(c.m.withIds().length, 3); assert.equal(c.m.modified(), false); c.m.relocate(1, 0); c.m.draft.x += 0.2; c.m.land(true); c.m.showRatio(); await c.m.save(); c.good(); const b = mid(c.spots()); near(b[0] - a[0], 0.2); near(b[1] - a[1], -0.1);
  c.m.openUp(before[0].id); c.m.turn(90); await c.m.save(); c.good(); const t = mid(c.spots()); near(t[0], b[0]); near(t[1], b[1]); assert.ok(c.spots().every((f) => f.aimDir === 90)); assert.equal(c.undo.length, 3);
  const wide = (l, k) => Math.max(...l.map((f) => f[k])) - Math.min(...l.map((f) => f[k])); near(wide(c.spots(), 'z'), wide(before, 'x')); near(wide(c.spots(), 'x'), wide(before, 'z'));
});
test('moved and given another number in one step, and back with one undo', async () => {
  const c = await start(4), before = structuredClone(c.layer()), id = c.spots()[3].id; c.m.openUp(id); c.m.draft.x += 0.3; c.put('count', 6); assert.equal(c.m.modified(), true); await c.m.save(); c.good(); assert.equal(c.spots().length, 6); assert.ok(c.layer()[id]); assert.equal(new Set(c.spots().map((f) => f.row.id)).size, 1);
  await c.undo.at(-1).restore(false); assert.deepEqual(c.layer(), before);
  c.m.openUp(id); c.put('count', 1); await c.m.save(); assert.deepEqual(c.spots().map((f) => f.id), [id], 'the one that is held stays');
});
test('a row that is dragged into the wall comes out of it, and one that is dragged out of the house is not saved', async () => {
  const c = await start(4), before = structuredClone(c.layer()); c.m.openUp(c.spots()[0].id); c.m.draft.x -= 1.45; await c.m.save(); c.good();
  const l = structuredClone(c.layer()); c.m.openUp(c.spots()[0].id); c.m.draft.x -= 30; await c.m.save(); assert.deepEqual(c.layer(), l); assert.match(c.said.at(-1), /outside the room/); assert.notDeepEqual(l, before);
});
test('one is taken out of the row and is moved alone after that', async () => {
  const c = await start(4, { ent: 'light.hall' }), [, one] = c.spots(); c.m.openUp(one.id); await c.press('srloose'); assert.equal(c.layer()[one.id].row, undefined); assert.equal(c.layer()[one.id].ent, 'light.hall'); assert.equal(c.m.draft.id, one.id); assert.deepEqual(c.m.withIds(), []); c.m.cancel();
  c.m.openUp(c.spots().find((f) => f.row).id); assert.equal(c.m.withIds().length, 2); await c.press('srgone'); assert.deepEqual(c.spots().map((f) => f.id), [one.id]);
});
test('one lamp for all, one for each and back: nothing is lost, and the light follows', async () => {
  const c = await start(4, { ent: 'light.dimmer' }), ids = c.spots().sort((a, b) => a.row.nr - b.row.nr).map((f) => f.id), ents = () => ids.map((id) => c.layer()[id].ent), lit = () => new Set(sources(c.m.k).map((s) => s.ent)).size; assert.equal(lit(), 1);
  c.m.openUp(ids[0]); c.put('link', 'each'); assert.equal(c.m.draft.ent, 'light.dimmer'); c.m.draft.ent = 'light.a'; await c.m.save(); assert.deepEqual(ents(), ['light.a', 'light.dimmer', 'light.dimmer', 'light.dimmer']);
  for (const [i, e] of [[1, 'light.b'], [2, 'light.c'], [3, 'light.d']]) { c.m.openUp(ids[i]); c.m.draft.ent = e; await c.m.save(); } const each = ents(); assert.deepEqual(each, ['light.a', 'light.b', 'light.c', 'light.d']); assert.equal(lit(), 4);
  c.m.openUp(ids[2]); assert.match(c.m.sr.html(), /data-fm="srpick"/); c.put('link', 'one'); assert.equal(c.m.draft.ent, 'light.dimmer'); await c.m.save(); assert.deepEqual(ents(), Array(4).fill('light.dimmer')); c.m.openUp(ids[1]); c.m.draft.ent = 'light.other'; await c.m.save(); assert.deepEqual(ents(), Array(4).fill('light.other'));
  c.m.openUp(ids[3]); c.put('link', 'each'); await c.m.save(); assert.deepEqual(ents(), each);
});
test('size and colour are for the whole row, and a copy of the group is a row of its own', async () => {
  const c = await start(3); c.m.openUp(c.spots()[1].id); c.m.draft.f = ['#111111', '#222222']; await c.m.save(); assert.ok(c.spots().every((f) => f.f[0] === '#111111'));
  c.m.openUp(c.spots()[0].id); await c.m.blk.copy(); assert.equal(c.spots().length, 6); assert.deepEqual(Object.values(Object.groupBy(c.spots(), (f) => f.row.id)).map((l) => l.length), [3, 3]); assert.equal(c.m.withIds().length, 2, 'the copy is held, each lamp once');
});
test('in feet the fields and the sentences are in feet', () => {
  for (const t of ['Between them (m)', 'To the wall (m)', 'Between the rows (m)', 'From the wall (m)', 'From the front edge (m)']) { assert.equal(unitOf(t), 'm'); assert.match(inFeetWords(t), /\(ft\)/); } assert.equal(inFeetWords('10 spotlights, 1.22 m apart and 0.61 m from the wall.'), '10 spotlights, 4′ apart and 2′ from the wall.');
  for (const t of ['Number', 'Rows']) assert.equal(unitOf(t), '');
});
