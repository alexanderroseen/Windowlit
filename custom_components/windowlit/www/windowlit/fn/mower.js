// The robot mower on the plot: where it is, its map, how much is mown and what it is doing. Only reading and arithmetic, nothing is drawn here.
// Mowers that tell their place do it as latitude and longitude, never in the frame of the house (Husqvarna Automower, Mammotion, Worx with a
// GPS module, Navimow, Lymow). The home position in Home Assistant can be many metres wrong, so the place is fitted at the charging
// station: what the mower says while it is docked is where the station stands in the model. One that also tells metres from its station, on a map
// of its own (Navimow), is placed by those as soon as the turn of that map is learnt (mower-turn.js).
import { toXZ } from "./planbuild-neighbors.js";
import { mowerMap } from "./device-maps.js";
import { robotBase } from "./house-frame.js";
import { inRing } from "./room-at.js";
import { info as areaInfo, fileUrl } from "./datadir.js";
import { asNew } from "./old-words.js";
import { onDevice } from "./quick-changes.js";

export const MOWING = ["mowing", "returning", "paused"], MOVING = ["mowing", "returning"];
const OLD_MS = 15 * 60e3, FIT_M = 80, NEAR_HOME_M = 1000, EXACT_M = 1, BESIDE_M = 3;
const STATES = ["mowing", "returning", "paused", "docked", "error", "idle"];
const num = (v) => { const n = typeof v === "string" && !v.trim() ? NaN : Number(v); return v == null || !Number.isFinite(n) ? null : n; };
const silent = (s) => !s || s.state === "unavailable" || s.state === "unknown";

// every entity of the mower's own device
const siblings = (hass, id) => {
  const E = hass?.entities || {}, dev = E[id]?.device_id;
  return dev ? onDevice(hass, dev).filter((e) => e !== id && hass.states?.[e]) : [];
};
const degrees = (a) => {
  const lat = num(a?.latitude ?? a?.lat), lon = num(a?.longitude ?? a?.lon ?? a?.lng);
  return lat == null || lon == null || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0) ? null : { lat, lon };
};
const geoFeatures = (hass, id) => {
  for (const e of siblings(hass, id)) { const f = hass.states[e].attributes?.geojson?.features; if (Array.isArray(f) && !silent(hass.states[e])) return { entity: e, features: f.slice(0, 500) }; }
  return null;
};

// where the mower says it is, in degrees. accuracy in metres; null when it is not known (a tracker that says 0 has not measured it)
export function mowerDegrees(hass, id) {
  const st = hass?.states?.[id]; if (silent(st)) return null;
  const from = (s, entity, a, more) => { const p = degrees(a); return p && { ...p, entity, accuracy: num(more?.gps_accuracy) || null, t: Date.parse(s.last_updated || s.last_changed) || null }; };
  for (const e of siblings(hass, id)) if (e.startsWith("device_tracker.") && !silent(hass.states[e])) { const p = from(hass.states[e], e, hass.states[e].attributes, hass.states[e].attributes); if (p) return p; }
  const own = from(st, id, st.attributes?.position, st.attributes) || from(st, id, st.attributes, st.attributes); if (own) return own;
  const g = geoFeatures(hass, id), r = g && g.features.find((f) => f?.properties?.type === "robot" && f.geometry?.type === "Point"), c = r && r.geometry.coordinates;
  return Array.isArray(c) ? from(hass.states[g.entity], g.entity, { latitude: c[1], longitude: c[0] }) : null;
}

// metres from the charging station on the mower's own map, which points any way
export function mowerLocal(hass, id) {
  if (silent(hass?.states?.[id])) return null;
  for (const e of siblings(hass, id)) {
    const s = hass.states[e], x = num(s.attributes?.local_x), y = num(s.attributes?.local_y);
    if (e.startsWith("device_tracker.") && !silent(s) && x != null && y != null) return { x, y, entity: e, t: Date.parse(s.last_updated || s.last_changed) || null };
  }
  return null;
}

// the house in degrees: its own position, unless Home Assistant says the home is somewhere else altogether
export function houseDegrees(hass, d) {
  const geo = d?.surroundings?.geo || {}, north = Array.isArray(geo.north) && geo.north.every(Number.isFinite) ? geo.north : [0, -1];
  const home = degrees(hass?.config), own = degrees(geo), at = Array.isArray(geo.at) && geo.at.length === 2 && geo.at.every(Number.isFinite) && geo.at.some(Boolean) ? { at: geo.at } : {};   // where that is in the model
  if (own && (!home || Math.hypot(...toXZ(own.lat, own.lon, home)) < NEAR_HOME_M)) return { ...own, north, ...at };
  return home && { ...home, north, ...at };
}

// the charging station in the model, or the only one placed from the catalogue (layer: what is placed, by id)
export function stationPlace(d, layer) {
  const n = robotBase(d, "lawn_mower"), o = n && (d.object || []).find((x) => x.n === n);
  if (!o) { const own = Object.values(layer || {}).filter((f) => f?.type === "mowerDock" && Number.isFinite(f.x) && Number.isFinite(f.z)); return own.length === 1 ? { x: own[0].x, z: own[0].z } : null; }
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const { p = [] } of o.d || []) for (let i = 0; i + 2 < p.length; i += 3) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 2]); z1 = Math.max(z1, p[i + 2]); }
  return x1 >= x0 ? { x: (x0 + x1) / 200, z: (z0 + z1) / 200 } : null;
}

const refKey = (r) => [r.lat, r.lon, ...r.north, ...(r.at || [])].map((v) => v.toFixed(5)).join();
// how far the mower's own degrees are from the model, learnt while it is docked. station: { x, z } where it stands. Returns the earlier one when nothing is learnt.
export function learnFit(hass, id, d, station, earlier) {
  const ref = houseDegrees(hass, d), old = earlier && ref && earlier.ref === refKey(ref) ? earlier : null;
  const p = ref && station && hass.states[id]?.state === "docked" && mowerDegrees(hass, id); if (!p) return old;
  const [x, z] = toXZ(p.lat, p.lon, ref), dx = station.x - x, dz = station.z - z;
  return Math.hypot(dx, dz) <= FIT_M ? { dx, dz, ref: refKey(ref) } : old;
}

// the fit is kept in the browser: the mower is seldom docked just when somebody looks. Only the shift in metres is saved, never the place.
const FITS = "sg_mower_fit", readFits = () => { try { return JSON.parse(localStorage.getItem(FITS) || "{}") || {}; } catch { return {}; } };
let fits = null;
export const savedFit = (id) => { const f = (fits ||= readFits())[id]; return f && [f.dx, f.dz].every(Number.isFinite) && typeof f.ref === "string" ? f : null; };
export function keepFit(hass, id, d, station) {
  const old = savedFit(id), f = learnFit(hass, id, d, station, old);
  if (f && f !== old && !(old && old.ref === f.ref && Math.hypot(f.dx - old.dx, f.dz - old.dz) < 0.05)) { fits[id] = f; try { localStorage.setItem(FITS, JSON.stringify(fits)); } catch { /* the fit then lasts as long as the page */ } }
  return f;
}

// the turn of that map in degrees, kept in the browser. Learnt while the mower is out, at most twice an hour, and again after a day: a map made anew points another way.
const TURNS = "sg_mower_turn", TURN_OLD = 864e5, TURN_AGAIN = 30 * 60e3, asked = new Map(); let turns = null;
const readTurns = () => { try { return JSON.parse(localStorage.getItem(TURNS) || "{}") || {}; } catch { return {}; } };
export function keepTurn(hass, id, station, done = () => {}, now = Date.now()) {
  const l = station && mowerLocal(hass, id); if (!l) return null;
  const old = (turns ||= readTurns())[id], known = Number.isFinite(old?.a) ? { a: old.a, station } : null;
  if (MOVING.includes(hass.states[id].state) && hass.callWS && !(known && now - old.t < TURN_OLD) && !(now - asked.get(id) < TURN_AGAIN)) {
    asked.set(id, now);
    import("./mower-turn.js").then((m) => m.learnTurn(hass, id, station, now)).then((a) => {
      if (a == null) return; turns[id] = { a, t: now }; try { localStorage.setItem(TURNS, JSON.stringify(turns)); } catch { /* lasts as long as the page */ } done();
    }).catch(() => {});
  }
  return known;
}

export const fromRing = (P, x, z) => Math.min(...P.map(([a, b], i) => { const [c, e] = P[(i + 1) % P.length], dx = c - a, dz = e - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a - t * dx, z - b - t * dz); }));
const plot = (d) => { const p = d?.plotBoundary, m = d?.mark?.plot; return Array.isArray(p) && p.length > 2 ? p : Array.isArray(m) && m.length === 4 ? [[m[0], m[1]], [m[2], m[1]], [m[2], m[3]], [m[0], m[3]]] : null; };

// { x, z, exact, accuracy, t } in the house, or { why }: none (gives no place), old, outside (does not land on the plot), home (no position to count from)
export function mowerPlace(hass, id, d, { fit = null, turn = null, now = Date.now() } = {}) {
  const l = turn && mowerLocal(hass, id), p = l || mowerDegrees(hass, id); if (!p) return { why: "none" };
  if (MOVING.includes(hass.states[id].state) && p.t && now - p.t > OLD_MS) return { why: "old", t: p.t };
  if (l) {   // centimetres from the station: only the edge of the plot can say that the turn is wrong
    const c = Math.cos(turn.a * Math.PI / 180), s = Math.sin(turn.a * Math.PI / 180), x = turn.station.x + l.x * c + l.y * s, z = turn.station.z + l.x * s - l.y * c, Q = plot(d);
    return Q && !inRing(Q, x, z) && fromRing(Q, x, z) > BESIDE_M ? { why: "outside", t: l.t } : { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, exact: true, accuracy: null, t: l.t };
  }
  const ref = houseDegrees(hass, d); if (!ref) return { why: "home" };
  const use = fit && fit.ref === refKey(ref) ? fit : null, [px, pz] = toXZ(p.lat, p.lon, ref), x = px + (use ? use.dx : 0), z = pz + (use ? use.dz : 0), P = plot(d);
  if (P && !inRing(P, x, z) && fromRing(P, x, z) > Math.max(BESIDE_M, Math.min(10, p.accuracy || 0))) return { why: "outside", t: p.t };
  return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, exact: !!use && p.accuracy != null && p.accuracy <= EXACT_M, accuracy: p.accuracy, t: p.t };
}

// the map of the mower in the frame of the house: given in metres, or as GeoJSON in degrees
export function mowerZones(hass, id, d, fit = null) {
  const own = mowerMap(hass, id); if (own) return own;
  const g = geoFeatures(hass, id), ref = g && houseDegrees(hass, d); if (!ref) return null;
  const use = fit && fit.ref === refKey(ref) ? fit : { dx: 0, dz: 0 };
  const rings = (type) => g.features.filter((f) => f?.properties?.type === type && f.geometry?.type === "Polygon").map((f) => f.geometry.coordinates?.[0]).filter((r) => Array.isArray(r) && r.length > 3 && r.length <= 2000 && r.every((q) => degrees({ lat: q?.[1], lon: q?.[0] })))
    .map((r) => r.slice(0, -1).map((q) => { const [x, z] = toXZ(q[1], q[0], ref); return [x + use.dx, z + use.dz]; }));
  const area = (P) => Math.abs(P.reduce((s, [x, z], i) => { const [a, b] = P[(i + 1) % P.length]; return s + x * b - a * z; }, 0)) / 2;
  const zones = rings("zone"); if (!zones.length) return null;
  return { zones, obstacle: rings("nogo_zone").map((outline, i) => { const middle = [0, 1].map((k) => outline.reduce((s, p) => s + p[k], 0) / outline.length); return { id: "nogo_" + (i + 1), outline, middle, r: Math.sqrt(area(outline) / Math.PI) }; }), surface_m2: zones.reduce((s, P) => s + area(P), 0), source: id, live: true };
}

const SHARE = /(^|_)(coverage|mowing_progress|lawn_mowed|session_progress|work_area_progress|progress)$/;
// mown share of the task, 0–100. With several areas only the one being mown counts, otherwise nobody knows which number is meant.
export function mownShare(hass, id) {
  const S = hass?.states || {}, E = hass?.entities || {}, a = S[id]?.attributes || {}, pct = (v) => { const n = num(v); return n == null || n < 0 || n > 100 ? null : n; };
  const own = pct(a.mowing_progress ?? a.progress); if (own != null) return own;
  for (const e of siblings(hass, id)) { const v = e.startsWith("device_tracker.") && !silent(S[e]) ? pct(S[e].attributes?.mowing_progress) : null; if (v != null) return v; }
  const list = siblings(hass, id).filter((e) => e.startsWith("sensor.") && S[e].attributes?.unit_of_measurement === "%" && pct(S[e].state) != null)
    .map((e) => ({ e, m: SHARE.exec(E[e].translation_key || "") || SHARE.exec(e.split(".")[1]) })).filter((x) => x.m);
  for (const k of ["coverage", "mowing_progress", "lawn_mowed", "session_progress", "progress", "work_area_progress"]) { const hit = list.filter((x) => x.m[2] === k); if (hit.length === 1) return pct(S[hit[0].e].state); }
  const area = siblings(hass, id).find((e) => E[e].translation_key === "work_area" && !silent(S[e])), name = area && S[area].state.toLowerCase();
  const one = name ? list.filter((x) => String(S[x.e].attributes.friendly_name || "").toLowerCase().includes(name)) : [];
  return one.length === 1 ? pct(S[one[0].e].state) : null;
}
export function mowerBattery(hass, id) {
  const S = hass?.states || {}, own = num(S[id]?.attributes?.battery_level ?? S[id]?.attributes?.battery); if (own != null) return own;
  const e = siblings(hass, id).find((x) => x.startsWith("sensor.") && S[x].attributes?.device_class === "battery"); return e ? num(S[e].state) : null;
}

// the mowing map kept in the data area (or beside the card); null when the home has none
export async function savedLawn(hass) {
  const r = await fetch(fileUrl(await areaInfo(hass), "grasmatta.json") || new URL("./grasmatta.json" + new URL(import.meta.url).search, import.meta.url));
  if (!r.ok) throw new Error("HTTP " + r.status);
  return asNew(await r.json());
}

export const mowerList = (hass, selected) => (selected ? [selected] : Object.keys(hass?.states || {}).sort()).filter((id) => id.startsWith("lawn_mower.") && hass?.states?.[id] && !hass.entities?.[id]?.hidden);

// Everything the screensaver needs to draw the mower. Off until somebody turns it on (vila_mower: true); then null as well when the home has no mower.
// saved: what savedLawn gave, away: exceptions taken away (sg_klipp_bort), fit: what learnFit gave, layer: what is placed from the catalogue.
export function idleMower(hass, config, d, { saved = null, away = {}, fit = null, turn = null, layer = null, now = Date.now() } = {}) {
  if ((config?.vila_mower ?? config?.idle_mower) !== true) return null;
  const id = mowerList(hass, config.mower)[0]; if (!id) return null;
  const st = hass.states[id], status = STATES.includes(st.state) ? st.state : "unknown", station = stationPlace(d, layer);
  const live = mowerZones(hass, id, d, fit), map = live || (Array.isArray(saved?.zones) && saved.zones.length ? saved : null);
  const at = status === "unknown" ? { why: "none" } : status === "docked" && station ? { ...station, exact: true, t: null } : mowerPlace(hass, id, d, { fit, turn, now });
  const share = MOWING.includes(status) ? mownShare(hass, id) : null, m2 = map && num(map.surface_m2);
  const zones = map ? map.zones : [], xs = zones.flat().map((p) => p[0]), zs = zones.flat().map((p) => p[1]);
  return {
    id, name: st.attributes?.friendly_name || id.split(".")[1], status, active: MOVING.includes(status), error: status === "error", battery: mowerBattery(hass, id),
    map: map && { zones, hole: map.hole || [], obstacle: (map.obstacle || []).filter((o) => !(o.id && away[o.id])), surface_m2: m2, live: !!live, box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] },
    station, position: at.why ? null : { x: at.x, z: at.z, exact: at.exact, t: at.t }, why: at.why || null,
    share, mown_m2: share != null && m2 != null ? Math.round(m2 * share / 100) : null,
  };
}
