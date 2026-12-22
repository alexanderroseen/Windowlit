

import { clientNetwork, clean } from "./network-adapter-base.js";

const FLAT = ["luci", "ubus", "openwrt"];
export default {
  id: "openwrt", nameLabel: "OpenWrt", platforms: FLAT,
  build(h, including) {
    const reg = (h && h.entities) || {};
    return clientNetwork(h, including, {
      source: "openwrt", nameLabel: "OpenWrt", platforms: FLAT,
      feels: () => false,
      form: (a) => "mac" in a || "host_name" in a || "ip" in a,
      nod: (a, s) => {
        const ap = clean(a.router || a.host || a.ap);
        if (ap) return { id: "openwrt:" + ap, nameLabel: ap };
        const p = (reg[s.entity_id] && reg[s.entity_id].platform) || "luci";
        return { id: "openwrt:" + p, nameLabel: "The OpenWrt router" };
      },
      main: (n) => /^openwrt:(luci|ubus|openwrt)$/.test(n.id),
      wired: (a) => a.is_wired === true,
      band: (a) => (/5/.test(String(a.band || a.radio || "")) ? "band5" : /2/.test(String(a.band || a.radio || "")) ? "band2_4" : null),
      signal: (a) => (a.signal != null ? a.signal : null),
    });
  },
};
