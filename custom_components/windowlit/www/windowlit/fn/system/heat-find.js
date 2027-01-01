// Suggests what heats the home, whatever make it is. The card knows no brands: it looks at what a device can do (cool and dry,
// heat and measure its own electricity) and at the words the integration uses for its sensors, in several languages.
// sure = ticked from the start. Everything has to be confirmed anyway.
import { t } from "../lang.js";
import { classOf, deviceOf, isEntity, visible } from "./contract.js";
import { panelSources, readPrefs } from "./energy-find.js";
import { isAbroad, loadEnergyWords, says } from "./energy-words.js";
import { named, thingIn } from "../name-words.js";
import { isPower, name, num, plain, unitOf } from "./units.js";

// Heats something else than the home. "pool" on a heat pump's own sensor does not count: only the name of the device does.
// The machines, the pool and the like are in name-words.js; here is only what nobody else asks about.
const ALSO = /\b(pool\w*|car|vehicle|bil|elbil\w*|washing|airfryer|grill|smoker|bbq|incubator|dehumidifier|avfuktare\w*|greenhouse|vaxthus\w*|printer|kettle|vattenkokare)\b/;
const ALSO_MORE = named("fahrzeug|elektroauto|elektrische auto|voiture|coche|samochód|gewächshaus*|treibhaus|broeikas*|drivhus*|kasvihuone*|invernadero|szklarni*|entfeuchter|luftentfeuchter|ontvochtiger|affugter|avfukter|ilmankuivain|déshumidificateur|deshumidificador|deumidificatore|osuszacz*|drucker|wasserkocher|waterkoker|elkedel|vannkoker|vedenkeitin|bouilloire|hervidor|bollitore|czajnik");
const ELSEWHERE = { test: (s) => ALSO.test(s) || thingIn(s, "pool") || thingIn(s) || ALSO_MORE(s) || says("else", s) };
const WORD = {
  district: /\b(district ?heat\w*|fjarrvarm\w*|fernwarme\w*|fjernvarme\w*|stadsverwarming|stadswarmte|warmtenet|kaukolamp\w*|chauffage urbain|teleriscaldamento)\b/,
  pump: /\b(heat ?pump\w*|\w*varmepump\w*|\w*warmepump\w*|warmtepomp\w*|pompe a chaleur|lampopump\w*|pompa di calore|pompa ciepla|bomba de calor)\b|heatpump/,
  ground: /\b(ground ?source|geotherm\w*|brine\w*|koldbarar\w*|bergvarm\w*|jordvarm\w*|sjovarm\w*|erdwarme\w*|erdsonde\w*|sole|borrhal\w*|borehole|maalampo\w*|kb (in|ut|out))\b/,
  exhaust: /\b(exhaust air heat|franluftsvarm\w*|franluftspump\w*|abluftwarme\w*|abluft warmepumpe)\b/,
  airWater: /\b(air (to )?water|luft vatten\w*|luft wasser\w*|luft vand\w*|lucht water\w*|monob\w+)\b/,
  airAir: /\b(air (to )?air|luft luft\w*|split ?unit|minisplit|mini split)\b/,
  electricBoiler: /\b(elpann\w*|electric boiler|elektro ?kessel|elkassett\w*|elkjel\w*)\b/,
  electric: /\b(panel ?heater|electric (heater|radiator)|elradiator\w*|elelement\w*|elvarme\w*|panelovn\w*|heizlufter|konvektor\w*|convector\w*|infrared heater|infravarm\w*)\b/,
  gas: /\b(gas ?boiler|gas ?pann\w*|gas ?therme\w*|gas ?heizung\w*|gas ?heating|gasvarme|gas ?fyr\w*|cv ?ketel|chaudiere gaz|caldaia)\b/,
  boiler: /\b(boiler|pann[ae]\w*|heizkessel|ketel|chaudiere|opentherm)\b/, flame: /\b(flame|burner|brannare\w*|brenner|vlam|flamma)\b/,
  wood: /\b(vedpann\w*|vedeld\w*|vedspis\w*|wood (stove|boiler|burner|burning|fired)|log ?burner|wood ?burner|pellet\w*|flispann\w*|braskamin\w*|kaminofen|holzofen|holzkessel|pelletkessel|poele a bois|houtkachel|brandeovn|braendeovn|vedovn\w*)\b/,
  hearth: /\b(fireplace|kamin\w*|eldstad\w*|kakelugn\w*|open haard|cheminee|flue|rokgas\w*|ackumulatortank\w*|accumulator tank)\b/,
  oil: /\b(olj[ae] ?pann\w*|oljepann\w*|oil ?boiler|oil ?burner|heating ?oil|eldningsolj\w*|olheizung|olkessel|oliefyr\w*)\b/,
};
const HOT = /\b(varmvatten\w*|tappvarmvatten\w*|tappvatten\w*|hot ?water|warmwasser\w*|warm ?water|varmtvann\w*|brugsvand\w*|tapwater|dhw|eau chaude|kayttovesi)\b/, NOT_NOW = /\b(set ?point|target|bor ?varde\w*|mal|goal|offset|start|stop|min|max|minimum|maximum|circulation|cirkulation|vvc|hyster\w*|limit|calculated|beraknad\w*)\b/;
const SUPPLY = /\b(framledning\w*|supply (line|temp\w*|water)|flow (line|temp\w*)|vorlauf\w*|fremlob\w*|turledning\w*|aanvoer\w*|forward temp\w*|leaving water)\b/, RETURN = /\b(returledning\w*|retur|return (line|temp\w*|water)|rucklauf\w*|returlob\w*|retour\w*|entering water)\b/, AIR = /\b(supply air|return air|tilluft\w*|zuluft|room|rum)\b/;
const THERMAL = /\b(thermal|heat (output|power)|heating (output|power|capacity)|varmeeffekt|avgiven|delivered|produced|warmeleistung)\b/, COP = /\b(s?cop|varmefaktor\w*|jaz|arbeitszahl)\b/;
const LOOK = new Set(["sensor", "binary_sensor", "climate", "water_heater", "number", "select", "fan"]);   // a light in the fireplace does not heat the house

const dom = (e) => e.slice(0, e.indexOf("."));
/** Devices with their entities and words. An entity without a device is its own. */
function devices(h) {
  const S = h.states || {}, R = h.entities || {}, D = h.devices || {}, out = new Map();
  const moving = new Set(Object.keys(S).filter((e) => dom(e) === "device_tracker" && (S[e].attributes || {}).source_type === "gps").map((e) => deviceOf(h, e)).filter(Boolean));   // a car has a climate too
  for (const e of Object.keys(S)) {
    if (!LOOK.has(dom(e))) continue;
    const r = R[e], d = (r && r.device_id && D[r.device_id]) || null, key = d ? r.device_id : e;
    if (r && (r.hidden || r.hidden_by || r.disabled_by)) continue;
    let x = out.get(key);
    if (!x) out.set(key, (x = { key, called: d ? plain(d.name_by_user, d.name, d.model) : plain(e, name(h, e)), words: new Set(d && d.manufacturer ? [plain(d.manufacturer)] : []), entities: [], name: d ? d.name_by_user || d.name || name(h, e) : name(h, e) }));
    x.entities.push({ e, dom: dom(e), text: plain(e.slice(e.indexOf(".") + 1), name(h, e), r && r.translation_key), dc: classOf(h, e), a: S[e].attributes || {}, seen: visible(r) });
    if (r && r.platform) x.words.add(plain(r.platform));
  }
  for (const x of out.values()) { x.own = [x.called, ...x.words].join(" | "); x.all = x.own + " | " + x.entities.map((y) => y.text).join(" | "); x.elsewhere = ELSEWHERE.test(x.called) || moving.has(x.key); }
  return [...out.values()];
}
const modes = (y) => (Array.isArray(y.a.hvac_modes) ? y.a.hvac_modes : []);
const heats = (y) => modes(y).some((m) => m === "heat" || m === "heat_cool" || m === "auto");

/** What one device says about the heating: [{ id, sure, why }]. The words of the home's own language (energy-words.js) are read together with the lists above, but in Swedish, English and German only where those say nothing. */
export function signs(h, x) { const l = signsIn(h, x, isAbroad()); return l.length || isAbroad() ? l : Object.assign(signsIn(h, x, true), { late: true }); }   // late: goes after what the lists found
function signsIn(h, x, more) {
  const w = (k) => WORD[k].test(x.all) || (more && says(k, x.all)), own = (k) => WORD[k].test(x.own) || (more && says(k, x.own)), out = [], add = (id, sure, why, v) => out.push({ id, sure, why: t(h, why, { name: x.name, ...v }) });
  if (x.elsewhere) return out;
  const climate = x.entities.filter((y) => y.dom === "climate"), heater = x.entities.some((y) => y.dom === "water_heater"), temp = x.entities.some((y) => y.dom === "sensor" && y.dc === "temperature");
  const splits = climate.filter((y) => heats(y) && modes(y).some((m) => m === "dry" || m === "fan_only")), wet = heater || x.entities.some((y) => SUPPLY.test(y.text) && !AIR.test(y.text)) || x.entities.some((y) => HOT.test(y.text));
  const acts = climate.some(heats) || temp || heater;
  if (w("district")) add("district", true, "{name} measures district heating");
  if (w("electricBoiler")) add("electric_boiler", true, "{name} is an electric boiler");
  else if (w("oil")) add("oil", true, "{name} burns oil");
  else if (w("gas") && !w("pump") && !(more && says("wood", x.all))) add("gas", true, "{name} burns gas");
  else if (w("wood")) add("wood", acts, "{name} burns wood or pellets");
  else if (w("hearth") && acts) add("wood", false, "{name} may be a stove");
  // "Heat pump" has to be the device itself, or something that heats: a room sensor called "by the heat pump" is not one.
  if (!w("electricBoiler") && ((w("pump") && (own("pump") || acts)) || (w("ground") && acts && (wet || own("ground"))))) {
    if (w("ground")) add("ground", true, "{name} has a brine circuit");
    else if (w("exhaust")) add("exhaust", true, "{name} takes heat from the exhaust air");
    else if (splits.length && !wet) add("air_air", true, "{name} heats, cools and dries the air");
    else if (w("airAir")) add("air_air", true, "{name} heats, cools and dries the air");
    else if (w("airWater") || (wet && /\b(outdoor unit|utedel|utomhusdel|aussengerat|defrost\w*|avfrost\w*)\b/.test(x.all))) add("air_water", true, "{name} heats water with outdoor air");
    else if (wet || acts || own("pump")) add("heatpump", true, "{name} is a heat pump");
  } else if (splits.length) {
    const dry = splits.some((y) => modes(y).includes("dry")); add("air_air", dry, dry ? "{name} heats, cools and dries the air" : "{name} can heat and cool");
  } else if (!out.length && climate.some(heats) && !wet) {
    // Only heats, and measures its own electricity: a radiator on the wall. A valve on a water radiator runs on a battery and has no power sensor.
    const watts = x.entities.some((y) => y.dom === "sensor" && (y.dc === "power" || y.dc === "energy"));
    if (watts || own("electric")) add("electric", true, watts ? "{name} heats and measures its own electricity" : "{name} is an electric radiator");
  }
  if (!out.length && w("flame") && (w("boiler") || wet)) add("gas", false, "{name} has a burner – gas, oil or pellets");
  else if (!out.length && own("boiler") && ((wet && !heater) || (more && acts && says("boiler", x.own)))) add("gas", false, "{name} is a boiler");
  return out;
}

export async function findHeat(h, card) {
  await loadEnergyWords(h);
  const S = h.states || {}, parts = [], sources = [], found = devices(h), k = card || {};
  const source = (id, sure, why, at) => { const x = sources.find((y) => y.id === id); if (!x) sources.push({ id, sure, why, at }); else if (sure && !x.sure) Object.assign(x, { sure, why, at }); };
  const add = (role, nameLabel, itemList, why, unsure = []) => { if (itemList.length) parts.push({ role, nameLabel, itemList: itemList.slice(0, 60), why, unsure }); };

  const heating = new Map();
  for (const x of found) { const l = signs(h, x); if (l.length) heating.set(x.key, l); for (const s of l) source(s.id, s.sure, s.why, x.key); }
  const prefs = (await readPrefs(h)).prefs, panel = panelSources(prefs), heatStat = panel.filter((p) => p.kind === "heat").flatMap((p) => p.from);
  if (panel.some((p) => p.kind === "gas") && !sources.some((s) => s.id === "gas" && s.sure)) source("gas", false, t(h, "there is a gas meter in the Energy dashboard – it can also be for the cooker"));
  for (const e of Object.keys(S)) if (e.startsWith("water_heater.") && S[e].state === "gas" && !ELSEWHERE.test(plain(e, name(h, e)))) source("gas", false, t(h, "{name} runs on gas", { name: name(h, e) }));
  if (heatStat.length && !sources.some((s) => s.sure && s.id !== "air_air" && s.id !== "electric" && s.id !== "wood")) source("district", false, t(h, "there is a heat meter in the Energy dashboard"));
  // What somebody already said under Heat balance counts as an answer.
  let said = null; try { said = k._readOut ? ((await k._readOut("sg_varme")) || {}).source : null; } catch (e) { /* the suggestion works without it */ }
  const WHY = t(h, "chosen under Heat balance");
  if (said === "district") source("district", true, WHY); else if (said === "electric") source("electric_boiler", true, WHY);
  else if (said === "heatpump" && !sources.some((s) => ["ground", "air_water", "exhaust", "air_air", "heatpump"].includes(s.id))) source("heatpump", true, WHY);
  const order = (s) => (s.sure ? 0 : 1); sources.sort((a, b) => order(a) - order(b));

  const term = (((k._data || {}).roomGroups) || []).filter((g) => g.temp && S[g.temp]).map((g) => g.temp);
  add("thermometers", t(h, "Room thermometers"), [...new Set(term)], t(h, "the temperature sensor in the room's area"));

  const all = found.flatMap((x) => x.entities.map((y) => ({ ...y, x }))), out = (y) => y.x.elsewhere || ELSEWHERE.test(y.text), ids = (l) => l.map((y) => y.e);
  const cl = all.filter((y) => y.dom === "climate" && y.seen).sort((a, b) => out(a) - out(b)), wh = all.filter((y) => y.dom === "water_heater" && y.seen).sort((a, b) => out(a) - out(b));
  add("thermostats", t(h, "Thermostats and heat pumps"), ids(cl), t(h, "climate devices in Home Assistant"), ids(cl.filter(out)));
  add("hotWater", t(h, "Hot water"), ids(wh), t(h, "water heaters in Home Assistant"), ids(wh.filter(out)));

  const heater = (y) => heating.has(y.x.key), temps = all.filter((y) => y.dom === "sensor" && y.dc === "temperature" && y.seen && !out(y) && !NOT_NOW.test(y.text) && num(S[y.e]) != null);
  const NAME = t(h, "its name – check that it is right");
  if (!wh.some((y) => !out(y))) add("hotWaterTemp", t(h, "Hot water, temperature"), ids(temps.filter((y) => HOT.test(y.text))).slice(0, 4), NAME);
  add("supply", t(h, "Heating water, supply"), ids(temps.filter((y) => SUPPLY.test(y.text) && !AIR.test(y.text) && !HOT.test(y.text))).slice(0, 3), NAME);
  add("returnTemp", t(h, "Heating water, return"), ids(temps.filter((y) => RETURN.test(y.text) && !AIR.test(y.text) && !HOT.test(y.text) && heater(y))).slice(0, 3), NAME);
  const mine = all.filter((y) => y.dom === "sensor" && y.seen && heater(y) && !out(y)), onlyHeat = (y) => heating.get(y.x.key).every((s) => ["district", "gas", "oil", "wood"].includes(s.id));
  const pw = mine.filter((y) => y.dc === "power" && isPower(S[y.e])), isHeat = (y) => onlyHeat(y) || THERMAL.test(y.text), DEV = t(h, "the device that heats");
  add("power", t(h, "Electricity to the heating"), ids(pw.filter((y) => !isHeat(y))), DEV);
  add("heatPower", t(h, "Heat right now"), ids(pw.filter(isHeat)), DEV);
  const he = heatStat.filter((e) => !isEntity(e) || S[e]); add("heatEnergy", t(h, "Heat, energy"), he.length ? he : ids(mine.filter((y) => y.dc === "energy" && isHeat(y)).sort((a, b) => !!heating.get(a.x.key).late - !!heating.get(b.x.key).late)).slice(0, 2), he.length ? t(h, "the Energy dashboard") : DEV);
  add("cop", t(h, "Efficiency (COP)"), ids(mine.filter((y) => COP.test(y.text) && !unitOf(S[y.e]) && num(S[y.e]) != null)).slice(0, 1), DEV);

  return { source: "search", parts, sources: sources.map(({ id, sure, why }) => ({ id, sure, why })), gone: [], empty: parts.length || sources.length ? null : noHeating(h) };
}
export const noHeating = (h) => ({ text: t(h, "No heating found in Home Assistant."), todo: t(h, "Tick what heats the home, or add a thermostat or a thermometer to Home Assistant.") });
