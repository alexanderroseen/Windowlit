// Kamerorna (PLAN-3D fas 4a) – en källa för fn/kameror.js och fn/tid.js. Liten fil: Tidsresan laddar den utan resten.
// Platserna är standardgissningar ur ägarens beskrivning (alla är PTZ); admin flyttar och riktar i 3D → sg_kameror.
// Lagring sg_kameror = { kameror: { id: { lage: [x, z], mal: [x, z], hojd, fov, rackvidd } } } (meter/grader, modellens axlar).
export const KEY = "sg_kameror";
export const TYPE_NAME = { visitor: "besökare", person: "person", vehicle: "vehicle", animal: "animal", motion: "rörelse" };
export const TYPE_ORDER = ["visitor", "person", "vehicle", "animal", "motion"];   // mest precis först
export const CAMERAS = [
  { id: "entren", nameLabel: "Entrén", image: "camera.entren_main", modeKey: [5.6, 8.0], goal: [5.6, 14], height: 1.3, fov: 140, range: 7,
    sensors: { motion: "binary_sensor.entren_rorelse", person: "binary_sensor.entren_person", vehicle: "binary_sensor.entren_fordon", animal: "binary_sensor.entren_husdjur", visitor: "binary_sensor.entren_besokare" } },
  { id: "uppfarten", nameLabel: "Uppfarten", image: "camera.uppfarten_lag_klarhet", modeKey: [19.95, -10.9], goal: [23, -3.5], height: 2.6, fov: 90, range: 14,
    ptz: { arrows: { left: "button.uppfarten_ptz_vanster", right: "button.uppfarten_ptz_hoger", up: "button.uppfarten_ptz_upp", down: "button.uppfarten_ptz_nedat" }, stop: "button.uppfarten_ptz_stopp", zoom: "number.uppfarten_zoom" },
    sensors: { motion: "binary_sensor.uppfarten_rorelse", person: "binary_sensor.uppfarten_person", vehicle: "binary_sensor.uppfarten_fordon", animal: "binary_sensor.uppfarten_djur" } },
  { id: "garaget", nameLabel: "Garaget", image: "camera.garaget_lag_klarhet", modeKey: [13.38, -4.4], goal: [17.5, -6.5], height: 2.4, fov: 90, range: 7,
    ptz: { arrows: { left: "button.garaget_ptz_vanster", right: "button.garaget_ptz_hoger", up: "button.garaget_ptz_uppat", down: "button.garaget_ptz_nedat" }, stop: "button.garaget_ptz_stopp", home: "button.garaget_aterga_till_skyddspunkt" },
    sensors: { motion: "binary_sensor.garaget_rorelse", person: "binary_sensor.garaget_person", animal: "binary_sensor.garaget_husdjur" } },
  { id: "tradgarden", nameLabel: "Trädgården", image: "camera.tradgarden_clear", modeKey: [13.0, -10.9], goal: [7, -15], height: 2.6, fov: 90, range: 14,
    ptz: { arrows: { left: "button.tradgarden_ptz_vanster", right: "button.tradgarden_ptz_hoger", up: "button.tradgarden_ptz_upp", down: "button.tradgarden_ptz_nedat" }, stop: "button.tradgarden_ptz_stopp", home: "button.tradgarden_guard_ga_till", zoom: "number.tradgarden_zoom" },
    sensors: { motion: "binary_sensor.tradgarden_rorelse", person: "binary_sensor.tradgarden_person", vehicle: "binary_sensor.tradgarden_fordon", animal: "binary_sensor.tradgarden_animal" } },
];
// KAM-1: PTZ – bara det som finns i användarens HA (Reolink: knappar för pilar + stopp, zoom som number, "gå till skyddspunkt")
export function ptzFor(c, h) {
  const S = (h && h.states) || {}, p = c && c.ptz; if (!p) return null;
  const arrows = Object.fromEntries(Object.entries(p.arrows || {}).filter(([, e]) => S[e]));
  // KAM-1b: förinställningar ur en select-entitet med samma namnstam (Reolink)
  const stem = String(c.image || "").replace(/^camera\./, "").replace(POWER, "");
  const preset = [p.preset, `select.${stem}_ptz_forinstallning`, `select.${stem}_ptz_preset`].find((e) => e && S[e] && (S[e].attributes.options || []).length) || null;
  const out = { preset, arrows: S[p.stop] ? arrows : {}, stop: S[p.stop] ? p.stop : null, home: S[p.home] ? p.home : null, zoom: S[p.zoom] ? p.zoom : null };
  return Object.keys(out.arrows).length || out.home || out.zoom || out.preset ? out : null;
}
const PER_SENSOR = new Map();
for (const c of CAMERAS) for (const [type, ent] of Object.entries(c.sensors)) PER_SENSOR.set(ent, { cctv: c, type });
export const cameraForSensor = (ent) => PER_SENSOR.get(ent) || null;
// AX-G1: kameror ur HA (camera.* + givare efter samma namnstam). Standardlistan ovan är bara förslag på plats/PTZ för vårt hus;
// okända kameror läggs till med en gissad plats (admin flyttar den, "ny" visas i raden). Idempotent, bara tillägg.
const POWER = /_(main|sub|ext|clear|fluent|balanced|lag_klarhet|hog_klarhet|snapshots?_\w+|fluid|autotrack\w*)$/, ALIAS = { motion: ["motion", "motion"], person: ["person"], vehicle: ["vehicle", "vehicle"], animal: ["animal", "husdjur", "animal", "pet"], visitor: ["visitor", "visitor"] };
const NON = /(^|_)(karta|kartan|map|dammsugare|vacuum|robot|mower|klippare)(_|$)/;   // K-DOLD: kartor från robotar är inga övervakningskameror
let HIDDEN_ONES = new Set();   // kameror admin dolt (sg_kameror.dolda) – gäller överallt där kamerorna listas (Kameror, Säkerhetsöversikt, 3D)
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
// dörrklockor: även kameror som upptäckts ur användarens HA (inte bara standardlistan)
export const doorbells = (h) => { discover(h); return CAMERAS.filter((c) => c.sensors.visitor).map((c) => ({ ent: c.sensors.visitor, cctv: c })); };
// P1 Ärliga lägen: bara kameror som finns i användarens HA (kamerans camera.* eller någon av dess givare)
const existsI = (S, c) => S[c.image] || Object.values(c.sensors).some((e) => S[e]);
export const customCameras = (h) => { discover(h); const S = (h && h.states) || {}; return CAMERAS.filter((c) => existsI(S, c) && !HIDDEN_ONES.has(c.id)); };
export const hiddenOnesCameras = (h) => { const S = (h && h.states) || {}; return CAMERAS.filter((c) => existsI(S, c) && HIDDEN_ONES.has(c.id)); };

const number2 = (a) => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite) && a.every((x) => Math.abs(x) < 200);
const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
export function normal(v) {
  const out = { cameras: {}, hiddenOnes: [] }, k = v && typeof v === "object" && v.cameras && typeof v.cameras === "object" ? v.cameras : {};
  for (const id of Object.keys(k)) {   // AX-G1: även kameror som hittats ur HA (inte bara standardlistan) – inget sparat tappas
    const x = /^[a-z0-9_]{1,60}$/.test(id) ? k[id] : null; if (!x || typeof x !== "object") continue;
    const y = {};
    if (number2(x.modeKey)) y.modeKey = x.modeKey; if (number2(x.goal)) y.goal = x.goal;
    if (within(x.height, 0.2, 8)) y.height = x.height; if (within(x.fov, 20, 180)) y.fov = x.fov; if (within(x.range, 2, 40)) y.range = x.range;
    if (Object.keys(y).length) out.cameras[id] = y;
  }
  if (v && Array.isArray(v.hiddenOnes)) out.hiddenOnes = v.hiddenOnes.filter((id) => /^[a-z0-9_]{1,60}$/.test(id)).slice(0, 60);
  return out;
}
// kamerans gällande läge: sparat i HA ovanpå standarden (kort._kamLage är cachen, sätts av lasKameror)
export function camera(card, id) {
  const c = CAMERAS.find((x) => x.id === id); if (!c) return null;
  const s = (card._cctvMode && card._cctvMode.cameras[id]) || {};
  return Object.assign({}, c, s, { moved: !!(s.modeKey || s.goal) });
}
export async function cctvPoints(k) { await readCameras(k); return customCameras(k._hass).map((c) => (c = camera(k, c.id), { cctv: c.id, ent: c.image, p: [c.modeKey[0], c.height, c.modeKey[1]] })); }   // TEL-2b: bildläget
export async function readCameras(card) { discover(card._hassLive || card._hass); card._cctvMode = normal(await card._readOut(KEY)); settHiddenOnes(card._cctvMode.hiddenOnes); return card._cctvMode; }
export async function saveCamera(card, id, others) {
  const v = await card._others(KEY, (d) => { others(d.cameras[id] || (d.cameras[id] = {})); }, normal);
  card._cctvMode = normal(v); settHiddenOnes(card._cctvMode.hiddenOnes); return card._cctvMode;
}
export async function hideCamera(card, id, hidden) {   // admin: dölj/visa en kamera för alla skärmar
  const v = await card._others(KEY, (d) => { d.hiddenOnes = (d.hiddenOnes || []).filter((x) => x !== id); if (hidden) d.hiddenOnes.push(id); }, normal);
  card._cctvMode = normal(v); settHiddenOnes(card._cctvMode.hiddenOnes); return card._cctvMode;
}
