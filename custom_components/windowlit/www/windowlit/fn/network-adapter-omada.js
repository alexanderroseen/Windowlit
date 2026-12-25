import { clientNetwork, placeByDevice, trackers } from "./network-adapter-base.js";

// Read in Home Assistant's code (tplink_omada/device_tracker.py, 2026-12-25), not tried with a real router. A tracker has ip, mac and host_name,
// and has never had more since it came in 2024. Only Wi-Fi clients get one. The integration knows the access point but does not put it on the entity,
// so all clients are shown at one node. The access points are left out: "0 clients" at each of them would not be true.
const OTHERS = ["fritz", "luci", "ubus", "asuswrt"], NODE = { id: "tplink_omada:network", nameLabel: "TP-Link Omada" };
export default {
  id: "tplink_omada", nameLabel: "TP-Link Omada", platforms: ["tplink_omada"],
  build(h, including) {
    const boxes = Object.values((h && h.devices) || {}).filter((d) => d && (d.identifiers || []).some((i) => i[0] === "tplink_omada"));
    const N = clientNetwork(h, including, {
      source: "tplink_omada", nameLabel: "TP-Link Omada", platforms: ["tplink_omada"],
      form: (a) => "mac" in a,
      noder: () => [NODE],
      nod: () => NODE,
      main: () => true,
      wired: () => false,
      band: () => null,
      signal: () => null,
    });
    const own = () => (boxes.length === 1 ? boxes[0] : null);
    if (N) return placeByDevice(Object.assign(N, { withoutAp: true }), h, own);
    if (!boxes.length || trackers(h, OTHERS).some((s) => s.state === "home")) return null;   // another router knows the clients
    const only = { ...NODE, roll: "main", rightName: false, modelRef: null, fw: null, online: null, ent: null, parentEl: null, link: null, traffic: null };
    return placeByDevice({ type: "wifi", source: "tplink_omada", sourceName: "TP-Link Omada", last: 0, noder: [only], clients: [], clientsWithoutNod: 0, facts: {}, withoutLink: true, withoutAp: true, withoutTrackers: true }, h, own);
  },
};
