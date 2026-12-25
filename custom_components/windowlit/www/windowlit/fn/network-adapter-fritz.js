import { clientNetwork, clean, placeByDevice, trackers } from "./network-adapter-base.js";

// Read in Home Assistant's code (fritz/device_tracker.py and coordinator.py, 2026-12-25), not tried with a real router. A tracker has ip, mac and host_name.
// connected_to (the name of the box), connection_type ("LAN" or "WLAN") and ssid come from the mesh overview of the box and are left out when it has none:
// an old box, or "old discovery method" chosen in the integration. Band and signal are never there.
const OTHERS = ["luci", "ubus", "asuswrt"], isBox = (d) => (d.identifiers || []).some((i) => i[0] === "fritz");
export default {
  id: "fritz", nameLabel: "Fritz!Box", platforms: ["fritz"],
  build(h, including) {
    const dev = (h && h.devices) || {}, reg = (h && h.entities) || {}, all = trackers(h, ["fritz"]);
    const boxes = Object.values(dev).filter((d) => d && isBox(d)), used = all.filter((s) => s.state === "home" && (!including || including.has(s.entity_id)));
    const mesh = used.some((s) => clean(s.attributes.connected_to)), onCable = (a) => /^lan$/i.test(String(a.connection_type || ""));
    const node = (d) => ({ id: "fritz:" + ((d && clean(d.name)) || "box"), nameLabel: (d && (clean(d.name_by_user) || clean(d.name))) || "Fritz!Box", modelRef: (d && d.model) || null, fw: (d && d.sw_version) || null });
    // the box that reported the client: they share the config entry
    const reporter = (s) => { const own = (dev[(reg[s.entity_id] || {}).device_id] || {}).config_entries || []; return boxes.find((b) => (b.config_entries || []).some((x) => own.includes(x))) || boxes[0]; };
    const named = used.some((s) => clean(s.attributes.connected_to) && !onCable(s.attributes)), list = () => (boxes.length ? boxes : [null]).map(node);
    const N = clientNetwork(h, including, {
      source: "fritz", nameLabel: "Fritz!Box", platforms: ["fritz"],
      form: (a) => "mac" in a,
      noder: () => (named ? [] : list()),   // everybody on cable, away, or no mesh overview: the boxes themselves
      nod: (a, s) => (clean(a.connected_to) ? { id: "fritz:" + clean(a.connected_to), nameLabel: clean(a.connected_to) } : mesh ? null : node(reporter(s))),
      main: (n) => /fritz!?\s*box/i.test(n.nameLabel) || (!named && boxes.length < 2),
      wired: onCable,
      band: () => null,
      signal: () => null,
    });
    const own = (n) => boxes.find((d) => n.nameLabel === clean(d.name_by_user) || n.nameLabel === clean(d.name)) || (boxes.length === 1 && n.roll === "main" ? boxes[0] : null);
    if (N) return placeByDevice(used.length && !mesh ? Object.assign(N, { withoutAp: true }) : N, h, own);
    if (!boxes.length || trackers(h, OTHERS).some((s) => s.state === "home")) return null;   // another router knows the clients
    const noder = boxes.map((d) => ({ ...node(d), roll: boxes.length < 2 ? "main" : "nod", rightName: false, online: null, ent: null, parentEl: null, link: null, traffic: null }));
    return placeByDevice({ type: "wifi", source: "fritz", sourceName: "Fritz!Box", last: 0, noder, clients: [], clientsWithoutNod: 0, facts: {}, withoutLink: true, withoutTrackers: true }, h, own);
  },
};
