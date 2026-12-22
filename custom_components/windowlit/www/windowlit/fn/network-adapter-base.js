

export class FormError extends Error {}
export const macN = (m) => String(m || "").toLowerCase().replace(/-/g, ":");
export const clean = (t) => String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f]/g, "").trim();

export function readableName(raw) {
  const n = clean(raw), tail = () => " …" + n.replace(/[^0-9a-z]/gi, "").slice(-4).toUpperCase();
  if (/^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(n)) return "Unknown device" + tail();
  if (/^android[-_][0-9a-f]{6,}$/i.test(n)) return "Android device" + tail();
  if (/^(iot_device|device|esp|espressif|wlan\d)[-_]?[0-9a-f]{4,}$/i.test(n)) return "Smart device" + tail();
  return n.includes(" ") ? n : n.replace(/_+/g, " ").trim() || n;
}
export const number = (v) => (v == null || v === "" || isNaN(Number(v)) ? null : Number(v));
const LIMIT = [-62, -72];
export const dbmQuality = (d) => (d == null ? null : d >= LIMIT[0] ? 1 : d >= LIMIT[1] ? 0.75 : 0.25);

export function signalDbm(v) {
  const s = typeof v === "string" ? v.replace(/dbm|%/gi, "").trim() : v, n = number(s);
  if (n == null) return null;
  if (n < 0) return n >= -110 ? n : null;
  if (typeof v === "string" && /%/.test(v) || (n > 0 && n <= 100)) return Math.round(-100 + n / 2);
  return null;
}
export const signalRow = (v, d) => (d == null ? null : typeof v === "string" && /%/.test(v) ? `${v.trim()} (≈ ${d} dBm)` : `${d} dBm`);

export function trackers(h, platforms, feels) {
  const reg = (h && h.entities) || {};
  return Object.values((h && h.states) || {}).filter((s) => {
    if (!s.entity_id.startsWith("device_tracker.")) return false;
    const p = reg[s.entity_id] && reg[s.entity_id].platform;
    return p ? platforms.includes(p) : !!(feels && feels(s.attributes || {}));
  });
}

export function deviceForMac(h, mac) {
  const m = macN(mac);
  if (!m) return null;
  for (const d of Object.values((h && h.devices) || {})) for (const c of d.connections || []) if (c[0] === "mac" && macN(c[1]) === m)
    return { id: d.id, nameLabel: clean(d.name_by_user || d.name) || null, modelRef: d.model || null, fw: d.sw_version || null };
  return null;
}
const atHome = (s) => s.state === "home";

export function clientNetwork(h, including, spec) {
  const alla = trackers(h, spec.platforms, spec.feels);
  if (!alla.length) return null;
  const withForm = alla.filter((s) => { try { return spec.form(s.attributes || {}); } catch (e) { return false; } });
  if (!withForm.length) throw new FormError(`${spec.source}: ${alla.length} entities but none with the expected shape`);
  const per = new Map();
  const nod = (n) => {
    if (!per.has(n.id)) per.set(n.id, { id: n.id, roll: spec.main && spec.main(n) ? "main" : "nod", nameLabel: clean(n.nameLabel) || n.id, rightName: false,
      modelRef: n.modelRef || null, fw: n.fw || null, online: n.online == null ? true : n.online, ent: n.ent || null, parentEl: null, link: null, traffic: null });
    return per.get(n.id);
  };
  for (const n of (spec.noder && spec.noder(alla, h)) || []) nod(n);
  let last = 0, without = 0;
  const clients = [];
  for (const s of withForm) {
    const a = s.attributes || {};
    if (spec.isNod && spec.isNod(a, s)) continue;
    if (!atHome(s) || (including && !including.has(s.entity_id))) continue;
    last = Math.max(last, Date.parse(s.last_updated) || 0);
    if (spec.wired(a)) continue;
    const ap = spec.nod(a, s);
    if (!ap) { without++; continue; }
    const n = nod(ap), rawText = spec.signal ? spec.signal(a) : null, dbm = signalDbm(rawText);
    clients.push({ nameLabel: clean(a.host_name || a.hostname || a.friendly_name) || "Unknown", nod: n.id, ent: s.entity_id, band: spec.band(a), mac: macN(a.mac),
      downward: null, up: null, dbm, quality: dbmQuality(dbm), signal: signalRow(rawText, dbm) });
  }
  const noder = [...per.values()];
  if (!noder.length) throw new FormError(`${spec.source}: no access points in the data`);
  return { type: "wifi", source: spec.source, sourceName: spec.nameLabel, last, noder, clients, clientsWithoutNod: without, facts: {},
    withoutLink: true };
}
