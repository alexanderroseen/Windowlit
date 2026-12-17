// UniFi Network (HA-kärnans integration `unifi`). Klient-trackers har ap_mac (accesspunkten), is_wired, essid och radio
// ("ng" 2,4 / "na" 5 / "6e" 6 GHz). Accesspunkterna själva är egna trackers (eller bara HA-enheter med MAC i connections).
// HA exponerar inte upplänken mellan accesspunkterna eller signal per klient som standard (*antaget* från integrationens
// källkod 2026, inte provat mot en riktig UniFi) – rssi/signal läses om de finns.
import { clientNetwork, macN, deviceForMac, clean } from "./natadapter-bas.js";

const RADIO = { ng: "band2_4", na: "band5", "6e": "band6" };
const apMacar = (alla) => new Set(alla.map((s) => macN(s.attributes && s.attributes.ap_mac)).filter(Boolean));
export default {
  id: "unifi", nameLabel: "UniFi Network", platforms: ["unifi"],
  build(h, including) {
    let aps = null;
    return clientNetwork(h, including, {
      source: "unifi", nameLabel: "UniFi Network", platforms: ["unifi"],
      feels: (a) => "ap_mac" in a && "is_wired" in a,
      form: (a) => "ap_mac" in a || "is_wired" in a || (aps && aps.has(macN(a.mac))),
      isNod: (a) => aps.has(macN(a.mac)),
      noder: (alla, hh) => {
        aps = apMacar(alla);
        return [...aps].map((m) => {
          const t = alla.find((s) => macN(s.attributes.mac) === m), e = deviceForMac(hh, m);
          return { id: m, nameLabel: (e && e.nameLabel) || (t && clean(t.attributes.friendly_name)) || "Accesspunkt " + m.slice(-5), modelRef: e && e.modelRef, fw: e && e.fw,
            online: t ? t.state === "home" : true, ent: t ? t.entity_id : null };
        });
      },
      nod: (a) => (a.ap_mac ? { id: macN(a.ap_mac), nameLabel: a.ap_mac } : null),
      wired: (a) => a.is_wired === true,
      band: (a) => RADIO[a.radio] || null,
      signal: (a) => (a.rssi != null ? a.rssi : a.signal),
    });
  },
};
