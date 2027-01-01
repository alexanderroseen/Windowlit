import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

globalThis.self = globalThis;
const base = new URL('../custom_components/windowlit/www/windowlit/fn/', import.meta.url);
const {types, buildObject, GROUPS, validOnesMeasure} = await import(new URL('kit.js',base));
const registry = await types(async path => JSON.parse(await readFile(new URL(path,base),'utf8')));
const models = ["britishSocket","americanSocket","frenchSocket","italianSocket","swissSocket","danishSocket","australianSocket","networkSocket","motionSensor","cornerMotionSensor","ceilingMotionSensor","cylinderTableLamp","cornerPatioRoofLeft","cornerPatioRoofRight","gardenEdging","builtInWardrobe","boxSpringBed","slattedCot","ladderBackChair","framedSketch","featherPendant","tallCisternToilet","vanityUnit","mirrorLightShelf","mirrorCabinet","doorCabinet","handlelessCabinet","rainShower","mosaicPanel","compactBasin","bathShelfRail","glassOven","builtInMicrowave","photoFridge","chimneyHood","drawerWardrobe","playKitchen","kidsTableSet","toolBoard","quiltedHammock","roundGlassTable","gamingChair","curvedBackChair","growingHighChair","solidWoodTable","flushChest","looseCushionSofa","washerDryerStack","partyCooler","chaiseSofa","ropeWingChair","ropeFootstool","tripodSideTable","herringboneCabinet","baroqueTableLamp","monstera","palm","yucca","strelitzia","alocasia","fern","thujaSmaragd","powerRack","weightBench","legPress","treadmill","dumbbellRack","gymRings","carModel","logRack","framedSofa","spaPump","cookerHood","roundTub","plateStack","liftPlatform","islandFull","workBench","blockCounter","pizzaOven","stoneGrill","paellaGrill","foldingChair","octagonTable","cantileverParasol","pizzaOven2","stoneGrill2","slatFence","gasGrill","loungeSofa","loungeArmchair","loungeTable","plankDeck","deckRail","deckStairs","plinthTrim","deciduous","conifer","playhouse","swing","trampoline","doorBench","drawerNightTable","shaggyRug","wallThermometer","wallDimmer","rockerSwitch","wallSocket","hangingCable","babyCamera","tieredSaunaBench","saunaHeater","chipboardWorkbench","slottedSteelShelving","bracketShelf","railMirror","rubberTiles","framedWhiteboard","fireExtinguisher","roundSpaCover","kidsPicnicTable","plankGardenTable","gasPrepTable","upDownWallLamp","downWallLamp","sixSidedWallLantern","tieredChandelier","ribbedBasketPendant","cloverCeilingLight","globeRodCeilingLight","groovedGlassCeilingLight","wireCageTableLamp","staveFootTableLamp","mushroomTableLamp","architectFloorLamp","curvedGlassWallLight","cloudWallLights","twinSpotRail","windowTrim","doorTrim","crossBracedDoor","saunaDoor","glazedWallPanel","triangleWindowTrim","triangleWallInfill","groovedWallPanel","runningBondFloor","recessedSpotPlate","recessedSpot","loftHatchFrame","boardedSlopedCeiling","drawerBaseRow","tallPantryCabinet","ovenHousing","rollShutterCabinet","standingLaundrySink","pipedWallBoiler","wireBasketTower","ribbedRadiator","twinDoorFridge","builtInBathtub","slattedBench","thermostatMixer","cornerShowerCurtain","lowPlatformBed","topCupboardWardrobe","cubbyWallShelf","pictureLedges","flapShoeCabinet","openShoeRack","coatHookRail","slattedWallShelf","wallTablet","lidPouffe","rolledBlind","clothesRail","cornerStoreRoom","bracketWallShelves","vaseWallShelf","partsOrganiser","slattedAirVent","resistanceBandBoard","rackWithBench","seatedLegMachine","hangingRings","dumbbellStand","wallPlateHolder","lyingBoardCladding","leaningTreadmill","twoPadBench","lyingSlatScreen","lightPole","coveredMachine","digitalWallClock","vacuumDock","monitorDesk","leaningArt","hoodedFireplace","slabHearth","cornerBrickFireplace","logBasket","entrancePorch","sheetPatioRoof","pitchedShed","porchPlayhouse","sortingBin","climbingTrellis","grassPlanter","slopedWoodStore","foldedParasol","concretePlanter","ropeLoungeSeat","bandedBowlChair","squareTubeSofa","wheeledPrepCart","coveredChimney","roofVentPipe","roofHatch","roofLadder","islandHob","islandHobSink","insetSink","doubleInsetSink","utilitySink","wallCabinetRow","tallCabinet","toolDrawers","hoseReel","suvCar","familySofa","cornerSofaLeft","cornerSofaRight","chaiseSofaLeft","chaiseSofaRight","slatHeadBed","drawerBed","boxBed","roundPedestalTable","roundLegTable","ovalDiningTable","ovalCoffeeTable","extendingTable","roundExtendingTable","cubeShelf","doorBookcase","ladderShelf","doorBaseCabinet","ovenBaseCabinet","openBaseCabinet","cornerBaseCabinet","cornerWallCabinet","glassWallCabinet","loftBed","juniorBed","toyStorage","sitStandDesk","cornerDeskLeft","cornerDeskRight","drawerDesk","drawerPedestal","dryingRack","ironingBoard","laundryBasket","wallDryingRack","bunkbed","officechair","threePaneDoor","doorSidelight","pipeCoatRail","ribbedDoorMat","dialThermostat","roundWallSensor","bathrobeHook","towelHooks","toiletRollHolder","toiletBrush","pedalBin","stepStool","fringedRagRug","roundShaggyRug","ceilingAirValve","showerGlassStay","panelCurtainTrack"];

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
const drawn = ["britishSocket","americanSocket","frenchSocket","italianSocket","swissSocket","danishSocket","australianSocket","networkSocket","irrigationValve","submersiblePump","poolHeater","motionSensor","cornerMotionSensor","ceilingMotionSensor","cylinderTableLamp","cornerPatioRoofLeft","cornerPatioRoofRight","gardenEdging","garageDoorOpener","irrigationController","powerStrip","baseboardHeater","airQualityMonitor","smartDisplay","petFeeder","wallFireplace","carMinivan","carCrossover","dogCrate","homeElevator","spaceHeater","breakerPanel","furnace","windowAirConditioner","waterSoftener","solarWaterHeater","waterTank","rollerShutter","poolPump","portableGenerator","mosquitoNet","squatToilet","tatami","eavesShedLeft","eavesShedRight","deckStep","dryingCabinet","tripodFloorLamp","cornerLightStick","cableMachine","schoolDesk","sailingDinghy","snowGuard","sofaBed","massageChair","daybed","gatelegTable","venetianBlind","wineRack","pressureTank","manifoldCabinet","tableSaw","drillPress","hedgeTrimmer","kettle","toaster","airFryer","standMixer","dishRack","recyclingBins","rockingChair","floorMirror","umbrellaStand","suitcase","safe","grandfatherClock","roundTiledStove","cornerTiledStove","gameConsole","amplifier","subwoofer","billiardTable","tableTennisTable","guitar","rockingHorse","dollhouse","teepee","playpen","exerciseBike","rowingMachine","litterBox","birdCage","wheelchair","rollator","accessRamp","stairLiftRight","stairLiftLeft","adventCandlestick","adventStar","christmasTree","smokeAlarm","bulletCamera","domeCamera","videoDoorbell","smartLock","alarmPanel","wifiRouter","meshNode","networkCabinet","nasBox","weatherStation","robotVacuum","portableAirConditioner","patioHeater","infraredHeater","humidifier","ceilingFan","coffeeMaker","greenhouse","gardenSlide","flagpole","rotaryDryer","barrelSauna","tripodKettleGrill","snowBlower","motorhome","boatOnTrailer","quadBike","tableSpeaker","floorSpeaker","soundbar","projector","projectorScreen","turntable","allInOnePrinter","enclosedPrinter","sewingMachine","dogBed","catTree","wineFridge","dressingTable","squarePouffe","patternedRug","chaiseSofa","ropeWingChair","ropeFootstool","tripodSideTable","herringboneCabinet","baroqueTableLamp","roundGlassTable","gamingChair","curvedBackChair","growingHighChair","solidWoodTable","flushChest","looseCushionSofa","washerDryerStack","partyCooler","doorBench","drawerNightTable","shaggyRug","wallThermometer","wallDimmer","rockerSwitch","wallSocket","hangingCable","babyCamera","tieredSaunaBench","saunaHeater","chipboardWorkbench","slottedSteelShelving","bracketShelf","railMirror","rubberTiles","framedWhiteboard","fireExtinguisher","roundSpaCover","kidsPicnicTable","plankGardenTable","gasPrepTable","upDownWallLamp","downWallLamp","sixSidedWallLantern","tieredChandelier","ribbedBasketPendant","cloverCeilingLight","globeRodCeilingLight","groovedGlassCeilingLight","wireCageTableLamp","staveFootTableLamp","mushroomTableLamp","architectFloorLamp","curvedGlassWallLight","cloudWallLights","twinSpotRail","windowTrim","doorTrim","crossBracedDoor","saunaDoor","glazedWallPanel","triangleWindowTrim","triangleWallInfill","groovedWallPanel","runningBondFloor","recessedSpotPlate","recessedSpot","loftHatchFrame","boardedSlopedCeiling","drawerBaseRow","tallPantryCabinet","ovenHousing","rollShutterCabinet","standingLaundrySink","pipedWallBoiler","wireBasketTower","ribbedRadiator","twinDoorFridge","builtInBathtub","slattedBench","thermostatMixer","cornerShowerCurtain","lowPlatformBed","topCupboardWardrobe","cubbyWallShelf","pictureLedges","flapShoeCabinet","openShoeRack","coatHookRail","slattedWallShelf","wallTablet","lidPouffe","rolledBlind","clothesRail","cornerStoreRoom","bracketWallShelves","vaseWallShelf","partsOrganiser","slattedAirVent","resistanceBandBoard","rackWithBench","seatedLegMachine","hangingRings","dumbbellStand","wallPlateHolder","lyingBoardCladding","leaningTreadmill","twoPadBench","lyingSlatScreen","lightPole","coveredMachine","digitalWallClock","vacuumDock","monitorDesk","leaningArt","hoodedFireplace","slabHearth","cornerBrickFireplace","logBasket","entrancePorch","sheetPatioRoof","pitchedShed","porchPlayhouse","sortingBin","climbingTrellis","grassPlanter","slopedWoodStore","foldedParasol","concretePlanter","ropeLoungeSeat","bandedBowlChair","squareTubeSofa","wheeledPrepCart","coveredChimney","roofVentPipe","roofHatch","roofLadder","islandHob","islandHobSink","insetSink","doubleInsetSink","utilitySink","wallCabinetRow","tallCabinet","toolDrawers","hoseReel","suvCar","familySofa","cornerSofaLeft","cornerSofaRight","chaiseSofaLeft","chaiseSofaRight","slatHeadBed","drawerBed","boxBed","roundPedestalTable","roundLegTable","ovalDiningTable","ovalCoffeeTable","extendingTable","roundExtendingTable","cubeShelf","doorBookcase","ladderShelf","doorBaseCabinet","ovenBaseCabinet","openBaseCabinet","cornerBaseCabinet","cornerWallCabinet","glassWallCabinet","loftBed","juniorBed","toyStorage","sitStandDesk","cornerDeskLeft","cornerDeskRight","drawerDesk","drawerPedestal","dryingRack","ironingBoard","laundryBasket","wallDryingRack","bunkbed","officechair","threePaneDoor","doorSidelight","pipeCoatRail","ribbedDoorMat","dialThermostat","roundWallSensor","bathrobeHook","towelHooks","toiletRollHolder","toiletBrush","pedalBin","stepStool","fringedRagRug","roundShaggyRug","ceilingAirValve","showerGlassStay","panelCurtainTrack","solarRoofPanels","solarGroundPanels","solarInverter","homeBattery","evCharger","heatPumpOutdoorUnit","airHeatPumpIndoorUnit","groundSourceHeatPump","waterHeater","wallWaterHeater","electricityMeterCabinet","gasMeter","waterMeterShutoff","awningOpen","awningClosed","externalBlind","airPurifier","dehumidifier","carHatchback","carEstate","carSedan","carSmallElectric","carVan","carPickup","motorcycle","moped","bicycle","electricBicycle","pram","utilityTrailer","caravan","roofBox","bikeRack","carport","parcelBox","parcel","parcelPile","mailboxBank","gardenGate","doubleGate","wheelbarrow","rideOnMower","pressureWasher","lawnSprinkler","fireBowl","fireBasket","outdoorShower","gardenPond","gardenFountain","hangingChair","extensionLadder","birdTable","nestBox","birdBath","dogKennel","chickenCoop","rabbitHutch","beehive","insectHotel","climbingFrame","seesaw","basketballHoop","footballGoal","kayak","canoe","jetty","satelliteDish","tvAntenna","homeWindTurbine","kickScooter","electricScooter","cargoBike", "exerciseBall", "throwCushion", "wickerSofa", "wickerArmchair", "wickerTable", "woodCooker", "espressoMachine", "riceCooker", "blender", "fruitBowl", "iceMaker", "waterCooler", "bidet", "urinal", "bathroomScale", "terrarium", "catFlap", "punchingBag", "yogaMat", "dartboard", "footballTable", "pinballMachine", "arcadeMachine", "stageKeyboard", "babyGym", "barCabinet", "magazineRack", "keyCabinet", "backupPower", "streamingBox", "lavaLamp", "snowmobile", "surfboard", "waterScooter", "poolLadder", "poolRobot", "logSplitter", "chainsaw", "scaffold", "movingBoxes", "handWaterPump", "wateringCan", "growTunnel", "partyTent", "swingSeat", "gardenStatue", "gardenGnome", "beanBag", "headboard", "smartHub", "siren", "doorSensor", "smartPlug", "wallClock", "alarmClock", "exitSign", "grandPiano", "drumKit", "musicStand", "microphoneStand", "jukebox", "chessSet", "wallBars", "speedBall", "foldingScreen", "barCart", "pedestal", "writingBureau", "showerStool", "grabRail", "hospitalBed", "patientLift", "cleaningTrolley", "mopBucket", "airCompressor", "tyreRack", "skiRack", "benchVise", "trolleyJack", "gasBottle", "downpipe", "gutter", "windowShutter", "gardenWall", "snowman", "maypole", "teapot", "breadBin", "knifeBlock", "candleLantern", "scentedCandle", "remoteControl", "fireBlanket", "firstAidCabinet", "hamsterCage", "ashBucket", "ventilationUnit", "bathroomFan","topLoadWasher","doubleWallOven","ovenMicroHousing","topHandleBaseCabinet","wallBedClosed","wallBedOpen","kotatsu"];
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
  for (const hex of ['123456', '654321']) assert.ok(own.some((m) => m.split('__')[0].endsWith(hex)), 'uses the colour ' + hex);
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

test('five broken rows get an answer in plain words that says what to do', async () => {
  const good = registry.loftBed, says = (change) => checker.rowErrors('loftBed', {...good, ...change}, all);
  const one = (list, text) => { assert.equal(list.length, 1, list.join('; ')); assert.match(list[0], text); };
  one(says({m:['208 cm', 98, 185]}), /^m is three numbers without quotation marks, \[width, depth, height\] in centimetres.*Now it is \["208 cm",98,185\]$/);
  one(says({shelf:'bedz'}), /^shelf: there is no shelf "bedz"\. Did you mean "beds"\? The shelf is one of sofas, /);
  one(says({source:['photo', 'http://example.com/bed']}), /"http:\/\/example\.com\/bed" starts with http:\/\/: open the page with https:\/\/ and copy that address$/);
  const heavy = (...a) => { const made = buildObject(...a); return {...made, o: {...made.o, d: made.o.d.map((part) => ({...part, i: Array.from({length: 9}, () => [...part.i]).flat()}))}}; };
  one(checker.shape('loftBed', good, heavy).errors, /^\d{4} triangles, at most 1500: give round shapes fewer corners, and leave out what nobody sees$/);
  const text = await readFile(new URL('catalog.json', base), 'utf8'); assert.deepEqual(checker.textErrors(text), []);
  const again = text.replace('"types": {', () => `"types": {"loftBed": ${JSON.stringify(good)},`); assert.equal(Object.keys(JSON.parse(again).types).length, Object.keys(all.catalogue.types).length, 'JSON itself says nothing');
  one(checker.textErrors(again), /^loftBed: the id is in catalog\.json twice, on line \d+ and line \d+\. Only the last row would be used\. Give the new model an id of its own$/);
});

test('the checker finds a field or a shelf that is written twice, and says on which line the file breaks', () => {
  const says = (text) => checker.textErrors(text).join('; ');
  assert.equal(says('{"types": {"a": {"m": [1, 2, 3], "pal": {"m": "x: {\\" }"}}, "b": {"m": [4]}}}'), '');
  assert.match(says('{"types": {"a": {"m": [1],\n"m": [2]}}}'), /^a: m is written twice, on line 1 and line 2/); assert.match(says('{"shelves": {"a": {}, "a": {}}}'), /^shelf a: is in catalog\.json twice/);
  assert.match(says('{\n"a": 1\n"b": 2}'), /cannot be read: something is wrong on line 3 or just before it\. Often a comma/);
  assert.equal(checker.closest('sheds', ['beds', 'sheds']), 'sheds'); assert.equal(checker.closest('zzzzzz', ['beds', 'sheds']), undefined); assert.equal(checker.closest(7, ['beds']), undefined);
});

test('a type says where its size comes from, or why it needs no source, and few say neither', async () => {
  const good = registry.maple, says = (change) => checker.rowErrors('maple', {...good, ...change}, all).join('; ');
  assert.equal(registry.maple.noSource, 'plant'); assert.equal(registry.stairs.noSource, 'fitted'); assert.equal(says({}), '');
  for (const noSource of ['', 'unknown', true, null]) assert.match(says({noSource}), /noSource is "plant" for what grows, or "fitted"/); assert.match(says({source:['photo']}), /both source and noSource/);
  const missing = checker.withoutSource(all.catalogue.types); assert.ok(missing.length <= 40, missing.join(' ')); assert.deepEqual(checker.withoutSource({a:{}, b:{noSource:'plant'}, c:{source:['photo']}}), ['a']);
  const { rows } = await import(new URL('home-templates-plants.js', base)); assert.ok(rows.maple && Object.values(rows).every((row) => !('noSource' in row)), 'only in the catalogue itself');
});

test('a chosen piece of furniture is drawn for someone who only looks', async () => {
  const kit = await import(new URL('kit.js?viewer', base)), before = globalThis.fetch;
  globalThis.fetch = async (url) => ({ok:true, json:async () => JSON.parse(await readFile(url, 'utf8'))});
  try {
    const layer = Object.fromEntries(['nightstand', 'officechair', 'cornerSofaLeft'].map((type, k) => ['fm_look' + k, {type, nameLabel:type, x:k, y:0, z:0, aimDir:0, m:registry[type].m, f:registry[type].f}]));
    await kit.templates(layer); assert.equal(kit.layerOn({object:[], material:{}}, layer).d.object.length, 3);
  } finally { globalThis.fetch = before; }
});

/* ---- outdoors ---- */
test('a greenhouse is glass to look through, its floor is open for plants, and in winter there is snow on the roof and nowhere else', () => {
  const m = registry.greenhouse.m, build = (season) => buildObject('fm_test', {type:'greenhouse', m, f:registry.greenhouse.f, x:0, y:0, z:0}, 2.5, null, season), {o, material} = build({month:7, snow:false}), glass = o.d.filter((part) => material[part.m].o < 0.5);
  assert.equal(glass.length, 1); const [x, y, z] = [0, 1, 2].map((k) => extent(glass, k)); assert.ok(x[1] - x[0] > m[0] - 4 && y[1] - y[0] > m[2] - 10 && z[1] - z[0] > m[1] - 4, 'glass on every side and on the roof');
  for (const {p} of o.d) for (let i = 0; i < p.length; i += 3) assert.ok(p[i + 1] > 100 || Math.abs(p[i]) > m[0] / 2 - 5 || Math.abs(p[i + 2]) > m[1] / 2 - 5, 'nothing stands on the floor');
  const winter = build({month:1, snow:true}), snow = winter.o.d.filter((part) => part.m === 'fm_f4f8fd'); assert.equal(snow.length, 1); assert.equal(winter.o.d.length, o.d.length + 1); assert.ok(extent(snow, 1)[0] > m[2] * 0.6 && extent(snow, 1)[1] > extent(o.d, 1)[1]);
  assert.ok(!build(undefined).o.d.some((part) => part.m === 'fm_f4f8fd'), 'a thing without a season has no snow');
});
test('what has a tight roof outdoors gets snow on it and nowhere else, and the rest of the garden gets none', () => {
  for (const type of ['birdTable', 'nestBox', 'dogKennel', 'chickenCoop', 'rabbitHutch', 'beehive', 'insectHotel', 'climbingFrame']) { const white = parts(type).filter((part) => part.snow), h = registry[type].m[2]; assert.equal(white.length, 1, type); assert.ok(extent(white, 1)[0] > h * 0.5 && extent(white, 1)[1] > h * 0.98, `${type}: ${extent(white, 1)}`); }
  for (const type of ['gardenGate', 'doubleGate', 'wheelbarrow', 'rideOnMower', 'fireBowl', 'gardenPond', 'gardenFountain', 'hangingChair', 'extensionLadder', 'birdBath', 'seesaw', 'basketballHoop', 'footballGoal', 'kayak', 'canoe', 'jetty', 'satelliteDish', 'tvAntenna', 'homeWindTurbine', 'cargoBike']) assert.ok(!parts(type).some((part) => part.snow), type);
});
test('a gate stands in line with the fence of the catalogue: the same boards, rails, colours and depth, and the handle in 3D puts them edge to edge', async () => {
  const fence = registry.fence, near = (have, want, what) => have.forEach((v, k) => assert.ok(Math.abs(v - want[k]) <= 0.2, `${what}: ${have} should be ${want}`));
  const front = (type) => parts(type).filter((part) => part.m.split('__')[0].endsWith(registry[type].f[0].slice(1))), low = (type) => Math.min(...parts(type).filter((part) => part.m.split('__')[0].endsWith(registry[type].f[1].slice(1))).flatMap((part) => part.p.filter((_, i) => i % 3 === 1 && part.p[i] > 1)));
  for (const type of ['gardenGate', 'doubleGate']) {
    assert.deepEqual(registry[type].m.slice(1), fence.m.slice(1), type); assert.deepEqual(registry[type].f, fence.f, type); near(extent(front(type), 2), extent(front('fence'), 2), type + ' boards'); near(extent(front(type), 1), extent(front('fence'), 1), type + ' height'); near([low(type)], [low('fence')], type + ' lowest rail');
  }
  const { Methods } = await import(new URL('../custom_components/windowlit/www/windowlit/fn/handles.js', import.meta.url)), [b, d, h] = registry.gardenGate.m.map((v) => v / 100), other = { x1:0, x2:4, z1:1.96, z2:2.04, y1:0, y2:1.1 };
  for (const [x, want] of [[4.58, 4.5], [-0.44, -0.5]]) { const gate = { id:'g', x, z:2.03 }; Methods.prototype._handAlign.call({ _handOthers: () => [other] }, gate, { aimDir:0, b, d, y1:0, y2:h }, 0.12); assert.ok(Math.abs(gate.x - want) < 1e-9 && Math.abs(gate.z - 2) < 1e-9, `${x}: ${gate.x} ${gate.z}`); }
});
test('the roof of a barrel sauna and a motorhome is a part of its own that turns white, like that of a shed', () => {
  for (const type of ['barrelSauna', 'motorhome']) { const white = parts(type).filter((part) => part.snow), h = registry[type].m[2]; assert.equal(white.length, 1, type); assert.ok(extent(white, 1)[0] > h * 0.5 && extent(white, 1)[1] > h * 0.95, type); }
  for (const type of ['flagpole', 'snowBlower', 'boatOnTrailer', 'quadBike', 'rotaryDryer', 'gardenSlide']) assert.ok(!parts(type).some((part) => part.snow), type);
});

/* ---- families: one drawing, many sizes ---- */
const parts = (type, m = registry[type].m) => buildObject('fm_test', {type, m, f:registry[type].f, x:0, y:0, z:0}).o.d;
const count = (type, m, hex) => parts(type, m).filter((part) => !hex || part.m.split('__')[0].endsWith(hex)).reduce((n, part) => n + part.i.length / 3, 0);
const sizes = {
  garageDoorOpener: [[19, 325, 22], [19, 300, 22], [22, 360, 25]], irrigationController: [[23.1, 3.6, 14], [30, 12, 25]], irrigationValve: [[11.1, 8.4, 11.4], [14.6, 8.4, 11.4]], submersiblePump: [[18.5, 17.5, 22.5], [20, 19, 30]], poolHeater: [[86.4, 35.9, 64.8], [42, 29, 43], [108.4, 42.9, 94.8]], powerStrip: [[36, 6.3, 3.8], [28, 5, 4], [60, 6.3, 4]], baseboardHeater: [[61, 6.4, 17.1], [122, 6.4, 17.1], [244, 6.4, 17.1]], airQualityMonitor: [[17, 3.3, 9], [12, 3.3, 12]], smartDisplay: [[17.7, 7, 12], [25, 10, 17.4]],
  petFeeder: [[33, 31.8, 38.1], [20, 30, 32]], wallFireplace: [[127, 14, 54.4], [91, 14, 46], [183, 15, 56]], carMinivan: [[517, 199, 174], [470, 185, 175]], carCrossover: [[475, 192, 162], [443, 185, 157], [500, 198, 168]], dogCrate: [[48, 61, 53], [71, 107, 76], [76, 122, 84]], homeElevator: [[105, 76.5, 239], [105, 76.5, 260], [96, 125, 239]], spaceHeater: [[18.4, 21.6, 58.4], [24, 24, 40]],
  breakerPanel: [[36, 9.5, 60], [36.2, 10.2, 109.2]], furnace: [[35.6, 71, 84], [62, 74.3, 101]], windowAirConditioner: [[47, 40, 34], [66, 71, 46]], waterSoftener: [[24, 40, 45], [32, 50, 112]], solarWaterHeater: [[120, 199, 151], [272.5, 199.4, 151.2]], waterTank: [[79, 79, 218], [110, 110, 140], [155, 155, 160], [140, 140, 89.5]],
  rollerShutter: [[60, 14, 60], [120, 16.5, 150], [250, 20.5, 240]], poolPump: [[55, 23, 28], [66, 29, 30]], portableGenerator: [[51, 29, 42], [76, 58, 60]], mosquitoNet: [[90, 200, 130], [180, 200, 150], [160, 210, 200]], squatToilet: [[45, 60, 21], [45, 60, 3], [55, 68, 25]], tatami: [[88, 176, 5.5], [95.5, 191, 6], [88, 88, 5.5], [176, 88, 1.5]],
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
  floorSpeaker: [[17, 25, 80], [40, 50, 135]], soundbar: [[55, 9, 6], [125, 14, 9]], projectorScreen: [[201.6, 8, 164], [277, 8, 173], [336, 8.8, 218]], dogBed: [[60, 48, 17], [87.5, 55.5, 21], [130, 95, 30]], wineFridge: [[30, 53, 82], [59, 67, 175]], patternedRug: [[80, 150, 1], [160, 230, 1], [300, 200, 1], [300, 400, 1.4]], squarePouffe: [[40, 40, 40], [60, 60, 38]],
  greenhouse: [[128, 193, 195], [193, 257, 196], [257, 440, 230], [300, 600, 260]], gardenSlide: [[183, 60, 128], [320, 70, 200]], flagpole: [[35, 35, 600], [35, 35, 1000], [40, 40, 1200]], rotaryDryer: [[240, 240, 180], [310, 310, 200]], barrelSauna: [[185, 236, 194.5], [194, 223, 204], [220, 180, 220], [220, 400, 220]],
  tripodKettleGrill: [[47, 52, 90], [65, 74, 106]], snowBlower: [[120, 53, 95], [160, 76, 110]], motorhome: [[599, 220, 280], [750, 232, 295]], boatOnTrailer: [[480, 170, 160], [680, 230, 220]], quadBike: [[183, 107, 110], [231, 121, 125]],
  smokeAlarm: [[10, 10, 3.6], [15, 15, 6]], bulletCamera: [[6, 15, 7], [9, 30, 12]], domeCamera: [[9, 9, 7.5], [15, 15, 12]], videoDoorbell: [[4, 2.3, 12.5], [10, 3, 18]], smartLock: [[5.7, 5.7, 5.7], [7, 6, 15]], alarmPanel: [[8, 1.5, 12], [16, 2.5, 22]], wifiRouter: [[15, 10, 12], [33, 22, 19]], meshNode: [[9, 9, 9], [12, 12, 20]],
  networkCabinet: [[54, 45, 37], [60, 60, 64.3], [60, 80, 200]], nasBox: [[10.8, 22.3, 16.5], [23, 22.3, 16.6], [34, 24, 17]], weatherStation: [[47.5, 11.8, 120], [47.5, 11.8, 300]], robotVacuum: [[32, 32, 8], [35, 35, 10.3]], portableAirConditioner: [[34, 32, 68], [47, 40, 85]], patioHeater: [[76, 76, 210], [90, 90, 230]], infraredHeater: [[40, 8, 15], [130, 9, 18]], humidifier: [[17, 17, 25], [28, 22, 40]], ceilingFan: [[91, 91, 30], [152, 152, 45]], coffeeMaker: [[18, 25, 30], [36, 20, 40]],
  recyclingBins: [[40, 30, 45], [90, 40, 60]], floorMirror: [[40, 35, 150], [80, 45, 180]], safe: [[31, 20, 20], [45, 40, 60]], suitcase: [[40, 20, 55], [52, 32, 78]], roundTiledStove: [[60, 60, 200], [77, 77, 230], [90, 90, 260]], cornerTiledStove: [[65, 65, 210], [90, 90, 250]], subwoofer: [[25, 28, 27], [42, 48, 45]],
  billiardTable: [[193, 109, 79], [224, 127, 80], [284, 157, 80]], playpen: [[90, 90, 70], [130, 100, 75], [200, 150, 68]], teepee: [[100, 100, 140], [140, 140, 180]], accessRamp: [[75, 90, 7], [90, 180, 15], [100, 300, 25]],
  stairLiftRight: [[260, 65, 270], [300, 65, 290], [400, 65, 320]], stairLiftLeft: [[260, 65, 270], [300, 65, 290], [400, 65, 320]], adventCandlestick: [[30, 4, 25], [45, 6, 38]], adventStar: [[45, 14, 60], [75, 20, 95]], christmasTree: [[80, 80, 120], [110, 110, 180], [150, 150, 240]],
  dryingRack: [[140, 50, 90], [200, 60, 110]], ironingBoard: [[110, 30, 80], [150, 45, 100]], laundryBasket: [[35, 35, 45], [60, 40, 65]], wallDryingRack: [[50, 30, 18], [120, 60, 25]],
  gardenGate: [[80, 8, 90], [120, 8, 180]], doubleGate: [[250, 8, 100], [400, 10, 180]], extensionLadder: [[80, 80, 250], [120, 150, 560]], gardenPond: [[150, 100, 15], [500, 300, 20]], hangingChair: [[95, 95, 190], [125, 120, 205]], fireBowl: [[60, 60, 25], [100, 100, 40]],
  chickenCoop: [[170, 75, 110], [300, 130, 180]], rabbitHutch: [[90, 45, 80], [180, 65, 120]], dogKennel: [[60, 65, 65], [100, 120, 110]], insectHotel: [[25, 10, 40], [70, 20, 150]], climbingFrame: [[250, 150, 260], [450, 200, 330]], footballGoal: [[180, 90, 120], [500, 150, 200], [732, 200, 244]], basketballHoop: [[80, 120, 230], [122, 180, 395]],
  kayak: [[280, 70, 35], [530, 56, 40]], canoe: [[400, 85, 50], [520, 95, 60]], jetty: [[150, 300, 40], [300, 1000, 60]], satelliteDish: [[55, 50, 60], [110, 80, 120]], tvAntenna: [[40, 60, 100], [60, 110, 300]], homeWindTurbine: [[200, 100, 700], [450, 200, 2000]], kickScooter: [[65, 32, 80], [95, 45, 110]], electricScooter: [[105, 45, 110], [125, 65, 130]], cargoBike: [[215, 62, 105], [274, 88, 120]],
};
for (const [type, list] of Object.entries(sizes)) test('family in real sizes: ' + type, () => { for (const m of list) assert.deepEqual(checker.shape(type, registry[type], buildObject, m).errors, [], `${type} ${m}`); });

/* ---- older models that once missed their size: they follow a smaller and a larger size too ---- */
const corrected = "faucet spaPump concretePlanter island islandFull boxSpringBed vanityUnit rainShower compactBasin photoFridge kidsTableSet quiltedHammock car radiator wallLamp trackRail chandelier ceilingFixture robotMower yardMailbox yardSpa yardWoodStore yardPlayhouse yardNeighbourShed yardGrillGas yardBin mirror towelRail fireplace stairs returnStairs stairPost tv trampoline playhouse flowerbed powerRack weightBench legPress treadmill gymRings carModel roundTub stoneGrill stoneGrill2 paellaGrill foldingChair octagonTable cantileverParasol slatFence deckStairs".split(" ");
for (const type of corrected) test('corrected model: ' + type, () => { for (const scale of [0.75, 1, 1.3]) { const m = registry[type].m.map((v) => Math.round(v * scale)); assert.deepEqual(checker.shape(type, registry[type], buildObject, m).errors, [], `${type} ${m}`); } });

test('the flue of a stove reaches the ceiling, and the stove keeps its own height', () => {
  const top = (roof) => extent(buildObject('fm_test', {type:'fireplace', m:registry.fireplace.m, x:0, y:0, z:0}, roof).o.d, 1)[1];
  assert.equal(top(2.7), 270); assert.equal(top(2.4), 240); assert.equal(top(1), registry.fireplace.m[2]);
});

test('a staircase ends at the height between the floors, with a handrail on the way up', () => {
  for (const type of ['stairs', 'stairPost', 'returnStairs']) for (const h of [220, 250, 300]) {
    const [b, d] = registry[type].m, model = buildObject('fm_test', {type, m:[b, d, h], f:registry[type].f, x:0, y:0, z:0}).o.d, rail = model.find((part) => part.m.split('__')[0].endsWith(registry[type].f[1].slice(1))), steps = model.find((part) => part !== rail);
    assert.equal(extent([steps], 1)[1], h); const top = extent([rail], 1)[1]; assert.ok(top <= h && top > h * 0.75, `${type} ${h}: handrail to ${top}`);
  }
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
const cells = (type, m) => parts(type, m).find((part) => part.m.split('__')[0].endsWith(registry[type].f[1].slice(1)));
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
  for (const [type, kind] of [['awningOpen', 'cover'], ['awningClosed', 'cover'], ['externalBlind', 'cover'], ['airHeatPumpIndoorUnit', 'climate']]) { assert.equal([].concat(registry[type].linking)[0], kind); assert.ok(buildObject('fm_test', {type, m:registry[type].m, f:registry[type].f, ent:kind + '.test', x:0, y:0, z:0}).o.d.length); }
});

/* ---- vehicles: the outline tells which car it is, from the side ---- */
/* The highest point of the body in a slice, k = how far from the nose (0) to the tail (1). */
const roofAt = (type, k) => { const [L, , H] = registry[type].m, u = (k - 0.5) * L; return Math.max(...parts(type).filter((part) => !part.m.split('__')[0].endsWith(registry[type].f[1].slice(1))).flatMap(({ p, i }) => { const out = []; for (let t = 0; t < i.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const [q, r] = [i[t + a] * 3, i[t + b] * 3], s = (u - p[q]) / (p[r] - p[q]); if (s >= 0 && s <= 1) out.push(p[q + 1] + (p[r + 1] - p[q + 1]) * s); } return out; })) / H; };
test('the cars have different outlines, and all noses point the same way as on the family SUV', () => {
  for (const type of ['suvCar', 'carHatchback', 'carEstate', 'carSedan', 'carSmallElectric', 'carVan', 'carPickup', 'carCrossover']) { const tail = parts(type).filter((part) => part.m.endsWith(registry[type].pal.tail.slice(1))).flatMap((part) => part.p.filter((_, i) => i % 3 === 0)); assert.ok(tail.length && Math.min(...tail) > 0.4 * registry[type].m[0], type + ' has its rear lamps to the right'); assert.ok(roofAt(type, 0.08) < 0.7, type + ' has a low nose to the left'); }
  assert.ok(roofAt('carEstate', 0.9) > 0.9); assert.ok(roofAt('carHatchback', 0.9) > 0.9); assert.ok(roofAt('carSedan', 0.9) < 0.75); assert.ok(roofAt('carSmallElectric', 0.93) < 0.8); assert.ok(roofAt('carCrossover', 0.5) > 0.97 && roofAt('carCrossover', 0.75) > 0.85 && roofAt('carCrossover', 0.92) < 0.72, 'one slope from the top to the tail'); assert.ok(roofAt('carVan', 0.4) > 0.97 && roofAt('carVan', 0.95) > 0.95); assert.ok(roofAt('carPickup', 0.5) > 0.95 && roofAt('carPickup', 0.8) < 0.7);
});
test('wheels stay round when a bicycle becomes longer, and a rack gets one place for every 35 cm', () => {
  const [b, d, h] = registry.bicycle.m, x = parts('bicycle', [b * 1.2, d, h]).filter((part) => part.m.endsWith(registry.bicycle.f[1].slice(1))).flatMap(({ p }) => p.filter((_, i) => i % 3 === 0 && p[i + 1] < 36)), nose = Math.min(...x);
  assert.ok(Math.abs(Math.max(...x.filter((v) => v < nose + 90)) - nose - 2 * 34.6) < 2.5);
  const bars = (m) => count('bikeRack', [m, 39, 41.5], registry.bikeRack.f[0].slice(1)); assert.equal(bars(210) - bars(175), bars(175) - bars(140)); assert.ok(bars(175) > bars(140));
});

/* ---- smart things ---- */
test('a smart thing lands where it is at home: on the ceiling, on the wall, on a table or on the floor', () => {
  const at = { ceiling: 'smokeAlarm domeCamera ceilingFan ceilingMotionSensor', wall: 'motionSensor cornerMotionSensor bulletCamera videoDoorbell smartLock alarmPanel networkCabinet infraredHeater', surface: 'wifiRouter meshNode nasBox humidifier coffeeMaker', floor: 'weatherStation robotVacuum portableAirConditioner patioHeater' };
  for (const [place, list] of Object.entries(at)) for (const type of list.split(' ')) { const r = registry[type]; assert.equal(r.modeKey, { ceiling: 'roof', surface: 'surface' }[place] || 'floor', type); assert.equal(r.mount, { ceiling: 'ceiling', wall: 'wall' }[place], type); assert.equal(r.up > 0, place === 'wall', type); assert.ok(all.types[type].source?.[0].startsWith('https://'), type); }
  for (const [type, low, high] of [['smartLock', 80, 110], ['videoDoorbell', 100, 140], ['alarmPanel', 120, 150], ['bulletCamera', 200, 260], ['motionSensor', 200, 240], ['cornerMotionSensor', 200, 300]]) assert.ok(registry[type].up >= low && registry[type].up <= high, `${type} ${registry[type].up}`);
});
test('a network storage box has a bay for every hard drive, and a server cabinet can stand on the floor', () => {
  assert.ok(count('nasBox', [34, 24, 17]) > count('nasBox', [19.9, 22.3, 16.6]) && count('nasBox', [19.9, 22.3, 16.6]) > count('nasBox', [10.8, 22.3, 16.5]));
  assert.ok(Math.abs(extent(parts('networkCabinet', [60, 80, 200]), 1)[0]) < 1);
});

/* ---- everyday things ---- */
test('small things on a worktop or a shelf are light, and twelve of them weigh less than four ordinary models may', () => {
  const small = ['kettle', 'toaster', 'airFryer', 'standMixer', 'dishRack', 'gameConsole', 'amplifier', 'adventCandlestick']; let sum = 0;
  for (const type of small) { assert.equal(registry[type].modeKey, 'surface', type); assert.ok(count(type) <= 400, `${type} has ${count(type)} triangles`); }
  for (const type of [...small, ...small.slice(0, 4)]) sum += count(type); assert.ok(sum <= 4800, String(sum));
  const later = ['espressoMachine', 'riceCooker', 'blender', 'fruitBowl', 'iceMaker', 'streamingBox']; for (const type of later) { assert.equal(registry[type].modeKey, 'surface', type); assert.ok(count(type) <= 400, `${type} has ${count(type)} triangles`); }
  assert.ok([...later, ...later].reduce((n, type) => n + count(type), 0) <= 4800);
});
test('what heats, and a machine on the worktop, cannot be switched on by a tap in 3D', () => { for (const type of ['kettle', 'toaster', 'airFryer', 'standMixer', 'subwoofer', 'stairLiftRight', 'stairLiftLeft']) assert.ok(!('linking' in registry[type]), type); for (const type of ['roundTiledStove', 'cornerTiledStove', 'fireplace', 'hoodedFireplace', 'cornerBrickFireplace']) assert.ok(registry[type].linking.length && !registry[type].linking.some((d) => /^(switch|light|fan|input_boolean)$/.test(d)), type); for (const type of ['amplifier', 'gameConsole', 'streamingBox']) assert.deepEqual(registry[type].linking, ['media_player']); });
test('nothing in the catalogue that heats, waters or moves can follow a switch', () => { for (const type of ['saunaHeater', 'barrelSauna', 'aquarium', 'lawnSprinkler', 'sitStandDesk', 'backupPower', 'litterBox', 'catFlap', 'bed', 'appliance']) assert.ok(registry[type].linking.length && ![].concat(registry[type].linking).some((d) => /^(switch|light|input_boolean|fan)$/.test(d)), type); });
test('at Christmas only the candles, the star and the small lights shine, and a tree without lights is the same as before', () => {
  const build = (type) => { const { o, material } = buildObject('fm_test', { type, m: registry[type].m, f: registry[type].f, ent: 'light.test', x: 0, y: 0, z: 0 }); return { lit: o.d.filter((part) => !part.dark), dark: o.d.filter((part) => part.dark), material }; };
  const reach = (list, k) => { const [a, b] = extent(list, k); return b - a; };
  const stick = build('adventCandlestick'), h = registry.adventCandlestick.m[2]; assert.ok(extent(stick.lit, 1)[0] > h * 0.4, 'only the tips of the candles'); assert.ok(extent(stick.dark, 1)[0] < 0.5); assert.ok(reach(stick.lit, 0) > registry.adventCandlestick.m[0] * 0.8, 'from side to side');
  const star = build('adventStar'); assert.ok(reach(star.lit, 0) > registry.adventStar.m[0] * 0.9, 'the whole star'); assert.ok(extent(star.dark, 1)[1] > extent(star.lit, 1)[1], 'the cord goes on above it'); assert.ok(reach(star.dark, 0) < 5);
  const tree = build('christmasTree'), of = (list) => list.reduce((n, part) => n + part.i.length / 3, 0); assert.ok(of(tree.lit) < of(tree.dark), 'the lights, not the branches'); assert.ok(extent(tree.lit, 1)[1] > registry.christmasTree.m[2] - 1 && extent(tree.lit, 1)[0] < registry.christmasTree.m[2] * 0.4, 'from the lowest branches to the star');
  for (const { lit } of [stick, star, tree]) assert.equal(new Set(lit.map((part) => part.m)).size, 1, 'one colour of light');
  assert.ok(!('linking' in registry.spruce) && registry.spruce.group !== 'Lighting');
});
test('a stair lift goes along the stairs in the catalogue, and left is right turned over', () => {
  const [b, , h] = registry.stairs.m, x = (type) => extent(parts(type), 0); assert.deepEqual(registry.stairLiftLeft.m, registry.stairLiftRight.m); assert.equal(count('stairLiftLeft'), count('stairLiftRight')); assert.deepEqual(x('stairLiftLeft').map(Math.round), x('stairLiftRight').map((v) => -Math.round(v)).reverse());
  assert.ok(registry.stairLiftRight.m[0] >= b && registry.stairLiftRight.m[2] >= h, 'the rail is as long as the stairs');
});
test('a tool, a vehicle, a machine or a game cannot be switched on by a tap in 3D, and only the lava lamp of the new things is a lamp', () => {
  for (const type of ['woodCooker', 'poolRobot']) assert.ok(registry[type].linking.length && !registry[type].linking.some((d) => /^(switch|light|fan|input_boolean)$/.test(d)), type);
  for (const type of ['espressoMachine', 'riceCooker', 'blender', 'iceMaker', 'waterCooler', 'chainsaw', 'logSplitter', 'snowmobile', 'waterScooter', 'pinballMachine', 'arcadeMachine', 'handWaterPump']) assert.ok(!('linking' in registry[type]), type);
  assert.deepEqual([].concat(registry.lavaLamp.linking), ['light']);
});
test('a dartboard hangs with its middle at 173 cm, and a pool ladder has its feet at the bottom of the pool', () => {
  const [low, high] = extent(parts('dartboard'), 1); assert.ok(Math.abs(registry.dartboard.up + (low + high) / 2 - 173) < 2, `${registry.dartboard.up + (low + high) / 2}`); assert.ok(Math.abs(extent(parts('poolLadder'), 1)[0]) < 2);
});
test('a stack of moving boxes gets one more box when it is higher, and a party tent more posts when it is longer', () => {
  assert.ok(count('movingBoxes', [60, 40, 120]) > count('movingBoxes', [60, 40, 80]) && count('movingBoxes', [60, 40, 80]) > count('movingBoxes', [60, 40, 40])); assert.ok(count('partyTent', [800, 300, 255]) > count('partyTent', [400, 300, 255]));
});
test('a home fetches little for one thing: a bed does not bring the desks, nor a car charger the greenhouse', async () => {
  const { PARTS, partsFor } = await import(new URL('home-templates-parts.js', base)), of = (...list) => partsFor(Object.fromEntries(list.map((type, k) => ['fm_' + k, { type }])));
  const size = async (part) => (await readFile(new URL(`home-templates-${part}.js`, base), 'utf8')).replaceAll('\r', '').length;
  for (const [types, part] of [[['boxSpringBed', 'loftBed', 'drawerNightTable'], 'beds'], [['familySofa', 'ropeWingChair', 'squarePouffe'], 'seating'], [['solidWoodTable', 'curvedBackChair'], 'furniture'], [['cubeShelf', 'flapShoeCabinet', 'clothesRail'], 'storage'], [['sitStandDesk', 'officechair'], 'office'], [['slattedCot', 'toyStorage'], 'kids'],
    [['evCharger', 'solarRoofPanels', 'heatPumpOutdoorUnit'], 'energy'], [['awningOpen', 'entrancePorch', 'roofHatch'], 'facade'], [['greenhouse', 'pitchedShed'], 'sheds'], [['flagpole', 'hoseReel'], 'grounds'], [['suvCar'], 'suv'], [['wickerSofa', 'foldedParasol'], 'outdoor']]) {
    assert.deepEqual(of(...types), [part]); assert.ok(await size(part) <= 25000, `${part} is larger than 25 kB: divide it, see CATALOGUE.md`);
  }
  assert.ok(await size('beds') < 12000); assert.ok(await size('energy') < 12000); assert.ok(PARTS.furniture && PARTS.outdoor);
});
test('a new size in the catalogue is for new things: what stands in a home keeps the size that is saved with it', async () => {
  const own = new Set(), mine = Object.values(registry).map((row) => [row, row.m]);
  for (const id of ['flat-2-rooms', 'flat-two-levels', 'studio-stairs', 'villa-1-storey', 'show-home']) {
    const home = JSON.parse(await readFile(new URL(`../demo_homes/${id}.json`, base), 'utf8')), things = Object.values(home.furniture || home.items).filter((u) => registry[u.type]);
    const draw = () => things.map((u) => JSON.stringify(buildObject('fm_test', { y: 0, ...u }, home.ceilHeight).o.d)), before = draw();
    assert.ok(things.length > 5); for (const u of things) { assert.ok(validOnesMeasure(u.m, registry[u.type]), `${id}: ${u.type} has no size of its own`); if (String(u.m) !== String(registry[u.type].m)) own.add(u.type); }
    try { for (const [row, m] of mine) row.m = m.map((v) => v * 1.5); assert.deepEqual(draw(), before, id); } finally { for (const [row, m] of mine) row.m = m; }
  }
  assert.ok(own.size > 5);
});
test('boards, stripes and edges are tones of the colour that is picked, and glass is seen through', () => {
  const draw = (type, f) => buildObject('fm_test', { type, m: registry[type].m, f, x: 0, y: 0, z: 0 }), colours = (type, f) => Object.values(draw(type, f).material).map((q) => q.c).sort();
  const grey = (c) => c.slice(1, 3) === c.slice(3, 5) && c.slice(3, 5) === c.slice(5, 7);
  for (const [type, least] of [['solidWoodTable', 5], ['stripedRug', 6]]) {
    const own = colours(type, ['#808080', '#404040']); assert.ok(own.length >= least && own.every(grey), `${type}: ${own}`); assert.ok(own.includes('#808080') && own.includes('#404040'));
    assert.ok(colours(type, ['#ffffff', '#000000']).every((c) => /^#[0-9a-f]{6}$/.test(c)), type);
  }
  const { o, material } = draw('showerGlassStay', ['#303030', '#9ccbea']), glass = o.d.find((q) => material[q.m].o < 1);
  assert.equal(material[glass.m].c, '#9ccbea'); assert.ok(Object.values(material).some((q) => q.c === '#303030' && q.o === undefined), 'the frame is solid');
  const spots = (b, d) => new Set(buildObject('fm_test', { type: 'spottedRug', m: [b, d, 1], f: ['#ffffff', '#000000'], x: 0, y: 0, z: 0 }).o.d.find((q) => q.m === 'fm_000000').i.filter((_, j) => j % 3 === 0)).size;   // every triangle of a spot starts in the same corner
  assert.equal(spots(300, 70), 7, 'one row on a runner'); assert.equal(spots(200, 165), 15, 'three rows on a wide rug');
});
test('the small new things are light, and only what a tap may switch can be switched', () => {
  for (const type of ['smartHub', 'alarmClock', 'chessSet', 'teapot', 'breadBin', 'knifeBlock', 'scentedCandle', 'remoteControl', 'benchVise', 'siren', 'doorSensor', 'smartPlug']) assert.ok(count(type) <= 400, `${type} has ${count(type)} triangles`);
  for (const type of ['airCompressor', 'gasBottle', 'patientLift', 'hospitalBed', 'jukebox', 'trolleyJack', 'exitSign', 'firstAidCabinet', 'fireBlanket', 'remoteControl', 'alarmClock', 'wallClock']) assert.ok(!('linking' in registry[type]), type);
  for (const type of ['siren', 'doorSensor', 'smartHub', 'motionSensor', 'cornerMotionSensor', 'ceilingMotionSensor']) assert.deepEqual([].concat(registry[type].linking), ['binary_sensor'], type); assert.deepEqual(registry.smartPlug.linking, ['switch', 'binary_sensor']); assert.deepEqual([registry.robotVacuum.linking, registry.robotMower.linking].flat(), ['vacuum', 'lawn_mower']);
});
test('wall bars get a bar for every 15 cm, a gutter a hook for every 60 cm, a retaining wall more blocks and a headboard more cushions', () => {
  for (const [type, small, large] of [['wallBars', [85, 11, 200], [85, 11, 260]], ['gutter', [200, 13, 9], [500, 13, 9]], ['gardenWall', [200, 30, 40], [400, 30, 80]], ['headboard', [90, 10, 110], [180, 10, 110]], ['downpipe', [10, 22, 220], [10, 22, 500]], ['windowShutter', [38, 2.5, 80], [38, 2.5, 160]]]) assert.ok(count(type, large) > count(type, small), type);
});
test('a ventilation unit and a fan in the bathroom hang below a ceiling of 240 cm, and an outdoor gutter hangs above a window', () => {
  for (const type of ['ventilationUnit', 'bathroomFan', 'siren', 'exitSign']) assert.ok(registry[type].mount === 'wall' && registry[type].up + registry[type].m[2] <= 240, type); assert.ok(registry.gutter.place === 'outdoor' && registry.gutter.up >= 210);
});

/* A shed with eaves all round is a type of its own for each side of the door: a saved thing has a type, a size and colours, and no other choices. */
test('the shed with eaves: the door on the side its name says, a roof that sticks out all round, and the plain shed as it always was', () => {
  const m = [450, 320, 270], shape = (type) => buildObject('fm_test', { type, m, f: registry[type].f, x: 0, y: 0, z: 0 }).o.d, span = (d, axis) => { const v = d.flatMap((q) => q.p.filter((_, i) => i % 3 === axis)); return [Math.min(...v), Math.max(...v)]; };
  for (const [type, side] of [['eavesShedLeft', -1], ['eavesShedRight', 1]]) {
    const d = shape(type), roof = d.filter((q) => q.snow), walls = d.filter((q) => !q.snow); assert.equal(roof.length, 1, type + ': only the roof turns white');
    for (const axis of [0, 2]) { const r = span(roof, axis), w = span(walls, axis); assert.ok(r[0] < w[0] - 5 && r[1] > w[1] + 5, `${type}: eaves on both sides, axis ${axis}`); }
    assert.ok(d.reduce((n, q) => n + q.i.length / 3, 0) <= 150);
  }
  const mirrored = (d) => d.flatMap((q) => Array.from({ length: q.p.length / 3 }, (_, i) => [-q.p[3 * i], q.p[3 * i + 1], q.p[3 * i + 2]].map((v) => Math.round(v * 10) / 10 + 0).join())).sort(), as = (d) => d.flatMap((q) => Array.from({ length: q.p.length / 3 }, (_, i) => q.p.slice(3 * i, 3 * i + 3).map((v) => Math.round(v * 10) / 10 + 0).join())).sort();
  assert.deepEqual([...new Set(mirrored(shape('eavesShedLeft')))], [...new Set(as(shape('eavesShedRight')))], 'one is the other in a mirror'); assert.notDeepEqual([...new Set(as(shape('eavesShedLeft')))], [...new Set(as(shape('eavesShedRight')))]);
  assert.equal(createHash('sha256').update(JSON.stringify(buildObject('fm_test', { type: 'pitchedShed', m: [300, 200, 230], f: ['#8f3b2e', '#fdfbf6'], x: 0, y: 0, z: 0 }).o.d)).digest('hex'), '57bc28d16d5ebb534875dfefb62f69c8007d4f0631f8c3c0117c57d978061d06', 'a saved shed looks as before');
});
