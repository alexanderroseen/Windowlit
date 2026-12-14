// Kamerorna (PLAN-3D fas 4a) – en källa för fn/kameror.js och fn/tid.js. Liten fil: Tidsresan laddar den utan resten.
// Platserna är standardgissningar ur ägarens beskrivning (alla är PTZ); admin flyttar och riktar i 3D → sg_kameror.
// Lagring sg_kameror = { kameror: { id: { lage: [x, z], mal: [x, z], hojd, fov, rackvidd } } } (meter/grader, modellens axlar).
export const KEY = "sg_kameror";
export const TYPNAMN = { besokare: "besökare", person: "person", fordon: "fordon", djur: "djur", rorelse: "rörelse" };
export const TYP_ORDNING = ["besokare", "person", "fordon", "djur", "rorelse"];   // mest precis först
export const KAMEROR = [
  { id: "entren", namn: "Entrén", bild: "camera.entren_main", lage: [5.6, 8.0], mal: [5.6, 14], hojd: 1.3, fov: 140, rackvidd: 7,
    sensorer: { rorelse: "binary_sensor.entren_rorelse", person: "binary_sensor.entren_person", fordon: "binary_sensor.entren_fordon", djur: "binary_sensor.entren_husdjur", besokare: "binary_sensor.entren_besokare" } },
  { id: "uppfarten", namn: "Uppfarten", bild: "camera.uppfarten_lag_klarhet", lage: [19.95, -10.9], mal: [23, -3.5], hojd: 2.6, fov: 90, rackvidd: 14,
    ptz: { pilar: { vanster: "button.uppfarten_ptz_vanster", hoger: "button.uppfarten_ptz_hoger", upp: "button.uppfarten_ptz_upp", ned: "button.uppfarten_ptz_nedat" }, stopp: "button.uppfarten_ptz_stopp", zoom: "number.uppfarten_zoom" },
    sensorer: { rorelse: "binary_sensor.uppfarten_rorelse", person: "binary_sensor.uppfarten_person", fordon: "binary_sensor.uppfarten_fordon", djur: "binary_sensor.uppfarten_djur" } },
  { id: "garaget", namn: "Garaget", bild: "camera.garaget_lag_klarhet", lage: [13.38, -4.4], mal: [17.5, -6.5], hojd: 2.4, fov: 90, rackvidd: 7,
    ptz: { pilar: { vanster: "button.garaget_ptz_vanster", hoger: "button.garaget_ptz_hoger", upp: "button.garaget_ptz_uppat", ned: "button.garaget_ptz_nedat" }, stopp: "button.garaget_ptz_stopp", hem: "button.garaget_aterga_till_skyddspunkt" },
    sensorer: { rorelse: "binary_sensor.garaget_rorelse", person: "binary_sensor.garaget_person", djur: "binary_sensor.garaget_husdjur" } },
  { id: "tradgarden", namn: "Trädgården", bild: "camera.tradgarden_clear", lage: [13.0, -10.9], mal: [7, -15], hojd: 2.6, fov: 90, rackvidd: 14,
    ptz: { pilar: { vanster: "button.tradgarden_ptz_vanster", hoger: "button.tradgarden_ptz_hoger", upp: "button.tradgarden_ptz_upp", ned: "button.tradgarden_ptz_nedat" }, stopp: "button.tradgarden_ptz_stopp", hem: "button.tradgarden_guard_ga_till", zoom: "number.tradgarden_zoom" },
    sensorer: { rorelse: "binary_sensor.tradgarden_rorelse", person: "binary_sensor.tradgarden_person", fordon: "binary_sensor.tradgarden_fordon", djur: "binary_sensor.tradgarden_animal" } },
];
// KAM-1: PTZ – bara det som finns i användarens HA (Reolink: knappar för pilar + stopp, zoom som number, "gå till skyddspunkt")
export function ptzFor(c, h) {
  const S = (h && h.states) || {}, p = c && c.ptz; if (!p) return null;
  const pilar = Object.fromEntries(Object.entries(p.pilar || {}).filter(([, e]) => S[e]));
  const ut = { pilar: S[p.stopp] ? pilar : {}, stopp: S[p.stopp] ? p.stopp : null, hem: S[p.hem] ? p.hem : null, zoom: S[p.zoom] ? p.zoom : null };
  return Object.keys(ut.pilar).length || ut.hem || ut.zoom ? ut : null;
}
const PER_SENSOR = new Map();
for (const c of KAMEROR) for (const [typ, ent] of Object.entries(c.sensorer)) PER_SENSOR.set(ent, { kam: c, typ });
export const kameraForSensor = (ent) => PER_SENSOR.get(ent) || null;
// AX-G1: kameror ur HA (camera.* + givare efter samma namnstam). Standardlistan ovan är bara förslag på plats/PTZ för vårt hus;
// okända kameror läggs till med en gissad plats (admin flyttar den, "ny" visas i raden). Idempotent, bara tillägg.
const STROM = /_(main|sub|ext|clear|fluent|balanced|lag_klarhet|hog_klarhet|snapshots?_\w+|fluid|autotrack\w*)$/, ALIAS = { rorelse: ["rorelse", "motion"], person: ["person"], fordon: ["fordon", "vehicle"], djur: ["djur", "husdjur", "animal", "pet"], besokare: ["besokare", "visitor"] };
const ICKE = /(^|_)(karta|kartan|map|dammsugare|vacuum|robot|mower|klippare)(_|$)/;   // K-DOLD: kartor från robotar är inga övervakningskameror
let DOLDA = new Set();   // kameror admin dolt (sg_kameror.dolda) – gäller överallt där kamerorna listas (Kameror, Säkerhetsöversikt, 3D)
export const settDolda = (a) => { DOLDA = new Set(a || []); };
export function upptack(h) {
  const S = (h && h.states) || {}, kanda = new Set(KAMEROR.flatMap((c) => [c.id, c.bild])), robot = new Set(Object.keys(S).filter((x) => /^(vacuum|lawn_mower)\./.test(x)).map((x) => x.replace(/^[a-z_]+\./, "")));
  for (const e of Object.keys(S).filter((x) => x.startsWith("camera.")).sort((a, b) => /_(sub|fluent|lag_klarhet)$/.test(a) - /_(sub|fluent|lag_klarhet)$/.test(b))) {
    const bas = e.slice(7).replace(STROM, ""), pre = "camera." + bas;
    if (ICKE.test(bas) || [...robot].some((r) => bas === r || bas.startsWith(r + "_")) || kanda.has(e) || kanda.has(bas) || KAMEROR.some((c) => c.bild.startsWith(pre))) continue;
    const sensorer = {}; for (const [typ, al] of Object.entries(ALIAS)) { const f = al.map((a) => `binary_sensor.${bas}_${a}`).find((x) => S[x]); if (f) sensorer[typ] = f; }
    const namn = String((S[e].attributes || {}).friendly_name || bas).replace(/[\s_]+(main|sub|ext|clear|fluent|balanced)\w*$/i, "");
    const c = { id: bas, namn, bild: e, lage: [0, 0], mal: [0, 6], hojd: 2.5, fov: 100, rackvidd: 8, sensorer, ny: true };
    KAMEROR.push(c); kanda.add(bas); kanda.add(e); for (const [typ, ent] of Object.entries(sensorer)) PER_SENSOR.set(ent, { kam: c, typ });
  }
}
// P1 Ärliga lägen: bara kameror som finns i användarens HA (kamerans camera.* eller någon av dess givare)
const finnsI = (S, c) => S[c.bild] || Object.values(c.sensorer).some((e) => S[e]);
export const egnaKameror = (h) => { upptack(h); const S = (h && h.states) || {}; return KAMEROR.filter((c) => finnsI(S, c) && !DOLDA.has(c.id)); };
export const doldaKameror = (h) => { const S = (h && h.states) || {}; return KAMEROR.filter((c) => finnsI(S, c) && DOLDA.has(c.id)); };

const tal2 = (a) => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite) && a.every((x) => Math.abs(x) < 200);
const inom = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
export function normal(v) {
  const ut = { kameror: {}, dolda: [] }, k = v && typeof v === "object" && v.kameror && typeof v.kameror === "object" ? v.kameror : {};
  for (const id of Object.keys(k)) {   // AX-G1: även kameror som hittats ur HA (inte bara standardlistan) – inget sparat tappas
    const x = /^[a-z0-9_]{1,60}$/.test(id) ? k[id] : null; if (!x || typeof x !== "object") continue;
    const y = {};
    if (tal2(x.lage)) y.lage = x.lage; if (tal2(x.mal)) y.mal = x.mal;
    if (inom(x.hojd, 0.2, 8)) y.hojd = x.hojd; if (inom(x.fov, 20, 180)) y.fov = x.fov; if (inom(x.rackvidd, 2, 40)) y.rackvidd = x.rackvidd;
    if (Object.keys(y).length) ut.kameror[id] = y;
  }
  if (v && Array.isArray(v.dolda)) ut.dolda = v.dolda.filter((id) => /^[a-z0-9_]{1,60}$/.test(id)).slice(0, 60);
  return ut;
}
// kamerans gällande läge: sparat i HA ovanpå standarden (kort._kamLage är cachen, sätts av lasKameror)
export function kamera(kort, id) {
  const c = KAMEROR.find((x) => x.id === id); if (!c) return null;
  const s = (kort._kamLage && kort._kamLage.kameror[id]) || {};
  return Object.assign({}, c, s, { flyttad: !!(s.lage || s.mal) });
}
export async function kamPunkter(k) { await lasKameror(k); return egnaKameror(k._hass).map((c) => (c = kamera(k, c.id), { kam: c.id, ent: c.bild, p: [c.lage[0], c.hojd, c.lage[1]] })); }   // TEL-2b: bildläget
export async function lasKameror(kort) { upptack(kort._hassLive || kort._hass); kort._kamLage = normal(await kort._lasa(KEY)); settDolda(kort._kamLage.dolda); return kort._kamLage; }
export async function sparaKamera(kort, id, andra) {
  const v = await kort._andra(KEY, (d) => { andra(d.kameror[id] || (d.kameror[id] = {})); }, normal);
  kort._kamLage = normal(v); settDolda(kort._kamLage.dolda); return kort._kamLage;
}
export async function doljKamera(kort, id, dold) {   // admin: dölj/visa en kamera för alla skärmar
  const v = await kort._andra(KEY, (d) => { d.dolda = (d.dolda || []).filter((x) => x !== id); if (dold) d.dolda.push(id); }, normal);
  kort._kamLage = normal(v); settDolda(kort._kamLage.dolda); return kort._kamLage;
}
