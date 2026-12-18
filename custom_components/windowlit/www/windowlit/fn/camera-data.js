

export const KEY = "sg_kameror";
export const TYPE_NAME = { visitor: "visitor", person: "person", vehicle: "vehicle", animal: "animal", motion: "motion" };
export const TYPE_ORDER = ["visitor", "person", "vehicle", "animal", "motion"];
export const CAMERAS = [
  { id: "entren", nameLabel: "Entrén", image: "camera.entren_main", modeKey: [5.6, 8.0], goal: [5.6, 14], height: 1.3, fov: 140, range: 7,
    sensors: { motion: "binary_sensor.entren_rorelse", person: "binary_sensor.entren_person", vehicle: "binary_sensor.entren_fordon", animal: "binary_sensor.entren_husdjur", visitor: "binary_sensor.entren_besokare" } },
  { id: "uppfarten", nameLabel: "Uppfarten", image: "camera.uppfarten_lag_klarhet", modeKey: [19.95, -10.9], goal: [23, -3.5], height: 2.6, fov: 90, range: 14,
    ptz: { arrows: { left: "button.uppfarten_ptz_vanster", right: "button.uppfarten_ptz_hoger", up: "button.uppfarten_ptz_upp", down: "button.uppfarten_ptz_nedat" }, stop: "button.uppfarten_ptz_stopp", zoom: "number.uppfarten_zoom" },
    sensors: { motion: "binary_sensor.uppfarten_rorelse", person: "binary_sensor.uppfarten_person", vehicle: "binary_sensor.uppfarten_fordon", animal: "binary_sensor.uppfarten_djur" } },
  { id: "garaget", nameLabel: "Garaget", image: "camera.garaget_lag_klarhet", modeKey: [13.38, -4.4], goal: [17.5, -6.5], height: 2.4, fov: 90, range: 7,
    ptz: { arrows: { left: "button.garaget_ptz_vanster", right: "button.garaget_ptz_hoger", up: "button.garaget_ptz_uppat", down: "button.garaget_ptz_nedat" }, stop: "button.garaget_ptz_stopp", home: "button.garaget_aterga_till_skyddspunkt" },
    sensors: { motion: "binary_sensor.garaget_rorelse", person: "binary_sensor.garaget_person", animal: "binary_sensor.garaget_husdjur" } },
  { id: "tradgarden", nameLabel: "The garden", image: "camera.tradgarden_clear", modeKey: [13.0, -10.9], goal: [7, -15], height: 2.6, fov: 90, range: 14,
    ptz: { arrows: { left: "button.tradgarden_ptz_vanster", right: "button.tradgarden_ptz_hoger", up: "button.tradgarden_ptz_upp", down: "button.tradgarden_ptz_nedat" }, stop: "button.tradgarden_ptz_stopp", home: "button.tradgarden_guard_ga_till", zoom: "number.tradgarden_zoom" },
    sensors: { motion: "binary_sensor.tradgarden_rorelse", person: "binary_sensor.tradgarden_person", vehicle: "binary_sensor.tradgarden_fordon", animal: "binary_sensor.tradgarden_animal" } },
];

export function ptzFor(c, h) {
  const S = (h && h.states) || {}, p = c && c.ptz; if (!p) return null;
  const arrows = Object.fromEntries(Object.entries(p.arrows || {}).filter(([, e]) => S[e]));

  const stem = String(c.image || "").replace(/^camera\./, "").replace(POWER, "");
  const preset = [p.preset, `select.${stem}_ptz_forinstallning`, `select.${stem}_ptz_preset`].find((e) => e && S[e] && (S[e].attributes.options || []).length) || null;
  const out = { preset, arrows: S[p.stop] ? arrows : {}, stop: S[p.stop] ? p.stop : null, home: S[p.home] ? p.home : null, zoom: S[p.zoom] ? p.zoom : null };
  return Object.keys(out.arrows).length || out.home || out.zoom || out.preset ? out : null;
}
const PER_SENSOR = new Map();
for (const c of CAMERAS) for (const [type, ent] of Object.entries(c.sensors)) PER_SENSOR.set(ent, { cctv: c, type });
export const cameraForSensor = (ent) => PER_SENSOR.get(ent) || null;

const POWER = /_(main|sub|ext|clear|fluent|balanced|lag_klarhet|hog_klarhet|snapshots?_\w+|fluid|autotrack\w*)$/, ALIAS = { motion: ["motion", "motion"], person: ["person"], vehicle: ["vehicle", "vehicle"], animal: ["animal", "husdjur", "animal", "pet"], visitor: ["visitor", "visitor"] };
const NON = /(^|_)(karta|kartan|map|dammsugare|vacuum|robot|mower|klippare)(_|$)/;
let HIDDEN_ONES = new Set();
export const settHiddenOnes = (a) => { HIDDEN_ONES = new Set(a || []); };
export function discover(h) {
  const S = (h && h.states) || {}, knownOnes = new Set(CAMERAS.flatMap((c) => [c.id, c.image])), robot = new Set(Object.keys(S).filter((x) => /^(vacuum|lawn_mower)\./.test(x)).map((x) => x.replace(/^[a-z_]+\./, "")));
  for (const e of Object.keys(S).filter((x) => x.startsWith("camera.")).sort((a, b) => /_(sub|fluent|lag_klarhet)$/.test(a) - /_(sub|fluent|lag_klarhet)$/.test(b))) {
    const base = e.slice(7).replace(POWER, ""), pre = "camera." + base;
    if (NON.test(base) || [...robot].some((r) => base === r || base.startsWith(r + "_")) || knownOnes.has(e) || knownOnes.has(base) || CAMERAS.some((c) => c.image.startsWith(pre))) continue;
    const sensors = {}; for (const [type, al] of Object.entries(ALIAS)) { const f = al.map((a) => `binary_sensor.${base}_${a}`).find((x) => S[x]); if (f) sensors[type] = f; }
    const nameLabel = String((S[e].attributes || {}).friendly_name || base).replace(/[\s_]+(main|sub|ext|clear|fluent|balanced)\w*$/i, "");
    const c = { id: base, nameLabel, image: e, modeKey: [0, 0], goal: [0, 6], height: 2.5, fov: 100, range: 8, sensors, fresh: true };
    CAMERAS.push(c); knownOnes.add(base); knownOnes.add(e); for (const [type, ent] of Object.entries(sensors)) PER_SENSOR.set(ent, { cctv: c, type });
  }
}

export const doorbells = (h) => { discover(h); return CAMERAS.filter((c) => c.sensors.visitor).map((c) => ({ ent: c.sensors.visitor, cctv: c })); };

const existsI = (S, c) => S[c.image] || Object.values(c.sensors).some((e) => S[e]);
export const customCameras = (h) => { discover(h); const S = (h && h.states) || {}; return CAMERAS.filter((c) => existsI(S, c) && !HIDDEN_ONES.has(c.id)); };
export const hiddenOnesCameras = (h) => { const S = (h && h.states) || {}; return CAMERAS.filter((c) => existsI(S, c) && HIDDEN_ONES.has(c.id)); };

const number2 = (a) => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite) && a.every((x) => Math.abs(x) < 200);
const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
export function normal(v) {
  const out = { cameras: {}, hiddenOnes: [] }, k = v && typeof v === "object" && v.cameras && typeof v.cameras === "object" ? v.cameras : {};
  for (const id of Object.keys(k)) {
    const x = /^[a-z0-9_]{1,60}$/.test(id) ? k[id] : null; if (!x || typeof x !== "object") continue;
    const y = {};
    if (number2(x.modeKey)) y.modeKey = x.modeKey; if (number2(x.goal)) y.goal = x.goal;
    if (within(x.height, 0.2, 8)) y.height = x.height; if (within(x.fov, 20, 180)) y.fov = x.fov; if (within(x.range, 2, 40)) y.range = x.range;
    if (Object.keys(y).length) out.cameras[id] = y;
  }
  if (v && Array.isArray(v.hiddenOnes)) out.hiddenOnes = v.hiddenOnes.filter((id) => /^[a-z0-9_]{1,60}$/.test(id)).slice(0, 60);
  return out;
}

export function footprint(card) {
  const z = card && card._data && card._data.drawn && card._data.zigbee; if (!z || !z.zone || !z.W || !z.H) return null;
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

export function camera(card, id) {
  const c = CAMERAS.find((x) => x.id === id); if (!c) return null;
  const s = (card._cctvMode && card._cctvMode.cameras[id]) || {};
  const g = c.fresh && !(s.modeKey && s.goal) ? guessPlace(card, c) : null;
  return Object.assign({}, c, g || {}, s, { moved: !!(s.modeKey || s.goal) });
}
export async function cctvPoints(k) { await readCameras(k); return customCameras(k._hass).map((c) => (c = camera(k, c.id), { cctv: c.id, ent: c.image, p: [c.modeKey[0], c.height, c.modeKey[1]] })); }
export async function readCameras(card) { discover(card._hassLive || card._hass); card._cctvMode = normal(await card._readOut(KEY)); settHiddenOnes(card._cctvMode.hiddenOnes); return card._cctvMode; }
export async function saveCamera(card, id, others) {
  const v = await card._others(KEY, (d) => { others(d.cameras[id] || (d.cameras[id] = {})); }, normal);
  card._cctvMode = normal(v); settHiddenOnes(card._cctvMode.hiddenOnes); return card._cctvMode;
}
export async function hideCamera(card, id, hidden) {
  const v = await card._others(KEY, (d) => { d.hiddenOnes = (d.hiddenOnes || []).filter((x) => x !== id); if (hidden) d.hiddenOnes.push(id); }, normal);
  card._cctvMode = normal(v); settHiddenOnes(card._cctvMode.hiddenOnes); return card._cctvMode;
}
