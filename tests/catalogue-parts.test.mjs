import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

/* The catalogue is divided into parts, so that a home fetches the drawings of the furniture it has and not of everything there is. */
globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url), fetched = []; let offline = '';
const packed = existsSync(new URL('../pack/load.js', base)), PACK = new URL('../pack/', base).href;   // a release with few files: the parts lie together in packs
registerHooks({ load(url, context, next) {
  const name = url.startsWith(base.href) ? url.slice(base.href.length) : url.startsWith(PACK) ? 'pack/' + url.slice(PACK.length) : ''; if (name) fetched.push(name);
  if (offline && name === offline) throw new Error('offline');
  return next(url, context);
} });
const { PARTS, partOf, partsFor, loadPart } = await import(new URL('home-templates-parts.js', base));
const { types } = JSON.parse(await readFile(new URL('catalog.json', base), 'utf8'));

/* This one has to be first: a module is fetched only once. */
test('a home with three pieces of furniture fetches their three parts and nothing else', async () => {
  const home = { fm_a: { type: 'mirrorCabinet' }, fm_b: { type: 'nightstand' }, fm_c: { type: 'ribbedDoorMat' }, fm_d: { type: 'sofa' }, fm_e: { type: 'ribbedDoorMat' }, fm_f: { hidden: true }, fm_g: null };
  assert.deepEqual(partsFor(home), ['bathroom', 'simple', 'textiles']); fetched.length = 0;
  await Promise.all(partsFor(home).map(loadPart));
  if (packed) return assert.deepEqual(fetched.filter((name) => /catalogue|drawing|home-templates/.test(name)), ['pack/catalogue.js'], 'the pack with the common parts, no other part of the catalogue');
  assert.deepEqual([...fetched].sort(), ['former.js', 'home-templates-base.js', 'home-templates-bathroom.js', 'home-templates-simple.js', 'home-templates-textiles.js']);
});
test('what stands in different homes lies in different parts: a socket does not fetch the speakers, nor a car the caravan', () => {
  const of = (...list) => partsFor(Object.fromEntries(list.map((type, k) => ['fm_' + k, { type }])));
  assert.deepEqual(of('wallSocket', 'waterLeakSensor', 'homeBattery'), ['power']); assert.deepEqual(of('soundbar', 'turntable', 'projector', 'projectorScreen'), ['media']); assert.deepEqual(of('dogBed', 'enclosedPrinter', 'sewingMachine'), ['hobby']);
  assert.deepEqual(of('carEstate', 'carport'), ['vehicles']); assert.deepEqual(of('bicycle', 'bikeRack', 'moped'), ['cycles']); assert.deepEqual(of('caravan', 'motorhome', 'boatOnTrailer', 'roofBox'), ['leisure']); assert.deepEqual(of('parcel', 'parcelBox'), ['parcels']);
});
test('a home with only the furniture that is drawn from the start fetches no part', () => {
  assert.deepEqual(partsFor({ fm_a: { type: 'sofa' }, fm_b: { type: 'constructor' }, fm_c: { copyOf: 'chair_1' } }), []); assert.deepEqual(partsFor(null), []);
});
test('a part is fetched once, and a part that failed can be fetched again', async () => {
  fetched.length = 0; await loadPart('bathroom'); assert.deepEqual(fetched, []);
  assert.equal(loadPart('laundry'), loadPart('laundry'));
  const [part, type, file] = packed ? ['gardening', 'gardenGate', 'pack/catalogue-garden.js'] : ['fitness', 'dumbbellStand', 'home-templates-fitness.js'];
  offline = file; await assert.rejects(loadPart(part)); offline = '';
  assert.ok((await loadPart(part)).rows[type]);
});
test('every type lies in one part, and the part has its drawing and the same row as the catalogue', async () => {
  const { loadCatalogue, partErrors, partRows } = await import('./check-catalogue.mjs'), all = await loadCatalogue();
  assert.deepEqual(await partErrors(all), []);
  assert.equal(Object.values(PARTS).join(' ').split(' ').length, partOf.size);
  assert.deepEqual(partRows('loftBed', { loftBed: { nameLabel: 'Loft bed', search: ['bed'], source: ['photo'], m: [1, 2, 3], template: 'loftBed' } }), { loftBed: { m: [1, 2, 3], template: 'loftBed' } });
  const wrong = async (parts, text) => assert.match((await partErrors({ ...all, PARTS: { ...PARTS, ...parts } })).join('\n'), text);
  await wrong({ laundry: PARTS.laundry + ' loftBed' }, /loftBed: is in two parts/);
  await wrong({ furniture: PARTS.furniture.replace('loftBed ', ''), laundry: PARTS.laundry + ' loftBed' }, /loftBed: is in the part laundry, but its group is Furniture\n.*the drawing loftBed is not in fn\/home-templates-laundry/);
  await wrong({ laundry: PARTS.laundry + ' noSuchThing' }, /noSuchThing: is in .* but not in catalog.json/);
});
test('home-templates.js has every drawing of the parts, with exactly the same points', async () => {
  const { homeTemplates } = await import(new URL('home-templates.js', base)), all = homeTemplates(), OLDER = ['garden', 'potted', 'plants', 'mixed', 'yard', 'simple']; let count = 0;   // drawn in files of their own
  for (const part of Object.keys(PARTS).filter((name) => !OLDER.includes(name))) for (const [name, draw] of Object.entries((await loadPart(part)).drawings())) {
    const { m } = Object.values(types).find((row) => row.template === name), size = m.map((v) => v / 100); count++;
    for (const scale of [0.75, 1, 1.3]) assert.deepEqual(draw(...size.map((v) => v * scale), 2.5), all[name](...size.map((v) => v * scale), 2.5), name);
  }
  assert.equal(count, Object.keys(all).length);
});
test('the tools have the same solid as the garden, so that a sofa does not fetch the garden', async () => {
  const [tools, garden] = await Promise.all(['home-templates-base.js', 'garden-templates.js'].map((name) => import(new URL(name, base))));
  const text = (f) => String(f).replaceAll('\r', '').replace(/^function [\w$]+/, 'function');   // in a pack one of them has another name
  assert.equal(text(tools.solid), text(garden.solid));
});
