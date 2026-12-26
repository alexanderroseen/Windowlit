import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

/* What the card itself fetches for the furniture of a home, for somebody who only looks. */
globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), fetched = [];
const packed = existsSync(new URL('../pack/load.js', base)), PACK = new URL('../pack/', base).href;   // a release with few files: the parts lie together in packs
registerHooks({ load(url, context, next) { for (const at of [base.href, PACK]) if (url.startsWith(at)) fetched.push(url.slice(at.length).split('?')[0]); return next(url, context); } });
globalThis.fetch = async (url) => { fetched.push(String(url).split('/').pop()); return { ok: true, json: async () => JSON.parse(await readFile(url, 'utf8')) }; };
const read = async (path) => JSON.parse(await readFile(new URL(path, base), 'utf8')), fresh = (name) => import(new URL('kit.js?' + name, base));
const { types: rows } = await read('catalog.json');
const layer = (...list) => Object.fromEntries(list.map((type, k) => ['fm_look' + k, { type, nameLabel: type, x: k, y: 0, z: 0, aimDir: 0, m: rows[type].m, f: rows[type].f }]));
const parts = () => fetched.filter((name) => /^home-templates|catalog/.test(name)).sort();

/* These have to be first: a module is fetched only once. */
test('a home with only common furniture fetches no part of the catalogue', async () => {
  const kit = await fresh('common'); fetched.length = 0;
  const home = layer('sofa', 'bed', 'kitchenRow'); await kit.templates(home);
  assert.deepEqual(parts(), []); assert.equal(kit.layerOn({ object: [], material: {} }, home).d.object.length, 3);
});
test('the studio among the example homes is built without the catalogue', async () => {
  const { buildItems } = await import(new URL('planbygge-items.js', base)), plan = await read('../demo_homes/studio-stairs.json'), d = { room: [], object: [], lamps: [], material: {}, hooks: { lampObject: {} }, ceilHeight: 2.5 };
  fetched.length = 0; assert.equal(await buildItems(d, plan), Object.keys(plan.items).length); assert.deepEqual(parts(), []);
});
test('the outdoor things of a drawn home come from their own part', async () => {
  const { loadYard, buildYard, normYard } = await import(new URL('planbygge-yard.js', base)); fetched.length = 0;
  const spec = await loadYard(), built = []; assert.equal(Object.keys(spec.forms).length, 16); assert.deepEqual(parts(), packed ? ['catalogue-garden.js', 'catalogue.js'] : ['home-templates-yard.js']);
  buildYard(spec, normYard([{ kind: 'mailbox', x: 0, z: 0 }]), { m: (p) => p, mark: 0, H: () => 0, newItem: (name, mat, faces) => built.push(...faces) }); assert.ok(built.length);
});
test('three pieces of furniture fetch three parts and not the catalogue, and all three are drawn', async () => {
  const kit = await fresh('three'), home = layer('mirrorCabinet', 'nightstand', 'ribbedDoorMat'); fetched.length = 0;
  await kit.templates(home); assert.deepEqual(parts(), packed ? ['catalogue.js'] : ['home-templates-base.js', 'home-templates-bathroom.js', 'home-templates-simple.js', 'home-templates-textiles.js']);
  assert.equal(kit.layerOn({ object: [], material: {} }, home).d.object.length, 3);
});
test('every type looks the same with only its own part as with the whole catalogue', async () => {
  const { partOf } = await import(new URL('home-templates-parts.js', base));   // packed, a copy of the code is large: one for each part and not for each type
  const whole = await fresh('whole'); await whole.types(read); fetched.length = 0;
  for (const [type, row] of Object.entries(rows)) {
    const kit = await fresh('only-' + (packed ? partOf.get(type) || 'none' : type)), draw = (k, ent) => k.buildObject('fm_test', { type, m: row.m, f: row.f, x: 0, y: 0, z: 0, aimDir: 0, ent }, 2.5, null, row.seasons && { month: 7 });
    await kit.templates({ fm_test: { type } });
    for (const ent of [undefined, [].concat(row.linking || (row.group === 'Lighting' ? 'light' : 'switch'))[0] + '.test']) assert.deepEqual(draw(kit, ent), draw(whole, ent), type);
    assert.deepEqual(kit.TYPES[type].linking, whole.TYPES[type].linking, type); assert.equal(!!kit.TYPES[type].seasons, !!row.seasons, type);
  }
  assert.ok(!fetched.includes('catalog.json'));
});
test('a linked wardrobe, car or television wall is shown to somebody who only looks', async () => {
  for (const type of ['wardrobe', 'car', 'tvWall', 'grill', 'floorLamp']) {
    const kit = await fresh('linked-' + type), home = layer(type); home.fm_look0.ent = [].concat(rows[type].linking || 'light')[0] + '.test';
    await kit.templates(home); assert.equal(kit.layerOn({ object: [], material: {}, hooks: {} }, home).d.object.length, 1, type);
  }
});
test('the catalogue has the same order and all names, whatever the home fetched first', async () => {
  const [plain, late] = await Promise.all([fresh('plain'), fresh('late')]);
  await late.templates(layer('suvCar', 'monstera', 'yardSpa')); assert.ok(late.TYPES.suvCar); assert.equal(late.TYPES.suvCar.nameLabel, undefined);
  await Promise.all([plain.types(read), late.types(read), late.templates(layer('gasMeter'))]);
  assert.deepEqual(Object.keys(late.TYPES), Object.keys(plain.TYPES)); for (const type in rows) assert.equal(late.TYPES[type].nameLabel, rows[type].nameLabel);
});
