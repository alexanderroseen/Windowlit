/* The card of a connected thing that is tapped in 3D: its name, how it is in words, the values that matter for its kind, and More info. The same layout for every kind.
   The values come from the other entities of the same device in Home Assistant: by their class, their unit, and the words that the integration itself uses for them. Never by the name of the thing in the drawing.
   A value that is missing or does not answer has no row. When the device has nothing more to say than before, showCard gives the panel of thing-signs.js or false, and the tap does what it always did.
   Nothing here starts anything. A button in the card goes through control.js, with its questions and its blocks.
   Fetched at the first tap. */
import { plantReadings, drawWatering } from "./indoor-plant.js";
import { chartOf, deviceRows, drawDetails, historyHtml, lastHeard } from "./thing-details.js";
import { esc } from "../overview.js";
import { asksDoor, doorHtml, doorIn } from "./door-choice.js";
import { roomHtml, roomIn } from "./area-button.js";
import { hiddenOnes, hidesNow, isLock } from "./dashboard-state.js";
import { resident } from "./home-state.js";
import { goalNumbers, goalOf, tempUnitOf } from "./home-units.js";
import { bubblesOf, cardOf, fitsWork, hasTime, itemState, kindOf, partWords, reading, timeText, workOf, workState, workText } from "./item-state.js";
import { hhmm, t } from "./lang.js";
import { STATE_KEY, chargerSays, rowsBeside } from "./machine-words.js";
import { plainName } from "./name-words.js";
import { whyHtml, whyIn, whyOut } from "./quick-menu.js";
import { deviceOf, okS } from "./system/contract.js";
import { carsToAsk, levelOf, placed, sessionOf } from "./system/ev-find.js";
import { watt } from "./system/units.js";
import { stateWord } from "./text.js";
import { machineNow } from "./time-left.js";
import { panelHtml, showThing, thingOf, updateThing } from "./thing-signs.js";

/* Words in eleven languages, written as plainName() writes them. "*" is any letters. */
const has = (list) => new RegExp(`\\b(${list.trim().split(/\s+/).map((w) => plainName(w.replace("*", "")) + (w.endsWith("*") ? "\\w*" : "")).join("|")})\\b`);
const GOAL = has("target* set setpoint goal limit* max* min* mål* målvärde* börvärde* inställd* soll* ziel* doel* streef* consigne objetivo consigna obiettivo zadan* tavoite* ønsket*");
const PART = has("unit coil pipe exhaust discharge suction evaporator condenser compressor coolant refrigerant brine supply flow return water tank dhw motor engine battery cpu chip board heatsink");
const OUT = has("outside outdoor outdoors ambient exterior ute utetemp* utegivare* uteluft* utomhus* utendørs* udendørs* udetemp* außen* buiten* ulko* extérieur* esterna esterno zewnętrzn*");
const IN = has("inside indoor indoors room inne* inomhus* rum* innen* raum* binnen* kamer* sisä* huone* indendørs* innendørs* intérieur* interior pièce interna interno habitación wewnętrzn* pokoj*");
const RANGE = has("range räckvidd* rekkevidde* rækkevidde* reichweite* bereik* actieradius autonomie autonomia autonomía zasięg* toimintamatka* kantama*");
const FUEL = has("fuel bränsle* drivstoff* brændstof* kraftstoff* tankfüllstand brandstof* polttoaine* carburant combustible carburante paliw*");
const FREEZER = has("freezer freezing frys* fryser* gefrier* vriez* pakast* congélateur congelador congelatore zamraż*"), FRIDGE = has("fridge refrigerator kyl* kjøl* køle* kühl* koel* jääkaap* réfrigérateur frigo* frigorífico nevera lodówk*");
const CHARGE = has("charg* recharg* laddning* laddstatus* laddar* lade* lading* laad* carga* ricarica* ładowan* lataus*");
const NOT_USE = has("phase phases fas l1 l2 l3 max* min* limit* target* reactive apparent factor average medel*"), GIVES = has("export* return* produc* produktion* output thermal solar"), DRIVES = has("motor engine drive*");

const OPEN = new Set(["door", "opening"]), DEAD = new Set(["unavailable", "unknown", ""]);
const cls = (h, e) => h.states[e]?.attributes?.device_class || "", unit = (h, e) => h.states[e]?.attributes?.unit_of_measurement || "", dom = (e) => e.split(".")[0];
const number = (h, e) => (okS(h.states[e]) && Number.isFinite(Number(h.states[e].state)) ? Number(h.states[e].state) : null);
/* The other entities of the same device. What is hidden, turned off or only a setting is left out, and what the integration calls diagnostic comes last. */
function beside(h, ent, d = deviceOf(h, ent)) {
  if (!d) return [];
  return Object.values(h.entities).filter((r) => r.device_id === d && r.entity_id !== ent && h.states[r.entity_id] && !(r.hidden || r.hidden_by || r.disabled_by || r.entity_category === "config")).sort((a, b) => !!a.entity_category - !!b.entity_category).map((r) => r.entity_id);
}
/* The one with the fewest words: "Temperature" rather than "Temperature at the back". */
const plainest = (h, l) => l.map((e, i) => [partWords(h, e).length, i, e]).sort((a, b) => a[0] - b[0] || a[1] - b[1])[0]?.[2] || "";
const amount = (h, v, u) => reading(null, { state: String(v), attributes: { unit_of_measurement: u } }, h);

/* A plug with two outlets measures each of them: the sensor whose id begins most like that of the switch, or "" when several do. */
function outletOf(ent, l) {
  const own = ent.split(".")[1], same = (e) => { const id = e.split(".")[1]; let n = 0; while (n < own.length && own[n] === id[n]) n++; return n; }, most = Math.max(...l.map(same)), best = l.filter((e) => same(e) === most);
  return best.length === 1 ? best[0] : "";
}

/* What each kind has to tell, in this order. The classes are those of the sensors behind it: one that is silent is reason enough for a card that says so. */
const LOOK = {
  car: [["battery", "fuel", "power", "range"], ["battery", "distance", "battery_charging", "plug"]], charger: [["power", "charged", "car"], ["power", "energy", "plug", "battery_charging"]],
  pump: [["outside", "inside", "goal", "power"], ["temperature", "power"]], bath: [["goal", "bubbles", "power"], ["temperature", "power"]],
  cold: [["temperature", "power"], ["temperature", "power"]], cycle: [["program", "door", "power"], ["door", "power"]], oven: [["program", "door", "temperature", "power"], ["temperature", "power"]],
  ...Object.fromEntries(["thermo", "heat", "tank", "sauna", "fish", "fire"].map((kind) => [kind, [["temperature", "goal", "power"], ["temperature", "power"]]])),
  ...Object.fromEntries(["air", "dry", "moist"].map((kind) => [kind, [["humidity", "power"], ["humidity", "power"]]])), gauge: [["temperature", "humidity", "power"], ["temperature", "humidity", "power"]],
  appliance: [["door", "temperature", "power"], ["temperature", "power"]], ...Object.fromEntries(["show", "battery", "print", "flow", "grill"].map((kind) => [kind, [["power"], ["power"]]])), clean: [["battery", "power"], ["battery", "power"]],
};
const row = (key, label, text, from) => ({ key, label, text, from });
const ROWS = {
  battery: (x) => { const l = levelOf(x.h, x.device); return l && row("battery", "Battery", `${Math.round(l.v)} %`, l.id); },
  fuel: (x) => { const e = plainest(x.h, x.all.filter((q) => dom(q) === "sensor" && unit(x.h, q) === "%" && !cls(x.h, q) && FUEL.test(partWords(x.h, q)) && number(x.h, q) !== null)); return e && row("fuel", "Fuel", reading(x.h, x.h.states[e]), e); },
  range: (x) => { const e = plainest(x.h, x.all.filter((q) => dom(q) === "sensor" && /^(km|mi)$/.test(unit(x.h, q)) && RANGE.test(partWords(x.h, q)) && !GOAL.test(partWords(x.h, q)) && number(x.h, q) !== null)); return e && row("range", "Range", reading(x.h, x.h.states[e]), e); },
  power: (x) => {
    if (x.kind === "car" && !charges(x.h, x.all)) return null;   // what the motor uses is not said here
    const giver = /^(gauge|battery)$/.test(x.kind), own = cls(x.h, x.ent) === "power"; if (own && giver) return null;   // the state says it
    const l = own ? [] : x.all.filter((q) => { const w = partWords(x.h, q); return dom(q) === "sensor" && cls(x.h, q) === "power" && !NOT_USE.test(w) && (giver || !GIVES.test(w)) && !(x.kind === "car" && DRIVES.test(w)) && watt(x.h.states[q]) !== null; }), e = own ? x.ent : l.length > 1 && dom(x.ent) === "switch" ? outletOf(x.ent, l) || plainest(x.h, l.filter((q) => !/\d/.test(partWords(x.h, q)))) : plainest(x.h, l);
    return e && watt(x.h.states[e]) !== null && row("power", "Power now", reading(x.h, x.h.states[e]), e);
  },
  charged: (x) => { const s = sessionOf(x.h, x.device); return s && row("charged", "Charged", amount(x.h, s.kwh, "kWh"), s.id); },
  car: (x) => { const c = carAt(x.k, x.h, x.ent); return c && { ...row("car", "Car", [c.nameLabel, c.level != null && `${Math.round(c.level)} %`].filter(Boolean).join(" · "), ""), secret: true }; },
  outside: (x) => { const e = plainest(x.h, temps(x).filter((q) => { const w = partWords(x.h, q); return OUT.test(w) && !PART.test(w); })); return e && row("outside", "Outside", reading(x.h, x.h.states[e]), e); },
  inside: (x) => {
    if (dom(x.ent) === "climate" && x.type !== "poolHeater") { const own = current(x); if (own) return row("inside", "Inside", own, x.ent); }
    const e = plainest(x.h, temps(x).filter((q) => { const w = partWords(x.h, q); return IN.test(w) && !OUT.test(w) && !PART.test(w); })); return e && row("inside", "Inside", reading(x.h, x.h.states[e]), e);
  },
  temperature: (x) => {
    if (x.said.from !== undefined || (cls(x.h, x.ent) === "temperature" && dom(x.ent) === "sensor")) return null;   // the state says it
    const own = current(x); if (own) return row("temperature", "Temperature", own, x.ent);
    const l = temps(x).filter((q) => { const w = partWords(x.h, q); return !OUT.test(w) && !PART.test(x.kind === "tank" ? w.replace(/\b(water|tank|dhw)\b/g, "") : w); }), says = (q) => partWords(x.h, q), row1 = (key, label, some) => { const e = plainest(x.h, some); return e && row(key, label, reading(x.h, x.h.states[e]), e); };
    if (x.kind !== "cold") return row1("temperature", "Temperature", l);
    const cold = l.filter((q) => FREEZER.test(says(q)) && !FRIDGE.test(says(q))), rest = l.filter((q) => !cold.includes(q)); if (!cold.length || !rest.length) return row1("temperature", "Temperature", l);
    return [row1("fridge", "Fridge", rest), row1("freezer", "Freezer", cold)];
  },
  goal: (x) => { const s = x.h.states[x.ent], g = /^(climate|water_heater)$/.test(dom(x.ent)) && goalOf(s); return g && row("goal", "Target", `${goalNumbers(g, (v) => amount(x.h, v, "").trim())} ${tempUnitOf(x.h, s)}`, x.ent); },
  humidity: (x) => { const e = cls(x.h, x.ent) === "humidity" && dom(x.ent) === "sensor" ? "" : plainest(x.h, x.all.filter((q) => dom(q) === "sensor" && cls(x.h, q) === "humidity" && !GOAL.test(partWords(x.h, q)) && number(x.h, q) !== null)); return e && row("humidity", "Humidity", reading(x.h, x.h.states[e]), e); },
  /* The programme that runs, waits or has just ended. A machine that rests may still have one that somebody chose last, and that says nothing. */
  program: (x) => {
    const m = machineOf(x.h, x.ent); if (m && !/^(run|pause|wait|hold|done|wrong|door)$/.test(m.says)) return null; if (m?.says === "done" && !(Date.now() - Date.parse(m.by.last_changed) < 12 * 3600e3)) return null;
    const l = rowsBeside(x.h.entities, x.ent).filter((r) => PROGRAM.includes(r.translation_key) && !(r.hidden || r.hidden_by || r.disabled_by) && okS(x.h.states[r.entity_id]) && !/^(no_program|none|)$/.test(x.h.states[r.entity_id].state)).sort((a, b) => PROGRAM.indexOf(a.translation_key) - PROGRAM.indexOf(b.translation_key));
    if (!l.length) return null; const s = x.h.states[l[0].entity_id], said = x.h.formatEntityState ? stateWord(x.h, s) : s.state.replace(/_/g, " "); return row("program", "Programme", said.charAt(0).toUpperCase() + said.slice(1), l[0].entity_id);
  },
  door: (x) => { if (x.saysDoor || (x.fits && OPEN.has(cls(x.h, x.ent)))) return null; const l = doors(x); return l.length ? row("door", "Door", t(x.h, l.some((e) => x.h.states[e].state === "on") ? "Open" : "Closed"), l[0]) : null; },
  bubbles: (x) => { const e = bubblesOf(x.h, x.ent), s = e && x.h.states[e]?.state; return dom(e) === "binary_sensor" && /^(on|off)$/.test(s) ? row("bubbles", "Bubbles", stateWord(x.h, x.h.states[e]), e) : null; },
};
/* The entity that says which programme it is, by its key: Home Connect, Miele, LG (a dishwasher), HomeWhiz, SmartThings (a dishwasher) and Electrolux (an oven). It is only read. */
const PROGRAM = ["active_program", "selected_program", "program_id", "current_dish_washing_course", "washer_program", "dryer_program", "dishwasher_program", "oven_program", "program", "dishwasher_washing_course", "upperoven_oven_program", "bottomoven_oven_program"];
/* What the machine that this entity belongs to says, whichever of its entities it is, or null. */
function machineOf(h, ent) { const r = rowsBeside(h.entities, ent).find((q) => STATE_KEY.test(q.translation_key || "") && okS(h.states[q.entity_id])); return r ? machineNow(h, { entity_id: r.entity_id, ...h.states[r.entity_id] }) : null; }
const temps = (x) => x.all.filter((q) => dom(q) === "sensor" && cls(x.h, q) === "temperature" && !GOAL.test(partWords(x.h, q)) && number(x.h, q) !== null);
const current = (x) => { const s = x.h.states[x.ent], v = s?.attributes?.current_temperature; return okS(s) && typeof v === "number" && Number.isFinite(v) ? amount(x.h, v, tempUnitOf(x.h, s)) : ""; };
/* Every door of it: a fridge can have two, and it is only closed when all that answer are. */
const doors = (x) => [x.ent, ...x.all].filter((e) => dom(e) === "binary_sensor" && OPEN.has(cls(x.h, e)) && /^(on|off)$/.test(x.h.states[e]?.state));

/* The words of the makers for a cable that is in, on a charger that says how it is in one word. */
const CABLE = /^(plugged|car)$/, saysCharger = (h, e) => chargerSays(h.states[e]?.state), ownWord = (h, e) => dom(e) === "sensor" && !unit(h, e) && /^(enum)?$/.test(cls(h, e)) && CHARGE.test(partWords(h, e));
const charges = (h, l) => l.some((e) => dom(e) === "binary_sensor" && cls(h, e) === "battery_charging" && h.states[e].state === "on") || l.some((e) => dom(e) === "sensor" && !unit(h, e) && saysCharger(h, e) === "charge");
const plugged = (h, l) => l.some((e) => (dom(e) === "binary_sensor" && cls(h, e) === "plug" && h.states[e].state === "on") || (dom(e) === "sensor" && !unit(h, e) && (CABLE.test(saysCharger(h, e)) || (saysCharger(h, e) === "done" && ownWord(h, e)))));
const knows = (h, l) => l.some((e) => okS(h.states[e]) && ((dom(e) === "binary_sensor" && /^(battery_charging|plug)$/.test(cls(h, e))) || ownWord(h, e)));
const charging = (h, l) => (charges(h, l) ? "Charging" : plugged(h, l) ? "Plugged in" : knows(h, l) ? "Not charging" : "");
/* A charger does something when it charges or has a cable in. */
const busy = (h, ent) => itemState("evCharger", h.states[ent]).v === 1 || charges(h, [ent, ...beside(h, ent)]) || plugged(h, [ent, ...beside(h, ent)]);
/* The car at this charger, when there is only one that it can be: one car says that it has a cable in, it is not away, and no other charger has a cable in. Two cars, or two chargers, and nobody knows. */
function carAt(k, h, ent) {
  const items = placed(k), others = new Set(items.filter((i) => i.type === "evCharger" && i.ent && i.ent !== ent && deviceOf(h, i.ent) !== deviceOf(h, ent)).map((i) => i.ent));
  if (!busy(h, ent) || [...others].some((e) => busy(h, e))) return null;
  const cars = carsToAsk(h, items), drawn = [...new Set(items.filter((i) => kindOf(i.type) === "car" && i.ent).map((i) => deviceOf(h, i.ent)))].filter((d) => d && !cars.some((c) => c.device === d));   // a car that does not say how full it is counts too
  for (const d of drawn) cars.push({ device: d, nameLabel: h.devices?.[d]?.name_by_user || h.devices?.[d]?.name || "", level: null, away: items.some((i) => i.ent && deviceOf(h, i.ent) === d && okS(h.states[i.ent]) && h.states[i.ent].state !== "home") });
  const l = cars.filter((c) => { const all = beside(h, "", c.device); return !c.away && (charges(h, all) || plugged(h, all)); });
  return l.length === 1 ? l[0] : null;
}

const silent = (h, s) => t(h, s && s.state === "unknown" ? "Unknown" : "Not responding"), join = (l) => l.filter(Boolean).join(" · ");
/* What a charger says beside that it charges, the most important first. */
const TOLD = [["wrong", "Needs attention"], ["car", "Waiting for the car"], ["done", "The charging is done"]];
/* How it is, in words. */
function stateOf(x) {
  const { h, ent, type, kind, all } = x, s = h.states[ent];
  if (kind === "detail") return okS(s) ? stateWord(h, s) : silent(h, s);
  if (kind === "car") return join([okS(s) ? stateWord(h, s) : silent(h, s), t(h, charging(h, all) || "")]) || silent(h, s);
  if (kind === "charger") {
    const own = itemState(type, s), told = [...(dom(ent) === "sensor" && !unit(h, ent) ? [ent] : []), ...all.filter((e) => ownWord(h, e))].map((e) => saysCharger(h, e)), word = own.known && own.v === 1 ? "" : TOLD.find(([says]) => told.includes(says))?.[1]; if (word) return t(h, word);
    if (told[0] === "" && okS(s) && !/^(unknown|none|)$/i.test(s.state) && !own.known && !charging(h, all)) return t(h, "Unknown");   // a word that nobody knows
    const now = own.known && own.v ? "Charging" : plugged(h, [ent, ...all]) ? "Plugged in" : own.known ? "Not charging" : charging(h, all); return now ? t(h, now) : silent(h, s);
  }
  if (kind === "grill") return okS(s) ? stateWord(h, s) : silent(h, s);
  if (kind === "cold" || kind === "oven" || (workOf(type) && !x.fits)) {
    const left = hasTime(type) && s ? timeText(h, type, s) : "", other = !left && kind === "cycle" && all.find((e) => fitsWork(type, e, h.states[e].attributes) && workState(type, h.states[e], undefined, h).known); if (left) return left; const m = kind === "oven" && machineOf(h, ent); if (m && /^(wrong|wait)$/.test(m.says)) return join([t(h, m.says === "wrong" ? "Needs attention" : "Waiting to start"), m.why && t(h, m.why), m.starts && t(h, "starts {k}", { k: hhmm(h, m.starts) })]); if (other) return workText(h, type, h.states[other]);
    const l = doors(x); if (l.length) { x.saysDoor = true; return t(h, l.some((e) => h.states[e].state === "on") ? "Open" : "Closed"); }
    return kind === "cold" || kind === "oven" ? (okS(s) ? stateWord(h, s) : silent(h, s)) : workText(h, type, s);
  }
  return workText(h, type, s);
}

/** "", "guest" or "sitter": what Home hides now, for this person on this screen. The people of the home see everything, as everywhere in the 3D card. */
function hiding(k, h) {
  if (!h?.states || (k._fn && k._fn.fullTo > Date.now()) || resident(h)) return (k._thingHides = "");
  return (k._thingHides = hidesNow(h, k._config || {}, k._thingHides));
}
/** What the card of a thing says now, or null when there is nothing more to say than before.
    { name, state, rows: [{ key, label, text }], buttons: [{ ent, name }], secret }. secret: "guest" or "sitter" when Home does not show it: then only the name is said. */
export function cardFor(k, ent, control = k._control) {
  const live = k._hassLive || k._hass, h = k._hass, f = thingOf(k, ent); if (!f) return null;
  const kind = cardOf(f.type, ent), mode = hiding(k, live), gone = mode ? hiddenOnes(h) : new Set(), secret = (e) => !!e && gone.has(e) && !(mode === "sitter" && isLock(h, e));
  const base = { ent, kind, type: f.type, name: f.nameLabel, state: "", rows: [], buttons: [], secret: "" };
  if (mode && (kind === "car" || secret(ent))) return { ...base, secret: mode };
  if (kind === "plant") {
    const pot = Object.keys({ ...k._data?.planItems, ...k._fmStorage }).find(id => {
      const row = k._fmStorage?.[id] || k._data?.planItems?.[id];
      return row.type === f.type && (row.entity || row.ent) === ent;
    });
    const data = plantReadings(h, f, e => !e || (!secret(e) && !k._hides?.(e)));
    const limited = mode || control?.timeTravel?.() || k._hides?.(ent);
    return { ...base, ...data, pot: limited ? null : pot, canWater: !limited && !live.demo, history: limited ? null : data.history };
  }
  const s = h.states[ent], a = s?.attributes || {}, x = { k, h, ent, kind, type: f.type, device: deviceOf(h, ent), fits: fitsWork(f.type, ent, a), all: beside(h, ent).filter((e) => !secret(e) && !k._hides?.(e)) };
  x.said = workOf(f.type) && s ? workState(f.type, s, undefined, h) : {};
  const [want, classes] = LOOK[f.type] || LOOK[kind] || [[], []], state = stateOf(x), rows = want.flatMap((key) => ROWS[key](x) || []).filter((r) => r && r.text && !(mode && (r.secret || r.key === "charged")) && !(r.from && (secret(r.from) || k._hides?.(r.from))));
  deviceRows(x, rows);
  const bubbles = kind === "bath" ? bubblesOf(h, ent) : "", may = (e) => !!e && !secret(e) && !k._hides?.(e), buttons = [];
  if (control?.controllable(ent) === "turnedOn" && may(ent) && !/^(car|detail)$/.test(kind) && !/^(smartLock|garageDoorOpener)$/.test(f.type)) buttons.push({ ent, name: f.nameLabel });
  if (/^(switch|fan)\./.test(bubbles) && h.states[bubbles] && may(bubbles)) buttons.push({ ent: bubbles, name: t(h, "Bubbles") });
  // Without a panel of our own before, Home Assistant's box told all about its own entity: only what comes from another one is more.
  // Home Assistant does not know the things of an example home and has no box for them: there the card always comes.
  const more = live?.demo || buttons.length || rows.some((r) => workOf(f.type) || r.from !== ent) || (x.saysDoor && workOf(f.type)) || x.all.some((e) => DEAD.has(h.states[e].state) && classes.includes(cls(h, e)));
  const history = !mode && !k._hides?.(ent) && !control?.timeTravel?.() ? chartOf(h, rows, ent) : null;
  return more ? { ...base, state, history, heard: kind === "car" ? lastHeard(h, ent) : "", rows: rows.map(({ key, label, text }) => ({ key, label: t(h, label), text })), buttons } : null;
}

const shape = (c) => [c.secret, c.pot, c.canWater, c.history?.ent, c.history?.unit, c.rows.map((r) => [r.key, r.label]), !!c.heard, c.buttons.map((b) => b.ent)].join("|");
const button = (control, b) => `<div class="sg-rad" data-control="${esc(b.ent)}">${control.breaker(b.ent, { nameLabel: b.name })}</div>`;
function draw(k, c, control) {
  const h = k._hass, P = k._panel, ask = !c.secret && /^(cold|oven|detail)$/.test(c.kind) && asksDoor(k, c.ent);   // the box of a door asked which kind of door it is, and still does
  const rows = c.rows.map((r) => `<dt>${esc(r.label)}</dt><dd data-value="${r.key}">${esc(r.text)}</dd>`).join(""), under = historyHtml(c) + (c.pot ? '<div data-watering><p></p><span role="status"></span><button type="button" class="alla" data-key="water" style="min-height:44px;min-width:44px;white-space:normal" disabled>' + esc(t(h, "Watered")) + '</button></div>' : "") + c.buttons.map((b) => button(control, b)).join("") + (ask ? doorHtml(k, c.ent) + whyHtml(k) + roomHtml(k, c.ent) : "");
  if (!ask) whyOut(k);
  P.setAttribute("aria-label", c.name);
  P.innerHTML = panelHtml(h, { name: c.name, ent: c.ent, state: c.secret ? t(h, c.secret === "sitter" ? "Babysitter mode is on" : "Guest mode is on") : c.state, rows, under, info: !c.secret && !k._hides?.(c.ent) });
  drawDetails(k, c, thingOf(k, c.ent)?.f);
  if (c.pot) drawWatering(k, c);
  if (ask) { doorIn(k, P, c.ent); whyIn(k, P, c.ent); roomIn(k, P, c.ent); }
}
const byKey = (P, key) => [...(P.querySelectorAll?.("[data-key]") || [])].find((q) => q.dataset.key === key);
/** Shows the card, or the panel as before when there is nothing more to say. False: there was no panel before either, and the tap does what it always did. control: the Control that was pressed. */
export function showCard(k, ent, control = k._control) {
  let c = k._panel && cardFor(k, ent, control); if (!c) { k._thingCard = null; return showThing(k, ent); }
  k._closePanel(false); draw(k, c, control); let was = shape(c);
  /* Follows the home while it is open. Only what has changed is written, so that the finger, the focus and a screen reader stay where they are. */
  const mine = (k._thingCard = () => {
    const P = k._panel, dd = !P.hidden && P.querySelector?.("[data-thing]"); if (!dd || dd.dataset.thing !== ent || k._thingCard !== mine) { if (k._thingCard === mine) k._thingCard = null; return false; }
    const now = cardFor(k, ent, control) || { ...c, rows: [], history: null, heard: "", state: workOf(c.type) ? workText(k._hass, c.type, k._stat(ent)) : silent(k._hass, k._stat(ent)) }, active = k.shadowRoot?.activeElement, key = active && P.contains?.(active) ? active.dataset?.key : "";
    if (shape(now) !== was) { c = now; was = shape(now); draw(k, now, control); if (key) (byKey(P, key) || P.querySelector(".x"))?.focus({ preventScroll: true }); return true; }
    if (!now.secret && dd.textContent !== now.state) dd.textContent = now.state;
    const heard = now.heard && P.querySelector("[data-heard]"); if (heard && heard.textContent !== now.heard) heard.textContent = now.heard;
    for (const r of now.rows) { const at = P.querySelector(`[data-value="${r.key}"]`); if (at && at.textContent !== r.text) at.textContent = r.text; }
    for (const b of now.buttons) {
      const at = [...(P.querySelectorAll?.("[data-control]") || [])].find((q) => q.dataset.control === b.ent), html = control.breaker(b.ent, { nameLabel: b.name }), had = c.html?.[b.ent];
      if (at && html !== had) { at.innerHTML = html; if (key === `t-${b.ent}`) at.firstElementChild?.focus({ preventScroll: true }); } (c.html ||= {})[b.ent] = html;
    }
    return true;
  });
  clearInterval(k._thingT); if (hasTime(c.type)) k._thingT = setInterval(() => updateThing(k), 10e3);   // the minutes go on also when nothing in the home changes
  for (const b of c.buttons) (c.html ||= {})[b.ent] = control.breaker(b.ent, { nameLabel: b.name });
  k._panel.hidden = false; k._panel.querySelector(".x")?.focus({ preventScroll: true }); return true;
}
