

import * as THREE from "../three.module.min.js";
import { esc } from "../overview.js";
import { partLight } from "./light-parts.js";
import { FM_ID, TYPES, isSwitch, linksOf } from "./kit.js";
import { isPot, plantRole } from "./indoor-plant.js";
import { PROGRAM, STATE_KEY, STEP_KEY } from "./machine-words.js";
import { fits, fitsWork, kindOf, workOf } from "./item-state.js";
import { FAMILIES, catalogEntries, formSource, loadCatalog } from "./lamp-models.js";
import { LAMP_FIELD, MAX_LENGTH, MAX_SEG, LEVELS, validNr, standardHeight, standardMeasure } from "./lamp-build.js";
import { cornerLength, cornerNear, cornerWorld } from "./lamp-bend.js";
import { CORNER } from "./lamp-corner.js";
import { ceilAt } from "./room-at.js";
import { canRaise, hangs } from "./wall-items.js";
import { say, byName } from "./lang.js";
import { SPOT_ITEM, STRING_ITEM, placeOf } from "./plant-place.js";
import { tryOut, tryOutHtml, tryOutText } from "./try-light.js";
import { entSearchConnect, findModelRef, searchConnect } from "./lamp-search.js";
import { entSearchHtml, formImage, sourceHtml, searchHtml, searchStyle } from "./lamp-search-html.js";

const number = (v) => String(Math.round(v * 100) / 100).replace(".", globalThis.sgD || ","), readNumber = (el) => (String(el.value).trim() ? Number(String(el.value).replace(",", ".")) : NaN);
/* Sorting is only a suggestion. The chosen entity changes solely on an explicit press. */
function machineChoices(h, type, choices) {
  const match = /^(kitchenRow|dishwasher)$/.test(type) ? /dishwasher|dish.wash|diskmaskin/i
    : /^(dryer|dryingCabinet)$/.test(type) ? /dryer|torktumlare/i : /washer|washing.machine|tvättmaskin/i;
  const ranked = [];
  for (const row of choices) {
    const id = row.e, entry = h.entities?.[id], s = h.states[id], key = entry?.translation_key || "", a = s.attributes || {};
    if (entry?.hidden || entry?.hidden_by || entry?.disabled_by || entry?.entity_category === "config") continue;
    const words = [key, id, row.nameLabel, h.devices?.[entry?.device_id]?.name].join(" ");
    const known = match.test(/^(kitchenRow|dishwasher)$/.test(type) ? words : words.replace(/dishwasher/ig, ""));
    const status = STATE_KEY.test(key) || STEP_KEY.test(key) || a.device_class === "running" || /_(operation_state|machine_state|job_state|status)$/.test(id);
    const program = PROGRAM.includes(key) || /_program(me)?$/.test(id);
    const power = a.device_class === "power", door = /^(door|opening)$/.test(a.device_class);
    const order = door ? 3 : power ? 2 : status ? 0 : program ? 1 : 4;
    const silent = /^(unavailable|unknown)$/.test(s.state);
    const group = say(silent ? "Not responding" : ["Shows the machine state", "Shows the programme", "Power indicates activity", "Only shows the door", "Other sensor"][order]);
    ranked.push({ ...row, group, priority: (silent ? 20 : 0) + (known && order < 4 ? 0 : 5) + order });
  }
  return ranked.sort((a, b) => a.priority - b.priority);
}

export const linking = (type) => linksOf(TYPES[type])[0] || "";
export const isLampItem = (type) => !!linking(type);
const SORT = { light: ["lampItem", "Lights up in 3D when on"], media_player: ["mediaspelare", "The screen lights up when in use"], cover: ["curtain", "The curtain follows its position"], lock: ["lock", "The lid follows the lock"], device_tracker: ["tracker", "Shown when it is home"], calendar: ["calendar", "Highlighted before collection"], switch: ["switch", "The glow shows when on"], climate: ["termostat", "Covered when off"], lawn_mower: ["klippare", "Stripes show while the mower is mowing"] };

/* The same for what follows a sensor: the word in the search field, and what the thing shows. */
const SHOWS = { door: ["door sensor", "The door is open when the sensor says so"], lid: ["lock or sensor", "The lid is on when the lock is locked or the sensor is closed"], charger: ["sensor", "The light shines while it charges"], water: ["valve", "The light turns red when the water is shut off"],
  awning: ["awning", "It is as far out as its position"], blind: ["blind", "It is up as far as its position"], parcel: ["sensor", "Shown when there is a parcel"], car: SORT.device_tracker, lens: ["media player or sensor", "The lens shines when it is on"],
  smoke: ["smoke sensor", "It shines red when there is smoke"], ring: ["sensor", "The button shines when somebody rings"], online: ["sensor", "The lamps shine when it answers"], power: ["switch or sensor", "The lamp shines when it is on"],
  latch: ["lock or sensor", "The lamp shines when it is not locked"], alarm: ["alarm", "The lamp shines when the alarm is on"], siren: ["sensor", "The lamp shines when it sounds"], contact: ["door sensor", "The lamp shines when it is open"], motion: ["movement sensor", "The lamp shines when something moves"], camera: ["camera", "Its field of view starts here"],
  flap: ["lock", "It says whether it is locked"], bed: ["bed sensor", "It says whether somebody is in the bed"], desk: ["desk or height sensor", "It says how high it is"], cold: ["thermometer or door sensor", "It says how cold it is, or whether the door is open"], garage: ["garage door or sensor", "It says whether the garage door is open"],
  switch: ["lamp or switch", ""] };
const AWAY = "It is put away while the robot is shown where it is", ROBOT = { robotVacuum: ["robot vacuum", AWAY], robotMower: ["robot mower", AWAY] };
const LAMP_OR_DOOR = ["lamp or door sensor", ""];
/* The same for what works, with a sign above it. */
const WORKS = ["sensor or device", "A sign shows when it is working"], SIGNS = { cycle: ["door or status sensor", "A sign shows when it is running and when it is done"], heat: WORKS, tank: WORKS, pump: WORKS, air: WORKS, dry: WORKS, moist: WORKS, battery: ["battery sensor", "A sign shows how full it is"], thermo: ["thermostat", "A sign shows when it is heating"], bath: ["thermostat", "A sign shows when it is heating"], gauge: ["sensor", "It says what it measures"], airPurifier: ["sensor or device", "It shows when it works or how the air is"], leak: ["leak sensor", "A sign is seen through the furniture when it is wet"],
  play: ["mediaspelare", "A note shows when it is playing"], print: ["status sensor", "A sign shows when it is printing and when something is wrong"],
  sauna: ["thermostat or thermometer", "It says how warm the sauna is"], fish: ["thermostat or thermometer", "It says how warm the water is"], post: ["sensor", "A sign shows when something has arrived"], sprinkle: ["valve or sensor", "A sign shows when it is watering"], flow: WORKS, salt: ["salt sensor", "It says when the salt is running low"], food: ["food sensor", "It says how much food is left"], fire: ["thermometer or sensor", "A sign shows when it is warm"], clean: ["robot or sensor", "A sign shows when it is cleaning"], litter: ["status sensor", "A sign shows when it is cleaning and when the drawer is full"] };

const PLANT_FIELDS = { plant: "Plant", moisture: "Soil moisture", illuminance: "Light", temperature: "Temperature", conductivity: "Conductivity", battery: "Battery" };
const plantLinks = (k, u) => {
  if (u.plantSensors) return { ...u.plantSensors };
  const role = u.ent && plantRole(u.ent, (k._hassLive || k._hass)?.states?.[u.ent]);
  return role ? { [role]: u.ent } : {};
};

// Match the names people see in their own language. A suggestion never selects an entity.
function plantFields(k, u) {
  const h = k._hassLive || k._hass || {}, room = k._roomAt?.(u.x, u.z, u.y), links = plantLinks(k, u);
  const words = s => String(s || "").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
  const pot = words(u.nameLabel), byRole = new Map();
  for (const [id, state] of Object.entries(h.states || {})) {
    const role = plantRole(id, state), e = h.entities?.[id];
    if (!role || e?.disabled_by || e?.hidden_by || e?.hidden) continue;
    const area = e?.area_id || h.devices?.[e?.device_id]?.area_id, label = k._name?.(id) || state.attributes?.friendly_name || id;
    const near = room?.id && (k._entRoom?.(id) === room.id || (area && (area === room.area_id || k._data?.regions?.[area] === room.id)));
    const same = pot && (words(label).includes(pot) || words(id.slice(id.indexOf(".") + 1)).includes(pot));
    if (!byRole.has(role)) byRole.set(role, []);
    byRole.get(role).push({ id, label, suggested: !!(near || same) });
  }
  const fields = Object.entries(PLANT_FIELDS).map(([role, text]) => {
    const current = links[role], list = byRole.get(role) || [];
    if (current && !list.some(x => x.id === current)) list.push({ id: current, label: say("Unavailable"), suggested: false });
    list.sort((a, b) => byName(a.label, b.label));
    const groups = [true, false].map(group => {
      const items = list.filter(x => x.suggested === group).map(({ id, label }) =>
        `<option value="${esc(id)}"${id === current ? " selected" : ""}>${esc(label === id ? id : label + " · " + id)}</option>`).join("");
      return items && `<optgroup label="${esc(say(group ? "Suggested" : "Other"))}">${items}</optgroup>`;
    }).join("");
    return `<label>${esc(say(text))}<select style="min-height:44px;min-width:44px;max-width:100%" data-f="pot-${role}"><option value="">${esc(say("Not chosen"))}</option>${groups}</select></label>`;
  }).join("");
  return `<fieldset><legend>${say("Connect to Home Assistant (optional)")}</legend>${fields}
    <label>${say("Dry below (%) if the plant has no limit")}<input style="min-height:44px;min-width:44px;max-width:100%" type="number" inputmode="decimal" min="0" max="100" step="any" data-f="pot-limit" value="${esc(String(u.minMoisture ?? ""))}"></label></fieldset>`;
}

function choosePlantSource(editor, role, el) {
  const u = editor.draft, h = editor.k._hassLive || editor.k._hass;
  if (role === "limit") {
    const v = readNumber(el);
    if (!el.value && !el.validity?.badInput) delete u.minMoisture;
    else if (v >= 0 && v <= 100) u.minMoisture = v;
    else { el.value = String(u.minMoisture ?? ""); editor.notify(say("Enter a percentage from 0 to 100.")); }
    return;
  }
  if (!Object.hasOwn(PLANT_FIELDS, role)) return;
  const links = plantLinks(editor.k, u);
  if (!el.value) delete links[role];
  else if (plantRole(el.value, h?.states?.[el.value]) === role) links[role] = el.value;
  else { el.value = links[role] || ""; editor.notify(say("Unavailable")); return; }
  const first = Object.keys(PLANT_FIELDS).find(key => links[key]);
  if (first) { u.plantSensors = links; u.ent = links[first]; }
  else { delete u.plantSensors; delete u.ent; }
}

export const LAMP = {
  ...CORNER,

  lampChoiceHtml(u) {
    const alla = Object.entries(TYPES).filter(([, t]) => t.lm), outdoor = ([, t]) => t.outdoor;
    const rad = (rub, l) => `<fieldset><legend>${rub}</legend><div class="fmtyp">${l.map(([id, t]) => `<button type="button" class="lmbild" data-fm="type" data-v="${id}">${formImage(t.lm, null, 40)}${esc(t.nameLabel)}</button>`).join("")}</div></fieldset>`;
    return `<h3 tabindex="-1">${say(u.fresh ? "Add lamp" : "Change model: {a}", { a: esc(say(u.nameLabel)) })}</h3>
      <p>Search Govee lamps and all lamps that Zigbee2MQTT supports. The lamp does not need to exist in Home Assistant.</p>${searchHtml(this.lampSokt || "")}
      <p>Can't find the model? Choose the basic shape that is most alike.</p>${rad("Basic shapes", alla.filter((x) => !outdoor(x)))}${rad("Basic shapes, outdoors", alla.filter(outdoor))}
      <div class="fmk"><button type="button" data-fm="cancel">Cancel</button></div>`;
  },
  lampSearchConnect() { searchStyle(this.k.shadowRoot); searchConnect(this.panel, (t) => { this.lampSokt = t; }); },
  lampAutoName(u) {
    const before = u.nr && findModelRef(u.nr);
    return u.nameLabel === u.autoName || !!(before && before.nameLabel.slice(0, 60) === u.nameLabel) || !!(u.previousType && [TYPES[u.previousType].nameLabel, say(TYPES[u.previousType].nameLabel)].includes(u.nameLabel));
  },
  lampFill(u) {
    const t = TYPES[u.type]; if (!t || !t.lm) return;
    if (t.count && !u.seg) u.seg = standardMeasure(u.type, u).seg;
    if (t.modeKey === "height" && !Number.isFinite(u.height)) u.height = Math.max(0, Math.round((u.y - this.floorUnder(u)) * 100));
  },
  chooseLampItem(nr) {
    const u = this.draft, p = validNr(nr) && findModelRef(nr); if (!u || !p) return false;
    const type = "lm_" + p.fam, s = standardMeasure(type, p), nameLabel = p.nameLabel.slice(0, 60);
    if (!u.nameLabel || this.lampAutoName(u)) u.nameLabel = nameLabel;
    if (u.previousType && !TYPES[u.previousType].lm) u.f = null;
    if (u.previousType !== type) u.height = null;
    Object.assign(u, { autoName: nameLabel, nr: p.nr, level: p.level, m: s.m, seg: s.seg });
    this.chooseType(type, true); return true;
  },
  lampType(u, t, keep) {
    if (!isPot(u.type) && u.plantSensors) { delete u.plantSensors; delete u.ent; }
    if (!isPot(u.type)) delete u.minMoisture;
    if (!STRING_ITEM.has(u.type)) u.wound = null; if (!SPOT_ITEM.has(u.type)) delete u.by;
    if (!t.lm) { for (const f of LAMP_FIELD) if (f !== "ent" && f !== "by" && !(f === "height" && (hangs(t) || canRaise(u, t)))) delete u[f]; if (!isLampItem(u.type)) delete u.ent; return; }
    if (!keep) Object.assign(u, standardMeasure(u.type), { nr: undefined, level: "selected", height: null });
    if (!t.count) u.seg = undefined; else if (!u.seg) u.seg = standardMeasure(u.type, u).seg;
    if (t.modeKey === "height" && !Number.isFinite(u.height)) u.height = standardHeight(u.type, u.m, !this.k._roomAt(u.x, u.z), ceilAt(this.k._data, this.k._roomAt(u.x, u.z), u.x, u.z), u.nr);
    if (u.corner && !this.lampLong(u)) u.corner = undefined; else if (u.corner) u.m[0] = Math.round(cornerLength(u.corner) * 1000) / 10;
  },
  lampField(u, withoutEnt) {
    const out = {}, t = TYPES[u.type];
    if (!withoutEnt && isPot(u.type)) {
      if (u.plantSensors) out.plantSensors = { ...u.plantSensors };
      if (u.minMoisture != null) out.minMoisture = u.minMoisture;
    }
    const p = !withoutEnt && SPOT_ITEM.has(u.type) && u.by && placeOf(this.k, u.by.v), r2 = (v) => Math.round(v * 100) / 100; if (p) out.by = { ...u.by, d: [r2(u.x - p[0]), r2(u.z - p[1])] };   // from where it is let go in the end
    for (const f of LAMP_FIELD) if (f !== "by" && u[f] != null && u[f] !== "" && (f === "ent" ? !withoutEnt && isLampItem(u.type) : t && t.lm && (f !== "height" || t.modeKey === "height"))) out[f] = u[f];
    return out;
  },
  lampIImage() { if (this.lampLong(this.draft)) this.furnish.iImage(); },
  lampLong(u) { const t = u && TYPES[u.type]; return !!t && !!t.line && u.seg !== 1; },

  lampMeasureHtml(u) {
    const t = TYPES[u.type], lang = this.lampLong(u);
    return `<fieldset><legend>Model</legend><p>${formImage(t.lm, u.nr, 72)}</p><p>${u.nr ? `${say("Model number {a}.", { a: esc(u.nr) })} ` : ""}<strong>${esc(say(LEVELS[u.level] || LEVELS.selected))}.</strong>${u.nr && u.level !== "selected" ? ` <span class="lmkalla">${sourceHtml(formSource(u.nr))}</span>` : ""}${u.level === "series" || u.level === "guess" ? ` ${say("If it is wrong: tap Change model and pick the basic shape that looks most like it.")}` : ""}</p>
        ${lang && !u.corner ? `<label>Length (m)<input type="number" inputmode="decimal" min="0.1" max="${MAX_LENGTH}" step="any" data-f="len" value="${Math.round(u.m[0]) / 100}"></label>` : ""}
        ${t.count ? `<label>Number of lamps<input type="number" inputmode="numeric" min="1" max="${MAX_SEG}" step="1" data-f="seg" value="${u.seg}"></label>` : ""}
        ${t.modeKey === "height" ? `<label>${say(u.mark ? "Height above the ground (cm)" : u.deck ? "Height above the deck (cm)" : "Height above the floor (cm)")}<input type="number" inputmode="decimal" min="0" max="2000" step="any" data-f="height" value="${u.height}"></label>` : this.raiseHtml(u, t)}
        <label>Rotation (°)<input type="number" inputmode="numeric" step="1" data-f="aimDir" value="${u.aimDir}"></label>
        ${lang ? this.cornerHtml(u) : ""}</fieldset>
      <fieldset><legend>${lang ? "Colour" : "Size and colour"}</legend>
        ${lang ? "" : `<label>Width (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m0" value="${u.m[0]}"></label>
        <label>Depth (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m1" value="${u.m[1]}"></label>
        <label>Light height (cm)<input type="number" inputmode="decimal" min="0.5" max="2000" step="any" data-f="m2" value="${u.m[2]}"></label>`}
        <label>Luminous part<input type="color" data-f="f0" value="${esc(u.f[0])}"></label>
        <label>Base, foot and cable<input type="color" data-f="f1" value="${esc(u.f[1] || u.f[0])}"></label></fieldset>`;
  },
  lampConnectHtml(u) {
    if (isPot(u.type)) return plantFields(this.k, u);
    if (!isLampItem(u.type)) return "";
    const k = this.k, H = k._hass || {}, S = H.states || {}, without = new Set((k._newerList || []).map((n) => n.id)), nr = String(u.nr || "").toUpperCase(), links = linksOf(TYPES[u.type]);
    const modelRef = (e) => { const q = H.entities && H.entities[e], d = q && q.device_id && H.devices && H.devices[q.device_id]; return d ? [d.model_id, d.model].filter((x) => typeof x === "string").flatMap((x) => x.toUpperCase().split(/\s*\/\s*/)) : []; };
    const others = new Map(Object.entries(this.layer()).filter(([id, f]) => id !== u.id && f.ent).map(([id, f]) => [f.ent, f.nameLabel || f.name || id])), G = { same: [], without: [], finns: [] };
    for (const e of Object.keys(S)) if (links.some((d) => e.startsWith(d + ".")) && (e.startsWith("light.") || !(kindOf(u.type) || workOf(u.type)) || fits(u.type, e, S[e].attributes) || fitsWork(u.type, e, S[e].attributes)) && !partLight(H, e)) (nr && !others.has(e) && modelRef(e).includes(nr) ? G.same : !others.has(e) && without.has(e) ? G.without : G.finns).push([e, others.has(e) ? [k._name(e), say("already in: {a}", { a: others.get(e) })].join(" · ") : k._name(e)]);

    this.entEntries = [["Same model number", G.same], ["Lamp without its own shape in the house", G.without], ["Already in the house", G.finns]].flatMap(([group, l]) => l.sort((a, b) => byName(a[1], b[1])).filter(([e]) => e !== u.ent).map(([e, nameLabel]) => ({ e, nameLabel, group })));
    if (workOf(u.type) === "cycle") this.entEntries = machineChoices(H, u.type, this.entEntries);
    const dom = u.ent ? u.ent.split(".")[0] : links[0], light = dom === "light", [word, isLit] = !u.ent && light && links[1] && links[1] !== "switch" ? LAMP_OR_DOOR : (!light && (!u.ent || !fits(u.type, u.ent, S[u.ent]?.attributes)) && (SIGNS[u.type] || SIGNS[workOf(u.type)])) || ((!light || isSwitch(u.type)) && (SHOWS[kindOf(u.type)] || ROBOT[u.type])) || SORT[dom] || SORT.light;
    return `<fieldset><legend>Connect to Home Assistant (optional)</legend>
      ${u.type === "kitchenRow" ? `<p>${esc(say("Connect the dishwasher behind the first door on the left."))}</p>` : ""}
      <p>${u.ent && isSwitch(u.type) ? say(S[u.ent] ? "Connected to <strong>{a}</strong>. Tap it in 3D to turn this on or off." : "Connected to <strong>{a}</strong> (not found now).", { a: esc(k._name(u.ent)) }) : u.ent ? say(S[u.ent] ? "Connected to <strong>{a}</strong>. {b}, and tapping it opens it." : "Connected to <strong>{a}</strong> (not found now). {b}, and tapping it opens it.", { a: esc(k._name(u.ent)), b: say(isLit) }) : say(light ? "Not connected. Without a connection, lamp off. You can connect it any time: Edit item, tap the item." : "Not connected. Without a connection, the usual one. You can connect it any time: Edit item, tap the item.")}</p>
      ${u.ent ? `<div class="fmk"><button type="button" data-lment="">Remove the link</button></div>${light ? tryOutHtml(k, u.ent) : ""}` : ""}${entSearchHtml(this.entSokt || "", word)}</fieldset>`;
  },
  lampSource() {
    const el = this.panel.querySelector(".lmkalla"), nr = this.draft && this.draft.nr; if (!el || !nr || catalogEntries() || formSource(nr)) return;
    loadCatalog().then(() => { if (el.isConnected) el.innerHTML = sourceHtml(formSource(nr)); });
  },
  lampEntConnect() { this.plantFill(); this.lampSource(); searchStyle(this.k.shadowRoot); entSearchConnect(this.panel, this.entEntries || [], (t) => { this.entSokt = t; }); },
  lampEntChoose(e) {
    const u = this.draft; u.ent = e || undefined; this.entSokt = ""; this.draw();
    const f = this.panel.querySelector(e ? '[data-lment=""]' : '[data-lsok="e"]'); if (f) f.focus({ preventScroll: true });
    this.notify(say(e ? "Connected to {a}." : "The link is removed.", { a: e && this.k._name(e) }));
  },
  lampTryOut(v) {
    const u = this.draft; if (!u || !u.ent) return;
    const turnedOn = v === "" ? null : v === "1"; tryOut(this.k, u.ent, turnedOn); this.draw();
    const f = this.panel.querySelector(`[data-lmprova="${turnedOn == null ? (u.ent && "1") : v}"]`); if (f) f.focus({ preventScroll: true });
    this.notify(turnedOn == null ? "The preview has ended. The light is shown as it is." : tryOutText(turnedOn));
  },
  lampTryOutCheck() { const p = this.k._tryOut, u = this.draft; if (p && !(this.turnedOn && u && u.ent === p.e)) tryOut(this.k, null, null); },
  /** The list for the one who does not drag: which plant a spotlight stands by, or a string goes round. Filled when the plants are known. */
  plantHtml(u) {
    const spot = SPOT_ITEM.has(u.type); if (!spot && !(STRING_ITEM.has(u.type) && !u.corner)) return "";
    return `<fieldset><legend>${say(spot ? "Light a plant" : "Wind it round a plant")}</legend><p>${say(spot ? "Let the lamp go over a plant, or choose it here. It stands beside the plant, turned to it, and follows when the plant is moved." : "Let it go over a plant, or choose it here. It goes round the plant, as under Plant string lights.")}</p>
      <label>${say("Plant or tree")}<select data-f="by"><option value="">${say("No plant")}</option></select></label></fieldset>`;
  },
  plantFill() {
    const el = this.panel.querySelector('select[data-f="by"]'), u = this.draft; if (!el) return;
    this.plantLamp().then((m) => { if (!el.isConnected || this.draft !== u) return; const now = u.wound || (u.by || {}).v || ""; for (const [key, text] of m.choicesFor(this)) el.add(new Option(text, key)); el.value = now; }, () => {});
  },
  async plantLamp() { const k = this.k, m = await import("./plant-lamp.js"); if (!k._alwaysReg && k._alwaysStart) await k._alwaysStart(); return m; },
  /** A lamp from the catalogue was let go in the picture. */
  plantDrop(e) {
    const u = this.draft; if (!u || !(SPOT_ITEM.has(u.type) || STRING_ITEM.has(u.type)) || (this.including || []).length) return;
    return this.plantLamp().then((m) => { if (this.draft === u && !this.furnish.drag && !this.saving) return m.dropItem(this, e); }).catch((x) => this.k._error("the lamp by a plant", x));
  },
  lampOthers(f, el, done) {
    if (f.startsWith("pot-") && isPot(this.draft.type)) {
      if (done) choosePlantSource(this, f.slice(4), el);
      return true;
    }
    if (f === "by") { if (done) { const u = this.draft; this.plantLamp().then((m) => { if (this.draft !== u) return; m.chooseItem(this, el.value); this.panel.querySelector('select[data-f="by"]')?.focus({ preventScroll: true }); }, () => this.notify("Could not read the plants. Try again.")); } return true; }
    const u = this.draft, t = TYPES[u.type]; if (!/^(len|seg|height)$/.test(f)) return false;
    const v = readNumber(el), ok = f === "len" ? v >= 0.1 && v <= MAX_LENGTH : f === "seg" ? Number.isInteger(v) && v >= 1 && v <= MAX_SEG : v >= 0 && v <= 2000;
    if (!ok) { if (done) { this.draw(); this.notify(f === "len" ? say("Enter a length between 0.1 and {a} metres.", { a: MAX_LENGTH }) : f === "seg" ? say("Enter a number between 1 and {a}.", { a: MAX_SEG }) : "Enter a height between 0 and 2000 cm."); } return true; }
    if (f === "len") u.m[0] = Math.round(v * 1000) / 10;
    else if (f === "height") { u.height = Math.round(v * 10) / 10; this.land(true); }
    else {
      if (!done) return true;
      const F = FAMILIES[t.lm], len = v === 1 ? undefined : u.seg === 1 ? Math.min(MAX_LENGTH, (F.len / Math.max(1, F.seg - 1)) * (v - 1)) : u.m[0] / 100;
      if (v !== u.seg) Object.assign(u, standardMeasure(u.type, { nr: u.nr, len, seg: v }));
      if (v === 1) u.corner = undefined;
    }
    this.showRatio(); if (done) { this.draw(); this.notify(`${f === "height" ? "" : `${this.lampText(u)}. `}${this.placeText()}`); }
    return true;
  },
  lampText(u) { const t = TYPES[u.type]; return [this.lampLong(u) ? say("Length {a} m", { a: number(u.m[0] / 100) }) : "", u.corner && u.corner.length > 2 ? say("{n} corners", { n: u.corner.length - 2 }) : "", t.count ? say(u.seg === 1 ? "{n} light" : "{n} lights", { n: u.seg }) : ""].filter(Boolean).join(", "); },

  lampListHtml(f) {
    if (f.ent) return ` <span class="fmkopp"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>${say("Connected to {a}", { a: esc(this.k._name(f.ent)) })}</span>`;
    return isLampItem(f.type) ? ` (${say("not connected")})` : "";
  },
  lampNear(e) {
    const k = this.k, r = this.furnish.theTile(); this.furnish.rw = r.width; this.furnish.rh = r.height; const known = [];
    for (const [id, f] of Object.entries(this.layer())) {
      if (!FM_ID.test(id) || !TYPES[f.type] || !TYPES[f.type].lm || !(k._meshPerName[id] || []).length) continue;
      const h = f.m[2] / 200, P = this.lampLong(f) ? cornerWorld(f).map((p) => [p[0], p[1] + h, p[2]]) : [[f.x, f.y + h, f.z], [f.x, f.y + h, f.z]], n = cornerNear(P, (...p) => this.furnish.display(...p), e.clientX - r.left, e.clientY - r.top); if (n.a < 22) known.push({ id, a: n.a, v: new THREE.Vector3(...n.v) });
    }
    const goal = known.length && k._pickGoal.filter((m) => m.visible && m.parent && m.parent.visible !== false), ray = new THREE.Raycaster();
    for (const q of known.sort((p, r2) => p.a - r2.a)) {
      const dir = q.v.clone().sub(k._cam.position), l = dir.length(); ray.set(k._cam.position, dir.normalize());
      const h = ray.intersectObjects(goal, false)[0]; if (!h || h.object.name === q.id || h.distance > l - 0.35) return q.id;
    }
    return null;
  },
};
