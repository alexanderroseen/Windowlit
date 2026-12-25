

import { t } from "./lang.js";

export class FormError extends Error {}
export const macN = (m) => String(m || "").toLowerCase().replace(/-/g, ":");
export const clean = (t) => String(t == null ? "" : t).replace(/[\u0000-\u001f\u007f]/g, "").trim();

const hexTail = (v) => { const x = String(v || "").replace(/[^0-9a-z]/gi, "").slice(-4).toUpperCase(); return x ? " …" + x : ""; };
const RAW = [[/^([0-9a-f]{2}[:_-]){5}[0-9a-f]{2}$|^[0-9a-f]{12}$|^(unknown|null|none|undefined|localhost|[*?-]+)$/i, "Unknown device"], [/^android([-_][0-9a-f]{6,})?$/i, "Android device"],
  [/^(iot_device|device|esp|espressif|wlan\d)([-_]?[0-9a-f]{4,})?$/i, "Smart device"], [/^(desktop|laptop)-[0-9a-z]{7,8}$/i, "Windows computer"]];
export const rawName = (raw) => { const n = clean(raw); return !n || RAW.some(([re]) => re.test(n)); };
export function readableName(raw, mac, h) {
  const n = clean(raw).replace(/\.(local|lan|home|localdomain|fritz\.box)$/i, ""), r = RAW.find(([re]) => re.test(n));
  if (r) return t(h, r[1]) + hexTail(/\d/.test(n) ? n : mac);
  return n.includes(" ") ? n : n.replace(/_+/g, " ").trim() || n;
}

export function macIndex(h) {
  const out = new Map();
  for (const d of Object.values((h && h.devices) || {})) for (const c of (d && d.connections) || []) if (c[0] === "mac") {
    const m = macN(c[1]), had = out.get(m);
    if (!had || (!had.name_by_user && (d.name_by_user || (rawName(had.name) && !rawName(d.name))))) out.set(m, d);
  }
  return out;
}
/** The best name there is: what the family calls it in Home Assistant, else the router's name, else what Home Assistant knows about the same address. */
export function clientName(raw, mac, index, h) {
  const d = mac && index ? index.get(macN(mac)) : null;
  if (d && clean(d.name_by_user)) return clean(d.name_by_user);
  if (!rawName(raw)) return readableName(raw, "", h);
  if (d && !rawName(d.name)) return readableName(d.name, "", h);
  const maker = d && clean(d.manufacturer);
  return maker ? t(h, "{a} device{b}", { a: maker, b: hexTail(mac) }) : readableName(raw || "unknown", mac, h);
}

/** Which mesh networks this home has, from the device registry (identifiers of zwave_js and matter). */
export function meshKinds(h) {
  const out = { zwave: false, matter: false };
  for (const d of Object.values((h && h.devices) || {})) for (const i of (d && d.identifiers) || []) { if (i[0] === "zwave_js") out.zwave = true; else if (i[0] === "matter") out.matter = true; }
  return out;
}
const PER = new WeakMap();
function entitiesOf(reg) {
  if (!reg) return new Map();
  let m = PER.get(reg);
  if (!m) { m = new Map(); for (const e of Object.values(reg)) if (e && e.device_id) (m.get(e.device_id) || m.set(e.device_id, []).get(e.device_id)).push(e.entity_id); PER.set(reg, m); }
  return m;
}
/** What a mesh node takes from Home Assistant's registries: a name, the model and entities that tell where it is. */
export function deviceFacts(h, d) {
  if (!d) return { nameLabel: null, modelRef: null, fw: null, ent: null, ents: [] };
  const ents = entitiesOf(h && h.entities).get(d.id) || [];
  return { nameLabel: clean(d.name_by_user) || (clean(d.name) && readableName(d.name, "", h)) || null, modelRef: [clean(d.manufacturer), clean(d.model)].filter(Boolean).join(" ") || null, fw: d.sw_version || null, ent: ents[0] || null, ents };
}
/** The entities of the box a node is: they tell which room it stands in. of: node -> device */
export function placeByDevice(N, h, of) { if (N) for (const n of N.noder) { const d = of(n), e = d && deviceFacts(h, d).ents; if (e && e.length) n.ents = e; } return N; }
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
