import { frame } from "./house-frame.js";
import { linked } from "./inred-ha.js";
import { listsOf } from "./home-lists.js";

export const KEY = "sg_kameror";
export const TYPE_NAME = { visitor: "visitor", person: "person", vehicle: "vehicle", animal: "animal", motion: "motion" };
export const TYPE_ORDER = ["visitor", "person", "vehicle", "animal", "motion"];
// Every camera comes from Home Assistant (discover) or from the home's own file (useOwnCameras). None is listed here.
export const CAMERAS = [];
const PER_SENSOR = new Map();
export const cameraForSensor = (ent) => PER_SENSOR.get(ent) || null;

const POWER = /_(main|sub|ext|clear|fluent|balanced|lag_klarhet|hog_klarhet|snapshots?_\w+|fluid|autotrack\w*)$/;
const LOW = /_(sub|fluent|lag_klarhet)$/;
const NON = /(^|_)(karta|kartan|map|dammsugare|vacuum|robot|mower|klippare)(_|$)/;
// Home Assistant names entities in the language of the installation, so the translation key is tried first and the name second.
const SENSOR = { motion: ["motion", "rorelse"], person: ["person"], vehicle: ["vehicle", "fordon"], animal: ["animal", "pet", "djur", "husdjur"], visitor: ["visitor", "besokare"] };
const ARROW = { left: ["ptz_left", "ptz_vanster"], right: ["ptz_right", "ptz_hoger"], up: ["ptz_up", "ptz_upp", "ptz_uppat"], down: ["ptz_down", "ptz_nedat"] };
const PTZ = { stop: ["button", "ptz_stop", "ptz_stopp"], home: ["button", "guard_go_to", "guard_ga_till", "aterga_till_skyddspunkt"], zoom: ["number", "zoom"], preset: ["select", "ptz_preset", "ptz_forinstallning"] };
const POSITION = { pan: ["ptz_pan_position", "ptz_panoreringslage", "ptz_panoreringsposition"], tilt: ["ptz_tilt_position", "ptz_lutningslage", "ptz_lutningsposition"] };   // how it is turned right now
const baseOf = (image) => String(image || "").replace(/^camera\./, "").replace(POWER, "");
const RANGE = { height: 2.5, fov: 100, range: 8 };
const isEntity = (e, domain) => typeof e === "string" && /^[a-z_]+\.[a-z0-9_]+$/.test(e) && (!domain || e.startsWith(domain + "."));

// the entities that belong to the same device as the camera, by device id
function byDevice(h) {
  const E = (h && h.entities) || {}, out = new Map();
  for (const [id, e] of Object.entries(E)) { if (!e || !e.device_id) continue; if (!out.has(e.device_id)) out.set(e.device_id, []); out.get(e.device_id).push([id, e]); }
  return out;
}

function linksFor(h, image, devices) {
  const S = h.states, base = baseOf(image), dev = h.entities && h.entities[image] && h.entities[image].device_id, siblings = (dev && devices.get(dev)) || [];
  const several = new Set(siblings.filter(([id]) => id.startsWith("camera.")).map(([id]) => baseOf(id))).size > 1;   // a recorder with many cameras
  const same = siblings.filter(([id]) => S[id] && (!several || id.split(".")[1].startsWith(base + "_")));
  const find = (domain, names) => {
    const key = same.find(([id, e]) => id.startsWith(domain + ".") && names.includes(e.translation_key));
    return key ? key[0] : names.map((n) => `${domain}.${base}_${n}`).find((id) => S[id]) || null;
  };
  const sensors = {}, arrows = {}, ptz = { arrows };
  for (const type of ["visitor", "person", "vehicle", "animal", "motion"]) { const e = find("binary_sensor", SENSOR[type]); if (e) sensors[type] = e; }
  if (!sensors.motion) {   // plain motion often has no key of its own, only its class
    const taken = Object.values(sensors), e = same.find(([id, x]) => id.startsWith("binary_sensor.") && !x.translation_key && !taken.includes(id) && (S[id].attributes || {}).device_class === "motion");
    if (e) sensors.motion = e[0];
  }
  for (const [way, names] of Object.entries(ARROW)) { const e = find("button", names); if (e) arrows[way] = e; }
  for (const [part, [domain, ...names]] of Object.entries(PTZ)) { const e = find(domain, names); if (e) ptz[part] = e; }
  const pan = find("sensor", POSITION.pan), tilt = find("sensor", POSITION.tilt);
  return { sensors, position: pan ? { pan, ...(tilt ? { tilt } : {}) } : null, ptz: Object.keys(arrows).length || Object.keys(ptz).length > 1 ? ptz : null };
}

function tie(c) { for (const [type, ent] of Object.entries(c.sensors)) PER_SENSOR.set(ent, { cctv: c, type }); }

export function ptzFor(c, h) {
  const S = (h && h.states) || {}, p = c && c.ptz; if (!p) return null;
  const arrows = Object.fromEntries(Object.entries(p.arrows || {}).filter(([, e]) => S[e]));
  const preset = p.preset && S[p.preset] && (S[p.preset].attributes.options || []).length ? p.preset : null;
  const out = { preset, arrows: S[p.stop] ? arrows : {}, stop: S[p.stop] ? p.stop : null, home: S[p.home] ? p.home : null, zoom: S[p.zoom] ? p.zoom : null };
  return Object.keys(out.arrows).length || out.home || out.zoom || out.preset ? out : null;
}

// The "own.cameras" list in house.json: what Home Assistant cannot know (where the camera hangs, where it points) and names or links to override.
export function useOwnCameras(list) {
  for (const x of Array.isArray(list) ? list : []) {
    if (!x || !isEntity(x.image, "camera")) continue;
    const id = typeof x.id === "string" && /^[a-z0-9_]{1,60}$/.test(x.id) ? x.id : baseOf(x.image), modeKey = x.position ?? x.modeKey, goal = x.aim ?? x.goal, placed = number2(modeKey) && number2(goal);
    const p = x.ptz && typeof x.ptz === "object" ? x.ptz : null, links = (o) => Object.fromEntries(Object.entries(o || {}).filter(([, e]) => isEntity(e)));
    const c = { id, nameLabel: String(x.name ?? x.nameLabel ?? "").trim() || null, image: x.image, modeKey: placed ? modeKey : [0, 0], goal: placed ? goal : [0, 6],
      height: within(x.height, 0.2, 8) ? x.height : RANGE.height, fov: within(x.fov, 20, 180) ? x.fov : RANGE.fov, range: within(x.range, 2, 40) ? x.range : RANGE.range,
      sensors: links(x.sensors), ptz: p ? { ...links(p), arrows: links(p.arrows) } : null, fresh: !placed };
    c.own = { nameLabel: c.nameLabel, sensors: c.sensors, ptz: c.ptz }; c.nameLabel ||= id;
    const i = CAMERAS.findIndex((o) => o.id === id || o.image === c.image);
    if (i < 0) CAMERAS.push(c); else { for (const [e, s] of PER_SENSOR) if (s.cctv === CAMERAS[i]) PER_SENSOR.delete(e); CAMERAS[i] = c; }
    tie(c);
  }
  seen = null;
}

// What the camera is called, without the name of the stream: "Tradgarden High resolution channel" is the device "Tradgarden" and a stream, in any language.
// An area or a room with the same name but its accents left ("Trädgården") spells it the way people do.
const plain = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function cameraName(h, e, base = e) {
  const full = String(((((h || {}).states || {})[e] || {}).attributes || {}).friendly_name || base), dev = ((h || {}).devices || {})[(((h || {}).entities || {})[e] || {}).device_id];
  const device = dev && String(dev.name_by_user || dev.name || "").trim(), several = device && Object.values(h.entities).filter((x) => x.device_id === dev.id && /^camera\./.test(x.entity_id)).map((x) => baseOf(x.entity_id));
  const name = device && full.startsWith(device) && new Set(several).size < 2 ? device : full.replace(/[\s_]+(main|sub|ext|clear|fluent|balanced)\w*$/i, "");
  const area = Object.values((h || {}).areas || {}).find((a) => a && a.name && plain(a.name) === plain(name));
  return area ? area.name : name;
}

let HIDDEN_ONES = new Set(), seen = null;
export const settHiddenOnes = (a) => { HIDDEN_ONES = new Set(a || []); };
export function discover(h) {
  const S = (h && h.states) || {}, now = { entities: h && h.entities, count: listsOf(h).size, id: h && (h.connection || h) };
  if (seen && seen.entities === now.entities && seen.count === now.count && seen.id === now.id) return;   // no entity has come or gone
  seen = now;
  const robot = Object.keys(S).filter((x) => /^(vacuum|lawn_mower)\./.test(x)).map((x) => x.replace(/^[a-z_]+\./, "")), devices = byDevice(h);
  for (const e of Object.keys(S).filter((x) => x.startsWith("camera.")).sort((a, b) => LOW.test(a) - LOW.test(b))) {
    const base = baseOf(e);
    if (NON.test(base) || robot.some((r) => base === r || base.startsWith(r + "_"))) continue;
    let c = CAMERAS.find((o) => o.image === e || o.id === base || baseOf(o.image) === base);
    if (c && c.image !== e && S[c.image]) continue;   // another stream of a camera that is already known
    const found = linksFor(h, c && S[c.image] ? c.image : e, devices), o = (c && c.own) || {};
    if (!c) { c = { id: base, image: e, modeKey: [0, 0], goal: [0, 6], ...RANGE, sensors: {}, fresh: true }; CAMERAS.push(c); }
    else if (!S[c.image]) c.image = e;
    c.nameLabel = o.nameLabel || cameraName(h, e, base);
    c.sensors = { ...found.sensors, ...(o.sensors || {}) };
    c.ptz = o.ptz ? { ...(found.ptz || {}), ...o.ptz, arrows: { ...((found.ptz || {}).arrows || {}), ...o.ptz.arrows } } : found.ptz;
    c.position = found.position;
    tie(c);
  }
}

export const doorbells = (h) => { discover(h); return CAMERAS.filter((c) => c.sensors.visitor).map((c) => ({ ent: c.sensors.visitor, cctv: c })); };

const existsI = (S, c) => S[c.image] || Object.values(c.sensors).some((e) => S[e]);
export const customCameras = (h, preferred) => { discover(h); const S = (h && h.states) || {}; return CAMERAS.filter((c) => existsI(S, c) && (!preferred || c.image === preferred) && !HIDDEN_ONES.has(c.id)); };
export const hiddenOnesCameras = (h) => { const S = (h && h.states) || {}; return CAMERAS.filter((c) => existsI(S, c) && HIDDEN_ONES.has(c.id)); };

const number2 = (a) => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite) && a.every((x) => Math.abs(x) < 200);
const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
export function normal(v) {
  const out = { cameras: {}, hiddenOnes: [] }, k = v && typeof v === "object" && v.cameras && typeof v.cameras === "object" ? v.cameras : {};
  for (const id of Object.keys(k)) {
    const x = /^[a-z0-9_]{1,60}$/.test(id) ? k[id] : null; if (!x || typeof x !== "object") continue;
    const y = {};
    if (number2(x.modeKey)) y.modeKey = x.modeKey; if (number2(x.goal)) y.goal = x.goal;
    if (within(x.height, 0.2, 8)) y.height = x.height; if (within(x.fov, 20, 180)) y.fov = x.fov; if (within(x.tilt, -10, 89)) y.tilt = x.tilt; if (within(x.range, 2, 40)) y.range = x.range; if (Number.isFinite(x.tiltAt)) y.tiltAt = x.tiltAt;
    const at = (Array.isArray(x.heading) ? x.heading : []).filter((p) => p && within(p.pan, -1e6, 1e6) && within(p.dir, -180, 180)).slice(0, 2).map(({ pan, dir }) => ({ pan, dir }));
    if (at.length) y.heading = at[1] && at[1].pan === at[0].pan ? [at[0]] : at;
    const names = new Set(), known = (Array.isArray(x.presets) ? x.presets : []).filter((p) => p && typeof p.name === "string" && p.name && p.name.length <= 100 && within(p.pan, -1e6, 1e6) && !names.has(p.name) && names.add(p.name)).slice(0, 64).map(({ name, pan }) => ({ name, pan }));
    if (known.length) y.presets = known;
    if (Object.keys(y).length) out.cameras[id] = y;
  }
  if (v && Array.isArray(v.hiddenOnes)) out.hiddenOnes = v.hiddenOnes.filter((id) => /^[a-z0-9_]{1,60}$/.test(id)).slice(0, 60);
  return out;
}

export function footprint(card) {
  const z = card && card._data && card._data.drawn && card._data.zigbee;
  if (!z || !z.zone || !z.W || !z.H || !Object.keys(z.zone).length) return card && card._data && (card._data.room || []).some((r) => r && r.box) ? frame(card._data) : null;
  const px = (p) => p / 100 * z.W / 100 - z.OX / 100, pz = (p) => p / 100 * z.H / 100 - z.OY / 100;
  let b = null;
  for (const q of Object.values(z.zone)) { if (!Array.isArray(q) || q.length < 4) continue; const r = [px(q[0]), pz(q[1]), px(q[2]), pz(q[3])]; b = b ? [Math.min(b[0], r[0]), Math.min(b[1], r[1]), Math.max(b[2], r[2]), Math.max(b[3], r[3])] : r; }
  return b && b.every(Number.isFinite) ? b : null;
}

export function guessPlace(card, c) {
  const b = footprint(card); if (!b) return null;
  const fresh = CAMERAS.filter((x) => x.fresh), i = Math.max(0, fresh.indexOf(c)), cx = (b[0] + b[2]) / 2, cz = (b[1] + b[3]) / 2, o = 0.4, d = Math.min(8, Math.max(4, c.range || 8));
  const sides = [[cx, b[3] + o, 0, 1], [cx, b[1] - o, 0, -1], [b[2] + o, cz, 1, 0], [b[0] - o, cz, -1, 0], [b[2] + o, b[3] + o, 1, 1], [b[0] - o, b[1] - o, -1, -1], [b[0] - o, b[3] + o, -1, 1], [b[2] + o, b[1] - o, 1, -1]];
  const [x, z, nx, nz] = sides[i % sides.length], n = Math.hypot(nx, nz), k = 1 + Math.floor(i / sides.length) * 0.5;
  return { modeKey: [Math.round(x * 10) / 10, Math.round(z * 10) / 10], goal: [Math.round((x + nx / n * d * k) * 10) / 10, Math.round((z + nz / n * d * k) * 10) / 10], height: 2.5 };
}

/* The cameras in the catalogue, with how high up the lens is as a part of the height of the model. */
const LENS = { bulletCamera: 0.59, domeCamera: 0.24, babyCamera: 0.77, videoDoorbell: 0.79 };
/** Where a camera is when a model from the catalogue is connected to it, or to one of its sensors: the lens of the model, and the way the model is turned. Null without a model. */
export function modelPlace(card, c) {
  for (const [model, raw] of Object.entries({ ...card?._data?.planItems, ...card?._fmStorage })) {
    const f = LENS[raw?.type] && linked(raw), ent = f && f.ent; if (!ent) continue;
    if (!(ent.startsWith("camera.") ? baseOf(ent) === baseOf(c.image) : Object.values(c.sensors || {}).includes(ent))) continue;   // any stream of the camera
    const a = (f.aimDir || 0) * Math.PI / 180, s = Math.sin(a), k = Math.cos(a), out = f.m[1] / 200, x = f.x + out * s, z = f.z + out * k;
    return { model, modeKey: [x, z], goal: [x + 6 * s, z + 6 * k], height: (f.y || 0) + f.m[2] / 100 * LENS[f.type] };
  }
  return null;
}

export function camera(card, id) {
  const c = CAMERAS.find((x) => x.id === id); if (!c) return null;
  const s = (card._cctvMode && card._cctvMode.cameras[id]) || {};
  const m = modelPlace(card, c), g = !m && c.fresh && !(s.modeKey && s.goal) ? guessPlace(card, c) : null;
  return Object.assign({}, c, g || {}, s, m || {}, { moved: !!(m || s.modeKey || s.goal) });
}
export async function cctvPoints(k) { await readCameras(k); return customCameras(k._hass, k._config?.camera).map((c) => (c = camera(k, c.id), { cctv: c.id, ent: c.image, p: [c.modeKey[0], c.height, c.modeKey[1]] })); }
export async function readCameras(card) { discover(card._hassLive || card._hass); card._cctvMode = normal(await card._readOut(KEY)); settHiddenOnes(card._cctvMode.hiddenOnes); return card._cctvMode; }
export async function saveCamera(card, id, others) {
  const v = await card._others(KEY, (d) => { others(d.cameras[id] || (d.cameras[id] = {})); }, normal);
  card._cctvMode = normal(v); settHiddenOnes(card._cctvMode.hiddenOnes); return card._cctvMode;
}
export async function hideCamera(card, id, hidden) {
  const v = await card._others(KEY, (d) => { d.hiddenOnes = (d.hiddenOnes || []).filter((x) => x !== id); if (hidden) d.hiddenOnes.push(id); }, normal);
  card._cctvMode = normal(v); settHiddenOnes(card._cctvMode.hiddenOnes); return card._cctvMode;
}
