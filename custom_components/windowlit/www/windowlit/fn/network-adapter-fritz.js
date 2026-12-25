

import { clientNetwork, clean, placeByDevice } from "./network-adapter-base.js";

export default {
  id: "fritz", nameLabel: "Fritz!Box", platforms: ["fritz"],
  build(h, including) {
    const boxes = Object.values((h && h.devices) || {}).filter((d) => d && (d.identifiers || []).some((i) => i[0] === "fritz"));
    const N = clientNetwork(h, including, {
      source: "fritz", nameLabel: "Fritz!Box", platforms: ["fritz"],
      feels: (a) => "connected_to" in a && "connection_type" in a,
      form: (a) => "connected_to" in a || "connection_type" in a,
      nod: (a) => (clean(a.connected_to) ? { id: "fritz:" + clean(a.connected_to), nameLabel: clean(a.connected_to) } : null),
      main: (n) => /fritz!?\s*box/i.test(n.nameLabel),
      wired: (a) => /^lan$/i.test(String(a.connection_type || "")),
      band: () => null,
      signal: () => null,
    });
    return placeByDevice(N, h, (n) => boxes.find((d) => n.nameLabel === clean(d.name_by_user) || n.nameLabel === clean(d.name)) || (boxes.length === 1 && n.roll === "main" ? boxes[0] : null));
  },
};
