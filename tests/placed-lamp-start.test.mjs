import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFile } from 'node:fs/promises';
import { FN, SHAPES, WHOLE } from './lamp-catalogue-shapes.mjs';

/* A lamp somebody has placed has its right shape already when the home is drawn. Each copy of the card starts without anything fetched. */
globalThis.self = globalThis;
registerHooks({ resolve(name, context, next) {
  const found = next(name, context), copy = /\?copy=\w+$/.exec(context.parentURL || '');
  return copy && found.url.startsWith(FN.href) && !found.url.includes('?') ? { ...found, url: found.url + copy[0] } : found;
} });
let fetched = [], missing = [];
globalThis.fetch = async (url) => {
  const name = new URL(url).pathname.split('/').pop(); fetched.push(name);
  return missing.includes(name) ? { ok: false, status: 404 } : { ok: true, json: async () => JSON.parse(await readFile(new URL(name, FN), 'utf8')) };
};
const card = async (copy) => { fetched = []; return { ...(await import(new URL('kit.js?copy=' + copy, FN))), ...(await import(new URL('lamp-build.js?copy=' + copy, FN))) }; };
const home = (type, nr, m) => ({ fm_lamp1: { type, nameLabel: 'Lamp', x: 1, y: 1, z: 1, aimDir: 0, m, f: ['#efeadb', '#1b1c1e'], ...(nr ? { nr } : {}) } });
const Y = home('lm_panel', 'H6065', [125.7, 5, 72]);   // seven panels shaped like a Y
const points = (kit, layer) => kit.layerOn({ object: [], material: {} }, layer).d.object[0].d.flatMap((part) => part.p);

test('a placed lamp with a number in the catalogue is drawn in its own shape from the start, with only the small file', async () => {
  const early = points(await card('early'), Y), kit = await card('start'); await kit.templates(Y); assert.deepEqual(fetched, [SHAPES]);
  const whole = await card('whole'); await (await import(new URL('lamp-models.js?copy=whole', FN))).loadCatalog();
  assert.deepEqual(points(kit, Y), points(whole, Y)); assert.notDeepEqual(points(kit, Y), early, 'without the file it was the basic shape');
  await kit.templates(Y); assert.deepEqual(fetched, [WHOLE], 'the small file is fetched once');
});

test('a home that draws its own things gets the right lamp too', async () => {
  const { buildItems } = await import(new URL('planbygge-items.js?copy=drawn', FN)), kit = await card('drawn'), d = { room: [], object: [], lamps: [], material: {}, hooks: { lampObject: {} }, ceilHeight: 2.5 };
  assert.equal(await buildItems(d, { items: Y }), 1); assert.deepEqual(fetched, [SHAPES]); assert.deepEqual(d.object[0].d.flatMap((part) => part.p), points(kit, Y));
});

test('nothing is fetched when no placed lamp needs it', async () => {
  const kit = await card('none');
  for (const layer of [undefined, {}, home('lm_panel', '', [30, 30, 5]), home('lm_lightBulb', 'LWA001', [6, 6, 11]), { fm_sofa1: { type: 'sofa', nr: 'H6065' }, fm_gone1: null }]) await kit.templates(layer);
  assert.deepEqual(fetched, []);
});

test('the home is drawn also when the files are missing, with the basic shape as before', async () => {
  const kit = await card('missing'); missing = [SHAPES, WHOLE];
  await kit.templates(Y); assert.deepEqual(fetched, [SHAPES, WHOLE]); assert.ok(points(kit, Y).length);
  missing = []; await kit.templates(Y); assert.ok(fetched.length > 2); assert.deepEqual(points(kit, Y), points(await card('start'), Y), 'the next try gets it');
});
