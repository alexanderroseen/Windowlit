import { deviceFacts } from "./network-adapter-base.js";
import { t } from "./lang.js";

// Z-Wave JS over Home Assistant's own websocket commands (admin): zwave_js/network_status gives the nodes, zwave_js/subscribe_node_statistics
// the last working route. zwave_js/network_neighbors is left alone on purpose: Home Assistant turns the radio off while it reads them.
const DEAD = 3, ASLEEP = 1, WAIT = 6000;
export const RATE = { 1: "9.6 kbit/s", 2: "40 kbit/s", 3: "100 kbit/s", 4: "100 kbit/s, long range" };

/** "<home id>-<node id>" of a device, or null (a provisioning entry has no node yet). The first two parts are enough: the rest is the product. */
export function nodeKey(d) {
  let far = null;
  for (const [dom, id] of (d && d.identifiers) || []) {
    const m = dom === "zwave_js" && /^(\d+)-(\d+)(-\d+:\d+:\d+)?$/.exec(String(id));
    if (m) { if (!m[3]) return { home: m[1], node: +m[2] }; far = far || { home: m[1], node: +m[2] }; }
  }
  return far;
}
/** RSSI in dBm. 125, 126 and 127 are Z-Wave JS's codes for no measurement. */
export const rssi = (v) => (typeof v === "number" && v < 0 ? v : null);
// The same three steps as the line widths on Home Assistant's own Z-Wave map
export const rssiQuality = (v) => (v == null ? null : v > -50 ? 1 : v > -75 ? 0.75 : 0.25);

function firstEvent(h, msg) {
  return new Promise((done) => {
    let off = null, end = false;
    const finish = (v) => { if (end) return; end = true; clearTimeout(tm); if (off) off(); done(v); };
    const tm = setTimeout(() => finish(null), WAIT);
    h.connection.subscribeMessage((e) => finish(e), msg, { resubscribe: false }).then((u) => { off = () => Promise.resolve(u()).catch(() => {}); if (end) off(); }, () => finish(null));
  });
}

export default {
  id: "zwave", nameLabel: "Z-Wave",
  async fetch(h) {
    const homes = new Map();
    for (const d of Object.values(h.devices || {})) { const k = nodeKey(d); if (!k) continue; if (!homes.has(k.home)) homes.set(k.home, new Map()); if (!homes.get(k.home).has(k.node)) homes.get(k.home).set(k.node, d.id); }
    if (!homes.size) throw new Error("no Z-Wave devices");
    const out = []; let error = null;
    for (const [home, nodes] of homes) {
      try {
        const status = await h.callWS({ type: "zwave_js/network_status", device_id: nodes.values().next().value }), stats = {};
        await Promise.all([...nodes].map(async ([node, id]) => { const e = await firstEvent(h, { type: "zwave_js/subscribe_node_statistics", device_id: id }); if (e) stats[node] = e; }));
        out.push({ home, nodes: Object.fromEntries(nodes), list: (status.controller && status.controller.nodes) || [], stats });
      } catch (e) { error = e; }
    }
    if (!out.length) throw error;
    return { t: Date.now(), homes: out, missing: homes.size - out.length };
  },
  build(data, h) {
    if (!data) return null;
    const noder = [];
    for (const H of data.homes) {
      const idOf = (node) => H.nodes[node] || `zwave:${H.home}-${node}`, byDevice = new Map(Object.entries(H.nodes).map(([node, id]) => [id, +node]));
      const main = H.list.find((n) => n.is_controller_node);
      for (const n of H.list) {
        const f = deviceFacts(h, H.nodes[n.node_id] && h && h.devices && h.devices[H.nodes[n.node_id]]), s = H.stats[n.node_id], route = s && (s.lwr || s.nlwr);
        const node = { id: idOf(n.node_id), nodeId: n.node_id, roll: n === main ? "main" : n.is_routing ? "router" : "end", nameLabel: f.nameLabel || (n === main ? "Z-Wave controller" : t(h, "Z-Wave node {n}", { n: n.node_id })), rightName: false,
          modelRef: f.modelRef, fw: f.fw, online: n.status === DEAD ? false : n.status ? true : null, asleep: n.status === ASLEEP, ent: f.ent, ents: f.ents, parentEl: null, link: null, traffic: null, via: null, rtt: s && typeof s.rtt === "number" ? s.rtt : null };
        if (main && n !== main && route) {
          // From the controller to the node. Every station measures the hop that leaves it: the controller `rssi`, repeater i `repeater_rssi[i]`
          const reps = route.repeaters || [], via = reps.map((id) => byDevice.get(id)), last = via.length ? via[via.length - 1] : main.node_id;
          const v = rssi(via.length ? (route.repeater_rssi || [])[via.length - 1] : route.rssi), rate = RATE[route.protocol_data_rate] || null;
          node.via = via.map((x) => (x == null ? null : idOf(x)));
          if (last != null && last !== n.node_id) {
            node.parentEl = idOf(last);
            node.link = { wired: false, band: [], quality: rssiQuality(v), measure: [], dbm: v, rate, rad: [v == null ? t(h, "signal not measured") : `${v} dBm`, rate].filter(Boolean).join(" · "), card: v == null ? "–" : `${v} dBm`, only24: false, failed: !!route.route_failed_between, spare: !s.lwr };
          }
        }
        noder.push(node);
      }
    }
    return { type: "zwave", mesh: true, source: "zwave_js", sourceName: "Z-Wave JS", last: data.t, noder, clients: [], clientsWithoutNod: 0, facts: {}, missing: data.missing || 0 };
  },
};
