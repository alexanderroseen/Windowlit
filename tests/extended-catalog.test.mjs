import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const {types, buildObject, GROUPS, validOnesMeasure} = await import(new URL('kit.js',base));
const registry = await types(async path => JSON.parse(await readFile(new URL(path,base),'utf8')));
const models = ["builtInWardrobe","boxSpringBed","slattedCot","ladderBackChair","framedSketch","featherPendant","tallCisternToilet","vanityUnit","mirrorLightShelf","mirrorCabinet","doorCabinet","handlelessCabinet","rainShower","mosaicPanel","compactBasin","bathShelfRail","glassOven","builtInMicrowave","photoFridge","chimneyHood","drawerWardrobe","playKitchen","kidsTableSet","toolBoard","quiltedHammock","roundGlassTable","gamingChair","curvedBackChair","growingHighChair","solidWoodTable","flushChest","looseCushionSofa","washerDryerStack","partyCooler","chaiseSofa","ropeWingChair","ropeFootstool","tripodSideTable","herringboneCabinet","baroqueTableLamp","monstera","palm","yucca","strelitzia","alocasia","fern","thujaSmaragd","powerRack","weightBench","legPress","treadmill","dumbbellRack","gymRings","carModel","logRack","framedSofa","spaPump","cookerHood","roundTub","plateStack","liftPlatform","islandFull","workBench","blockCounter","pizzaOven","stoneGrill","paellaGrill","foldingChair","octagonTable","cantileverParasol","pizzaOven2","stoneGrill2","slatFence","gasGrill","loungeSofa","loungeArmchair","loungeTable","plankDeck","deckRail","deckStairs","plinthTrim","deciduous","conifer","playhouse","swing","trampoline","doorBench","drawerNightTable","shaggyRug","wallThermometer","wallDimmer","rockerSwitch","wallSocket","hangingCable","babyCamera","tieredSaunaBench","saunaHeater","chipboardWorkbench","slottedSteelShelving","bracketShelf","railMirror","rubberTiles","framedWhiteboard","fireExtinguisher","roundSpaCover","kidsPicnicTable","plankGardenTable","gasPrepTable","upDownWallLamp","downWallLamp","sixSidedWallLantern","tieredChandelier","ribbedBasketPendant","cloverCeilingLight","globeRodCeilingLight","groovedGlassCeilingLight","wireCageTableLamp","staveFootTableLamp","mushroomTableLamp","architectFloorLamp","curvedGlassWallLight","cloudWallLights","twinSpotRail","windowTrim","doorTrim","crossBracedDoor","saunaDoor","glazedWallPanel","triangleWindowTrim","triangleWallInfill","groovedWallPanel","runningBondFloor","recessedSpotPlate","loftHatchFrame","boardedSlopedCeiling","drawerBaseRow","tallPantryCabinet","ovenHousing","rollShutterCabinet","standingLaundrySink","pipedWallBoiler","wireBasketTower","ribbedRadiator","twinDoorFridge","builtInBathtub","slattedBench","thermostatMixer","cornerShowerCurtain","lowPlatformBed","topCupboardWardrobe","cubbyWallShelf","pictureLedges","flapShoeCabinet","openShoeRack","coatHookRail","slattedWallShelf","wallTablet","lidPouffe","rolledBlind","clothesRail","cornerStoreRoom","bracketWallShelves","vaseWallShelf","partsOrganiser","slattedAirVent","resistanceBandBoard","rackWithBench","seatedLegMachine","hangingRings","dumbbellStand","wallPlateHolder","lyingBoardCladding","leaningTreadmill","twoPadBench","lyingSlatScreen","lightPole","coveredMachine","digitalWallClock","vacuumDock","monitorDesk","leaningArt","hoodedFireplace","slabHearth","cornerBrickFireplace","logBasket","entrancePorch","sheetPatioRoof","pitchedShed","porchPlayhouse","sortingBin","climbingTrellis","grassPlanter","slopedWoodStore","foldedParasol","concretePlanter","ropeLoungeSeat","bandedBowlChair","squareTubeSofa","wheeledPrepCart","coveredChimney","roofVentPipe","roofHatch","roofLadder","islandHob","islandHobSink","insetSink","utilitySink","wallCabinetRow","tallCabinet","toolDrawers","hoseReel","suvCar","familySofa","cornerSofaLeft","cornerSofaRight","chaiseSofaLeft","chaiseSofaRight","slatHeadBed","drawerBed","boxBed","roundPedestalTable","roundLegTable","ovalDiningTable","ovalCoffeeTable","extendingTable","roundExtendingTable","cubeShelf","doorBookcase","ladderShelf","doorBaseCabinet","ovenBaseCabinet","openBaseCabinet","cornerBaseCabinet","cornerWallCabinet","glassWallCabinet","loftBed","juniorBed","toyStorage","sitStandDesk","cornerDeskLeft","cornerDeskRight","drawerDesk","drawerPedestal","dryingRack","ironingBoard","laundryBasket","wallDryingRack","bunkbed","officechair","threePaneDoor","doorSidelight","pipeCoatRail","ribbedDoorMat","dialThermostat","roundWallSensor","bathrobeHook","towelHooks","toiletRollHolder","toiletBrush","pedalBin","stepStool","fringedRagRug","roundShaggyRug","ceilingAirValve","showerGlassStay","panelCurtainTrack"];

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

/* Models first drawn for one home: they fill the size in the catalogue, follow a new size and take two own colours. */
const drawn = ["chaiseSofa","ropeWingChair","ropeFootstool","tripodSideTable","herringboneCabinet","baroqueTableLamp","roundGlassTable","gamingChair","curvedBackChair","growingHighChair","solidWoodTable","flushChest","looseCushionSofa","washerDryerStack","partyCooler","doorBench","drawerNightTable","shaggyRug","wallThermometer","wallDimmer","rockerSwitch","wallSocket","hangingCable","babyCamera","tieredSaunaBench","saunaHeater","chipboardWorkbench","slottedSteelShelving","bracketShelf","railMirror","rubberTiles","framedWhiteboard","fireExtinguisher","roundSpaCover","kidsPicnicTable","plankGardenTable","gasPrepTable","upDownWallLamp","downWallLamp","sixSidedWallLantern","tieredChandelier","ribbedBasketPendant","cloverCeilingLight","globeRodCeilingLight","groovedGlassCeilingLight","wireCageTableLamp","staveFootTableLamp","mushroomTableLamp","architectFloorLamp","curvedGlassWallLight","cloudWallLights","twinSpotRail","windowTrim","doorTrim","crossBracedDoor","saunaDoor","glazedWallPanel","triangleWindowTrim","triangleWallInfill","groovedWallPanel","runningBondFloor","recessedSpotPlate","loftHatchFrame","boardedSlopedCeiling","drawerBaseRow","tallPantryCabinet","ovenHousing","rollShutterCabinet","standingLaundrySink","pipedWallBoiler","wireBasketTower","ribbedRadiator","twinDoorFridge","builtInBathtub","slattedBench","thermostatMixer","cornerShowerCurtain","lowPlatformBed","topCupboardWardrobe","cubbyWallShelf","pictureLedges","flapShoeCabinet","openShoeRack","coatHookRail","slattedWallShelf","wallTablet","lidPouffe","rolledBlind","clothesRail","cornerStoreRoom","bracketWallShelves","vaseWallShelf","partsOrganiser","slattedAirVent","resistanceBandBoard","rackWithBench","seatedLegMachine","hangingRings","dumbbellStand","wallPlateHolder","lyingBoardCladding","leaningTreadmill","twoPadBench","lyingSlatScreen","lightPole","coveredMachine","digitalWallClock","vacuumDock","monitorDesk","leaningArt","hoodedFireplace","slabHearth","cornerBrickFireplace","logBasket","entrancePorch","sheetPatioRoof","pitchedShed","porchPlayhouse","sortingBin","climbingTrellis","grassPlanter","slopedWoodStore","foldedParasol","concretePlanter","ropeLoungeSeat","bandedBowlChair","squareTubeSofa","wheeledPrepCart","coveredChimney","roofVentPipe","roofHatch","roofLadder","islandHob","islandHobSink","insetSink","utilitySink","wallCabinetRow","tallCabinet","toolDrawers","hoseReel","suvCar","familySofa","cornerSofaLeft","cornerSofaRight","chaiseSofaLeft","chaiseSofaRight","slatHeadBed","drawerBed","boxBed","roundPedestalTable","roundLegTable","ovalDiningTable","ovalCoffeeTable","extendingTable","roundExtendingTable","cubeShelf","doorBookcase","ladderShelf","doorBaseCabinet","ovenBaseCabinet","openBaseCabinet","cornerBaseCabinet","cornerWallCabinet","glassWallCabinet","loftBed","juniorBed","toyStorage","sitStandDesk","cornerDeskLeft","cornerDeskRight","drawerDesk","drawerPedestal","dryingRack","ironingBoard","laundryBasket","wallDryingRack","bunkbed","officechair","threePaneDoor","doorSidelight","pipeCoatRail","ribbedDoorMat","dialThermostat","roundWallSensor","bathrobeHook","towelHooks","toiletRollHolder","toiletBrush","pedalBin","stepStool","fringedRagRug","roundShaggyRug","ceilingAirValve","showerGlassStay","panelCurtainTrack","solarRoofPanels","solarGroundPanels","solarInverter","homeBattery","evCharger","heatPumpOutdoorUnit","airHeatPumpIndoorUnit","groundSourceHeatPump","waterHeater","wallWaterHeater","electricityMeterCabinet","gasMeter","waterMeterShutoff","awningOpen","awningClosed","externalBlind","airPurifier","dehumidifier","carHatchback","carEstate","carSedan","carSmallElectric","carVan","carPickup","motorcycle","moped","bicycle","electricBicycle","pram","utilityTrailer","caravan","roofBox","bikeRack","carport","parcelBox","parcel","parcelPile","mailboxBank"];
const extent = (parts, k) => { const v = parts.flatMap((part) => part.p.filter((_, i) => i % 3 === k)); return [Math.min(...v), Math.max(...v)]; };
for (const type of drawn) test('drawn model: ' + type, () => {
  const model = registry[type], build = (m, f = model.f) => buildObject('fm_test', {type, m, f, x:0, y:0, z:0}).o.d;
  assert.match(model.nameLabel, /^[A-Z][\w ,'-]+$/);
  assert.ok(build(model.m).reduce((n, part) => n + part.i.length / 3, 0) <= 1500, 'at most 1500 triangles');
  for (const scale of [1, 0.75, 1.3]) {
    const [b, d, h] = model.m.map((v) => v * scale), parts = build([b, d, h]), [x, y, z] = [0, 1, 2].map((k) => extent(parts, k));
    for (const [have, want] of [[x[1] - x[0], b], [z[1] - z[0], d], [y[1] - y[0], h]]) assert.ok(Math.abs(have - want) <= Math.max(4, want * 0.05), `${have} should be about ${want} at ${scale}`);
    if (model.modeKey !== 'roof') assert.ok(Math.abs(y[0]) <= 1, 'stands on the floor');
  }
  const own = build(model.m, ['#123456', '#654321']).map((part) => part.m);
  for (const hex of ['123456', '654321']) assert.ok(own.some((m) => m.endsWith(hex)), 'uses the colour ' + hex);
});

for (const type of drawn.filter((type) => registry[type].group === 'Lighting')) test('drawn lamp glows: ' + type, () => {
  const {o, material} = buildObject('fm_test', {type, m:registry[type].m, ent:'light.test', x:0, y:0, z:0});
  assert.ok(o.d.some((part) => !part.dark && material[part.m]), 'a part lights up');
  assert.ok(o.d.some((part) => part.dark), 'the foot stays dark');
});

/* ---- the catalogue as open data ---- */
const checker = await import('./check-catalogue.mjs'), all = await checker.loadCatalogue();
test('the whole catalogue follows CATALOGUE.md', async () => assert.deepEqual((await checker.check()).errors, []));

test('the checker says what is wrong with a row', () => {
  const good = registry.loftBed, wrong = (change, text, id = 'loftBed') => assert.match(checker.rowErrors(id, {...good, ...change}, all).join('; '), text);
  assert.deepEqual(checker.rowErrors('loftBed', good, all), []);
  wrong({m:[1, 2]}, /m is/); wrong({f:['#FFF', '#ffffff']}, /f is two/); wrong({group:'Beds'}, /group is/); wrong({search:['Loftsäng']}, /search is/); wrong({licence:'x'}, /unknown field licence/); wrong({}, /home-templates-parts/, 'newBed');
  assert.deepEqual(checker.rowErrors('loftBed', {...good, source:['photo', 'measurements', 'https://example.com/bed.pdf']}, all), []);
  for (const source of ['photo', [], ['catalogue'], ['http://example.com'], ['https://'], ['photo', 'photo'], ['https://example.com/a b']]) wrong({source}, /source is/);
  assert.match(checker.shape('loftBed', good, () => { throw new Error('no such drawing'); }).errors[0], /no such drawing/);
  assert.match(checker.shape('loftBed', good, (id, f) => buildObject(id, {...f, m:[100, 98, 185]})).errors.join(), /width becomes/);
});

test('a chosen piece of furniture is drawn for someone who only looks', async () => {
  const kit = await import(new URL('kit.js?viewer', base)), before = globalThis.fetch;
  globalThis.fetch = async (url) => ({ok:true, json:async () => JSON.parse(await readFile(url, 'utf8'))});
  try {
    const layer = Object.fromEntries(['nightstand', 'officechair', 'cornerSofaLeft'].map((type, k) => ['fm_look' + k, {type, nameLabel:type, x:k, y:0, z:0, aimDir:0, m:registry[type].m, f:registry[type].f}]));
    await kit.templates(layer); assert.equal(kit.layerOn({object:[], material:{}}, layer).d.object.length, 3);
  } finally { globalThis.fetch = before; }
});

/* ---- families: one drawing, many sizes ---- */
const parts = (type, m = registry[type].m) => buildObject('fm_test', {type, m, f:registry[type].f, x:0, y:0, z:0}).o.d;
const count = (type, m, hex) => parts(type, m).filter((part) => !hex || part.m.endsWith(hex)).reduce((n, part) => n + part.i.length / 3, 0);
const sizes = {
  familySofa: [[130, 85, 78], [180, 92, 83], [300, 100, 85]], cornerSofaLeft: [[210, 160, 80], [330, 260, 88]], cornerSofaRight: [[210, 160, 80], [330, 260, 88]], chaiseSofaLeft: [[200, 145, 80], [320, 175, 88]], chaiseSofaRight: [[200, 145, 80], [320, 175, 88]],
  slatHeadBed: [80, 90, 105, 120, 140, 160, 180].map((b) => [b + 6, 208, 100]), drawerBed: [80, 90, 105, 120, 140, 160, 180].map((b) => [b + 6, 208, 95]), boxBed: [80, 90, 105, 120, 140, 160, 180].map((b) => [b, 200, 58]),
  roundPedestalTable: [[60, 60, 74], [130, 130, 74]], roundLegTable: [[90, 90, 74], [150, 150, 74]], ovalDiningTable: [[150, 90, 74], [260, 115, 74]], ovalCoffeeTable: [[90, 50, 40], [140, 75, 45]], extendingTable: [[120, 80, 74], [290, 100, 74]], roundExtendingTable: [[110, 110, 74], [210, 110, 74]],
  cubeShelf: [[42, 39, 42], [78, 39, 148], [185, 39, 185]], doorBookcase: [[40, 28, 106], [120, 40, 237]], ladderShelf: [[45, 35, 150], [90, 45, 210]],
  doorBaseCabinet: [[40, 40, 90], [120, 62, 92]], ovenBaseCabinet: [[60, 60, 88], [90, 65, 92]], openBaseCabinet: [[20, 40, 90], [60, 62, 92]], cornerBaseCabinet: [[80, 80, 88], [128, 95, 92]], cornerWallCabinet: [[60, 60, 60], [70, 70, 100]], glassWallCabinet: [[40, 37, 60], [120, 37, 100]],
  bunkbed: [[168, 78, 140], [208, 128, 170]], loftBed: [[168, 78, 160], [208, 148, 206]], juniorBed: [[138, 68, 60], [208, 98, 80]], toyStorage: [[66, 30, 50], [130, 44, 94]],
  sitStandDesk: [[100, 60, 65], [200, 80, 125]], cornerDeskLeft: [[120, 110, 74], [220, 180, 74]], cornerDeskRight: [[120, 110, 74], [220, 180, 74]], drawerDesk: [[105, 50, 74], [180, 80, 76]], officechair: [[60, 60, 90], [72, 70, 128]], drawerPedestal: [[33, 45, 50], [48, 60, 72]],
  solarRoofPanels: [[113, 176, 10], [460, 354, 10], [230, 10, 176], [2000, 1000, 400]], solarGroundPanels: [[113, 176, 80], [460, 354, 80], [2000, 311, 256]], solarInverter: [[48, 21, 66], [61, 20, 55]], homeBattery: [[67, 15, 60], [67, 15, 132], [71, 17, 194]],
  evCharger: [[30, 12, 55], [45, 20, 90]], heatPumpOutdoorUnit: [[78, 26, 54], [95, 33, 94], [90, 32, 134]], airHeatPumpIndoorUnit: [[77, 25, 26], [110, 25, 33]], groundSourceHeatPump: [[60, 62, 150], [60, 62, 180]], waterHeater: [[50, 50, 120], [60, 60, 190]], wallWaterHeater: [[35, 35, 60], [52, 52, 94]],
  electricityMeterCabinet: [[43, 22, 59], [47, 22, 70]], gasMeter: [[23, 16, 26], [33, 16, 25]], waterMeterShutoff: [[35, 9, 15], [60, 11, 20]], awningOpen: [[200, 150, 40], [550, 300, 60], [400, 230, 240]], awningClosed: [[200, 22, 12], [550, 27, 22]], externalBlind: [[50, 14, 60], [250, 14, 220], [450, 14, 430]],
  carHatchback: [[400, 174, 143], [446, 183, 152]], carEstate: [[446, 180, 146], [496, 190, 149]], carSedan: [[435, 176, 142], [518, 192, 152]], carSmallElectric: [[269, 166, 155], [405, 178, 157]], carVan: [[439, 185, 184], [530, 190, 199], [590, 205, 250]], carPickup: [[480, 178, 170], [589, 203, 198]],
  motorcycle: [[195, 72, 105], [235, 95, 125]], moped: [[165, 65, 105], [205, 78, 130]], bicycle: [[120, 50, 80], [160, 56, 98], [190, 68, 115]], electricBicycle: [[165, 60, 100], [195, 70, 115]], pram: [[83, 60, 100], [115, 62, 115]], utilityTrailer: [[260, 145, 80], [450, 200, 110]], caravan: [[550, 209, 258], [760, 245, 260]], roofBox: [[175, 84, 44], [232, 92, 45]],
  bikeRack: [[70, 39, 41.5], [105, 39, 41.5], [210, 39, 41.5], [1000, 39, 41.5]], carport: [[300, 500, 230], [360, 762, 235], [600, 600, 250], [600, 2000, 300]], parcelBox: [[38, 27, 105], [45, 36, 100]], parcel: [[15, 10, 3], [60, 42, 49]], parcelPile: [[60, 40, 40], [120, 70, 90]], mailboxBank: [[48, 31, 130], [101, 34, 170], [400, 31, 250]],
  airPurifier: [[20, 20, 105], [27, 27, 112]], dehumidifier: [[35, 25, 51], [38, 26, 62]],
  dryingRack: [[140, 50, 90], [200, 60, 110]], ironingBoard: [[110, 30, 80], [150, 45, 100]], laundryBasket: [[35, 35, 45], [60, 40, 65]], wallDryingRack: [[50, 30, 18], [120, 60, 25]],
};
for (const [type, list] of Object.entries(sizes)) test('family in real sizes: ' + type, () => { for (const m of list) assert.deepEqual(checker.shape(type, registry[type], buildObject, m).errors, [], `${type} ${m}`); });

/* ---- older models that once missed their size: they follow a smaller and a larger size too ---- */
const corrected = "boxSpringBed vanityUnit rainShower compactBasin photoFridge kidsTableSet quiltedHammock car radiator wallLamp trackRail chandelier ceilingFixture robotMower yardMailbox yardSpa yardWoodStore yardPlayhouse yardNeighbourShed yardGrillGas yardBin mirror towelRail fireplace".split(" ");
for (const type of corrected) test('corrected model: ' + type, () => { for (const scale of [0.75, 1, 1.3]) { const m = registry[type].m.map((v) => Math.round(v * scale)); assert.deepEqual(checker.shape(type, registry[type], buildObject, m).errors, [], `${type} ${m}`); } });

test('the flue of a stove reaches the ceiling, and the stove keeps its own height', () => {
  const top = (roof) => extent(buildObject('fm_test', {type:'fireplace', m:registry.fireplace.m, x:0, y:0, z:0}, roof).o.d, 1)[1];
  assert.equal(top(2.7), 270); assert.equal(top(2.4), 240); assert.equal(top(1), registry.fireplace.m[2]);
});

test('the size decides how much there is of everything', () => {
  const pillow = 'ffffff';
  for (const type of ['slatHeadBed', 'drawerBed', 'boxBed']) { const [b, d, h] = registry[type].m; assert.equal(count(type, [180, d, h], pillow), 2 * count(type, [90, d, h], pillow), type + ' has two pillows when it is wide'); assert.ok(b); }
  const more = (type, small, big, hex) => assert.ok(count(type, big, hex) > count(type, small, hex), `${type} has more at ${big} than at ${small}`);
  more('familySofa', [130, 92, 83], [300, 92, 83]); more('cornerSofaLeft', [210, 160, 83], [330, 280, 83]); more('extendingTable', [140, 90, 74], [190, 90, 74]); more('extendingTable', [190, 90, 74], [240, 90, 74]); more('roundExtendingTable', [110, 110, 74], [160, 110, 74]);
  more('cubeShelf', [78, 39, 78], [148, 39, 148]); more('doorBookcase', [40, 32, 202], [80, 32, 202]); more('doorBaseCabinet', [40, 62, 90], [80, 62, 90]); more('toyStorage', [66, 44, 64], [99, 44, 94]);
});

test('left and right are the same model turned over', () => {
  for (const [left, right] of [['cornerSofaLeft', 'cornerSofaRight'], ['chaiseSofaLeft', 'chaiseSofaRight'], ['cornerDeskLeft', 'cornerDeskRight']]) {
    const points = (type, turn) => [...new Set(parts(type).flatMap(({p}) => p.reduce((out, v, k) => (k % 3 ? out : [...out, [Math.round(v * turn * 10) || 0, Math.round(p[k + 1] * 10) || 0, Math.round(p[k + 2] * 10) || 0].join()]), [])))].sort();
    assert.deepEqual(points(left, 1), points(right, -1)); assert.notDeepEqual(points(left, 1), points(right, 1));
  }
  /* The front is towards +z: the short part of a left corner is on the left (-x) when you stand in front of it. */
  const front = parts('chaiseSofaLeft').flatMap(({p}) => p.filter((_, k) => k % 3 === 0 && p[k + 2] > registry.chaiseSofaLeft.m[1] / 2 - 10)); assert.ok(Math.max(...front) < 0);
});

test('everyday words in Swedish and English find the furniture', () => {
  const find = (text) => Object.keys(registry).filter((type) => [registry[type].nameLabel, ...(registry[type].search || [])].some((word) => word.toLocaleLowerCase().includes(text)));
  for (const [text, ...types] of [['hörnsoffa', 'cornerSofaLeft', 'cornerSofaRight'], ['divan', 'chaiseSofaLeft', 'chaiseSofa'], ['3-sits', 'familySofa'], ['säng 80', 'slatHeadBed', 'boxBed'], ['säng 180', 'drawerBed'], ['runt bord', 'roundLegTable', 'roundPedestalTable'], ['ovalt', 'ovalDiningTable', 'ovalCoffeeTable'], ['utdragbart', 'extendingTable', 'roundExtendingTable'], ['hylla', 'cubeShelf', 'ladderShelf', 'bookcase'], ['köksmodul', 'doorBaseCabinet', 'cornerBaseCabinet', 'glassWallCabinet', 'sinkUnit'], ['barnsäng', 'juniorBed', 'loftBed', 'bunkbed'], ['hemmakontor', 'sitStandDesk', 'drawerDesk', 'officechair'], ['tvättstuga', 'dryingRack', 'ironingBoard', 'washer'],
    ['sectional', 'cornerSofaLeft'], ['double bed', 'slatHeadBed'], ['extendable', 'extendingTable'], ['standing desk', 'sitStandDesk'], ['home office', 'drawerPedestal'], ['clothes horse', 'dryingRack'], ['kids', 'loftBed'], ['nattduksbord', 'nightstand'], ['garderob', 'wardrobe'],
    ['taklampa', 'pendant', 'cloverCeilingLight'], ['utelampa', 'wallLantern'], ['löpband', 'treadmill'], ['studsmatta', 'trampoline', 'yardTrampoline'], ['utesoffa', 'loungeSofa'], ['altan', 'plankDeck'], ['soptunna', 'wasteBin'], ['vägguttag', 'wallSocket'], ['bbq', 'kettleGrill'], ['solceller', 'solarRoofPanels', 'solarGroundPanels'], ['växelriktare', 'solarInverter'], ['hembatteri', 'homeBattery'], ['laddbox', 'evCharger'], ['värmepump', 'heatPumpOutdoorUnit', 'airHeatPumpIndoorUnit', 'groundSourceHeatPump'], ['varmvattenberedare', 'waterHeater', 'wallWaterHeater'], ['elmätare', 'electricityMeterCabinet'], ['gasmätare', 'gasMeter'], ['vattenmätare', 'waterMeterShutoff'], ['markis', 'awningOpen', 'awningClosed'], ['utvändig persienn', 'externalBlind'], ['luftrenare', 'airPurifier'], ['avfuktare', 'dehumidifier'], ['fruktträd', 'appleTree']]) for (const type of types) assert.ok(find(text).includes(type), `"${text}" should find ${type}`);
  for (const [type, row] of Object.entries(all.catalogue.types)) assert.ok(row.search?.some((word) => word !== row.nameLabel.toLowerCase()), type + ' has search words');
});

/* ---- power, heating, water and shade ---- */
const cells = (type, m) => parts(type, m).find((part) => part.m.endsWith(registry[type].f[1].slice(1)));
/* The angle of every glass face and how many panels there are: two triangles each. */
const glass = (type, m) => {
  const { p, i } = cells(type, m), at = (k) => p.slice(k * 3, k * 3 + 3), angles = [];
  for (let t = 0; t < i.length; t += 3) { const [a, b, c] = [at(i[t]), at(i[t + 1]), at(i[t + 2])], u = b.map((v, k) => v - a[k]), v = c.map((q, k) => q - a[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; angles.push(Math.acos(Math.abs(n[1]) / Math.hypot(...n)) * 180 / Math.PI); }
  return { count: i.length / 6, angles, p };
};
/* The editor saves whole centimetres. */
for (const angle of [0, 27, 45]) test(`solar panels at ${angle} degrees`, () => {
  const r = angle * Math.PI / 180, across = (n) => n * 113.4 + (n - 1) * 2, along = (n) => n * 176.2 + (n - 1) * 2;
  for (const [type, clear] of [['solarRoofPanels', 0], ['solarGroundPanels', 70]]) for (const [columns, rows] of [[1, 1], [4, 2], [10, 3]]) {
    const l = along(rows), m = [across(columns), l * Math.cos(r) + 10 * Math.sin(r), l * Math.sin(r) + 10 * Math.cos(r) + clear].map(Math.round), g = glass(type, m), name = `${type} ${columns} x ${rows}`;
    assert.equal(g.count, columns * rows, name); for (const have of g.angles) assert.ok(Math.abs(have - angle) < 0.5, `${name}: ${have} degrees`); assert.deepEqual(checker.shape(type, registry[type], buildObject, m).errors, [], name);
    if (angle) { const low = g.p.reduce((k, v, j) => (j % 3 === 1 && v < g.p[k] ? j : k), 1), z = extent([g], 2); assert.ok(Math.abs(g.p[low + 1] - z[1]) < 1, name + ': the low side is the front'); }
  }
});
test('solar panels lie down when the size says so', () => { for (const [m, n] of [[[176, 113, 10], 1], [[354, 229, 10], 4], [[354, 113, 10], 2]]) assert.equal(glass('solarRoofPanels', m).count, n); });
test('batteries, fans and slats follow the height', () => {
  const more = (type, small, big) => assert.ok(parts(type, big).reduce((n, part) => n + part.i.length, 0) > parts(type, small).reduce((n, part) => n + part.i.length, 0), type);
  more('homeBattery', [67, 15, 60], [67, 15, 96]); more('homeBattery', [67, 15, 96], [67, 15, 132]); more('heatPumpOutdoorUnit', [90, 32, 60], [90, 32, 134]); more('externalBlind', [120, 14, 100], [120, 14, 200]);
});
test('shade and air heating can be linked, also when only looked at', () => {
  for (const [type, kind] of [['awningOpen', 'cover'], ['awningClosed', 'cover'], ['externalBlind', 'cover'], ['airHeatPumpIndoorUnit', 'climate']]) { assert.equal(registry[type].linking, kind); assert.ok(buildObject('fm_test', {type, m:registry[type].m, f:registry[type].f, ent:kind + '.test', x:0, y:0, z:0}).o.d.length); }
});

/* ---- vehicles: the outline tells which car it is, from the side ---- */
/* The highest point of the body in a slice, k = how far from the nose (0) to the tail (1). */
const roofAt = (type, k) => { const [L, , H] = registry[type].m, u = (k - 0.5) * L; return Math.max(...parts(type).filter((part) => !part.m.endsWith(registry[type].f[1].slice(1))).flatMap(({ p, i }) => { const out = []; for (let t = 0; t < i.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const [q, r] = [i[t + a] * 3, i[t + b] * 3], s = (u - p[q]) / (p[r] - p[q]); if (s >= 0 && s <= 1) out.push(p[q + 1] + (p[r + 1] - p[q + 1]) * s); } return out; })) / H; };
test('the cars have different outlines, and all noses point the same way as on the family SUV', () => {
  for (const type of ['suvCar', 'carHatchback', 'carEstate', 'carSedan', 'carSmallElectric', 'carVan', 'carPickup']) { const tail = parts(type).filter((part) => part.m.endsWith(registry[type].pal.tail.slice(1))).flatMap((part) => part.p.filter((_, i) => i % 3 === 0)); assert.ok(tail.length && Math.min(...tail) > 0.4 * registry[type].m[0], type + ' has its rear lamps to the right'); assert.ok(roofAt(type, 0.08) < 0.7, type + ' has a low nose to the left'); }
  assert.ok(roofAt('carEstate', 0.9) > 0.9); assert.ok(roofAt('carHatchback', 0.9) > 0.9); assert.ok(roofAt('carSedan', 0.9) < 0.75); assert.ok(roofAt('carSmallElectric', 0.93) < 0.8); assert.ok(roofAt('carVan', 0.4) > 0.97 && roofAt('carVan', 0.95) > 0.95); assert.ok(roofAt('carPickup', 0.5) > 0.95 && roofAt('carPickup', 0.8) < 0.7);
});
test('wheels stay round when a bicycle becomes longer, and a rack gets one place for every 35 cm', () => {
  const [b, d, h] = registry.bicycle.m, x = parts('bicycle', [b * 1.2, d, h]).filter((part) => part.m.endsWith(registry.bicycle.f[1].slice(1))).flatMap(({ p }) => p.filter((_, i) => i % 3 === 0 && p[i + 1] < 36)), nose = Math.min(...x);
  assert.ok(Math.abs(Math.max(...x.filter((v) => v < nose + 90)) - nose - 2 * 34.6) < 2.5);
  const bars = (m) => count('bikeRack', [m, 39, 41.5], registry.bikeRack.f[0].slice(1)); assert.equal(bars(210) - bars(175), bars(175) - bars(140)); assert.ok(bars(175) > bars(140));
});
