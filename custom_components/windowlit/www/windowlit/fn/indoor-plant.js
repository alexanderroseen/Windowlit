import { privateView } from "./private-view.js";
import { midnight, hourIn } from "./night-hours.js";
import { tempHome, tempUnit, northMonth } from "./home-units.js";
import { careUnits } from "./plant-care-units.js";
import { dateHere } from "./home-date.js";
import { dateText, t, zoneOf } from "./lang.js";
import { readVersion, write, conflict } from "./ha-storage.js";

// The lightweight catalogue keys. Importing the drawing here would also load its geometry in the editor.
const pots = new Set("plantItem yucca palm monstera strelitzia alocasia fern snakePlant zzPlant mothOrchid pelargonium fiddleLeafFig peaceLily goldenPothos spiderPlant umbrellaTree ponytailPalm aloeVera columnCactus poinsettia hyacinth amaryllis dragonTree rubberPlant".split(" "));
export const isPot = type => pots.has(type);
const metrics = {
  moisture: ["Soil moisture", "%"], illuminance: ["Light", "lx"], temperature: ["Temperature", "°C"],
  conductivity: ["Conductivity", "µS/cm"], battery: ["Battery", "%"]
};
export function plantRole(id, state) {
  if (id?.startsWith("plant.")) return "plant";
  if (!id?.startsWith("sensor.")) return "";
  const a = state?.attributes || {}, dc = a.device_class;
  if (!dc && /(?:^|_)moisture(?:_|$)/.test(id.slice(7)) && a.unit_of_measurement === "%") return "moisture";
  if (dc === "conductivity" || (!dc && /^[μµum]?S\/cm$/u.test(a.unit_of_measurement))) return "conductivity";
  return Object.hasOwn(metrics, dc) ? dc : "";
}

const number = v => typeof v === "number" || (typeof v === "string" && v.trim()) ? Number(v) : NaN;
const percent = v => number(v) >= 0 && number(v) <= 100 ? number(v) : NaN;
const silent = s => !s || s.state == null || s.state === "" || ["unknown", "unavailable"].includes(s.state);
const limits = (a, f) => [a.min_moisture, a.moisture_min, a.thresholds?.moisture?.min, f.minMoisture].map(percent).find(Number.isFinite);
const sensorOf = f => f.soilSensor || f.ent || f.entity;

// A linked probe is authoritative, even if a plant still has an older reading.
export function plantReadings(h, f, allowed = () => true) {
  const links = { ...f.plantSensors }, primary = sensorOf(f), role = plantRole(primary, h.states[primary]);
  if (role) links[role] ||= primary;
  const plant = links.plant?.startsWith("plant.") && allowed(links.plant) ? h.states[links.plant] : null;
  const a = !silent(plant) ? plant.attributes || {} : {}, min = limits(a, f);
  const rows = [];
  let dry = false, history = null, known = false, soil, missing = false;
  for (const [key, [word, fallback]] of Object.entries(metrics)) {
    const id = links[key], s = id && h.states[id];
    if (id && (!allowed(id) || !id.startsWith("sensor.") || (s && plantRole(id, s) !== key))) continue;
    if (!id && a[key] == null) continue;
    const from = id || links.plant, label = t(h, word);
    let value = number(id ? s?.state : a[key]), unit = (id ? s?.attributes?.unit_of_measurement : a[key + "_unit"]) || fallback;
    if ((id && silent(s)) || !Number.isFinite(value)) {
      missing = true;
      rows.push({ key, label, from, text: t(h, "Not responding") });
      continue;
    }
    known = true;
    if (key === "moisture") {
      if (unit === "%" && Number.isFinite(percent(value))) soil = value;
      dry = unit === "%" && Number.isFinite(percent(value)) && value < min;
      if (id) history = { ent: id, label, unit };
    }
    if (key === "temperature") {
      value = tempHome(h, { attributes: { unit_of_measurement: unit } }, value);
      unit = tempUnit(h);
    }
    rows.push({ key, from, label, text: Number(value.toFixed(2)).toLocaleString(h.language || "en") + " " + unit });
  }
  const state = dry ? "Needs water" : missing || (!known && silent(plant)) ? "Not responding"
    : plant?.state === "problem" ? "Needs attention" : plant?.state === "ok" ? "OK"
    : soil != null && min != null ? "At or above the watering threshold" : "Readings";
  return { rows, history, dry, state: t(h, state) };
}

export function thirstyRooms(k, h) {
  const rooms = new Map();
  for (const [id, f] of Object.entries({ ...k._data?.planItems, ...k._fmStorage })) {
    const ent = sensorOf(f);
    if (!isPot(f.type) || !ent || k._hides?.(ent) || !plantReadings(h, f, e => !e || !k._hides?.(e)).dry) continue;
    const room = f.room?.id || f.room || k._roomAt?.(f.x, f.z, f.y)?.id || k._entRoom?.(ent), group = k._roomGroup?.[room], key = group?.id || room || id;
    if (!rooms.has(key)) rooms.set(key, { keyName: "water:" + key, ent, roomG: group?.id, modeKey: t(h, "Needs water"),
      heading: group?.nameLabel || room || f.nameLabel, names: [], order: 7 });
    rooms.get(key).names.push(f.nameLabel || ent);
  }
  return [...rooms.values()].map(r => ({ ...r, text: r.modeKey + " · " + r.heading, cat: r.names.join(", ") }));
}

// One small map, keyed by the drawing id. Undo only applies to this exact edit.
const store = "fam_plant_watered";
export async function watering(h, id, action = null) {
  const key = "pot_" + id;
  // Old servers cannot compare versions. Keep each plant in a separate
  // record there. Retain the old map as a read-only fallback for migration.
  const bytes = new TextEncoder().encode(key);
  let a = 1, b = 0;
  for (const byte of bytes) { a = Math.imul(a ^ byte, 16777619); b = Math.imul(b + byte, 31); }
  const single = "fam_plant_date_" + (a >>> 0) + "_" + (b >>> 0);
  for (let attempt = 0; ; attempt++) {
    const { value, version } = await readVersion(h, store);
    if (value != null && (typeof value !== "object" || Array.isArray(value))) throw Error("Invalid watering log");
    let previous = Number.isSafeInteger(value?.[key]) ? value[key] : null;
    if (!version) {
      const row = (await readVersion(h, single)).value;
      if (row != null) {
        if (row.plant !== key) throw Error("Unexpected plant");
        previous = row.date;
      }
      if (!action) return previous;
      if (previous !== action.expected) throw Error("The watering date has changed");
      await write(h, single, { plant: key, date: action.date });
      return action.date;
    }
    // Until the first versioned edit the per-plant record supersedes the
    // old shared log, including a cleared date. Mark the handover in the
    // same conditional write so an undo cannot revive that record.
    const migrated = "migrated_" + key;
    const row = value?.[migrated] ? null : (await readVersion(h, single)).value;
    const legacy = row?.plant === key;
    // An earlier version may already have saved a newer date without a marker.
    if (legacy && (row.date === null || (Number.isSafeInteger(row.date) && (previous == null || row.date > previous)))) previous = row.date;
    if (!action) return previous;
    if (previous !== action.expected) throw Error("The watering date has changed");
    const next = { ...value };
    if (legacy) next[migrated] = true;
    if (action.date == null) delete next[key]; else next[key] = action.date;
    try { await write(h, store, next, version); return action.date; }
    catch (e) { if (attempt || !conflict(e)) throw e; }
  }
}

export function plantAdvice(h, data, date = new Date()) {
  const month = dateHere(date, zoneOf(h)).getMonth() + 1;
  const winter = [12, 1, 2].includes(northMonth(h, data, month));
  return careUnits(h, t(h, winter ? "Check the soil before watering. In winter it may dry more slowly." : "Check the soil before watering and drain the saucer afterwards."));
}

export function needsWater(k, h) {
  const hidden = id => id && (k._hides?.(id) || k.profileAllows?.(id) === false);
  const garden = k._plantFil?.plants || k._alwaysReg?.plants || [];
  const pots = Object.values({ ...k._data?.planItems, ...k._fmStorage }).filter(v => isPot(v.type));
  return [...pots, ...garden].some(v => !hidden(sensorOf(v)) && plantReadings(h, v, id => !hidden(id)).dry);
}

export function wetNight(rows, from, to, total) {
  let prev;
  for (const row of rows || []) {
    if (!row?.s?.trim?.() || !Number.isFinite(+row.s)) continue;
    const at = row.lu * 1000, v = Number(row.s);
    if (at >= from && at < to && v > 0 && (!total || v > prev)) return true;
    prev = v;
  }
  return false;
}

async function rain(k, h, note, current) {
  // A forecast and "the last 7 days" are also precipitation. Only a gauge that counts up, or the intensity now, tells about the night.
  const gauge = a => a?.device_class === "precipitation_intensity" || a?.device_class === "precipitation" && /^total/.test(a.state_class || "");
  const id = Object.keys(h.states || {}).find(e => e.startsWith("sensor.") && gauge(h.states[e]?.attributes) &&
    !k._hides?.(e) && k.profileAllows?.(e) !== false);
  if (!id || !h.callWS || h.demo) return;
  const now = Date.now(), z = zoneOf(h), day = hourIn(now, z) >= 22 ? 1 : 0;
  const from = midnight(now, day - 1, z, 22), to = Math.min(now, midnight(now, day, z, 6));
  const { retrieveHistoryLog } = await import("./time.js");
  if (!current()) return;
  const history = await retrieveHistoryLog(h, [id], from, to, false);
  if (current() && wetNight(history?.[id], from, to, h.states[id].attributes.device_class === "precipitation"))
    note.textContent = t(h, "It rained overnight. Check the soil before watering.");
}

export function gardenWater(k, panel, v) {
  const live = () => k._hassLive || k._hass, h = live();
  const allowed = () => privateView(k, live()) && !k._control?.timeTravel?.() && !k._offline;
  const root = panel.querySelector?.("[data-watering]");
  if (!root || !allowed() || !v?.id || h.demo) return;
  const data = plantReadings(h, v, id => !id || (!k._hides?.(id) && k.profileAllows?.(id) !== false));
  root.innerHTML = '<div></div><p></p><span role="status"></span> <button type="button" class="k alla" style="min-width:44px;min-height:44px;white-space:normal" disabled>Watered</button>';
  root.querySelector("div").textContent = [data.dry && t(h, "Needs water"), ...data.rows.map(r => r.label + " " + r.text)].filter(Boolean).join(" · ");
  drawWatering(k, { pot:"garden:" + v.id, canWater:true, panel, allowed });
}

export function drawWatering(k, c) {
  const panel = c.panel || k._panel;
  const root = panel.querySelector?.("[data-watering]");
  if (!root || !c.pot) return;
  const h = k._hassLive || k._hass, message = root.querySelector("span"), button = root.querySelector("button");
  const current = () => panel.querySelector("[data-watering]") === root && !panel.hidden &&
    panel.isConnected !== false && (!c.allowed || c.allowed());
  const note = root.querySelector("p");
  if (c.panel) rain(k, h, note, current).catch(() => {});
  else note.textContent = plantAdvice(h, k._data);
  let date, undo;
  async function update(save) {
    button.disabled = true;
    root.setAttribute("aria-busy", "true");
    try {
      const was = date;
      date = await watering(h, c.pot, save ? { expected: date, date: undo ? undo.date : Date.now() } : null);
      if (!current()) return;
      undo = save && !undo ? { date: was } : null;
      message.textContent = date ? t(h, "Watered") + " · " + dateText(h, date) : t(h, "No watering recorded");
      button.textContent = t(h, undo ? "Undo" : "Watered");
      button.disabled = false;
    } catch {
      if (!current()) return;
      message.textContent = t(h, "Could not update watering. Reopen the card to try again.");
    } finally { root.setAttribute("aria-busy", "false"); }
  }
  button.hidden = !c.canWater;
  button.textContent = t(h, "Watered");
  if (!c.canWater || !h.callWS) { button.hidden = true; return; }
  button.onclick = () => { if (current() && !button.disabled && c.canWater) update(true); };
  update(false);
}
