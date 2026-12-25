import { t } from "./lang.js";
import { number } from "./network-adapter-base.js";

// How much goes through the network now, and only where the integration has a sensor for it (read in Home Assistant's code 2026-12-24):
//   TP-Link Deco  kB/s per client, on the client's tracker
//   UniFi         "RX" and "TX" per client (an option that is off from the start). Nothing says which way is down, so the words are kept as they are
//   Fritz!Box     the internet connection only: kb_s_received and kb_s_sent
//   ASUSWRT       the internet connection only: download_speed and upload_speed, off from the start
//   Omada         nothing. Z-Wave, Matter and Zigbee: nothing
const UNIT = { "B/s": 0.001, "kB/s": 1, "MB/s": 1000, "GB/s": 1e6, "KiB/s": 1.024, "MiB/s": 1048.576, "GiB/s": 1073741.824, "bit/s": 0.000125, "kbit/s": 0.125, "Mbit/s": 125, "Gbit/s": 125000 };
export const CAN_TURN_ON = { unifi: 1, fritz: 1, asuswrt: 1 };
const INTERNET = { fritz: ["kb_s_received", "kb_s_sent"], asuswrt: ["download_speed", "upload_speed"] };

/** A sensor in kB/s, or null when it says nothing. */
export function rate(s) {
  const v = s && number(s.state), u = s && UNIT[(s.attributes || {}).unit_of_measurement];
  return v == null || !u || v < 0 ? null : v * u;
}
export const total = (T) => (T ? (T.downward ?? T.rx ?? 0) + (T.up ?? T.tx ?? 0) : null);
const plus = (a, b) => { if (!b) return a; const o = { ...a }; for (const k of Object.keys(b)) o[k] = (o[k] || 0) + b[k]; return o; };
const whole = (v) => (v > 0 && v < 0.95 ? "<1" : String(Math.round(v)));
export const words = (h, T) => (T ? (T.rx != null || T.tx != null ? t(h, "RX {n} kB/s · TX {m} kB/s", { n: whole(T.rx || 0), m: whole(T.tx || 0) }) : t(h, "down {n} kB/s · up {m} kB/s", { n: whole(T.downward || 0), m: whole(T.up || 0) })) : "");

/** Line width in px: 2 for nothing, 9 from 10 MB/s. Traffic runs from a few kB to many MB, so every tenfold is one step. */
export const flowWidth = (kb) => 2 + (7 * Math.min(4, Math.log10(1 + Math.max(0, kb)))) / 4;

/** Finds the sensors by platform and translation key, once per registry. */
const FOUND = new WeakMap();
function sensors(h, platform) {
  const reg = h && h.entities; if (!reg) return [];
  let per = FOUND.get(reg); if (!per) FOUND.set(reg, (per = {}));
  return (per[platform] ||= Object.values(reg).filter((e) => e && e.platform === platform && e.translation_key && e.entity_id.startsWith("sensor.")));
}

/** Puts on the network what is measured: client.traffic, node.traffic (its own clients), node.flow (the line to its parent, with all that is behind it) and node.internet. */
export function addTraffic(N, h) {
  const S = (h && h.states) || {}, reg = (h && h.entities) || {}, per = new Map(N.noder.map((n) => [n.id, n]));
  for (const n of N.noder) n.traffic = n.flow = n.internet = null;
  if (N.source === "unifi") {
    const by = new Map();
    for (const e of sensors(h, "unifi")) { const w = { client_bandwidth_rx: "rx", client_bandwidth_tx: "tx" }[e.translation_key], v = w && e.device_id ? rate(S[e.entity_id]) : null; if (v != null) by.set(e.device_id, { ...by.get(e.device_id), [w]: v }); }
    const mac = new Map(); if (by.size) for (const id of by.keys()) for (const c of (h.devices[id] && h.devices[id].connections) || []) if (c[0] === "mac") mac.set(String(c[1]).toLowerCase().replace(/-/g, ":"), by.get(id));
    for (const c of N.clients) c.traffic = mac.get(c.mac) || null;
  } else for (const c of N.clients) c.traffic = c.downward == null && c.up == null ? null : { downward: c.downward || 0, up: c.up || 0 };
  for (const c of N.clients) if (c.traffic && per.has(c.nod)) { const n = per.get(c.nod); n.traffic = plus(n.traffic, c.traffic); }
  if (N.clients.some((c) => c.traffic)) for (const n of N.noder) if (!n.manual) {
    n.traffic ||= N.clients.some((c) => c.nod === n.id) ? null : N.source === "unifi" ? { rx: 0, tx: 0 } : { downward: 0, up: 0 };
    let p = n; const seen = new Set();   // up to the main node; a ring in the data ends where it began
    while (p && p.parentEl && !seen.has(p.id)) { seen.add(p.id); p.flow = plus(p.flow, n.traffic); p = per.get(p.parentEl); }
  }
  const keys = INTERNET[N.source];
  if (keys) {
    const by = new Map();
    for (const e of sensors(h, N.source)) { const i = keys.indexOf(e.translation_key), v = i < 0 ? null : rate(S[e.entity_id]); if (v != null) by.set(e.device_id, { ...by.get(e.device_id), [i ? "up" : "downward"]: v }); }
    for (const [id, T] of by) {
      const d = (h.devices || {})[id] || {}, own = N.noder.filter((n) => n.id === "asuswrt:" + id || n.nameLabel === (d.name_by_user || d.name) || n.nameLabel === d.name), main = N.noder.filter((n) => n.roll === "main");
      const n = own[0] || (by.size === 1 && (main.length === 1 ? main[0] : N.noder.length === 1 ? N.noder[0] : null));
      if (n) n.internet = T; else if (by.size === 1) N.internet = T;   // which box it is is not known: only in the panel
    }
  }
  N.measured = N.noder.some((n) => n.traffic || n.internet) || !!N.internet;
  N.lineFlow = N.noder.some((n) => n.flow) || N.clients.some((c) => c.traffic);
  return N;
}
/** Changes when a line would get another width. */
export const flowKey = (N) => (N && N.measured ? [...N.noder.map((n) => [total(n.flow), total(n.internet)]), ...N.clients.map((c) => [total(c.traffic)])].flat().map((v) => (v == null ? "-" : Math.round(flowWidth(v) * 2))).join() : "");
/** What the panel says for a key: "own:", "line:" or "internet:" and the node, or "client:" and the address. */
export function figure(h, N, key) {
  const i = key.indexOf(":"), what = key.slice(0, i), id = key.slice(i + 1);
  if (what === "client") { const c = N.clients.find((q) => q.mac === id); return words(h, c && c.traffic); }
  if (what === "internet" && !id) return words(h, N.internet || (N.noder.find((n) => n.internet) || {}).internet);
  const n = N.noder.find((q) => q.id === id); return words(h, n && { own: n.traffic, line: n.flow, internet: n.internet }[what]);
}
