/* Which part of the catalogue each type is in. A home fetches only the parts it needs: home-templates-<part>.js has their drawings and rows.
   A type that is not here is drawn by kit.js. Lamps, cars and others are too, but need their row when linked. New types: CATALOGUE.md. */
export const PARTS = {
  furniture: "ladderBackChair kotatsu roundGlassTable curvedBackChair solidWoodTable tripodSideTable slattedBench roundPedestalTable roundLegTable ovalDiningTable ovalCoffeeTable extendingTable roundExtendingTable dressingTable gatelegTable",
  beds: "boxSpringBed drawerNightTable lowPlatformBed bunkbed slatHeadBed drawerBed boxBed loftBed headboard daybed",
  seating: "looseCushionSofa chaiseSofa ropeWingChair ropeFootstool shaggyRug lidPouffe familySofa cornerSofaLeft cornerSofaRight chaiseSofaLeft chaiseSofaRight squarePouffe beanBag sofaBed massageChair",
  storage: "builtInWardrobe doorCabinet drawerWardrobe flushChest herringboneCabinet doorBench topCupboardWardrobe cubbyWallShelf flapShoeCabinet openShoeRack coatHookRail slattedWallShelf clothesRail cornerStoreRoom bracketWallShelves vaseWallShelf partsOrganiser wallCabinetRow tallCabinet toolDrawers cubeShelf doorBookcase ladderShelf pipeCoatRail",
  office: "gamingChair monitorDesk officechair sitStandDesk cornerDeskLeft cornerDeskRight drawerDesk drawerPedestal",
  kids: "slattedCot playKitchen kidsTableSet schoolDesk growingHighChair pictureLedges juniorBed toyStorage",
  kitchen: "handlelessCabinet glassOven builtInMicrowave photoFridge chimneyHood drawerBaseRow tallPantryCabinet ovenHousing rollShutterCabinet twinDoorFridge islandHob islandHobSink insetSink doubleInsetSink doorBaseCabinet ovenBaseCabinet openBaseCabinet cornerBaseCabinet cornerWallCabinet glassWallCabinet wineFridge coffeeMaker woodCooker",
  bathroom: "tallCisternToilet vanityUnit mirrorLightShelf mirrorCabinet rainShower mosaicPanel compactBasin bathShelfRail saunaDoor builtInBathtub thermostatMixer cornerShowerCurtain bathrobeHook towelHooks toiletRollHolder toiletBrush pedalBin stepStool showerGlassStay bidet urinal bathroomScale squatToilet",
  laundry: "washerDryerStack topLoadWasher dryingCabinet standingLaundrySink wireBasketTower utilitySink dryingRack ironingBoard laundryBasket wallDryingRack cleaningTrolley mopBucket",
  heating: "pipedWallBoiler ribbedRadiator slattedAirVent hoodedFireplace slabHearth cornerBrickFireplace dialThermostat ceilingAirValve airHeatPumpIndoorUnit groundSourceHeatPump waterHeater wallWaterHeater patioHeater infraredHeater roundTiledStove cornerTiledStove ashBucket pressureTank manifoldCabinet waterSoftener",
  air: "airPurifier dehumidifier portableAirConditioner humidifier ceilingFan ventilationUnit bathroomFan furnace windowAirConditioner baseboardHeater spaceHeater wallFireplace",
  textiles: "rolledBlind ribbedDoorMat fringedRagRug throwCushion roundShaggyRug panelCurtainTrack patternedRug stripedRug linedRug spottedRug venetianBlind mosquitoNet tatami",
  lighting: "featherPendant baroqueTableLamp upDownWallLamp downWallLamp sixSidedWallLantern deckLight deckEdgeLight stepLight groundSpotlight bollardLight tieredChandelier ribbedBasketPendant cloverCeilingLight globeRodCeilingLight groovedGlassCeilingLight wireCageTableLamp staveFootTableLamp mushroomTableLamp cylinderTableLamp architectFloorLamp tripodFloorLamp cornerLightStick curvedGlassWallLight cloudWallLights twinSpotRail recessedSpotPlate recessedSpot lightPole lavaLamp candleLantern scentedCandle",
  other: "framedSketch tieredSaunaBench saunaHeater bracketShelf framedWhiteboard fireExtinguisher windowTrim doorTrim glazedWallPanel triangleWindowTrim triangleWallInfill groovedWallPanel runningBondFloor loftHatchFrame boardedSlopedCeiling leaningArt logBasket threePaneDoor doorSidelight freezerchest fireBlanket firstAidCabinet",
  power: "wallThermometer wallDimmer rockerSwitch wallSocket hangingCable babyCamera wallTablet digitalWallClock vacuumDock roundWallSensor solarInverter homeBattery gasMeter waterMeterShutoff waterLeakSensor smartPlug wallClock alarmClock exitSign breakerPanel powerStrip airQualityMonitor",
  sockets: "britishSocket americanSocket frenchSocket italianSocket swissSocket danishSocket australianSocket networkSocket",
  smart: "smokeAlarm bulletCamera domeCamera videoDoorbell smartLock alarmPanel wifiRouter meshNode networkCabinet nasBox weatherStation robotVacuum backupPower smartHub siren doorSensor irrigationController motionSensor cornerMotionSensor ceilingMotionSensor",
  media: "tableSpeaker floorSpeaker soundbar projector projectorScreen turntable gameConsole amplifier subwoofer streamingBox remoteControl smartDisplay",
  hobby: "toolBoard partyCooler chipboardWorkbench slottedSteelShelving allInOnePrinter enclosedPrinter sewingMachine dogBed catTree litterBox birdCage terrarium catFlap hamsterCage",
  worktop: "kettle doubleWallOven ovenMicroHousing topHandleBaseCabinet toaster airFryer standMixer dishRack recyclingBins espressoMachine riceCooker blender fruitBowl iceMaker waterCooler teapot breadBin knifeBlock wineRack",
  rooms: "rockingChair wallBedClosed wallBedOpen floorMirror umbrellaStand suitcase safe grandfatherClock barCabinet magazineRack keyCabinet foldingScreen barCart pedestal writingBureau",
  play: "billiardTable tableTennisTable guitar rockingHorse dollhouse teepee playpen stageKeyboard babyGym",
  aids: "wheelchair rollator accessRamp stairLiftRight stairLiftLeft showerStool grabRail hospitalBed patientLift homeElevator",
  christmas: "adventCandlestick adventStar christmasTree snowman maypole",
  fitness: "railMirror rubberTiles resistanceBandBoard rackWithBench seatedLegMachine hangingRings dumbbellStand wallPlateHolder leaningTreadmill twoPadBench cableMachine coveredMachine exerciseBike rowingMachine exerciseBall punchingBag yogaMat wallBars speedBall",
  outdoor: "quiltedHammock kidsPicnicTable plankGardenTable gasPrepTable foldedParasol ropeLoungeSeat bandedBowlChair squareTubeSofa wheeledPrepCart tripodKettleGrill wickerSofa wickerArmchair wickerTable",
  energy: "solarRoofPanels solarGroundPanels evCharger heatPumpOutdoorUnit poolHeater electricityMeterCabinet",
  facade: "crossBracedDoor lyingBoardCladding entrancePorch sheetPatioRoof cornerPatioRoofLeft cornerPatioRoofRight coveredChimney roofVentPipe roofHatch roofLadder snowGuard awningOpen awningClosed externalBlind downpipe gutter windowShutter rollerShutter garageDoorOpener",
  sheds: "pitchedShed eavesShedLeft eavesShedRight porchPlayhouse slopedWoodStore greenhouse barrelSauna",
  grounds: "roundSpaCover lyingSlatScreen sortingBin climbingTrellis grassPlanter concretePlanter hoseReel gardenSlide flagpole rotaryDryer gardenWall deckStep gardenEdging irrigationValve submersiblePump waterTank",
  suv: "suvCar",
  vehicles: "carHatchback carEstate carSedan carSmallElectric carVan carPickup carport carMinivan carCrossover",
  cycles: "motorcycle moped bicycle electricBicycle pram bikeRack kickScooter electricScooter cargoBike snowmobile",
  leisure: "utilityTrailer caravan roofBox snowBlower motorhome boatOnTrailer quadBike",
  gardening: "gardenGate doubleGate wheelbarrow rideOnMower pressureWasher lawnSprinkler fireBowl fireBasket outdoorShower gardenPond gardenFountain hangingChair extensionLadder",
  animals: "birdTable nestBox birdBath dogKennel chickenCoop rabbitHutch beehive insectHotel petFeeder dogCrate",
  playground: "climbingFrame seesaw basketballHoop footballGoal",
  shore: "kayak canoe sailingDinghy jetty surfboard waterScooter poolLadder poolRobot poolPump",
  mast: "satelliteDish tvAntenna homeWindTurbine solarWaterHeater portableGenerator",
  games: "dartboard footballTable pinballMachine arcadeMachine grandPiano drumKit musicStand microphoneStand jukebox chessSet",
  tools: "logSplitter chainsaw scaffold movingBoxes handWaterPump wateringCan growTunnel airCompressor tyreRack skiRack benchVise trolleyJack gasBottle tableSaw drillPress hedgeTrimmer",
  terrace: "partyTent swingSeat gardenStatue gardenGnome",
  parcels: "parcelBox parcel parcelPile mailboxBank",
  garden: "workBench blockCounter pizzaOven stoneGrill paellaGrill foldingChair octagonTable cantileverParasol pizzaOven2 stoneGrill2 slatFence gasGrill loungeSofa loungeArmchair loungeTable plankDeck deckRail deckStairs plinthTrim playhouse swing trampoline",
  potted: "monstera palm yucca strelitzia alocasia fern snakePlant zzPlant mothOrchid pelargonium fiddleLeafFig peaceLily goldenPothos spiderPlant umbrellaTree ponytailPalm aloeVera columnCactus poinsettia hyacinth amaryllis dragonTree rubberPlant",
  plants: "thujaSmaragd deciduous conifer spruce scotsPine rowan maple birch appleTree pearTree plumTree crabApple blueberry honeyberry currant gooseberry raspberry blackberry bushCherry wingedSpindle europeanSpindle mockOrange snowballBush lilacBush smoothHydrangea bigleafHydrangea panicleHydrangea hopVine featherReedGrass hosta rhubarb strawberry peony lavender tulip chives spirea rose rhododendron daffodil boxwood yew beechHedge clematis tomato squash oak linden ash elm beech birdCherry cherryTree juniper daylily coneflower blackEyedSusan",
  flowers: "magnolia lupin dahlia astilbe sunflower petunia potMarigold christmasRose crocus snowdrop",
  climbers: "heather grapevine honeysuckle ivy",
  vegetables: "potato cucumber carrot lettuce pepper pea onion kale basil parsley rosemary thyme mint dill",
  mildtrees: "olive lemon orange fig pomegranate almond bayLaurel italianCypress silverDollarGum canaryDatePalm mexicanFanPalm windmillPalm",
  mildflowers: "oleander chineseHibiscus bottlebrush bougainvillea commonJasmine centuryPlant agapanthus",
  mixed: "powerRack weightBench legPress treadmill dumbbellRack gymRings carModel logRack framedSofa spaPump cookerHood roundTub plateStack liftPlatform islandFull",
  yard: "yardRaisedBed yardSandbox yardSteppingStone yardManhole yardMailbox yardParasol yardSpa yardOutdoorKitchen yardWoodStore yardPlayhouse yardNeighbourShed yardGrill yardGrillGas yardBin yardTrampoline yardSwing",
  simple: "floorLamp tableLamp pendant ceilingLight wardrobe slidingPanel tvWall hotTub car wasteBin grill pool nightstand sideboard sidetable barstool cabinet pouffe piano shoerack changingtable workbench toolchest cushionbox wallshelf aquarium compost rainbarrel mowZone wallart gymequip saunabench radiator fan hooks computer woodrack floorGuard dock showerRail mosaicEdge island cladding faucet windowLamp ceilingLamp globeLamp lightBar lightFrame wallLamp floodlight postLantern hangLantern wallLantern trackRail chandelier windowSill patioRoof ceilingFixture mowerDock robotMower patioDoor entryDoor cableCabinet floorSurface",
};
export const partOf = new Map(Object.entries(PARTS).flatMap(([part, types]) => types.split(" ").map((type) => [type, part])));

/** The parts that a home needs. layer: { id: { type } }. */
export const partsFor = (layer) => [...new Set(Object.values(layer || {}).map((item) => partOf.get(item?.type)).filter(Boolean))];

const fetched = new Map();
/** Fetches one part, once: { drawings(tools), rows, former? }. A failed part can be asked for again. */
export function loadPart(part) {
  if (!fetched.has(part)) fetched.set(part, import(`./home-templates-${part}.js`).catch((e) => { fetched.delete(part); throw e; }));
  return fetched.get(part);
}
