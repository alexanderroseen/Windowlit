import { clientNetwork, trackers } from "./network-adapter-base.js";
import { t } from "./lang.js";

// Read in Home Assistant's code (luci/device_tracker.py and ubus/device_tracker.py, 2026-12-25), not tried with a real router. A tracker has mac and host_name,
// with luci also ip. Nothing tells the access point, the band, the signal or cable, and the router has no device of its own.
// Before 2026 both were set up in YAML and had the router's address in "host", but such trackers are not in the entity registry, so they were never found here.
// There is no integration called openwrt in Home Assistant itself; the name stays for one from elsewhere, read the same way.
const PLATFORMS = ["luci", "ubus", "openwrt"];
export default {
  id: "openwrt", nameLabel: "OpenWrt", platforms: PLATFORMS,
  build(h, including) {
    const reg = (h && h.entities) || {}, dev = (h && h.devices) || {};
    // one router per config entry. A device shared by several entries (older Home Assistant) does not tell which
    const key = (s) => { const e = reg[s.entity_id], own = (dev[e.device_id] || {}).config_entries || []; return e.platform + (own.length === 1 ? ":" + own[0] : ""); };
    const routers = [...new Set(trackers(h, PLATFORMS).map(key))].sort();
    const node = (k) => { const i = routers.indexOf(k); return { id: "openwrt:" + k, nameLabel: t(h, "The OpenWrt router") + (i > 0 ? " " + (i + 1) : "") }; };
    const N = clientNetwork(h, including, {
      source: "openwrt", nameLabel: "OpenWrt", platforms: PLATFORMS,
      form: (a) => "mac" in a,
      noder: () => routers.map(node),
      nod: (a, s) => node(key(s)),
      main: () => routers.length < 2,
      wired: () => false,
      band: () => null,
      signal: () => null,
    });
    return N && Object.assign(N, { withoutAp: true });
  },
};
