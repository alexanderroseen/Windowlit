/* Which part of the catalogue every type lies in. A home fetches only the parts it needs: home-templates-<part>.js has the drawings and the rows for them.
   A type that is not here is drawn from the start, by kit.js. Lamps, cars and others are drawn there too, but need their row to look right when they are linked. New types: the part has the same name as the group in catalog.json. */
export const PARTS = {
  furniture: "builtInWardrobe boxSpringBed slattedCot ladderBackChair doorCabinet drawerWardrobe playKitchen kidsTableSet roundGlassTable gamingChair curvedBackChair growingHighChair solidWoodTable flushChest looseCushionSofa chaiseSofa ropeWingChair ropeFootstool tripodSideTable herringboneCabinet doorBench drawerNightTable shaggyRug slattedBench lowPlatformBed topCupboardWardrobe cubbyWallShelf pictureLedges flapShoeCabinet openShoeRack coatHookRail slattedWallShelf lidPouffe clothesRail cornerStoreRoom bracketWallShelves vaseWallShelf partsOrganiser monitorDesk wallCabinetRow tallCabinet toolDrawers officechair bunkbed familySofa cornerSofaLeft cornerSofaRight chaiseSofaLeft chaiseSofaRight slatHeadBed drawerBed boxBed roundPedestalTable roundLegTable ovalDiningTable ovalCoffeeTable extendingTable roundExtendingTable cubeShelf doorBookcase ladderShelf loftBed juniorBed toyStorage sitStandDesk cornerDeskLeft cornerDeskRight drawerDesk drawerPedestal pipeCoatRail dressingTable squarePouffe",
  kitchen: "handlelessCabinet glassOven builtInMicrowave photoFridge chimneyHood drawerBaseRow tallPantryCabinet ovenHousing rollShutterCabinet twinDoorFridge islandHob islandHobSink insetSink doorBaseCabinet ovenBaseCabinet openBaseCabinet cornerBaseCabinet cornerWallCabinet glassWallCabinet wineFridge coffeeMaker",
  bathroom: "tallCisternToilet vanityUnit mirrorLightShelf mirrorCabinet rainShower mosaicPanel compactBasin bathShelfRail saunaDoor builtInBathtub thermostatMixer cornerShowerCurtain bathrobeHook towelHooks toiletRollHolder toiletBrush pedalBin stepStool showerGlassStay",
  laundry: "washerDryerStack standingLaundrySink wireBasketTower utilitySink dryingRack ironingBoard laundryBasket wallDryingRack",
  heating: "pipedWallBoiler ribbedRadiator slattedAirVent hoodedFireplace slabHearth cornerBrickFireplace dialThermostat ceilingAirValve airHeatPumpIndoorUnit groundSourceHeatPump waterHeater wallWaterHeater airPurifier dehumidifier portableAirConditioner patioHeater infraredHeater humidifier ceilingFan roundTiledStove cornerTiledStove",
  textiles: "rolledBlind ribbedDoorMat fringedRagRug throwCushion roundShaggyRug panelCurtainTrack patternedRug",
  lighting: "featherPendant baroqueTableLamp upDownWallLamp downWallLamp sixSidedWallLantern tieredChandelier ribbedBasketPendant cloverCeilingLight globeRodCeilingLight groovedGlassCeilingLight wireCageTableLamp staveFootTableLamp mushroomTableLamp architectFloorLamp curvedGlassWallLight cloudWallLights twinSpotRail recessedSpotPlate lightPole",
  other: "framedSketch tieredSaunaBench saunaHeater bracketShelf framedWhiteboard fireExtinguisher windowTrim doorTrim glazedWallPanel triangleWindowTrim triangleWallInfill groovedWallPanel runningBondFloor loftHatchFrame boardedSlopedCeiling leaningArt logBasket threePaneDoor doorSidelight freezerchest",
  power: "wallThermometer wallDimmer rockerSwitch wallSocket hangingCable babyCamera wallTablet digitalWallClock vacuumDock roundWallSensor solarInverter homeBattery gasMeter waterMeterShutoff waterLeakSensor",
  smart: "smokeAlarm bulletCamera domeCamera videoDoorbell smartLock alarmPanel wifiRouter meshNode networkCabinet nasBox weatherStation robotVacuum",
  media: "tableSpeaker floorSpeaker soundbar projector projectorScreen turntable gameConsole amplifier subwoofer",
  hobby: "toolBoard partyCooler chipboardWorkbench slottedSteelShelving allInOnePrinter enclosedPrinter sewingMachine dogBed catTree litterBox birdCage",
  worktop: "kettle toaster airFryer standMixer dishRack recyclingBins",
  rooms: "rockingChair floorMirror umbrellaStand suitcase safe grandfatherClock",
  play: "billiardTable tableTennisTable guitar rockingHorse dollhouse teepee playpen",
  aids: "wheelchair rollator accessRamp stairLiftRight stairLiftLeft",
  christmas: "adventCandlestick adventStar christmasTree",
  fitness: "railMirror rubberTiles resistanceBandBoard rackWithBench seatedLegMachine hangingRings dumbbellStand wallPlateHolder leaningTreadmill twoPadBench coveredMachine exerciseBike rowingMachine exerciseBall",
  outdoor: "quiltedHammock roundSpaCover kidsPicnicTable plankGardenTable gasPrepTable crossBracedDoor lyingBoardCladding lyingSlatScreen entrancePorch sheetPatioRoof pitchedShed porchPlayhouse sortingBin climbingTrellis grassPlanter slopedWoodStore foldedParasol concretePlanter ropeLoungeSeat bandedBowlChair squareTubeSofa wheeledPrepCart coveredChimney roofVentPipe roofHatch roofLadder hoseReel suvCar solarRoofPanels solarGroundPanels evCharger heatPumpOutdoorUnit electricityMeterCabinet awningOpen awningClosed externalBlind greenhouse gardenSlide flagpole rotaryDryer barrelSauna tripodKettleGrill wickerSofa wickerArmchair wickerTable",
  vehicles: "carHatchback carEstate carSedan carSmallElectric carVan carPickup carport",
  cycles: "motorcycle moped bicycle electricBicycle pram bikeRack kickScooter electricScooter cargoBike",
  leisure: "utilityTrailer caravan roofBox snowBlower motorhome boatOnTrailer quadBike",
  gardening: "gardenGate doubleGate wheelbarrow rideOnMower pressureWasher lawnSprinkler fireBowl fireBasket outdoorShower gardenPond gardenFountain hangingChair extensionLadder",
  animals: "birdTable nestBox birdBath dogKennel chickenCoop rabbitHutch beehive insectHotel",
  playground: "climbingFrame seesaw basketballHoop footballGoal",
  shore: "kayak canoe jetty",
  mast: "satelliteDish tvAntenna homeWindTurbine",
  parcels: "parcelBox parcel parcelPile mailboxBank",
  garden: "workBench blockCounter pizzaOven stoneGrill paellaGrill foldingChair octagonTable cantileverParasol pizzaOven2 stoneGrill2 slatFence gasGrill loungeSofa loungeArmchair loungeTable plankDeck deckRail deckStairs plinthTrim playhouse swing trampoline",
  potted: "monstera palm yucca strelitzia alocasia fern snakePlant zzPlant mothOrchid pelargonium fiddleLeafFig peaceLily goldenPothos spiderPlant umbrellaTree ponytailPalm aloeVera columnCactus poinsettia hyacinth amaryllis",
  plants: "thujaSmaragd deciduous conifer spruce scotsPine rowan maple birch appleTree pearTree plumTree crabApple blueberry honeyberry currant gooseberry raspberry blackberry bushCherry wingedSpindle europeanSpindle mockOrange snowballBush lilacBush smoothHydrangea bigleafHydrangea panicleHydrangea hopVine featherReedGrass hosta rhubarb strawberry peony lavender tulip chives spirea rose rhododendron daffodil boxwood yew beechHedge clematis tomato squash oak linden ash elm beech birdCherry cherryTree juniper daylily coneflower blackEyedSusan",
  mixed: "powerRack weightBench legPress treadmill dumbbellRack gymRings carModel logRack framedSofa spaPump cookerHood roundTub plateStack liftPlatform islandFull",
  yard: "yardRaisedBed yardSandbox yardSteppingStone yardManhole yardMailbox yardParasol yardSpa yardOutdoorKitchen yardWoodStore yardPlayhouse yardNeighbourShed yardGrill yardGrillGas yardBin yardTrampoline yardSwing",
  simple: "floorLamp tableLamp pendant ceilingLight wardrobe slidingPanel tvWall hotTub car wasteBin grill pool nightstand sideboard sidetable barstool cabinet pouffe piano shoerack changingtable workbench toolchest cushionbox wallshelf aquarium compost rainbarrel mowZone wallart gymequip saunabench radiator fan hooks computer woodrack floorGuard dock showerRail mosaicEdge island cladding faucet windowLamp ceilingLamp globeLamp lightBar lightFrame wallLamp floodlight postLantern hangLantern wallLantern trackRail chandelier windowSill patioRoof ceilingFixture mowerDock robotMower patioDoor entryDoor cableCabinet floorSurface",
};
export const partOf = new Map(Object.entries(PARTS).flatMap(([part, types]) => types.split(" ").map((type) => [type, part])));

/** The parts that the things in a home need. layer: { id: { type } }. */
export const partsFor = (layer) => [...new Set(Object.values(layer || {}).map((item) => partOf.get(item?.type)).filter(Boolean))];

const fetched = new Map();
/** Fetches one part, once: { drawings(tools), rows, former? }. A part that failed can be asked for again. */
export function loadPart(part) {
  if (!fetched.has(part)) fetched.set(part, import(`./home-templates-${part}.js`).catch((e) => { fetched.delete(part); throw e; }));
  return fetched.get(part);
}
