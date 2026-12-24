import { deviceFacts, clean } from "./network-adapter-base.js";
import { t } from "./lang.js";

// Matter over Home Assistant's own websocket command matter/network_topology (admin, Home Assistant 2026.9, Matter server schema 13).
// It covers Thread and Matter over Wi-Fi. The Thread integration itself only finds border routers and has no links.
const QUALITY = { strong: 1, medium: 0.75, weak: 0.25 }, WORD = { strong: "strong", medium: "medium", weak: "weak" };
const ROUTES = new Set(["leader", "router", "reed"]);
const num = (v) => (typeof v === "number" ? v : null);

export default {
  id: "matter", nameLabel: "Matter",
  async fetch(h, refresh) {
    const v = await h.callWS({ type: "matter/network_topology", refresh: !!refresh });
    if (!v || !Array.isArray(v.nodes) || !Array.isArray(v.connections)) throw new Error("unknown shape");
    return { t: num(v.collected_at) || Date.now(), nodes: v.nodes, connections: v.connections };
  },
  build(data, h) {
    if (!data) return null;
    const noder = new Map(), key = new Map();
    for (const n of data.nodes) {
      const hub = n.kind === "border_router" || n.kind === "wifi_ap", f = deviceFacts(h, n.ha_device_id && h && h.devices && h.devices[n.ha_device_id]), id = n.ha_device_id || "matter:" + n.id;
      key.set(n.id, id);
      const product = [clean(n.vendor_name), clean(n.model_name)].filter(Boolean).join(" ");
      const nameLabel = f.nameLabel || (n.kind === "border_router" ? clean(n.host_name).replace(/\.local\.?$/i, "") || product || "Border router" : n.kind === "wifi_ap" ? clean(n.ssid) || clean(n.network_name) || "Wi-Fi access point"
        : n.kind === "thread_unknown" ? "Unknown Thread device" : n.node_id != null ? t(h, "Matter node {n}", { n: n.node_id }) : "Unknown device");
      noder.set(id, { id, roll: hub ? "main" : ROUTES.has(n.role) ? "router" : "end", kind: n.kind, role: n.role || null, transport: n.network_type || null, nameLabel, rightName: false, modelRef: f.modelRef || product || null, fw: f.fw,
        online: n.available === false ? false : n.available ? true : null, ent: f.ent, ents: f.ents, parentEl: null, link: null, traffic: null, networkName: clean(n.ssid || n.network_name) || null });
    }
    const linkList = [], per = new Map();
    for (const c of data.connections) {
      const a = key.get(c.source), b = key.get(c.target);
      if (!a || !b || a === b || c.strength === "none") continue;   // "none": every direction is dead, Home Assistant's map leaves it out too
      const way = [c.source_to_target, c.target_to_source].filter(Boolean), best = (k) => { const v = way.map((w) => num(w[k])).filter((x) => x != null); return v.length ? Math.max(...v) : null; };
      const dbm = best("rssi"), lqi = best("lqi"), quality = QUALITY[c.strength] ?? null, value = [dbm != null && `${dbm} dBm`, lqi != null && `LQI ${lqi}`].filter(Boolean).join(" · ");
      const l = { a, b, network: c.network, quality, dbm, lqi, rad: [t(h, WORD[c.strength] || "signal not measured"), value].filter(Boolean).join(" · "), card: dbm != null ? `${dbm} dBm` : lqi != null ? `LQI ${lqi}` : WORD[c.strength] ? t(h, WORD[c.strength]) : "–" };
      linkList.push(l);
      for (const [x, y] of [[a, b], [b, a]]) { if (!per.has(x)) per.set(x, []); per.get(x).push({ l, to: y }); }
    }
    // The strongest way to a border router or access point. An end device passes nothing on, and an unmeasured link comes after every measured one
    const rank = (l) => l.quality ?? 0.1, best = new Map([...noder.values()].filter((n) => n.roll === "main").map((n) => [n.id, { q: Infinity, hop: 0 }])), done = new Set();
    for (;;) {
      let u = null; for (const [id, v] of best) if (!done.has(id) && (u == null || v.q > best.get(u).q || (v.q === best.get(u).q && v.hop < best.get(u).hop))) u = id;
      if (u == null) break;
      done.add(u); if (noder.get(u).roll === "end") continue;
      for (const { l, to } of per.get(u) || []) {
        if (done.has(to)) continue;
        const q = Math.min(best.get(u).q, rank(l)), hop = best.get(u).hop + 1, had = best.get(to);
        if (!had || q > had.q || (q === had.q && hop < had.hop)) best.set(to, { q, hop, l, from: u });
      }
    }
    const link = (n, l, to) => { n.parentEl = to; n.link = { wired: false, band: [], quality: l.quality, measure: [], dbm: l.dbm, rad: l.rad, card: l.card, only24: false }; };
    for (const [id, v] of best) if (v.l) link(noder.get(id), v.l, v.from);
    for (const [id, ls] of per) { const n = noder.get(id); if (best.has(id)) continue; const s = ls.slice().sort((x, y) => rank(y.l) - rank(x.l))[0]; if (noder.get(s.to).parentEl !== id) link(n, s.l, s.to); }
    return { type: "matter", mesh: true, source: "matter", sourceName: "Matter", last: data.t, noder: [...noder.values()], linkList, clients: [], clientsWithoutNod: 0, facts: {} };
  },
};
