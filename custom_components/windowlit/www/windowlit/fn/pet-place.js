// Where a dog or a cat is, from the sensors somebody has chosen for it. Only reading and arithmetic, nothing is drawn here.
// Three kinds of sensor, each may be left out: a flap or a tag that says in or out, one that names the room, and a tracker with a position (GPS).
// What is not known is said, never guessed: a pet is only drawn where a sensor puts it.
import { toXZ } from "./planbuild-neighbors.js";
import { houseDegrees, fromRing } from "./mower.js";
import { inRing, roomAt } from "./room-at.js";
import { byName } from "./lang.js";

export const PETS_KEY = "sg_pets", MOST = 6;
export const KINDS = { dog: "Dog", cat: "Cat" };
export const COATS = { brown: "Brown", black: "Black", white: "White", grey: "Grey", ginger: "Ginger", cream: "Cream" };
export const ROLES = ["flap", "room", "tracker"];
const GPS_OLD_MS = 3 * 3600e3, ROUGH_M = 60, BESIDE_M = 4, OWN_ID = /^[a-z0-9]{1,24}$/, ENTITY = /^[a-z_]+\.[a-z0-9_]{1,250}$/;
const SILENT = new Set(["", "unknown", "unavailable", "none"]);
const IN = new Set(["inside", "indoor", "indoors", "in", "home", "hemma", "inne", "drinnen", "intérieur", "dedans", "dentro", "binnen", "sisällä"]), OUT = new Set(["outside", "outdoor", "outdoors", "out", "not_home", "away", "borta", "ute", "draußen", "draussen", "dehors", "fuera", "fuori", "buiten", "ulkona"]);
const num = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const low = (s) => String(s ?? "").trim().toLowerCase();
export const flat = (s) => low(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const alive = (s) => !!s && !SILENT.has(low(s.state));
const since = (s) => Date.parse(s.last_changed || s.last_updated || "") || null;

/** What is saved, made whole: { v: 1, pets: [{ id, name, kind, coat, flap, room, tracker }] }. Anything else is dropped. */
export function normal(v) {
  const seen = new Set(), pets = [];
  for (const p of Array.isArray(v?.pets) ? v.pets : []) {
    if (typeof p?.id !== "string" || !OWN_ID.test(p.id) || seen.has(p.id) || pets.length >= MOST) continue; seen.add(p.id);
    const q = { id: p.id, name: String(p.name ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 30), kind: Object.hasOwn(KINDS, p.kind) ? p.kind : "dog", coat: Object.hasOwn(COATS, p.coat) ? p.coat : "brown" };
    for (const r of ROLES) if (typeof p[r] === "string" && ENTITY.test(p[r])) q[r] = p[r];
    pets.push(q);
  }
  return { v: 1, pets };
}

/** true in, false out, null not known. A flap that only says open or closed does not know which way the pet went. */
export function inOrOut(st) {
  if (!alive(st)) return null;
  const s = low(st.state);
  if (st.entity_id?.startsWith("binary_sensor.")) return s === "on" ? true : s === "off" ? false : null;
  return IN.has(s) ? true : OUT.has(s) ? false : null;
}

/** The room a sensor names, or null. Its name, its own id or its area; else the only room whose name is a part of what is said. */
export function roomSaid(st, rooms, areas = {}) {
  if (!st) return null;
  const list = (rooms || []).filter((r) => r.box), size = (r) => (r.box[2] - r.box[0]) * (r.box[3] - r.box[1]), most = (l) => l.reduce((a, b) => (!a || size(b) > size(a) ? b : a), null);
  for (const raw of [st.attributes?.area_id, st.attributes?.area, st.attributes?.area_name, st.attributes?.room, st.state]) {
    const w = typeof raw === "string" && !SILENT.has(low(raw)) ? flat(raw) : ""; if (!w || IN.has(w) || OUT.has(low(raw))) continue;
    const area = Object.values(areas || {}).find((a) => a && (flat(a.name) === w || flat(a.area_id) === w));
    const names = (r) => [r.nameLabel, r.id].map(flat), hit = list.filter((r) => names(r).includes(w));
    if (hit.length) return most(hit);
    const own = list.filter((r) => r.area_id && (flat(r.area_id) === w || r.area_id === area?.area_id)); if (own.length) return most(own);
    const part = list.filter((r) => { const n = flat(r.nameLabel); return n.length > 2 && (` ${w} `.includes(` ${n} `) || ` ${n} `.includes(` ${w} `)); }); if (part.length === 1) return part[0];
  }
  return null;
}

const plotOf = (d) => { const p = d?.plotBoundary, m = d?.mark?.plot; return Array.isArray(p) && p.length > 2 ? p : Array.isArray(m) && m.length === 4 ? [[m[0], m[1]], [m[2], m[1]], [m[2], m[3]], [m[0], m[3]]] : null; };

/** The tracker in metres: { x, z, accuracy, m: how far from the plot, t }, or { why }: none, old, rough (too inexact to say where on a plot), home (the home has no position). */
export function gpsPlace(hass, id, d, now = Date.now()) {
  const st = hass?.states?.[id], a = st?.attributes || {}, lat = num(a.latitude), lon = num(a.longitude);
  if (!st || low(st.state) === "unavailable" || lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (!lat && !lon)) return { why: "none" };
  const t = Date.parse(st.last_updated || st.last_changed || "") || null; if (t && now - t > GPS_OLD_MS) return { why: "old", t };
  const ref = houseDegrees(hass, d); if (!ref) return { why: "home", t };
  const [x, z] = toXZ(lat, lon, ref), P = plotOf(d), accuracy = num(a.gps_accuracy) || null;
  const m = P ? (inRing(P, x, z) ? 0 : fromRing(P, x, z)) : Math.max(0, Math.hypot(x - (ref.at?.[0] || 0), z - (ref.at?.[1] || 0)) - 30);
  return { x, z, accuracy, m, t, rough: accuracy > ROUGH_M };
}

/** Where the pet is:
    { where: "room", room, t }           a sensor names the room
    { where: "plot", x, z, accuracy, t } out on the plot, at this place
    { where: "in" | "out" | "home", t }  in, out, or at home, but the place is not known
    { where: "away", m, t }              so many metres from the plot (m can be missing)
    { where: "unknown", why }            none: no sensor answers, old, unset: no sensor is chosen */
export function petPlace(hass, pet, d, { rooms = d?.room, now = Date.now() } = {}) {
  const S = hass?.states || {}, flap = pet.flap && S[pet.flap], tag = pet.room && S[pet.room], within = flap ? inOrOut(flap) : null;
  if (!ROLES.some((r) => pet[r])) return { where: "unknown", why: "unset" };
  const room = alive(tag) && within !== false ? roomSaid(tag, rooms, hass.areas) : null; if (room) return { where: "room", room, t: since(tag) };
  if (within === true) return { where: "in", t: since(flap) };
  const g = pet.tracker ? gpsPlace(hass, pet.tracker, d, now) : { why: "none" };
  if (!g.why) {
    const slack = Math.max(BESIDE_M, Math.min(ROUGH_M, g.accuracy || 0)), t = g.t;
    if (g.m > slack) return { where: "away", m: Math.round(g.m), t };
    if (within == null && (g.rough || roomAt(d?.room, g.x, g.z))) return { where: "home", t };   // satellites cannot tell the kitchen from the lawn outside it
    if (!g.rough && d?.type !== "apartment") return { where: "plot", x: g.x, z: g.z, accuracy: g.accuracy, t };
  }
  if (within === false) return { where: "out", t: since(flap) };
  const word = pet.tracker && alive(S[pet.tracker]) && g.why !== "old" ? inOrOut(S[pet.tracker]) : null;   // a tag that only says home or away
  if (word != null) return word ? { where: "home", t: since(S[pet.tracker]) } : { where: "away", t: since(S[pet.tracker]) };
  if (alive(tag) && OUT.has(low(tag.state))) return { where: "away", t: since(tag) };
  return { where: "unknown", why: g.why === "old" ? "old" : "none", ...(g.why === "old" ? { t: g.t } : {}) };
}

/** What can be chosen for each kind of sensor: [{ id, name }], those that belong to a pet first. The chosen one is always there, also when it is gone. */
const PET_MAKER = /tractive|sure ?pet|sureha|surehub|petkit|petlibro|petsafe|weenect|pawtrack|fressnapf|petwalk|onlycat|catflap|cat flap|katt|hund|\bpets?\b|\bdog\b|\bcat\b/;
export function choices(hass, role, rooms, chosen) {
  const S = hass?.states || {}, E = hass?.entities || {}, D = hass?.devices || {}, out = [];
  for (const [id, s] of Object.entries(S)) {
    const e = E[id] || {}, dom = id.split(".")[0], a = s.attributes || {}; if (e.hidden && id !== chosen) continue;
    const dev = D[e.device_id] || {}, about = low([e.platform, dev.manufacturer, dev.model, dev.name_by_user || dev.name, id.replace(/_/g, " "), a.friendly_name].join(" ")), pet = PET_MAKER.test(about);
    const gps = num(a.latitude) != null && num(a.longitude) != null;
    const fits = role === "tracker" ? dom === "device_tracker" && (gps || pet || a.source_type !== "router")
      : role === "flap" ? (dom === "binary_sensor" && (a.device_class === "presence" || (pet && !["battery", "connectivity", "problem", "door", "opening", "lock", "motion"].includes(a.device_class))) && (pet || e.platform !== "mobile_app"))
        || (["sensor", "select", "input_select"].includes(dom) && (inOrOut(s) != null || (a.options || []).some((o) => IN.has(low(o))))) || (dom === "device_tracker" && !gps && pet)
        : ["sensor", "select", "input_select", "device_tracker"].includes(dom) && !a.unit_of_measurement && (["mqtt_room", "bermuda"].includes(e.platform) || !!roomSaid(s, rooms, hass.areas) || (a.options || []).some((o) => roomSaid({ state: o }, rooms, hass.areas)));
    if (fits || id === chosen) out.push({ id, name: String(a.friendly_name || id), first: pet || (role === "tracker" && gps && a.source_type === "gps" && e.platform !== "mobile_app") });
  }
  if (chosen && !S[chosen]) out.push({ id: chosen, name: chosen, first: true });
  return out.sort((a, b) => b.first - a.first || byName(a.name, b.name)).map(({ id, name }) => ({ id, name }));
}
