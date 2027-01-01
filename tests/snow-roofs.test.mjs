/* Roofs and lids that lie open to the sky turn white in winter, and everything else outdoors has a reason not to. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
globalThis.self ??= globalThis;
const F = '../custom_components/windowlit/www/windowlit/fn/', { TYPES, buildObject, types } = await import(F + 'kit.js'); await types(async (p) => JSON.parse(await readFile(new URL(F + p, import.meta.url), 'utf8')));
const make = (type, more = {}) => buildObject('fm_x', { type, m: TYPES[type].m, f: TYPES[type].f, x: 0, y: 0, z: 0, ...more }), words = (s) => s.split(' ');
const faces = (parts) => parts.flatMap((q) => Array.from({ length: q.i.length / 3 }, (_, t) => { const [a, b, c] = [0, 1, 2].map((j) => q.p.slice(q.i[3 * t + j] * 3, q.i[3 * t + j] * 3 + 3)), up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), all = Math.hypot(up, (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); return { a, b, c, up, flat: Math.abs(up) / (all || 1), mid: [0, 1, 2].map((j) => (a[j] + b[j] + c[j]) / 3) }; }));
/* How far above the point the highest face of the thing is, straight up. */
const above = (list, [x, h, z]) => Math.max(0, ...list.filter((t) => Math.abs(t.up) > 0.01).map(({ a, b, c, up }) => { const p = ((b[2] - z) * (c[0] - x) - (b[0] - x) * (c[2] - z)) / up, q = ((c[2] - z) * (a[0] - x) - (c[0] - x) * (a[2] - z)) / up, r = 1 - p - q; return p > 0 && q > 0 && r > 0 ? p * a[1] + q * b[1] + r * c[1] - h : 0; }));

/* The share of the ground the snow covers at least. */
const WHITE = { woodshed: 0.95, entrancePorch: 0.8, caravan: 0.6, parcelBox: 0.9, mailboxBank: 0.95, cableCabinet: 0.95, electricityMeterCabinet: 0.95, yardMailbox: 0.95, wasteBin: 0.95, yardBin: 0.9, sortingBin: 0.9, compost: 0.95, rainbarrel: 0.95, cushionbox: 0.95, mowerDock: 0.95,
  roofHatch: 0.65, roundSpaCover: 0.6, roundTub: 0.5, kettleGrill: 0.4, yardGrill: 0.65, yardGrillGas: 0.6, gasGrill: 0.4, tripodKettleGrill: 0.35, swingSeat: 0.9, parasol: 0.65, cantileverParasol: 0.45, waterTank: 0.5 };
const WITHOUT = {
  'glass, plastic or panels that are looked at or through': 'growTunnel solarRoofPanels solarGroundPanels solarWaterHeater',
  'plants without seasons, drawn as one green shape': 'shrub hedge flowerbed',
  'ground, floors, steps and earth': 'tiles yardSteppingStone plankDeck deckStairs deckStep gardenEdging jetty mowZone raisedBed yardRaisedBed concretePlanter grassPlanter',
  'open water': 'hotTub pool yardSpa gardenPond gardenFountain birdBath poolLadder poolRobot',
  'tables, benches, seats and worktops': 'picnic sunLounger framedSofa foldingChair octagonTable loungeSofa loungeArmchair loungeTable quiltedHammock kidsPicnicTable plankGardenTable ropeLoungeSeat bandedBowlChair squareTubeSofa wickerSofa wickerArmchair wickerTable hangingChair workBench blockCounter gasPrepTable wheeledPrepCart outdoorkitchen yardOutdoorKitchen',
  'open hearths, ovens, chimneys and machines that are warm': 'grill pizzaOven pizzaOven2 stoneGrill stoneGrill2 paellaGrill fireBowl fireBasket patioHeater coveredChimney roofVentPipe heatPumpOutdoorUnit evCharger spaPump poolPump poolHeater portableGenerator',
  'only sides, posts, bars and thin edges': 'fence slatFence deckRail plinthTrim crossBracedDoor lyingBoardCladding lyingSlatScreen climbingTrellis gardenWall gardenGate doubleGate flagpole rotaryDryer weatherStation outdoorShower basketballHoop footballGoal satelliteDish tvAntenna homeWindTurbine roofLadder snowGuard downpipe gutter windowShutter rollerShutter externalBlind maypole scaffold extensionLadder foldedParasol yardParasol',
  'cloth that is rolled in, and then has a case of its own': 'awningOpen awningClosed',
  'vehicles in use, and what goes on them': 'car carModel suvCar carHatchback carEstate carSedan carSmallElectric carVan carMinivan carCrossover carPickup roofBox bikeRack utilityTrailer boatOnTrailer quadBike snowmobile waterScooter motorcycle moped bicycle electricBicycle cargoBike kickScooter electricScooter pram kayak canoe sailingDinghy surfboard',
  'tools, toys and small things without a roof or a lid': 'trampoline yardTrampoline swing yardSwing gardenSlide seesaw robotMower rideOnMower snowBlower wheelbarrow pressureWasher lawnSprinkler hoseReel logSplitter chainsaw hedgeTrimmer tableSaw drillPress handWaterPump wateringCan airCompressor tyreRack skiRack benchVise trolleyJack gasBottle gardenStatue gardenGnome parcel parcelPile',
  'white already': 'snowman',
};

test('a roof or a lid under the open sky has one white part, of the colour it had, and nothing else turns white', () => {
  for (const [type, share] of Object.entries(WHITE)) for (const more of [{}, { aimDir: 130, x: 2, y: 0.5, z: 1 }]) {
    const { o } = make(type, more), white = o.d.filter((q) => q.snow), all = faces(o.d), top = faces(white), y0 = 100 * (more.y || 0), h = TYPES[type].m[2], [b, d] = TYPES[type].m;
    assert.equal(white.length, 1, type); assert.ok(o.d.some((q) => !q.snow && q.m === white[0].m), `${type}: the edges keep the colour`);
    assert.ok(top.every((t) => t.flat > 0.3), `${type}: no snow on what is upright`);
    assert.ok(top.every((t) => above(all, t.mid) < 0.12 * h), `${type}: no snow under a roof`);   // a handle, a rib or a hatch may lie on it
    if (type !== 'roofHatch') assert.ok(top.every((t) => t.mid[1] - y0 > 0.69 * h), `${type}: only at the top`);
    const area = top.reduce((s, t) => s + Math.abs(t.up) / 2, 0) / (b * d); assert.ok(area > share && area < 1.12, `${type}: ${area}`);
  }
});
test('the hot tub has snow on its lid, and none on the water', () => {
  for (const type of ['hotTub', 'yardSpa']) for (const more of [{}, { open: true }]) assert.ok(!make(type, more).o.d.some((q) => q.snow), type);
  assert.ok(!make('roundTub', { open: true }).o.d.some((q) => q.snow), 'the round one is drawn with its lid on, until somebody says that it is off');
  for (const type of ['hotTub', 'yardSpa', 'roundTub']) { const white = make(type, { open: 'snow' }).o.d.filter((q) => q.snow); assert.equal(white.length, 1, type); assert.equal(white[0].r, 'q1', `${type}: it comes and goes with the snow`); assert.ok(make(type, { open: 'snow' }).o.d.filter((q) => q.r === 'q1').length >= 1); }
  for (const more of [{ open: false }, { ent: 'lock.x' }]) { const white = make('hotTub', more).o.d.filter((q) => q.snow); assert.equal(white.length, 1); assert.ok(faces(white).every((t) => t.mid[1] > 90)); if (more.ent) assert.equal(white[0].r, 'q1', 'it comes and goes with the lid'); }
});
test('every other thing outdoors without snow has a reason', () => {
  const reasons = Object.values(WITHOUT).flatMap(words), has = (type) => make(type).o.d.some((q) => q.snow); assert.equal(new Set(reasons).size, reasons.length);
  const bare = Object.entries(TYPES).filter(([type, t]) => t.m && (t.group === 'Outdoor' || t.place === 'outdoor') && !t.seasons && !has(type)).map(([type]) => type);   // what follows the seasons draws its own snow
  assert.deepEqual(bare.sort(), reasons.sort(), 'a new thing outdoors: give its roof or lid a place in SNOW_ABOVE or SNOW_ON in fn/kit.js, or a reason here');
});
