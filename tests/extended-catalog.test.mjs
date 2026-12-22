import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const {types, buildObject, GROUPS, validOnesMeasure} = await import(new URL('kit.js',base));
const registry = await types(async path => JSON.parse(await readFile(new URL(path,base),'utf8')));
const models = ["monstera","palm","yucca","strelitzia","alocasia","fern","thujaSmaragd","powerRack","weightBench","legPress","treadmill","dumbbellRack","gymRings","carModel","logRack","framedSofa","spaPump","cookerHood","roundTub","plateStack","liftPlatform","islandFull","workBench","blockCounter","pizzaOven","stoneGrill","paellaGrill","foldingChair","octagonTable","cantileverParasol","pizzaOven2","stoneGrill2","slatFence","gasGrill","loungeSofa","loungeArmchair","loungeTable","plankDeck","deckRail","deckStairs","plinthTrim","deciduous","conifer","playhouse","swing","trampoline"];

for(const type of models) test('catalog geometry: ' + type, () => {
  const model = registry[type];
  assert.ok(GROUPS.includes(model.group));
  assert.ok(validOnesMeasure(model.m,model));
  const result = buildObject('fm_test',{type,m:model.m,x:0,y:0,z:0});
  assert.ok(result.o.d.length > 0);
  for (const part of result.o.d) {
    assert.ok(part.p.length && part.p.length % 3 === 0 && part.p.every(Number.isFinite));
    assert.ok(part.i.length && part.i.length % 3 === 0);
    assert.ok(part.i.every(i => Number.isInteger(i) && i >= 0 && i < part.p.length/3));
    assert.ok(result.material[part.m]);
  }
});
