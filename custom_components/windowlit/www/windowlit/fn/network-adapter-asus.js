import { clientNetwork, clean, placeByDevice } from "./network-adapter-base.js";

// asuswrt gives a tracker per client with ip, mac and host_name, and one device per router. It reads the AiMesh node from the router
// but never puts it on the entity, so which access point a client uses, its band, its signal and cable or not are unknown here.
const isRouter = (d) => (d.identifiers || []).some((i) => i[0] === "asuswrt");
export default {
  id: "asuswrt", nameLabel: "ASUSWRT", platforms: ["asuswrt"],
  build(h, including) {
    const routers = Object.values((h && h.devices) || {}).filter((d) => d && isRouter(d)), reg = (h && h.entities) || {};
    const node = (d) => (d ? { id: "asuswrt:" + d.id, nameLabel: clean(d.name_by_user) || (clean(d.model) && `ASUS ${clean(d.model)}`) || clean(d.name) || "The ASUS router", modelRef: d.model || null, fw: d.sw_version || null }
      : { id: "asuswrt:router", nameLabel: "The ASUS router" });
    // the router that reported the client: they share the config entry
    const reporter = (s) => {
      if (routers.length < 2) return routers[0];
      const e = reg[s.entity_id], d = e && e.device_id && h.devices[e.device_id], own = (d && d.config_entries) || [];
      return routers.find((r) => (r.config_entries || []).some((x) => own.includes(x))) || routers[0];
    };
    const N = clientNetwork(h, including, {
      source: "asuswrt", nameLabel: "ASUSWRT", platforms: ["asuswrt"],
      feels: () => false,
      form: (a) => "mac" in a,
      noder: () => routers.map(node),
      nod: (a, s) => node(reporter(s)),
      main: () => routers.length < 2,
      wired: () => false,
      band: () => null,
      signal: () => null,
    });
    const own = (n) => routers.find((d) => n.id === "asuswrt:" + d.id);
    if (N) return placeByDevice(Object.assign(N, { withoutAp: true }), h, own);
    if (!routers.length) return null;
    const noder = routers.map((d) => Object.assign({ roll: routers.length < 2 ? "main" : "nod", rightName: false, online: null, ent: null, parentEl: null, link: null, traffic: null }, node(d)));
    return placeByDevice({ type: "wifi", source: "asuswrt", sourceName: "ASUSWRT", last: 0, noder, clients: [], clientsWithoutNod: 0, facts: {}, withoutLink: true, withoutAp: true, withoutTrackers: true }, h, own);
  },
};
