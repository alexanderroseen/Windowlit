

import { clientNetwork, clean } from "./network-adapter-base.js";

export default {
  id: "fritz", nameLabel: "Fritz!Box", platforms: ["fritz"],
  build(h, including) {
    return clientNetwork(h, including, {
      source: "fritz", nameLabel: "Fritz!Box", platforms: ["fritz"],
      feels: (a) => "connected_to" in a && "connection_type" in a,
      form: (a) => "connected_to" in a || "connection_type" in a,
      nod: (a) => (clean(a.connected_to) ? { id: "fritz:" + clean(a.connected_to), nameLabel: clean(a.connected_to) } : null),
      main: (n) => /fritz!?\s*box/i.test(n.nameLabel),
      wired: (a) => /^lan$/i.test(String(a.connection_type || "")),
      band: () => null,
      signal: () => null,
    });
  },
};
