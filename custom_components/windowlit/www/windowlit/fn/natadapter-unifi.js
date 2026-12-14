// UniFi Network (HA-kärnans integration `unifi`). Klient-trackers har ap_mac (accesspunkten), is_wired, essid och radio
// ("ng" 2,4 / "na" 5 / "6e" 6 GHz). Accesspunkterna själva är egna trackers (eller bara HA-enheter med MAC i connections).
// HA exponerar inte upplänken mellan accesspunkterna eller signal per klient som standard (*antaget* från integrationens
// källkod 2026, inte provat mot en riktig UniFi) – rssi/signal läses om de finns.
import { klientNat, macN, enhetForMac, ren } from "./natadapter-bas.js";

const RADIO = { ng: "band2_4", na: "band5", "6e": "band6" };
const apMacar = (alla) => new Set(alla.map((s) => macN(s.attributes && s.attributes.ap_mac)).filter(Boolean));
export default {
  id: "unifi", namn: "UniFi Network", plattformar: ["unifi"],
  bygg(h, med) {
    let aps = null;
    return klientNat(h, med, {
      kalla: "unifi", namn: "UniFi Network", plattformar: ["unifi"],
      kanns: (a) => "ap_mac" in a && "is_wired" in a,
      form: (a) => "ap_mac" in a || "is_wired" in a || (aps && aps.has(macN(a.mac))),
      arNod: (a) => aps.has(macN(a.mac)),
      noder: (alla, hh) => {
        aps = apMacar(alla);
        return [...aps].map((m) => {
          const t = alla.find((s) => macN(s.attributes.mac) === m), e = enhetForMac(hh, m);
          return { id: m, namn: (e && e.namn) || (t && ren(t.attributes.friendly_name)) || "Accesspunkt " + m.slice(-5), modell: e && e.modell, fw: e && e.fw,
            online: t ? t.state === "home" : true, ent: t ? t.entity_id : null };
        });
      },
      nod: (a) => (a.ap_mac ? { id: macN(a.ap_mac), namn: a.ap_mac } : null),
      tradad: (a) => a.is_wired === true,
      band: (a) => RADIO[a.radio] || null,
      signal: (a) => (a.rssi != null ? a.rssi : a.signal),
    });
  },
};
