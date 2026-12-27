/* Custom surfaces: every surface in the list has something to colour in every example home, what is chosen is still there after a reload, and an old choice is read. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.HTMLElement ??= class {}; globalThis.customElements ??= { get() {}, define() {} };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { default: S, norm, typeOf } = await import(new URL('fn/surfaces.js', W)), { buildHouseEverything } = await import(new URL('fn/planbuild.js', W)), { planForm } = await import(new URL('fn/planbuild-format.js', W));

test('the keys that are saved are read as the kinds they are', () => {
  assert.deepEqual(['golv:a', 'vagg:a', 'del:fm_1|wood', 'facade', 'roof'].map(typeOf), ['floor', 'wall', 'part', 'facade', 'roof']);
  const e = { type: 'bib', bib: 'puts', scale: 1, t: '' }, f = { ...e, bib: 'plat' }, keys = (o) => Object.keys(norm({ surfaces: o }).surfaces);
  assert.deepEqual(keys({ 'golv:a': e, 'vagg:a': e, facade: e, roof: f, 'del:fm_1|wood': e, other: e }), ['golv:a', 'vagg:a', 'facade', 'roof', 'del:fm_1|wood']);
  assert.deepEqual(norm({ surfaces: { fasad: e, tak: f } }).surfaces, { facade: e, roof: f }); assert.equal(norm({ surfaces: { fasad: e, facade: f } }).surfaces.facade.bib, 'plat', 'the later choice');
});

test('every floor, every room with walls, the facade and the roof can be coloured, and a wall inside is no facade', async () => {
  for (const name of ['show-home', 'villa-1-storey', 'flat-2-rooms', 'flat-two-levels', 'studio-stairs']) {
    const raw = JSON.parse(await readFile(new URL(`demo_homes/${name}.json`, W), 'utf8')), d = await buildHouseEverything(planForm(raw.plan || raw), {}), room = d.room;
    assert.ok(room.length, name);
    const inside = (x, z, y) => room.filter((r) => x >= r.box[0] && x <= r.box[2] && z >= r.box[1] && z <= r.box[3] && y >= (r.y || 0) - 0.3).sort((a, b) => (b.y || 0) - (a.y || 0))[0] || null;
    const m = Object.assign(Object.create(S), { k: { _data: d, _room: room, _roomAt: inside, _meshPerName: {} }, parentEl: (n) => n }), of = (key) => [...m.triangles(key)].map(([n, l]) => [n, l.length]);
    for (const r of room.filter((x) => x.floor)) assert.ok(of('golv:' + r.id).length, `${name}: the floor of ${r.id}`);
    for (const r of room.filter((x) => x.floor && !x.outdoor)) assert.ok(of('vagg:' + r.id).length, `${name}: the walls of ${r.id}`);
    const facade = of('facade').map(([n]) => n), painted = d.object.filter((o) => o.d.some((q) => /^fasad/.test(q.m))).map((o) => o.n); assert.ok(facade.length, `${name}: the facade`);
    if (painted.length) assert.deepEqual(facade.filter((n) => !painted.includes(n)), [], `${name}: a wall inside`);
    if (d.groups.roof.some((n) => /^tak_(sadel|valm|pulpet|platt)/.test(n))) assert.ok(of('roof').length, `${name}: the roof`);
  }
});

test('a surface goes with its part when the house is opened, and is not left where the part was lifted', async () => {
  const code = await readFile(new URL('fn/surfaces.js', W), 'utf8'); assert.doesNotMatch(code, /matrixWorld\.clone\(\)\.invert/); assert.equal(code.match(/f\.matrix\.clone\(\)\.invert\(\)/g).length, 2);
});
