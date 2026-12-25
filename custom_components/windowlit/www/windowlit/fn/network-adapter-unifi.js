import { clientNetwork, macN, deviceForMac, clean, trackers } from "./network-adapter-base.js";
import { t as say } from "./lang.js";

// Read in Home Assistant's code (unifi/device_tracker.py, 2026-12-25), not tried with a real router. A client has mac, name and oui, and while it is
// connected also ap_mac, essid, radio and more, each only when the controller sends it. There is no signal and no word for cable:
// is_wired was an attribute until 2023, but a client on cable has no ap_mac in any version, so that alone tells.
// UniFi's own boxes (access points, switches, gateways) have trackers too, with ip and mac only. They are on from the start, those of the clients are off.
const RADIO = { ng: "band2_4", na: "band5", "6e": "band6" };
const OTHERS = ["tplink_omada", "fritz", "luci", "ubus", "asuswrt"];
export default {
  id: "unifi", nameLabel: "UniFi Network", platforms: ["unifi"],
  build(h, including) {
    const all = trackers(h, ["unifi"]), reg = (h && h.entities) || {}, dev = (h && h.devices) || {};
    if (!all.length) return null;
    const aps = new Set(all.map((s) => macN(s.attributes.ap_mac)).filter(Boolean));
    // only the boxes have a model and a version in the device registry
    const isBox = (s) => { const a = s.attributes, d = dev[(reg[s.entity_id] || {}).device_id]; return aps.has(macN(a.mac)) || !!(d && d.model && d.sw_version && !("ap_mac" in a || "name" in a || "oui" in a)); };
    const boxes = all.filter(isBox), without = boxes.length === all.length;
    if (without && trackers(h, OTHERS).some((s) => s.state === "home")) return null;   // another router knows the clients
    const node = (m) => {
      const s = boxes.find((b) => macN(b.attributes.mac) === m), e = deviceForMac(h, m);
      return { id: m, nameLabel: (e && e.nameLabel) || (s && clean(s.attributes.friendly_name)) || say(h, "Access point {n}", { n: m.slice(-5) }), modelRef: e && e.modelRef, fw: e && e.fw,
        online: s ? s.state === "home" : true, ent: s ? s.entity_id : null };
    };
    // nobody on Wi-Fi now: which box is an access point is not said, so all of them are shown
    const ids = aps.size ? [...aps] : boxes.map((s) => macN(s.attributes.mac)).filter(Boolean);
    const N = clientNetwork(h, including, {
      source: "unifi", nameLabel: "UniFi Network", platforms: ["unifi"],
      form: (a) => "mac" in a,
      isNod: (a, s) => isBox(s),
      noder: () => (ids.length ? ids.map(node) : [{ id: "unifi:network", nameLabel: "UniFi Network" }]),
      nod: (a) => ({ id: macN(a.ap_mac), nameLabel: a.ap_mac }),
      wired: (a) => !a.ap_mac,
      band: (a) => RADIO[a.radio] || null,
      signal: () => null,
    });
    for (const c of N.clients) c.nameLabel = clean(h.states[c.ent].attributes.name) || c.nameLabel;   // the name given in UniFi
    return without ? Object.assign(N, { withoutTrackers: true }) : N;
  },
};
