import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Things that were saved before 2026-12-15 have Swedish kinds. Every one of them is still in the house: a kind nobody knows is left out without a word (normLayer in fn/kit.js).
globalThis.self ??= globalThis; globalThis.window ??= globalThis; globalThis.location ??= new URL('http://localhost/'); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const W = new URL('../custom_components/windowlit/www/windowlit/', import.meta.url), { translateData } = await import(new URL('fn/field-names.js', W)), { asNew, hasOld } = await import(new URL('fn/old-words.js', W)), kit = await import(new URL('fn/kit.js', W));
await kit.types(async (p) => JSON.parse(readFileSync(new URL(p.replace('./', 'fn/'), W), 'utf8')));
// All the catalogue had the day before the change, and the lamp families: what they are called now.
const NOW = { badkar: 'bathtub', barrtrad: 'conifer', bil: 'car', bokhylla: 'bookcase', bordslampa: 'tableLamp', buske: 'shrub', byra: 'dresser', diskmaskin: 'dishwasher', dusch: 'shower', fatolj: 'armchair', garderob: 'wardrobe', gardin: 'curtain', golvlampa: 'floorLamp', grill: 'grill', hack: 'hedge', hallbank: 'hallBench',
  handdukstork: 'towelRail', handfat: 'washbasin', kamin: 'fireplace', klotgrill: 'kettleGrill', koksrad: 'kitchenRow', kyl: 'fridge', lada: 'drawer', lovtrad: 'deciduous', matbord: 'diningTable', matta: 'rug', mikro: 'mikro', pallkrage: 'raisedBed', parasoll: 'parasol', pendel: 'pendant', picknick: 'picnic', plafond: 'ceilingLight',
  plattor: 'tiles', pool: 'pool', rabatt: 'flowerbed', sang: 'bed', skjutgardin: 'slidingPanel', skrivbord: 'desk', soffa: 'sofa', soffbord: 'coffeeTable', solsang: 'sunLounger', sopkarl: 'wasteBin', spabad: 'hotTub', spegel: 'mirror', spis: 'stove', spjalsang: 'crib', staket: 'fence', stol: 'chair', toalett: 'toilet', torktumlare: 'dryer',
  trappa: 'stairs', trappal: 'stairPost', tv: 'tv', tvattmaskin: 'washer', tvbank: 'tvBench', tvvagg: 'tvWall', ugn: 'ugn', vaxt: 'plantItem', vitvara: 'appliance',
  lm_glodlampa: 'lm_lightBulb', lm_spot: 'lm_spot', lm_panel: 'lm_panel', lm_list: 'lm_list', lm_slinga: 'lm_lightString', lm_golvlampa: 'lm_floorLamp', lm_hornlampa: 'lm_cornerLamp', lm_bordslampa: 'lm_tableLamp', lm_skal: 'lm_shell', lm_ljusstang: 'lm_lightBar', lm_vagglampa: 'lm_wallLamp', lm_utelampa: 'lm_outdoorLamp', lm_utespot: 'lm_outdoorSpot', lm_marklampor: 'lm_groundLamps' };
const thing = (typ) => ({ typ, namn: 'Min sak', x: 1, z: 2, y: 0, rikt: 90, m: [60, 60, 100], f: ['#ffffff', '#222222'], ...(typ.startsWith('lm_') ? { nr: 'LCA001', niva: 'kand' } : {}) });

test('every kind of before is read as the same thing of now, and stays in the house', async () => {
  const old = Object.fromEntries(Object.keys(NOW).map((t, i) => [`fm_gammal${i}`, thing(t)])), read = await asNew(old), kept = kit.normLayer(read), wrong = Object.values(read).map((x) => x.type).filter((t, i) => t !== Object.values(NOW)[i]);
  assert.deepEqual(wrong, []); assert.deepEqual(Object.keys(old).filter((id) => !kept[id]).map((id) => `${old[id].typ}: ${kit.validItems(id, read[id])}`), []); assert.equal(Object.keys(kept).length, 73);
});
test('a kind nobody knows is left out: that is what happened to the fridge', () => { const x = translateData({ fm_gammal1: { ...thing('kyl'), typ: 'nothing' } }); assert.equal(kit.validItems('fm_gammal1', x.fm_gammal1), 'unknown type'); assert.deepEqual(kit.normLayer(x), {}); });
test('the words are kinds and nothing else: objects, names, rooms and settings called so stay as they are', () => {
  const words = ['kyl', 'spis', 'diskmaskin', 'dusch', 'badkar', 'handdukstork', 'spegel', 'torktumlare', 'spjalsang', 'hallbank'];
  for (const w of words) { const d = { object: [{ n: w }], furnishings: { [w]: [w] }, room: [{ id: w, nameLabel: w }] }; assert.deepEqual(translateData(d), d, w); assert.ok(hasOld({ typ: w })); assert.deepEqual(translateData(translateData({ typ: w })), { type: NOW[w] }, 'once more changes nothing'); }
});
