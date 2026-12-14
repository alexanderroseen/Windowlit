// Gemensam grund för nätlagrets routeradaptrar (PLAN-WIFI "Adaptrar"). Inga beroenden (provas i Node).
// En adapter = { id, namn, plattformar, form(attr), bygg(h, med) }. bygg ger den gemensamma formen (se fn/nat.js överst),
// null om källan inte finns i HA, och kastar FormFel när källan finns men attributen inte känns igen – nat.js visar då
// "okänd form" i panelen i stället för att krascha.
//
// Kvalitet normaliseras här till 0..1 med samma trappa som Deco (0,25 svag / 0,75 medel / 1 bra) och samma dBm-gränser som
// täckningen (fn/wifitack.js GRANS: ≥ −62 bra, ≥ −72 medel). Råtexten ("−58 dBm") visas alltid bredvid.

export class FormFel extends Error {}
export const macN = (m) => String(m || "").toLowerCase().replace(/-/g, ":");
export const ren = (t) => String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f]/g, "").trim();
export const tal = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
const GRANS = [-62, -72];
export const dbmKval = (d) => (d == null ? null : d >= GRANS[0] ? 1 : d >= GRANS[1] ? 0.75 : 0.25);
// signal som dBm (negativt tal) eller procent (0–100, t.ex. Omada/OpenWrt-varianter) -> dBm. Procent räknas om grovt
// (100 % ≈ −50 dBm, 0 % ≈ −100 dBm, samma skala som Windows/Omada använder) – *antaget*, därför visas råtexten.
export function signalDbm(v) {
  const s = typeof v === "string" ? v.replace(/dbm|%/gi, "").trim() : v, n = tal(s);
  if (n == null) return null;
  if (n < 0) return n >= -110 ? n : null;
  if (typeof v === "string" && /%/.test(v) || (n > 0 && n <= 100)) return Math.round(-100 + n / 2);
  return null;
}
export const signalRad = (v, d) => (d == null ? null : typeof v === "string" && /%/.test(v) ? `${v.trim()} (≈ ${d} dBm)` : `${d} dBm`);

// entiteter från en viss integration: registrets plattform i första hand, annars attributens signatur (äldre/okända HA)
export function trackers(h, plattformar, kanns) {
  const reg = (h && h.entities) || {};
  return Object.values((h && h.states) || {}).filter((s) => {
    if (!s.entity_id.startsWith("device_tracker.")) return false;
    const p = reg[s.entity_id] && reg[s.entity_id].platform;
    return p ? plattformar.includes(p) : !!(kanns && kanns(s.attributes || {}));
  });
}
// HA-enheten som äger en MAC (enhetens connections) -> { namn, modell, fw, id }
export function enhetForMac(h, mac) {
  const m = macN(mac);
  if (!m) return null;
  for (const d of Object.values((h && h.devices) || {})) for (const c of d.connections || []) if (c[0] === "mac" && macN(c[1]) === m)
    return { id: d.id, namn: ren(d.name_by_user || d.name) || null, modell: d.model || null, fw: d.sw_version || null };
  return null;
}
const hemma = (s) => s.state === "home";

// Bygger nätet ur klient-trackers som pekar ut sin accesspunkt. spec:
//   kalla, namn, plattformar, kanns(a), form(a) – sant om attributen har adapterns form,
//   nod(a, s) -> { id, namn, modell? } | null   – accesspunkten klienten hänger på (null = okänd/kabel)
//   tradad(a) -> bool, band(a) -> "band2_4" | "band5" | "band6" | null, signal(a) -> rått värde | null,
//   noder(lista, h) -> extra noder (t.ex. trackers för accesspunkterna själva), huvud(nod) -> bool
export function klientNat(h, med, spec) {
  const alla = trackers(h, spec.plattformar, spec.kanns);
  if (!alla.length) return null;
  const medForm = alla.filter((s) => { try { return spec.form(s.attributes || {}); } catch (e) { return false; } });
  if (!medForm.length) throw new FormFel(`${spec.kalla}: ${alla.length} entiteter men ingen med väntad form`);
  const per = new Map();
  const nod = (n) => {
    if (!per.has(n.id)) per.set(n.id, { id: n.id, roll: spec.huvud && spec.huvud(n) ? "huvud" : "nod", namn: ren(n.namn) || n.id, rattNamn: false,
      modell: n.modell || null, fw: n.fw || null, online: n.online == null ? true : n.online, ent: n.ent || null, foralder: null, lank: null, trafik: null });
    return per.get(n.id);
  };
  for (const n of (spec.noder && spec.noder(alla, h)) || []) nod(n);
  let last = 0, utan = 0;
  const klienter = [];
  for (const s of medForm) {
    const a = s.attributes || {};
    if (spec.arNod && spec.arNod(a, s)) continue;
    if (!hemma(s) || (med && !med.has(s.entity_id))) continue;
    last = Math.max(last, Date.parse(s.last_updated) || 0);
    if (spec.tradad(a)) continue;   // nätlagret visar Wi-Fi; kabelklienter räknas inte
    const ap = spec.nod(a, s);
    if (!ap) { utan++; continue; }
    const n = nod(ap), rå = spec.signal ? spec.signal(a) : null, dbm = signalDbm(rå);
    klienter.push({ namn: ren(a.host_name || a.hostname || a.friendly_name) || "Okänd", nod: n.id, ent: s.entity_id, band: spec.band(a), mac: macN(a.mac),
      ner: null, upp: null, dbm, kval: dbmKval(dbm), signal: signalRad(rå, dbm) });
  }
  const noder = [...per.values()];
  if (!noder.length) throw new FormFel(`${spec.kalla}: inga accesspunkter i datan`);
  return { typ: "wifi", kalla: spec.kalla, kallaNamn: spec.namn, last, noder, klienter, klienterUtanNod: utan, fakta: {},
    utanLank: true };   // källan rapporterar inte länken mellan accesspunkterna – inga linjer ritas, panelen säger det
}
