import { offline } from "./contact-state.js";
/* What a thing in the home shows for the state of its entity. Only functions of the type and the state: nothing is drawn here.
   An answer that is unknown, unavailable or missing gives the resting state, known: false: the thing looks as it does without a connection. */
import { doneList, doneText } from "./done.js";
import { VEHICLES } from "./inred-ha.js";
import { hhmm, latin, t } from "./lang.js";
import { plainName } from "./name-words.js";
import { chargerSays, machineSays } from "./machine-words.js";
import { PRINTS, leftText, machineNow, steady, timeLeft } from "./time-left.js";

const types = (kind, list) => list.split(" ").map((type) => [type, kind]);
const KIND = new Map([
  ...types("door", "fridge ugn stove dishwasher kitchenRow glassOven doubleWallOven builtInMicrowave ovenBaseCabinet washer topLoadWasher dryer washerDryerStack dryingCabinet singleWardrobe doubleWardrobe tripleWardrobe slidingWardrobe wardrobe builtInWardrobe drawerWardrobe topCupboardWardrobe photoFridge twinDoorFridge freezerchest wineFridge gardenGate doubleGate"),
  ...types("lid", "hotTub yardSpa roundTub"), ...types("charger", "evCharger"), ...types("water", "waterMeterShutoff"), ...types("awning", "awningOpen awningClosed"), ...types("blind", "externalBlind projectorScreen rolledBlind venetianBlind rollerShutter"), ...types("parcel", "parcel parcelPile"),
  ...VEHICLES.map(type => [type, "car"]), ...types("lens", "projector"),
  ...types("smoke", "smokeAlarm"), ...types("ring", "videoDoorbell"), ...types("online", "wifiRouter meshNode networkCabinet nasBox smartHub"), ...types("power", "coffeeMaker smartPlug"), ...types("latch", "smartLock"), ...types("alarm", "alarmPanel"), ...types("siren", "siren"), ...types("contact", "doorSensor"), ...types("motion", "motionSensor cornerMotionSensor ceilingMotionSensor"), ...types("camera", "bulletCamera domeCamera babyCamera"),
  ...types("flap", "catFlap"), ...types("bed", "bed"), ...types("desk", "sitStandDesk"), ...types("cold", "appliance"), ...types("garage", "garageDoorOpener"), ...types("switch", "rockerSwitch wallDimmer"),
]);
/* The kinds of entity that say something about each kind of thing, the usual one first. */
export const LINKS = { door: ["binary_sensor"], lid: ["lock", "binary_sensor"], charger: ["binary_sensor", "sensor"], water: ["valve"], awning: ["cover"], blind: ["cover"], parcel: ["binary_sensor", "sensor"], car: ["device_tracker"], lens: ["media_player", "binary_sensor"],
  smoke: ["binary_sensor"], ring: ["binary_sensor"], online: ["binary_sensor"], power: ["switch", "binary_sensor"], latch: ["lock", "binary_sensor"], alarm: ["alarm_control_panel"], camera: ["camera"], siren: ["binary_sensor"], contact: ["binary_sensor"], motion: ["binary_sensor"],
  flap: ["lock"], bed: ["binary_sensor"], desk: ["cover"], cold: ["binary_sensor"], garage: ["cover", "binary_sensor"],
  switch: ["switch", "light"] };
export const kindOf = (type) => KIND.get(type) || "";
/** The choice made by hand for a lid, as itemState reads it: true is off and false is on. "snow" is on while snow lies on the ground. Nothing chosen: the round tub is drawn with its lid on, the others without. */
export const lidChoice = (f, snow) => (f.open === "snow" ? !snow : f.open ?? (f.type !== "roundTub"));

/* A sensor may measure something else than what the thing shows: a washing machine that runs does not have its door open. A sensor without a class is what the person says it is. */
const CLASSES = { door: ["door", "opening", "window", "garage_door"], lid: ["door", "opening", "window", "garage_door"], charger: ["battery_charging", "power", "running"], parcel: ["occupancy"], lens: ["running", "power"],
  smoke: ["smoke", "carbon_monoxide", "gas", "heat"], ring: ["occupancy", "motion"], online: ["connectivity", "running", "power"], power: ["running", "power"], latch: ["lock"], siren: ["sound", "safety", "running", "power"], contact: ["door", "opening", "window", "garage_door"], motion: ["motion", "occupancy", "presence", "moving"], bed: ["occupancy"], cold: ["door", "opening"], garage: ["garage_door", "door", "opening"] };
const NO_ANSWER = new Set(["unknown", "unavailable", "none", ""]);
const domain = (id) => String(id || "").split(".")[0];
const isPower = (a) => a.device_class === "power" && /^k?W$/.test(a.unit_of_measurement || "");
/* A car takes at least 6 A when it charges, which is 1.4 kW. A charger that waits takes a few watts. */
const CHARGES_FROM = 500;

/** Can this entity show anything on this type? For the list to choose from. */
export function fits(type, entity, attributes = {}) {
  const kind = kindOf(type), d = domain(entity), a = attributes || {};
  if (!LINKS[kind]?.includes(d)) return false;
  if (d === "binary_sensor") return !a.device_class || !!CLASSES[kind]?.includes(a.device_class);
  if (d === "cover" && kind === "desk") return !a.device_class;   // a desk has none in Home Assistant: a cover with a class is a blind, a gate or a door
  if (d === "cover" && kind === "garage") return !a.device_class || /^(garage|gate)$/.test(a.device_class);
  if (d === "media_player") return !/^(speaker|receiver)$/.test(a.device_class || "");
  if (d === "sensor") return kind === "charger" ? isPower(a) || a.device_class === "enum" || (!a.device_class && !a.unit_of_measurement) : !a.device_class;
  return true;
}

/** What the thing shows: { known, v }.
    door, lid: v 1 = open door, 1 = the lid is on. charger: 1 = charging, "shut" = something is wrong with it. water: "open", "shut" or "". awning: how far out it is, 0 to 1. blind: how far up it is, 0 to 1, and when nobody knows as it was put out. parcel, car: 1 = seen. lens: 1 = the projector is on.
    What has a small lamp: 1 = it shines, 0 = dark, "shut" = it shines red. smoke: there is smoke. ring: somebody is at the door. online: it answers. power: it is on. latch: 1 = not locked, "shut" = jammed. alarm: 1 = armed, "shut" = the alarm has gone off. siren: it sounds. contact: what the sensor is on is open. motion: something moves or somebody is there.
    What only is said in words, and never changes the model: flap: 1 = not locked. bed: 1 = somebody is in it. desk: how high it is, 0 to 1. cold, garage: 1 = the door is open. switch: 1 = what it controls is on.
    camera: 1 = it answers. Nothing on the model changes: where it is and what it sees is in fn/camera-data.js.
    type: the id in the catalogue. entity: the state object of Home Assistant, or nothing. open: the choice made by hand for a lid. pair: the other parcel model listens to the same sensor. m: the size, for a blind that is drawn with its cloth down. */
export function itemState(type, entity, { open, pair = false, m } = {}) {
  const kind = kindOf(type), a = entity?.attributes || {}, s = String(entity?.state ?? "").trim().toLowerCase(), id = entity?.entity_id, d = domain(id);
  const rest = { known: false, v: { door: 0, lid: +(open === false), charger: 0, water: "", awning: +(type === "awningOpen"), blind: +(type === "rolledBlind" && !(m?.[2] > 20)), parcel: 0, car: 1 }[kind] ?? 0 };   // a rolled-up blind is up until something says that it is down, but not one that is drawn with its cloth down
  if (!kind || NO_ANSWER.has(s) || (id && !fits(type, id, a))) return rest;
  const is = (v) => ({ known: true, v }), onOff = s === "on" ? 1 : s === "off" ? 0 : null;
  if (kind === "door") return onOff === null ? rest : is(onOff);
  if (kind === "lid") {
    if (onOff !== null) return is(1 - onOff);
    return s === "locked" ? is(1) : ["unlocked", "locking", "unlocking", "open", "opening"].includes(s) ? is(0) : rest;
  }
  if (kind === "charger") {
    if (onOff !== null) return is(onOff);
    if (isPower(a)) { const w = Number(s) * (a.unit_of_measurement === "kW" ? 1000 : 1); return Number.isFinite(w) ? is(+(w >= CHARGES_FROM)) : rest; }
    const says = chargerSays(s); return !says || says === "gone" ? rest : is(says === "wrong" ? "shut" : +(says === "charge"));
  }
  if (kind === "water") return s === "closed" ? is("shut") : ["open", "opening", "closing"].includes(s) ? is("open") : rest;
  if (kind === "garage" && d === "cover") return s === "closed" ? is(0) : /^(open|opening|closing)$/.test(s) ? is(1) : rest;   // a door on its way is not shut yet
  if (kind === "awning" || kind === "blind" || kind === "desk") {
    const p = a.current_position;
    if (typeof p === "number" && Number.isFinite(p)) return is(Math.min(1, Math.max(0, p / 100)));
    return s === "open" ? is(1) : s === "closed" ? is(0) : rest;
  }
  if (kind === "parcel") {
    const n = onOff !== null ? onOff : Number(s); if (!Number.isFinite(n)) return rest;
    return is(+(!pair ? n >= 1 : type === "parcel" ? n >= 1 && n < 2 : n >= 2));   // with both models on one sensor: one parcel or the pile, never both
  }
  if (kind === "lens") return onOff !== null ? is(onOff) : d !== "media_player" ? rest : s === "standby" ? is(0) : ["idle", "playing", "paused", "buffering"].includes(s) ? is(1) : rest;
  if (kind === "camera") return is(1);
  if (kind === "alarm") return ALARM[s] ? is(ALARM[s][0]) : rest;
  if (kind === "latch" || kind === "flap") return onOff !== null ? is(onOff) : LATCH[s] ? is(LATCH[s][0]) : rest;   // a binary_sensor of the class lock is on when it is not locked
  if (kind !== "car") return onOff === null ? rest : is(onOff);
  return is(+(s === "home"));
}
/* What a lock and an alarm say: how the lamp shines, and the word. One that is about to lock is not locked yet, and an alarm that waits for the code is still armed. */
const LATCH = { locked: [0, "Locked"], unlocked: [1, "Unlocked"], locking: [1, "Unlocked"], unlocking: [1, "Unlocked"], open: [1, "Open"], opening: [1, "Unlocked"], jammed: ["shut", "Jammed"] };
const ARMED = [1, "Armed"], ALARM = { disarmed: [0, "Disarmed"], arming: [0, "Arming"], pending: ARMED, disarming: ARMED, triggered: ["shut", "Alarm"], ...Object.fromEntries("home away night vacation custom_bypass".split(" ").map((x) => ["armed_" + x, ARMED])) };

/* An awning that is rolled in is as deep and high as the model Awning, retracted. Drawn from that model it comes as far out as the model Awning, extended. */
const IN = [27, 15.5], OUT = [300, 95];
/** The same awning as far out as it is, out 0 to 1: the case stays on the wall, and the cloth comes out at the slope it has. item: { type, x, y, z, aimDir, m }. */
export function awningAt(item, out) {
  const [b, d, h] = item.m, open = item.type === "awningOpen", [d0, h0] = open ? [Math.min(IN[0], d), Math.min(IN[1], h)] : [d, h], [d1, h1] = open ? [d, h] : [Math.max(OUT[0], d), Math.max(OUT[1], h)];
  if (out >= 1 && open) return item;
  const rolled = out < 0.03; if (rolled && !open) return item;
  const m = [b, rolled ? d0 : d0 + (d1 - d0) * out, rolled ? h0 : h0 + (h1 - h0) * out], back = (m[1] - d) / 200, turn = ((item.aimDir || 0) * Math.PI) / 180;
  return { ...item, type: rolled ? "awningClosed" : "awningOpen", m, x: item.x + back * Math.sin(turn), z: item.z + back * Math.cos(turn), y: item.y + (h - m[2]) / 100 };
}

/* What a machine is doing, shown as a sign above it: the signs are in fn/thing-signs.js. The thing itself keeps its shape. */
const WORK = new Map([
  ...types("cycle", "washer topLoadWasher dryer washerDryerStack dryingCabinet dishwasher kitchenRow"), ...types("heat", "radiator ribbedRadiator towelRail"), ...types("tank", "waterHeater wallWaterHeater pipedWallBoiler patioHeater infraredHeater furnace solarWaterHeater baseboardHeater spaceHeater wallFireplace kotatsu"),
  ...types("pump", "airHeatPumpIndoorUnit heatPumpOutdoorUnit poolHeater groundSourceHeatPump portableAirConditioner windowAirConditioner"), ...types("air", "fan airPurifier ceilingFan bathroomFan ventilationUnit cookerHood chimneyHood"), ...types("dry", "dehumidifier"), ...types("moist", "humidifier"), ...types("battery", "homeBattery backupPower"), ...types("leak", "waterLeakSensor"),
  ...types("play", "tableSpeaker floorSpeaker soundbar turntable amplifier gameConsole streamingBox smartDisplay"), ...types("print", "allInOnePrinter enclosedPrinter"), ...types("show", "projector coffeeMaker smartPlug smartLock alarmPanel catFlap bed sitStandDesk appliance garageDoorOpener"),
  ...types("thermo", "dialThermostat"), ...types("bath", "hotTub roundTub yardSpa pool"), ...types("gauge", "gasMeter electricityMeterCabinet solarInverter wallThermometer roundWallSensor solarRoofPanels solarGroundPanels homeWindTurbine weatherStation breakerPanel waterTank powerStrip airQualityMonitor"),
  ...types("sauna", "saunaHeater barrelSauna"), ...types("fish", "aquarium"), ...types("post", "yardMailbox mailboxBank parcelBox"), ...types("sprinkle", "lawnSprinkler irrigationController irrigationValve"), ...types("litter", "litterBox"), ...types("flow", "poolPump submersiblePump"), ...types("salt", "waterSoftener"), ...types("food", "petFeeder"),
  ...types("fire", "fireplace hoodedFireplace cornerBrickFireplace roundTiledStove cornerTiledStove woodCooker"), ...types("clean", "poolRobot"),
]);
const HEATS_WATER = /^(climate|water_heater)\./;
/** What a thing does, or "". ent: what it is connected to, where that decides: a hot tub on a lock only has a lid. */
export const workOf = (type, ent) => { const kind = WORK.get(type) || ""; return kind === "bath" && ent && !HEATS_WATER.test(ent) ? "" : kind; };
/* What has no sign, but a card of its own when it is tapped (fn/thing-card.js). */
const DETAILS = types("detail", "smokeAlarm videoDoorbell wifiRouter meshNode networkCabinet nasBox smartHub siren motionSensor cornerMotionSensor ceilingMotionSensor gardenGate doubleGate doorSensor singleWardrobe doubleWardrobe tripleWardrobe slidingWardrobe builtInWardrobe drawerWardrobe topCupboardWardrobe");
import { isPot } from "./indoor-plant.js";
const CARDS = new Map([...DETAILS, ...types("cold", "fridge photoFridge twinDoorFridge freezerchest wineFridge"), ...types("oven", "ugn stove glassOven doubleWallOven ovenBaseCabinet builtInMicrowave"), ...types("charger", "evCharger"), ...types("grill", "grill")]);
/** What a tap on it can tell about, or "": what it does, or a car, a charger, a fridge, an oven or a grill. Everything else has a panel of its own, a menu, or the dialog of Home Assistant: the list is in tests/thing-card.test.mjs. */
export const cardOf = (type, ent) => isPot(type) ? "plant" : workOf(type, ent) || (kindOf(type) === "car" ? "car" : CARDS.get(type) || "");
/** The car that belongs to the house file itself (car_place) and is not put out as a thing, as if it were one. null when the house has none, or for another entity. */
export const houseCar = (k, ent) => { const e = k._data?.entityList?.car_place; return e && e === ent ? { type: "car", nameLabel: t(k._hass, "Car"), ent: e } : null; };
/* The kinds of entity that say something about it, the usual one first. No switch for what heats the home, the water or the terrace, prints or shows a film: one tap in 3D would turn it on or off. A lock and an alarm only say how it is, and a tap never changes them.
   show: no sign, only its own lamp if it has one, and the word. thermo: a thermostat on the wall, only from what steers the heat, and a tap tells and never changes it. gauge: no sign, only its value in words.
   sauna, fish: a thermostat or a thermometer, and never a switch: a tap must not start a sauna. sprinkle, flow: no switch either, a tap must not start the water or a pump. salt: how much salt a water softener has left, or only whether it is running low. food: how much a pet feeder has left.
   fire: a thermometer on it or in the flue, a sensor, or the thermostat of a pellet stove, and never a switch: a tap must not light a fire. clean: the robot itself, or what says that it runs.
   A garage door is only told about, and never opened by a tap on its motor. A power strip only says what it uses: nobody knows what is plugged into it. */
export const WORK_LINKS = { cycle: ["sensor", "binary_sensor"], thermo: ["climate"], bath: ["climate", "water_heater"], gauge: ["sensor"], heat: ["climate", "switch", "binary_sensor", "sensor"], tank: ["water_heater", "climate", "binary_sensor", "sensor"], pump: ["climate", "water_heater", "binary_sensor", "sensor"],
  air: ["fan", "switch", "binary_sensor", "sensor"], dry: ["humidifier", "switch", "binary_sensor", "sensor"], moist: ["humidifier", "switch", "binary_sensor", "sensor"], battery: ["sensor"], leak: ["binary_sensor"], play: ["media_player"], print: ["sensor", "binary_sensor"], show: [...new Set(["lens", "power", "latch", "alarm", "flap", "bed", "desk", "cold", "garage"].flatMap((kind) => LINKS[kind])), "sensor"],
  sauna: ["climate", "sensor"], fish: ["climate", "sensor"], post: ["binary_sensor", "sensor"], sprinkle: ["valve", "binary_sensor"], litter: ["sensor"], flow: ["sensor", "binary_sensor"], salt: ["binary_sensor", "sensor"], food: ["sensor"], fire: ["sensor", "binary_sensor", "climate"], clean: ["vacuum", "binary_sensor", "sensor"] };
/* What each thing measures: the classes of Home Assistant that it can show, and the units that they come in. Another class or unit is something else, and shows nothing. */
const AIR = ["pm25", "pm10", "carbon_dioxide"], MEASURES = { gasMeter: ["gas"], electricityMeterCabinet: ["energy", "power"], solarInverter: ["power", "energy"], wallThermometer: ["temperature"], roundWallSensor: ["temperature", "humidity", ...AIR], airPurifier: AIR,
  solarRoofPanels: ["power", "energy"], solarGroundPanels: ["power", "energy"], homeWindTurbine: ["power", "energy"], weatherStation: ["temperature", "humidity", "wind_speed"], saunaHeater: ["temperature"], barrelSauna: ["temperature"], aquarium: ["temperature"], appliance: ["temperature"], sitStandDesk: ["distance"],
  breakerPanel: ["power", "energy"], waterTank: ["volume_storage"], solarWaterHeater: ["temperature"],
  powerStrip: ["power", "energy"], airQualityMonitor: [...AIR, "temperature", "humidity", "radon", "volatile_organic_compounds_parts"],
  ...Object.fromEntries("fireplace hoodedFireplace cornerBrickFireplace roundTiledStove cornerTiledStove woodCooker".split(" ").map((type) => [type, ["temperature"]])) };
const DUST = /^[µμ]g\/m³$/, UNITS = { gas: /^(m³|ft³|CCF|MCF|L)$/, volume_storage: /^(m³|ft³|CCF|MCF|L|mL|gal|fl\. oz\.)$/, energy: /^([mkMGT]?Wh|[kMG]?J|[kMG]?cal)$/, power: /^[mkMGT]?W$/, temperature: /^(°C|°F|K)$/, humidity: /^%$/, pm25: DUST, pm10: DUST, carbon_dioxide: /^ppm$/, radon: /^(Bq\/m³|pCi\/L)$/, volatile_organic_compounds_parts: /^pp[bm]$/, wind_speed: /^(m\/s|km\/h|mph|kn|ft\/s|Beaufort)$/, distance: /^(mm|cm|m|in|ft)$/ };
const measures = (type, a) => !!MEASURES[type]?.includes(a.device_class) && UNITS[a.device_class].test(a.unit_of_measurement || "");
/** Good air up to the first number, and poor air above the second. Carbon dioxide (ppm): the same as LIMITS.co2 in system/day.js, which is not read at the start; a test keeps them alike.
    Particles (µg/m³): good up to what the World Health Organization recommends for a day (2021, https://www.ncbi.nlm.nih.gov/books/NBK574591/), poor where the European Air Quality Index says poor (https://airindex.eea.europa.eu/). */
export const AIR_LIMITS = { carbon_dioxide: { good: 1000, poor: 1400 }, pm25: { good: 15, poor: 50 }, pm10: { good: 45, poor: 120 } };
export const AIR_WORDS = ["The air is good", "The air could be better", "The air is poor"];
/* 0 = good, 1 = worse, 2 = poor, or -1 when it is not a sensor for the air, or says nothing. Air without any carbon dioxide does not exist: then the sensor has not started. */
export function airLevel(entity) {
  const a = entity?.attributes || {}, l = AIR.includes(a.device_class) && UNITS[a.device_class].test(a.unit_of_measurement || "") && AIR_LIMITS[a.device_class], n = numberOf(entity);
  return !l || n === null || n < 0 || (n === 0 && a.device_class === "carbon_dioxide") ? -1 : +(n > l.good) + +(n > l.poor);
}
const numberOf = (entity) => { const s = String(entity?.state ?? "").trim(); return s && Number.isFinite(Number(s)) ? Number(s) : null; };
/* The value with its unit, as Home Assistant writes it for the person who looks: decimals, comma or point. */
export function reading(h, entity, person = h) {
  try { if (h?.formatEntityState) return h.formatEntityState(entity); } catch { /* an older Home Assistant: written here */ }
  return `${new Intl.NumberFormat(latin(person?.locale?.language || person?.language || "en"), { maximumFractionDigits: 2 }).format(numberOf(entity))} ${entity.attributes.unit_of_measurement}`;
}
/* An air purifier is most often connected to its fan. A sensor for the air in the same device then says how the air is: the one that is worst. */
function airBeside(h, entity) {
  const id = entity?.entity_id, device = h?.entities?.[id]?.device_id; if (!device) return null;
  return Object.values(h.entities).filter((x) => x.device_id === device && x.entity_id !== id).map((x) => h.states?.[x.entity_id]).filter((x) => airLevel(x) >= 0).sort((a, b) => airLevel(b) - airLevel(a))[0] || null;
}
/* From how many watts it works. Below that it is on standby, or only a fan or a pump in it runs. */
const WORKS_FROM = { cycle: 10, heat: 50, tank: 100, pump: 100, air: 3, dry: 50, moist: 5, flow: 20, fire: 20, clean: 20 };
/* The sign and the word when it works. A heat pump that only says that it runs may heat or cool. */
const WORKS = { cycle: ["run", "Running"], heat: ["heat", "heating"], tank: ["heat", "heating"], pump: ["run", "Running"], air: ["air", "on"], dry: ["dry", "drying"], moist: ["air", "humidifying"], sprinkle: ["run", "Watering"], flow: ["run", "Running"], fire: ["heat", "The fire is lit"], clean: ["run", "Cleaning"] };
/* What Home Assistant and the makers call it. */
const HEATS = ["heat", "heating"], COOLS = ["cool", "cooling"], DRIES = ["dry", "drying"], BLOWS = ["air", "on"], DEFROSTS = ["run", "defrosting"];
const ACTION = new Map(Object.entries({ heating: HEATS, heat: HEATS, preheating: ["heat", "preheating"], cooling: COOLS, cool: COOLS, drying: DRIES, dry: DRIES, fan: BLOWS, fan_only: BLOWS, defrosting: DEFROSTS, defrost: DEFROSTS, humidifying: ["air", "humidifying"] }));
/* What a robot says, as a vacuum in Home Assistant. */
const ROBOT = { cleaning: WORKS.clean, returning: ["run", "returning home"], docked: ["", "docked"], idle: ["", "idle"], paused: ["", "Paused"], error: ["error", "Needs attention"] };
/* From this many degrees a stove is warm: no room is, and a hand on it feels it. */
const STOVE_WARM = 40, celsius = (n, unit) => (unit === "°F" ? (n - 32) / 1.8 : unit === "K" ? n - 273.15 : n);
/* How a machine is, for each word of machineSays() in machine-words.js: the sign and the words. The last three only a machine with a programme says. */
const SAID = { rest: ["", "idle"], pause: ["", "Paused"], off: ["", "Switched off"], on: ["", "on"], wait: ["", "Waiting to start"], hold: ["", "Rinse hold"], stop: ["", "The programme was stopped"], door: ["", "The door is open"] };

const PLAYS = { playing: ["play", "Playing"], buffering: ["play", "Playing"], paused: ["", "Paused"], idle: ["", "idle"], on: ["", "on"], off: ["", "Switched off"], standby: ["", "Switched off"] };
/* What printers say: IPP, Brother, OctoPrint, PrusaLink and Bambu Lab, see KONTO3-RAPPORT-DELAR.md for where it is written. What means that it prints is PRINTS in time-left.js. */
const PRINT_RESTS = /^(idle|ready|operational|standby|stopped|cancell(ed|ing))$/, PRINT_ON = /^(busy|warmup|init|connecting|open_serial|detect_serial|starting_streaming|printing_streaming|transferring_file)$/;
const WRONG = ["error", "Needs attention"], STOPS = [[/^(media-empty|media-needed)$/, "Out of paper"], [/^media-jam$/, "Paper jam"], [/^(cover|door|interlock)-open$/, "A cover is open"], [/^(toner|marker-supply)-empty$/, "Out of ink or toner"]];
/* [sign, word], or nothing when the state says nothing about printing. */
function printer({ entity_id: id, attributes: a = {}, last_changed }, s, now) {
  if (s === "on" || s === "off") { const wrong = a.device_class === "problem" || /error|problem/i.test(`${id} ${a.friendly_name || ""}`); return s === "off" ? ["", wrong ? "No problems" : "idle"] : wrong ? WRONG : ["print", "Printing"]; }
  if (Array.isArray(a.options) && a.options.includes("testing")) return health(s);
  if (s === "stopped" && "state_reason" in a) {   // IPP: it cannot print until somebody has done something. Reports and warnings do not stop a printer.
    const why = [].concat(a.state_reason ?? []).flatMap((x) => String(x).split(/[\s,]+/)).filter((x) => x && !/-(report|warning)$/.test(x)).map((x) => x.replace(/-error$/, ""));
    return why.length && why.every((x) => x === "paused") ? ["", "Paused"] : ["error", STOPS.find(([test]) => why.some((x) => test.test(x)))?.[1] || WRONG[1]];
  }
  if (PRINTS.test(s)) return ["print", "Printing"];
  if (/^paus(e|ed|ing)$/.test(s)) return ["", "Paused"];
  if (/^(error|attention|offline_after_error)/.test(s)) return WRONG;
  const failed = s === "failed"; if (failed || /^(finish|complete)(ed|d)?$/.test(s)) return !doneList({ print: { state: "finished", last_changed } }, "print", now).length ? ["", "idle"] : failed ? ["error", "The print did not finish"] : ["done", "The print is done"];   // news for as long as done.js says. Bambu Lab says failed also when somebody stops the print
  return PRINT_RESTS.test(s) ? ["", "idle"] : PRINT_ON.test(s) ? ["", "on"] : null;
}

/* The health of a Brother printer: running means that it is fine, and a warning can be toner that is low. */
const health = (s) => (s === "down" ? WRONG : s === "warning" ? ["", WRONG[1]] : ["", "on"]);
/* What is wrong with it, the worst first: the key of the sensor that says so in Home Assistant, and the word. What comes after low_toner does not stop it. */
const FAULTS = { jammed: "Paper jam", door_open: "A cover is open", no_paper: "Out of paper", input_tray_empty: "Out of paper", no_toner: "Replace the toner", no_ink: "Replace the ink", input_tray_missing: "A paper tray is missing", output_tray_missing: "The output tray is missing", output_full: "The output tray is full", service_requested: "Needs service",
  low_toner: "The toner is running low", low_ink: "The ink is running low", low_paper: "The paper is running low", output_near_full: "The output tray is almost full", overdue_prevent_maint: "Maintenance is overdue" }, STOPS_AT = Object.keys(FAULTS).indexOf("low_toner");
/* Its own message is the text on its display, in the language of the printer. Only words that are known from Brother's handbooks and from the answers of real printers are read, see KONTO3-RAPPORT-DELAR.md. */
const MESSAGES = [[/\bjam\b/, FAULTS.jammed], [/\bcover (is )?open\b/, FAULTS.door_open], [/\bno paper\b/, FAULTS.no_paper], [/\b(replace toner|toner ended|byt toner)\b/, FAULTS.no_toner], [/\breplace ink\b/, FAULTS.no_ink], [/\b(replace drum|byt ut trumma|trommel ersetz)/, "Replace the drum"],
  [/\b(toner low|toner låg|toner snart slut)\b|\bmało toneru\b/, FAULTS.low_toner], [/\bink low\b/, FAULTS.low_ink], [/\bdrum end soon\b/, "The drum soon needs to be replaced"]];
/* The sensors of a Brother printer, by their key: what it prints, how it is, its message and its faults. device -> them, looked for once for each registry. */
const PARTS = new Set(["printer_status", "device_status", "status", ...Object.keys(FAULTS)]), brothers = new WeakMap();
function partsOf(h, id) {
  const reg = h?.entities, own = reg?.[id]; if (own?.platform !== "brother" || !own.device_id) return null;
  if (!brothers.has(reg)) {
    const by = new Map(); brothers.set(reg, by);
    for (const e in reg) { const r = reg[e]; if (r?.platform === "brother" && r.device_id && PARTS.has(r.translation_key)) by.set(r.device_id, { ...by.get(r.device_id), [r.translation_key]: e }); }
  }
  return brothers.get(reg).get(own.device_id) || null;
}
/* All of them, whichever is connected: [sign, word, one more word], or nothing when none answers. A printer that is down shows that, also while it says that it prints. What is wrong is said in words when a fault or its message tells, and otherwise as Needs attention. */
function brother(h, id, now) {
  const parts = partsOf(h, id); if (!parts) return null;
  const said = (key) => { const s = String(h.states?.[parts[key]]?.state ?? "").trim().toLowerCase(); return NO_ANSWER.has(s) ? "" : s; }, job = said("printer_status") && printer(h.states[parts.printer_status], said("printer_status"), now);
  let fit = said("device_status") && health(said("device_status")); const n = Object.keys(FAULTS).findIndex((key) => said(key) === "on");
  if (n >= 0 && fit?.[1] !== WRONG[1]) fit = [n < STOPS_AT ? WRONG[0] : "", WRONG[1]];   // a fault counts also when the health says nothing about it
  if (fit?.[1] !== WRONG[1]) return job || fit || null;
  const why = Object.values(FAULTS)[n] || MESSAGES.find(([test]) => test.test(said("status")))?.[1] || WRONG[1];
  return job?.[0] === "print" ? [fit[0] || job[0], job[1], why] : [fit[0], why];
}

/* A mailbox or a parcel box. A sensor without a class, or for occupancy, says that something is in it, and so does a number of letters. A sensor on the hatch only says that the hatch is open: nobody knows from that if there is any post. */
const HATCH = /^(door|opening)$/, PIECES = /^([a-z()]{4,})?$/i, ARRIVED = { parcelBox: ["No parcel", "A parcel has arrived"] }, POST = ["No post", "The post has arrived"];
function post(type, d, a, s) {
  const on = s === "on" ? 1 : s === "off" ? 0 : d === "sensor" && /^\d+$/.test(s) ? +(Number(s) > 0) : -1;
  return on < 0 ? null : HATCH.test(a.device_class || "") ? ["", OPENS[on]] : [on ? "done" : "", (ARRIVED[type] || POST)[on]];
}
/* The status codes of a Litter-Robot, as they are explained in Home Assistant (components/litterrobot/strings.json). */
const LITTER = new Map([["ccp ec", ["run", "Cleaning"]], ["rdy ccc", ["", "idle"]], ["cd", ["", "The cat is inside"]], ["cst csi p", ["", "Paused"]], ["df1 df2", ["", "The drawer is almost full"]], ["dfs sdf", ["error", "The drawer is full"]], ["br csf scf dhf dpf hpf otf pd spf", WRONG], ["pwru", ["", "on"]], ["off pwrd", ["", "Switched off"]]].flatMap(([codes, says]) => codes.split(" ").map((code) => [code, says])));
/* What is only said in words: [0, more than 0]. */
const OPENS = ["Closed", "Open"], SAYS = { bed: ["Nobody is in the bed", "Somebody is in the bed"], desk: ["Lowered", "Raised"], cold: OPENS, garage: OPENS };

/** Can this entity say what the thing is doing? A door sensor says something else, and on a machine with a door so does a sensor without a class. */
export function fitsWork(type, entity, attributes = {}) {
  const kind = workOf(type), d = domain(entity), a = attributes || {};
  if (!WORK_LINKS[kind]?.includes(d)) return false;
  if (kind === "show") return fits(type, entity, a) || (d === "sensor" && measures(type, a));
  if (kind === "gauge" || (d === "sensor" && (/^(sauna|fish)$/.test(kind) || measures(type, a)))) return measures(type, a);
  if (kind === "post") return d === "sensor" ? !a.device_class && PIECES.test(a.unit_of_measurement || "") : !a.device_class || a.device_class === "occupancy" || HATCH.test(a.device_class);
  if (kind === "litter") return a.device_class === "enum" ? !Array.isArray(a.options) || a.options.includes("ccp") : !a.device_class && !a.unit_of_measurement;
  if (kind === "salt") return d === "sensor" ? a.unit_of_measurement === "%" && !a.device_class : !a.device_class || a.device_class === "problem";
  if (kind === "food") return a.unit_of_measurement === "%" && !a.device_class;
  if (d === "valve") return a.device_class !== "gas";
  if (kind === "fire" && d === "binary_sensor") return !a.device_class || /^(heat|running|power)$/.test(a.device_class);
  if (kind === "play") return !/^(tv|projector)$/.test(a.device_class || "");
  if (kind === "print") return a.device_class ? a.device_class === (d === "sensor" ? "enum" : "problem") : !a.unit_of_measurement;   // not the class running: Bambu Lab has it on the sensor that says that the printer is online
  if (d === "binary_sensor") return kind === "leak" ? !a.device_class || a.device_class === "moisture" : a.device_class ? /^(running|power)$/.test(a.device_class) : !kindOf(type);
  if (d === "sensor") return kind === "battery" ? a.unit_of_measurement === "%" && (!a.device_class || a.device_class === "battery") : isPower(a) || a.device_class === "enum" || (!a.device_class && !a.unit_of_measurement);
  return d !== "humidifier" || a.device_class !== (kind === "moist" ? "dehumidifier" : "humidifier");
}

/* A bath, from its thermostat: how warm the water is, and where it is going while it heats. A bath that is off says how warm it is in words, without a sign. */
const degrees = (v) => (v === null || v === "" || !Number.isFinite(Number(v)) ? null : Math.round(Number(v)));
function bath(a, s) {
  const from = degrees(a.current_temperature), to = degrees(a.temperature), does = String(a.hvac_action ?? "").toLowerCase(), more = { known: true, ...(from === null ? {} : { from }) };
  if (s === "off") return { ...more, sign: "", word: "Switched off" };
  if (does === "heating" || does === "preheating") return from === null || to === null || to <= from ? { ...more, sign: "heat", word: "heating" } : { ...more, to, sign: "warming", word: "heating" };
  if (does === "cooling") return { ...more, sign: "cool", word: "cooling" };
  return { ...more, sign: from === null ? "" : "degrees", word: "on" };
}
// A thermostat is required. Keep the unrounded target for a trend, even at rest.
export function bathStatus(type, entity) {
  if (!entity?.entity_id || workOf(type, entity.entity_id) !== "bath") return null;
  const state = String(entity.state ?? "").trim().toLowerCase(), a = entity.attributes || {};
  if (NO_ANSWER.has(state)) return { known: false, sign: "", word: state && state !== "unavailable" ? "Unknown" : "Not responding" };
  const status = bath(a, state);
  return { ...status, goal: degrees(a.temperature) === null ? null : Number(a.temperature) };
}
/* A sauna is warm when it is at most this far from what it is set to: the heater goes on and off around that. */
const NEARLY = 5;
/* A sauna, from its thermostat. Huum does not say if it heats, but is only on while it does: then it is on its way as long as it is colder than it is set to. */
function sauna(a, s) {
  const x = bath(a, s), to = degrees(a.temperature); if (s === "off" || x.from === undefined || to === null) return x;
  if (x.from >= to - NEARLY) return { known: true, from: x.from, sign: "degrees", word: "The sauna is warm" };
  return a.hvac_action ? x : { ...x, to, sign: "warming", word: "heating" };
}
const BUBBLES = /bubbl|bubbel|airjet|massage/, NOT_BUBBLES = /filt(er|re|ro)|heat|varm|chauff|calef|riscald/, words = (s) => plainName(s).replace(/\bair jet/g, "airjet");
/** What an entity is called on its own device: its id, its name and its key, without the name of the device. "AirJet" in that name says nothing about the filter, and "outdoor unit" nothing about what a sensor in it measures. */
export function partWords(h, id) {
  const r = h?.entities?.[id], dev = h?.devices?.[r?.device_id] || {}, own = [dev.name_by_user, dev.name].filter(Boolean).map(words), each = new Set(own.join(" ").split(" "));
  /* The whole name when it is there, otherwise the words of it: "AirJet filter" of "AirJet Spa". */
  const rest = (text) => { const all = ` ${words(text)} `, cut = own.reduce((n, d) => n.replace(` ${d} `, " "), all); return cut !== all ? cut : all.split(" ").filter((w) => !each.has(w)).join(" "); };
  return [rest(id.split(".")[1]), rest(h?.states?.[id]?.attributes?.friendly_name), words(r?.translation_key)].join(" ");
}
/** The switch for the bubbles of a bath, from the same device as its thermostat, or "". Without a switch that says so there are no bubbles. */
export function bubblesOf(h, id) {
  const reg = h?.entities, device = reg?.[id]?.device_id; if (!device) return "";
  return Object.values(reg).find((x) => {
    if (x.device_id !== device || !/^(switch|fan|binary_sensor)\./.test(x.entity_id)) return false;
    const says = partWords(h, x.entity_id); return BUBBLES.test(says) && !NOT_BUBBLES.test(says);
  })?.entity_id || "";
}

/** What the thing is doing: { known, sign, word, level, also }. also: one more word. starts: when a machine that waits begins (ms). by: the state object that says that it is done, when another entity does.
    h: the home, for a thing that says it in more than one entity. Without it only its own entity is read.
    sign: "" = nothing to show, or run, done, heat, cool, air, dry, leak, level, play, print or error, and for a bath warming (from and to, in degrees) or degrees (from). word: the same in English, see workText. level: how full a battery is, 0 to 1. What measures has no sign: the word is the value, or how the air is.
    Only a state that says so makes a machine done: watts that go down can be a pause in the programme. */
export function workState(type, entity, now = Date.now(), h = null) {
  if (offline(h)) return { known: false, sign: "", word: "No connection to Home Assistant" };
  const kind = workOf(type), a = entity?.attributes || {}, s = String(entity?.state ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_").replace(/^device_state_/, ""), id = entity?.entity_id, d = domain(id);
  const is = (sign, word) => ({ known: true, sign, word }), rest = { known: false, sign: "", word: s && s !== "unavailable" ? "Unknown" : "Not responding" };
  if (kind === "bath") return bathStatus(type, entity) || rest;
  if (!kind || !id || !fitsWork(type, id, a)) return rest;
  const all = kind === "print" && brother(h, id, now); if (all) return { ...is(all[0], all[1]), ...(all[2] ? { also: all[2] } : {}) };
  if (NO_ANSWER.has(s)) return rest;
  if (kind === "battery") { const n = Number(s); return n >= 0 && n <= 100 ? { ...is("level", `${Math.round(n)} %`), level: n / 100 } : rest; }
  if (kind === "fire" && d === "sensor" && measures(type, a)) { const n = numberOf(entity); return n === null ? rest : celsius(n, a.unit_of_measurement) >= STOVE_WARM ? is("heat", "Warm") : is("", reading(null, entity)); }
  if (kind === "fire" && d === "binary_sensor") return s === "on" ? is("heat", a.device_class === "heat" ? "Warm" : WORKS.fire[1]) : s === "off" ? is("", a.device_class === "heat" ? "Cold" : "The fire is not lit") : rest;
  if (kind === "clean" && ROBOT[s]) return is(...ROBOT[s]);
  if (d === "vacuum") return rest;
  if (d === "sensor" && measures(type, a)) { const air = AIR.includes(a.device_class), n = air ? airLevel(entity) : numberOf(entity) === null ? -1 : 0; return n < 0 ? rest : is("", air ? AIR_WORDS[n] : reading(null, entity)); }
  if (kind === "salt") { const n = numberOf(entity); return d === "sensor" ? (n !== null && n >= 0 && n <= 100 ? is("", `${Math.round(n)} %`) : rest) : s === "on" ? is("error", "The salt is running low") : s === "off" ? is("", "There is enough salt") : rest; }
  if (kind === "food") { const n = numberOf(entity); return n !== null && n >= 0 && n <= 100 ? is("", `${Math.round(n)} %`) : rest; }
  if (kind === "leak") return s === "on" ? is("leak", "Leak") : s === "off" ? is("", "Dry") : rest;
  if (kind === "show") { const { known, v } = itemState(type, entity); if (!known) return rest;
    const x = is("", SAYS[kindOf(type)]?.[+(v > 0)] || { lock: LATCH, alarm_control_panel: ALARM }[d]?.[s]?.[1] || (kindOf(type) === "latch" ? LATCH[v ? "unlocked" : "locked"][1] : v ? "on" : "Switched off")); return kindOf(type) === "desk" && v > 0 && Number.isFinite(a.current_position) ? { ...x, also: `${Math.round(v * 100)} %` } : x; }   // its lamp shines, no sign
  if (kind === "post") { const x = post(type, d, a, s); return x ? is(...x) : rest; }
  if (kind === "litter") return LITTER.has(s) ? is(...LITTER.get(s)) : s === "offline" ? { ...rest, word: "Not responding" } : rest;
  if (d === "valve") return s === "closed" ? is("", "idle") : /^(open|opening|closing)$/.test(s) ? is(...WORKS[kind]) : rest;
  if (kind === "play") return PLAYS[s] ? is(...PLAYS[s]) : rest;
  if (kind === "print") { const x = printer(entity, s, now); return x ? is(...x) : s === "offline" ? { ...rest, word: "Not responding" } : rest; }
  if (d === "climate" || d === "water_heater" || d === "humidifier") {
    if (/^(sauna|fish)$/.test(kind) && !/^(off|heat|cool|heat_cool|auto|dry|fan_only)$/.test(s)) return rest;
    if (kind === "fish") return bath(a, s);
    if (kind === "sauna") return sauna(a, s);
    if (s === "off") return is("", "Switched off");
    const does = String(a.hvac_action ?? a.action ?? "").toLowerCase();
    if (does === "idle" || does === "off") return is("", "idle");
    if (ACTION.has(does)) return is(...ACTION.get(does));
    return d === "humidifier" && s === "on" && !does ? is(...WORKS[kind]) : is("", "on");   // it is on, but does not say if it works right now
  }
  if (d === "sensor" && isPower(a)) { const w = Number(s) * (a.unit_of_measurement === "kW" ? 1000 : 1); return !Number.isFinite(w) ? rest : w >= WORKS_FROM[kind] ? is(...WORKS[kind]) : is("", "idle"); }
  if (d === "sensor" && kind === "cycle") {
    const m = machineNow(h, entity, now); if (m.says === "wrong") return { ...is(...WRONG), ...(m.why ? { also: m.why } : {}) }; if (m.says === "gone") return { ...rest, word: "Not responding" };
    if (m.says === "done") return !doneWords(null, type, entity, Date.parse(m.by.last_changed), m.by) ? rest : doneWords(null, type, entity, now, m.by) ? { ...is("done", ""), by: m.by } : is("", "idle");   // done.js says for how long it is news
    if (m.says === "wait" && m.starts) return { ...is(...SAID.wait), starts: m.starts };
    return m.says === "run" || (!m.says && s === "on") ? is(...WORKS.cycle) : SAID[m.says] ? is(...SAID[m.says]) : rest;
  }
  if (s === "on") return is(...WORKS[kind]);
  if (s === "off" || s === "power_off") return is("", d === "binary_sensor" ? "idle" : "Switched off");
  if (d !== "sensor") return rest;
  if (ACTION.has(s)) return is(...ACTION.get(s));
  const says = machineSays(s); return says === "run" ? is(...WORKS[kind]) : /^(rest|pause)$/.test(says) ? is(...SAID[says]) : rest;
}
/* What done.js says about the machine, or "". */
function doneWords(h, type, entity, now, by = entity) {
  const key = type === "dishwasher" || type === "kitchenRow" ? "dish" : type === "dryer" || type === "dryingCabinet" || (type === "washerDryerStack" && /dry|tork/i.test(`${entity.entity_id} ${entity.attributes?.friendly_name || ""}`)) ? "dryer" : "washer";
  return doneText(h, { [key]: { state: by.state, last_changed: by.last_changed, attributes: {} } }, [key], now);
}
/* What has a programme or a print with an end. An oven has no sign, so its door sensor is what leads to the rest of it. */
const OVENS = new Set(["ugn", "stove", "glassOven", "doubleWallOven", "ovenBaseCabinet"]);
export const hasTime = (type) => workOf(type) === "cycle" || type === "enclosedPrinter" || OVENS.has(type);
/** How long it has left, "25 min left, done 18:40", from the entity it is connected to or another one of the same device. "" when nobody knows, or when its own entity says that it does not run. */
export function timeText(h, type, entity, now = Date.now()) {
  if (!hasTime(type) || !entity?.entity_id) return ""; const own = workState(type, entity, now); if (own.known && !/^(run|print)$/.test(own.sign)) return "";
  const x = timeLeft(h, entity.entity_id, now); return leftText(h, steady(x, x?.device || entity.entity_id, now));
}
/* How fast a fan runs, as Home Assistant says it, or "" when it is off or has no speeds. */
const speed = ({ entity_id: id, state, attributes: a }) => (domain(id) === "fan" && String(state).toLowerCase() === "on" && Number.isFinite(a?.percentage) && a.percentage > 0 ? `${Math.round(a.percentage)} %` : "");
const GIVES = { solarRoofPanels: "The sun gives {a}", solarGroundPanels: "The sun gives {a}", homeWindTurbine: "The wind gives {a}" };
/** The same in words, in the language of the card: "Running", "The washing is done", "64 %", "21.5 °C", "The air is good · 640 ppm", "On · 40 %" for a fan, "Not responding". With the time left when there is one: "Running · 25 min left, done 18:40". */
export function workText(h, type, entity, now = Date.now()) {
  if (offline(h)) return t(h, "No connection to Home Assistant");
  const { known, sign, word, also, from, to, by, starts } = workState(type, entity, now, h);
  if (from !== undefined) { const w = t(h, word), unit = h?.config?.unit_system?.temperature || "°C"; return `${w.charAt(0).toUpperCase() + w.slice(1)} · ${to === undefined ? "" : `${from} → `}${to ?? from} ${unit}`; }
  if (known && MEASURES[type] && domain(entity.entity_id) === "sensor" && measures(type, entity.attributes)) return airLevel(entity) < 0 ? (sign === "heat" ? `${t(h, word)} · ${reading(h, entity)}` : GIVES[type] && entity.attributes.device_class === "power" && numberOf(entity) > 0 ? t(h, GIVES[type], { a: reading(h, entity) }) : reading(h, entity)) : `${t(h, word)} · ${reading(h, entity)}`;
  const beside = known && type === "airPurifier" && airBeside(h, entity), left = beside ? t(h, AIR_WORDS[airLevel(beside)]) : timeText(h, type, entity, now), text = sign === "done" && !word ? doneWords(h, type, entity, now, by) : left && !known ? "" : t(h, OVENS.has(type) ? "No time given" : word);
  return [text.charAt(0).toUpperCase() + text.slice(1), known && speed(entity), also && t(h, also), starts && t(h, "starts {k}", { k: hhmm(h, starts) }), left].filter(Boolean).join(" · ");
}
